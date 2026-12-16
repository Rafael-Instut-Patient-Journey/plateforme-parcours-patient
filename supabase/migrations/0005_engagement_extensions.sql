-- AI Clinic — Engagement, extension du 9 décembre 2026
--
-- Ce fichier complète 0001 à 0004 sans les réécrire. Il couvre ce que le
-- tableau des exigences marquait « À faire » ou « À adapter » :
--
--   D1  trois étapes de questionnaire (initial, suivi, final)
--   D3  détection des perdus de vue : absences sans prévenir + délai,
--       pause pendant une hospitalisation ou des vacances, liste priorisée
--   D4  charte signée en ligne OU enregistrée sur place par l'accueil
--   D6  export anonymisé pour la recherche et les financeurs
--   D7  après une absence : « toujours dans le parcours » en un clic, ou motif
--   D9  K10, aux mêmes étapes que le QLQ-C30
--   D10 catalogue des soins lu par le patient
--   A3  FAQ lisible sans compte (rôle anon)
--   A4  libellés anglais à côté des libellés français
--
-- Et deux corrections :
--   * submit_questionnaire valide désormais les réponses (question du bon
--     questionnaire, valeur dans l'échelle) et exige l'équipe soignante pour
--     une coordinatrice qui remplit pour un patient ;
--   * la politique assignments_update_own laissait un patient passer lui-même
--     un questionnaire à « completed » sans répondre : elle est retirée
--     (l'envoi passe uniquement par submit_questionnaire).
--
-- Les règles de conception de 0003/0004 restent : fonctions security definer
-- avec search_path fixé, contrôles écrits « (...) is not true » pour qu'un
-- NULL ne vaille jamais autorisation, seuils dans les tables, agrégats
-- seulement pour les indicateurs.

set search_path = engagement, public;

-- ---------------------------------------------------------------------------
-- 1. Types
-- ---------------------------------------------------------------------------

-- « paused » : hospitalisation ou vacances, pas d'alerte (règle du 19/11).
-- « closed » : parcours terminé ou décès. Ce n'est pas une perte de vue.
alter type engagement.followup_status add value if not exists 'paused';
alter type engagement.followup_status add value if not exists 'closed';

do $$
begin
  if not exists (
    select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'engagement' and t.typname = 'pathway_stage'
  ) then
    create type engagement.pathway_stage as enum ('initial', 'followup', 'final');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Colonnes ajoutées
-- ---------------------------------------------------------------------------

alter table engagement.questionnaires
  add column if not exists title_en          text,
  add column if not exists description_en    text,
  add column if not exists estimated_minutes integer,
  -- Note destinée à l'équipe : licence, source, ce qui reste à valider.
  add column if not exists instrument_note   text;

alter table engagement.questions
  add column if not exists label_en   text,
  -- Consigne commune affichée au-dessus de la question
  -- (« Au cours des 30 derniers jours… »).
  add column if not exists context    text,
  add column if not exists context_en text,
  -- Libellés des réponses : [{"value":1,"fr":"Jamais","en":"None of the time"}].
  -- NULL : l'application affiche les nombres de value_min à value_max.
  add column if not exists options    jsonb;

alter table engagement.scales
  add column if not exists label_en    text,
  -- eortc : formules du manuel EORTC, 0 à 100
  -- sum   : somme des items (K10 : 10 à 50), un item manquant toléré
  -- raw   : valeur d'un item unique (poids, douleur sur 10…)
  add column if not exists scoring     text not null default 'eortc',
  -- Écart qui déclenche une alerte d'une fois sur l'autre. NULL : pas d'alerte d'écart.
  add column if not exists alert_delta numeric default 20,
  add column if not exists score_min   numeric not null default 0,
  add column if not exists score_max   numeric not null default 100,
  add column if not exists unit        text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'scales_scoring_check') then
    alter table engagement.scales
      add constraint scales_scoring_check check (scoring in ('eortc', 'sum', 'raw'));
  end if;
end;
$$;

alter table engagement.assignments
  add column if not exists stage          engagement.pathway_stage,
  add column if not exists assigned_by    uuid,
  add column if not exists reminded_at    timestamptz,
  add column if not exists reminder_count integer not null default 0;

alter table engagement.responses
  add column if not exists filled_by      engagement.filled_by not null default 'patient',
  add column if not exists filled_by_user uuid;

alter table engagement.consents
  -- Qui a enregistré le consentement, et comment : en ligne par le patient,
  -- ou sur place (HDJ) par l'accueil ou la coordinatrice.
  add column if not exists recorded_by uuid,
  add column if not exists method      text not null default 'online';

alter table engagement.score_alerts
  -- below / above / worsened : l'application traduit ; reason reste en français.
  add column if not exists kind     text,
  add column if not exists ack_note text;

alter table engagement.followup_states
  add column if not exists paused_until       date,
  add column if not exists missed_count       integer not null default 0,
  add column if not exists days_since_contact integer,
  add column if not exists call_attempts      integer not null default 0,
  add column if not exists last_call_at       timestamptz;

alter table engagement.faq_entries
  add column if not exists question_en text,
  add column if not exists answer_en   text;

-- Contrat proposé au groupe Soins : le résumé du parcours renverrait aussi la
-- date de début (HDJ) et la liste des soins choisis. Le bouchon l'expose déjà
-- (pathway_summary renvoie toute la ligne), à confirmer à l'intégration.
alter table demo_shared.pathways
  add column if not exists started_at date,
  add column if not exists cares      text[] not null default '{}';

-- ---------------------------------------------------------------------------
-- 3. Nouvelles tables
-- ---------------------------------------------------------------------------

-- Journal des relances et décisions (remplace le « tableau de l'enfer »).
create table if not exists engagement.followup_events (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null,
  outcome     text not null,
  note        text,
  until_date  date,
  actor_id    uuid,
  occurred_at timestamptz not null default now()
);
create index if not exists followup_events_patient_idx
  on engagement.followup_events (patient_id, occurred_at desc);

-- Catalogue des soins : contenu tiré des fiches publiques de l'Institut.
-- À fusionner avec le référentiel du groupe Soins à l'intégration.
create table if not exists engagement.care_catalogue (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  pole         text not null check (pole in
                 ('nutrition', 'activite_physique', 'emotion', 'bien_etre', 'retour_emploi')),
  title        text not null,
  title_en     text,
  summary      text not null,
  summary_en   text,
  source_url   text,
  is_validated boolean not null default false,
  is_published boolean not null default true,
  position     integer not null default 0,
  updated_at   timestamptz not null default now(),
  updated_by   uuid
);

-- ---------------------------------------------------------------------------
-- 4. Droits
-- ---------------------------------------------------------------------------

alter table engagement.followup_events enable row level security;
alter table engagement.care_catalogue  enable row level security;

drop policy if exists followup_events_read on engagement.followup_events;
create policy followup_events_read on engagement.followup_events
  for select to authenticated
  using (
    engagement.current_app_role() in ('secretary', 'coordinator')
    or engagement.may_read_clinical(patient_id)
  );
-- Pas de politique d'écriture : seules resolve_followup et
-- detect_lost_to_followup écrivent ce journal.

drop policy if exists catalogue_read on engagement.care_catalogue;
create policy catalogue_read on engagement.care_catalogue
  for select to authenticated
  using (is_published or engagement.current_app_role() = 'admin');
drop policy if exists catalogue_admin on engagement.care_catalogue;
create policy catalogue_admin on engagement.care_catalogue
  for all to authenticated
  using (engagement.current_app_role() = 'admin')
  with check (engagement.current_app_role() = 'admin');

-- A3 : la FAQ publiée est lisible sans compte.
grant usage on schema engagement to anon;
grant select on engagement.faq_entries to anon;
drop policy if exists faq_read_anon on engagement.faq_entries;
create policy faq_read_anon on engagement.faq_entries
  for select to anon
  using (is_published);

-- Correction : un patient ne modifie plus ses envois directement.
drop policy if exists assignments_update_own on engagement.assignments;

grant select, insert, update, delete on engagement.followup_events, engagement.care_catalogue
  to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Petites fonctions d'appui
-- ---------------------------------------------------------------------------

-- Taille minimale d'un groupe dans un indicateur ou un export.
create or replace function engagement.min_group_size()
returns integer
language sql
immutable
as $$ select 5 $$;

-- Vrai quand l'appel ne vient pas d'un utilisateur (tâche planifiée, script
-- d'administration). Une requête d'utilisateur passe toujours par les rôles
-- authenticated ou anon : à l'intérieur d'une fonction security definer,
-- current_user est le propriétaire, mais le paramètre « role » reste celui
-- de la requête.
create or replace function engagement.is_service_context()
returns boolean
language sql
stable
as $$
  select coalesce(nullif(current_setting('role', true), ''), 'none')
         not in ('authenticated', 'anon');
$$;

-- Dernière décision de chaque patient sur le consentement « recherche ».
-- Un patient qui retire son consentement sort des indicateurs.
create or replace function engagement.research_cohort()
returns table (patient_id uuid)
language sql
stable
security definer
set search_path = engagement, public
as $$
  select d.patient_id
  from (
    select distinct on (c.patient_id) c.patient_id, c.granted
    from engagement.consents c
    where c.consent_type = 'research'
    order by c.patient_id, c.signed_at desc
  ) d
  where d.granted;
$$;

-- Compte utilisateur rattaché à une fiche patient (pour les notifications).
create or replace function engagement.patient_user_id(p_patient uuid)
returns uuid
language sql
stable
security definer
set search_path = engagement, public
as $$
  select id from engagement.profiles
  where patient_id = p_patient and is_active
  order by id
  limit 1;
$$;

-- Accès d'un professionnel à la fiche d'un patient :
--   clinical  : coordinatrice ou praticien de l'équipe de soins
--   admin_ops : accueil / secrétariat (relances, questionnaires), sans scores
create or replace function engagement.staff_access(p_patient uuid)
returns text
language sql
stable
security definer
set search_path = engagement, public
as $$
  select case
    when engagement.may_read_clinical(p_patient) is true then 'clinical'
    when engagement.current_app_role() = 'secretary' then 'admin_ops'
    else 'none'
  end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Moteur de scores, version 2
-- ---------------------------------------------------------------------------

create or replace function engagement.compute_scores(p_response_id uuid)
returns integer
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_questionnaire uuid;
  v_scale         record;
  v_answered      integer;
  v_total         integer;
  v_raw           numeric;
  v_value         numeric;
  v_count         integer := 0;
begin
  select questionnaire_id into v_questionnaire
  from engagement.responses where id = p_response_id;

  if v_questionnaire is null then
    raise exception 'Réponse introuvable.' using errcode = 'P0001';
  end if;

  delete from engagement.response_scores where response_id = p_response_id;

  for v_scale in
    select * from engagement.scales where questionnaire_id = v_questionnaire
  loop
    v_total := coalesce(array_length(v_scale.item_codes, 1), 0);

    select count(a.value_int), avg(a.value_int)
      into v_answered, v_raw
    from engagement.answers a
    join engagement.questions q on q.id = a.question_id
    where a.response_id = p_response_id
      and q.questionnaire_id = v_questionnaire
      and q.code = any (v_scale.item_codes)
      and a.value_int is not null;

    continue when v_total = 0 or v_answered = 0;

    if v_scale.scoring = 'sum' then
      -- K10 : un seul item manquant est remplacé par la moyenne des autres ;
      -- au-delà, pas de score.
      continue when v_total - v_answered > 1;
      v_value := v_raw * v_total;
    elsif v_scale.scoring = 'raw' then
      v_value := v_raw;
    else
      -- EORTC : au moins la moitié des items.
      continue when v_answered * 2 < v_total;
      v_value := case v_scale.direction
        when 'functional' then (1 - (v_raw - 1) / v_scale.value_range) * 100
        else ((v_raw - 1) / v_scale.value_range) * 100
      end;
    end if;

    insert into engagement.response_scores (response_id, scale_id, value, items_missing)
    values (p_response_id, v_scale.id, round(v_value, 2), v_total - v_answered);

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

create or replace function engagement.raise_score_alerts(p_response_id uuid)
returns integer
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_patient  uuid;
  v_row      record;
  v_previous numeric;
  v_reason   text;
  v_kind     text;
  v_count    integer := 0;
begin
  select patient_id into v_patient from engagement.responses where id = p_response_id;

  for v_row in
    select rs.value, s.*
    from engagement.response_scores rs
    join engagement.scales s on s.id = rs.scale_id
    where rs.response_id = p_response_id
  loop
    select rs.value into v_previous
    from engagement.response_scores rs
    join engagement.responses r on r.id = rs.response_id
    where rs.scale_id = v_row.id
      and r.patient_id = v_patient
      and r.id <> p_response_id
      and r.submitted_at <= (select submitted_at from engagement.responses where id = p_response_id)
    order by r.submitted_at desc
    limit 1;

    v_reason := null;
    v_kind := null;

    if v_row.direction in ('functional', 'global')
       and v_row.alert_below is not null
       and v_row.value < v_row.alert_below then
      v_reason := 'Score sous le seuil';
      v_kind := 'below';
    elsif v_row.direction = 'symptom'
       and v_row.alert_above is not null
       and v_row.value > v_row.alert_above then
      v_reason := 'Score au-dessus du seuil';
      v_kind := 'above';
    elsif v_previous is not null and v_row.alert_delta is not null then
      if v_row.direction in ('functional', 'global')
         and v_row.value <= v_previous - v_row.alert_delta then
        v_reason := 'Dégradation de plus de ' || trim(to_char(v_row.alert_delta, 'FM999')) || ' points';
        v_kind := 'worsened';
      elsif v_row.direction = 'symptom'
         and v_row.value >= v_previous + v_row.alert_delta then
        v_reason := 'Aggravation de plus de ' || trim(to_char(v_row.alert_delta, 'FM999')) || ' points';
        v_kind := 'worsened';
      end if;
    end if;

    if v_reason is not null then
      insert into engagement.score_alerts
        (patient_id, response_id, scale_id, value, previous_value, reason, kind, created_at)
      values
        (v_patient, p_response_id, v_row.id, v_row.value, v_previous,
         v_reason || ' — ' || v_row.label, v_kind,
         (select submitted_at from engagement.responses where id = p_response_id));
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;

-- Le tableau de tendance ne doit suivre que l'état de santé global du
-- QLQ-C30 (QL2), pas toute échelle « global » (la satisfaction en est une).
create or replace function engagement.dashboard_trend()
returns table (
  month     date,
  average   numeric,
  responses bigint
)
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
begin
  perform engagement.assert_admin();
  return query
  select date_trunc('month', r.submitted_at)::date,
         round(avg(rs.value), 1),
         count(distinct r.id)
  from engagement.responses r
  join engagement.response_scores rs on rs.response_id = r.id
  join engagement.scales s on s.id = rs.scale_id
  where s.code = 'QL2'
    and r.patient_id in (select p.patient_id from engagement.research_cohort() p)
  group by 1
  having count(distinct r.id) >= engagement.min_group_size()
  order by 1;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Envoi d'un questionnaire, version 2
-- ---------------------------------------------------------------------------

create or replace function engagement.submit_questionnaire(
  p_assignment_id uuid,
  p_answers       jsonb,
  p_comment       text default null
)
returns uuid
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_assignment engagement.assignments;
  v_role       engagement.app_role := engagement.current_app_role();
  v_is_self    boolean;
  v_filled_by  engagement.filled_by;
  v_response   uuid;
  v_item       jsonb;
  v_question   engagement.questions;
  v_value      integer;
  v_text       text;
  v_seen       uuid[] := '{}';
  v_missing    integer;
  v_code       text;
  v_state      engagement.followup_states;
begin
  select * into v_assignment from engagement.assignments where id = p_assignment_id;

  if not found then
    raise exception 'Questionnaire introuvable.' using errcode = 'P0001';
  end if;

  v_is_self := v_assignment.patient_id = engagement.current_patient_id();

  if (
    v_is_self
    or v_role = 'secretary'
    or (v_role = 'coordinator' and shared.is_in_care_team(auth.uid(), v_assignment.patient_id))
  ) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  if v_assignment.status = 'completed' then
    raise exception 'Ce questionnaire a déjà été envoyé.' using errcode = 'P0001';
  end if;
  if v_assignment.status = 'expired' then
    raise exception 'Ce questionnaire n''est plus ouvert.' using errcode = 'P0001';
  end if;

  if jsonb_typeof(p_answers) is distinct from 'array' then
    raise exception 'Réponses illisibles.' using errcode = '22023';
  end if;

  v_filled_by := case when v_is_self then 'patient' else v_role::text end::engagement.filled_by;

  insert into engagement.responses
    (assignment_id, questionnaire_id, patient_id, comment, filled_by, filled_by_user)
  values (
    p_assignment_id,
    v_assignment.questionnaire_id,
    v_assignment.patient_id,
    nullif(btrim(coalesce(left(p_comment, 2000), '')), ''),
    v_filled_by,
    auth.uid()
  )
  returning id into v_response;

  for v_item in select * from jsonb_array_elements(p_answers)
  loop
    select * into v_question
    from engagement.questions
    where id = nullif(v_item ->> 'question_id', '')::uuid
      and questionnaire_id = v_assignment.questionnaire_id;

    if not found then
      raise exception 'Une réponse ne correspond à aucune question de ce questionnaire.'
        using errcode = '22023';
    end if;
    if v_question.id = any (v_seen) then
      raise exception 'Question % : réponse en double.', v_question.position using errcode = '22023';
    end if;
    v_seen := v_seen || v_question.id;

    v_value := nullif(v_item ->> 'value_int', '')::integer;
    v_text  := nullif(btrim(coalesce(v_item ->> 'value_text', '')), '');

    if v_value is not null
       and (v_value < v_question.value_min or v_value > v_question.value_max) then
      raise exception 'Question % : valeur hors de l''échelle (% à %).',
        v_question.position, v_question.value_min, v_question.value_max
        using errcode = '22023';
    end if;

    continue when v_value is null and v_text is null;

    insert into engagement.answers (response_id, question_id, value_int, value_text)
    values (v_response, v_question.id, v_value, left(v_text, 2000));
  end loop;

  select count(*) into v_missing
  from engagement.questions q
  where q.questionnaire_id = v_assignment.questionnaire_id
    and q.is_required
    and not exists (
      select 1 from engagement.answers a
      where a.response_id = v_response and a.question_id = q.id
    );

  if v_missing > 0 then
    raise exception 'Il manque % réponse(s) obligatoire(s).', v_missing using errcode = '22023';
  end if;

  perform engagement.compute_scores(v_response);
  perform engagement.raise_score_alerts(v_response);

  update engagement.assignments
     set status = 'completed', completed_at = now(), filled_by = v_filled_by
   where id = p_assignment_id;

  -- Répondre est un signe de vie : un patient « à rappeler » qui remplit
  -- lui-même un questionnaire repasse actif, et c'est noté dans le journal.
  select * into v_state from engagement.followup_states
  where patient_id = v_assignment.patient_id;

  if found then
    if v_is_self and v_state.status = 'to_call' then
      update engagement.followup_states
         set status = 'active', reason = null, priority = 0,
             last_seen_at = now(), resolved_at = now(), updated_at = now()
       where patient_id = v_assignment.patient_id;
      insert into engagement.followup_events (patient_id, outcome, note, actor_id)
      values (v_assignment.patient_id, 'auto_contact', 'Questionnaire rempli par le patient', auth.uid());
    else
      update engagement.followup_states
         set last_seen_at = now(), updated_at = now()
       where patient_id = v_assignment.patient_id;
    end if;
  end if;

  select code into v_code from engagement.questionnaires where id = v_assignment.questionnaire_id;

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (
    auth.uid(), 'submit_questionnaire', 'response', v_response::text,
    jsonb_build_object('questionnaire', v_code, 'stage', v_assignment.stage, 'filled_by', v_filled_by)
  );

  return v_response;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Charte (D4)
-- ---------------------------------------------------------------------------

create or replace function engagement.sign_charter(
  p_charter_version_id uuid,
  p_research           boolean,
  p_rct_sharing        boolean,
  p_software           boolean
)
returns void
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_patient uuid := engagement.current_patient_id();
begin
  if v_patient is null then
    raise exception 'Aucune fiche patient rattachée à ce compte.' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from engagement.charter_versions
    where id = p_charter_version_id and published_at is not null
  ) then
    raise exception 'Cette version de la charte n''est pas publiée.' using errcode = 'P0001';
  end if;

  if (p_research is null or p_rct_sharing is null or p_software is null) then
    raise exception 'Chaque consentement demande une réponse.' using errcode = '22023';
  end if;

  insert into engagement.consents
    (patient_id, charter_version_id, consent_type, granted, recorded_by, method)
  values
    (v_patient, p_charter_version_id, 'research',    p_research,    auth.uid(), 'online'),
    (v_patient, p_charter_version_id, 'rct_sharing', p_rct_sharing, auth.uid(), 'online'),
    (v_patient, p_charter_version_id, 'software',    p_software,    auth.uid(), 'online')
  on conflict (patient_id, charter_version_id, consent_type)
    do update set granted = excluded.granted, signed_at = now(),
                  recorded_by = excluded.recorded_by, method = excluded.method;

  insert into engagement.followup_states (patient_id, status, last_seen_at)
  values (v_patient, 'active', now())
  on conflict (patient_id) do update set last_seen_at = now(), updated_at = now();

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (
    auth.uid(), 'sign_charter', 'consent', v_patient::text,
    jsonb_build_object('research', p_research, 'rct_sharing', p_rct_sharing,
                       'software', p_software, 'method', 'online')
  );
end;
$$;

-- La charte est signée pendant l'HDJ, souvent sur papier : l'accueil ou la
-- coordinatrice enregistre alors les trois réponses du patient.
create or replace function engagement.record_charter_on_site(
  p_patient            uuid,
  p_charter_version_id uuid,
  p_research           boolean,
  p_rct_sharing        boolean,
  p_software           boolean
)
returns void
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_role engagement.app_role := engagement.current_app_role();
begin
  if (
    v_role = 'secretary'
    or (v_role = 'coordinator' and shared.is_in_care_team(auth.uid(), p_patient))
  ) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from engagement.charter_versions
    where id = p_charter_version_id and published_at is not null
  ) then
    raise exception 'Cette version de la charte n''est pas publiée.' using errcode = 'P0001';
  end if;

  if (p_research is null or p_rct_sharing is null or p_software is null) then
    raise exception 'Chaque consentement demande une réponse.' using errcode = '22023';
  end if;

  insert into engagement.consents
    (patient_id, charter_version_id, consent_type, granted, recorded_by, method)
  values
    (p_patient, p_charter_version_id, 'research',    p_research,    auth.uid(), 'on_site'),
    (p_patient, p_charter_version_id, 'rct_sharing', p_rct_sharing, auth.uid(), 'on_site'),
    (p_patient, p_charter_version_id, 'software',    p_software,    auth.uid(), 'on_site')
  on conflict (patient_id, charter_version_id, consent_type)
    do update set granted = excluded.granted, signed_at = now(),
                  recorded_by = excluded.recorded_by, method = excluded.method;

  insert into engagement.followup_states (patient_id, status, last_seen_at)
  values (p_patient, 'active', now())
  on conflict (patient_id) do update set last_seen_at = now(), updated_at = now();

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (
    auth.uid(), 'record_charter_on_site', 'consent', p_patient::text,
    jsonb_build_object('research', p_research, 'rct_sharing', p_rct_sharing,
                       'software', p_software, 'method', 'on_site')
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Planification des questionnaires (D1, D8, D9)
--
-- Une étape = un lot de questionnaires :
--   initial  QLQ-C30 + K10                      (HDJ)
--   followup QLQ-C30 + K10 + questions de suivi (revue à 2-3 mois)
--   final    QLQ-C30 + K10 + satisfaction       (clôture)
-- Initial et final ne s'envoient qu'une fois par parcours.
-- ---------------------------------------------------------------------------

create or replace function engagement.stage_bundle(p_stage engagement.pathway_stage)
returns text[]
language sql
immutable
as $$
  select case p_stage
    when 'initial'  then array['qlq_c30_initial', 'k10']
    when 'followup' then array['qlq_c30_initial', 'k10', 'suivi_institut']
    when 'final'    then array['qlq_c30_initial', 'k10', 'satisfaction']
  end;
$$;

create or replace function engagement.assign_stage(
  p_patient uuid,
  p_stage   engagement.pathway_stage,
  p_due     date default null
)
returns integer
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_role   engagement.app_role := engagement.current_app_role();
  v_code   text;
  v_q      uuid;
  v_count  integer := 0;
  v_user   uuid;
begin
  if (
    v_role = 'secretary'
    or (v_role = 'coordinator' and shared.is_in_care_team(auth.uid(), p_patient))
  ) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  if p_due is not null and p_due < current_date then
    raise exception 'La date limite est déjà passée.' using errcode = '22023';
  end if;

  if p_stage in ('initial', 'final') and exists (
    select 1 from engagement.assignments
    where patient_id = p_patient and stage = p_stage and status <> 'expired'
  ) then
    raise exception 'Les questionnaires de cette étape ont déjà été envoyés.' using errcode = 'P0001';
  end if;

  foreach v_code in array engagement.stage_bundle(p_stage)
  loop
    select id into v_q
    from engagement.questionnaires
    where code = v_code and is_published
    order by version desc
    limit 1;

    continue when v_q is null;

    -- Pas de doublon : un questionnaire déjà en attente n'est pas renvoyé.
    continue when exists (
      select 1 from engagement.assignments
      where patient_id = p_patient and questionnaire_id = v_q
        and status in ('pending', 'in_progress')
    );

    insert into engagement.assignments
      (questionnaire_id, patient_id, status, filled_by, due_at, stage, assigned_by)
    values
      (v_q, p_patient, 'pending', 'patient', p_due, p_stage, auth.uid());
    v_count := v_count + 1;
  end loop;

  if v_count > 0 then
    v_user := engagement.patient_user_id(p_patient);
    if v_user is not null then
      perform shared.send_notification(
        v_user, 'questionnaires_to_fill',
        jsonb_build_object('stage', p_stage, 'count', v_count, 'due', p_due)
      );
    end if;
  end if;

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'assign_stage', 'patient', p_patient::text,
          jsonb_build_object('stage', p_stage, 'created', v_count, 'due', p_due));

  return v_count;
end;
$$;

-- N1 : rappel de questionnaire, un par jour au plus.
create or replace function engagement.send_questionnaire_reminder(p_assignment uuid)
returns timestamptz
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_a    engagement.assignments;
  v_role engagement.app_role := engagement.current_app_role();
  v_user uuid;
begin
  select * into v_a from engagement.assignments where id = p_assignment;
  if not found then
    raise exception 'Questionnaire introuvable.' using errcode = 'P0001';
  end if;

  if (
    v_role = 'secretary'
    or (v_role = 'coordinator' and shared.is_in_care_team(auth.uid(), v_a.patient_id))
  ) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  if v_a.status not in ('pending', 'in_progress') then
    raise exception 'Ce questionnaire n''attend plus de réponse.' using errcode = 'P0001';
  end if;

  if v_a.reminded_at is not null and v_a.reminded_at > now() - interval '24 hours' then
    raise exception 'Un rappel a déjà été envoyé il y a moins de 24 heures.' using errcode = 'P0001';
  end if;

  v_user := engagement.patient_user_id(v_a.patient_id);
  if v_user is null then
    raise exception 'Ce patient n''a pas encore de compte : le rappel ne peut pas partir.'
      using errcode = 'P0001';
  end if;

  perform shared.send_notification(
    v_user, 'questionnaire_reminder',
    jsonb_build_object('assignment', p_assignment, 'due', v_a.due_at)
  );

  update engagement.assignments
     set reminded_at = now(), reminder_count = reminder_count + 1
   where id = p_assignment;

  insert into engagement.audit_log (actor_id, action, entity, entity_id)
  values (auth.uid(), 'send_questionnaire_reminder', 'assignment', p_assignment::text);

  return now();
end;
$$;

-- Lecture d'une alerte par l'équipe de soins.
create or replace function engagement.acknowledge_alert(p_alert uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_patient uuid;
begin
  select patient_id into v_patient from engagement.score_alerts where id = p_alert;
  if v_patient is null then
    raise exception 'Alerte introuvable.' using errcode = 'P0001';
  end if;
  if engagement.may_read_clinical(v_patient) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  update engagement.score_alerts
     set acknowledged_at = now(), acknowledged_by = auth.uid(),
         ack_note = nullif(btrim(coalesce(left(p_note, 500), '')), '')
   where id = p_alert and acknowledged_at is null;

  insert into engagement.audit_log (actor_id, action, entity, entity_id)
  values (auth.uid(), 'acknowledge_alert', 'score_alert', p_alert::text);
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Perdus de vue (D3, D7)
--
-- Règle (seuils dans followup_rules, à confirmer avec les coordinatrices) :
-- un patient passe « à rappeler » s'il cumule N absences sans prévenir
-- depuis la dernière confirmation, OU s'il n'a eu aucun contact depuis X jours.
-- Un rendez-vous annulé en prévenant ne compte pas. Un patient en pause
-- (hospitalisation, vacances) n'est pas examiné jusqu'à la date de reprise.
-- La priorité est explicable : 1 = les deux critères, 2 = un seul.
-- « Perdu de vue » n'est jamais automatique : c'est la coordinatrice qui décide.
-- ---------------------------------------------------------------------------

create or replace function engagement.detect_lost_to_followup()
returns integer
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_rule      engagement.followup_rules;
  v_state     engagement.followup_states;
  v_appts     jsonb;
  v_missed    integer;
  v_attended  timestamptz;
  v_contact   timestamptz;
  v_days      integer;
  v_hit_miss  boolean;
  v_hit_days  boolean;
  v_reason    text;
  v_count     integer := 0;
begin
  if not engagement.is_service_context()
     and (engagement.current_app_role() in ('secretary', 'coordinator', 'admin')) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  select * into v_rule
  from engagement.followup_rules
  where is_active
  order by code
  limit 1;

  if not found then
    return 0;
  end if;

  for v_state in
    select * from engagement.followup_states
    where status in ('active', 'confirmed_active', 'paused', 'to_call')
  loop
    -- Sans parcours ouvert (groupe Soins), pas de perte de vue à surveiller.
    continue when shared.pathway_summary(v_state.patient_id) is null;

    if v_state.status = 'paused' then
      continue when v_state.paused_until is null or v_state.paused_until >= current_date;
      update engagement.followup_states
         set status = 'active', paused_until = null, reason = null, updated_at = now()
       where patient_id = v_state.patient_id;
      insert into engagement.followup_events (patient_id, outcome, note)
      values (v_state.patient_id, 'pause_ended', 'Fin de la pause prévue le ' || to_char(v_state.paused_until, 'DD/MM/YYYY'));
      v_state.status := 'active';
    end if;

    v_appts := coalesce(shared.appointments_for_patient(v_state.patient_id), '[]'::jsonb);

    select count(*) into v_missed
    from jsonb_array_elements(v_appts) a
    where a ->> 'status' = 'no_show'
      and (a ->> 'starts_at')::timestamptz < now()
      and (a ->> 'starts_at')::timestamptz > coalesce(v_state.resolved_at, '-infinity'::timestamptz);

    select max((a ->> 'starts_at')::timestamptz) into v_attended
    from jsonb_array_elements(v_appts) a
    where a ->> 'status' = 'attended'
      and (a ->> 'starts_at')::timestamptz < now();

    v_contact := greatest(v_state.last_seen_at, v_attended, v_state.resolved_at);
    v_days := case when v_contact is null then null else (current_date - v_contact::date) end;

    v_hit_miss := v_rule.missed_appointments is not null and v_missed >= v_rule.missed_appointments;
    v_hit_days := v_rule.days_without_contact is not null
                  and (v_days is null or v_days >= v_rule.days_without_contact);

    update engagement.followup_states
       set missed_count = v_missed, days_since_contact = v_days, updated_at = now()
     where patient_id = v_state.patient_id;

    continue when not (v_hit_miss or v_hit_days);

    v_reason := concat_ws(' · ',
      case when v_hit_miss then v_missed || ' absence(s) sans prévenir' end,
      case when v_hit_days then coalesce('aucun contact depuis ' || v_days || ' jours', 'aucun contact enregistré') end);

    update engagement.followup_states
       set status      = 'to_call',
           reason      = v_reason,
           priority    = case when v_hit_miss and v_hit_days then 1 else 2 end,
           detected_at = case when v_state.status = 'to_call' then detected_at else now() end,
           updated_at  = now()
     where patient_id = v_state.patient_id;

    if v_state.status <> 'to_call' then
      insert into engagement.followup_events (patient_id, outcome, note)
      values (v_state.patient_id, 'detected', v_reason);
      v_count := v_count + 1;
    end if;
  end loop;

  insert into engagement.audit_log (actor_id, action, entity, details)
  values (auth.uid(), 'detect_lost_to_followup', 'followup_states',
          jsonb_build_object('flagged', v_count, 'rule', v_rule.code));

  return v_count;
end;
$$;

-- D7 : décision après un appel ou une absence.
create or replace function engagement.resolve_followup(
  p_patient uuid,
  p_outcome text,
  p_note    text default null,
  p_until   date default null
)
returns void
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_role engagement.app_role := engagement.current_app_role();
  v_note text := nullif(btrim(coalesce(left(p_note, 500), '')), '');
begin
  if p_outcome not in ('still_active', 'no_answer', 'hospitalised', 'holiday',
                       'completed', 'deceased', 'lost', 'reactivate') then
    raise exception 'Décision inconnue.' using errcode = '22023';
  end if;

  -- Accueil et coordinatrice : toutes les décisions. Praticien de l'équipe :
  -- seulement confirmer la présence ou noter un appel sans réponse (D7).
  -- « Perdu de vue » est réservé à la coordinatrice (règle du 19/11).
  if (
    (v_role = 'coordinator' and shared.is_in_care_team(auth.uid(), p_patient))
    or (v_role = 'secretary' and p_outcome <> 'lost')
    or (v_role = 'practitioner' and p_outcome in ('still_active', 'no_answer')
        and shared.is_in_care_team(auth.uid(), p_patient))
  ) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  if not exists (select 1 from engagement.followup_states where patient_id = p_patient) then
    insert into engagement.followup_states (patient_id, status) values (p_patient, 'active');
  end if;

  if p_outcome in ('hospitalised', 'holiday') then
    if p_until is null or p_until <= current_date then
      raise exception 'Indiquez une date de reprise future.' using errcode = '22023';
    end if;
    update engagement.followup_states
       set status = 'paused', paused_until = p_until, priority = 0,
           reason = case p_outcome when 'hospitalised' then 'Hospitalisation' else 'Vacances' end,
           resolved_at = now(), updated_at = now()
     where patient_id = p_patient;
  elsif p_outcome = 'still_active' then
    update engagement.followup_states
       set status = 'confirmed_active', reason = null, priority = 0, paused_until = null,
           missed_count = 0, days_since_contact = 0,
           last_seen_at = now(), resolved_at = now(), updated_at = now()
     where patient_id = p_patient;
  elsif p_outcome = 'no_answer' then
    update engagement.followup_states
       set call_attempts = call_attempts + 1, last_call_at = now(), updated_at = now()
     where patient_id = p_patient;
  elsif p_outcome in ('completed', 'deceased') then
    update engagement.followup_states
       set status = 'closed', priority = 0, paused_until = null,
           reason = case p_outcome when 'completed' then 'Parcours terminé' else 'Décès' end,
           resolved_at = now(), updated_at = now()
     where patient_id = p_patient;
  elsif p_outcome = 'lost' then
    update engagement.followup_states
       set status = 'lost', priority = 0,
           reason = coalesce(v_note, 'Décision de la coordination'),
           resolved_at = now(), updated_at = now()
     where patient_id = p_patient;
  elsif p_outcome = 'reactivate' then
    update engagement.followup_states
       set status = 'active', reason = null, priority = 0, paused_until = null,
           missed_count = 0, last_seen_at = now(), resolved_at = now(), updated_at = now()
     where patient_id = p_patient;
  end if;

  insert into engagement.followup_events (patient_id, outcome, note, until_date, actor_id)
  values (p_patient, p_outcome, v_note, p_until, auth.uid());

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'resolve_followup', 'patient', p_patient::text,
          jsonb_build_object('outcome', p_outcome, 'until', p_until));
end;
$$;

-- ---------------------------------------------------------------------------
-- 11. Vues de l'équipe (D2, D9)
-- ---------------------------------------------------------------------------

-- Liste « mes patients ». La liste des patients d'une équipe appartient au
-- groupe Soins ; le contrat ne donne que is_in_care_team, on part donc des
-- patients connus d'Engagement et on filtre avec lui. L'accueil voit tous
-- les patients, sans aucune donnée clinique.
create or replace function engagement.my_patients()
returns table (
  patient_id        uuid,
  first_name        text,
  last_name         text,
  stage             text,
  started_at        date,
  next_review_at    date,
  followup_status   engagement.followup_status,
  followup_reason   text,
  pending_count     integer,
  overdue_count     integer,
  last_response_at  timestamptz,
  charter_signed    boolean,
  clinical          boolean,
  open_alerts       integer,
  ql2_first         numeric,
  ql2_last          numeric,
  k10_last          numeric
)
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
declare
  v_role engagement.app_role := engagement.current_app_role();
begin
  if (v_role in ('secretary', 'coordinator', 'practitioner')) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  return query
  with known as (
    select f.patient_id from engagement.followup_states f
    union
    select a.patient_id from engagement.assignments a
  ),
  visible as (
    select k.patient_id,
           (v_role in ('coordinator', 'practitioner')
            and shared.is_in_care_team(auth.uid(), k.patient_id)) as clinical
    from known k
  ),
  allowed as (
    -- Seuls les patients dont le parcours est ouvert apparaissent.
    select v.* from visible v
    where (v.clinical or v_role = 'secretary')
      and shared.pathway_summary(v.patient_id) is not null
  ),
  ql2 as (
    select r.patient_id,
           (array_agg(rs.value order by r.submitted_at asc))[1]  as first_value,
           (array_agg(rs.value order by r.submitted_at desc))[1] as last_value
    from engagement.responses r
    join engagement.response_scores rs on rs.response_id = r.id
    join engagement.scales s on s.id = rs.scale_id and s.code = 'QL2'
    group by r.patient_id
  ),
  k10 as (
    select r.patient_id,
           (array_agg(rs.value order by r.submitted_at desc))[1] as last_value
    from engagement.responses r
    join engagement.response_scores rs on rs.response_id = r.id
    join engagement.scales s on s.id = rs.scale_id and s.code = 'K10'
    group by r.patient_id
  )
  select
    al.patient_id,
    (shared.patient_info(al.patient_id) ->> 'first_name'),
    (shared.patient_info(al.patient_id) ->> 'last_name'),
    (shared.pathway_summary(al.patient_id) ->> 'stage'),
    (shared.pathway_summary(al.patient_id) ->> 'started_at')::date,
    (shared.pathway_summary(al.patient_id) ->> 'next_review_at')::date,
    f.status,
    f.reason,
    (select count(*)::int from engagement.assignments a
      where a.patient_id = al.patient_id and a.status in ('pending', 'in_progress')),
    (select count(*)::int from engagement.assignments a
      where a.patient_id = al.patient_id and a.status in ('pending', 'in_progress')
        and a.due_at is not null and a.due_at < now()),
    (select max(r.submitted_at) from engagement.responses r where r.patient_id = al.patient_id),
    exists (select 1 from engagement.consents c
             where c.patient_id = al.patient_id and c.consent_type = 'software' and c.granted),
    al.clinical,
    case when al.clinical then
      (select count(*)::int from engagement.score_alerts sa
        where sa.patient_id = al.patient_id and sa.acknowledged_at is null)
    end,
    case when al.clinical then q.first_value end,
    case when al.clinical then q.last_value end,
    case when al.clinical then k.last_value end
  from allowed al
  left join engagement.followup_states f on f.patient_id = al.patient_id
  left join ql2 q on q.patient_id = al.patient_id
  left join k10 k on k.patient_id = al.patient_id
  where shared.patient_info(al.patient_id) is not null;
end;
$$;

-- Fiche patient complète pour l'équipe. Un accès refusé est ENREGISTRÉ
-- (règle « un soignant hors de l'équipe ouvre une fiche : accès refusé et
-- enregistré ») : la fonction écrit le journal puis répond sans lever
-- d'erreur, pour que l'écriture ne soit pas annulée.
create or replace function engagement.patient_overview(p_patient uuid)
returns jsonb
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_access text := engagement.staff_access(p_patient);
  v_clin   boolean := v_access = 'clinical';
  v_info   jsonb;
  v_result jsonb;
begin
  if v_access = 'none' then
    insert into engagement.audit_log (actor_id, action, entity, entity_id)
    values (auth.uid(), 'access_denied', 'patient', p_patient::text);
    return jsonb_build_object('allowed', false);
  end if;

  v_info := shared.patient_info(p_patient);
  if v_info is null then
    return jsonb_build_object('allowed', true, 'found', false);
  end if;

  v_result := jsonb_build_object(
    'allowed', true,
    'found', true,
    'access', v_access,
    'patient', v_info - 'date_of_birth' || jsonb_build_object(
      'birth_year', extract(year from (v_info ->> 'date_of_birth')::date))
    ,
    'pathway', shared.pathway_summary(p_patient),
    'appointments', shared.appointments_for_patient(p_patient),
    'followup', (select to_jsonb(f) from engagement.followup_states f where f.patient_id = p_patient),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
               'outcome', e.outcome, 'note', e.note, 'until', e.until_date,
               'at', e.occurred_at, 'actor', p.full_name)
             order by e.occurred_at desc)
      from (select * from engagement.followup_events
             where patient_id = p_patient order by occurred_at desc limit 20) e
      left join engagement.profiles p on p.id = e.actor_id
    ), '[]'::jsonb),
    'consents', coalesce((
      select jsonb_agg(jsonb_build_object(
               'type', c.consent_type, 'granted', c.granted, 'signed_at', c.signed_at,
               'method', c.method, 'version', v.version)
             order by c.consent_type)
      from engagement.consents c
      join engagement.charter_versions v on v.id = c.charter_version_id
      where c.patient_id = p_patient
        and c.charter_version_id = (
          select c2.charter_version_id from engagement.consents c2
          where c2.patient_id = p_patient order by c2.signed_at desc limit 1)
    ), '[]'::jsonb),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'code', q.code, 'title', q.title, 'title_en', q.title_en,
               'stage', a.stage, 'status', a.status, 'due_at', a.due_at,
               'assigned_at', a.assigned_at, 'completed_at', a.completed_at,
               'filled_by', a.filled_by, 'reminded_at', a.reminded_at,
               'reminder_count', a.reminder_count)
             order by a.assigned_at desc)
      from engagement.assignments a
      join engagement.questionnaires q on q.id = a.questionnaire_id
      where a.patient_id = p_patient
    ), '[]'::jsonb),
    'alerts', case when v_clin then coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', sa.id, 'scale', s.code, 'label', s.label, 'label_en', s.label_en,
               'value', sa.value, 'previous', sa.previous_value, 'kind', sa.kind,
               'reason', sa.reason, 'created_at', sa.created_at,
               'acknowledged_at', sa.acknowledged_at, 'ack_note', sa.ack_note,
               'acknowledged_by', p.full_name, 'unit', s.unit)
             order by sa.acknowledged_at nulls first, sa.created_at desc)
      from engagement.score_alerts sa
      join engagement.scales s on s.id = sa.scale_id
      left join engagement.profiles p on p.id = sa.acknowledged_by
      where sa.patient_id = p_patient
    ), '[]'::jsonb) end,
    'series', case when v_clin then coalesce((
      select jsonb_agg(jsonb_build_object(
               'response_id', r.id, 'submitted_at', r.submitted_at, 'stage', a.stage,
               'questionnaire', q.code, 'filled_by', r.filled_by,
               'scale', s.code, 'label', s.label, 'label_en', s.label_en,
               'direction', s.direction, 'scoring', s.scoring, 'unit', s.unit,
               'min', s.score_min, 'max', s.score_max,
               'alert_below', s.alert_below, 'alert_above', s.alert_above,
               'value', rs.value, 'position', s.position)
             order by r.submitted_at, s.position)
      from engagement.responses r
      join engagement.assignments a on a.id = r.assignment_id
      join engagement.questionnaires q on q.id = r.questionnaire_id
      join engagement.response_scores rs on rs.response_id = r.id
      join engagement.scales s on s.id = rs.scale_id
      where r.patient_id = p_patient
    ), '[]'::jsonb) end
  );

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'view_patient', 'patient', p_patient::text,
          jsonb_build_object('access', v_access));

  return v_result;
