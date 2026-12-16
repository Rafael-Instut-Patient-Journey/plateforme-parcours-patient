-- AI Clinic — Engagement : données de référence (après seed.sql)
--
-- Ce ne sont pas des données de patients : questionnaires, libellés anglais,
-- texte de travail de la charte, catalogue des soins. Chaque contenu dit
-- d'où il vient et ce qui reste à valider. Rien n'est inventé sur
-- l'Institut : les passages entre crochets attendent sa réponse.
--
-- Rejouable : chaque insertion est protégée par « on conflict » ou « where ».

set search_path = engagement, public;

-- ---------------------------------------------------------------------------
-- Charte : version de travail
--
-- Rédigée à partir du compte rendu de la réunion du 19/11/2026 (section
-- « La charte patient » du cahier des charges). Le texte officiel reste à
-- fournir par l'Institut ; la question « papier ou en ligne ? » est ouverte.
-- ---------------------------------------------------------------------------

update engagement.charter_versions
   set body = $charte$Charte du patient de l'Institut Rafaël — version de travail

Cette version reprend les points relevés avec l'Institut le 19 novembre 2026. [Texte officiel à fournir par l'Institut.]

Vos soins
Les soins de l'Institut Rafaël sont gratuits et sans obligation. Votre parcours est construit avec vous, à partir de vos besoins et de vos objectifs.

Vos rendez-vous
Vous vous engagez à honorer vos rendez-vous, ou à prévenir le soignant lorsque vous ne pouvez pas venir.

Vos consentements
Trois consentements vous sont demandés séparément : l'évaluation anonyme des soins pour la recherche, le partage des comptes rendus entre les soignants qui vous suivent (notamment en réunion de concertation transdisciplinaire), et l'utilisation des logiciels de l'Institut.$charte$
 where version = 'v1-2026'
   and body like '%[Texte intégral à fournir%';

-- ---------------------------------------------------------------------------
-- QLQ-C30 : présentation, libellés anglais, libellés de réponse
--
-- Le texte des items reste sous licence EORTC. On n'affiche que le THÈME de
-- chaque item, déduit de la structure publiée des échelles.
-- ---------------------------------------------------------------------------

update engagement.questionnaires
   set title_en          = 'Quality of life questionnaire (QLQ-C30)',
       description_en    = 'Thirty questions about your health and daily life. Allow about fifteen minutes.',
       estimated_minutes = 15,
       instrument_note   = 'EORTC QLQ-C30 : texte officiel des 30 items sous licence, à intégrer après accord de l''Institut avec l''EORTC. Seuils d''alerte provisoires, à valider par l''équipe médicale.'
 where id = '20000000-0000-0000-0000-000000000001';

do $$
declare
  v_q     uuid := '20000000-0000-0000-0000-000000000001';
  v_item  record;
  v_theme text;
  v_theme_en text;
