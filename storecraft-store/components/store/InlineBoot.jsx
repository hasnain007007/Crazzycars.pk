"use client";

/**
 * The inline critical CSS and the instant-tap nav loader, rendered from a client
 * component on purpose.
 *
 * They still come out in the server HTML exactly where they were (so they run /
 * apply before hydration, before any other script). But because the strings are
 * imported here instead of passed in from the server layout, they are no longer
 * serialized a second time into the page's React (RSC) payload. That saved
 * ~8 KB compressed on every page; the strings now ride in the shared layout
 * chunk, which the browser caches across pages.
 */
import { CRITICAL_CSS } from "@/lib/criticalCss";
import { NAV_LOADER_SCRIPT } from "@/lib/navLoaderScript";

export function CriticalStyle() {
  return <style id="cc-critical" dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />;
}

export function NavLoaderScript() {
  return <script id="cc-nav-loader" dangerouslySetInnerHTML={{ __html: NAV_LOADER_SCRIPT }} />;
}
