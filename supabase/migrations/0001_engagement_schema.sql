-- AI Clinic — schéma de l'équipe Engagement
--
-- Périmètre (document « Répartition du travail », 25 novembre 2026) :
-- moteur de questionnaires et scores, charte patient et consentements, FAQ,
-- indicateurs et tableau de bord, détection des perdus de vue.
--
-- CE QUE NOUS NE POSSÉDONS PAS : la fiche patient et les rendez-vous
-- appartiennent à Agenda, le parcours de soins à Soins. Nous ne créons donc
-- aucune table patients : nous stockons un patient_id et nous appelons les
-- fonctions partagées. Voir 0002_fonctions_partagees.sql.
--
-- Tout vit dans le schéma `engagement` pour que les trois équipes puissent
-- partager une seule base sans se marcher dessus.

create schema if not exists engagement;
create extension if not exists "pgcrypto";

set search_path = engagement, public;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type engagement.app_role as enum (
  'patient', 'secretary', 'coordinator', 'practitioner', 'admin'
);

create type engagement.assignment_status as enum (
  'pending', 'in_progress', 'completed', 'expired'
);

create type engagement.filled_by as enum ('patient', 'secretary', 'coordinator');

create type engagement.question_type as enum ('likert', 'numeric', 'text', 'choice');

-- Sens d'une échelle QLQ-C30. Il décide de la formule de score.
create type engagement.scale_direction as enum ('functional', 'symptom', 'global');

create type engagement.consent_type as enum ('research', 'rct_sharing', 'software');

create type engagement.followup_status as enum ('active', 'to_call', 'lost', 'confirmed_active');

-- ---------------------------------------------------------------------------
-- Profils applicatifs
--
-- Une ligne par compte. Le rôle vit ici, jamais dans le navigateur.
-- patient_id pointe vers la fiche patient détenue par Agenda : pas de clé
-- étrangère, c'est une autre équipe qui possède cette table.
-- ---------------------------------------------------------------------------

create table engagement.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         engagement.app_role not null default 'patient',
  full_name    text not null,
  patient_id   uuid,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

create index profiles_patient_idx on engagement.profiles (patient_id);

