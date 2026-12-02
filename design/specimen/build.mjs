// Harvest every distinct UI element from the running app (real DOM, real CSS) into one specimen page.
// How to run it: design/specimen/README.md.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const REPO = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");
const require = createRequire(`${REPO}/frontend/package.json`);
const { chromium } = require("@playwright/test");
const OUT = process.argv[2] ?? `${REPO}/design/specimen/ui-elements.html`;
const BASE = process.env.SPECIMEN_WEB ?? "http://localhost:5190";

const ROLES = {
  public: { token: null, routes: ["/connexion", "/faq", "/page-inexistante"] },
  patient: { token: "preview-patient", routes: ["/patient", "/patient/rendez-vous", "/patient/parcours", "/patient/questionnaires", "/patient/messages"] },
  professional: { token: "preview-practitioner", routes: ["/pro/accueil", "/pro", "/pro/patients", "@first:/pro/patients/", "@report", "/pro/seances-collectives", "/pro/tableau-de-bord", "/taches"] },
  coordinator: { token: "preview-coordinator", routes: ["/pro/accueil", "/pro", "/pro/patients", "@first:/pro/patients/", "/pro/parcours", "/pro/besoins", "/pro/planning-partage", "/taches"] },
  secretary: { token: "e2e-secretary", routes: ["/accueil", "/accueil/planning", "/accueil/seances-collectives", "/accueil/patients", "@first:/accueil/patients/", "/accueil/a-rappeler", "/taches"] },
  admin: { token: "preview-admin", routes: ["/admin", "/admin/faq", "/admin/journal", "/admin/tableau-de-bord"] },
};

// [family id, title, selector, style keys used to tell variants apart]
const FAMILIES = [
  ["nav", "Navigation (desktop)", ".rf-shell > nav.rf-nav, .rf-shell__bar nav, .rf-shell > .rf-nav", ["backgroundColor"]],
  ["mnav", "Navigation (phone tab bar)", ".rf-mobile-nav", ["backgroundColor"]],
  ["header", "Page headers", ".rf-page-header", ["marginBottom"]],
  ["h", "Headings", "main h1, main h2, main h3, main h4", ["fontSize", "fontWeight", "letterSpacing"]],
  ["btn", "Buttons", "main .rf-btn, main .rf-icon-btn, main .rf-text-btn, .rf-login .rf-btn", ["backgroundColor", "color", "borderRadius", "height", "fontSize", "fontWeight", "borderTopColor", "paddingLeft"]],
  ["sel", "Selection controls", "main .rf-segmented, main .rf-choices, main .rf-picker__row, main .rf-pagination, main .rf-chips", ["backgroundColor"]],
  ["check", "Checkboxes and radios", "main input[type=checkbox], main input[type=radio]:not(.rf-choice input)", ["accentColor", "width"]],
  ["input", "Inputs and fields", "main .rf-field, main .rf-search-field, main .rf-reception-search, main .rf-directory-search, .rf-login .rf-field", ["borderRadius", "height", "fontSize"]],
  ["chip", "Chips, badges, tags, counts", "main .rf-badge, main .rf-tag, main .rf-chip, main .rf-meta-chip, main .rf-count, main .rf-flag, main .rf-picker__count, main .rf-closed__count, main .rf-appointment-status", ["backgroundColor", "color", "borderRadius", "height", "fontSize", "fontWeight", "borderTopWidth"]],
  ["avatar", "Avatars", "main .rf-avatar", ["width", "backgroundColor", "fontSize"]],
  ["card", "Cards (single items)", "main .rf-card, main .rf-closed-card, main .rf-person-card, main .rf-slot, main .rf-row-link, main .rf-overview-item, main .rf-admin-resource, main .rf-hero, main .rf-analytics-stat, main .rf-stat", ["backgroundColor", "borderRadius", "borderTopWidth", "borderTopColor", "boxShadow", "paddingTop", "paddingLeft"]],
  ["panel", "Panels, lanes and containers", "main .rf-panel, main .rf-lane, main .rf-board, main .rf-picker, main .rf-week, main .rf-summary, main .rf-toolbar, main .rf-disclosure, main details.rf-closed, main .rf-rows, main .rf-directory, main .rf-appointment-list, main .rf-agenda, main .rf-contact-panel, main .rf-activity-panel", ["backgroundColor", "borderRadius", "borderTopWidth", "borderTopStyle", "boxShadow", "paddingTop"]],
  ["list", "Lists, tables, timelines, threads", "main .rf-table-wrap, main table:not(.rf-table-wrap table):not(.rf-week__grid), main .rf-timeline, main .rf-thread, main .rf-care-steps, main .rf-dl", ["fontSize"]],
  ["data", "Data display (bars, trends, scores)", "main .rf-bar, main .rf-trend, main .rf-score, main .rf-analytics__chart, main progress, main .rf-wellbeing", ["height"]],
  ["state", "Empty, loading and error states", "main .rf-state, main .rf-skeleton, main .rf-week__empty, main .rf-banner, main .rf-picker__empty, main .rf-field__error", ["borderTopStyle", "backgroundColor"]],
  ["login", "Sign-in", ".rf-login", ["backgroundColor"]],
];

