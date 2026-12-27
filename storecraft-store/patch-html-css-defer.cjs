/**
 * NODE_OPTIONS='--require ./patch-html-css-defer.cjs' node server.js
 *
 * Next App Router hoists <link rel=stylesheet> before any layout <script>, so a
 * classic defer script in React never runs until those sheets load — PSI then
 * reports ~770ms render-blocking CSS. This patch rewrites text/html responses
 * to put the defer snippet immediately after <head>.
 *
 * Each deferred sheet switches back to media=all as soon as THAT sheet has
 * loaded (its own load/error event). A first-paint apply runs on
 * DOMContentLoaded + rAF (NOT window "load") so /shop does not wait for every
 * product image. Hard 1.2s timeout + window load remain as safety nets.
 *
 * Once EVERY deferred sheet has loaded, the inline critical CSS (<style id="cc-critical">)
 * is disabled. It exists only for first paint; left on, its approximations override
 * the real stylesheet (it squashed the Shop-by-category mega menu to 72px and made the
 * header 28px taller). If a sheet fails to load, critical CSS stays as the fallback.
 *
 * Deploy guard: healthcheck.js fails the container if local home HTML lacks
 * id="cc-css-defer" / id="cc-critical", and (via NEXT_PUBLIC_SITE_URL) if the
 * Traefik edge response has no Content-Encoding gzip|br.
 */
"use strict";

const http = require("http");

/**
 * CLS fix (2026-12-15): do NOT switch stylesheets to media=print.
 * Deferring CSS caused FOUC — first paint without styles, then header + COD
 * strip appeared above <main> (mobile CLS ~0.22). Keep the script id for
 * healthcheck; disable critical CSS once sheets are ready so approximations
 * do not override the real bundle.
 */
const DEFER_SCRIPT = `(function(){var go=false,off=false,tap=null;function ready(strict){var n=document.querySelectorAll('link[rel="stylesheet"]');for(var i=0;i<n.length;i++){var l=n[i];var m=l.getAttribute("media");if(m&&m!=="all"&&m!=="screen")continue;if(!l.sheet&&(strict||!l.__ccErr))return false;}return true;}function clearCritical(){if(!ready(true))return;var k=document.getElementById("cc-critical");if(k)k.disabled=true;}function wired(b){var k=Object.keys(b);for(var i=0;i<k.length;i++){if(k[i].indexOf("__reactProps$")===0)return true;}return false;}function early(e){if(off)return;var t=e.target,b=t&&t.closest?t.closest("button"):null;if(!b||b.disabled||wired(b))return;e.preventDefault();e.stopPropagation();tap=b;}document.addEventListener("click",early,true);function replay(n){var b=tap;if(b&&(wired(b)||n>=300)){tap=null;if(b.isConnected)setTimeout(function(){b.click();},30);}if(n>=300){off=true;document.removeEventListener("click",early,true);return;}setTimeout(function(){replay(n+1);},100);}function startScripts(){if(go)return;go=true;replay(0);var n=document.querySelectorAll('script[type="cc/later"]');for(var i=0;i<n.length;i++){var s=document.createElement("script");s.src=n[i].getAttribute("data-src");s.async=true;document.body.appendChild(s);}}function check(){clearCritical();if(ready())startScripts();}function tick(){var n=document.querySelectorAll('link[rel="stylesheet"]');for(var i=0;i<n.length;i++){(function(l){if(l.sheet)return;l.addEventListener("load",check);l.addEventListener("error",function(){l.__ccErr=true;check();});})(n[i]);}check();setTimeout(startScripts,2500);}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",tick);else tick();addEventListener("load",function(){clearCritical();startScripts();});setTimeout(clearCritical,1500);})();`;

/**
 * Style file first (2026-12-28). Traefik's HTTP/2 shares bandwidth evenly, so the
 * ~220 KB of Next script chunks downloaded alongside the 52 KB stylesheet and held
 * first paint back (~2.4 s on 4G). Script chunks are written as inert
 * <script type="cc/later" data-src> and DEFER_SCRIPT adds the real async scripts once
 * every stylesheet has loaded (or failed), with a 2.5 s safety timer after
 * DOMContentLoaded and window load as a last fallback. Chunks are async anyway, so
 * their order never mattered. The low-priority script preload links are dropped for
 * the same reason. Inline scripts (__next_f data) and noModule polyfills are untouched.
 *
 * Because buttons now come alive ~1-2 s after the page shows on 4G, a button tap made
 * before React has wired that button (no __reactProps$ key on it yet) is held, and the
 * last one is replayed once it is wired. Links are not touched: they work without JS.
 * The hold switches itself off 30 s after the scripts start.
 */
