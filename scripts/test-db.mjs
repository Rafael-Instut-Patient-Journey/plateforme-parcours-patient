// npm run test:db
//
// Crée une base jetable à partir des fichiers SQL du dépôt (comme au premier
// lancement de l'application), puis vérifie, EN TANT QUE chaque utilisateur,
// que la base accorde et refuse ce qu'elle doit. Rien n'est simulé : chaque
// requête passe par le rôle authenticated et les politiques RLS.

import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { openLocalDb, DEMO_ACCOUNTS } from "../src/lib/server/local-db.mjs"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "engagement-test-"))

const [CLAIRE, COORD, PRAT, ACCUEIL, ADMIN] = DEMO_ACCOUNTS.map((a) => a.id)
const P = (n) => `30000000-0000-0000-0000-00000000000${n}`

let passed = 0
let failed = 0
function check(label, ok, detail = "") {
  if (ok) {
    passed++
    console.log(`  ok    ${label}`)
  } else {
    failed++
    console.log(`  ÉCHEC ${label}${detail ? ` — ${detail}` : ""}`)
  }
}

const db = await openLocalDb({ dataDir, root, log: (m) => console.log(m) })

async function as(uid, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify({ sub: uid, role: "authenticated" }),
    ])
    await tx.exec("set local role authenticated")
    return (await tx.query(sql, params)).rows
  })
}
async function anon(sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role anon")
    return (await tx.query(sql, params)).rows
  })
}
async function fails(fn) {
  try {
    await fn()
    return null
  } catch (error) {
    return error.message
  }
}

console.log("\nTypes renvoyés par la base")
{
  const [row] = (await db.query("select now() as tz, now()::timestamp as ts, current_date as d")).rows
  check(
    "dates et horodatages renvoyés en texte ISO (le code compare et trie des chaînes)",
    typeof row.tz === "string" && typeof row.ts === "string" && typeof row.d === "string" && !Number.isNaN(Date.parse(row.tz)),
    `${typeof row.tz} / ${typeof row.ts} / ${typeof row.d} : ${String(row.tz)}`,
  )
}

console.log("\nCloisonnement des données")
const own = await as(CLAIRE, "select distinct patient_id from engagement.responses")
check("la patiente ne voit que ses propres réponses", own.length === 1 && own[0].patient_id === P(1))
const coordSees = await as(COORD, "select count(distinct patient_id)::int as n from engagement.responses")
check("la coordinatrice voit les réponses de son équipe (8 patients)", coordSees[0].n === 8, `vu ${coordSees[0].n}`)
const pratClaire = await as(PRAT, "select count(*)::int as n from engagement.responses where patient_id = $1", [P(1)])
check("la praticienne hors équipe ne voit rien de Claire", pratClaire[0].n === 0)
const adminRows = await as(ADMIN, "select count(*)::int as n from engagement.responses")
check("l'administrateur ne lit aucune réponse ligne à ligne", adminRows[0].n === 0)
const accueilScores = await as(ACCUEIL, "select count(*)::int as n from engagement.response_scores")
check("l'accueil ne lit aucun score", accueilScores[0].n === 0)
const anonFaq = await anon("select count(*)::int as n from engagement.faq_entries")
check("la FAQ publiée est lisible sans compte", anonFaq[0].n >= 6)
check(
  "un visiteur sans compte ne lit pas les réponses",
  (await fails(() => anon("select count(*) from engagement.responses"))) !== null,
)

console.log("\nFiche patient et accès refusé enregistré")
const denied = await as(PRAT, "select engagement.patient_overview($1) as o", [P(1)])
check("fiche de Claire refusée à la praticienne", denied[0].o.allowed === false)
const logged = await db.query(
  "select count(*)::int as n from engagement.audit_log where action = 'access_denied' and actor_id = $1",
  [PRAT],
)
check("le refus est inscrit au journal", logged.rows[0].n === 1)
const coordView = await as(COORD, "select engagement.patient_overview($1) as o", [P(3)])
check("la coordinatrice ouvre la fiche de Camille avec ses scores", coordView[0].o.access === "clinical" && coordView[0].o.series.length > 0)
const accueilView = await as(ACCUEIL, "select engagement.patient_overview($1) as o", [P(3)])
check("l'accueil ouvre la fiche sans scores ni alertes", accueilView[0].o.access === "admin_ops" && accueilView[0].o.series === null && accueilView[0].o.alerts === null)