function harvest({ FAMILIES, ctx }) {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
  const cls = (e) => (typeof e.className === "string" ? e.className.trim() : "");
  // Keep big containers readable: at most 3 items per list, 4 rows per table, and a size cap.
  function prune(node) {
    node.querySelectorAll("ul, ol, tbody").forEach((l) => { [...l.children].slice(l.tagName === "TBODY" ? 4 : 3).forEach((c) => c.remove()); });
    node.querySelectorAll("a[href]").forEach((a) => a.setAttribute("href", "#"));
    node.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
    node.querySelectorAll("svg").forEach((s) => { if (s.outerHTML.length > 6000) s.remove(); });
  }
  // The ancestors' tags, classes and data attributes, so contextual CSS still applies.
  function chain(e) {
    const out = []; let p = e.parentElement;
    while (p && p !== document.documentElement) {
      const attrs = {}; for (const a of p.attributes) if (a.name === "class" || a.name.startsWith("data-") || a.name === "role" && p.tagName !== "BODY") attrs[a.name] = a.value;
      out.unshift({ tag: p.tagName.toLowerCase() === "body" ? "div" : p.tagName.toLowerCase(), attrs }); p = p.parentElement;
    }
    return out;
  }
  const found = [];
  for (const [id, , selector, keys] of FAMILIES) {
    const seen = new Set();
    document.querySelectorAll(selector).forEach((e) => {
      if (!vis(e)) return;
      if (id === "panel" && e.parentElement.closest(".rf-panel, .rf-board, .rf-lane, .rf-picker, .rf-week, .rf-directory, .rf-rows")) return;
      if (id === "card" && e.closest(".rf-closed-card") && !e.matches(".rf-closed-card")) return;
      const s = getComputedStyle(e); const r = e.getBoundingClientRect();
      const sig = (["h", "input", "check", "avatar"].includes(id) ? e.tagName : cls(e)) + "|" + keys.map((k) => (k === "height" ? Math.round(r.height) : s[k])).join("|");
      if (seen.has(sig)) return; seen.add(sig);
      const clone = e.cloneNode(true); prune(clone);
      let html = clone.outerHTML;
      if (html.length > 30000) return;
      found.push({ family: id, sig, cls: cls(e) || e.tagName.toLowerCase(), html, chain: chain(e), width: Math.round(r.width), height: Math.round(r.height), ...ctx,
        role: document.querySelector(".rf-shell")?.getAttribute("data-role") ?? "public" });
    });
  }
  return found;
}