begin
  for v_item in
    select q.id, q.position, q.value_max,
           (select s.label from engagement.scales s
             where s.questionnaire_id = v_q and q.code = any (s.item_codes) limit 1) as theme,
           (select s.code from engagement.scales s
             where s.questionnaire_id = v_q and q.code = any (s.item_codes) limit 1) as theme_code
    from engagement.questions q
    where q.questionnaire_id = v_q
      and q.label like 'Item QLQ-C30 n°%'
  loop
    v_theme := coalesce(v_item.theme, 'Situation générale');
    v_theme_en := case v_item.theme_code
      when 'QL2' then 'Global health status'
      when 'PF2' then 'Physical functioning'
      when 'RF2' then 'Role functioning'
      when 'EF'  then 'Emotional functioning'
      when 'CF'  then 'Cognitive functioning'
      when 'SF'  then 'Social functioning'
      when 'FA'  then 'Fatigue'
      when 'NV'  then 'Nausea and vomiting'
      when 'PA'  then 'Pain'
      when 'DY'  then 'Dyspnoea'
      when 'SL'  then 'Insomnia'
      when 'AP'  then 'Appetite loss'
      when 'CO'  then 'Constipation'
      when 'DI'  then 'Diarrhoea'
      when 'FI'  then 'Financial difficulties'
      else 'General situation'
    end;

    update engagement.questions
       set label = 'Question ' || v_item.position || ' · ' || v_theme
                   || ' — texte officiel EORTC à intégrer',
           label_en = 'Question ' || v_item.position || ' · ' || v_theme_en
                   || ' — official EORTC wording to be added',
           context = case
             when v_item.position between 8 and 28 then 'Au cours de la semaine passée'
             when v_item.position >= 29 then 'Entourez le chiffre qui correspond le mieux à votre situation'
           end,
           context_en = case
             when v_item.position between 8 and 28 then 'During the past week'
             when v_item.position >= 29 then 'Choose the number that best applies to you'
           end,
           options = case
             when v_item.value_max = 4 then
               '[{"value":1,"fr":"Pas du tout","en":"Not at all"},
                 {"value":2,"fr":"Un peu","en":"A little"},
                 {"value":3,"fr":"Assez","en":"Quite a bit"},
                 {"value":4,"fr":"Beaucoup","en":"Very much"}]'::jsonb
             else
               '[{"value":1,"fr":"1 · Très mauvais","en":"1 · Very poor"},
                 {"value":2,"fr":"2","en":"2"},{"value":3,"fr":"3","en":"3"},
                 {"value":4,"fr":"4","en":"4"},{"value":5,"fr":"5","en":"5"},
                 {"value":6,"fr":"6","en":"6"},
                 {"value":7,"fr":"7 · Excellent","en":"7 · Excellent"}]'::jsonb
           end
     where id = v_item.id;
  end loop;
end;
$$;

update engagement.scales s
   set label_en = v.label_en, unit = '/100'
  from (values
    ('QL2', 'Global health status'), ('PF2', 'Physical functioning'),
    ('RF2', 'Role functioning'),     ('EF',  'Emotional functioning'),
    ('CF',  'Cognitive functioning'),('SF',  'Social functioning'),
    ('FA',  'Fatigue'),              ('NV',  'Nausea and vomiting'),
    ('PA',  'Pain'),                 ('DY',  'Dyspnoea'),
    ('SL',  'Insomnia'),             ('AP',  'Appetite loss'),
    ('CO',  'Constipation'),         ('DI',  'Diarrhoea'),
    ('FI',  'Financial difficulties')
  ) as v(code, label_en)
 where s.questionnaire_id = '20000000-0000-0000-0000-000000000001'
   and s.code = v.code;

-- ---------------------------------------------------------------------------
-- Satisfaction (D8) : libellés anglais et libellés de réponse
-- ---------------------------------------------------------------------------

update engagement.questionnaires
   set title_en          = 'Your feedback on your care',
       description_en    = 'Four questions, one minute. Rate from 1 (not at all satisfied) to 5 (very satisfied).',
       estimated_minutes = 1,
       instrument_note   = 'Questionnaire de l''équipe Engagement. Contenu définitif à confirmer avec les coordinatrices (question ouverte du cahier des charges).'
 where id = '20000000-0000-0000-0000-000000000002';

update engagement.questions q
   set label_en = v.label_en,
       context = 'Votre satisfaction',
       context_en = 'Your satisfaction',
       options = '[{"value":1,"fr":"Pas du tout satisfait","en":"Not at all satisfied"},
                   {"value":2,"fr":"Peu satisfait","en":"Slightly satisfied"},
                   {"value":3,"fr":"Moyennement satisfait","en":"Moderately satisfied"},
                   {"value":4,"fr":"Satisfait","en":"Satisfied"},
                   {"value":5,"fr":"Très satisfait","en":"Very satisfied"}]'::jsonb
  from (values
    ('s1', 'How you were welcomed on arrival'),
    ('s2', 'The waiting time before your appointment'),
    ('s3', 'How well the professional listened and explained'),
    ('s4', 'How well the professionals you saw worked together')
  ) as v(code, label_en)
 where q.questionnaire_id = '20000000-0000-0000-0000-000000000002'
   and q.code = v.code;

update engagement.scales
   set label_en = 'Overall satisfaction', unit = '/100'
 where questionnaire_id = '20000000-0000-0000-0000-000000000002' and code = 'SAT';