console.log("\nScores et alertes")
const k10 = coordView[0].o.series.filter((s) => s.scale === "K10").map((s) => s.value)
check("K10 de Camille calculé en somme (10 à 50)", k10.length === 2 && k10.every((v) => v >= 10 && v <= 50), JSON.stringify(k10))
const alerts = coordView[0].o.alerts
check("alertes levées pour Camille (moral émotionnel + K10)", alerts.some((a) => a.scale === "K10" && a.kind === "above") && alerts.some((a) => a.scale === "EF"), JSON.stringify(alerts.map((a) => [a.scale, a.kind])))
const sat = await as(COORD, "select engagement.patient_overview($1) as o", [P(4)])
const satScore = sat[0].o.series.find((s) => s.scale === "SAT")
check("satisfaction 5/5 donne un score haut (correction du sens)", satScore && satScore.value >= 75, String(satScore?.value))

console.log("\nEnvoi d'un questionnaire")
const [k10Assignment] = await as(
  CLAIRE,
  `select a.id, a.questionnaire_id from engagement.assignments a
   join engagement.questionnaires q on q.id = a.questionnaire_id
   where q.code = 'k10' and a.status = 'pending'`,
)
const questions = await as(CLAIRE, "select id from engagement.questions where questionnaire_id = $1 order by position", [k10Assignment.questionnaire_id])
const bad = questions.map((q) => ({ question_id: q.id, value_int: 9 }))
check(
  "une valeur hors échelle est refusée",
  (await fails(() => as(CLAIRE, "select engagement.submit_questionnaire($1, $2::jsonb)", [k10Assignment.id, JSON.stringify(bad)])))?.includes("hors de l'échelle"),
)
const partial = questions.slice(0, 5).map((q) => ({ question_id: q.id, value_int: 2 }))
check(
  "un questionnaire incomplet est refusé",
  (await fails(() => as(CLAIRE, "select engagement.submit_questionnaire($1, $2::jsonb)", [k10Assignment.id, JSON.stringify(partial)])))?.includes("manque"),
)
check(
  "un patient ne peut plus clore lui-même un envoi",
  (await as(CLAIRE, "update engagement.assignments set status = 'completed' where id = $1 returning id", [k10Assignment.id])).length === 0,
)
const good = questions.map((q) => ({ question_id: q.id, value_int: 2 }))
const sent = await as(CLAIRE, "select engagement.submit_questionnaire($1, $2::jsonb) as id", [k10Assignment.id, JSON.stringify(good)])
check("un questionnaire complet est enregistré", typeof sent[0].id === "string")
const score = await as(CLAIRE, "select rs.value from engagement.response_scores rs where rs.response_id = $1", [sent[0].id])
check("score K10 = 20 pour dix réponses « rarement »", score[0]?.value === 20, String(score[0]?.value))
check(
  "un second envoi du même questionnaire est refusé",
  (await fails(() => as(CLAIRE, "select engagement.submit_questionnaire($1, $2::jsonb)", [k10Assignment.id, JSON.stringify(good)])))?.includes("déjà"),
)

console.log("\nCharte")
const [charter] = await as(CLAIRE, "select id from engagement.charter_versions where published_at is not null limit 1")
await as(CLAIRE, "select engagement.sign_charter($1, true, false, true)", [charter.id])
const signed = await as(COORD, "select shared.has_signed_charter($1) as s", [P(1)])
check("charte signée en ligne, visible de l'équipe", signed[0].s === true)
const consents = await as(CLAIRE, "select consent_type, granted, method from engagement.consents where patient_id = $1 order by consent_type", [P(1)])
check("trois consentements séparés, avec la méthode", consents.length === 3 && consents.every((c) => c.method === "online"))
await as(ACCUEIL, "select engagement.record_charter_on_site($1, $2, true, true, true)", [P(8), charter.id])
const thomas = await db.query("select count(*)::int as n from engagement.consents where patient_id = $1 and method = 'on_site'", [P(8)])
check("l'accueil enregistre une charte signée sur place", thomas.rows[0].n === 3)

