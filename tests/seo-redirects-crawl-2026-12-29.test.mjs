/**
 * Old addresses from the 29 Dec 2026 live SEO crawl that ended on 404.
 * Each lands on its live page in one hop. Tucson Hybrid (founder hold 2026-11-11)
 * and Honda City GD (no hub; no catch-all to /cars) stay 404 on purpose.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveVehicleSlugRedirect, VEHICLE_SLUGS_MUST_404, VEHICLE_SLUG_REDIRECTS } from "../storecraft-store/lib/vehicleSlugRedirects.mjs";
import { resolveDeletedPath, DELETED_URL_REDIRECTS } from "../storecraft-store/lib/deletedUrlRedirects.mjs";

const CARS = {
  "/cars/byd-shark-6-2025-present": "/cars/byd-shark6-2025-present",
  "/cars/honda-hr-v-2022-present": "/cars/honda-hrv-2022-present",
  "/cars/kia-sorento-um-third-generation": "/cars/kia-sorento-2021-2024",
};

test("old car spellings go to the live car page", () => {
  for (const [from, to] of Object.entries(CARS)) assert.equal(resolveVehicleSlugRedirect(from), to, from);
});

test("removed Alto splitter goes to the Alto HA36 page", () => {
  assert.equal(resolveDeletedPath("/suzuki-alto-ha36-2019-2026-red-centre-front-splitter"), "/cars/suzuki-alto-2020-present");
});

test("live HR-V and Shark 6 pages are no longer treated as dead", () => {
  assert.ok(!VEHICLE_SLUGS_MUST_404.includes("/cars/honda-hrv-2022-present"));
  assert.ok(!VEHICLE_SLUGS_MUST_404.includes("/cars/byd-shark6-2025-present"));
});

test("held addresses stay unredirected", () => {
  for (const p of ["/cars/tucson-hybrid-2025-nx4", "/cars/hyundai-tucson-hybrid-2025-present",
    "/cars/hyundai-tucson-hybrid-2024-tucson-hybrid-2025-nx4", "/cars/honda-city-gd-2003-2006"]) {
    assert.equal(resolveVehicleSlugRedirect(p), null, p);
  }
});

test("no redirect target is itself a redirect source (one hop)", () => {
  const sources = new Set([...VEHICLE_SLUG_REDIRECTS, ...DELETED_URL_REDIRECTS].map((r) => r.source));
  for (const r of [...VEHICLE_SLUG_REDIRECTS, ...DELETED_URL_REDIRECTS]) assert.ok(!sources.has(r.destination), r.destination);
});
