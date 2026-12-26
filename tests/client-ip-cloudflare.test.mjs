import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIpFromHeaders, isCloudflareIp } from "@/lib/customerIp";
import { clientIpFromRequest } from "@/lib/publicTracking";

const req = (h) => ({ headers: new Headers(h) });

test("Cloudflare edge ranges are recognised, others are not", () => {
  for (const ip of ["162.158.1.2", "172.70.8.9", "104.23.255.1", "2606:4700:10::ac43:1"]) {
    assert.equal(isCloudflareIp(ip), true, ip);
  }
  for (const ip of ["39.32.1.1", "179.197.250.101", "172.63.255.255", "2400:cb01::1", "", "unknown"]) {
    assert.equal(isCloudflareIp(ip), false, ip);
  }
});

test("through Cloudflare: the visitor comes from cf-connecting-ip", () => {
  const r = req({ "x-forwarded-for": "162.158.10.20", "x-real-ip": "162.158.10.20", "cf-connecting-ip": "39.40.1.2" });
  assert.equal(clientIpFromHeaders(r), "39.40.1.2");
  assert.equal(clientIpFromRequest(r), "39.40.1.2");
});

test("direct visitor: a faked cf-connecting-ip is ignored", () => {
  const r = req({ "x-forwarded-for": "39.40.1.2", "x-real-ip": "39.40.1.2", "cf-connecting-ip": "1.2.3.4", "true-client-ip": "5.6.7.8" });
  assert.equal(clientIpFromHeaders(r), "39.40.1.2");
});

test("the address that connected is the last x-forwarded-for entry", () => {
  const r = req({ "x-forwarded-for": "9.9.9.9, 39.40.1.2" });
  assert.equal(clientIpFromHeaders(r), "39.40.1.2");
});

test("Cloudflare without the header falls back to the edge address, and IPv4-mapped is cleaned", () => {
  assert.equal(clientIpFromHeaders(req({ "x-forwarded-for": "::ffff:162.158.1.1" })), "162.158.1.1");
  assert.equal(clientIpFromHeaders(req({ "x-real-ip": "39.40.1.2" })), "39.40.1.2");
});

test("local dev with no proxy headers keeps the old behaviour", () => {
  assert.equal(clientIpFromHeaders(req({ "cf-connecting-ip": "39.40.1.2" })), "39.40.1.2");
  assert.equal(clientIpFromHeaders(req({})), "");
  assert.equal(clientIpFromRequest(req({})), "unknown");
});