end;
$$;

-- Liste d'appels : patients à rappeler, triés par une priorité explicable.
create or replace function engagement.call_list()
returns table (
  patient_id         uuid,
  first_name         text,
  last_name          text,
  phone              text,
  status             engagement.followup_status,
  reason             text,
  priority           integer,
  missed_count       integer,
  days_since_contact integer,
  call_attempts      integer,
  last_call_at       timestamptz,
  detected_at        timestamptz,
  paused_until       date,
  next_appointment   timestamptz,
  in_my_team         boolean
)
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
declare
  v_role engagement.app_role := engagement.current_app_role();
begin
  if (v_role in ('secretary', 'coordinator', 'practitioner')) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  return query
  select f.patient_id,
         shared.patient_info(f.patient_id) ->> 'first_name',
         shared.patient_info(f.patient_id) ->> 'last_name',
         shared.patient_info(f.patient_id) ->> 'phone',
         f.status, f.reason, f.priority, f.missed_count, f.days_since_contact,
         f.call_attempts, f.last_call_at, f.detected_at, f.paused_until,
         (select min((a ->> 'starts_at')::timestamptz)
            from jsonb_array_elements(shared.appointments_for_patient(f.patient_id)) a
           where a ->> 'status' = 'booked' and (a ->> 'starts_at')::timestamptz > now()),
         shared.is_in_care_team(auth.uid(), f.patient_id)
  from engagement.followup_states f
  where f.status in ('to_call', 'paused', 'lost')
    and (v_role in ('secretary', 'coordinator')
         or shared.is_in_care_team(auth.uid(), f.patient_id))
    and shared.patient_info(f.patient_id) is not null
    and shared.pathway_summary(f.patient_id) is not null
  order by case f.status when 'to_call' then 0 when 'paused' then 1 else 2 end,
           f.priority nulls last, f.missed_count desc, f.days_since_contact desc nulls first;
