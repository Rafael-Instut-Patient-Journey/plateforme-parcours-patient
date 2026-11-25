@AGENTS.md

# Démo plateforme parcours patient — règles du projet

Référence : `PLAN.md`. Le lire en entier au début de chaque session, puis ne travailler que sur la phase demandée (PLAN.md §8).

## Règles (PLAN.md §12)

- Lire `PLAN.md` au début de chaque session ; ne travailler que sur la phase demandée.
- Proposer un court plan avant tout changement qui touche plusieurs modules.
- Pas de nouvelle dépendance sans la justifier en une phrase (voir « Dépendances » ci-dessous).
- Toute règle d'accès a un test ; toute agrégation du dashboard a un test de calcul.
- Interface en français (vouvoiement), code en anglais, aucun secret en dur, aucune donnée réelle.
- Commit à la fin de chaque phase avec un message clair ; `/compact` entre les phases.
- En cas de doute sur une exigence, poser la question plutôt que d'inventer.

## Stack et conventions (PLAN.md §2)

- Next.js 16 (App Router) + TypeScript strict, PostgreSQL + Prisma 7, Auth.js (Credentials), Tailwind 4 + shadcn/ui (base Radix) + lucide, Recharts, React Hook Form + Zod, TanStack Query (polling salle d'attente), Vitest + Playwright, Docker Compose.
- Code, variables, commits : anglais. UI : français, vouvoiement, ton sobre et bienveillant, pas d'emojis.
- Architecture modulaire : `src/modules/<module>/service.ts`. Les pages appellent des services, jamais Prisma directement. Chaque service reçoit l'utilisateur courant et applique les droits. Un module ne touche pas aux tables d'un autre module (il passe par son service).
- Pas de secret en dur : `.env.example` versionné, `.env` ignoré.
- Une migration Prisma par évolution de schéma (`npm run db:migrate -- --name <nom>`), jamais de modification manuelle de la base.
- Charte graphique : uniquement dans `src/styles/tokens.css` (palette provisoire marquée `TODO charte`).
- Patient : mobile-first. Médecin / secrétariat : desktop, dense mais lisible. Contraste WCAG AA, navigation clavier, labels explicites.

## Particularités des versions installées

- **Next.js 16.4** : `middleware.ts` s'appelle désormais `proxy.ts` (runtime Node.js). La doc à jour est dans `node_modules/next/dist/docs/`. `cacheComponents` est volontairement désactivé (rendu à la requête, données toujours fraîches pour la salle d'attente).
- **Prisma 7** : générateur `prisma-client` (client généré dans `src/generated/prisma`, non versionné), configuration dans `prisma.config.ts`, connexion via l'adaptateur `@prisma/adapter-pg`. Importer le client via `@/lib/db`.
- **Auth.js v5** (`next-auth@5` beta) : seule version d'Auth.js native App Router ; la v4 stable est l'ancienne NextAuth.

## Commandes

