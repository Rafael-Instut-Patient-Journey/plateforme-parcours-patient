-- AI Clinic — données de démonstration de l'équipe Engagement
--
-- DONNÉES ENTIÈREMENT FICTIVES. Aucune donnée réelle de patient ne doit
-- entrer ici : les données de santé sont des données sensibles au sens du
-- RGPD et exigeraient un hébergement certifié HDS.
--
-- LICENCE EORTC. Le QLQ-C30 est protégé. Sa STRUCTURE (quels items forment
-- quelle échelle, quelle formule donne le score) est publiée dans le manuel
-- de scoring et peut être codée. Le TEXTE des trente items ne peut pas être
-- recopié ici. Les libellés ci-dessous sont donc des espaces réservés, à
-- remplacer une fois la licence obtenue auprès de l'Institut — vérification
-- inscrite au document de répartition.
--
-- À exécuter après les quatre migrations.

set search_path = engagement, public;

-- ---------------------------------------------------------------------------
-- Charte patient
-- ---------------------------------------------------------------------------

insert into engagement.charter_versions (id, version, body, published_at)
values (
  '10000000-0000-0000-0000-000000000001',
  'v1-2026',
  'Charte du patient de l''Institut Rafaël. [Texte intégral à fournir par l''Institut.]',
  now()
)
on conflict (version) do nothing;

-- ---------------------------------------------------------------------------
-- QLQ-C30, version initiale
-- ---------------------------------------------------------------------------

insert into engagement.questionnaires (id, code, version, title, description, is_published)
values (
  '20000000-0000-0000-0000-000000000001',
  'qlq_c30_initial', 1,
  'Questionnaire de qualité de vie (QLQ-C30)',
  'Trente questions sur votre état de santé et votre vie quotidienne. Comptez une quinzaine de minutes.',
  true
)
on conflict (code, version) do nothing;

-- Items 1 à 28 en 4 points, items 29 et 30 en 7 points.
do $$
declare
  v_q uuid := '20000000-0000-0000-0000-000000000001';
  i   integer;
begin
  if exists (select 1 from engagement.questions where questionnaire_id = v_q) then
    return;
  end if;

  for i in 1..30 loop
    insert into engagement.questions
      (questionnaire_id, position, code, label, type, value_min, value_max)
    values (
      v_q, i, 'q' || i,
      'Item QLQ-C30 n° ' || i || ' — texte à saisir après obtention de la licence EORTC',
      'likert', 1,
      case when i <= 28 then 4 else 7 end
    );
  end loop;
end;
$$;

-- Échelles du QLQ-C30 : regroupements et formules du manuel de scoring.
insert into engagement.scales
  (questionnaire_id, code, label, direction, item_codes, value_range, alert_below, alert_above, position)
values
  ('20000000-0000-0000-0000-000000000001', 'QL2', 'État de santé global',        'global',     array['q29','q30'],              6, 40, null,  1),
  ('20000000-0000-0000-0000-000000000001', 'PF2', 'Fonctionnement physique',     'functional', array['q1','q2','q3','q4','q5'], 3, 50, null,  2),
  ('20000000-0000-0000-0000-000000000001', 'RF2', 'Fonctionnement dans le rôle', 'functional', array['q6','q7'],                3, 50, null,  3),
  ('20000000-0000-0000-0000-000000000001', 'EF',  'Fonctionnement émotionnel',   'functional', array['q21','q22','q23','q24'],  3, 50, null,  4),
  ('20000000-0000-0000-0000-000000000001', 'CF',  'Fonctionnement cognitif',     'functional', array['q20','q25'],              3, 50, null,  5),
  ('20000000-0000-0000-0000-000000000001', 'SF',  'Fonctionnement social',       'functional', array['q26','q27'],              3, 50, null,  6),
  ('20000000-0000-0000-0000-000000000001', 'FA',  'Fatigue',                     'symptom',    array['q10','q12','q18'],        3, null, 60,   7),
  ('20000000-0000-0000-0000-000000000001', 'NV',  'Nausées et vomissements',     'symptom',    array['q14','q15'],              3, null, 60,   8),
  ('20000000-0000-0000-0000-000000000001', 'PA',  'Douleur',                     'symptom',    array['q9','q19'],               3, null, 60,   9),
  ('20000000-0000-0000-0000-000000000001', 'DY',  'Dyspnée',                     'symptom',    array['q8'],                     3, null, 60,  10),
  ('20000000-0000-0000-0000-000000000001', 'SL',  'Insomnie',                    'symptom',    array['q11'],                    3, null, 60,  11),
  ('20000000-0000-0000-0000-000000000001', 'AP',  'Perte d''appétit',            'symptom',    array['q13'],                    3, null, 60,  12),
  ('20000000-0000-0000-0000-000000000001', 'CO',  'Constipation',                'symptom',    array['q16'],                    3, null, 60,  13),
  ('20000000-0000-0000-0000-000000000001', 'DI',  'Diarrhée',                    'symptom',    array['q17'],                    3, null, 60,  14),
  ('20000000-0000-0000-0000-000000000001', 'FI',  'Difficultés financières',     'symptom',    array['q28'],                    3, null, 60,  15)
