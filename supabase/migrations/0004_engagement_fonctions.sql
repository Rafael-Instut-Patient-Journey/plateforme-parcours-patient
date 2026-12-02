-- AI Clinic — fonctions de l'équipe Engagement
--
-- Trois groupes :
--   1. Le moteur : signer la charte, envoyer un questionnaire, calculer les
--      scores, détecter les perdus de vue.
--   2. Les deux fonctions partagées que NOUS possédons et que les autres
--      équipes appellent : shared.scores et shared.has_signed_charter.
--   3. Les indicateurs du tableau de bord : agrégats seulement, et
--      uniquement sur les patients ayant consenti à la recherche.

set search_path = engagement, public;

-- ---------------------------------------------------------------------------
-- Calcul des scores QLQ-C30
--
-- Formules du manuel de scoring de l'EORTC, ramenées sur 0 à 100 :
--   score brut  RS = moyenne des items de l'échelle
--   fonctionnel  S = (1 - (RS - 1) / étendue) × 100   → haut = bon
--   symptôme     S = ((RS - 1) / étendue) × 100       → haut = mauvais
--   état global  S = ((RS - 1) / étendue) × 100       → haut = bon, étendue 6
--
-- Règle des items manquants : si moins de la moitié des items de l'échelle
-- sont renseignés, le score n'est pas calculé. Le remplir quand même
-- fabriquerait un chiffre qui n'a pas de sens.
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
      and q.code = any (v_scale.item_codes)
      and a.value_int is not null;

    continue when v_total = 0 or v_answered * 2 < v_total;

    v_value := case v_scale.direction
      when 'functional' then (1 - (v_raw - 1) / v_scale.value_range) * 100
      else ((v_raw - 1) / v_scale.value_range) * 100
    end;

    insert into engagement.response_scores (response_id, scale_id, value, items_missing)
    values (p_response_id, v_scale.id, round(v_value, 2), v_total - v_answered);

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Alertes sur les scores préoccupants
--
-- Une alerte est levée quand un score franchit son seuil, ou quand il se
-- dégrade nettement par rapport à la fois précédente. Les seuils vivent dans
-- la table des échelles : ils sont à confirmer avec l'Institut.
-- ---------------------------------------------------------------------------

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
    order by r.submitted_at desc
    limit 1;

    v_reason := null;

    if v_row.direction in ('functional', 'global')
       and v_row.alert_below is not null
       and v_row.value < v_row.alert_below then
      v_reason := 'Score sous le seuil';
    elsif v_row.direction = 'symptom'
       and v_row.alert_above is not null
       and v_row.value > v_row.alert_above then
      v_reason := 'Score au-dessus du seuil';
    elsif v_previous is not null then
      if v_row.direction in ('functional', 'global') and v_row.value <= v_previous - 20 then
        v_reason := 'Dégradation de plus de 20 points';
      elsif v_row.direction = 'symptom' and v_row.value >= v_previous + 20 then
        v_reason := 'Aggravation de plus de 20 points';
      end if;
    end if;

    if v_reason is not null then
      insert into engagement.score_alerts
        (patient_id, response_id, scale_id, value, previous_value, reason)
      values
        (v_patient, p_response_id, v_row.id, v_row.value, v_previous,
         v_reason || ' — ' || v_row.label);
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Envoi d'un questionnaire
--
-- Une seule opération : enregistrer les réponses, calculer les scores, lever
-- les alertes, clore l'envoi. Un appel de fonction est une transaction ;
-- quatre appels depuis le navigateur n'en sont pas, et une coupure au milieu
-- laisserait une réponse à moitié enregistrée.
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
  v_response   uuid;
  v_item       jsonb;
