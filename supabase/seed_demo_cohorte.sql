-- AI Clinic — Engagement : cohorte de démonstration (après seed_referentiel.sql)
--
-- DONNÉES ENTIÈREMENT FICTIVES. Noms, dates, rendez-vous et réponses sont
-- inventés pour faire vivre les écrans ; aucun ne décrit un vrai patient ni
-- un vrai soignant de l'Institut. L'interface l'affiche en permanence.
--
-- Les dates sont relatives au moment du chargement : la démonstration reste
-- cohérente quel que soit le jour où la base est recréée.
--
-- Les comptes (patient, coordinatrice, praticienne, accueil, admin) et leur
-- rattachement aux équipes de soins sont créés à part : par l'application en
-- mode local, par scripts/create-demo-users.mjs sur Supabase.

set search_path = engagement, public;

-- Hasard reproductible : même cohorte à chaque chargement.
select setseed(0.2026);

-- ---------------------------------------------------------------------------
-- Outil : enregistrer un passage de questionnaire complet
--
-- p_level : 0 = très bon état, 1 = très mauvais. p_extra peut :
--   * fixer un autre niveau pour une échelle  {"EF": 0.8}
--   * donner les réponses du module de suivi   {"i1": 64, "i2": 3, ...}
--   * donner la note de satisfaction           {"sat": 5}
-- Les réponses passent par le vrai moteur (compute_scores, raise_score_alerts).
-- ---------------------------------------------------------------------------

create or replace function pg_temp.demo_response(
  p_patient uuid,
  p_code    text,
  p_stage   engagement.pathway_stage,
  p_when    timestamptz,
  p_level   numeric,
  p_extra   jsonb default '{}'::jsonb,
  p_filled  engagement.filled_by default 'patient',
  p_alerts  boolean default true
)
returns uuid
language plpgsql
as $$
declare
  v_q        uuid;
  v_assign   uuid;
  v_response uuid;
  v_item     record;
  v_level    numeric;
  v_jitter   numeric;
  v_value    integer;
begin
  select id into v_q from engagement.questionnaires
  where code = p_code order by version desc limit 1;

  insert into engagement.assignments
    (questionnaire_id, patient_id, status, filled_by, assigned_at, completed_at, stage, due_at)
  values (v_q, p_patient, 'completed', p_filled, p_when - interval '2 days', p_when, p_stage,
          p_when + interval '5 days')
  returning id into v_assign;

  insert into engagement.responses
    (assignment_id, questionnaire_id, patient_id, submitted_at, filled_by)
  values (v_assign, v_q, p_patient, p_when, p_filled)
  returning id into v_response;

  for v_item in
    select q.id, q.code, q.position, q.value_min, q.value_max,
           (select s.code from engagement.scales s
             where s.questionnaire_id = v_q and q.code = any (s.item_codes) limit 1) as scale
    from engagement.questions q
    where q.questionnaire_id = v_q
    order by q.position
  loop
    if p_extra ? v_item.code then
      v_value := (p_extra ->> v_item.code)::integer;
    elsif p_code = 'satisfaction' then
      v_value := least(5, greatest(1, coalesce((p_extra ->> 'sat')::integer, 4)
                 - case when v_item.position = 2 then 1 else 0 end));
    else
      v_level := coalesce((p_extra ->> v_item.scale)::numeric, p_level);
      -- Petite variation déterministe d'un item à l'autre.
      v_jitter := ((v_item.position * 7) % 5 - 2) * 0.08;
      if v_item.scale = 'QL2' then
        -- État global : 7 = excellent, donc sens inverse.
        v_value := round(7 - (v_level + v_jitter) * 6);
      else
        v_value := round(v_item.value_min + (v_level + v_jitter) * (v_item.value_max - v_item.value_min));
      end if;
      v_value := least(v_item.value_max, greatest(v_item.value_min, v_value));
    end if;

    insert into engagement.answers (response_id, question_id, value_int)
    values (v_response, v_item.id, v_value);
  end loop;

  perform engagement.compute_scores(v_response);
  if p_alerts then
    perform engagement.raise_score_alerts(v_response);
  end if;

  return v_response;