on conflict (questionnaire_id, code) do nothing;

-- ---------------------------------------------------------------------------
-- Questionnaire de satisfaction
--
-- Celui-ci est le nôtre : aucune licence en jeu, le texte est définitif.
-- ---------------------------------------------------------------------------

insert into engagement.questionnaires (id, code, version, title, description, is_published)
values (
  '20000000-0000-0000-0000-000000000002',
  'satisfaction', 1,
  'Votre avis sur votre venue',
  'Quatre questions, une minute. Notez de 1 (pas du tout satisfait) à 5 (très satisfait).',
  true
)
on conflict (code, version) do nothing;

insert into engagement.questions
  (questionnaire_id, position, code, label, type, value_min, value_max)
values
  ('20000000-0000-0000-0000-000000000002', 1, 's1', 'L''accueil à votre arrivée', 'likert', 1, 5),
  ('20000000-0000-0000-0000-000000000002', 2, 's2', 'Le temps d''attente avant votre rendez-vous', 'likert', 1, 5),
  ('20000000-0000-0000-0000-000000000002', 3, 's3', 'L''écoute et les explications du professionnel', 'likert', 1, 5),
  ('20000000-0000-0000-0000-000000000002', 4, 's4', 'La coordination entre les professionnels que vous avez vus', 'likert', 1, 5)
on conflict (questionnaire_id, position) do nothing;

insert into engagement.scales
  (questionnaire_id, code, label, direction, item_codes, value_range, alert_below, position)
values
  -- « global » et non « functional » : ici 5 = très satisfait, donc plus haut =
  -- mieux sans inversion. En « functional », un patient très satisfait
  -- obtenait 0 et déclenchait une alerte (corrigé le 09/12/2026).
  ('20000000-0000-0000-0000-000000000002', 'SAT', 'Satisfaction globale', 'global',
   array['s1','s2','s3','s4'], 4, 40, 1)
on conflict (questionnaire_id, code) do nothing;

-- ---------------------------------------------------------------------------
-- Règle de détection des perdus de vue
-- ---------------------------------------------------------------------------

insert into engagement.followup_rules (code, label, missed_appointments, days_without_contact)
values ('defaut', 'Aucun contact depuis 90 jours', 2, 90)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------------
-- FAQ
--
-- Les passages entre crochets sont à confirmer avec l'Institut : ils n'ont
-- pas été inventés.
-- ---------------------------------------------------------------------------

insert into engagement.faq_entries (question, answer, category, position) values
  ('À quoi sert le questionnaire de qualité de vie ?',
   'Il permet à votre équipe soignante de suivre votre état dans le temps et d''ajuster vos soins. Vos réponses sont comparées d''une fois sur l''autre.',
   'Questionnaires', 1),
  ('Que deviennent mes réponses ?',
   'Votre équipe soignante les consulte dans votre dossier. Elles n''entrent dans les statistiques de l''Institut, sans votre nom, que si vous avez accepté le consentement « recherche » de la charte.',
   'Confidentialité', 2),
  ('Puis-je changer d''avis sur la charte ?',
   'Oui. Contactez l''accueil de l''Institut : [procédure et coordonnées à confirmer avec l''Institut].',
   'Charte', 3),
  ('Je ne peux pas venir à un rendez-vous, que faire ?',
   'Dans « Rendez-vous », vous pouvez le déplacer ou l''annuler vous-même jusqu''à 24 heures avant. Passé ce délai, ou pour votre HDJ, prévenez l''accueil : [coordonnées à confirmer avec l''Institut].',
   'Rendez-vous', 4)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Patients de démonstration
--
-- Ces lignes appartiennent normalement à l'équipe Agenda : elles vivent dans
-- demo_shared et disparaîtront à l'intégration.
-- ---------------------------------------------------------------------------

