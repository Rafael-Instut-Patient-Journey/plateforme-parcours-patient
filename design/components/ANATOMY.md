# Component anatomy: design before styling

The building blocks themselves (every kind of element, its allowed variants and its consistency rule) are listed in `INVENTORY.md`; read it first. These are composition prescriptions and working proposals, not pixel-exact approved screenshots. Use local semantic primitives and accessible behavior. Prefer actual reference artifacts once approved. Do not copy fictional data into production.

## Card family: one skin, many layouts

Every card in the product shares one skin: surface, 1px hairline border, corner radius, soft shadow and inner padding come from the shared `Card` component (`frontend/src/components/ui/card.tsx`: `rounded-card border-border bg-card shadow-card`, from `frontend/src/styles/design-tokens.css`). Content and internal arrangement differ by purpose (an appointment card, a planning slot, a task card); the shape does not. Status is shown by a chip, a dot or the words themselves, never by a coloured edge, a thicker border or a different radius. Rows inside a list (the reception board, directories) are rows, not cards. Decided with the product owner on 1 December 2026 after rejected screens mixed 8, 9, 12 and 16 px radii and coloured left rails.

## Patient next appointment (Human Warmth)

An understated label and calendar icon introduce the card; service title has the strongest hierarchy when actually available; practitioner identity and role follow with avatar/initials if appropriate; one softly tinted date/time strip groups date, time and icon; location and preparation action are clearly identifiable; bottom action is deliberate. Do not stack every field as a form label or fill the card with generic borders. Use actual available data, meaningful fallback without inventing discipline. Avoid dead space when data is missing. A card with two actions must have discernible primary/secondary priority. Mobile uses comfortable target sizes and independent composition.

## Patient care pathway and contact/activity lists

Timeline uses labelled completed/current/upcoming states, not color alone. Current stage prominent; concise on mobile, detailed where requested. Contacts accurately describe scope, avatar/name/role on one aligned row; no invented team. Activity rows emphasize action, concise context and meaningful state. Related desktop sections share anchors and aligned boundaries when appropriate; subsequent sections use shared rows. If content grows, recompose instead of filling voids or truncating critical information.

## Date navigation and search toolbar

One coherent control group: previous/next period, current period label and date picker with accessible name, plus Today/This week reset if useful. Compact but readable; no three oversized identical full-width buttons and unrelated date input. Group by proximity, use icon with accessible name for arrows, visible date and current state. On narrow screen allow intentional reflow of separate control groups, not loss of controls. Search uses icon where useful, visible accessible label or clear label association, appropriate placeholder, clear control, status and no-results. Align search and filters with the data they affect. Do not imply global search when scoped to a day.

## Practitioner selector (shared planning)

Use a single selectable row per person: checkbox or equivalent selection affordance, optional avatar/initials, name as primary text and discipline as secondary line. A discipline is not a nested outlined button; omit when unknown. Entire row may be target with correct semantics (one interactive element), keyboard toggling and visible focus. Use consistent padding, deliberate wrapping, no nested interactive controls, no incidental horizontal scrolling. Show selected count and actual maximum, actionable limit message, search and clear; preserve selected people during filtering. A scrollable list may use vertical scrolling with accessible region; calendar may deliberately scroll horizontally, never the selector. With zero selection, guide next step and optionally offer explicit suggested selection if supported; never silently choose patient-related data. With one or many selections maintain readable labels and time axes. Avoid making all practitioner choices appear as a wall of bordered pills.

## Reception operational summary and board

Prefer one unified summary with strong numerals, labels, meaningful secondary context and aligned separators, not disconnected metric cards. Counts must reflect real data; unavailable is not zero. Group by reliable operational state or time according to tasks, with consistent time/name/status/action alignment, waiting duration only when trustworthy and emphasis for exceptions. Use explicit valid actions, confirm consequences where needed, do not mark a waiting patient completed automatically. Differentiate refresh/staleness and errors. Avoid showing a metric both as sentence and black badge unless justified. Board uses the width deliberately; compact table or structured rows depending on viewport and role. On phone avoid desktop table squeeze, surface most important state/action.

## Professional agenda, quick actions and queue

Time and status columns align. Direct preparation/evaluation links on appropriate sessions; names and secondary context remain legible. Quick action groups require independent padding on each side of dividers; never let divider contact an icon tile. If space tight, change composition rather than shrink or collide. Coordinator queue shows task reason, reliable deadline/ownership if known, current selection and accessible detail navigation. No fabricated clinical priority. Use a full-width lower section or intentionally independent panes rather than accidental uneven stacks.

## Directory, creation and account details

Heading and concise page-level creation action, then integrated search/filter and directory. Do not give a new-registration accordion more hierarchy than primary search/list without a reason. Name/role/status and row action align; accessible list/table semantics, pagination/virtualization where appropriate. Mobile list/detail presentation. Account permission preview must derive from actual authorized model, not fixed client assumptions.

## Authentication

Single intentional brand signature, language switch if supported, clear heading and sign-in form. The illustrative side panel is optional and must have an art-directed composition, not a huge colored rectangle with a floating duplicate logo and bottom text. Explore meaningful abstract illustration and motion; relate artwork, headline and copy. Make the form usable immediately even if illustration fails. On mobile prioritize form with optional compact artwork that does not push controls below unnecessary content. Show accessible errors, password visibility if supported, keyboard and autocomplete semantics, recovery if supported; never invent unavailable recovery routes. Reduced-motion static alternative; no external asset fetching with private context. Do not use branding or imagery as a substitute for form clarity.

## Feedback and states

Loading: coherent skeleton/progress or concise announcement; avoid large shifts and false empty numbers. True empty: appropriate explanation and next step. No matches: describe search scope, clear filters. Failure: compact visible panel with appropriate icon, clear message and recovery; no giant dashed border around a tiny message, no unsupported network diagnosis. Keep user context and retry actually functional. Permission denied: safe explanation without protected content. Success: server-confirmed feedback, not misleading optimistic completion. Non-blocking refresh should not reset search/filter, focus or selected state.
