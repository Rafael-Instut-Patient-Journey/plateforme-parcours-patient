-- AI Clinic — les sept fonctions partagées
--
-- Règle posée dans le document de répartition : une équipe n'accède aux
-- données d'une autre qu'à travers ces fonctions. L'équipe propriétaire les
-- écrit, les autres se contentent de les appeler.
--
-- Ce fichier crée le schéma commun et des BOUCHONS pour les cinq fonctions
-- que nous ne possédons pas, afin de pouvoir développer avant qu'Agenda et
-- Soins aient livré. Chaque bouchon lit une table de démonstration et sera
-- remplacé par la vraie implémentation.
--
-- À SUPPRIMER à l'intégration : les tables demo_shared et les corps de
-- fonction marqués BOUCHON. Les signatures, elles, ne changent pas : c'est
-- le contrat.

create schema if not exists shared;
create schema if not exists demo_shared;

-- ---------------------------------------------------------------------------
-- Données de démonstration tenant lieu des tables d'Agenda et de Soins
-- ---------------------------------------------------------------------------

create table demo_shared.patients (
  id             uuid primary key default gen_random_uuid(),
  first_name     text not null,
  last_name      text not null,
  date_of_birth  date,
  email          text,
  phone          text
);

create table demo_shared.appointments (
  id            uuid primary key default gen_random_uuid(),
  patient_id    uuid not null references demo_shared.patients (id) on delete cascade,
  starts_at     timestamptz not null,
  kind          text not null,
  status        text not null default 'booked',
  practitioner  text
);

create table demo_shared.care_team (
  patient_id       uuid not null references demo_shared.patients (id) on delete cascade,
  professional_id  uuid not null,
  role             text,
  primary key (patient_id, professional_id)
);

create table demo_shared.pathways (
  patient_id     uuid primary key references demo_shared.patients (id) on delete cascade,
  stage          text not null,
  next_review_at date,
  coordinator    text
);

-- ---------------------------------------------------------------------------
-- Fonctions possédées par SOINS
-- ---------------------------------------------------------------------------

-- BOUCHON. Propriétaire : équipe Soins.
-- Ce professionnel fait-il partie de l'équipe soignante de ce patient ?
-- À vérifier avant d'afficher toute donnée clinique.
create or replace function shared.is_in_care_team(
  p_professional uuid,
  p_patient      uuid
)
returns boolean
language sql
stable
security definer
set search_path = demo_shared, public
as $$
  select exists (
    select 1 from demo_shared.care_team
    where patient_id = p_patient and professional_id = p_professional
  );
$$;

-- BOUCHON. Propriétaire : équipe Soins.
-- Où en est le patient dans son parcours.
create or replace function shared.pathway_summary(p_patient uuid)
returns jsonb
language sql
stable
security definer
set search_path = demo_shared, public
as $$
  select to_jsonb(p) - 'patient_id'
  from demo_shared.pathways p
  where p.patient_id = p_patient;
$$;

-- ---------------------------------------------------------------------------
-- Fonctions possédées par AGENDA
-- ---------------------------------------------------------------------------

-- BOUCHON. Propriétaire : équipe Agenda.
-- Données administratives du patient, rien de clinique.
create or replace function shared.patient_info(p_patient uuid)
returns jsonb
language sql
stable
security definer
set search_path = demo_shared, public
as $$
  select jsonb_build_object(
    'id', p.id,
    'first_name', p.first_name,
    'last_name', p.last_name,
    'date_of_birth', p.date_of_birth,
    'email', p.email,
    'phone', p.phone
  )
  from demo_shared.patients p
  where p.id = p_patient;
$$;

-- BOUCHON. Propriétaire : équipe Agenda.
-- Rendez-vous passés et à venir, avec leur statut.
create or replace function shared.appointments_for_patient(p_patient uuid)
returns jsonb
language sql
stable
security definer
set search_path = demo_shared, public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'starts_at', a.starts_at,
        'kind', a.kind,
        'status', a.status,
        'practitioner', a.practitioner
      )
      order by a.starts_at
    ),
    '[]'::jsonb
  )
  from demo_shared.appointments a
  where a.patient_id = p_patient;
$$;

-- ---------------------------------------------------------------------------
-- Fonction possédée par le BINÔME D'INTÉGRATION
-- ---------------------------------------------------------------------------

-- BOUCHON. Propriétaire : binôme d'intégration.
-- L'appelant dit à qui et quoi ; le propriétaire décide comment le message
-- part (in-app, e-mail, SMS). Ici on se contente de journaliser.
create table demo_shared.notifications (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null,
  kind         text not null,
  payload      jsonb,
  created_at   timestamptz not null default now()
);

create or replace function shared.send_notification(
  p_recipient uuid,
  p_kind      text,
  p_payload   jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = demo_shared, public
as $$
declare
  v_id uuid;
begin
  insert into demo_shared.notifications (recipient_id, kind, payload)
  values (p_recipient, p_kind, p_payload)
  returning id into v_id;
  return v_id;
end;
$$;

grant usage on schema shared to authenticated;
grant execute on all functions in schema shared to authenticated;
