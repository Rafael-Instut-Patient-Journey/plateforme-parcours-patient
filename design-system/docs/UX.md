# Cordi experience architecture

## Mandate

Help patients manage their care and help professionals perform real work, without treating healthcare as a performance dashboard. Maintain the existing product's functional contracts. Verify actual route names, APIs, availability of data and role scopes in source; concepts below are experience requirements or proposals, not evidence that the backend implements them.

## Roles and boundaries

| Role | Main objectives | Information boundary |
|---|---|---|
| Patient | Appointments, pathway, questionnaires, messages, FAQ, support | Own permitted information only |
| Practitioner | Individual and group sessions, agenda, evaluations, multidisciplinary context | Only authorized patients and clinical information according to actual care-team/access rules |
| Reception | Arrivals, waiting, delays, absence, booking, shared planning, patient registration, calls/tasks | Operational/identity information only; no clinical data |
| Coordinator | Pathways, care-team organization, requests, follow-ups, tasks and permitted aggregate indicators | Actual coordinator scope; do not assume broad clinical access |
| Administrator | Users, permissions, resources/FAQ, audit | No clinical data; preserve governance restrictions |

No new permission, data field, mutation, route or workflow status is presumed. If an API lacks a proposed capability, use an accurate narrower experience and report the gap. Aggregate dashboards must preserve suppression of small groups; never infer or disclose suppressed values. Keep immutable audit including denied access. No real data in unapproved hosting or synthetic previews.

## Navigation and device contexts

Desktop: visible labels for all roles; stable active state; predictable return and contextual links; role-appropriate shell. Reception may use a horizontal navigation bar but avoid redundant or unnecessarily tall header bands. Mobile: prioritize frequent tasks in a single labelled row (when practical) and a More destination for the rest. Preserve every permitted destination and sign-out; More is keyboard-accessible, correctly manages focus, dismisses predictably, and highlights active overflow destinations. Use safe-area padding; prevent obscured content and focus. At large text or narrow widths adapt by accessible menu rather than wrapping two rows or shrinking labels into illegibility.

Patient: next appointment first on mobile, then immediate tasks and concise pathway, contacts/support. Practitioner: next consultation and direct action, schedule and evaluations. Coordinator: work queue and search/filter, contextual detail as full page or accessible sheet, no desktop split-pane squeeze. Reception: arrivals and fast search first, explicit state actions; planning may use intentional horizontal calendar scrolling or day/practitioner view. Administration: search, directory and focused management; no wide table squeezed into phone. Mobile may legitimately offer a different navigation and content hierarchy without deleting functionality.

## Content and workflows

Patient home: next appointment (accurate time/date/location and practitioner when available), care stage, actionable questionnaires/messages, care contacts and support. Do not show persistent quality-of-life score/chart on the homepage by default. Keep authorized questionnaire history/results accessible in dedicated area; clinical review required for interpretation. Appointment rescheduling/calendar export only if supported or explicitly designed as a future capability. No invented full care team. Use plain language in both locales, not institutional copy. Do not make patient home rearrange unpredictably.

Practitioner: agenda as working surface. Direct links to authorized preparation and evaluation from appropriate sessions, clear completion status, support group workflows. Relevant patient context must not be hidden for aesthetics; no unnecessary disclosure. Avoid ambiguous statuses. Preserve drafts where supported; report failures with recovery.

Reception: quick patient or appointment discovery, coherent date controls, waiting times derived from actual arrival data, distinguish ordinary wait from overdue by reliable rules. Show state and next valid action. Never equate waiting with completion. Respect existing transitions and double-book prevention, including concurrent conflicts; no optimistic success unless confirmed by server. Call-back status only where available. Shared planning: choose up to the supported limit; legible multi-select list; calendar remains usable with zero, one and max selections. Registration is discoverable without eclipsing patient search.

Coordinator: priority and ownership based on actual task data/rules; distinguish deadline from clinical urgency. Preserve context between queue and detail, filters and scroll position where practical. Show list, detail and actions without repeated navigation when beneficial. Avoid duplicate counts and misleading aggregates. Support dense workloads without defaulting to sprawling dashboards.

Administrator: directory first, discoverable search/filters, account detail and invitation/status handling. Before consequential changes show accurate existing/proposed access and consequences, require confirmation where warranted. No frontend-only permission editing. Audit view is searchable where supported and never includes prohibited clinical content. Keep organization/FAQ resources discoverable.

## All routes and states

Successful, loading, truly empty, no-search-results, recoverable failure, permission-denied and stale-data states are different. Do not display zero while data is unavailable. Use loading indicators without significant layout jumps; preserve prior authorized data only when appropriate and clearly mark staleness. On error avoid asserting the cause without evidence, provide a real retry and support path where available. Do not expose raw stack traces or private payloads. Validate mutations and show server-confirmed result. Preserve user input and context across recoverable failures without storing sensitive data insecurely. Accessible focus order, error associations, announcements and keyboard interaction are required.

## Research integrity

Design hypotheses need real user research, especially score presentation, terminology, sustained professional comfort and mobile task priorities. Simulated personas are analytical aids only. No fabricated user evidence. See PERSONAS.md and DESIGN-ACCEPTANCE.md.
