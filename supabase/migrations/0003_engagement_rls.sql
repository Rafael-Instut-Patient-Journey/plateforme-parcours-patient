-- AI Clinic — règles d'accès de l'équipe Engagement
--
-- La base refuse tout par défaut. Cacher un bouton dans l'interface n'est pas
-- un contrôle d'accès ; ces règles le sont.
--
-- Deux principes tirés du document de répartition :
--   1. Toute donnée clinique d'un patient n'est visible par un professionnel
--      que si shared.is_in_care_team dit oui.
--   2. L'administrateur ne lit aucune réponse ligne à ligne : il n'a que les
--      agrégats, et seulement sur les patients ayant consenti à la recherche.

set search_path = engagement, public;

-- ---------------------------------------------------------------------------
-- Fonctions d'aide
--
-- security definer : elles lisent `profiles` en contournant la RLS. Sans
-- cela, une règle sur `profiles` qui interroge `profiles` boucle à l'infini.
-- Le nom current_app_role évite current_role, qui est un mot réservé.
-- ---------------------------------------------------------------------------

create or replace function engagement.current_app_role()
returns engagement.app_role
language sql
stable
security definer
set search_path = engagement, public
as $$
  select role from engagement.profiles where id = auth.uid() and is_active;
$$;

create or replace function engagement.current_patient_id()
returns uuid
language sql
stable
security definer
set search_path = engagement, public
as $$
  select patient_id from engagement.profiles where id = auth.uid() and is_active;
$$;

-- Un professionnel peut-il voir les données cliniques de ce patient ?
create or replace function engagement.may_read_clinical(p_patient uuid)
returns boolean
language sql
stable
set search_path = engagement, public
as $$
  select engagement.current_app_role() in ('coordinator', 'practitioner')
     and shared.is_in_care_team(auth.uid(), p_patient);
$$;

-- ---------------------------------------------------------------------------
-- Activation
-- ---------------------------------------------------------------------------

alter table engagement.profiles          enable row level security;
alter table engagement.charter_versions  enable row level security;
alter table engagement.consents          enable row level security;
alter table engagement.questionnaires    enable row level security;
alter table engagement.questions         enable row level security;
alter table engagement.scales            enable row level security;
alter table engagement.assignments       enable row level security;
alter table engagement.responses         enable row level security;
alter table engagement.answers           enable row level security;
alter table engagement.response_scores   enable row level security;
alter table engagement.score_alerts      enable row level security;
alter table engagement.followup_states   enable row level security;
alter table engagement.followup_rules    enable row level security;
alter table engagement.faq_entries       enable row level security;
alter table engagement.audit_log         enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create policy profiles_read_own on engagement.profiles
  for select to authenticated using (id = auth.uid());

create policy profiles_read_staff on engagement.profiles
  for select to authenticated
  using (engagement.current_app_role() in ('admin', 'coordinator', 'secretary'));

create policy profiles_admin_update on engagement.profiles
  for update to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');

-- ---------------------------------------------------------------------------
-- Charte et consentements
-- ---------------------------------------------------------------------------

create policy charter_read on engagement.charter_versions
  for select to authenticated
  using (published_at is not null or engagement.current_app_role() = 'admin');

create policy charter_admin on engagement.charter_versions
  for all to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');

create policy consents_read_own on engagement.consents
  for select to authenticated
  using (patient_id = engagement.current_patient_id());

create policy consents_sign_own on engagement.consents
  for insert to authenticated
  with check (patient_id = engagement.current_patient_id());

create policy consents_read_care_team on engagement.consents
  for select to authenticated
  using (engagement.may_read_clinical(patient_id));

-- La secrétaire a besoin de savoir si la charte est signée, pas de lire le
-- détail des consentements : elle passe par shared.has_signed_charter.

-- ---------------------------------------------------------------------------
-- Questionnaires, questions, échelles
-- ---------------------------------------------------------------------------

create policy questionnaires_read on engagement.questionnaires
  for select to authenticated
  using (is_published or engagement.current_app_role() = 'admin');

create policy questionnaires_admin on engagement.questionnaires
  for all to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');

