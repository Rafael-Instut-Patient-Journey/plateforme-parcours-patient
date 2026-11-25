# Plateforme parcours patient — démonstration

Démonstration d'une plateforme de parcours patient pour l'**Institut Rafaël**, l'**Institut Hartmann** et l'**Institut Shaptal** (projet Clinique de l'IA, aivancity, S1 2026-2027).

La V2 suit la réunion du 19/11/2026 : le fonctionnel est organisé autour du **parcours** — demande d'entrée → bilan en hôpital de jour → soins de support → suivi par la coordinatrice tous les 2 à 3 mois → bilan final. Quatre espaces, avec de vrais rôles et des droits réellement appliqués :

- **Patient** (mobile) : prochain rendez-vous, parcours et objectifs, messagerie avec l'équipe de soin, questionnaires, FAQ.
- **Soignant** (toutes disciplines) : patients du jour, salle d'attente en direct, planning, fiches de son équipe de soin, comptes rendus avec scores normés, documents, messages, concertation, rapport patient imprimable.
- **Coordination** : demandes d'entrée, hôpital de jour, parcours et bilans, équipe de soin et charte, absences et perdus de vue, patients à rappeler, concertation hebdomadaire, pilotage, export anonymisé pour la recherche.
- **Secrétariat / Admin** : accueil et check-in, salle d'attente, planning, demandes d'entrée, hôpital de jour, patients à rappeler, CRM, dépôt de documents, questionnaires, pilotage, FAQ, utilisateurs, journal d'audit.

> **Toutes les données sont fictives.** Aucune donnée réelle de santé ne doit être saisie dans cette démonstration.

---

## Lancer la démonstration

Prérequis : [Docker Desktop](https://www.docker.com/products/docker-desktop/) démarré.

```bash
docker compose up --build
```

Ouvrez ensuite <http://localhost:3000>. Au premier lancement, la base est créée, les migrations appliquées et les données de démonstration chargées automatiquement (environ 2 minutes pour la construction de l'image).

Pour arrêter : `Ctrl+C`, ou `docker compose down` si la pile tourne en arrière-plan (`-d`). Ajoutez `-v` pour effacer aussi la base.

### Comptes de démonstration

La page de connexion propose un bouton « Se connecter en tant que… » pour chaque profil. Mot de passe commun : **`demo1234`** (environnement local uniquement).

| Profil              | Adresse e-mail           | Personne fictive              |
| ------------------- | ------------------------ | ----------------------------- |
| Patient             | `patient@demo.test`      | Camille Durand                |
| Soignant            | `medecin@demo.test`      | Dr Claire Morel (oncologie)   |
| Coordination        | `coordination@demo.test` | Élise Garnier (coordinatrice) |
| Secrétariat / Admin | `secretariat@demo.test`  | Nadia Benali                  |

Autres comptes, avec le même mot de passe : `julien.besson@demo.test` (médecine générale), `sarah.haddad@demo.test` (nutrition), `thomas.lefevre@demo.test` (douleur), `marion.petit@demo.test` (psychologie), `antoine.mercier@demo.test` (activité physique adaptée), `nadege.roux@demo.test` (sophrologie), `sophie.marchand@demo.test` (coordination) et `lucas.fontaine@demo.test` (secrétariat). Quatre autres patients suivis ont un compte pour la messagerie (adresses en `@patient.example`, visibles dans _Utilisateurs_).

### Remettre la démonstration à zéro (avant chaque présentation)

```bash
docker compose exec app npm run demo:reset
```

Les données sont générées avec une graine fixe : le jeu de données est le même à chaque reset (les dates suivent le jour du reset). Il comprend 7 soignants de 7 disciplines, 2 coordinatrices, 2 secrétaires, 44 patients et leurs parcours, 6 mois d'historique, des comptes rendus avec scores, des documents PDF fictifs, des messages, des réunions de concertation, et 12 rendez-vous aujourd'hui dont 3 patients déjà en salle d'attente.

---

## Scénarios de démonstration

### Parcours V2 (5 minutes)

Trois fenêtres côte à côte : **Patient** (format mobile), **Soignant** et **Coordination**.

1. **Patient**, _Messages_ : écrivez à l'équipe de soin. Le rappel « pas adapté aux urgences » est affiché.
2. **Soignant** : sans recharger, la cloche puis _Messages_ affichent le message non lu. Répondez : la réponse apparaît chez la patiente, toujours sans recharger.
3. **Soignant**, « Fiche patient » → _Comptes rendus_ : la discipline est pré-remplie et propose ses scores normés (OMS, fatigue, douleur pour l'oncologie). L'interprétation s'affiche pendant la saisie ; compte rendu et scores sont enregistrés ensemble.
4. **Soignant**, _Concertation_ : « Inscrire un patient ». Seuls les patients ayant consenti au partage dans la charte sont proposés.
5. **Coordination**, _Concertation_ : « Saisir la décision ». Elle apparaît dans l'onglet _Parcours_ de la fiche.
6. **Coordination**, _Tableau de bord_ : alertes « perdu de vue », absences à confirmer, bilans à prévoir. _Pilotage_ : délais, taux d'absence, qualité de vie au premier et au dernier bilan.
7. **Coordination**, _Recherche_ : l'export CSV ne contient que les patients consentants, sous pseudonyme, sans nom ni date de naissance.
8. **Secrétariat**, _Journal d'audit_ : chaque étape y figure.

Ce scénario est automatisé dans `tests/e2e/demo-scenario-v2.spec.ts`. Les autres étapes du parcours sont couvertes par `pathway.spec.ts` (demande d'entrée → hôpital de jour → bilan initial), `follow-up.spec.ts` (absence → rappel → perdu de vue), `documents.spec.ts` et `messages.spec.ts`.

### Accueil et salle d'attente (V1)

1. **Secrétariat**, _Accueil du jour_ : « Patient arrivé » pour Camille Durand. Elle apparaît dans la salle d'attente.
2. **Soignant**, _Tableau de bord_ : sans recharger, « Prochain : Camille Durand » s'affiche. « Appeler le patient suivant », saisie d'une mesure et d'un compte rendu, puis « Terminer la consultation ».
3. **Soignant**, onglet _Questionnaires_ : « Envoyer un questionnaire ». **Patient** : réponse, une question par écran.
4. **Secrétariat**, _Expérience patient_ : satisfaction, NPS et commentaires se mettent à jour.
5. **Droits** : dans la fenêtre patient, ouvrez <http://localhost:3000/secretariat/patients>. L'accès est refusé (403).

Automatisé dans `tests/e2e/demo-scenario.spec.ts`.

---

## Développement

```bash
npm install
cp .env.example .env          # puis renseigner AUTH_SECRET et RESEARCH_PSEUDONYM_KEY
docker compose up -d db       # PostgreSQL seul
npx prisma migrate deploy
npm run demo:reset
npm run dev                   # http://localhost:3000
```

| Commande                             | Rôle                                                                                                            |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                        | Serveur de développement                                                                                        |
| `npm test`                           | Tests Vitest : unitaires et intégration (base `parcours_patient_test` créée automatiquement, PostgreSQL requis) |
| `npm run test:unit`                  | Tests unitaires seuls (sans base)                                                                               |
| `npm run test:e2e`                   | Tests Playwright. Réutilise l'application sur le port 3000 et **réinitialise la base de démonstration**         |
| `npm run lint` · `npm run typecheck` | ESLint · TypeScript                                                                                             |
| `npm run format:check`               | Vérification Prettier                                                                                           |
| `npm run db:migrate -- --name <nom>` | Nouvelle migration Prisma (une par évolution du schéma)                                                         |
| `npm run demo:reset`                 | Recharge les données de démonstration                                                                           |

**Intégration continue** (`.github/workflows/ci.yml`) : à chaque push sur `main` et à chaque pull request, GitHub Actions vérifie le formatage, le lint, les types et les tests unitaires, lance les tests d'intégration contre PostgreSQL, puis les scénarios Playwright sur un build de production. Les secrets de l'exécution sont générés à la volée.

**Valeurs à confirmer avec l'Institut** (seuils « perdu de vue », rythme des bilans, créneaux d'hôpital de jour, jour de la concertation) : toutes dans `src/modules/pathways/config.ts`.

### Stack

Next.js 16 (App Router), TypeScript strict, PostgreSQL et Prisma 7, Auth.js v5 (identifiants, mots de passe hachés avec bcrypt), Tailwind 4 et shadcn/ui, Recharts, React Hook Form et Zod (même schéma côté client et serveur), TanStack Query (salle d'attente, messagerie et notifications rafraîchies automatiquement), Vitest, Playwright, Docker Compose, GitHub Actions.

### Architecture

```
src/
  app/              # pages par espace : (patient) (soignant) (coordination) (secretariat), routes API
  modules/          # un module = un service typé, seul à accéder à ses tables
    auth/           # session, rôles, disciplines, matrice des permissions, comptes
    patients/       # CRM (instituts Rafaël, Hartmann, Shaptal)
    care-team/      # équipe de soin de chaque patient (périmètre des soignants)
    charter/        # charte et consentements (partage, recherche)
    pathways/       # demandes d'entrée, parcours, hôpital de jour, bilans, objectifs
    appointments/   # rendez-vous, planning, machine à états de la visite
    follow-up/      # absences, patients à rappeler, perdus de vue
    waiting-room/   # file d'attente, temps d'attente
    clinical/       # mesures, comptes rendus et scores normés
    documents/      # dépôt et consultation tracée des documents
    messages/       # messagerie patient ↔ équipe de soin
    rct/            # concertation transdisciplinaire hebdomadaire
    notifications/  # cloche (notifications calculées)
    questionnaires/ # modèles, affectations, réponses
    dashboard/      # expérience patient (agrégats)
    analytics/      # indicateurs de pilotage du parcours
    research/       # export anonymisé
    reports/        # rapport patient imprimable
    faq/            # catégories, entrées, publication
    audit/          # journal d'accès
  components/       # interface partagée
  assets/           # logo et photos de l'Institut Rafaël
  styles/tokens.css # charte graphique (fichier unique)
```

Les pages appellent des services (`src/modules/<module>/service.ts`), jamais Prisma directement. Chaque service reçoit l'utilisateur courant et applique les droits. Un module ne lit pas les tables d'un autre : il passe par son service. Ces frontières servent de contrat d'interface si d'autres équipes livrent des modules.

### Rôles et droits (RBAC en 3 couches)

1. **Proxy** (`src/proxy.ts`) : chaque espace n'est ouvert qu'à son rôle (403 sinon).
2. **`requireRole()`** en tête de chaque layout, page et action serveur, et **`assertCan()`** dans chaque service.
3. **Filtrage des requêtes** : un patient ne lit que sa propre ligne, même en forçant un identifiant ; un soignant ne voit que les patients de son **équipe de soin**, et les comptes rendus de ses collègues seulement si le patient a consenti au partage ; la coordination et le secrétariat voient tous les patients, le secrétariat sans aucune donnée clinique. Un identifiant hors périmètre répond comme un identifiant inexistant (404).

La matrice des permissions (`src/modules/auth/permissions.ts`) est testée contre une transcription indépendante du tableau des droits (PLAN.md §14.2).

---

## Sécurité et RGPD dès la conception

- Mots de passe hachés (bcrypt), session dans un cookie httpOnly, protection CSRF native des actions serveur, validation Zod côté serveur.
- **Journal d'audit** : connexions, consultations de dossiers, de réponses, de documents et de messageries, éditions de rapports, écritures sensibles (patients, mesures, comptes rendus, parcours, rendez-vous, rappels, concertation, questionnaires, FAQ) et exports. Consultable et exportable en CSV par le secrétariat uniquement ; l'export est lui-même tracé.
- **Consentements** (charte) : le partage des comptes rendus entre soignants et l'inscription en concertation exigent le consentement au partage ; l'export recherche ne contient que les patients ayant consenti à la recherche.
- **Minimisation** : le secrétariat n'a pas accès aux données cliniques (il dépose des documents sans pouvoir les ouvrir). Les tableaux de bord n'affichent que des agrégats au-dessus d'un seuil d'effectif.
- **Documents** : PDF, PNG ou JPEG de 5 Mo maximum, type vérifié sur le contenu du fichier, servis avec `nosniff` et sans cache.
- **Export recherche** : pseudonyme HMAC (clé `RESEARCH_PSEUDONYM_KEY`, jamais dans le code), âge par tranche de 5 ans, dates réduites au mois, aucun texte libre.
- Exports CSV protégés contre l'injection de formules.
- Données 100 % fictives (domaines `.test` et `.example`, numéros de la plage réservée à la fiction), bandeau de démonstration sur toutes les pages, aucun service tiers ne reçoit de données.

> **En production**, des données de santé réelles exigeraient un hébergeur certifié **HDS**, une **analyse d'impact (AIPD)**, une **base légale documentée** et l'information des patients. Il faudrait aussi une politique de conservation des journaux et des documents, un stockage des fichiers chiffré, et une authentification renforcée pour les professionnels.

---

## Hors périmètre et évolutions prévues

- Chatbot sur la FAQ et analyse automatique des commentaires libres : non construits. Ils pourraient s'ajouter comme de nouveaux modules qui consomment les services `faq` et `dashboard`.
- Inscription publique, réinitialisation de mot de passe, envoi réel d'e-mails ou de SMS (convocations, rappels) : simulés.
- Messagerie et notifications par interrogation régulière du serveur (quelques secondes) : suffisant pour la démonstration ; un canal temps réel (WebSocket, notifications push) serait l'étape suivante.
- **Charte graphique** : le logo de l'Institut Rafaël et les photos de l'institut sont dans `src/assets/`. Les couleurs sont dérivées du logo (bleu nuit) et du comptoir d'accueil (bleu), en attendant les codes officiels (`TODO charte`). Pour appliquer la charte définitive, modifiez uniquement `src/styles/tokens.css` et la police déclarée dans `src/app/layout.tsx`.
