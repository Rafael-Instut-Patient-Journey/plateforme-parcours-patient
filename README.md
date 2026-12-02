# Plateforme de gestion du parcours patient

Dépôt commun des trois groupes qui travaillent sur la plateforme de gestion du parcours patient.

Chaque groupe a développé son propre MVP, sans base de code commune pour l'instant. Ce dépôt sert à les réunir au même endroit, à les comparer, puis à construire la plateforme à partir de ces trois travaux.

## État actuel

- `main` ne contient que ce README. **Aucun code n'est poussé sur `main` pour le moment.**
- Chaque groupe pousse son MVP sur sa propre branche.

## Groupes et branches

| Groupe | Branche du MVP | Responsables |
| ------ | -------------- | ------------ |
| À compléter | `groupe-<nom>/mvp` | À compléter |
| À compléter | `groupe-<nom>/mvp` | À compléter |
| À compléter | `groupe-<nom>/mvp` | À compléter |

## Règles de travail

1. Ne jamais pousser sur `main` directement. Elle ne change que d'un commun accord entre les trois groupes.
2. Un groupe travaille uniquement sur ses propres branches (préfixe `groupe-<nom>/`).
3. Aucune donnée réelle de patient, aucun secret (mot de passe, clé d'API, fichier `.env`) dans le dépôt. Fournir un `.env.example` à la place.
4. Chaque MVP contient son propre `README` (dossier de l'application ou racine de la branche) expliquant comment le lancer.

## Pousser son MVP

```bash
git clone https://github.com/Raphi72/plateforme-parcours-patient.git
cd plateforme-parcours-patient
git checkout -b groupe-<nom>/mvp
# copier le code du MVP (sans node_modules, .env, ni dossiers de build)
git add .
git commit -m "feat: MVP groupe <nom>"
git push -u origin groupe-<nom>/mvp
```

## Suite prévue

1. Chaque groupe pousse son MVP.
2. Revue croisée : fonctionnalités, architecture, qualité.
3. Choix commun de la base technique et répartition des parties entre les groupes.
