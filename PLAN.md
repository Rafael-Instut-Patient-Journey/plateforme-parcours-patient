# Plan Claude Code — Démo plateforme parcours patient (Institut Rafaël / Institut Hartmann)

Projet Clinique de l'IA, aivancity, S1 2026-2027. Ce fichier sert de référence à Claude Code : le lire en entier au début de chaque session, puis travailler **une phase à la fois** (section 8).

---

## 1. Objectif et périmètre

**Objectif** : une web app de démo, présentée **en live devant le client**, qui montre un parcours patient complet sur trois espaces, avec de vrais rôles et des données 100 % fictives.

**Dans le périmètre**
- 3 espaces : **Patient**, **Médecin**, **Secrétariat / Admin** (un seul espace, avec les droits d'administration).
- **CRM secrétariat** : patients, rendez-vous du jour, accueil (check-in), **salle d'attente en direct**.
- **Questionnaires de satisfaction / expérience patient** : création simple, envoi, passage côté patient, consultation des réponses.
- **Dashboard d'expérience patient** : indicateurs et graphiques issus des réponses.
- **FAQ dynamique** : consultation côté patient, administration côté secrétariat/admin.
- **Gestion des rôles et des droits** réellement appliquée (comptes de démo, un par rôle).

**Hors périmètre (volontairement)**
- Chatbot IA sur la FAQ et analyse LLM des commentaires : non retenus pour cette démo. Prévoir l'architecture pour pouvoir les ajouter plus tard, sans les construire.
- Inscription publique, reset de mot de passe, envoi réel d'emails/SMS (on simule : « questionnaire envoyé » = une ligne en base).
- Intégration à un vrai dossier médical, hébergement certifié HDS, paiement.
- Aucune donnée réelle de santé, jamais.

---

## 2. Stack et conventions

| Domaine | Choix |
|---|---|
| Framework | Next.js (App Router) + TypeScript strict |
| Base de données | PostgreSQL |
| ORM | Prisma |
| Auth | Auth.js (provider Credentials), mots de passe hachés (bcrypt/argon2), cookie de session httpOnly |
| UI | Tailwind + shadcn/ui, icônes lucide |
| Graphiques | Recharts |
| Formulaires / validation | React Hook Form + Zod (même schéma côté client et serveur) |
| Temps réel salle d'attente | Polling court (3 à 5 s) via TanStack Query ; SSE seulement si le temps le permet |
| Tests | Vitest (logique métier, RBAC) + Playwright (parcours de démo) |
| Exécution | **Docker Compose** : `db` (Postgres) + `app` (Next.js), tout se lance en une commande |

Utiliser les dernières versions stables au moment de l'installation et les vérifier avant de les figer.

**Conventions**
- Code, noms de variables, commits : anglais. Interface utilisateur : **français**, vouvoiement.
- Architecture **modulaire** (voir section 3) : la fiche projet demande que plusieurs équipes puissent développer des modules indépendants puis les intégrer. Chaque module expose un service typé et ne touche pas aux tables des autres modules directement.
- Pas de secret en dur : `.env.example` versionné, `.env` ignoré.
- Une migration Prisma par évolution de schéma, jamais de modification manuelle de la base.

---

## 3. Architecture

```
src/
  app/
    (public)/login
    (patient)/patient/...        # espace patient
    (medecin)/medecin/...        # espace médecin
    (secretariat)/secretariat/...# espace secrétariat/admin
    api/                         # route handlers (polling salle d'attente, etc.)
  modules/
    auth/            # session, helpers requireRole(), permissions
    patients/        # CRM : patients, institut (Rafaël | Hartmann)
    appointments/    # rendez-vous + machine à états de la visite
    waiting-room/    # vue file d'attente, temps d'attente
    clinical/        # mesures, notes de consultation
    questionnaires/  # modèles, questions, affectations, réponses
    dashboard/       # agrégations et KPI (lecture seule)
    faq/             # catégories, entrées, publication
    audit/           # journal d'accès
  components/        # UI partagée (shadcn + composants maison)
  styles/tokens.css  # charte graphique (voir section 6)
prisma/
  schema.prisma
  seed.ts
tests/
docker-compose.yml
```

Règles : les pages appellent des **services** (`modules/*/service.ts`), pas Prisma directement. Chaque service reçoit l'utilisateur courant et applique les droits (section 5).

---

## 4. Modèle de données (Prisma, version cible)

- **User** : id, email, passwordHash, name, `role` (`PATIENT` | `MEDECIN` | `SECRETARIAT`), `patientId?`.
- **Patient** : id, firstName, lastName, birthDate, phone, email, `institute` (`RAFAEL` | `HARTMANN`), `primaryDoctorId?`, createdAt.
- **Appointment** : id, patientId, doctorId, startsAt, motive, `status` (`SCHEDULED` | `ARRIVED` | `IN_CONSULTATION` | `DONE` | `NO_SHOW` | `CANCELLED`), `arrivedAt?`, `calledAt?`, `startedAt?`, `endedAt?`.
  Les horodatages servent à calculer le **temps d'attente moyen** pour le dashboard.
- **Measure** : id, patientId, authorId, `type` (poids, tension, fatigue 0-10, douleur 0-10, activité physique…), value, unit, measuredAt.
- **ConsultationNote** : id, patientId, doctorId, content, createdAt.
- **Questionnaire** : id, title, description, `status` (`DRAFT` | `PUBLISHED`), createdById.
- **Question** : id, questionnaireId, order, label, `type` (`LIKERT_5` | `NPS_0_10` | `SINGLE_CHOICE` | `MULTI_CHOICE` | `FREE_TEXT`), `options` (Json), required, `dimension?` (accueil, attente, écoute, information, coordination…).
- **QuestionnaireAssignment** : id, questionnaireId, patientId, appointmentId?, sentAt, dueAt, `status` (`PENDING` | `COMPLETED`).
- **Response** : id, assignmentId, submittedAt. **Answer** : id, responseId, questionId, valueNumber?, valueText?, valueJson?.
- **FaqCategory** : id, name, order. **FaqItem** : id, categoryId, question, answer, order, published, updatedAt.
- **AuditLog** : id, userId, action, entityType, entityId, createdAt.

Index à prévoir : `Appointment(startsAt, status)`, `Response(submittedAt)`, `Answer(questionId)`.

---

## 5. Rôles et droits (RBAC)

| Ressource | Patient | Médecin | Secrétariat/Admin |
|---|---|---|---|
| Son propre dossier, ses mesures, ses RDV | Lecture | — | — |
| Patients (liste, fiche) | — | Lecture + modification (ses patients) + saisie mesures/notes | CRUD complet |
| Rendez-vous, check-in | Lecture des siens | Lecture + appeler / terminer | CRUD + check-in |
| Salle d'attente | — | Lecture + appeler | Lecture + gestion |
| Questionnaires (modèles) | — | Lecture | CRUD + publication + affectation |
| Passer un questionnaire | Les siens uniquement | — | — |
| Réponses individuelles | — | Celles de ses patients | Toutes |
| Dashboard agrégé | — | Vue limitée à ses patients | Vue globale + filtres |
| FAQ | Lecture (publiée) | Lecture | CRUD |
| Utilisateurs / comptes | — | — | Lecture + création |

**Application en 3 couches** : (1) middleware par groupe de routes, (2) `requireRole()` dans chaque server action / route handler, (3) filtrage au niveau des requêtes (un patient ne peut jamais lire la ligne d'un autre patient, même en forçant un id). Tests Vitest obligatoires sur les accès refusés.

---

## 6. Design et charte graphique

- Charte visée : **Institut Rafaël**. Le site officiel n'est pas lisible automatiquement : **fournir à Claude Code le logo, 2 à 3 couleurs (hex) et la police** (ou des captures d'écran du site).
- Tout est centralisé dans `src/styles/tokens.css` (variables CSS branchées sur Tailwind/shadcn) pour changer la charte en un seul fichier. Tant que la charte n'est pas fournie : palette provisoire calme et neutre, signalée par un commentaire `TODO charte`.
- Public sensible (patients en parcours de soin) : ton sobre et bienveillant, pas d'emojis, pas de vocabulaire alarmiste, textes courts.
- Accessibilité : contraste WCAG AA minimum, cibles tactiles larges, navigation clavier, labels explicites.
- **Patient : mobile-first.** Médecin et secrétariat : desktop, denses mais lisibles.
- Bandeau discret « Environnement de démonstration — données fictives » sur toutes les pages.

---

## 7. Écrans par espace

**Patient**
1. Accueil : prochain rendez-vous, questionnaires à remplir, accès rapide FAQ.
2. Mon suivi : mesures saisies par l'équipe (courbes simples) et historique des rendez-vous.
3. Questionnaires : liste (à faire / terminés) et passage **une question par écran**, barre de progression, sauvegarde du brouillon, écran de remerciement.
4. FAQ : catégories + recherche.
5. Profil : informations de base (lecture seule suffisante pour la démo).

**Médecin**
1. Tableau de bord : patients du jour, **salle d'attente en direct**, indicateurs de satisfaction de ses patients.
2. Liste des patients : recherche, filtre par institut.
3. Fiche patient : identité, rendez-vous, **saisie de mesures**, **notes de consultation**, questionnaires envoyés et réponses.
4. Action « Appeler le patient suivant » / « Terminer la consultation » (met à jour la salle d'attente pour tout le monde).

**Secrétariat / Admin**
1. CRM patients : liste, création, modification, archivage, filtre institut Rafaël / Hartmann.
2. Agenda du jour + **accueil** : bouton « Patient arrivé » (check-in).
3. **Salle d'attente en direct** : ordre d'arrivée, temps d'attente en cours, appel et affectation.
4. Questionnaires : création simple (ajout de questions des 5 types), publication, affectation à un patient ou à un lot de patients, consultation des réponses.
5. **Dashboard d'expérience patient** : satisfaction moyenne (1-5), NPS, taux de réponse, temps d'attente moyen, évolution mensuelle, répartition par dimension (accueil, attente, écoute, information…), comparaison Rafaël / Hartmann, derniers commentaires libres. Filtres : période, institut, médecin. Un seuil minimum d'effectif avant d'afficher un agrégat.
6. FAQ : CRUD catégories et entrées, réordonnancement, publier / dépublier.
7. Utilisateurs : liste et création des comptes.

---

## 8. Phases d'exécution

Règle : à la fin de chaque phase, tests verts, `docker compose up` fonctionnel, commit, puis `/compact` avant de passer à la suivante. Ne pas anticiper la phase d'après.

**Phase 0 — Socle**
- Initialiser Next.js + TypeScript + Tailwind + shadcn/ui, Prisma, `docker-compose.yml` (db + app), `.env.example`, ESLint/Prettier, Vitest, Playwright.
- Créer `CLAUDE.md` (conventions des sections 2 et 10) et `src/styles/tokens.css`.
- *Fini quand* : `docker compose up` affiche une page d'accueil en français avec le bandeau démo.

**Phase 1 — Schéma, seed, auth, RBAC**
- Schéma Prisma complet (section 4) + première migration.
- Seed déterministe (section 9) et commande `npm run demo:reset`.
- Auth.js Credentials, page de login avec **boutons « se connecter en tant que… »** pour les comptes de démo, middleware par rôle, `requireRole()`, redirection vers l'espace du rôle.
- *Fini quand* : les 3 comptes se connectent, chacun n'accède qu'à son espace, tests d'accès refusés verts.

**Phase 2 — Secrétariat : CRM, accueil, salle d'attente**
- CRUD patients, agenda du jour, check-in, vue salle d'attente avec polling, machine à états de la visite.
- *Fini quand* : un check-in côté secrétariat apparaît dans la salle d'attente sans recharger la page.

**Phase 3 — Médecin**
- Dashboard médecin (patients du jour + salle d'attente), liste et fiche patient, saisie de mesures et de notes, « Appeler / Terminer ».
- *Fini quand* : appeler un patient côté médecin met à jour la salle d'attente côté secrétariat.

**Phase 4 — Questionnaires et espace patient**
- Constructeur simple de questionnaires, publication, affectation, passage patient (un écran par question, brouillon, validation Zod), vue des réponses.
- Espace patient : accueil, suivi, liste des questionnaires.
- *Fini quand* : un patient répond à un questionnaire affecté et la réponse est visible côté secrétariat et médecin (avec les bons droits).

**Phase 5 — Dashboard d'expérience patient**
- Services d'agrégation (`modules/dashboard`), KPI, graphiques Recharts, filtres, commentaires récents, seuil d'effectif minimum.
- *Fini quand* : une nouvelle réponse change les chiffres au rafraîchissement, et les valeurs affichées correspondent à un calcul indépendant en test.

**Phase 6 — FAQ**
- Administration (CRUD, ordre, publication) + consultation patient avec recherche.
- *Fini quand* : une entrée ajoutée côté admin est visible côté patient immédiatement.

**Phase 7 — Finitions de démo**
- Journal d'audit (consultation de dossier, export), états vides soignés, gestion d'erreurs, responsive patient, accessibilité de base.
- Test Playwright du **scénario de démo** complet (section 10).
- README : lancement, comptes de démo, reset, scénario.

---

## 9. Données de démonstration (seed)

- 4 médecins fictifs, 2 membres du secrétariat, ~40 patients fictifs répartis entre Rafaël et Hartmann.
- Comptes de démo (mot de passe commun affiché sur la page de login, **local uniquement**) : 1 patient, 1 médecin, 1 secrétariat/admin.
- 2 questionnaires publiés : « Satisfaction après consultation » (accueil, attente, écoute, information, NPS, commentaire libre) et « Expérience du parcours de soins » (coordination, accessibilité, soutien, commentaire libre).
- ~6 mois d'historique : 250 à 350 réponses avec une tendance crédible (légère amélioration, un creux visible) pour que le dashboard soit parlant.
- Agenda du jour : ~12 rendez-vous à des statuts variés, dont **2 ou 3 patients déjà en salle d'attente** au lancement.
- Générateur pseudo-aléatoire à graine fixe : mêmes données à chaque reset. `npm run demo:reset` remet tout à l'état initial avant chaque démonstration.

---

## 10. Scénario de démo (5 à 7 minutes)

Préparation : 3 profils de navigateur (ou fenêtres) connectés en Secrétariat, Médecin et Patient (fenêtre mobile).

1. **Secrétariat** : un patient arrive, clic sur « Patient arrivé » → il apparaît dans la salle d'attente.
2. **Médecin** (fenêtre à côté) : la salle d'attente s'est mise à jour ; il appelle le patient, ouvre la fiche, saisit une mesure et une note.
3. **Secrétariat/Médecin** : affecte le questionnaire « Satisfaction après consultation ».
4. **Patient** : se connecte, voit son suivi, répond au questionnaire question par question.
5. **Dashboard** : la nouvelle réponse et le commentaire apparaissent, NPS et satisfaction se mettent à jour.
6. **FAQ** : l'admin ajoute une question, le patient la voit.
7. **Droits** : le patient tente d'ouvrir une URL du secrétariat → accès refusé.

---

## 11. Sécurité et RGPD « by design » (à rendre visible)

- Mots de passe hachés, sessions httpOnly, validation Zod côté serveur, protection CSRF native (Auth.js / server actions).
- RBAC en 3 couches (section 5), journal d'audit des consultations de dossier.
- Minimisation : le dashboard n'affiche jamais de nom, seulement des agrégats au-dessus d'un seuil d'effectif.
- Données fictives uniquement, bandeau de démo, aucun service tiers recevant des données patient.
- Mention dans le README : en production, des données de santé réelles exigent un hébergeur certifié HDS, une analyse d'impact (AIPD) et une base légale documentée.

---

## 12. Règles à copier dans `CLAUDE.md`

- Lire `PLAN.md` au début de chaque session ; ne travailler que sur la phase demandée.
- Proposer un court plan avant tout changement qui touche plusieurs modules.
- Pas de nouvelle dépendance sans la justifier en une phrase.
- Toute règle d'accès a un test ; toute agrégation du dashboard a un test de calcul.
- Interface en français, code en anglais, aucun secret en dur, aucune donnée réelle.
- Commit à la fin de chaque phase avec un message clair ; `/compact` entre les phases.
- En cas de doute sur une exigence, poser la question plutôt que d'inventer.

---

## 13. Hypothèses à valider

1. **« Mettre des données » côté médecin** = saisie de mesures de suivi et de notes de consultation. À ajuster si le besoin est ailleurs.
2. **Secrétariat et admin fusionnés** en un seul rôle. Si une séparation est exigée plus tard, ajouter un rôle `ADMIN` sans toucher au reste.
3. **Charte Institut Rafaël** : logo, couleurs et police à fournir (section 6).
4. **Médecin = gère ses patients** : il voit et modifie la fiche de ses patients (la création et l'archivage restent au secrétariat). Règle simple pour la démo, à affiner si l'institut veut un accès partagé entre praticiens.
5. **Intégration avec les autres groupes** : si d'autres groupes livrent des modules (CRM, FAQ, questionnaires…), les frontières de `src/modules/*` servent de contrat d'interface à négocier avec eux.

---

## 14. V2 — alignement sur la réunion du 19/11/2026 et la note d'équipe « 1st draft »

L'Institut a demandé de s'appuyer sur la réunion du 19/11 plutôt que sur les spécifications initiales (§1 à §7). La V2 garde le socle (stack §2, architecture §3, sécurité §11) et réoriente le fonctionnel vers le **parcours** : demande d'entrée → bilan en hôpital de jour (HDJ) → soins → suivi par la coordinatrice tous les 2 à 3 mois → bilan final (6 à 8 mois).

### 14.1 Profils (remplacent §5 pour la V2)

| Profil | Espace | Rôle |
|---|---|---|
| Patient | `/patient` | Son parcours, ses RDV, son suivi, ses questionnaires, la messagerie avec son équipe de soin |
| Soignant (toutes disciplines : oncologie, médecine générale, nutrition, psychologie, activité physique adaptée, douleur, sophrologie) | `/soignant` | Les patients de son **équipe de soin**, son planning, ses comptes rendus |
| Coordination (coordinatrices de parcours, référentes du patient) | `/coordination` | Tous les patients, les parcours, les bilans, la charte, les absences et perdus de vue, la concertation |
| Secrétariat / Admin | `/secretariat` | Demandes d'entrée, HDJ et convocations, planning, accueil, patients à rappeler, administration — **sans accès aux contenus cliniques** |

### 14.2 Droits V2 (source de la transcription testée dans `tests/unit/auth/permissions.test.ts`)

| Permission | Patient | Soignant | Coordination | Secrétariat |
|---|---|---|---|---|
| own-record:read | X | | | |
| patients:read / patients:update | | X (son équipe de soin) | X | X |
| patients:create | | | X | X |
| patients:archive, patients:export | | | | X |
| clinical:read / clinical:write | | X (son équipe de soin) | X | |
| care-team:read | | X | X | X |
| care-team:manage, charter:record, pathways:manage | | | X | |
| pathways:read | | X | X | X |
| referrals:read / referrals:manage, hdj:manage, recalls:manage | | | X | X |
| appointments:read | X | X | X | X |
| appointments:manage (tous les agendas) | | | X | X |
| appointments:book-own (son agenda, son équipe de soin) | | X | | |
| appointments:check-in, waiting-room:manage | | | | X |
| visit:call / visit:finish, waiting-room:read | | X | X | X |
| absences:confirm | | X | X | |
| follow-up:decide (perdu de vue) | | | X | |
| documents:upload | | X | X | X |
| documents:read | | X | X | |
| messages:patient | X | | | |
| messages:staff | | X | X | |
| rct:read / rct:manage | | X | X | |
| research:export | | | X | |
| analytics:read | | | X | X |
| questionnaires:read / questionnaires:assign | | X | X | X |
| questionnaires:manage | | | X | X |
| questionnaires:answer | X | | | |
| responses:read | | X | X | X (satisfaction uniquement) |
| dashboard:read | | X | X | X |
| faq:read | X | X | X | X |
| faq:manage, users:read, users:create, audit:read | | | | X |

Règles de périmètre (couche 3) : un soignant ne voit que les patients de son équipe de soin ; les comptes rendus des autres soignants ne lui sont visibles que si le patient a consenti au partage dans la charte ; seuls les patients ayant consenti au partage peuvent être inscrits en concertation ; l'export recherche ne contient que les patients ayant consenti à la recherche, sans identité.

### 14.3 Phases V2

**Phase 8 — Profils, équipe de soin, charte.** Rôle `SOIGNANT` (ex-`MEDECIN`, avec discipline), rôle et espace `COORDINATION`, institut Shaptal, équipe de soin par patient (accès soignant = équipe de soin), coordinatrice référente, charte et consentements, contact d'un proche. *Fini quand* : un soignant hors équipe de soin n'accède pas au patient, et le partage des comptes rendus suit le consentement.

**Phase 9 — Parcours.** Demandes d'entrée (fondateurs, médecins partenaires, site web → commission), parcours (statuts, HDJ, objectifs, soins proposés, bilans initial / suivi / final), planning HDJ et convocations, questionnaires qualité de vie et psychologiques envoyés à chaque bilan avec score 0-100. *Fini quand* : une demande acceptée devient un parcours, l'HDJ se planifie, le bilan initial fixe objectifs et soins.

**Phase 10 — Planning et absences.** Planning semaine par soignant, RDV sur place / téléphone, prise de RDV par le soignant et la coordination, RDV d'un patient regroupés par jour, confirmation en un clic après une absence, liste priorisée des patients à rappeler (tentatives d'appel), détection des perdus de vue. *Fini quand* : une absence crée une confirmation pour le soignant et, au seuil, une alerte « perdu de vue » pour la coordination.

**Phase 11 — Comptes rendus et documents.** Comptes rendus par discipline avec scores normés, dossier initial et documents (dépôt, consultation tracée), export anonymisé pour la recherche (consentement requis). *Fini quand* : un compte rendu et ses scores sont saisis ensemble, et l'export ne contient ni nom ni patient non consentant.

**Phase 12 — Messagerie, notifications, concertation.** Messagerie patient ↔ équipe de soin, notifications calculées (messages, absences à confirmer, bilans dus, demandes, questionnaires), réunion de concertation transdisciplinaire hebdomadaire (ordre du jour, décisions). *Fini quand* : un message du patient apparaît chez son équipe de soin sans recharger.

**Phase 13 — Pilotage et qualité.** Indicateurs de parcours (avec tests de calcul), audit étendu à toutes les actions sensibles, CI GitHub Actions, documentation, test Playwright du scénario V2.

### 14.4 Valeurs par défaut « à confirmer » avec l'Institut

Regroupées dans `src/modules/pathways/config.ts` pour être modifiées en un seul endroit :

- Perdu de vue : 2 absences consécutives sans prévenir, ou 3 tentatives de rappel sans réponse, ou 60 jours sans venue et sans RDV prévu ; la décision revient à la coordinatrice.
- Suivi par la coordinatrice : tous les 75 jours ; bilan final attendu à 6 mois.
- HDJ : lundi, mercredi et vendredi matin, 4 patients par demi-journée.
- Concertation : chaque jeudi à 12 h 30.
- Instituts : le personnel voit les patients des trois instituts (filtre par institut).
- Hébergement et durée de conservation : non traités (documentés comme prérequis HDS).
- Scores normés proposés par discipline (OMS/ECOG, HADS, MNA-SF, DN4, PSS-10, test de marche, préhension) : liste à valider avec chaque soignant (`src/modules/clinical/measures.ts`).

### 14.5 État d'avancement (25/11/2026)

Les phases 8 à 13 sont livrées, chacune avec ses tests (unitaires, intégration, Playwright) et un commit dédié :

| Phase | Contenu livré |
|---|---|
| 8 | Profils soignant / coordination, disciplines, institut Shaptal, équipe de soin, charte et consentements |
| 9 | Demandes d'entrée et commission, parcours, hôpital de jour et convocations, bilans avec questionnaires 0-100 |
| 10 | Planning semaine, RDV téléphone, absence confirmée en un clic, liste priorisée à rappeler, perdus de vue |
| 11 | Comptes rendus par discipline avec scores normés, documents (dépôt, consultation tracée), export recherche anonymisé |
| 12 | Messagerie patient ↔ équipe de soin sans rechargement, notifications calculées, concertation hebdomadaire |
| 13 | Indicateurs de pilotage (tests de calcul et recoupement SQL), audit étendu, CI GitHub Actions, documentation, scénario Playwright V2 |