create or replace function engagement.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = engagement, public
as $$
begin
  insert into engagement.profiles (id, full_name, role, patient_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    coalesce((new.raw_user_meta_data ->> 'role')::engagement.app_role, 'patient'),
    (new.raw_user_meta_data ->> 'patient_id')::uuid
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function engagement.handle_new_user();

-- ---------------------------------------------------------------------------
-- Charte patient et consentements
--
-- Trois consentements séparés, jamais regroupés en une case unique : le
-- patient peut accepter la recherche et refuser le partage en RCT.
-- ---------------------------------------------------------------------------

create table engagement.charter_versions (
  id            uuid primary key default gen_random_uuid(),
  version       text not null unique,
  body          text not null,
  published_at  timestamptz,
  created_at    timestamptz not null default now()
);

create table engagement.consents (
  id                  uuid primary key default gen_random_uuid(),
  patient_id          uuid not null,
  charter_version_id  uuid not null references engagement.charter_versions (id),
  consent_type        engagement.consent_type not null,
  granted             boolean not null,
  signed_at           timestamptz not null default now(),
  unique (patient_id, charter_version_id, consent_type)
);

comment on table engagement.consents is
  'Le consentement « research » conditionne l''entrée du patient dans les indicateurs anonymes. Sans lui, ses réponses ne sont jamais agrégées.';

create index consents_patient_idx on engagement.consents (patient_id, consent_type);

-- ---------------------------------------------------------------------------
-- Moteur de questionnaires
--
-- Versionné : modifier une question crée une nouvelle version, sinon les
-- scores d'avant et d'après ne sont plus comparables.
-- ---------------------------------------------------------------------------

create table engagement.questionnaires (
  id            uuid primary key default gen_random_uuid(),
  code          text not null,
  version       integer not null default 1,
  title         text not null,
  description   text,
  is_published  boolean not null default false,
  created_at    timestamptz not null default now(),
  unique (code, version)
);

comment on column engagement.questionnaires.code is
  'qlq_c30_initial, qlq_c30_suivi, qlq_c30_final, psychologique, satisfaction';

create table engagement.questions (
  id                uuid primary key default gen_random_uuid(),
  questionnaire_id  uuid not null references engagement.questionnaires (id) on delete cascade,
  position          integer not null,
  code              text not null,
  label             text not null,
  type              engagement.question_type not null default 'likert',
  value_min         integer default 1,
  value_max         integer default 4,
  is_required       boolean not null default true,
  unique (questionnaire_id, position),
  unique (questionnaire_id, code)
);

comment on table engagement.questions is
  'Le texte exact des items du QLQ-C30 est protégé par l''EORTC : il n''est saisi ici qu''une fois la licence obtenue auprès de l''Institut. Les libellés livrés sont des espaces réservés.';

-- ---------------------------------------------------------------------------
-- Échelles de score
--
-- Le QLQ-C30 ne se lit pas question par question : les items sont regroupés
-- en échelles ramenées sur 0 à 100. Les règles vivent en base, pas dans le
-- code de l'application, pour qu'une correction n'exige pas un déploiement.
-- ---------------------------------------------------------------------------

create table engagement.scales (
  id                uuid primary key default gen_random_uuid(),
  questionnaire_id  uuid not null references engagement.questionnaires (id) on delete cascade,
  code              text not null,
  label             text not null,
  direction         engagement.scale_direction not null,
  item_codes        text[] not null,
  value_range       integer not null default 3,
  alert_below       numeric,
  alert_above       numeric,
  position          integer not null default 0,
  unique (questionnaire_id, code)
);

comment on column engagement.scales.direction is
  'functional : un score haut est bon. symptom : un score haut est mauvais. global : état de santé global.';

comment on column engagement.scales.value_range is
  'Étendue des réponses possibles : 3 pour une échelle en 4 points, 6 pour l''échelle en 7 points de l''état global.';

comment on column engagement.scales.alert_below is
  'Seuil d''alerte pour une échelle fonctionnelle. alert_above joue le même rôle pour une échelle de symptômes. Valeurs à confirmer avec l''Institut.';

-- ---------------------------------------------------------------------------
-- Envoi, réponses, scores
-- ---------------------------------------------------------------------------

create table engagement.assignments (
  id                uuid primary key default gen_random_uuid(),
  questionnaire_id  uuid not null references engagement.questionnaires (id),
  patient_id        uuid not null,
  status            engagement.assignment_status not null default 'pending',
  filled_by         engagement.filled_by not null default 'patient',
  due_at            timestamptz,
  assigned_at       timestamptz not null default now(),
  completed_at      timestamptz
);

comment on column engagement.assignments.filled_by is
  'Le patient peut remplir seul, ou avec la secrétaire ou la coordinatrice : le document le demande explicitement.';

create index assignments_patient_idx on engagement.assignments (patient_id, status);

create table engagement.responses (
  id                uuid primary key default gen_random_uuid(),
  assignment_id     uuid not null unique references engagement.assignments (id) on delete cascade,
  questionnaire_id  uuid not null references engagement.questionnaires (id),
  patient_id        uuid not null,
  submitted_at      timestamptz not null default now(),
  comment           text
);

comment on table engagement.responses is
  'patient_id est nécessaire : la coordinatrice suit l''évolution des scores d''un patient. L''anonymat du tableau de bord ne vient pas de l''absence de ce champ, mais des règles d''accès et de la vue agrégée.';

create index responses_patient_idx on engagement.responses (patient_id, submitted_at desc);

create table engagement.answers (
  id           uuid primary key default gen_random_uuid(),
  response_id  uuid not null references engagement.responses (id) on delete cascade,
  question_id  uuid not null references engagement.questions (id),
  value_int    integer,
  value_text   text,
  unique (response_id, question_id)
);

create table engagement.response_scores (
  id            uuid primary key default gen_random_uuid(),
  response_id   uuid not null references engagement.responses (id) on delete cascade,
  scale_id      uuid not null references engagement.scales (id),
  value         numeric(5, 2) not null,
  items_missing integer not null default 0,
  unique (response_id, scale_id)
);

comment on column engagement.response_scores.items_missing is
  'Nombre d''items sans réponse dans l''échelle. Au-delà de la moitié, le score n''est pas calculé.';

-- ---------------------------------------------------------------------------
-- Alertes sur les scores préoccupants
-- ---------------------------------------------------------------------------

create table engagement.score_alerts (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null,
  response_id     uuid not null references engagement.responses (id) on delete cascade,
  scale_id        uuid not null references engagement.scales (id),
  value           numeric(5, 2) not null,
  previous_value  numeric(5, 2),
  reason          text not null,
  created_at      timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by uuid references engagement.profiles (id)
);

create index score_alerts_open_idx on engagement.score_alerts (acknowledged_at, created_at desc);

-- ---------------------------------------------------------------------------
-- Détection des perdus de vue
-- ---------------------------------------------------------------------------

create table engagement.followup_states (
  patient_id    uuid primary key,
  status        engagement.followup_status not null default 'active',
  reason        text,
  priority      integer not null default 0,
  detected_at   timestamptz,
  last_seen_at  timestamptz,
  resolved_at   timestamptz,
  updated_at    timestamptz not null default now()
);

comment on table engagement.followup_states is
  'Alimenté par une tâche quotidienne qui applique la règle de détection. Le seuil d''absences est à confirmer avec l''Institut.';

create table engagement.followup_rules (
  id                     uuid primary key default gen_random_uuid(),
  code                   text not null unique,
  label                  text not null,
  missed_appointments    integer,
  days_without_contact   integer,
  is_active              boolean not null default true
);

-- ---------------------------------------------------------------------------
-- FAQ
-- ---------------------------------------------------------------------------

create table engagement.faq_entries (
  id            uuid primary key default gen_random_uuid(),
  question      text not null,
  answer        text not null,
  category      text,
  position      integer not null default 0,
  is_published  boolean not null default true,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references engagement.profiles (id)
);

create index faq_order_idx on engagement.faq_entries (position);

-- ---------------------------------------------------------------------------
-- Journal d'audit
-- ---------------------------------------------------------------------------

create table engagement.audit_log (
  id           bigserial primary key,
  actor_id     uuid references engagement.profiles (id),
  action       text not null,
  entity       text not null,
  entity_id    text,
  occurred_at  timestamptz not null default now(),
  details      jsonb
);

create index audit_log_time_idx on engagement.audit_log (occurred_at desc);
