import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const { DEFER_SCRIPT, injectDefer, holdScripts } = require("../storecraft-store/patch-html-css-defer.cjs");

/**
 * Tiny fake page for the head script (patch-html-css-defer.cjs):
 * - stylesheets stay render-blocking (no media=print since the 15 Dec CLS fix)
 * - critical CSS switches off once every stylesheet loaded
 * - Next script chunks (held as type="cc/later") start only after the stylesheets
 */
function fakePage({ sheets = ["/a.css"], held = ["/_next/static/chunks/x.js", "/_next/static/chunks/y.js"] } = {}) {
  const docListeners = {};
  const winListeners = {};
  const timers = [];
  const started = [];
  const critical = { disabled: false };
  const links = sheets.map((href) => {
    const ls = {};
    return {
      href,
      sheet: null,
      getAttribute: () => null,
      addEventListener: (ev, fn) => (ls[ev] ||= []).push(fn),
      fire(ev) {
        if (ev === "load") this.sheet = {};
        (ls[ev] || []).forEach((fn) => fn());
      },
    };
  });
  const placeholders = held.map((src) => ({ getAttribute: (k) => (k === "data-src" ? src : null) }));
  const document = {
    readyState: "loading",
    addEventListener: (ev, fn) => (docListeners[ev] ||= []).push(fn),
    removeEventListener: (ev, fn) => (docListeners[ev] = (docListeners[ev] || []).filter((f) => f !== fn)),
    getElementById: (id) => (id === "cc-critical" ? critical : null),
    querySelectorAll(sel) {
      if (sel.includes('rel="stylesheet"')) return links;
      if (sel.includes('type="cc/later"')) return placeholders;
      return [];
    },
    createElement: () => ({}),
    body: { appendChild: (s) => started.push(s) },
  };
  const ctx = {
    document,
    addEventListener: (ev, fn) => (winListeners[ev] ||= []).push(fn),
    // Timers are recorded, not run, so each test controls which fallback fires.
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
  };
  vm.runInNewContext(DEFER_SCRIPT, ctx);
  return {
    links,
    critical,
    started,
    domReady() {
      (docListeners.DOMContentLoaded || []).forEach((fn) => fn());
    },
    windowLoad() {
      (winListeners.load || []).forEach((fn) => fn());
    },
    runTimer(ms) {
      timers.filter((t) => t.ms === ms).forEach((t) => t.fn());
    },
    /** Run every pending timer once (in order), including ones they add. */
    flushTimers() {
      while (timers.length) timers.shift().fn();
    },
    wire(button) {
      button["__reactProps$abc"] = {};
    },
    tap(button) {
      const e = { target: { closest: () => button }, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() {} };
      (docListeners.click || []).forEach((fn) => fn(e));
      return e;
    },
  };
}

test("scripts wait until every stylesheet has loaded, then all start once, async", () => {
  const page = fakePage({ sheets: ["/a.css", "/b.css"] });
  page.domReady();
  assert.equal(page.started.length, 0, "style file still downloading — scripts must not compete");
  page.links[0].fire("load");
  assert.equal(page.started.length, 0, "b.css still loading");
  page.links[1].fire("load");
  assert.deepEqual(
    page.started.map((s) => [s.src, s.async]),
    [
      ["/_next/static/chunks/x.js", true],
      ["/_next/static/chunks/y.js", true],
    ]
  );
  page.windowLoad();
  page.runTimer(2500);
  assert.equal(page.started.length, 2, "never added twice");
});

test("stylesheets already loaded by DOMContentLoaded: scripts start straight away", () => {
  const page = fakePage();
  page.links[0].sheet = {};
  page.domReady();
  assert.equal(page.started.length, 2);
  assert.equal(page.critical.disabled, true);
});

test("a failed stylesheet does not hold the scripts back; critical CSS stays on", () => {
  const page = fakePage();
  page.domReady();
  page.links[0].fire("error");
  assert.equal(page.started.length, 2, "page must still become usable");
  page.windowLoad();
  assert.equal(page.critical.disabled, false, "no real CSS — critical CSS is the only styling left");
});

test("safety timer starts the scripts even if a stylesheet never reports back", () => {
  const page = fakePage();
  page.domReady();
  assert.equal(page.started.length, 0);
  page.runTimer(2500);
  assert.equal(page.started.length, 2);
});

