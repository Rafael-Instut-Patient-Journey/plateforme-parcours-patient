# Route and task inventory for visual and interaction testing

Map these workflow names to actual source routes before executing. This is a proposed test plan, not executed tests or a claim that every capability is currently available. Use synthetic fixtures only. Repeat affected routes in FR and EN, at representative widths from DESIGN-ACCEPTANCE.md, with keyboard and touch where practical.

| Area | Representative tasks | Critical variants |
|---|---|---|
| Authentication | Sign in, locale change, invalid credentials, password field, recovery if supported | Loading, error, keyboard, reduced motion, illustration unavailable, narrow phone |
| Patient home | Find next appointment, stage, current activity, contact | No appointment, long name, many appointments, no pathway, unavailable data, large text |
| Patient appointments | Read details, preparation, supported appointment actions | Cancelled, changed, past, group session, missing optional fields |
| Patient pathway/contacts | Find stage and support | No assigned contacts, actual access scope, partial data |
| Patient questionnaires/history | Answer and review allowed history | Incomplete, submit failure, already complete, unavailable/suppressed results |
| Patient messages/FAQ | Read/reply as supported, find help | Empty, long message, error, accessibility |
| Practitioner home/agenda | Prepare next, evaluate completed session, navigate dates | 0/1/20 sessions, overlapping visual labels, group, invalid access |
| Practitioner file/evaluation | Inspect authorized context, submit evaluation | Restricted patient, missing history, drafts, failed submit, long notes |
| Reception today | Find arrival, update allowed state, see waiting, change day | 0/30 appointments, long waits, late/absent, refresh, request failure, date/timezone |
| Reception shared planning | Search/select practitioners, change week, inspect availability | 0/1/12 selections (verify limit), long names/disciplines, local calendar scroll, no matches |
| Reception patients | Search by name/phone, register patient | No matches, long input, validation, duplicate handling, error, no clinical data |
| Reception booking/group/callback/tasks | Book valid slot, respond to conflict, manage supported work | Double-book conflict, cancellation, retry, interruption, unauthorized requests |
| Coordination home/work queue | Find priorities, inspect task, return to list | 0/200 pathways, missing owner/deadline, long text, no duplicate counts |
| Coordination pathways/team | Inspect/assign permitted roles, follow up | Missing data, permission denial, server conflict, selection preservation |
| Coordination indicators | Read actual aggregates | Small-group suppression, missing data, zero versus unavailable |
| Administration accounts | Search/filter, inspect account, invitation, change permitted role | 0/1000 users, no matches, pending invitation, permission consequences, validation |
| Administration FAQ/audit | Manage resources, find events | Long content, empty/error, denied access, audit immutability, no clinical data |
| Shared shell | Navigate every permitted destination, language, sign out, notifications, More menu | Small viewport, zoom, safe area, keyboard, route active state, long translation |

Cross-cutting: loading, actual empty, no matches, error/retry, unauthorized, stale where relevant; deterministic clock; concurrent changes; safe redacted errors; no real user data. Security testing must follow actual contracts, not only visible UI. For each row record tested routes, viewport/locale/state, screenshot paths, interaction outcome, known limitations and reviewer.