-- ---------------------------------------------------------------------------
-- K10 (D9) : échelle de détresse psychologique de Kessler
--
-- Libre d'utilisation. Les items anglais sont ceux de l'échelle originale ;
-- les libellés français sont une TRADUCTION DE TRAVAIL, à remplacer par la
-- version française validée utilisée dans EasyMedStat.
-- Score = somme des 10 items (10 à 50). Lecture usuelle (Andrews et Slade,
-- 2001) : 10-15 faible, 16-21 modérée, 22-29 élevée, 30-50 très élevée.
-- Alerte à 30 et plus : seuil provisoire, à confirmer par l'équipe.
-- ---------------------------------------------------------------------------

insert into engagement.questionnaires
  (id, code, version, title, title_en, description, description_en, estimated_minutes,
   instrument_note, is_published)
values (
  '20000000-0000-0000-0000-000000000003', 'k10', 1,
  'Questionnaire sur votre moral (K10)',
  'How you have been feeling (K10)',
  'Dix questions sur ce que vous avez ressenti au cours des 30 derniers jours. Environ 3 minutes.',
  'Ten questions about how you have felt during the last 30 days. About 3 minutes.',
  3,
  'Échelle K10 de Kessler. Traduction française de travail, à remplacer par la version validée utilisée dans EasyMedStat. Lecture : 10-15 faible, 16-21 modérée, 22-29 élevée, 30-50 très élevée (Andrews et Slade, 2001). Alerte à 30 : provisoire.',
  true
)
on conflict (code, version) do nothing;

insert into engagement.questions
  (questionnaire_id, position, code, label, label_en, context, context_en, type, value_min, value_max, options)
select '20000000-0000-0000-0000-000000000003', v.pos, 'k' || v.pos, v.fr, v.en,
       'Au cours des 30 derniers jours, à quelle fréquence…',
       'During the last 30 days, about how often…',
       'likert', 1, 5,
       '[{"value":1,"fr":"Jamais","en":"None of the time"},
         {"value":2,"fr":"Rarement","en":"A little of the time"},
         {"value":3,"fr":"Parfois","en":"Some of the time"},
         {"value":4,"fr":"La plupart du temps","en":"Most of the time"},
         {"value":5,"fr":"Tout le temps","en":"All of the time"}]'::jsonb
from (values
  (1,  'vous êtes-vous senti épuisé sans raison valable ?',            'did you feel tired out for no good reason?'),
  (2,  'vous êtes-vous senti nerveux ?',                              'did you feel nervous?'),
  (3,  'vous êtes-vous senti si nerveux que rien ne pouvait vous calmer ?', 'did you feel so nervous that nothing could calm you down?'),
  (4,  'vous êtes-vous senti désespéré ?',                             'did you feel hopeless?'),
  (5,  'vous êtes-vous senti agité ou incapable de tenir en place ?',  'did you feel restless or fidgety?'),
  (6,  'vous êtes-vous senti si agité que vous ne pouviez pas rester assis ?', 'did you feel so restless you could not sit still?'),
  (7,  'vous êtes-vous senti déprimé ?',                               'did you feel depressed?'),
  (8,  'avez-vous eu le sentiment que tout vous demandait un effort ?',      'did you feel that everything was an effort?'),
  (9,  'vous êtes-vous senti si triste que rien ne pouvait vous remonter le moral ?', 'did you feel so sad that nothing could cheer you up?'),
  (10, 'vous êtes-vous senti bon à rien ?',                           'did you feel worthless?')
) as v(pos, fr, en)
on conflict (questionnaire_id, position) do nothing;

insert into engagement.scales
  (questionnaire_id, code, label, label_en, direction, item_codes, value_range,
   alert_below, alert_above, alert_delta, scoring, score_min, score_max, unit, position)
values (
  '20000000-0000-0000-0000-000000000003', 'K10',
  'Détresse psychologique (K10)', 'Psychological distress (K10)',
  'symptom', array['k1','k2','k3','k4','k5','k6','k7','k8','k9','k10'], 4,
  null, 29, null, 'sum', 10, 50, '/50', 1
)
on conflict (questionnaire_id, code) do nothing;

-- ---------------------------------------------------------------------------
-- Questions de suivi de l'Institut (étape 6 de la répartition du travail)
--
-- L'Institut veut ajouter au QLQ-C30 de suivi : poids, activité physique,
-- fatigue, douleur, état psychologique. Elles forment un module à part :
-- le QLQ-C30 est un instrument sous licence qu'on ne modifie pas.
-- Formulations et échelles PROPOSÉES par l'équipe Engagement, à valider par
-- les coordinatrices. Aucun seuil d'alerte tant qu'il n'est pas fixé.
-- ---------------------------------------------------------------------------

