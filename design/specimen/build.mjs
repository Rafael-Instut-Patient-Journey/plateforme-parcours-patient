// Capture the pictures and colour values of the Cordi case study (ui-elements.html).
// How to run it: design/specimen/README.md.
//
// Screens come from the running app, signed in by token on the local preview server (synthetic
// data only). Components come from the shared design system's /design-system page, one plate per
// space. Colours are read from that page as the browser computes them, with their contrast.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const require = createRequire(new URL("../../frontend/package.json", import.meta.url));
const { chromium } = require("@playwright/test");

const APP = process.env.SPECIMEN_WEB ?? "http://localhost:5190";
const DS = process.env.SPECIMEN_DS ?? "http://localhost:3100/design-system";
const SHOTS = `${HERE}shots`;
mkdirSync(SHOTS, { recursive: true });

// [file name, token, path] — path "@first:<list>" opens the first patient of that list.
const SCREENS = [
  ["signin", null, "/connexion"],
  ["patient-home", "preview-patient", "/patient"],
  ["patient-questionnaire", "preview-patient", "/patient/questionnaires"],
  ["patient-pathway", "preview-patient", "/patient/parcours"],
  ["thera-home", "preview-practitioner", "/pro/accueil"],
  ["thera-schedule", "preview-practitioner", "/pro"],
  ["thera-file", "preview-practitioner", "@first:/pro/patients"],
  ["thera-dashboard", "preview-practitioner", "/pro/tableau-de-bord"],
  ["cordi-home", "preview-coordinator", "/pro/accueil"],
  ["cordi-planning", "preview-coordinator", "/pro/planning-partage"],
  ["cordi-tasks", "preview-coordinator", "/taches"],
  ["desk-board", "e2e-secretary", "/accueil"],
  ["desk-patients", "e2e-secretary", "/accueil/patients"],
  ["admin-accounts", "preview-admin", "/admin"],
  ["admin-audit", "preview-admin", "/admin/journal"],
];

const SPACES = ["moi", "thera", "desk", "cordi", "admin"];
const TOKENS = ["background", "foreground", "card", "muted", "muted-foreground", "border", "input", "primary", "primary-foreground", "primary-soft", "selected", "selected-border", "success", "warning", "destructive", "info", "sidebar", "sidebar-foreground"];

const quiet = "*{animation:none!important;transition:none!important;caret-color:transparent!important} nextjs-portal{display:none!important}";

async function screens(browser) {
  for (const [name, token, path] of SCREENS) {
    for (const [suffix, viewport, scale] of [["desktop", { width: 1440, height: 900 }, 1], ["phone", { width: 390, height: 844 }, 2]]) {
      const context = await browser.newContext({ viewport, deviceScaleFactor: scale, locale: "fr-FR" });
      await context.addInitScript((t) => {
        localStorage.setItem("rafael.language", "fr");
        if (t) sessionStorage.setItem("rafael.token", t);
      }, token);
      const page = await context.newPage();
      let url = APP + path;
      if (path.startsWith("@first:")) {
        await page.goto(APP + path.slice(7), { waitUntil: "networkidle" });
        const href = await page.locator(`main a[href^="${path.slice(7)}/"]`).first().getAttribute("href");
        url = APP + href;
      }
      await page.goto(url, { waitUntil: "networkidle" });
      await page.addStyleTag({ content: quiet });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOTS}/${name}-${suffix}.jpg`, type: "jpeg", quality: 82 });
      await context.close();
    }
    console.log("screen", name);
  }
}

async function components(browser) {
  const context = await browser.newContext({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto(DS, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: quiet });
  await page.waitForTimeout(500);
  const plates = page.locator("main > div > section");
  for (let i = 0; i < SPACES.length; i++) {
    const parts = plates.nth(i).locator(":scope > div > section");
    const count = await parts.count();
    for (let j = 0; j < count; j++) {
      await parts.nth(j).screenshot({ path: `${SHOTS}/ds-${SPACES[i]}-${j + 1}.png` });
    }
    console.log("components", SPACES[i], count);
  }
  const palette = await page.evaluate(({ TOKENS }) => {
    const out = {};
    const rgb = (value) => {
      const probe = document.createElement("i");
      probe.style.color = value;
      document.body.append(probe);
      const c = getComputedStyle(probe).color.match(/\d+/g).slice(0, 3).map(Number);
      probe.remove();
      return "#" + c.map((n) => n.toString(16).padStart(2, "0")).join("");
    };
    document.querySelectorAll("main > div > section").forEach((section, index) => {
      const style = getComputedStyle(section);
      out[["moi", "thera", "desk", "cordi", "admin"][index]] = Object.fromEntries(TOKENS.map((t) => [t, rgb(style.getPropertyValue(`--${t}`).trim())]));
    });
    return out;
  }, { TOKENS });
  await context.close();
  return palette;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return Math.round(((x + 0.05) / (y + 0.05)) * 10) / 10;
};

const browser = await chromium.launch();
await screens(browser);
const palette = await components(browser);
await browser.close();

for (const tokens of Object.values(palette)) {
  tokens.contrast = {
    "foreground on background": contrast(tokens.foreground, tokens.background),
    "muted text on card": contrast(tokens["muted-foreground"], tokens.card),
    "primary text on primary": contrast(tokens["primary-foreground"], tokens.primary),
    "field edge on card": contrast(tokens.input, tokens.card),
  };
}
writeFileSync(`${HERE}palette.json`, JSON.stringify(palette, null, 2) + "\n");
console.log("palette.json written: paste it into the PALETTE constant of ui-elements.html");
