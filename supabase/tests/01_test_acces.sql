-- Vérifie que la base refuse réellement ce qu'elle doit refuser.
\set ON_ERROR_STOP on
\pset pager off

-- Trois comptes. Les profils sont créés par le déclencheur sur auth.users :
-- ce test le vérifie au passage.
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'claire@test',
   '{"full_name":"Claire Fontaine","role":"patient","patient_id":"30000000-0000-0000-0000-000000000001"}'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'admin@test',
   '{"full_name":"Theo Garnier","role":"admin"}'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'coord@test',
   '{"full_name":"M. Dubois","role":"coordinator"}'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'autre@test',
   '{"full_name":"Praticien hors equipe","role":"practitioner"}');

-- La coordinatrice est dans l'équipe soignante de Claire, pas l'autre.
insert into demo_shared.care_team (patient_id, professional_id, role)
values ('30000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003', 'coordinatrice');

-- Claire a une réponse à son nom, pour avoir quelque chose à lire.
insert into engagement.assignments (id, questionnaire_id, patient_id, status)
values ('40000000-0000-0000-0000-0000000000ff',
        '20000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001', 'completed');
insert into engagement.responses (assignment_id, questionnaire_id, patient_id)
values ('40000000-0000-0000-0000-0000000000ff',
        '20000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-000000000001');

\echo ''
\echo '=== 1. La patiente ne voit QUE ses propres reponses (attendu : 1) ==='
set role authenticated;
set app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select count(*) as reponses_visibles from engagement.responses;

\echo ''
\echo '=== 2. La coordinatrice de l equipe voit celles de Claire (attendu : 1) ==='
set app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000003';
select count(*) as reponses_visibles from engagement.responses;

\echo ''
\echo '=== 3. Un praticien HORS equipe soignante ne voit rien (attendu : 0) ==='
set app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000004';
select count(*) as reponses_visibles from engagement.responses;

\echo ''
\echo '=== 4. L administrateur ne voit AUCUNE reponse ligne a ligne (attendu : 0) ==='
set app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000002';
select count(*) as reponses_visibles from engagement.responses;

\echo ''
\echo '=== 5. mais ses indicateurs agreges fonctionnent ==='
select scale_code, average, responses from engagement.dashboard_quality_of_life() limit 4;

\echo ''
\echo '=== 6. La patiente ne peut PAS appeler les indicateurs (attendu : erreur) ==='
set app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
\set ON_ERROR_STOP off
select * from engagement.dashboard_quality_of_life();
\set ON_ERROR_STOP on

\echo ''
\echo '=== 7. shared.scores : la patiente lit les siens (attendu : 1 entree) ==='
select jsonb_array_length(shared.scores('30000000-0000-0000-0000-000000000001')) as entrees;

\echo ''
\echo '=== 8. shared.scores : un praticien hors equipe est refuse (attendu : erreur) ==='
set app.current_user_id = 'aaaaaaaa-0000-0000-0000-000000000004';
\set ON_ERROR_STOP off
select shared.scores('30000000-0000-0000-0000-000000000001');
\set ON_ERROR_STOP on

\echo ''
\echo '=== 9. Les indicateurs ignorent les patients sans consentement recherche ==='
reset role;
select
  (select count(*) from engagement.responses) as total_reponses,
  (select count(*) from engagement.responses r
     where r.patient_id in (select patient_id from engagement.consenting_patients())) as reponses_agregeables;