insert into demo_shared.patients (id, first_name, last_name, date_of_birth, email, phone)
values (
  '30000000-0000-0000-0000-000000000001',
  'Claire', 'Fontaine', '1974-03-12', 'claire.fontaine@exemple.test', '06 00 00 00 01'
)
on conflict (id) do nothing;

insert into demo_shared.appointments (patient_id, starts_at, kind, status, practitioner)
values
  ('30000000-0000-0000-0000-000000000001', now() + interval '6 days',  'Consultation de suivi',   'booked', 'Dr Anne Lefèvre'),
  ('30000000-0000-0000-0000-000000000001', now() + interval '20 days', 'Activité physique adaptée','booked', 'C. Petit'),
  ('30000000-0000-0000-0000-000000000001', now() - interval '40 days', 'Journée HDJ',             'attended', 'Équipe HDJ')
on conflict do nothing;

insert into demo_shared.pathways (patient_id, stage, next_review_at, coordinator)
values ('30000000-0000-0000-0000-000000000001', 'Suivi à 3 mois', (now() + interval '45 days')::date, 'C. Dubois')
on conflict (patient_id) do nothing;

-- Un questionnaire de satisfaction en attente : point de départ de la démo.
insert into engagement.assignments (id, questionnaire_id, patient_id, status, filled_by)
values (
  '40000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000002',
  '30000000-0000-0000-0000-000000000001',
  'pending', 'patient'
)
on conflict (id) do nothing;

insert into engagement.followup_states (patient_id, status, last_seen_at)
values ('30000000-0000-0000-0000-000000000001', 'active', now() - interval '40 days')
on conflict (patient_id) do nothing;

-- ---------------------------------------------------------------------------
-- Historique anonyme
--
-- Sans historique, le tableau de bord est vide et ne montre rien de parlant.
-- Chaque réponse passe par un patient, un envoi et un calcul de score, comme
-- en vrai : c'est aussi un test du moteur de scoring.
-- ---------------------------------------------------------------------------

do $$
declare
  v_qlq      uuid := '20000000-0000-0000-0000-000000000001';
  v_charte   uuid := '10000000-0000-0000-0000-000000000001';
  v_patient  uuid;
  v_assign   uuid;
  v_response uuid;
  v_question record;
  v_when     timestamptz;
  v_value    integer;
  i          integer;
begin
  if (select count(*) from engagement.responses) > 0 then
    raise notice 'Historique déjà présent, rien à insérer.';
    return;
  end if;

  for i in 1..60 loop
    v_when := now() - (random() * 150 || ' days')::interval;

    insert into demo_shared.patients (first_name, last_name)
    values ('Patient', 'Démo ' || i)
    returning id into v_patient;

    -- Quatre patients sur cinq acceptent le consentement recherche.
    insert into engagement.consents (patient_id, charter_version_id, consent_type, granted)
    values
      (v_patient, v_charte, 'research',    i % 5 <> 0),
      (v_patient, v_charte, 'rct_sharing', i % 3 <> 0),
      (v_patient, v_charte, 'software',    true);

    insert into engagement.followup_states (patient_id, status, last_seen_at)
    values (
      v_patient,
      (case when i % 11 = 0 then 'to_call' else 'active' end)::engagement.followup_status,
      v_when
    );

    insert into engagement.assignments
      (questionnaire_id, patient_id, status, assigned_at, completed_at)
    values (v_qlq, v_patient, 'completed', v_when, v_when)
    returning id into v_assign;

    insert into engagement.responses
      (assignment_id, questionnaire_id, patient_id, submitted_at)
    values (v_assign, v_qlq, v_patient, v_when)
    returning id into v_response;

    for v_question in
      select id, code, value_max from engagement.questions
      where questionnaire_id = v_qlq order by position
    loop
      -- Les items de fatigue (10, 12, 18) sont tirés plus haut : un
      -- indicateur tout plat ne permet aucune discussion en réunion.
      v_value := case
        when v_question.code in ('q10', 'q12', 'q18')
          then 2 + floor(random() * 3)::int
        when v_question.value_max = 7
          then 4 + floor(random() * 4)::int
        else 1 + floor(random() * 3)::int
      end;

      insert into engagement.answers (response_id, question_id, value_int)
      values (v_response, v_question.id, least(v_value, v_question.value_max));
    end loop;

    perform engagement.compute_scores(v_response);
  end loop;

  raise notice '60 réponses fictives insérées et scorées.';
end;
$$;