end;
$$;

-- ---------------------------------------------------------------------------
-- 12. Indicateurs anonymisés (D5) et export (D6)
--
-- Toujours : patients ayant consenti à la recherche (dernière décision),
-- agrégats seulement, et aucun chiffre sur moins de min_group_size()
-- réponses ou patients (affiché « moins de 5 »). Accessible à
-- l'administrateur et aux soignants (D5), jamais aux patients.
-- ---------------------------------------------------------------------------

create or replace function engagement.dashboard_summary(p_months integer default 12)
returns jsonb
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
declare
  v_min   integer := engagement.min_group_size();
  v_from  timestamptz;
  v_out   jsonb;
begin
  if (engagement.current_app_role() in ('admin', 'coordinator', 'practitioner')) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  if p_months is null or p_months not in (3, 6, 12, 24) then
    raise exception 'Période inconnue.' using errcode = '22023';
  end if;

  v_from := date_trunc('month', now()) - make_interval(months => p_months - 1);

  with cohort as (
    select patient_id from engagement.research_cohort()
  ),
  resp as (
    select r.id, r.patient_id, r.submitted_at, q.code as questionnaire, a.stage
    from engagement.responses r
    join engagement.questionnaires q on q.id = r.questionnaire_id
    join engagement.assignments a on a.id = r.assignment_id
    where r.patient_id in (select patient_id from cohort)
      and r.submitted_at >= v_from
  ),
  scores as (
    select resp.*, s.code as scale, s.label, s.label_en, s.direction, s.position, rs.value
    from resp
    join engagement.response_scores rs on rs.response_id = resp.id
    join engagement.scales s on s.id = rs.scale_id
  ),
  qol as (
    select scale, label, label_en, direction, position,
           count(*) as n, avg(value) as avg_value
    from scores where questionnaire = 'qlq_c30_initial'
    group by scale, label, label_en, direction, position
  ),
  firsts as (
    -- Premier QLQ-C30 de chaque patient (bilan initial) et dernier passage
    -- ultérieur (suivi ou final), pour mesurer l'évolution.
    select patient_id, scale, label, label_en, direction, position,
           (array_agg(value order by submitted_at asc))[1]  as first_value,
           (array_agg(value order by submitted_at desc))[1] as last_value,
           count(*) as passes
    from scores where questionnaire = 'qlq_c30_initial'
    group by patient_id, scale, label, label_en, direction, position
  ),
  change as (
    select scale, label, label_en, direction, position,
           count(*) as n, avg(first_value) as first_avg, avg(last_value) as last_avg
    from firsts where passes >= 2
    group by scale, label, label_en, direction, position
  ),
  k10 as (
    select case
             when value < 16 then 'low'
             when value < 22 then 'moderate'
             when value < 30 then 'high'
             else 'very_high'
           end as band,
           count(*) as n
    from scores where scale = 'K10'
    group by 1
  ),
  sat_items as (
    select qu.code, qu.label, qu.label_en, qu.position,
           count(*) as n, avg(an.value_int) as avg_value
    from resp
    join engagement.answers an on an.response_id = resp.id
    join engagement.questions qu on qu.id = an.question_id
    where resp.questionnaire = 'satisfaction'
    group by qu.code, qu.label, qu.label_en, qu.position
  ),
  trend as (
    select date_trunc('month', submitted_at)::date as month,
           count(*) as n, avg(value) as avg_value
    from scores where scale = 'QL2'
    group by 1
  ),
  fstatus0 as (
    select f.status::text as status, count(*) as n
    from engagement.followup_states f
    where f.patient_id in (select patient_id from cohort)
    group by 1
  ),
  fstatus as (
    select status, n,
           n < v_min
           or ((select count(*) from fstatus0 where n < v_min) = 1
               and n = (select min(n) from fstatus0 where n >= v_min)) as hidden
    from fstatus0
  )
  select jsonb_build_object(
    'period', jsonb_build_object('months', p_months, 'from', v_from, 'to', now()),
    'min_group', v_min,
    'cohort', (select count(*) from cohort),
    'patients_in_period', (select count(distinct patient_id) from resp),
    'responses_in_period', (select count(*) from resp),
    'qol', coalesce((select jsonb_agg(jsonb_build_object(
              'scale', scale, 'label', label, 'label_en', label_en, 'direction', direction,
              'n', case when n >= v_min then n end, 'suppressed', n < v_min,
              'avg', case when n >= v_min then round(avg_value, 1) end)
            order by position) from qol), '[]'::jsonb),
    'change', coalesce((select jsonb_agg(jsonb_build_object(
              'scale', scale, 'label', label, 'label_en', label_en, 'direction', direction,
              'n', case when n >= v_min then n end, 'suppressed', n < v_min,
              'first_avg', case when n >= v_min then round(first_avg, 1) end,
              'last_avg',  case when n >= v_min then round(last_avg, 1) end)
            order by position) from change), '[]'::jsonb),
    'k10', jsonb_build_object(
      'n', coalesce((select sum(n) from k10 where n >= v_min), 0),
      'partial', exists (select 1 from k10 where n < v_min),
      'bands', coalesce((select jsonb_agg(jsonb_build_object(
                  'band', b.band, 'n', case when coalesce(k.n, 0) >= v_min then k.n end,
                  'suppressed', coalesce(k.n, 0) between 1 and v_min - 1,
                  'zero', coalesce(k.n, 0) = 0)
                order by b.ord)
               from (values ('low', 1), ('moderate', 2), ('high', 3), ('very_high', 4)) b(band, ord)
               left join k10 k on k.band = b.band), '[]'::jsonb)),
    'satisfaction', jsonb_build_object(
      'n', coalesce((select count(*) from resp where questionnaire = 'satisfaction'), 0),
      'score', (select case when count(*) >= v_min then round(avg(value), 1) end
                  from scores where scale = 'SAT'),
      'items', coalesce((select jsonb_agg(jsonb_build_object(
                  'code', code, 'label', label, 'label_en', label_en,
                  'n', case when n >= v_min then n end,
                  'suppressed', n < v_min,
                  'avg', case when n >= v_min then round(avg_value, 2) end)
                order by position) from sat_items), '[]'::jsonb)),
    'trend', coalesce((select jsonb_agg(jsonb_build_object(
              'month', month, 'n', case when n >= v_min then n end, 'suppressed', n < v_min,
              'avg', case when n >= v_min then round(avg_value, 1) end)
            order by month) from trend), '[]'::jsonb),
    'followup', coalesce((select jsonb_agg(jsonb_build_object(
              'status', status, 'suppressed', hidden,
              'n', case when not hidden then n end)
            order by status) from fstatus), '[]'::jsonb)
  ) into v_out;

  return v_out;