insert into engagement.questionnaires
  (id, code, version, title, title_en, description, description_en, estimated_minutes,
   instrument_note, is_published)
values (
  '20000000-0000-0000-0000-000000000004', 'suivi_institut', 1,
  'Questions de suivi de l''Institut',
  'Institute follow-up questions',
  'Cinq questions courtes sur votre poids, votre activité, votre fatigue, votre douleur et votre moral. Environ 2 minutes.',
  'Five short questions about your weight, activity, fatigue, pain and mood. About 2 minutes.',
  2,
  'Thèmes demandés par l''Institut ; formulations et échelles proposées par l''équipe Engagement, à valider. Pas de seuil d''alerte tant qu''il n''est pas fixé.',
  true
)
on conflict (code, version) do nothing;

insert into engagement.questions
  (questionnaire_id, position, code, label, label_en, type, value_min, value_max, options)
values
  ('20000000-0000-0000-0000-000000000004', 1, 'i1',
   'Quel est votre poids aujourd''hui, en kilos ?',
   'What is your weight today, in kilograms?', 'numeric', 30, 250, null),
  ('20000000-0000-0000-0000-000000000004', 2, 'i2',
   'Au cours des 7 derniers jours, combien de jours avez-vous eu au moins 30 minutes d''activité physique ?',
   'Over the last 7 days, on how many days did you do at least 30 minutes of physical activity?',
   'choice', 0, 7, null),
  ('20000000-0000-0000-0000-000000000004', 3, 'i3',
   'Votre fatigue aujourd''hui, de 0 (aucune) à 10 (la pire imaginable)',
   'Your fatigue today, from 0 (none) to 10 (worst imaginable)', 'choice', 0, 10, null),
  ('20000000-0000-0000-0000-000000000004', 4, 'i4',
   'Votre douleur aujourd''hui, de 0 (aucune) à 10 (la pire imaginable)',
   'Your pain today, from 0 (none) to 10 (worst imaginable)', 'choice', 0, 10, null),
  ('20000000-0000-0000-0000-000000000004', 5, 'i5',
   'Votre moral aujourd''hui, de 0 (très mauvais) à 10 (excellent)',
   'Your mood today, from 0 (very poor) to 10 (excellent)', 'choice', 0, 10, null)
on conflict (questionnaire_id, position) do nothing;

insert into engagement.scales
  (questionnaire_id, code, label, label_en, direction, item_codes, value_range,
   alert_below, alert_above, alert_delta, scoring, score_min, score_max, unit, position)
values
  ('20000000-0000-0000-0000-000000000004', 'WT',   'Poids',                   'Weight',                'global',  array['i1'], 1, null, null, null, 'raw', 30, 150, 'kg', 1),
  ('20000000-0000-0000-0000-000000000004', 'PAD',  'Jours actifs (sur 7)',    'Active days (out of 7)','global',  array['i2'], 1, null, null, null, 'raw', 0, 7,    '/7', 2),
  ('20000000-0000-0000-0000-000000000004', 'FA10', 'Fatigue (sur 10)',        'Fatigue (out of 10)',   'symptom', array['i3'], 1, null, null, null, 'raw', 0, 10,   '/10', 3),
  ('20000000-0000-0000-0000-000000000004', 'PA10', 'Douleur (sur 10)',        'Pain (out of 10)',      'symptom', array['i4'], 1, null, null, null, 'raw', 0, 10,   '/10', 4),
  ('20000000-0000-0000-0000-000000000004', 'MO10', 'Moral (sur 10)',          'Mood (out of 10)',      'global',  array['i5'], 1, null, null, null, 'raw', 0, 10,   '/10', 5)
on conflict (questionnaire_id, code) do nothing;

-- ---------------------------------------------------------------------------
-- Règle de détection : libellé qui dit vraiment ce qu'elle fait
-- ---------------------------------------------------------------------------

update engagement.followup_rules
   set label = '2 absences sans prévenir, ou 90 jours sans contact (seuils provisoires)'
 where code = 'defaut' and label = 'Aucun contact depuis 90 jours';