test("critical CSS switches off only after EVERY stylesheet loaded", () => {
  // Left on, critical CSS overrode the real stylesheet (mega menu squashed to 72px).
  const page = fakePage({ sheets: ["/a.css", "/b.css"] });
  page.domReady();
  page.links[0].fire("load");
  assert.equal(page.critical.disabled, false);
  page.links[1].fire("load");
  assert.equal(page.critical.disabled, true);
});

test("holdScripts holds only Next's async chunks and drops their low-priority preloads", () => {
  const html =
    '<head><link rel="stylesheet" href="/_next/static/chunks/a.css" data-precedence="next"/>' +
    '<link rel="preload" as="script" fetchPriority="low" href="/_next/static/chunks/m.js"/>' +
    '<link rel="preload" as="image" href="/media/p.webp" fetchPriority="high"/></head><body>' +
    '<script src="/_next/static/chunks/m.js" async=""></script>' +
    '<script src="/_next/static/chunks/poly.js" noModule=""></script>' +
    '<script src="https://www.googletagmanager.com/gtag/js?id=G-1" async=""></script>' +
    "<script>self.__next_f.push([1,\"x\"])</script></body>";
  const out = holdScripts(html);
  assert.ok(out.includes('<script type="cc/later" data-src="/_next/static/chunks/m.js"></script>'));
  assert.ok(!out.includes('as="script"'), "script preload removed");
  assert.ok(out.includes('as="image"'), "photo preload kept");
  assert.ok(out.includes('rel="stylesheet"'), "stylesheet untouched");
  assert.ok(out.includes('poly.js" noModule'), "noModule polyfill untouched");
  assert.ok(out.includes("googletagmanager.com/gtag/js?id=G-1\" async"), "outside scripts untouched");
  assert.ok(out.includes("self.__next_f.push"), "inline page data untouched");
});

test("injectDefer puts the script first in <head> exactly once and holds the chunks", () => {
  const html =
    '<!DOCTYPE html><html><head><link rel="stylesheet" href="/x.css"/></head><body>' +
    '<script src="/_next/static/chunks/m.js" async=""></script></body></html>';
  const once = injectDefer(html);
  assert.ok(once.startsWith('<!DOCTYPE html><html><head><script id="cc-css-defer">'));
  assert.ok(once.includes('type="cc/later"'));
  const twice = injectDefer(once);
  assert.equal(twice.split('id="cc-css-defer"').length - 1, 1);
  assert.equal(twice, once);
});

test("a button tapped before React has wired it is held, and the last tap is replayed once", () => {
  const page = fakePage();
  page.links[0].sheet = {};
  page.domReady();
  let clicks = 0;
  const addToCart = { disabled: false, isConnected: true, click: () => clicks++ };
  const e1 = page.tap(addToCart);
  const e2 = page.tap(addToCart);
  assert.equal(e1.prevented && e2.prevented, true, "taps before React are held, not lost");
  page.runTimer(100);
  assert.equal(clicks, 0, "button not wired by React yet — keep holding");
  page.wire(addToCart);
  page.flushTimers();
  assert.equal(clicks, 1, "replayed exactly once, so a double tap does not add twice");
  const late = page.tap(addToCart);
  assert.equal(late.prevented, false, "once React has wired the button, taps go straight through");
});

test("links and disabled buttons are never held", () => {
  const page = fakePage();
  page.domReady();
  assert.equal(page.tap(null).prevented, false, "a link tap (no button) works without JS");
  assert.equal(page.tap({ disabled: true }).prevented, false);
});

test("injectDefer adds critical CSS and the nav loader right after the defer script (from inline-boot.json)", () => {
  const out = injectDefer("<!DOCTYPE html><html><head></head><body></body></html>");
  const a = out.indexOf('id="cc-css-defer"');
  const b = out.indexOf('<style id="cc-critical">');
  const c = out.indexOf('<script id="cc-nav-loader">');
  assert.ok(a > 0 && b > a && c > b, "defer script, then critical CSS, then nav loader, all in <head>");
  assert.ok(c < out.indexOf("</head>"));
  assert.ok(out.includes("ccNavLoader"), "the real nav loader, not an empty stub");
});