begin
  select * into v_assignment from engagement.assignments where id = p_assignment_id;

  if not found then
    raise exception 'Questionnaire introuvable.' using errcode = 'P0001';
  end if;

  -- Le patient remplit le sien ; la secrétaire ou la coordinatrice peuvent
  -- remplir pour lui, comme le prévoit le document.
  --
  -- « is not true » et non « not (...) » : si current_patient_id() vaut NULL,
  -- la comparaison vaut NULL, « not NULL » vaut NULL, et un IF sur NULL ne
  -- déclenche pas. Écrit naïvement, ce contrôle laisse passer tout compte
  -- sans fiche patient.
  if (
    v_assignment.patient_id = engagement.current_patient_id()
    or v_role in ('secretary', 'coordinator')
  ) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  if v_assignment.status = 'completed' then
    raise exception 'Ce questionnaire a déjà été envoyé.' using errcode = 'P0001';
  end if;

  insert into engagement.responses
    (assignment_id, questionnaire_id, patient_id, comment)
  values (
    p_assignment_id,
    v_assignment.questionnaire_id,
    v_assignment.patient_id,
    nullif(btrim(coalesce(p_comment, '')), '')
  )
  returning id into v_response;

  for v_item in select * from jsonb_array_elements(p_answers)
  loop
    insert into engagement.answers (response_id, question_id, value_int, value_text)
    values (
      v_response,
      (v_item ->> 'question_id')::uuid,
      nullif(v_item ->> 'value_int', '')::integer,
      nullif(v_item ->> 'value_text', '')
    );
  end loop;

  perform engagement.compute_scores(v_response);
  perform engagement.raise_score_alerts(v_response);

  update engagement.assignments
     set status = 'completed', completed_at = now()
   where id = p_assignment_id;

  update engagement.followup_states
     set last_seen_at = now(), updated_at = now()
   where patient_id = v_assignment.patient_id;

  insert into engagement.audit_log (actor_id, action, entity, entity_id)
  values (auth.uid(), 'submit_questionnaire', 'response', v_response::text);

  return v_response;
end;
$$;

