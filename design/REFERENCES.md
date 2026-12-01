# Visual reference registry

Reference authority matters more than filenames. Maintain a human-reviewed registry with status: direction-approved, proposed, approved-baseline, rejected, superseded. Only approved-baseline artifacts are golden screenshots. Do not treat all assets in a repository as approved. Store approved screenshots/prototypes using synthetic data, with route, role, viewport, locale, fixture, date, human approver and revision. Keep actual renders and diffs separate. No real patient information or unreviewed private screenshots in version control.

## Established direction

- CordiMoi: Connected Warmth; Connected Care's vertical stage composition and Human Warmth appointment card; calm mineral-sage, labelled desktop nav; appointment-first mobile.
- CordiThéra: Clinical Precision, blue professional direction, direct agenda actions, dedicated mobile consultation experience.
- CordiDesk: Operational Clarity, navy operational identity; the latest implementation still needs individual craftsmanship, especially summary, date toolbar, practitioner selection and directory.
- Coordination: Timeless Utility, nearly monochromatic, meaningful work queue and intentionally composed panes or shared rows, dedicated mobile task-first experience.
- Administration: Intelligent Order, settings/directory-first, neutral tone and accurate permissions.

The user selected these identities in the conversation. They did not approve all rendered pages. Prior inline prototypes are not exported here as pixel-exact artifacts. Component anatomy and role documents are a textual reconstruction of the design intent; capture approved visual references from actual high-fidelity prototypes before locking golden baselines.

## Direction decisions, 1 December 2026 (product owner)

- **CordiDesk:** the terracotta palette in code is a remnant of an earlier direction. Operational Clarity means a confident, structured, professional identity; navy and blue are the preferred direction. Colour alone fixes nothing: rework composition, component anatomy, navigation, hierarchy, spacing and the operational workflows.
- **Coordination:** the purple palette in code is a remnant. Timeless Utility is an almost-monochromatic identity in the spirit of Uber, Linear and Apple's professional apps, with colour used only for meaningful operational states and interactions. The goal is a sophisticated environment that stays comfortable over a full working day, not an interface stripped of colour.
- **Corner radii:** the `rounded` values in DESIGN.md are working tokens, not requirements. Choose radii from each component's proportion, scale, purpose and surroundings within a coherent system. If a different radius is demonstrably better, use it and update DESIGN.md.
- **Authentication:** the current screen is rejected. Reimagine it as one cohesive composition, not a form beside a decorative panel. It should convey human connection, continuity, trust and companionship without generic healthcare imagery. Illustration with restrained motion is one option, not a requirement.
- **Approval:** only the five directions are approved. Every existing screen, component, layout and interaction is exploratory; nothing is kept merely because it exists in code.
- **Creative independence:** the kit sets the standard, not the limits. Challenge existing decisions, explore alternatives, and evolve these documents when a better decision is established. Craft over compliance.

## Rejected examples

See design/reviews/2026-12-01.md for four screenshots reviewed from the user's latest upload and historical issues. Their screenshots are not bundled because they may contain identifiable information. They are evidence of deficiencies, not targets. Recreate with synthetic data if visual anti-pattern fixtures are desired.

## Proposed next visual studies

Authentication: meaningful illustration, static/reduced-motion variant, form-first mobile. Reception: shared planning selector/calendar, unified operational toolbar/board, patient directory and error states. These are proposed, not approved. Review and approve actual visual artifacts independently. Use the manifest at design/references/manifest.json to register real artifacts as they become available.
