import assert from "node:assert/strict";
import test from "node:test";
import {
  __setSessionLoader,
  isSessionAllowed,
  refreshSessionState,
  sessionDenyReason,
} from "../lib/sessionGuard.js";

const ID = "64b000000000000000000001";
const nowSec = () => Math.floor(Date.now() / 1000);

test("deny reasons", () => {
  const p = { userId: ID, role: "manager", iat: nowSec() };
  assert.equal(sessionDenyReason(p, null), "account removed");
  assert.equal(sessionDenyReason(p, { status: "inactive", role: "manager" }), "account inactive");
  assert.equal(sessionDenyReason(p, { status: "active", role: "staff" }), "role changed");
  assert.equal(sessionDenyReason(p, { status: "active", role: "manager" }), "");
  // legacy alias still matches its canonical role
  assert.equal(sessionDenyReason({ ...p, role: "owner" }, { status: "active", role: "superadmin" }), "");
});

test("password change ends older sessions only", () => {
  const changedAt = new Date(Date.now());
  const user = { status: "active", role: "staff", sessionsValidAfter: changedAt };
  const old = { userId: ID, role: "staff", iat: Math.floor(changedAt.getTime() / 1000) - 60 };
  const fresh = { userId: ID, role: "staff", iat: Math.floor(changedAt.getTime() / 1000) };
  assert.equal(sessionDenyReason(old, user), "signed out after password change");
  assert.equal(sessionDenyReason(fresh, user), "");
});

test("first request is allowed while state loads, then the state decides", async () => {
  let state = { status: "active", role: "staff" };
  __setSessionLoader(async () => state);
  const p = { userId: ID, role: "staff", iat: nowSec() };
  assert.equal(isSessionAllowed(p), true);
  await refreshSessionState(ID);
  assert.equal(isSessionAllowed(p), true);
  state = { status: "inactive", role: "staff" };
  await refreshSessionState(ID);
  assert.equal(isSessionAllowed(p), false);
  state = null;
  await refreshSessionState(ID);
  assert.equal(isSessionAllowed(p), false);
});

test("a database error keeps the last known state", async () => {
  let fail = false;
  __setSessionLoader(async () => {
    if (fail) throw new Error("db down");
    return { status: "active", role: "staff" };
  });
  const p = { userId: ID, role: "staff", iat: nowSec() };
  await refreshSessionState(ID);
  fail = true;
  await refreshSessionState(ID);
  assert.equal(isSessionAllowed(p), true);
});

test("service and malformed sessions", () => {
  assert.equal(isSessionAllowed({ userId: "6f7264657268756200000001", role: "editor" }), true);
  assert.equal(isSessionAllowed({ role: "owner" }), false);
});