-- ---------------------------------------------------------------------------
-- Signature de la charte
--
-- Trois consentements séparés, enregistrés avec leur date et la version
-- acceptée. Le consentement « recherche » est celui qui fait entrer le
-- patient dans les indicateurs anonymes.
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

  insert into engagement.consents
    (patient_id, charter_version_id, consent_type, granted)
  values
    (v_patient, p_charter_version_id, 'research',    p_research),
    (v_patient, p_charter_version_id, 'rct_sharing', p_rct_sharing),
    (v_patient, p_charter_version_id, 'software',    p_software)
  on conflict (patient_id, charter_version_id, consent_type)
    do update set granted = excluded.granted, signed_at = now();

  insert into engagement.followup_states (patient_id, status, last_seen_at)
  values (v_patient, 'active', now())
  on conflict (patient_id) do update set last_seen_at = now(), updated_at = now();

  insert into engagement.audit_log (actor_id, action, entity, entity_id, details)
  values (
    auth.uid(), 'sign_charter', 'consent', v_patient::text,
    jsonb_build_object('research', p_research, 'rct_sharing', p_rct_sharing, 'software', p_software)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Détection des perdus de vue
--
-- Appelée par une tâche quotidienne (le binôme d'intégration la planifie).
-- La règle lit followup_rules : le seuil est un paramètre, pas une constante
-- cachée dans le code, parce qu'il sera discuté avec l'Institut.
-- ---------------------------------------------------------------------------

create or replace function engagement.detect_lost_to_followup()
returns integer
language plpgsql
security definer
set search_path = engagement, public
as $$
declare
  v_rule  engagement.followup_rules;
  v_count integer := 0;
begin
  select * into v_rule
  from engagement.followup_rules
  where is_active
  order by code
  limit 1;

  if not found then
    return 0;
  end if;

  with candidats as (
    select f.patient_id
    from engagement.followup_states f
    where f.status in ('active', 'confirmed_active')
      and v_rule.days_without_contact is not null
      and coalesce(f.last_seen_at, 'epoch'::timestamptz)
          < now() - make_interval(days => v_rule.days_without_contact)
  )
  update engagement.followup_states f
     set status = 'to_call',
         reason = v_rule.label,
         detected_at = now(),
         priority = 1,
         updated_at = now()
    from candidats c
   where f.patient_id = c.patient_id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- LES DEUX FONCTIONS QUE NOUS EXPOSONS AUX AUTRES ÉQUIPES
--
-- Signatures figées : c'est le contrat. Soins les appelle pour le dossier
-- patient et les revues, Agenda pour l'accueil.
-- ---------------------------------------------------------------------------

-- Propriétaire : Engagement.
-- Résultats du patient aux questionnaires et leur évolution dans le temps.
create or replace function shared.scores(p_patient uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
begin
  -- « is not true » : voir la note dans submit_questionnaire.
  if (
    p_patient = engagement.current_patient_id()
    or engagement.may_read_clinical(p_patient)
  ) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  return coalesce(
    (
      select jsonb_agg(x order by x ->> 'submitted_at')
      from (
        select jsonb_build_object(
                 'submitted_at', r.submitted_at,
                 'questionnaire', q.code,
                 'version', q.version,
                 'scales', (
                   select jsonb_agg(
                            jsonb_build_object(
                              'code', s.code,
                              'label', s.label,
                              'direction', s.direction,
                              'value', rs.value
                            )
                            order by s.position
                          )
                   from engagement.response_scores rs
                   join engagement.scales s on s.id = rs.scale_id
                   where rs.response_id = r.id
                 )
               ) as x
        from engagement.responses r
        join engagement.questionnaires q on q.id = r.questionnaire_id
        where r.patient_id = p_patient
      ) t
    ),
    '[]'::jsonb
  );
end;
$$;

-- Propriétaire : Engagement.
-- Le patient a-t-il signé la charte ? Oui ou non, rien d'autre.
-- Appelée par Agenda à l'accueil et par Soins.
create or replace function shared.has_signed_charter(p_patient uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
begin
  if (
    p_patient = engagement.current_patient_id()
    or engagement.current_app_role() in ('secretary', 'coordinator', 'practitioner')
  ) is not true then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  return exists (
    select 1 from engagement.consents
    where patient_id = p_patient and consent_type = 'software' and granted
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Indicateurs du tableau de bord
--
-- Trois garde-fous dans chaque fonction :
--   1. réservé au rôle admin ;
--   2. limité aux patients ayant consenti à la recherche ;
--   3. aucune ligne individuelle ne sort, seulement des moyennes et des
--      comptages, et seulement au-delà d'un effectif minimal.
-- ---------------------------------------------------------------------------

create or replace function engagement.assert_admin()
returns void
language plpgsql
stable
set search_path = engagement, public
as $$
begin
  -- « is distinct from » : un compte sans profil actif donne un rôle NULL, et
  -- « NULL <> 'admin' » vaut NULL, ce qui ne déclenche pas le refus.
  if engagement.current_app_role() is distinct from 'admin' then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
end;
$$;

create or replace function engagement.consenting_patients()
returns table (patient_id uuid)
language sql
stable
security definer
set search_path = engagement, public
as $$
  select c.patient_id
  from engagement.consents c
  where c.consent_type = 'research' and c.granted;
$$;

create or replace function engagement.dashboard_quality_of_life()
returns table (
  scale_code   text,
  scale_label  text,
  direction    engagement.scale_direction,
  average      numeric,
  responses    bigint
)
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
begin
  perform engagement.assert_admin();

  return query
  select s.code, s.label, s.direction,
         round(avg(rs.value), 1),
         count(*)
  from engagement.response_scores rs
  join engagement.scales s     on s.id = rs.scale_id
  join engagement.responses r  on r.id = rs.response_id
  where r.patient_id in (select p.patient_id from engagement.consenting_patients() p)
  group by s.code, s.label, s.direction, s.position
  having count(*) >= 5
  order by s.position;
end;
$$;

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
  where s.direction = 'global'
    and r.patient_id in (select p.patient_id from engagement.consenting_patients() p)
  group by 1
  order by 1;
end;
$$;

create or replace function engagement.dashboard_followup()
returns table (
  status   engagement.followup_status,
  patients bigint
)
language plpgsql
stable
security definer
set search_path = engagement, public
as $$
begin
  perform engagement.assert_admin();

  return query
  select f.status, count(*)
  from engagement.followup_states f
  group by f.status
  order by f.status;
end;
$$;

-- ---------------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------------

revoke all on function engagement.compute_scores(uuid)                          from public;
revoke all on function engagement.raise_score_alerts(uuid)                      from public;
revoke all on function engagement.submit_questionnaire(uuid, jsonb, text)       from public;
revoke all on function engagement.sign_charter(uuid, boolean, boolean, boolean) from public;
revoke all on function engagement.detect_lost_to_followup()                     from public;
revoke all on function engagement.consenting_patients()                         from public;
revoke all on function shared.scores(uuid)                                      from public;
revoke all on function shared.has_signed_charter(uuid)                          from public;

grant execute on function engagement.submit_questionnaire(uuid, jsonb, text)       to authenticated;
grant execute on function engagement.sign_charter(uuid, boolean, boolean, boolean) to authenticated;
grant execute on function engagement.dashboard_quality_of_life()                   to authenticated;
grant execute on function engagement.dashboard_trend()                             to authenticated;
grant execute on function engagement.dashboard_followup()                          to authenticated;
grant execute on function shared.scores(uuid)                                      to authenticated;
grant execute on function shared.has_signed_charter(uuid)                          to authenticated;