const all = [];
const browser = await chromium.launch();
for (const width of [1440, 390]) {
  for (const [role, { token, routes }] of Object.entries(ROLES)) {
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
    await ctx.addInitScript((t) => { localStorage.setItem("rafael.language", "fr"); if (t) sessionStorage.setItem("rafael.token", t); }, token);
    const page = await ctx.newPage();
    let lastPatient = null;
    for (let route of routes) {
      if (route.startsWith("@first:")) {
        const href = await page.locator(`a[href^="${route.slice(7)}"]`).first().getAttribute("href", { timeout: 5000 }).catch(() => null);
        if (!href) continue; route = href; lastPatient = href;
      } else if (route === "@report") { if (!lastPatient) continue; route = lastPatient + "/compte-rendu"; }
      for (let attempt = 0; attempt < 3; attempt++) {
        await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(700);
        const failed = await page.locator(".rf-state[role=alert]").count();
        if (!failed) break;
      }
      const items = await page.evaluate(harvest, { FAMILIES, ctx: { route: route.replace(/[0-9a-f-]{36}/, ":id"), width } });
      all.push(...items.map((i) => ({ ...i, sig: `${width === 390 && ["mnav"].includes(i.family) ? "" : ""}${i.sig}` })));
      console.log(width, role, route, items.length);
    }
    await ctx.close();
  }
}
await browser.close();

// Deduplicate across pages: same family + same signature + same role context = same variant.
const byFamily = {};
for (const it of all) {
  const key = `${it.family}::${it.role}::${it.sig}`;
  const fam = (byFamily[it.family] ??= new Map());
  if (fam.has(key)) { const v = fam.get(key); v.count++; v.where.add(`${it.width} ${it.route}`); }
  else fam.set(key, { ...it, count: 1, where: new Set([`${it.width} ${it.route}`]) });
}

const css = ["tokens", "components", "experience", "connected-warmth", "cards"].map((f) => readFileSync(`${REPO}/frontend/src/theme/${f}.css`, "utf8")).join("\n");
const font = readFileSync(`${REPO}/frontend/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2`).toString("base64");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ROLE_NAMES = { public: "Public", patient: "CordiMoi · patient", professional: "CordiThéra · practitioner", coordinator: "Cordi · coordinator", secretary: "CordiDesk · reception", admin: "Admin" };

function wrap(it) {
  let open = "", close = "";
  it.chain.forEach(({ tag, attrs }, i) => {
    const c = `${attrs.class ?? ""} sp-chain${i === 0 ? " sp-chain-root" : ""}`.trim();
    const a = Object.entries({ ...attrs, class: c }).map(([k, v]) => `${k}="${esc(v)}"`).join(" ");
    open += `<${tag} ${a}>`; close = `</${tag}>` + close;
  });
  return open + it.html + close;
}

let nav = "", body = "";
for (const [id, title] of FAMILIES) {
  const variants = [...(byFamily[id]?.values() ?? [])];
  if (!variants.length) continue;
  variants.sort((a, b) => Object.keys(ROLE_NAMES).indexOf(a.role) - Object.keys(ROLE_NAMES).indexOf(b.role) || b.count - a.count);
  nav += `<a href="#${id}">${title} <b>${variants.length}</b></a>`;
  body += `<section class="sp-family" id="${id}"><h2 class="sp-h2">${title}<span>${variants.length} distinct rendered variants</span></h2><div class="sp-grid sp-grid--${id}">`;
  variants.forEach((v, i) => {
    const ref = `${id.toUpperCase()}-${i + 1}`;
    const w = Math.min(v.width + 32, 1392);
    body += `<figure class="sp-item${w > 600 ? " sp-item--wide" : ""}" data-role-ctx="${v.role}">
      <figcaption><b>${ref}</b><span class="sp-role">${ROLE_NAMES[v.role] ?? v.role}</span><span class="sp-cls">.${esc(v.cls.split(/\s+/).join(" ."))}</span><span class="sp-where">${v.count}× · ${esc([...v.where].slice(0, 3).join(", "))}${v.where.size > 3 ? ` +${v.where.size - 3}` : ""}</span></figcaption>
      <div class="sp-stage" style="${w ? `width:${w}px;` : ""}">${wrap(v)}</div>
    </figure>`;
  });
  body += `</div></section>`;
}

