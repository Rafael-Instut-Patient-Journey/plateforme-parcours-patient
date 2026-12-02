# Système de design Cordi

Le système de design commun aux trois groupes : les mêmes couleurs, les mêmes composants et les mêmes règles pour toute la plateforme, quel que soit le groupe qui construit l'écran.

**Pile visée, et rien d'autre :** Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · shadcn/ui (style `radix-nova`, sur Radix).

Ce dossier est aussi une petite application Next.js : `npm run dev`, puis http://localhost:3000/design-system affiche tous les composants dans chacun des cinq espaces, en clair et en sombre.

```bash
cd design-system
npm install
npm run dev
```

## Ce qu'il contient

| Fichier | Rôle |
|---|---|
| `src/styles/design-tokens.css` | **La seule source** des couleurs, rayons, ombres et police. Noms de variables de shadcn/ui, un bloc par espace, mode sombre. |
| `src/styles/tailwind-theme.css` | Relie ces variables à Tailwind : `bg-primary`, `text-muted-foreground`, `border-input`, `bg-selected`, `rounded-card`, `shadow-card`… |
| `src/app/globals.css` | Le fichier d'entrée à reprendre tel quel dans une application. |
| `src/app/layout.tsx` | Chargement de la police Inter hébergée localement (`next/font/local`), sans appel à un service externe. |
| `src/components/ui/` | Les composants partagés (générés avec la CLI shadcn, puis adaptés à nos règles). |
| `src/fonts/` | Inter (fichier variable, alphabet latin) et sa licence OFL. |
| `public/brand/cordi-mark.svg`, `src/app/icon.svg` | Le logo Cordi et l'icône d'onglet. |
| `src/app/design-system/page.tsx` | La page d'aperçu de tous les composants. |
| `components.json` | La configuration shadcn commune : chaque groupe génère ses composants de la même manière. |
| `docs/` | Les principes de design : les cinq directions (`DESIGN.md`), une spécification par espace (`workspaces/`), la composition des composants complexes, les critères d'acceptation, la matrice de tests, les personas et les références. |

## Les cinq espaces

L'application place `data-space` sur l'élément qui enveloppe les écrans d'une personne connectée, selon son rôle. Les composants ne changent pas d'un espace à l'autre : seules les couleurs changent.

| Attribut | Espace | Pour qui | Caractère |
|---|---|---|---|
| `data-space="moi"` | CordiMoi | patients | sauge minérale, douce |
| `data-space="thera"` | CordiThéra | praticiens | bleu sélectif |
| `data-space="desk"` | CordiDesk | accueil | marine et bleu, navigation marine |
| `data-space="cordi"` | Cordi | coordination | quasi monochrome |
| `data-role="admin"` | Administration | administrateurs | neutre, sobre |

Les valeurs exactes sont uniquement dans `src/styles/design-tokens.css` (le logo SVG garde sa propre couleur, car une image ne lit pas les variables CSS).

Le mode sombre s'active avec `data-theme="dark"` (ou la classe `.dark` de shadcn) sur `<html>`.

## Utiliser le système dans une application du groupe

1. Copier `src/styles/`, `src/components/ui/`, `src/fonts/` et `public/brand/` dans l'application.
2. Remplacer `src/app/globals.css` par celui d'ici, et **supprimer** les blocs `:root`, `.dark` et `@theme inline` que le modèle shadcn y avait mis : ils écraseraient nos variables.
3. Reprendre le chargement de la police de `src/app/layout.tsx`.
4. Reprendre `components.json` (style `radix-nova`, alias `@/components/ui`).
5. Installer les mêmes dépendances que `package.json` (versions exactes).
6. Poser `data-space` (et `data-role="admin"`) sur l'enveloppe des écrans de chaque rôle.

## Les règles

**Même type d'élément, même apparence ; type différent, apparence différente.**