end;
$$;

-- D6 : export pour la recherche et les financeurs.
--   aggregates : les indicateurs ci-dessus, à plat (une ligne par chiffre)
--   responses  : une ligne par passage de questionnaire, pseudonymisée :
--                identifiant tiré au hasard À CHAQUE export (deux exports ne
--                se recoupent pas), mois et non date, aucun nom, aucune date
--                de naissance, aucun commentaire libre.
-- Refusé s'il y a moins de min_group_size() patients consentants.
create or replace function engagement.research_export(p_kind text, p_months integer default 12)
returns jsonb
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_min   integer := engagement.min_group_size();
  v_salt  text := gen_random_uuid()::text;
  v_rows  jsonb;
  v_n     integer;
  v_from  timestamptz;
begin
  perform engagement.assert_admin();

  if p_kind not in ('aggregates', 'responses') then
    raise exception 'Type d''export inconnu.' using errcode = '22023';
  end if;
  if p_months is null or p_months not in (3, 6, 12, 24) then
    raise exception 'Période inconnue.' using errcode = '22023';
  end if;
  v_from := date_trunc('month', now()) - make_interval(months => p_months - 1);

  select count(*) into v_n from engagement.research_cohort();
  if v_n < v_min then
    raise exception 'Moins de % patients consentants : export impossible sans risque de ré-identification.', v_min
      using errcode = 'P0001';
  end if;

  if p_kind = 'responses' then
    select coalesce(jsonb_agg(x order by x ->> 'month', x ->> 'participant'), '[]'::jsonb)
      into v_rows
    from (
      select jsonb_build_object(
               'participant', 'P-' || upper(substr(md5(r.patient_id::text || v_salt), 1, 8)),
               'month', to_char(r.submitted_at, 'YYYY-MM'),
               'stage', coalesce(a.stage::text, 'non_renseigne'),
               'questionnaire', q.code,
               'version', q.version,
               'filled_by', r.filled_by
             ) || coalesce((
               select jsonb_object_agg(s.code, rs.value)
               from engagement.response_scores rs
               join engagement.scales s on s.id = rs.scale_id
               where rs.response_id = r.id
             ), '{}'::jsonb) as x
      from engagement.responses r
      join engagement.questionnaires q on q.id = r.questionnaire_id
      join engagement.assignments a on a.id = r.assignment_id
      where r.patient_id in (select patient_id from engagement.research_cohort())
        and r.submitted_at >= v_from
    ) t;
  else
    v_rows := engagement.dashboard_summary(p_months);
  end if;

  insert into engagement.audit_log (actor_id, action, entity, details)
  values (auth.uid(), 'research_export', 'export',
          jsonb_build_object('kind', p_kind, 'months', p_months,
                             'rows', case when p_kind = 'responses' then jsonb_array_length(v_rows) end));

  return v_rows;