create policy questions_read on engagement.questions
  for select to authenticated
  using (
    exists (
      select 1 from engagement.questionnaires q
      where q.id = questions.questionnaire_id
        and (q.is_published or engagement.current_app_role() = 'admin')
    )
  );

create policy questions_admin on engagement.questions
  for all to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');

create policy scales_read on engagement.scales
  for select to authenticated using (true);

create policy scales_admin on engagement.scales
  for all to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');

-- ---------------------------------------------------------------------------
-- Envois de questionnaire
-- ---------------------------------------------------------------------------

create policy assignments_read_own on engagement.assignments
  for select to authenticated
  using (patient_id = engagement.current_patient_id());

create policy assignments_update_own on engagement.assignments
  for update to authenticated
  using (patient_id = engagement.current_patient_id())
  with check (patient_id = engagement.current_patient_id());

create policy assignments_read_staff on engagement.assignments
  for select to authenticated
  using (
    engagement.current_app_role() = 'secretary'
    or engagement.may_read_clinical(patient_id)
  );

create policy assignments_write_staff on engagement.assignments
  for insert to authenticated
  with check (
    engagement.current_app_role() in ('secretary', 'coordinator')
  );

-- ---------------------------------------------------------------------------
-- Réponses, items, scores
--
-- Aucune politique pour l'administrateur : il passe par les fonctions
-- d'indicateurs, qui n'exposent que des agrégats.
-- ---------------------------------------------------------------------------

create policy responses_read_own on engagement.responses
  for select to authenticated
  using (patient_id = engagement.current_patient_id());

create policy responses_read_care_team on engagement.responses
  for select to authenticated
  using (engagement.may_read_clinical(patient_id));

create policy answers_read on engagement.answers
  for select to authenticated
  using (
    exists (
      select 1 from engagement.responses r
      where r.id = answers.response_id
        and (
          r.patient_id = engagement.current_patient_id()
          or engagement.may_read_clinical(r.patient_id)
        )
    )
  );

create policy scores_read on engagement.response_scores
  for select to authenticated
  using (
    exists (
      select 1 from engagement.responses r
      where r.id = response_scores.response_id
        and (
          r.patient_id = engagement.current_patient_id()
          or engagement.may_read_clinical(r.patient_id)
        )
    )
  );

-- L'écriture des réponses passe uniquement par engagement.submit_questionnaire.

-- ---------------------------------------------------------------------------
-- Alertes et perdus de vue
-- ---------------------------------------------------------------------------

create policy alerts_read_care_team on engagement.score_alerts
  for select to authenticated
  using (engagement.may_read_clinical(patient_id));

create policy alerts_ack_care_team on engagement.score_alerts
  for update to authenticated
  using (engagement.may_read_clinical(patient_id))
  with check (engagement.may_read_clinical(patient_id));

create policy followup_read_staff on engagement.followup_states
  for select to authenticated
  using (
    engagement.current_app_role() in ('secretary', 'coordinator')
    or engagement.may_read_clinical(patient_id)
  );

create policy followup_update_staff on engagement.followup_states
  for update to authenticated
  using (engagement.current_app_role() in ('secretary', 'coordinator'))
  with check (engagement.current_app_role() in ('secretary', 'coordinator'));

create policy followup_rules_read on engagement.followup_rules
  for select to authenticated using (true);

create policy followup_rules_admin on engagement.followup_rules
  for all to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');

-- ---------------------------------------------------------------------------
-- FAQ
-- ---------------------------------------------------------------------------

create policy faq_read on engagement.faq_entries
  for select to authenticated
  using (is_published or engagement.current_app_role() = 'admin');

create policy faq_admin on engagement.faq_entries
  for all to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');

-- ---------------------------------------------------------------------------
-- Journal d'audit
-- ---------------------------------------------------------------------------

create policy audit_read_admin on engagement.audit_log
  for select to authenticated
  using (engagement.current_app_role() = 'admin');

create policy audit_insert on engagement.audit_log
  for insert to authenticated
  with check (actor_id = auth.uid());

grant usage on schema engagement to authenticated;
grant select, insert, update, delete on all tables in schema engagement to authenticated;
grant usage, select on all sequences in schema engagement to authenticated;
