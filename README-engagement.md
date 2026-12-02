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

### 1. Créer le projet Supabase

Sur [supabase.com](https://supabase.com), créer un projet et noter l'URL et
les clés : **Project Settings → API**.

### 2. Exposer nos schémas

**Project Settings → API → Exposed schemas** : ajouter `engagement` et
`shared` à côté de `public`.

Sans cette étape, toutes les requêtes reviennent vides sans message d'erreur
clair. C'est le piège numéro un de ce projet : nos tables ne sont pas dans
`public`.

### 3. Jouer le SQL

Dans **SQL Editor**, dans cet ordre, un fichier à la fois :

| Ordre | Fichier | Ce qu'il fait |
| --- | --- | --- |
| 1 | `supabase/migrations/0001_engagement_schema.sql` | Les tables |
| 2 | `supabase/migrations/0002_fonctions_partagees.sql` | Le schéma commun et les bouchons des autres équipes |
| 3 | `supabase/migrations/0003_engagement_rls.sql` | Les règles d'accès |
| 4 | `supabase/migrations/0004_engagement_fonctions.sql` | Scoring, envoi, charte, indicateurs |
| 5 | `supabase/seed.sql` | Questionnaires, FAQ, 60 réponses fictives |

### 4. Lancer l'application

```bash
cp .env.example .env.local   # puis remplir les trois valeurs
npm install
npm run seed:users           # crée les comptes de démonstration
npm run dev
```

Sur [localhost:3000](http://localhost:3000) :

| Rôle | Identifiant | Mot de passe |
| --- | --- | --- |
| Patiente | `claire.fontaine@exemple.test` | `Demo-Patient-2026` |
| Administrateur | `admin@exemple.test` | `Demo-Admin-2026` |
| Coordinatrice | `coordinatrice@exemple.test` | `Demo-Coord-2026` |

Mots de passe de démonstration : à changer avant toute présentation publique.

---

## Ce qui marche aujourd'hui

- Connexion, déconnexion, redirection selon le rôle
- Charte avec ses trois consentements séparés, date et version enregistrées
- Liste des questionnaires, saisie des réponses, envoi
- Calcul automatique des scores sur 0 à 100 et levée des alertes
- FAQ côté patient, gestion complète côté administrateur
- Tableau de bord anonymisé : qualité de vie, symptômes, suivi des patients

## Ce qui n'est pas encore là

- Les écrans de la coordinatrice : évolution des scores d'un patient, liste
  des patients à rappeler, alertes
- La planification automatique des questionnaires (HDJ, suivi, final)
- Le texte réel des items du QLQ-C30 (voir plus bas)
- Le template graphique, qui sera fourni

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

Les cinq fonctions que nous ne possédons pas répondent aujourd'hui par des
bouchons, dans `0002_fonctions_partagees.sql`, adossés au schéma
`demo_shared`. Quand les autres équipes livreront, il suffira de supprimer
`demo_shared` et les corps marqués BOUCHON : les signatures ne changent pas,
et `src/lib/shared.ts` n'a pas à bouger.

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

Les règles d'accès sont la partie qu'on croit juste et qui ne l'est pas. Le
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
  migrations/   les quatre fichiers, à jouer dans l'ordre
  seed.sql      questionnaires, FAQ, données fictives
  tests/        neuf cas sur les règles d'accès
src/
  app/          les écrans (App Router)
    connexion/  authentification
    portail/    espace patient
    admin/      espace administrateur
  components/   coquille et navigation
  lib/
    supabase/   clients navigateur et serveur
    shared.ts   les cinq fonctions des autres équipes
    auth.ts     profil et contrôle de rôle
scripts/        création des comptes de démonstration
```

## Style

`src/app/globals.css` est volontairement minimal : quelques variables et des
classes au nom explicite. Le template graphique à venir se substitue à ce
fichier sans toucher aux composants.