const html = `<!doctype html><html lang="fr" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cordi UI elements</title>
<style>@font-face{font-family:"Inter Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(data:font/woff2;base64,${font}) format("woff2");}</style>
<style>${css}</style>
<style>
  /* Specimen chrome (not part of the app). */
  body.sp { margin:0; background:#ececea; font-family:"Inter Variable",system-ui,sans-serif; color:#1d1f1e; }
  .sp-top { position:sticky; top:0; z-index:50; background:#1d1f1e; color:#fff; padding:14px 24px; display:flex; gap:20px; align-items:center; flex-wrap:wrap; }
  .sp-top h1 { margin:0; font-size:16px; font-weight:650; }
  .sp-top p { margin:0; font-size:12px; color:#b9bdb9; flex:1; min-width:240px; }
  .sp-top label { font-size:12px; color:#d6d9d6; } .sp-top select { margin-left:6px; }
  .sp-toc { display:flex; flex-wrap:wrap; gap:6px; padding:12px 24px; background:#fff; border-bottom:1px solid #d9dbd8; position:sticky; top:52px; z-index:40; }
  .sp-toc a { font-size:12px; color:#1d1f1e; text-decoration:none; padding:4px 10px; border:1px solid #d9dbd8; border-radius:999px; background:#fafaf9; }
  .sp-toc a b { color:#a3302a; margin-left:4px; }
  .sp-family { padding:28px 24px 8px; }
  .sp-h2 { margin:0 0 14px; font-size:20px; font-weight:650; display:flex; gap:12px; align-items:baseline; }
  .sp-h2 span { font-size:12px; font-weight:500; color:#6b706c; }
  .sp-grid { display:flex; flex-wrap:wrap; gap:14px; align-items:flex-start; }
  .sp-item { margin:0; background:#fff; border:1px solid #d9dbd8; border-radius:8px; overflow:hidden; max-width:100%; }
  .sp-item--wide { flex-basis:100%; }
  .sp-item figcaption { display:flex; flex-wrap:wrap; gap:4px 10px; align-items:baseline; padding:8px 12px; border-bottom:1px solid #ececea; background:#fafaf9; font-size:11px; color:#6b706c; }
  .sp-item figcaption b { font-size:12px; color:#1d1f1e; font-family:ui-monospace,monospace; }
  .sp-role { color:#1d1f1e; font-weight:600; }
  .sp-cls { font-family:ui-monospace,monospace; color:#3f638d; word-break:break-all; }
  .sp-stage { max-width:100%; overflow:auto; box-sizing:border-box; }
  .sp-chain { display:block !important; position:static !important; min-height:0 !important; height:auto !important; width:auto !important; max-width:none !important; margin:0 !important; padding:0 !important; background:transparent !important; border:0 !important; box-shadow:none !important; overflow:visible !important; transform:none !important; }
  .sp-chain.sp-chain-root { padding:16px !important; background:var(--canvas) !important; }
  .sp-stage > * * { animation:none !important; }
  .sp-stage .rf-shell > nav, .sp-stage .rf-shell__bar { position:static !important; height:auto !important; }
  .sp-stage .rf-mobile-nav { position:static !important; display:flex !important; }
</style></head>
<body class="sp">
<div class="sp-top"><h1>Cordi UI elements, as rendered today</h1>
<p>Harvested from the running app with the real stylesheets on ${new Date().toISOString().slice(0, 10)}: every visually distinct variant of each element kind, every role, desktop (1440) and phone (390). Hover works. Quote the reference (e.g. BTN-4) in your feedback.</p>
<label>Space <select id="sp-filter"><option value="">All</option>${Object.entries(ROLE_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label></div>
<nav class="sp-toc">${nav}</nav>
${body}
<script>
  document.getElementById("sp-filter").addEventListener("change", (e) => {
    const r = e.target.value;
    document.querySelectorAll(".sp-item").forEach((f) => { f.style.display = !r || f.dataset.roleCtx === r ? "" : "none"; });
  });
  document.querySelectorAll(".sp-stage a, .sp-stage form").forEach((x) => x.addEventListener(x.tagName === "FORM" ? "submit" : "click", (ev) => ev.preventDefault()));
</script>
</body></html>`;
mkdirSync(OUT.replace(/\/[^/]+$/, ""), { recursive: true });
writeFileSync(OUT, html);
console.log("variants:", Object.fromEntries(Object.entries(byFamily).map(([k, v]) => [k, v.size])), "bytes:", html.length);