function holdScripts(html) {
  return html
    .replace(/<link rel="preload" as="script"(?: fetchPriority="low")? href="\/_next\/static\/[^"]+\.js"\/?>/g, "")
    .replace(
      /<script src="(\/_next\/static\/[^"]+\.js)" async=""><\/script>/g,
      '<script type="cc/later" data-src="$1"></script>'
    );
}

/**
 * Critical CSS (#cc-critical) and the instant-tap nav loader (#cc-nav-loader), written
 * to inline-boot.json by scripts/write-inline-boot.mjs during prebuild. Injected here
 * so React never renders them: they ride in neither the RSC payload nor the JS bundle
 * (was ~27 KB of script on every page). Missing file = log once and inject only the
 * defer script; healthcheck.js then fails the container on the missing #cc-critical.
 */
function loadInlineBoot() {
  try {
    const b = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "inline-boot.json"), "utf8"));
    if (typeof b.css === "string" && typeof b.js === "string") return b;
  } catch (e) {
    console.error("[patch-html-css-defer] inline-boot.json missing or unreadable:", e && e.message);
  }
  return null;
}
const BOOT = loadInlineBoot();

const INJECT =
  `<script id="cc-css-defer">${DEFER_SCRIPT}</script>` +
  (BOOT ? `<style id="cc-critical">${BOOT.css}</style><script id="cc-nav-loader">${BOOT.js}</script>` : "");

/** Strip prior inject / layout copies so we only keep the early one. */
function stripOldDefer(html) {
  return html
    .replace(/<script id="cc-css-defer">[\s\S]*?<\/script>/g, "")
    .replace(/<style id="cc-critical">[\s\S]*?<\/style>/g, "")
    .replace(/<script id="cc-nav-loader">[\s\S]*?<\/script>/g, "")
    .replace(
      /<script>\(function\(\)\{function d\(l\)\{if\(!l\|\|l\.tagName!=="LINK"[\s\S]*?<\/script>/g,
      ""
    );
}

function injectDefer(html) {
  const cleaned = holdScripts(stripOldDefer(html));
  if (cleaned.includes('id="cc-css-defer"')) return cleaned;
  if (/<head[\s>]/i.test(cleaned)) {
    return cleaned.replace(/<head([^>]*)>/i, `<head$1>${INJECT}`);
  }
  return cleaned;
}

function patchResponse(res) {
  if (res.__ccCssDeferPatched) return;
  res.__ccCssDeferPatched = true;

  const chunks = [];
  let ended = false;
  const origWrite = res.write;
  const origEnd = res.end;

  res.write = function (chunk, encoding, cb) {
    if (ended) return true;
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding || "utf8"));
    if (typeof encoding === "function") encoding();
    else if (typeof cb === "function") cb();
    return true;
  };

  res.end = function (chunk, encoding, cb) {
    if (ended) return res;
    ended = true;
    if (typeof chunk === "function") {
      cb = chunk;
      chunk = null;
    } else if (typeof encoding === "function") {
      cb = encoding;
      encoding = "utf8";
    }
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding || "utf8"));

    const ct = String(res.getHeader("content-type") || "");
    const ce = String(res.getHeader("content-encoding") || "");
    // Plain HTML only (Next compress:false). Traefik `crazzycars-compress` gzips to clients.
    if (ct.includes("text/html") && !ce) {
      try {
        const html = Buffer.concat(chunks).toString("utf8");
        const out = Buffer.from(injectDefer(html), "utf8");
        if (!res.headersSent) {
          res.setHeader("content-length", out.length);
          res.removeHeader("etag"); // length changed
        }
        return origEnd.call(res, out, () => {
          if (typeof cb === "function") cb();
        });
      } catch {
        // fall through to raw
      }
    }

    for (let i = 0; i < chunks.length; i++) {
      origWrite.call(res, chunks[i]);
    }
    return origEnd.call(res, () => {
      if (typeof cb === "function") cb();
    });
  };
}

const origEmit = http.Server.prototype.emit;
http.Server.prototype.emit = function (event, ...args) {
  if (event === "request" && args[1]) {
    patchResponse(args[1]);
  }
  return origEmit.call(this, event, ...args);
};

module.exports = { DEFER_SCRIPT, injectDefer, holdScripts };
