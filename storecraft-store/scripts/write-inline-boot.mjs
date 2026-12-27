/**
 * Writes inline-boot.json (critical CSS + instant-tap nav loader) for
 * patch-html-css-defer.cjs, which puts both straight into every HTML page.
 * Server-injected, they are no longer rendered by React, so they ride neither in
 * the page's RSC payload nor in the browser JS bundle. Runs in `prebuild`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CRITICAL_CSS } from "../lib/criticalCss.js";
import { NAV_LOADER_SCRIPT } from "../lib/navLoaderScript.js";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "inline-boot.json");
for (const [name, s] of [["CRITICAL_CSS", CRITICAL_CSS], ["NAV_LOADER_SCRIPT", NAV_LOADER_SCRIPT]]) {
  if (typeof s !== "string" || s.length < 1000) throw new Error(`write-inline-boot: ${name} missing or too short`);
  if (/<\/(style|script)/i.test(s)) throw new Error(`write-inline-boot: ${name} contains a closing tag`);
}
fs.writeFileSync(out, JSON.stringify({ css: CRITICAL_CSS, js: NAV_LOADER_SCRIPT }));
console.log(`write-inline-boot: wrote ${path.basename(out)} (css ${CRITICAL_CSS.length} B, js ${NAV_LOADER_SCRIPT.length} B)`);
