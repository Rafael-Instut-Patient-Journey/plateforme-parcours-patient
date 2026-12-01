# Design acceptance and release gates

A compile pass is not design approval. All changed routes and their affected shared-shell routes must be reviewed. Do not declare the entire application audited when only home screens were inspected.

## Gate A: creative intent

For major changes: produce independently conceived high-fidelity screen references for desktop and mobile; check functional feasibility and alternatives. Record the approved reference IDs, viewport, locale, fixture, date and human approver. An unapproved prototype may guide exploration but cannot be a golden reference. User approval of an art direction does not approve each screen. Use design/REFERENCES.md and its manifest. For minor corrective work, preserve the approved intent and document the change.

## Gate B: visual craftsmanship

Inspect real browser screenshots at normal scale, full page and key crops. Review composition first, then components and micro-details. Compare with approved references side by side, including font rendering and content density. Check shared margins, heading and row baselines, alignment, icon optical centering, divider clearance, line wraps, button text, focus, section boundaries, negative space, status duplication, hierarchy and intentional asymmetry. Reject collisions, clipping, accidental horizontal scrolling, inaccessible controls, unexplained gaps and generic components that contradict the approved anatomy. Verify that long data does not break the design; do not pad short content solely to align bottoms. Mark any accepted creative deviation and rationale. Reviewer should not see the implementation rationale until initial visual critique is recorded.

## Gate C: responsive and accessible experience

| Viewport (CSS px) | Required check |
|---|---|
| 320 x 700 | Narrowest reflow, no accidental horizontal page scrolling, usable navigation and actions |
| 390 x 844 | Primary phone composition, safe area and keyboard/focus behavior |
| 768 x 1024 | Tablet portrait, text wrapping and navigation transitions |
| 1024 x 768 | Tablet landscape / laptop, panels and calendar behavior |
| 1440 x 900 | Reference desktop, composition and density |
| 1920 x 1080 | Large display, maximum widths and deliberate whitespace |

Use Chromium plus WebKit and Firefox where supported; test real mobile browser/device if available. Evaluate 200% zoom/text resize and WCAG reflow at equivalent 320 CSS px, including 400% zoom scenario where relevant. Tables/calendars may require local two-dimensional scrolling; keep the rest of the page usable and make the region accessible. No horizontal scrollbar in simple lists. Test keyboard-only, focus visible/not obscured, dialogs and menus focus return, accessible name/role/value, status announcements, input errors, reduced motion and both languages. Target WCAG 2.2 AA: contrast 4.5:1 normal text, 3:1 large text, 3:1 required non-text indicators; target size criterion 2.5.8 (24 CSS px minimum or applicable exception), aim for 44 CSS px touch targets with spacing on mobile. Automated scans complement manual checks, not certification. No hidden or inaccessible focus behind fixed navigation. Check safe areas and virtual keyboard where possible.

## Gate D: functional and state verification

Use the route/state matrix in design/TEST-MATRIX.md. At minimum, verify normal, empty, long/many items, loading, failure, restricted access, translated text and mobile for each changed flow; include no matches and interrupted operations where relevant. Use deterministic synthetic fixtures, local test accounts, stable time/timezone and fonts. Do not write real appointments or accounts. Inspect console and redacted network status; distinguish mocked rendering from live backend tests. Confirm existing state transitions, server validation, permission boundaries and no clinical leakage. Run repository lint/type/unit/integration/build checks with the actual supported commands. Record blockers and test environment. No claim of production readiness if material verification is missing.

## Gate E: visual regression

Use existing visual infrastructure or introduce Playwright with stable local browser version, fonts, viewport, locale, timezone, seeded clock/data and animation settings. Store approved screenshots only in a baseline directory; keep actual/diff artifacts separate. Screenshot meaningful screen and component states; use toHaveScreenshot and inspect diffs rather than relying solely on a pixel threshold. Do not mask design defects, freeze real dynamic content only in test fixtures, and do not include sensitive data. Test interactions with semantic locators and independent geometry assertions where meaningful (no overflow, visible controls, alignment tolerances, no collisions). A screenshot pass is not evidence of beauty. Never auto-update golden files in CI. Require human approval for changed golden baselines. If infrastructure is not installed, state that rather than claiming automated coverage.

## Gate F: independent reviews

Run the creative director, product designer, visual critic, responsive auditor and user researcher passes described in PERSONAS.md. Record disagreements, defects, severity, fixes and evidence. Simulated personas do not replace accessibility review or patient/staff testing. Real users must validate consequential experience assumptions. Clinical/security gates remain independent of aesthetic approval.

## Completion report template

- Scope: changed routes, roles, components, locale and data states.
- Visual references: IDs, approval status, screenshots, viewport, differences and reasons.
- Interaction evidence: tasks executed, actual outcomes, fixture vs backend.
- Checks: command, result, environment, blockers; accessibility manual and automated results.
- Review: findings, severity, fixed/remaining, residual risks and proposed next actions.
- Approval: creative direction / specific visual baseline / implementation verification / production release are separate decisions. Never mark them all approved automatically.

Block release for material security, safety, accuracy, accessibility, broken workflows, layout collisions, mobile unusability or significant unapproved visual regressions. Cosmetic exceptions require explicit rationale; do not misrepresent unfinished work.
