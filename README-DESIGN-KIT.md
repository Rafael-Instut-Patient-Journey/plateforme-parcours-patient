# Cordi AI design kit

A repository-ready design specification and review protocol based on the approved five creative directions and the four screenshots supplied on 1 December 2026. English documentation; application UI supports French and English. This kit is not a frontend implementation or a claim that the current application meets its criteria.

## Install

Extract into a temporary directory, review the files, then merge into the project root. AGENTS.md and CLAUDE.md are design instruction modules: merge with existing instructions rather than overwriting them. Preserve any stricter engineering/security rules. DESIGN.md uses the Google Labs DESIGN.md alpha document structure with YAML front matter; its tokens are proposed starting values, not verified production values. No official schema-linter run was performed. The design documents and manifest are authoritative about approval status.

## Read order

AGENTS.md -> DESIGN.md -> design/UX.md -> workspace file -> component anatomy -> screenshot review -> design acceptance -> test matrix -> personas. CLAUDE.md references AGENTS.md. Other coding agents should be explicitly directed to the same documents if they do not automatically read AGENTS.md.

## Source of truth and next step

The user selected the five directions, but the latest implementation screenshots are not approved golden designs. The registry starts without approved pixel-level baselines. Before a major redesign, create actual high-fidelity desktop/mobile studies and obtain visual approval. Do not turn the current flawed application into the golden baseline. Implement components and visual tests after approval and verify actual rendered screens. This package does not include full interactive prototypes, Figma assets, an animated illustration, a Storybook library, executable Playwright tests or a repository patch. It provides the requirements and test matrix for producing these. User-supplied screenshots are described, not copied, to avoid unnecessary exposure of potentially identifiable information. No live code or backend was inspected in this turn.

## Status in this repository

- **1 December 2026:** kit installed; the product owner's direction decisions are recorded in `design/REFERENCES.md` (CordiDesk navy and blue, coordination almost monochrome, radii as judgement calls, sign-in to be reimagined, every current screen exploratory). The card family rule was added to `design/components/ANATOMY.md`.
- **2 December 2026:** `design/components/INVENTORY.md` lists every kind of UI element with its allowed variants and rule; `design/reviews/2026-12-02-full-audit.md` audits every route of every role; `design/specimen/` shows every element as rendered and explains how to regenerate it.
- Still true: no approved visual baselines exist yet (`design/references/manifest.json`).

## Standards references

- Google Labs DESIGN.md draft specification: https://github.com/google-labs-code/design.md/blob/main/docs/spec.md
- AGENTS.md convention: https://agents.md/
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Playwright visual comparisons: https://playwright.dev/docs/test-snapshots
- Design Tokens Community Group: https://www.designtokens.org/

These are supporting standards and conventions, not a claim that a document alone ensures exceptional design or that Apple endorses this kit. All role-specific decisions are Cordi design hypotheses, subject to clinical, accessibility and real-user validation.