- `docker compose up --build` : base + application sur http://localhost:3000 (migrations et seed automatiques si la base est vide).
- `npm run dev` : développement local (base lancée par `docker compose up -d db`).
- `npm run demo:reset` : vide la base et recharge les données de démonstration (dans Docker : `docker compose exec app npm run demo:reset`).
- `npm test` : Vitest, projets `unit` (sans base) et `integration` (base `parcours_patient_test` créée et seedée automatiquement, PostgreSQL requis). `npm run test:unit` pour les seuls tests unitaires.
- `npm run test:e2e` (Playwright, réutilise l'application sur le port 3000), `npm run lint`, `npm run typecheck`.

## RBAC en 3 couches (PLAN.md §14.2 pour la V2)

Profils : `PATIENT`, `SOIGNANT` (toutes disciplines, ex-`MEDECIN`), `COORDINATION` (coordinatrices référentes), `SECRETARIAT`. Dans le code et la base, `doctorId` / `doctor` désignent le soignant ou la coordinatrice qui tient le rendez-vous, quelle que soit sa discipline.

1. `src/proxy.ts` → `decideAccess()` : chaque espace (`/patient`, `/soignant`, `/coordination`, `/secretariat`) n'est ouvert qu'à son rôle (403 sinon).
2. `requireRole()` (`src/modules/auth/session.ts`) en tête de chaque layout, page et server action ; `assertCan()` / `assertRole()` dans les services.
3. Filtrage dans les requêtes des services : un patient ne voit que sa ligne ; un soignant que les patients de son **équipe de soin** (`care-team`), et les comptes rendus de ses collègues seulement si la **charte** autorise le partage ; la coordination et le secrétariat voient tous les patients (le secrétariat sans données cliniques).
   Matrice des permissions : `src/modules/auth/permissions.ts` (testée contre une transcription indépendante du tableau §5).

## Journal d'audit

- `recordAudit()` (`src/modules/audit/service.ts`) est appelé par les services : connexion, ouverture d'une fiche (`viewPatient`, pas `getPatient`), consultation d'une réponse, édition d'un rapport patient (`getPatientReport`, une seule entrée pour tout le rapport), écritures sensibles (patient, mesure, note, compte) et exports CSV.
- Tout ce qui concerne un patient est tracé avec `entityType: "Patient"` et l'id du patient, pour que l'historique des accès de la fiche soit complet.
- Documents : dépôt et chaque ouverture (`openDocument`) sont tracés ; le contenu n'est jamais sélectionné dans les listes. L'export recherche est tracé avec `entityType: "Research"`.

## Comptes rendus, documents, recherche (phase 11)

- Un compte rendu (`ConsultationNote`) porte la discipline de son auteur et ses scores normés (`Measure.noteId`) ; les scores suivent la visibilité du compte rendu (charte). Seuils validés dans `src/modules/clinical/measures.ts` (testés). Le patient ne voit pas les scores normés.
- Documents : PDF, PNG ou JPEG de 5 Mo maximum, type lu dans le contenu (`detectFileType`). Le secrétariat dépose sans pouvoir ouvrir.
- Export recherche : patients consentants uniquement, pseudonyme HMAC avec `RESEARCH_PSEUDONYM_KEY` (repli sur `AUTH_SECRET`), âge par tranche, dates au mois, aucun texte libre.

## Messagerie, notifications, concertation (phase 12)

- Un fil de messages par patient, lu et écrit par le patient, les soignants de son équipe de soin et la coordination (jamais le secrétariat). Lire un fil le marque comme lu (`MessageRead`) ; l'ouverture depuis l'espace professionnel est tracée (`MESSAGES_VIEW`). Rafraîchissement par interrogation (`/api/messages`, `/api/messages/threads`).
- Notifications calculées, rien n'est stocké : `src/modules/notifications/` (cloche, interrogée toutes les 30 s).
- Concertation hebdomadaire (jeudi 12 h 30, `PATHWAY_CONFIG`) : seuls les patients ayant consenti au partage peuvent être inscrits ; tous les participants voient l'ordre du jour, la fiche ne s'ouvre que dans le périmètre.

## Pilotage et qualité (phase 13)

- Indicateurs de parcours : fonctions pures dans `src/modules/analytics/aggregate.ts` (définitions en tête de fichier, seuil `MIN_SAMPLE`), testées à la main et recoupées en SQL (`tests/integration/analytics.test.ts`). Les indicateurs cliniques (qualité de vie) ne sont calculés que pour les profils qui lisent les données cliniques.
- CI : `.github/workflows/ci.yml` (formatage, lint, types, unitaires ; intégration avec PostgreSQL ; Playwright sur un build de production). Garder `npm run format:check` vert.

## Pièges connus

- Données de démonstration : tout ajout aléatoire au seed passe par le second générateur (`rng2`) et après les boucles existantes, pour que le jeu de données d'origine (sur lequel reposent les tests) ne change pas.
- `prisma migrate dev` refuse un terminal non interactif : générer le SQL avec `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, le relire (renommer plutôt que recréer un enum), l'enregistrer dans `prisma/migrations/<horodatage>_<nom>/`, puis `prisma migrate deploy`.

- Pas de `loading.tsx` au niveau d'un espace ou d'une page qui appelle `notFound()` : le streaming fige le statut HTTP à 200 et les fiches hors périmètre ne renverraient plus 404. Les squelettes de chargement sont réservés aux tableaux de bord (`experience/loading.tsx`).

## Dépendances (justification en une phrase)

- `@prisma/adapter-pg` : Prisma 7 se connecte à PostgreSQL via un adaptateur de driver obligatoire.
- `bcryptjs` : hachage des mots de passe en JavaScript pur (pas de compilation native dans Docker).
- `server-only` : garantit qu'un module serveur (accès base, services) n'est jamais embarqué côté client.
- `dotenv` (dev) : Prisma 7 ne charge plus `.env` tout seul dans `prisma.config.ts`.
- `tsx` (dev) : exécution du seed TypeScript.
- `eslint-config-prettier` (dev) : évite les conflits entre ESLint et Prettier.
- `cn`, `class-variance-authority`, `radix-ui`, `tw-animate-css`, `sonner`, `next-themes`, `shadcn` : installés par shadcn/ui pour ses composants.