console.log("\nPerdus de vue")
const calls = await as(COORD, "select * from engagement.call_list()")
const paul = calls.find((c) => c.patient_id === P(6))
const nadia = calls.find((c) => c.patient_id === P(5))
check("Paul est à rappeler en priorité 1 (absences + délai)", paul?.status === "to_call" && paul.priority === 1, JSON.stringify(paul))
check("Nadia est à rappeler en priorité 2 (2 absences)", nadia?.status === "to_call" && nadia.priority === 2 && nadia.missed_count === 2)
check("Paul passe avant Nadia dans la liste", calls.indexOf(paul) < calls.indexOf(nadia))
const elise = calls.find((c) => c.patient_id === P(7))
check("Élise (hospitalisée) est en pause, pas à rappeler", elise?.status === "paused")
check(
  "les patients anonymes de la recherche n'apparaissent pas",
  calls.every((c) => !String(c.last_name).startsWith("Démo")),
)
check(
  "la praticienne ne peut pas déclarer un patient perdu de vue",
  (await fails(() => as(PRAT, "select engagement.resolve_followup($1, 'lost')", [P(5)]))) !== null,
)
await as(PRAT, "select engagement.resolve_followup($1, 'still_active', 'Vue en séance')", [P(5)])
const nadiaAfter = await as(COORD, "select status from engagement.followup_states where patient_id = $1", [P(5)])
check("en un clic, Nadia est confirmée dans le parcours", nadiaAfter[0].status === "confirmed_active")
check(
  "une pause demande une date de reprise future",
  (await fails(() => as(COORD, "select engagement.resolve_followup($1, 'holiday', null, current_date)", [P(6)])))?.includes("date"),
)
const redetect = await as(ACCUEIL, "select engagement.detect_lost_to_followup() as n")
check("relancer la détection ne remet pas Nadia à rappeler", redetect[0].n === 0, String(redetect[0].n))
check(
  "un patient ne peut pas lancer la détection",
  (await fails(() => as(CLAIRE, "select engagement.detect_lost_to_followup()"))) !== null,
)

console.log("\nQuestionnaires : planification et rappels")
check(
  "le bilan initial ne peut pas être renvoyé",
  (await fails(() => as(COORD, "select engagement.assign_stage($1, 'initial')", [P(2)])))?.includes("déjà"),
)
const created = await as(COORD, "select engagement.assign_stage($1, 'final', current_date + 10) as n", [P(2)])
check("le lot final crée QLQ-C30 + K10 + satisfaction", created[0].n === 3, String(created[0].n))
const notif = await db.query("select count(*)::int as n from demo_shared.notifications where kind = 'questionnaires_to_fill'")
check("le patient sans compte ne reçoit rien ; la fonction ne plante pas", notif.rows[0].n === 0)
const [pending] = await as(COORD, "select id from engagement.assignments where patient_id = $1 and status = 'pending' limit 1", [P(1)])
await as(COORD, "select engagement.send_questionnaire_reminder($1)", [pending.id])
const reminders = await db.query("select count(*)::int as n from demo_shared.notifications where kind = 'questionnaire_reminder'")
check("rappel envoyé par la fonction partagée send_notification", reminders.rows[0].n === 1)
check(
  "un second rappel le même jour est refusé",
  (await fails(() => as(COORD, "select engagement.send_questionnaire_reminder($1)", [pending.id])))?.includes("24"),
)

