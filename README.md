# Plateforme de gestion du parcours patient

Dépôt commun des trois groupes qui travaillent sur la plateforme de gestion du parcours patient.

Chaque groupe a développé son propre MVP, sans base de code commune pour l'instant. Ce dépôt sert à les réunir au même endroit, à les comparer, puis à construire la plateforme à partir de ces trois travaux.

## État actuel

- `main` ne contient que ce README. **Aucun code n'est poussé sur `main` pour le moment.**
- Chaque groupe pousse son MVP sur sa propre branche.

## Groupes et branches

| Groupe | Branche du MVP | Responsables |
| ------ | -------------- | ------------ |
| Groupe 1 | `groupe-1/mvp` | @alajemba-vik, @louluidartnell-hue, @teomathyas, @Keogo811 |
| Groupe 2 | `groupe-2/mvp` | @johnattanngassaki999, @c1vxs, @that-guy20, @venatus57 |
| Groupe 3 | `groupe-3/mvp` | @Raphi72, @h-peri, @jasonmarolany971-afk, @linativ19 |

## Règles de travail

1. Ne jamais pousser sur `main` directement. Elle ne change que d'un commun accord entre les trois groupes.
2. Un groupe travaille uniquement sur ses propres branches (préfixe `groupe-<numéro>/`, par exemple `groupe-1/mvp`).
3. Aucune donnée réelle de patient, aucun secret (mot de passe, clé d'API, fichier `.env`) dans le dépôt. Fournir un `.env.example` à la place.
4. Chaque MVP contient son propre `README` (dossier de l'application ou racine de la branche) expliquant comment le lancer.

## Pousser son MVP

```bash
git clone https://github.com/Rafael-Instut-Patient-Journey/plateforme-parcours-patient.git
cd plateforme-parcours-patient
git checkout -b groupe-<numéro>/mvp
# copier le code du MVP (sans node_modules, .env, ni dossiers de build)
git add .
git commit -m "feat: MVP groupe <numéro>"
git push -u origin groupe-<numéro>/mvp
```

## Documentation

- [Cahier des charges, répartition du travail et comptes rendus de réunion](docs/cahier-des-charges-et-comptes-rendus.md) : copie du Google Doc partagé de l'équipe. Le Google Doc reste la référence.

## Suite prévue

1. Chaque groupe pousse son MVP.
2. Revue croisée : fonctionnalités, architecture, qualité.
3. Choix commun de la base technique et répartition des parties entre les groupes.