-- ---------------------------------------------------------------------------
-- FAQ : traductions, et deux réponses qui décrivent ce que fait la plateforme
-- ---------------------------------------------------------------------------

update engagement.faq_entries f
   set question_en = v.q_en, answer_en = v.a_en
  from (values
    ('À quoi sert le questionnaire de qualité de vie ?',
     'What is the quality of life questionnaire for?',
     'It helps your care team follow how you are doing over time and adjust your care. Your answers are compared from one time to the next.'),
    ('Que deviennent mes réponses ?',
     'What happens to my answers?',
     'Your care team reads them in your record. They are included in the Institute''s statistics, without your name, only if you accepted the "research" consent in the charter.'),
    ('Puis-je changer d''avis sur la charte ?',
     'Can I change my mind about the charter?',
     'Yes. Contact the Institute''s reception: [procedure and contact details to be confirmed with the Institute].'),
    ('Je ne peux pas venir à un rendez-vous, que faire ?',
     'I cannot come to an appointment. What should I do?',
     'Under "Appointments", you can move or cancel it yourself up to 24 hours before. After that, or for your day-hospital assessment, let reception know: [contact details to be confirmed with the Institute].')
  ) as v(q_fr, q_en, a_en)
 where f.question = v.q_fr and f.question_en is null;

insert into engagement.faq_entries (question, answer, question_en, answer_en, category, position)
select v.q, v.a, v.q_en, v.a_en, v.cat, v.pos
from (values
  ('Puis-je remplir mes questionnaires avec quelqu''un ?',
   'Oui. Vous pouvez les remplir seul depuis cet espace, ou à l''Institut avec la secrétaire ou votre coordinatrice, qui les saisit avec vous.',
   'Can I fill in my questionnaires with someone?',
   'Yes. You can fill them in on your own here, or at the Institute with the secretary or your coordinator, who enters them with you.',
   'Questionnaires', 5),
  ('Puis-je m''arrêter au milieu d''un questionnaire ?',
   'Oui. Vos réponses sont gardées sur l''appareil que vous utilisez : vous reprendrez là où vous vous êtes arrêté. Rien n''est envoyé à votre équipe tant que vous n''avez pas validé.',
   'Can I stop halfway through a questionnaire?',
   'Yes. Your answers are kept on the device you are using, so you can pick up where you left off. Nothing is sent to your care team until you submit.',
   'Questionnaires', 6)
) as v(q, a, q_en, a_en, cat, pos)
where not exists (select 1 from engagement.faq_entries f where f.question = v.q);

-- ---------------------------------------------------------------------------
-- Catalogue des soins (D10)
--
-- Résumés rédigés par l'équipe Engagement à partir des fiches publiques de
-- institut-rafael.fr/nos-soins (consultées le 09/12/2026), sans reprendre
-- les chiffres de résultats affichés sur le site. is_validated = false :
-- à relire par l'Institut avant toute mise en ligne.
-- ---------------------------------------------------------------------------

insert into engagement.care_catalogue
  (code, pole, title, title_en, summary, summary_en, source_url, position)