console.log("\nIndicateurs anonymisés et export")
const dash = await as(ADMIN, "select engagement.dashboard_summary(12) as d")
const d = dash[0].d
check("indicateurs calculés sur la cohorte consentante", d.cohort >= 40, String(d.cohort))
check("aucun chiffre sous 5 réponses", [...d.qol, ...d.change, ...d.trend].every((x) => (x.suppressed ? x.avg == null && x.first_avg == null : x.n >= 5)))
check("évolution début → fin disponible", d.change.some((c) => !c.suppressed))
{
  const all = [...d.qol, ...d.change, ...d.trend, ...d.followup, ...d.k10.bands, ...d.satisfaction.items]
  check("aucun effectif sous 5 n'est renvoyé, même masqué", all.every((x) => x.n == null || x.n >= 5))
  const hidden = d.followup.filter((x) => x.suppressed).length
  check("un statut masqué seul ne se déduit pas du total (masquage secondaire)", hidden !== 1, String(hidden))
  const visibleK10 = d.k10.bands.reduce((acc, b) => acc + (b.n ?? 0), 0)
  check("le total K10 ne compte que les niveaux affichés", d.k10.n === visibleK10, `${d.k10.n} / ${visibleK10}`)
}
check(
  "un patient ne voit pas les indicateurs",
  (await fails(() => as(CLAIRE, "select engagement.dashboard_summary(12)"))) !== null,
)
const exp = await as(ADMIN, "select engagement.research_export('responses', 12) as x")
const rows = exp[0].x
const keys = new Set(rows.flatMap((r) => Object.keys(r)))
check("export de recherche pseudonymisé : ni nom, ni date exacte, ni commentaire", !keys.has("patient_id") && !keys.has("comment") && !keys.has("submitted_at") && rows.every((r) => /^P-[0-9A-F]{8}$/.test(r.participant)))
const exp2 = await as(ADMIN, "select engagement.research_export('responses', 12) as x")
check("deux exports ne se recoupent pas (identifiants retirés au hasard)", exp2[0].x[0].participant !== rows[0].participant || exp2[0].x.length === 0)
check(
  "la coordinatrice ne peut pas exporter",
  (await fails(() => as(COORD, "select engagement.research_export('responses', 12)"))) !== null,
)

console.log("\nGestion de la FAQ")
{
  const ajout = "insert into engagement.faq_entries (question, answer, position) values ('Q test', 'R test', 99) returning id"
  for (const [qui, uid] of [["un patient", CLAIRE], ["la coordinatrice", COORD]])
    check(`${qui} ne peut pas ajouter de question`, (await fails(() => as(uid, ajout))) !== null)
  const [q] = await as(ADMIN, ajout)
  check("la coordinatrice ne peut pas modifier une question", (await as(COORD, "update engagement.faq_entries set answer = 'x' where id = $1 returning id", [q.id])).length === 0)
  await as(ADMIN, "update engagement.faq_entries set is_published = false where id = $1", [q.id])
  check("une question retirée n'est plus lisible sans compte", (await anon("select id from engagement.faq_entries where id = $1", [q.id])).length === 0)
  await as(ADMIN, "delete from engagement.faq_entries where id = $1", [q.id])
  const journal = (await db.query("select action from engagement.audit_log where entity_id = $1", [q.id])).rows.map((r) => r.action)
  check("ajout, retrait et suppression sont inscrits au journal", journal.length === 3 && journal.includes("faq_delete"), journal.join(", "))
}

console.log("\nScores du QLQ-C30")
{
  // Valeurs attendues calculées à la main avec les formules du manuel EORTC :
  // fonctionnement (1 - (m - 1) / 3) x 100, symptôme (m - 1) / 3 x 100,
  // état global (m - 1) / 6 x 100, où m est la moyenne des items de l'échelle.
  const attendu = {
    QL2: 75, PF2: 53.3, RF2: 16.7, EF: 50, CF: 83.3, SF: 16.7, FA: 44.4, NV: 83.3,
    PA: 66.7, DY: 0, SL: 100, AP: 33.3, CO: 0, DI: 33.3, FI: 0,
  }
  const [c30] = await as(
    CLAIRE,
    `select a.id, a.questionnaire_id from engagement.assignments a
     join engagement.questionnaires q on q.id = a.questionnaire_id
     where q.code like 'qlq_c30%' and a.status = 'pending'`,
  )
  const items = await as(CLAIRE, "select id, code from engagement.questions where questionnaire_id = $1 order by position", [c30.questionnaire_id])
  const reponses = items.map((q) => {
    const i = Number(q.code.slice(1))
    return { question_id: q.id, value_int: i === 29 ? 5 : i === 30 ? 6 : 1 + (i % 4) }
  })
  const [envoi] = await as(CLAIRE, "select engagement.submit_questionnaire($1, $2::jsonb) as id", [c30.id, JSON.stringify(reponses)])
  const lus = await as(
    COORD,
    `select s.code, rs.value from engagement.response_scores rs
     join engagement.scales s on s.id = rs.scale_id where rs.response_id = $1`,
    [envoi.id],
  )
  const ecarts = Object.entries(attendu).filter(([code, v]) => !(Math.abs(Number(lus.find((x) => x.code === code)?.value ?? NaN) - v) <= 0.1))
  check(
    "les 15 échelles suivent les formules du manuel EORTC",
    items.length === 30 && lus.length === 15 && ecarts.length === 0,
    `${items.length} items, ${lus.length} scores, écarts : ${JSON.stringify(ecarts)} / ${JSON.stringify(lus)}`,
  )
}