end;
$$;

-- ---------------------------------------------------------------------------
-- 12 bis. Journal des modifications faites par l'administration
--
-- FAQ, catalogue des soins, règle de détection et seuils d'alerte : toute
-- modification faite par un utilisateur est inscrite au journal par la base
-- elle-même, quel que soit l'écran ou le script qui l'a faite. Les seeds,
-- exécutés hors de tout utilisateur, ne sont pas journalisés.
-- ---------------------------------------------------------------------------

create or replace function engagement.audit_admin_change()
returns trigger
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_action text := tg_argv[0];
  v_row    jsonb;
begin
  if engagement.is_service_context() or auth.uid() is null then
    return null;
  end if;

  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if tg_op = 'DELETE' and v_action = 'faq_save' then
    v_action := 'faq_delete';
  end if;

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (auth.uid(), v_action, tg_table_name, v_row ->> 'id',
          jsonb_build_object('op', lower(tg_op), 'code', v_row ->> 'code'));
  return null;
end;
$$;

revoke all on function engagement.audit_admin_change() from public;

create or replace trigger faq_entries_audit
  after insert or update or delete on engagement.faq_entries
  for each row execute function engagement.audit_admin_change('faq_save');

create or replace trigger care_catalogue_audit
  after insert or update or delete on engagement.care_catalogue
  for each row execute function engagement.audit_admin_change('catalogue_save');

