# AI Clinic — partie Engagement

Espace patient et pilotage administrateur, pour l'Institut Rafaël et
l'Institut Hartmann. Périmètre de l'équipe Engagement d'après le document
« Répartition du travail » du 25 novembre 2026 : moteur de questionnaires et
scores, charte et consentements, FAQ, indicateurs, détection des perdus de
vue, page d'accueil du patient.

**Données fictives uniquement.** Les données de santé sont des données
sensibles au sens du RGPD. De vraies données de patients exigeraient un
hébergement certifié HDS : la question est à poser à l'encadrant avant toute
démonstration avec des données réelles.

---

## Mise en route

### En local, sans compte ni clé

```bash
npm install
npm run db:reset   # crée la base de démonstration, datée d'aujourd'hui
npm run dev
```

Sur [localhost:3000/connexion](http://localhost:3000/connexion), la page liste
les comptes de démonstration. La base est un vrai PostgreSQL (PGlite) dans
`.data/`, construit à partir des fichiers de `supabase/`. Arrêter l'application
avant `npm run db:reset`.

| Rôle | Identifiant | Mot de passe |
| --- | --- | --- |
| Patiente | `claire.fontaine@exemple.test` | `Demo-Patient-2026` |
| Coordinatrice | `coordinatrice@exemple.test` | `Demo-Coord-2026` |
| Soignante | `praticien@exemple.test` | `Demo-Praticien-2026` |
| Accueil | `accueil@exemple.test` | `Demo-Accueil-2026` |
| Administration | `admin@exemple.test` | `Demo-Admin-2026` |

Mots de passe de démonstration : à changer avant toute présentation publique.
Le déroulé de la démonstration est dans [docs/engagement-demo.md](docs/engagement-demo.md).

### Sur Supabase

Prévu, **pas encore essayé sur un vrai projet**. L'application se connecte
directement à PostgreSQL :

1. Dans **SQL Editor**, jouer dans l'ordre `supabase/migrations/0001` à `0006`,
   puis `seed.sql`, `seed_referentiel.sql` et `seed_demo_cohorte.sql`.
   Ne pas jouer `supabase/local/`, réservé au mode local.
2. Copier `.env.example` en `.env.local` et remplir `DATABASE_URL` et
   `SESSION_SECRET`.
3. `npm run seed:users` crée les comptes. Ce script date de la première
   version et reste à vérifier.
4. Dans **Authentication**, désactiver les inscriptions publiques. Sans cela,
   n'importe qui peut créer un compte et choisir son rôle : le déclencheur
   `handle_new_user` (0001) lit le rôle dans les données fournies à
   l'inscription.

---

## Ce qui marche aujourd'hui

- Patient : accueil, charte et ses trois consentements, questionnaires, soins, FAQ
- Patient : création de son compte par un lien envoyé quand son HDJ est réservé
- Patient : déplacer ou annuler un rendez-vous, jusqu'à 24 h avant
- Messagerie entre le patient et un soignant de son équipe, jamais entre soignants
- Accueil et administration : état des comptes patients, renvoi d'un lien
- Coordination : alertes, évolution des scores, envoi et rappel des
  questionnaires, saisie avec le patient, relances, détection des perdus de vue
- Soignant : ses patients seulement ; accueil : aucun score
- Administration : indicateurs anonymisés, gestion complète de la FAQ
- FAQ publique sans compte, interface en français et en anglais

## Ce qui n'est pas encore là

- L'envoi réel des e-mails et SMS (liens de création de compte, notifications) :
  les messages sont déposés dans `send_notification`, le binôme d'intégration
  les enverra. En mode local, le lien est affiché dans « Comptes »
- Les questionnaires de l'Institut, attendus en janvier 2027
- L'écran d'export CSV (la fonction `research_export` existe en base)
- Les écrans d'administration du catalogue des soins, des seuils et du journal
- Le texte réel des items du QLQ-C30 (voir plus bas)

---

## Deux points à régler avec l'Institut

**La licence EORTC.** Le QLQ-C30 est protégé. Sa structure — quels items
forment quelle échelle, quelle formule donne le score — est publiée dans le
manuel de scoring et elle est codée ici. Le texte des trente items ne peut
pas l'être : `seed.sql` ne contient que des libellés provisoires du type
« Item QLQ-C30 n° 7 — texte à saisir après obtention de la licence ». Le
document de répartition demande déjà cette vérification ; c'est un vrai
prérequis, pas une formalité.

**Les seuils.** Les seuils d'alerte sur les scores et la règle de détection
des perdus de vue (90 jours sans contact) sont des valeurs provisoires,
posées pour que le système tourne. Elles vivent en base, dans
`engagement.scales` et `engagement.followup_rules`, pour être corrigées sans
déploiement.

---

**Le numéro de sécurité sociale.** Possible dans le dossier, pas pour se
connecter : voir [docs/identification-numero-securite-sociale.md](docs/identification-numero-securite-sociale.md).

---

## Architecture

### Nous ne possédons pas les patients

La fiche patient et les rendez-vous appartiennent à **Agenda**, le parcours de
soins à **Soins**. Nous stockons un `patient_id` sans clé étrangère et nous
appelons les fonctions partagées.

| Fonction | Propriétaire | Nous |
| --- | --- | --- |
| `patient_info` | Agenda | appelons |
| `appointments_for_patient` | Agenda | appelons |
| `pathway_summary` | Soins | appelons |
| `is_in_care_team` | Soins | appelons |
| `send_notification` | Intégration | appelons |
| `scores` | **Engagement** | **fournissons** |
| `has_signed_charter` | **Engagement** | **fournissons** |

La migration `0006` en ajoute, **à faire valider par leurs propriétaires** :

| Fonction | Propriétaire | Pour |
| --- | --- | --- |
| `available_slots`, `reschedule_appointment`, `cancel_appointment`, `is_hdj` | Agenda | déplacer et annuler |
| `care_team` | Soins | savoir à qui le patient peut écrire |
| `invite_patient` | **Engagement** | Agenda l'appelle quand un HDJ est réservé |

Le délai de 24 h et la durée du lien sont dans `engagement.portal_settings`.

Les cinq fonctions que nous ne possédons pas répondent aujourd'hui par des
bouchons, dans `0002_fonctions_partagees.sql`, adossés au schéma
`demo_shared`. Quand les autres équipes livreront, il suffira de supprimer
`demo_shared` et les corps marqués BOUCHON : les signatures ne changent pas,
et `src/lib/server/data.ts` n'a pas à bouger.

### Comment l'anonymat tient

Le document demande un tableau de bord anonymisé, limité aux patients ayant
consenti. Trois mécanismes, pas un seul :

1. Le compte administrateur n'a **aucune règle de lecture** sur `responses`,
   `answers` et `response_scores`. Il ne peut pas lire une réponse, même en
   écrivant la requête à la main.
2. Les indicateurs passent par des fonctions qui ne renvoient que des
   moyennes et des comptages, et qui refiltrent le rôle à l'intérieur.
3. Ces fonctions ne comptent que les patients ayant accordé le consentement
   « recherche », et n'affichent une échelle qu'à partir de cinq réponses.

Les professionnels, eux, voient les réponses de leurs propres patients, et
seulement les leurs : chaque règle passe par `shared.is_in_care_team`.

---

## Vérifier les règles d'accès

Les règles d'accès sont la partie qu'on croit juste et qui ne l'est pas.
`npm run test:db` les vérifie sur une base jetable, avec le calcul des scores.

Le
dossier `supabase/tests/` contient neuf cas, jouables sur un PostgreSQL local
sans Supabase :

```bash
createdb aiclinic
psql -d aiclinic -f supabase/tests/00_supabase_stub.sql
psql -d aiclinic -f supabase/migrations/0001_engagement_schema.sql
psql -d aiclinic -f supabase/migrations/0002_fonctions_partagees.sql
psql -d aiclinic -f supabase/migrations/0003_engagement_rls.sql
psql -d aiclinic -f supabase/migrations/0004_engagement_fonctions.sql
psql -d aiclinic -f supabase/seed.sql
psql -d aiclinic -f supabase/tests/01_test_acces.sql
```

Les cas 6 et 8 doivent afficher « Accès refusé » : c'est le résultat attendu,
pas une panne.

Ces tests ont déjà servi. Le contrôle d'accès de `shared.scores` était écrit
`if not (A or B)`. Quand le compte n'a pas de fiche patient, `A` vaut NULL,
`NULL or false` vaut NULL, `not NULL` vaut NULL, et un `IF` sur NULL ne
déclenche pas : n'importe quel professionnel lisait les scores de n'importe
quel patient. La même tournure traînait à trois endroits. Corrigé avec
`is not true` et `is distinct from`. À relire chaque fois que vous écrivez un
contrôle d'accès en SQL.

---

## Organisation du dépôt

```
supabase/
  migrations/   les six fichiers, à jouer dans l'ordre
  seed*.sql     questionnaires, FAQ, référentiel, données fictives
  local/        ce que Supabase fournit d'office, pour le mode local
  tests/        neuf cas sur les règles d'accès
src/
  app/          les écrans (App Router)
    connexion/    authentification
    activation/   création du compte par le patient
    portail/      espace patient
    coordination/ coordinatrice, soignants, accueil
    admin/        indicateurs, comptes patients et FAQ
    actions/      écritures (actions serveur)
  components/   composants ; ui/ vient du design system Cordi
  lib/
    server/     base de données, session, lectures
    i18n/       textes français et anglais
    auth.ts     profil et contrôle de rôle
scripts/        base locale, vérifications, comptes de démonstration
docs/           déroulé de la démonstration, note sur le numéro de sécurité sociale
```

## Style

Les couleurs, la typographie et les composants de base suivent le design
system Cordi (`src/styles/`, `src/components/ui/`).