console.log("\nRendez-vous modifiés par le patient")
{
  const rdv = async (kind, delai, practitioner = "Soignant Test") =>
    (
      await db.query(
        `insert into demo_shared.appointments (patient_id, starts_at, kind, practitioner)
         values ($1, now() + $2::interval, $3, $4) returning id`,
        [P(1), delai, kind, practitioner],
      )
    ).rows[0].id
  const etat = async (id) => (await as(CLAIRE, "select engagement.my_appointments() as a"))[0].a.find((a) => a.id === id)
  const proche = await rdv("Séance proche", "23 hours 59 minutes")
  const loin = await rdv("Séance lointaine", "24 hours 5 minutes")

  check("à moins de 24 h, le rendez-vous est verrouillé", (await etat(proche)).change === "too_late")
  check("à plus de 24 h, il est modifiable", (await etat(loin)).change === "ok")
  check(
    "annuler à moins de 24 h est refusé par la base",
    (await fails(() => as(CLAIRE, "select engagement.cancel_my_appointment($1)", [proche])))?.includes("moins de 24 heures"),
  )
  check(
    "déplacer à moins de 24 h est refusé aussi",
    (await fails(() => as(CLAIRE, "select engagement.move_my_appointment($1, now() + interval '3 days')", [proche])))?.includes("moins de 24 heures"),
  )
  check("le rendez-vous refusé n'a pas bougé", (await etat(proche)).status === "booked" && (await etat(proche)).moved_from === null)

  const slots = (await as(CLAIRE, "select s from engagement.my_appointment_slots($1) s", [loin])).map((r) => r.s)
  const heure = (iso) => Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Paris" }).format(new Date(iso)).replace(/\D/g, ""))
  const jour = (iso) => new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "Europe/Paris" }).format(new Date(iso))
  check(
    "créneaux proposés : jours ouvrés, 9 h à 18 h, à plus de 24 h",
    slots.length > 20 && slots.every((s) => heure(s) >= 9 && heure(s) <= 17 && !["Sat", "Sun"].includes(jour(s)) && Date.parse(s) > Date.now() + 23.9 * 3600e3),
    `${slots.length} créneaux`,
  )
  const pris = slots[4]
  await db.query(`insert into demo_shared.appointments (patient_id, starts_at, kind, practitioner) values ($1, $2, 'Autre patient', 'Soignant Test')`, [P(2), pris])
  check("un créneau pris par un autre patient n'est plus proposé", !(await as(CLAIRE, "select s from engagement.my_appointment_slots($1) s", [loin])).some((r) => r.s === pris))
  check(
    "et il est refusé si l'écran était resté ouvert",
    (await fails(() => as(CLAIRE, "select engagement.move_my_appointment($1, $2)", [loin, pris])))?.includes("plus libre"),
  )
  check(
    "un horaire hors des créneaux (nuit, week-end) est refusé",
    (await fails(() => as(CLAIRE, "select engagement.move_my_appointment($1, (current_date + 7) + time '02:13')", [loin])))?.includes("plus libre"),
  )

  await as(CLAIRE, "select engagement.move_my_appointment($1, $2)", [loin, slots[6]])
  const deplace = await etat(loin)
  check("le rendez-vous est déplacé, l'ancien horaire reste visible", deplace.starts_at && Date.parse(deplace.starts_at) === Date.parse(slots[6]) && deplace.moved_from !== null && deplace.changed_by === "patient")
  const prevenue = async (kind) => (await db.query("select count(*)::int as n from demo_shared.notifications where kind = $1 and recipient_id = $2", [kind, COORD])).rows[0].n
  check("la coordinatrice est prévenue du déplacement", (await prevenue("appointment_moved")) === 1)
  await as(CLAIRE, "select engagement.cancel_my_appointment($1)", [loin])
  check("annulé, jamais supprimé, avec le motif", (await db.query("select status, cancel_reason from demo_shared.appointments where id = $1", [loin])).rows[0].cancel_reason === "demande du patient" && (await etat(loin)).status === "cancelled")
  check("la coordinatrice est prévenue de l'annulation", (await prevenue("appointment_cancelled")) === 1)
  check("une seconde annulation est refusée", (await fails(() => as(CLAIRE, "select engagement.cancel_my_appointment($1)", [loin]))) !== null)

  const hdj = await rdv("Journée HDJ", "10 days", "Équipe HDJ")
  check("l'HDJ ne se modifie qu'avec l'accueil", (await etat(hdj)).change === "contact" && (await fails(() => as(CLAIRE, "select engagement.cancel_my_appointment($1)", [hdj])))?.includes("accueil"))
  const [autre] = (await db.query("select id from demo_shared.appointments where patient_id = $1 and status = 'booked' and kind = 'Consultation de suivi'", [P(2)])).rows
  check("un patient ne touche pas au rendez-vous d'un autre", (await fails(() => as(CLAIRE, "select engagement.cancel_my_appointment($1)", [autre.id]))) === "Accès refusé.")
  check("un compte sans fiche patient non plus", (await fails(() => as(COORD, "select engagement.cancel_my_appointment($1)", [autre.id]))) !== null)
  check("les fonctions d'Agenda ne sont pas appelables directement", (await fails(() => as(CLAIRE, "select shared.cancel_appointment($1, 'x', 'x')", [proche]))) !== null)
}