create or replace trigger followup_rules_audit
  after insert or update or delete on engagement.followup_rules
  for each row execute function engagement.audit_admin_change('rules_save');

create or replace trigger scales_thresholds_audit
  after update of alert_below, alert_above, alert_delta on engagement.scales
  for each row execute function engagement.audit_admin_change('rules_save');

-- ---------------------------------------------------------------------------
-- 13. Droits d'exécution
-- ---------------------------------------------------------------------------

-- Une fonction neuve est exécutable par PUBLIC (donc par anon sur Supabase) :
-- on retire ce droit partout, puis on le rend au seul rôle authenticated.
revoke all on function engagement.min_group_size()                                   from public;
revoke all on function engagement.is_service_context()                               from public;
revoke all on function engagement.staff_access(uuid)                                 from public;
revoke all on function engagement.record_charter_on_site(uuid, uuid, boolean, boolean, boolean) from public;
revoke all on function engagement.stage_bundle(engagement.pathway_stage)             from public;
revoke all on function engagement.assign_stage(uuid, engagement.pathway_stage, date) from public;
revoke all on function engagement.send_questionnaire_reminder(uuid)                  from public;
revoke all on function engagement.acknowledge_alert(uuid, text)                      from public;
revoke all on function engagement.detect_lost_to_followup()                          from public;
revoke all on function engagement.resolve_followup(uuid, text, text, date)           from public;
revoke all on function engagement.my_patients()                                      from public;
revoke all on function engagement.patient_overview(uuid)                             from public;
revoke all on function engagement.call_list()                                        from public;
revoke all on function engagement.research_export(text, integer)                    from public;
revoke all on function engagement.dashboard_summary(integer)                         from public;

grant execute on function
  engagement.min_group_size(),
  engagement.is_service_context(),
  engagement.staff_access(uuid),
  engagement.submit_questionnaire(uuid, jsonb, text),
  engagement.sign_charter(uuid, boolean, boolean, boolean),
  engagement.record_charter_on_site(uuid, uuid, boolean, boolean, boolean),
  engagement.stage_bundle(engagement.pathway_stage),
  engagement.assign_stage(uuid, engagement.pathway_stage, date),
  engagement.send_questionnaire_reminder(uuid),
  engagement.acknowledge_alert(uuid, text),
  engagement.detect_lost_to_followup(),
  engagement.resolve_followup(uuid, text, text, date),
  engagement.my_patients(),
  engagement.patient_overview(uuid),
  engagement.call_list(),
  engagement.dashboard_summary(integer),
  engagement.research_export(text, integer),
  engagement.dashboard_trend()
to authenticated;

-- Fonctions internes : pas d'appel direct depuis l'application.
revoke all on function engagement.research_cohort() from public;
revoke all on function engagement.patient_user_id(uuid) from public;