values
  ('nutrition', 'nutrition', 'Nutrition', 'Nutrition',
   'Des consultations avec un nutritionniste pour les questions de poids, de dénutrition, de digestion ou d''alimentation pendant et après les traitements. Après un premier échange sur vos besoins, un accompagnement personnalisé vous est proposé, en lien avec les autres soignants.',
   'Consultations with a nutritionist about weight, undernutrition, digestion or eating during and after treatment. After a first conversation about your needs, you are offered personalised support, coordinated with your other carers.',
   'https://institut-rafael.fr/nos-soins/pole-nutrition/nutrition/', 1),
  ('cuisine_sante', 'nutrition', 'Cuisine & pâtisserie santé', 'Healthy cooking & baking',
   'Des ateliers pour retrouver l''appétit et le plaisir de cuisiner, et adapter son alimentation aux effets des traitements.',
   'Workshops to regain appetite and the pleasure of cooking, and to adapt what you eat to the effects of treatment.',
   'https://institut-rafael.fr/nos-soins/pole-nutrition/cuisine-patisserie-sante/', 2),
  ('apa', 'activite_physique', 'Activité physique adaptée', 'Adapted physical activity',
   'Une activité physique encadrée et ajustée à votre état, pour mieux vivre les traitements, retrouver de la force et de l''autonomie, et intégrer le mouvement à votre quotidien.',
   'Supervised physical activity adjusted to your condition, to cope better with treatment, regain strength and independence, and make movement part of daily life.',
   'https://institut-rafael.fr/nos-soins/pole-activite-physique/activite-physique-adaptee/', 3),
  ('yoga', 'activite_physique', 'Yoga', 'Yoga',
   'Des séances de yoga dynamique qui travaillent l''endurance, la souplesse et l''équilibre, dans le respect des limites de votre corps.',
   'Dynamic yoga sessions working on endurance, flexibility and balance, while respecting your body''s limits.',
   'https://institut-rafael.fr/nos-soins/pole-activite-physique/yoga/', 4),
  ('kinesitherapie', 'activite_physique', 'Kinésithérapie', 'Physiotherapy',
   'Une rééducation par le mouvement (massages, mobilisations, exercices) pour retrouver de la mobilité, de l''autonomie et une meilleure qualité de vie.',
   'Rehabilitation through movement (massage, mobilisation, exercises) to regain mobility, independence and quality of life.',
   'https://institut-rafael.fr/nos-soins/pole-activite-physique/kinesitherapie/', 5),
  ('psychologie', 'emotion', 'Psychologie', 'Psychology',
   'Un accompagnement psychologique pour traverser l''annonce, les traitements et l''après. Le pôle réunit plusieurs approches, dont l''onco-psychologie et la psychologie du travail.',
   'Psychological support through diagnosis, treatment and afterwards. The team brings together several approaches, including psycho-oncology and occupational psychology.',
   'https://institut-rafael.fr/nos-soins/pole-emotion/psychologie/', 6),
  ('psychologie_travail', 'emotion', 'Psychologie du travail', 'Occupational psychology',
   'Un accompagnement pour penser la place du travail pendant et après la maladie, et préparer un éventuel retour à l''emploi.',
   'Support to think about the place of work during and after illness, and to prepare a possible return to work.',
   'https://institut-rafael.fr/nos-soins/pole-emotion/psychologie-du-travail/', 7),
  ('sophrologie', 'emotion', 'Sophrologie', 'Sophrology',
   'Une méthode psychocorporelle qui associe respiration, détente et exercices simples pour retrouver un équilibre.',
   'A mind–body method combining breathing, relaxation and simple exercises to regain balance.',
   'https://institut-rafael.fr/nos-soins/pole-emotion/sophrologie/', 8),
  ('art_therapie', 'emotion', 'Art-thérapie', 'Art therapy',
   'Les arts plastiques comme moyen d''exprimer ce qui est difficile à dire, et de nourrir sa créativité.',
   'Visual arts as a way to express what is hard to put into words, and to nurture creativity.',
   'https://institut-rafael.fr/nos-soins/pole-emotion/art-therapie/', 9),
  ('groupe_paroles', 'emotion', 'Groupe de paroles', 'Discussion group',
   'Un groupe tourné vers l''après-cancer : on y parle projets et trajectoire de vie plutôt que maladie.',
   'A group focused on life after cancer: the conversation is about plans and life paths rather than illness.',
   'https://institut-rafael.fr/nos-soins/pole-emotion/groupe-de-paroles/', 10),
  ('oncoesthetique', 'bien_etre', 'Oncoesthétique', 'Oncology aesthetics',
   'Des soins esthétiques adaptés aux effets des traitements, pour se réapproprier son image et renouer avec le toucher.',
   'Beauty care adapted to the effects of treatment, to reclaim your image and reconnect with touch.',
   'https://institut-rafael.fr/nos-soins/pole-bien-etre/oncoesthetique/', 11),
  ('reflexologie', 'bien_etre', 'Réflexologie', 'Reflexology',
   'Des pressions douces sur des zones réflexes des pieds, des mains ou de la tête. Ce n''est pas un massage.',
   'Gentle pressure on reflex areas of the feet, hands or head. It is not a massage.',
   'https://institut-rafael.fr/nos-soins/pole-bien-etre/reflexologie/', 12)
on conflict (code) do nothing;