console.log("\nMessagerie patient / soignant")
{
  const fils = await as(CLAIRE, "select * from engagement.message_threads()")
  check("Claire ne peut écrire qu'à son équipe de soins", fils.length === 1 && fils[0].contact_id === COORD && fils[0].can_write)
  check("un message non lu l'attend", fils[0].unread === 1 && (await as(CLAIRE, "select engagement.unread_messages() as n"))[0].n === 1)
  const ouvert = (await as(CLAIRE, "select engagement.open_thread($1) as o", [COORD]))[0].o
  check("ouvrir la conversation la marque comme lue", ouvert.messages.length === 3 && (await as(CLAIRE, "select engagement.unread_messages() as n"))[0].n === 0)

  await as(CLAIRE, "select engagement.send_message($1, $2)", [COORD, "  Première ligne\nDeuxième ligne  "])
  await as(CLAIRE, "select engagement.send_message($1, 'Suite')", [COORD])
  const recu = (await as(COORD, "select engagement.open_thread($1) as o", [P(1)]))[0].o.messages
  check("la coordinatrice reçoit le message, retours à la ligne gardés", recu.at(-2).body === "Première ligne\nDeuxième ligne" && recu.at(-2).mine === false)
  const alertes = (await db.query("select payload from demo_shared.notifications where kind = 'new_message' and recipient_id = $1", [COORD])).rows
  check("une seule notification pour deux messages, sans leur contenu", alertes.length === 1 && JSON.stringify(alertes[0].payload) === "{}")

  check("Claire n'écrit pas à une soignante hors de son équipe", (await fails(() => as(CLAIRE, "select engagement.send_message($1, 'x')", [PRAT]))) === "Accès refusé.")
  check("cette soignante n'écrit pas à Claire", (await fails(() => as(PRAT, "select engagement.send_message($1, 'x')", [P(1)]))) === "Accès refusé.")
  check("deux soignants ne peuvent pas s'écrire", (await fails(() => as(COORD, "select engagement.send_message($1, 'x')", [PRAT]))) === "Accès refusé.")
  check("deux comptes sans lien de soin non plus (administration)", (await fails(() => as(ADMIN, "select engagement.send_message($1, 'x')", [P(1)]))) !== null)
  for (const [qui, uid] of [["l'accueil", ACCUEIL], ["l'administration", ADMIN], ["une soignante hors équipe", PRAT]])
    check(`${qui} ne lit aucun message`, (await as(uid, "select count(*)::int as n from engagement.messages"))[0].n === 0)
  check("un message ne s'écrit pas directement dans la table", (await fails(() => as(CLAIRE, "insert into engagement.messages (patient_id, professional_id, from_patient, body) values ($1, $2, false, 'faux')", [P(1), COORD]))) !== null)
  check("un message vide est refusé", (await fails(() => as(CLAIRE, "select engagement.send_message($1, E' \\n ')", [COORD])))?.includes("Écrivez"))

  // Un membre de la même équipe ne lit pas la conversation d'un autre.
  await db.query("insert into demo_shared.care_team values ($1, $2, 'sophrologue')", [P(1), PRAT])
  check("dans l'équipe, Sophie ne lit pas les échanges avec la coordinatrice", (await as(PRAT, "select count(*)::int as n from engagement.messages"))[0].n === 0)
  await as(CLAIRE, "select engagement.send_message($1, 'Bonjour Sophie')", [PRAT])
  check("elle lit les siens", (await as(PRAT, "select engagement.unread_messages() as n"))[0].n === 1)
  await db.query("delete from demo_shared.care_team where patient_id = $1 and professional_id = $2", [P(1), PRAT])
  check("elle perd l'accès en quittant l'équipe", (await as(PRAT, "select count(*)::int as n from engagement.messages"))[0].n === 0 && (await as(PRAT, "select engagement.unread_messages() as n"))[0].n === 0)
  const ancien = (await as(CLAIRE, "select * from engagement.message_threads()")).find((f) => f.contact_id === PRAT)
  check("Claire relit l'échange mais ne peut plus écrire", ancien?.can_write === false && (await fails(() => as(CLAIRE, "select engagement.send_message($1, 'x')", [PRAT])))?.includes("ne fait plus partie"))
}

