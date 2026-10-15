# Plateforme parcours patient — démonstration

Démonstration d'une plateforme de parcours patient pour l'**Institut Rafaël** et l'**Institut Hartmann** (projet Clinique de l'IA, aivancity, S1 2026-2027).

Trois espaces avec de vrais rôles et des droits réellement appliqués :

- **Patient** (mobile) : prochain rendez-vous, suivi, questionnaires, FAQ.
- **Médecin** : patients du jour, salle d'attente en direct, fiches patients, mesures et notes, rapport patient complet à imprimer ou télécharger en PDF.
- **Secrétariat / Admin** : accueil et check-in, salle d'attente, CRM patients, questionnaires, tableau de bord d'expérience patient, FAQ, utilisateurs, journal d'audit.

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

| Profil              | Adresse e-mail          | Personne fictive |
| ------------------- | ----------------------- | ---------------- |
| Patient             | `patient@demo.test`     | Camille Durand   |
| Médecin             | `medecin@demo.test`     | Dr Claire Morel  |
| Secrétariat / Admin | `secretariat@demo.test` | Nadia Benali     |

Autres comptes, avec le même mot de passe : `julien.besson@demo.test`, `sarah.haddad@demo.test` et `thomas.lefevre@demo.test` (médecins), ainsi que `lucas.fontaine@demo.test` (secrétariat).

### Remettre la démonstration à zéro (avant chaque présentation)

```bash
docker compose exec app npm run demo:reset
```

Les données sont générées avec une graine fixe : le jeu de données est identique à chaque reset. Il comprend 4 médecins, 2 secrétaires, 40 patients, 6 mois d'historique et 12 rendez-vous aujourd'hui, dont 3 patients déjà en salle d'attente.

---

## Scénario de démonstration (5 à 7 minutes)

Préparez trois fenêtres côte à côte (ou trois profils de navigateur), connectées en **Secrétariat**, **Médecin** et **Patient** (fenêtre étroite, format mobile).

1. **Secrétariat**, sur l'_Accueil du jour_ : cliquez sur « Patient arrivé » pour Camille Durand. Elle apparaît dans la salle d'attente.
2. **Médecin**, sur le _Tableau de bord_ : sans recharger la page, « Prochain : Camille Durand » s'affiche. Cliquez sur « Appeler le patient suivant ». La fiche s'ouvre : saisissez une mesure (poids), puis une note de consultation, puis « Terminer la consultation ».
3. **Médecin**, onglet _Questionnaires_ de la fiche : « Envoyer un questionnaire », puis « Satisfaction après consultation ».
4. **Patient** : l'accueil affiche le questionnaire à remplir. _Mon suivi_ montre la nouvelle mesure. Répondez au questionnaire, une question par écran, avec un commentaire à la fin.
5. **Secrétariat**, _Expérience patient_ (période « 30 jours ») : actualisez la page. Le nombre de réponses, la satisfaction, le NPS et le dernier commentaire se mettent à jour.
6. **Secrétariat**, _FAQ_ : ajoutez une question dans une catégorie. **Patient**, _FAQ_ : recherchez-la, elle est visible immédiatement.
7. **Droits** : dans la fenêtre patient, ouvrez <http://localhost:3000/secretariat/patients>. L'accès est refusé (403).
8. **Rapport patient** (optionnel) : **Médecin**, sur la fiche, « Rapport complet ». Le rapport A4 réunit l'identité, une synthèse, les mesures avec leur évolution, les notes, les rendez-vous et les réponses aux questionnaires. Le bouton « Imprimer / Télécharger en PDF » ouvre l'impression ; choisissez « Enregistrer au format PDF » pour obtenir le fichier.
9. **Traçabilité** (optionnel) : **Secrétariat**, _Journal d'audit_. La consultation du dossier par le médecin, la saisie de la mesure et de la note, et l'édition du rapport y figurent. On les retrouve aussi dans « Historique des accès » sur la fiche patient.

Ce scénario est automatisé dans `tests/e2e/demo-scenario.spec.ts`.

---

## Développement

```bash
npm install
cp .env.example .env          # puis renseigner AUTH_SECRET (npx auth secret)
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
| `npm run db:migrate -- --name <nom>` | Nouvelle migration Prisma (une par évolution du schéma)                                                         |
| `npm run demo:reset`                 | Recharge les données de démonstration                                                                           |

### Stack

Next.js 16 (App Router), TypeScript strict, PostgreSQL et Prisma 7, Auth.js v5 (identifiants, mots de passe hachés avec bcrypt), Tailwind 4 et shadcn/ui, Recharts, React Hook Form et Zod (même schéma côté client et serveur), TanStack Query (salle d'attente rafraîchie toutes les 3 à 5 secondes), Vitest, Playwright, Docker Compose.

### Architecture

```
src/
  app/              # pages par espace : (patient) (medecin) (secretariat) (public), routes API
  modules/          # un module = un service typé, seul à accéder à ses tables
    auth/           # session, rôles, matrice des permissions, comptes utilisateurs
    patients/       # CRM (instituts Rafaël / Hartmann)
    appointments/   # rendez-vous et machine à états de la visite
    waiting-room/   # file d'attente, temps d'attente
    clinical/       # mesures, notes de consultation
    questionnaires/ # modèles, affectations, réponses
    dashboard/      # agrégations et indicateurs (lecture seule)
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
3. **Filtrage des requêtes** : un patient ne lit que sa propre ligne, même en forçant un identifiant ; un médecin ne voit que ses patients. Un identifiant hors périmètre répond comme un identifiant inexistant (404).

La matrice des permissions (`src/modules/auth/permissions.ts`) est testée contre une transcription indépendante du tableau des droits.

---

## Sécurité et RGPD dès la conception

- Mots de passe hachés (bcrypt), session dans un cookie httpOnly, protection CSRF native des actions serveur, validation Zod côté serveur.
- **Journal d'audit** : connexions, consultations de dossiers et de réponses, éditions de rapports patients, créations et modifications sensibles (patients, mesures, notes, comptes) et exports. Il est consultable et exportable en CSV par le secrétariat uniquement, et l'export est lui-même tracé.
- **Minimisation** : le secrétariat n'a pas accès aux données cliniques. Le tableau de bord n'affiche jamais de nom, seulement des agrégats au-dessus d'un seuil d'effectif.
- Exports CSV protégés contre l'injection de formules.
- Données 100 % fictives (domaines `.test` et `.example`, numéros de la plage réservée à la fiction), bandeau de démonstration sur toutes les pages, aucun service tiers ne reçoit de données.

> **En production**, des données de santé réelles exigeraient un hébergeur certifié **HDS**, une **analyse d'impact (AIPD)**, une **base légale documentée** et l'information des patients. Il faudrait aussi une politique de conservation des journaux et une authentification renforcée pour les professionnels.

---

## Hors périmètre et évolutions prévues

- Chatbot sur la FAQ et analyse automatique des commentaires libres : non construits. Ils pourraient s'ajouter comme de nouveaux modules qui consomment les services `faq` et `dashboard`.
- Inscription publique, réinitialisation de mot de passe, envoi réel d'e-mails ou de SMS : simulés (un envoi de questionnaire est une ligne en base).
- **Charte graphique** : le logo de l'Institut Rafaël et les photos de l'institut sont dans `src/assets/`. Les couleurs sont dérivées du logo (bleu nuit) et du comptoir d'accueil (bleu), en attendant les codes officiels (`TODO charte`). Pour appliquer la charte définitive, modifiez uniquement `src/styles/tokens.css` et la police déclarée dans `src/app/layout.tsx`.