end;
$$;

do $$
begin
  if exists (select 1 from demo_shared.patients where id = '30000000-0000-0000-0000-000000000002') then
    raise notice 'Cohorte déjà présente, rien à insérer.';
    return;
  end if;

  -- -------------------------------------------------------------------------
  -- Patients nommés (fictifs)
  -- -------------------------------------------------------------------------

  insert into demo_shared.patients (id, first_name, last_name, date_of_birth, email, phone) values
    ('30000000-0000-0000-0000-000000000002', 'Marie-Hélène', 'Garnier', '1963-05-02', 'mh.garnier@exemple.test',  '06 00 00 00 02'),
    ('30000000-0000-0000-0000-000000000003', 'Camille',      'Bernard', '1988-09-17', 'c.bernard@exemple.test',   '06 00 00 00 03'),
    ('30000000-0000-0000-0000-000000000004', 'Jean-Luc',     'Moreau',  '1955-01-23', 'jl.moreau@exemple.test',   '06 00 00 00 04'),
    ('30000000-0000-0000-0000-000000000005', 'Nadia',        'Benali',  '1974-11-08', 'n.benali@exemple.test',    '06 00 00 00 05'),
    ('30000000-0000-0000-0000-000000000006', 'Paul',         'Lambert', '1968-07-30', 'p.lambert@exemple.test',   '06 00 00 00 06'),
    ('30000000-0000-0000-0000-000000000007', 'Élise',        'Martin',  '1981-02-14', 'e.martin@exemple.test',    '06 00 00 00 07'),
    ('30000000-0000-0000-0000-000000000008', 'Thomas',       'Girard',  '1977-04-04', 't.girard@exemple.test',    '06 00 00 00 08'),
    ('30000000-0000-0000-0000-000000000009', 'Sylvie',       'Roux',    '1966-12-19', 's.roux@exemple.test',      '06 00 00 00 09');

  -- Parcours (bouchon du groupe Soins) : étape, début, soins choisis.
  update demo_shared.pathways
     set started_at = (now() - interval '40 days')::date,
         cares = array['apa', 'psychologie', 'nutrition']
   where patient_id = '30000000-0000-0000-0000-000000000001';

  insert into demo_shared.pathways (patient_id, stage, next_review_at, coordinator, started_at, cares) values
    ('30000000-0000-0000-0000-000000000002', 'Suivi à 6 mois',  (now() + interval '30 days')::date, 'C. Dubois', (now() - interval '150 days')::date, array['nutrition', 'apa', 'sophrologie']),
    ('30000000-0000-0000-0000-000000000003', 'Suivi à 3 mois',  (now() + interval '60 days')::date, 'C. Dubois', (now() - interval '100 days')::date, array['psychologie_travail', 'yoga', 'oncoesthetique']),
    ('30000000-0000-0000-0000-000000000004', 'Bilan final',     null,                               'C. Dubois', (now() - interval '200 days')::date, array['apa', 'kinesitherapie', 'groupe_paroles']),
    ('30000000-0000-0000-0000-000000000005', 'Suivi à 3 mois',  (now() + interval '14 days')::date, 'C. Dubois', (now() - interval '130 days')::date, array['nutrition', 'art_therapie', 'sophrologie']),
    ('30000000-0000-0000-0000-000000000006', 'Suivi à 3 mois',  (now() - interval '10 days')::date, 'C. Dubois', (now() - interval '160 days')::date, array['apa', 'psychologie']),
    ('30000000-0000-0000-0000-000000000007', 'Suivi à 3 mois',  (now() + interval '40 days')::date, 'C. Dubois', (now() - interval '70 days')::date,  array['reflexologie', 'cuisine_sante']),
    ('30000000-0000-0000-0000-000000000008', 'Avant l''HDJ',    null,                               'C. Dubois', null,                                array[]::text[]),
    ('30000000-0000-0000-0000-000000000009', 'Parcours terminé', null,                              'C. Dubois', (now() - interval '240 days')::date, array['nutrition', 'yoga']);

  -- Rendez-vous (bouchon du groupe Agenda). Statuts : booked, attended,
  -- cancelled (annulé en prévenant, ne compte pas), no_show (absent sans
  -- prévenir, compte pour la détection).
  insert into demo_shared.appointments (patient_id, starts_at, kind, status, practitioner) values
    ('30000000-0000-0000-0000-000000000001', now() - interval '25 days', 'Nutrition',                 'attended',  'L. Garcia'),
    ('30000000-0000-0000-0000-000000000001', now() - interval '12 days', 'Psychologie',               'cancelled', 'Dr Anne Lefèvre'),
    ('30000000-0000-0000-0000-000000000001', now() + interval '8 days',  'Psychologie',               'booked',    'Dr Anne Lefèvre'),

    ('30000000-0000-0000-0000-000000000002', now() - interval '150 days', 'Journée HDJ',              'attended',  'Équipe HDJ'),
    ('30000000-0000-0000-0000-000000000002', now() - interval '75 days',  'Consultation de suivi',    'attended',  'C. Dubois'),
    ('30000000-0000-0000-0000-000000000002', now() - interval '8 days',   'Sophrologie',              'attended',  'S. Laurent'),
    ('30000000-0000-0000-0000-000000000002', now() + interval '3 days',   'Activité physique adaptée','booked',    'C. Petit'),
    ('30000000-0000-0000-0000-000000000002', now() + interval '30 days',  'Consultation de suivi',    'booked',    'C. Dubois'),

    ('30000000-0000-0000-0000-000000000003', now() - interval '100 days', 'Journée HDJ',              'attended',  'Équipe HDJ'),
    ('30000000-0000-0000-0000-000000000003', now() - interval '20 days',  'Consultation de suivi',    'attended',  'C. Dubois'),
    ('30000000-0000-0000-0000-000000000003', now() + interval '2 days',   'Psychologie du travail',   'booked',    'Dr Anne Lefèvre'),

    ('30000000-0000-0000-0000-000000000004', now() - interval '200 days', 'Journée HDJ',              'attended',  'Équipe HDJ'),
    ('30000000-0000-0000-0000-000000000004', now() - interval '120 days', 'Consultation de suivi',    'attended',  'C. Dubois'),
    ('30000000-0000-0000-0000-000000000004', now() - interval '10 days',  'Bilan final',              'attended',  'C. Dubois'),

    ('30000000-0000-0000-0000-000000000005', now() - interval '130 days', 'Journée HDJ',              'attended',  'Équipe HDJ'),
    ('30000000-0000-0000-0000-000000000005', now() - interval '45 days',  'Nutrition',                'attended',  'L. Garcia'),
    ('30000000-0000-0000-0000-000000000005', now() - interval '21 days',  'Art-thérapie',             'no_show',   'C. Petit'),
    ('30000000-0000-0000-0000-000000000005', now() - interval '7 days',   'Sophrologie',              'no_show',   'S. Laurent'),
    ('30000000-0000-0000-0000-000000000005', now() + interval '14 days',  'Consultation de suivi',    'booked',    'C. Dubois'),

    ('30000000-0000-0000-0000-000000000006', now() - interval '160 days', 'Journée HDJ',              'attended',  'Équipe HDJ'),
    ('30000000-0000-0000-0000-000000000006', now() - interval '100 days', 'Activité physique adaptée','attended',  'C. Petit'),
    ('30000000-0000-0000-0000-000000000006', now() - interval '60 days',  'Psychologie',              'no_show',   'Dr Anne Lefèvre'),
    ('30000000-0000-0000-0000-000000000006', now() - interval '30 days',  'Activité physique adaptée','no_show',   'C. Petit'),
    ('30000000-0000-0000-0000-000000000006', now() - interval '10 days',  'Consultation de suivi',    'no_show',   'C. Dubois'),

    ('30000000-0000-0000-0000-000000000007', now() - interval '70 days',  'Journée HDJ',              'attended',  'Équipe HDJ'),
    ('30000000-0000-0000-0000-000000000007', now() - interval '35 days',  'Réflexologie',             'attended',  'S. Laurent'),
    ('30000000-0000-0000-0000-000000000007', now() - interval '5 days',   'Cuisine & pâtisserie santé','cancelled','L. Garcia'),

    ('30000000-0000-0000-0000-000000000008', now() + interval '3 days',   'Journée HDJ',              'booked',    'Équipe HDJ'),

    ('30000000-0000-0000-0000-000000000009', now() - interval '240 days', 'Journée HDJ',              'attended',  'Équipe HDJ'),
    ('30000000-0000-0000-0000-000000000009', now() - interval '35 days',  'Bilan final',              'attended',  'C. Dubois');

  -- Charte : enregistrée sur place à l'HDJ pour la plupart. Claire la signera
  -- en ligne pendant la démonstration (D4) ; Thomas n'est pas encore venu.
  insert into engagement.consents (patient_id, charter_version_id, consent_type, granted, signed_at, method)
  select p.id, '10000000-0000-0000-0000-000000000001', t.consent_type::engagement.consent_type,
         case when t.consent_type = 'research' then p.research else true end,
         now() - (p.days || ' days')::interval, 'on_site'
  from (values
    ('30000000-0000-0000-0000-000000000002'::uuid, 150, true),
    ('30000000-0000-0000-0000-000000000003'::uuid, 100, true),
    ('30000000-0000-0000-0000-000000000004'::uuid, 200, true),
    ('30000000-0000-0000-0000-000000000005'::uuid, 130, true),
    ('30000000-0000-0000-0000-000000000006'::uuid, 160, false),
    ('30000000-0000-0000-0000-000000000007'::uuid, 70,  true),
    ('30000000-0000-0000-0000-000000000009'::uuid, 240, true)
  ) as p(id, days, research)
  cross join (values ('research'), ('rct_sharing'), ('software')) as t(consent_type)
  on conflict (patient_id, charter_version_id, consent_type) do nothing;

  -- -------------------------------------------------------------------------
  -- Passages de questionnaires (via le moteur réel)
  -- -------------------------------------------------------------------------

  -- Claire : bilan initial à l'HDJ, il y a 40 jours. Le suivi l'attend.
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000001', 'qlq_c30_initial', 'initial', now() - interval '40 days', 0.45, '{"FA": 0.7}', 'secretary');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000001', 'k10',             'initial', now() - interval '40 days', 0.35, '{}', 'secretary');

  -- Marie-Hélène : nette amélioration entre l'HDJ et le suivi.
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000002', 'qlq_c30_initial', 'initial',  now() - interval '150 days', 0.60, '{"FA": 0.8, "PF2": 0.65}');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000002', 'k10',             'initial',  now() - interval '150 days', 0.45);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000002', 'qlq_c30_initial', 'followup', now() - interval '75 days',  0.35, '{"FA": 0.45}');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000002', 'k10',             'followup', now() - interval '75 days',  0.25);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000002', 'suivi_institut',  'followup', now() - interval '75 days',  0, '{"i1": 61, "i2": 4, "i3": 4, "i4": 2, "i5": 7}');

  -- Camille : dégradation émotionnelle au suivi, K10 très élevé → alertes.
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000003', 'qlq_c30_initial', 'initial',  now() - interval '100 days', 0.30, '{"EF": 0.30}');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000003', 'k10',             'initial',  now() - interval '100 days', 0.30);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000003', 'qlq_c30_initial', 'followup', now() - interval '20 days',  0.30, '{"EF": 0.95, "SL": 0.9}');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000003', 'k10',             'followup', now() - interval '20 days',  0.72);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000003', 'suivi_institut',  'followup', now() - interval '20 days',  0, '{"i1": 58, "i2": 1, "i3": 7, "i4": 3, "i5": 3}');

  -- Jean-Luc : parcours complet, du bilan initial au bilan final.
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000004', 'qlq_c30_initial', 'initial',  now() - interval '200 days', 0.65, '{"PF2": 0.8}', 'coordinator');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000004', 'k10',             'initial',  now() - interval '200 days', 0.40, '{}', 'coordinator');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000004', 'qlq_c30_initial', 'followup', now() - interval '120 days', 0.50, '{"PF2": 0.6}');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000004', 'k10',             'followup', now() - interval '120 days', 0.32);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000004', 'suivi_institut',  'followup', now() - interval '120 days', 0, '{"i1": 77, "i2": 2, "i3": 6, "i4": 5, "i5": 5}');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000004', 'qlq_c30_initial', 'final',    now() - interval '10 days',  0.30, '{"PF2": 0.4}');
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000004', 'k10',             'final',    now() - interval '10 days',  0.18);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000004', 'satisfaction',    'final',    now() - interval '10 days',  0, '{"sat": 5}');

  -- Nadia : bilan initial, puis deux absences sans prévenir.
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000005', 'qlq_c30_initial', 'initial', now() - interval '130 days', 0.50);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000005', 'k10',             'initial', now() - interval '130 days', 0.40);

  -- Paul : bilan initial seulement, plus aucun contact depuis 100 jours.
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000006', 'qlq_c30_initial', 'initial', now() - interval '160 days', 0.55);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000006', 'k10',             'initial', now() - interval '160 days', 0.50);

  -- Élise : bilan initial ; hospitalisée depuis, parcours en pause.
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000007', 'qlq_c30_initial', 'initial', now() - interval '70 days', 0.55);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000007', 'k10',             'initial', now() - interval '70 days', 0.45);

  -- Sylvie : parcours terminé il y a un mois.
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000009', 'qlq_c30_initial', 'initial', now() - interval '240 days', 0.55);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000009', 'k10',             'initial', now() - interval '240 days', 0.40);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000009', 'qlq_c30_initial', 'final',   now() - interval '35 days',  0.30);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000009', 'k10',             'final',   now() - interval '35 days',  0.22);
  perform pg_temp.demo_response('30000000-0000-0000-0000-000000000009', 'satisfaction',    'final',   now() - interval '35 days',  0, '{"sat": 4}');

  -- Les alertes de plus d'un mois ont été lues par la coordinatrice lors
  -- des bilans ; restent ouvertes les plus récentes (Camille).
  update engagement.score_alerts
     set acknowledged_at = created_at + interval '1 day',
         ack_note = 'Vu en consultation'
   where created_at < now() - interval '30 days';

  -- -------------------------------------------------------------------------
  -- Questionnaires en attente
  -- -------------------------------------------------------------------------

  -- Le satisfaction de seed.sql se remplit à la clôture (D8), pas au suivi :
  -- celui de Claire passe « expiré » et son lot de suivi le remplace.
  update engagement.assignments
     set status = 'expired', stage = 'final'
   where id = '40000000-0000-0000-0000-000000000001' and status = 'pending';

  insert into engagement.assignments (questionnaire_id, patient_id, status, filled_by, due_at, stage, assigned_at)
  select q.id, '30000000-0000-0000-0000-000000000001', 'pending', 'patient',
         now() + interval '6 days', 'followup', now() - interval '1 day'
  from engagement.questionnaires q
  where q.code in ('qlq_c30_initial', 'k10', 'suivi_institut');

  -- Nadia : suivi envoyé il y a trois semaines, en retard, déjà relancée une fois.
  insert into engagement.assignments
    (questionnaire_id, patient_id, status, filled_by, due_at, stage, assigned_at, reminded_at, reminder_count)
  select q.id, '30000000-0000-0000-0000-000000000005', 'pending', 'patient',
         now() - interval '8 days', 'followup', now() - interval '21 days', now() - interval '6 days', 1
  from engagement.questionnaires q
  where q.code in ('qlq_c30_initial', 'k10', 'suivi_institut');

  -- Thomas : bilan initial prévu le jour de son HDJ.
  insert into engagement.assignments (questionnaire_id, patient_id, status, filled_by, due_at, stage, assigned_at)
  select q.id, '30000000-0000-0000-0000-000000000008', 'pending', 'patient',
         now() + interval '3 days', 'initial', now() - interval '2 days'
  from engagement.questionnaires q
  where q.code in ('qlq_c30_initial', 'k10');

  -- -------------------------------------------------------------------------
  -- Suivi des présences
  -- -------------------------------------------------------------------------

  insert into engagement.followup_states (patient_id, status, last_seen_at) values
    ('30000000-0000-0000-0000-000000000002', 'active', now() - interval '8 days'),
    ('30000000-0000-0000-0000-000000000003', 'active', now() - interval '20 days'),
    ('30000000-0000-0000-0000-000000000004', 'active', now() - interval '10 days'),
    ('30000000-0000-0000-0000-000000000005', 'active', now() - interval '45 days'),
    ('30000000-0000-0000-0000-000000000006', 'active', now() - interval '100 days'),
    ('30000000-0000-0000-0000-000000000007', 'active', now() - interval '35 days'),
    ('30000000-0000-0000-0000-000000000008', 'active', now() - interval '6 days'),
    ('30000000-0000-0000-0000-000000000009', 'active', now() - interval '35 days')
  on conflict (patient_id) do nothing;

  update engagement.followup_states
     set last_seen_at = now() - interval '25 days'
   where patient_id = '30000000-0000-0000-0000-000000000001';

  -- Élise : hospitalisée, pause jusqu'à dans trois semaines.
  update engagement.followup_states
     set status = 'paused', paused_until = (now() + interval '20 days')::date,
         reason = 'Hospitalisation', resolved_at = now() - interval '4 days'
   where patient_id = '30000000-0000-0000-0000-000000000007';
  insert into engagement.followup_events (patient_id, outcome, note, until_date, occurred_at)
  values ('30000000-0000-0000-0000-000000000007', 'hospitalised', 'Prévenu par sa fille',
          (now() + interval '20 days')::date, now() - interval '4 days');

  -- Sylvie : parcours clôturé.
  update engagement.followup_states
     set status = 'closed', reason = 'Parcours terminé', resolved_at = now() - interval '30 days'
   where patient_id = '30000000-0000-0000-0000-000000000009';
  insert into engagement.followup_events (patient_id, outcome, occurred_at)
  values ('30000000-0000-0000-0000-000000000009', 'completed', now() - interval '30 days');

  -- Paul : un premier appel sans réponse la semaine dernière.
  update engagement.followup_states
     set call_attempts = 1, last_call_at = now() - interval '6 days'
   where patient_id = '30000000-0000-0000-0000-000000000006';
  insert into engagement.followup_events (patient_id, outcome, note, occurred_at)
  values ('30000000-0000-0000-0000-000000000006', 'no_answer', 'Messagerie, message laissé', now() - interval '6 days');

  -- -------------------------------------------------------------------------
  -- Historique anonyme enrichi (patients « Démo » de seed.sql)
  --
  -- Leurs réponses de seed.sql deviennent le bilan initial ; on ajoute le K10
  -- du même jour, puis un suivi et un bilan final quand le calendrier le
  -- permet. Pas d'alertes : ces patients n'ont pas d'équipe de soins.
  -- -------------------------------------------------------------------------

  declare
    v_row   record;
    v_base  numeric;
  begin
    for v_row in
      select a.id as assignment_id, a.patient_id, r.submitted_at,
             row_number() over (order by a.patient_id) as n
      from engagement.assignments a
      join engagement.responses r on r.assignment_id = a.id
      join demo_shared.patients p on p.id = a.patient_id
      where p.last_name like 'Démo %' and a.stage is null
    loop
      update engagement.assignments set stage = 'initial' where id = v_row.assignment_id;
      v_base := (0.3 + random() * 0.4)::numeric;

      perform pg_temp.demo_response(v_row.patient_id, 'k10', 'initial', v_row.submitted_at,
                                    v_base, '{}', 'patient', false);

      if v_row.submitted_at < now() - interval '60 days' and v_row.n % 4 <> 0 then
        perform pg_temp.demo_response(v_row.patient_id, 'qlq_c30_initial', 'followup',
          v_row.submitted_at + interval '60 days', greatest(0, v_base - 0.1 - random() * 0.15)::numeric,
          '{}', 'patient', false);
        perform pg_temp.demo_response(v_row.patient_id, 'k10', 'followup',
          v_row.submitted_at + interval '60 days', greatest(0, v_base - 0.08 - random() * 0.1)::numeric,
          '{}', 'patient', false);
      end if;

      if v_row.submitted_at < now() - interval '120 days' then
        perform pg_temp.demo_response(v_row.patient_id, 'qlq_c30_initial', 'final',
          v_row.submitted_at + interval '120 days', greatest(0, v_base - 0.2 - random() * 0.15)::numeric,
          '{}', 'patient', false);
        perform pg_temp.demo_response(v_row.patient_id, 'satisfaction', 'final',
          v_row.submitted_at + interval '121 days', 0,
          jsonb_build_object('sat', 4 + (v_row.n % 2)), 'patient', false);
      end if;
    end loop;
  end;

  -- -------------------------------------------------------------------------
  -- Détection des perdus de vue : appliquer la vraie règle
  -- -------------------------------------------------------------------------

  -- Horaires plausibles : créneaux de 30 minutes entre 9 h et 16 h 30
  -- (heure de Paris), jamais le week-end. Le jour reste du même côté
  -- d'aujourd'hui : un rendez-vous passé ne bascule pas dans le futur.
  update demo_shared.appointments a
     set starts_at = (
           (date_trunc('day', a.starts_at at time zone 'Europe/Paris')
             - case
                 when a.starts_at < now() and extract(isodow from a.starts_at at time zone 'Europe/Paris') = 6 then interval '1 day'
                 when a.starts_at < now() and extract(isodow from a.starts_at at time zone 'Europe/Paris') = 7 then interval '2 days'
                 when a.starts_at >= now() and extract(isodow from a.starts_at at time zone 'Europe/Paris') = 6 then interval '-2 days'
                 when a.starts_at >= now() and extract(isodow from a.starts_at at time zone 'Europe/Paris') = 7 then interval '-1 day'
                 else interval '0'
               end
             + make_interval(hours => 9 + abs(hashtext(a.id::text)) % 8,
                             mins  => 30 * (abs(hashtext(a.id::text || 'm')) % 2)))
         ) at time zone 'Europe/Paris'
   where date_trunc('day', a.starts_at) <> date_trunc('day', now());

  -- Un rendez-vous de Claire à moins de 24 h, quelle que soit l'heure où la
  -- base est créée : il montre le blocage des modifications (0006).
  insert into demo_shared.appointments (patient_id, starts_at, kind, practitioner)
  select '30000000-0000-0000-0000-000000000001',
         (case when l.maintenant::time < time '09:00'
               then date_trunc('day', l.maintenant) + interval '17 hours'
               else date_trunc('day', l.maintenant) + interval '1 day 9 hours' end) at time zone 'Europe/Paris',
         'Nutrition', 'L. Garcia'
  from (select now() at time zone 'Europe/Paris' as maintenant) l;

  perform engagement.detect_lost_to_followup();

  raise notice 'Cohorte de démonstration chargée.';
end;
$$;