console.log("\nCréation du compte par le patient")
{
  const service = async (sql, params) => (await db.query(sql, params)).rows[0].r
  const active = (token, date, email, mdp = "un mot de passe long") =>
    service("select engagement.activate_account($1, $2::date, $3, $4) as r", [token, date, email, mdp])
  const etat = (token) => service("select engagement.check_invitation($1) as r", [token])
  const dernierLien = (patient) =>
    service("select payload as r from demo_shared.notifications where kind = 'account_invitation' and recipient_id = $1 order by created_at desc limit 1", [patient])

  const auto = await dernierLien(P(8))
  check("bloquer l'HDJ de Thomas a fait partir un lien", auto?.token?.length === 64 && auto.email === "t.girard@exemple.test")
  check("la base ne garde que l'empreinte du lien", (await db.query("select count(*)::int as n from engagement.account_invitations where token_hash = $1", [auto.token])).rows[0].n === 0)
  const avant = (await db.query("select count(*)::int as n from demo_shared.notifications where kind = 'account_invitation'")).rows[0].n
  await db.query("insert into demo_shared.appointments (patient_id, starts_at, kind) values ($1, now() + interval '9 days', 'Nutrition'), ($2, now() + interval '9 days', 'Journée HDJ')", [P(2), P(1)])
  check("pas de lien pour un autre soin, ni pour un patient qui a déjà un compte", (await db.query("select count(*)::int as n from demo_shared.notifications where kind = 'account_invitation'")).rows[0].n === avant)

  const comptes = await as(ADMIN, "select * from engagement.patient_accounts()")
  const statut = (id) => comptes.find((c) => c.patient_id === id)?.status
  check("l'administration voit l'état des comptes", statut(P(1)) === "active" && statut(P(8)) === "sent" && statut(P(2)) === "none", JSON.stringify(comptes.map((c) => [c.first_name, c.status])))
  check("les soignants et les patients n'y ont pas accès", (await fails(() => as(COORD, "select * from engagement.patient_accounts()"))) !== null && (await fails(() => as(CLAIRE, "select * from engagement.patient_accounts()"))) !== null)

  const [{ t: nouveau }] = await as(ACCUEIL, "select engagement.send_invitation($1) as t", [P(8)])
  check("renvoyer un lien annule le précédent", (await etat(auto.token)).status === "revoked" && (await etat(nouveau)).status === "valid")
  check("un lien inventé ne donne rien", (await etat("0".repeat(64))).status === "unknown")
  check("mot de passe trop court refusé", (await active(nouveau, "1977-04-04", "thomas@exemple.test", "court")).status === "bad_password")
  check("adresse déjà utilisée refusée", (await active(nouveau, "1977-04-04", "Claire.Fontaine@exemple.test")).status === "email_taken")
  check("mauvaise date de naissance refusée", (await active(nouveau, "1977-04-05", "thomas@exemple.test")).status === "bad_birth_date")
  const cree = await active(nouveau, "1977-04-04", " Thomas@Exemple.test ")
  const [profil] = await as(cree.user_id, "select role, full_name, patient_id from engagement.profiles where id = $1", [cree.user_id])
  check("compte créé, rôle patient, rattaché à sa fiche", cree.status === "created" && profil.role === "patient" && profil.patient_id === P(8) && profil.full_name === "Thomas Girard")
  check("le mot de passe choisi ouvre le compte", (await db.query("select encrypted_password = crypt('un mot de passe long', encrypted_password) as ok from auth.users where email = 'thomas@exemple.test'")).rows[0].ok)
  check("le lien ne sert qu'une fois", (await active(nouveau, "1977-04-04", "autre@exemple.test")).status === "used")
  check("plus de lien pour un patient qui a un compte", (await fails(() => as(ADMIN, "select engagement.send_invitation($1)", [P(8)])))?.includes("déjà un compte"))
  check("Thomas voit son HDJ et sa coordinatrice", (await as(cree.user_id, "select engagement.my_appointments() as a"))[0].a.length === 1 && (await as(cree.user_id, "select * from engagement.message_threads()"))[0].contact_id === COORD)

  const [{ t: essais }] = await as(ADMIN, "select engagement.send_invitation($1) as t", [P(2)])
  const suites = []
  for (let i = 0; i < 5; i++) suites.push((await active(essais, "2000-01-01", "mh@exemple.test")).status)
  check("cinq dates fausses bloquent le lien, même avec la bonne ensuite", suites.at(-1) === "revoked" && (await active(essais, "1963-05-02", "mh@exemple.test")).status === "revoked", suites.join(", "))
  const [{ t: vieux }] = await as(ADMIN, "select engagement.send_invitation($1) as t", [P(3)])
  await db.query("update engagement.account_invitations set expires_at = now() - interval '1 minute' where patient_id = $1", [P(3)])
  check("un lien expiré est refusé", (await active(vieux, "1988-09-17", "camille@exemple.test")).status === "expired")
  for (const [qui, appel] of [["sans compte", anon], ["connecté", (q) => as(CLAIRE, q)]])
    check(`un visiteur ${qui} n'appelle pas ces fonctions directement`, (await fails(() => appel("select engagement.activate_account('x', current_date, 'x', 'x')"))) !== null && (await fails(() => appel("select * from engagement.account_invitations"))) !== null)
}

console.log("\nMasculin par défaut")
{
  // « absent·e », « senti(e) », « nerveux(se) », « bon(ne) »…
  const inclusif = /\p{L}·(e|es|ne|rice|se)(?!\p{L})|\p{L}\((e|es|ne|se|rice|trice)\)/u
  const lignes = fs.readFileSync(path.join(root, "src/lib/i18n/fr.ts"), "utf8").split("\n").filter((l) => inclusif.test(l))
  const textes = (
    await db.query(`
      select label as t from engagement.questions union all select context from engagement.questions
      union all select title from engagement.questionnaires union all select description from engagement.questionnaires
      union all select question from engagement.faq_entries union all select answer from engagement.faq_entries
      union all select summary from engagement.care_catalogue union all select body from engagement.charter_versions`)
  ).rows.filter((r) => inclusif.test(r.t ?? ""))
  check("aucune écriture inclusive dans l'interface ni dans les contenus", !lignes.length && !textes.length, JSON.stringify([...lignes, ...textes.map((r) => r.t)]).slice(0, 300))
}

await db.close()
fs.rmSync(dataDir, { recursive: true, force: true })
console.log(`\n${passed} vérifications réussies, ${failed} en échec.`)
process.exit(failed ? 1 : 0)