- **L'action principale** est le seul élément plein de la couleur de l'espace (`Button`, variante par défaut). Une par zone au plus.
- **Un état sélectionné n'est jamais plein comme un bouton.** C'est une teinte avec un contour (`ChoiceChips`, `Toggle` pressé), un segment qui se soulève (`Segmented`) ou une case cochée. Le survol a sa propre teinte, plus discrète (`--accent`).
- **Les statuts** (`Badge` `neutral`, `success`, `warning`, `destructive`, `info`) sont des teintes sans bordure, toujours avec les mots et un point ; jamais la couleur seule.
- **Une seule forme de carte** (`Card`) : même fond, bordure, rayon (`rounded-card`) et ombre (`shadow-card`) partout. Ce qu'elle contient change ; sa forme, non.
- **Un état vide** (`Empty`) est un texte avec une icône et l'étape suivante : pas de cadre en pointillés. **Une erreur** (`Alert` `destructive`) dit ce qui a échoué et propose de réessayer : elle ne ressemble jamais à un état vide.
- **Cibles tactiles de 44 px** : boutons, champs, onglets et segments. La taille `sm` (36 px) est réservée aux lignes denses (tableaux, tableau d'accueil), jamais à l'action principale d'une page.
- **Champs en 16 px** (pas de zoom automatique sur iPhone), avec une bordure contrastée (3:1) et un anneau de focus visible.
- **Pas de couleurs brutes ni de valeurs arbitraires** dans les pages (`bg-[#123456]`, `rounded-[7px]`) : uniquement les classes ci-dessus.
- **Contraste WCAG 2.2 AA** vérifié pour chaque couple de couleurs, dans chaque espace, en clair et en sombre. Toute nouvelle couleur est vérifiée avant d'être ajoutée.

## Correspondance avec les variantes shadcn

| Besoin | Composant et variante |
|---|---|
| Action principale | `Button` (par défaut) |
| Action secondaire | `Button variant="outline"` |
| Action discrète (« Plus d'options ») | `Button variant="ghost"` |
| Action irréversible | `Button variant="destructive"`, toujours avec confirmation (`AlertDialog`) |
| Lien d'action (« Voir tout ») | `Button variant="link"` |
| Bouton icône | `Button size="icon"` avec `aria-label` |
| Changer de vue | `Segmented` + `SegmentedItem` |
| Choisir une réponse ou un créneau | `ChoiceChips` + `ChoiceChip` |
| Onglets d'une fiche | `Tabs` |
| Statut | `Badge variant="neutral \| success \| warning \| destructive \| info"` |
| Compteur | `Badge variant="count"` |
| Discipline, rôle, catégorie | `Badge variant="tag"` |
| Champ avec libellé, aide et erreur | `Field`, `FieldLabel`, `FieldDescription`, `FieldError` + `Input` / `Textarea` / `Select` |
| Chargement | `Skeleton` |
| Vide | `Empty` |
| Erreur | `Alert variant="destructive"` |
| Menu d'actions | `DropdownMenu` |
| Fenêtre, confirmation | `Dialog`, `AlertDialog` |
| Progression | `Progress` |
| Infobulle | `Tooltip` |

Seuls les composants dont les écrans ont besoin aujourd'hui sont inclus. Pour en ajouter un autre (panneau latéral, interrupteur, notifications…), le générer avec la même configuration (`npx shadcn add sheet`), l'adapter aux règles ci-dessus et le proposer par une pull request.

## Proposer un changement

Les composants partagés ne se modifient pas dans la branche d'un groupe. Un groupe qui a besoin d'une variante ou d'un composant ouvre une pull request sur `main` qui modifie ce dossier, avec une capture de la page `/design-system` avant et après. Les trois groupes la relisent ; une fois fusionnée, chaque groupe reporte le changement dans son application.

Les principes de design (les cinq directions, la mise en page, le ton, les critères d'acceptation, les personas) sont dans [`docs/`](docs/) : commencer par [`docs/DESIGN.md`](docs/DESIGN.md).
