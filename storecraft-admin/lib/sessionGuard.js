/**
 * Ends admin sessions that are no longer allowed, without waiting for the 30-day login cookie
 * to expire: the account was deleted or switched off, its role changed, or its password was
 * changed after the cookie was issued (User.sessionsValidAfter).
 *
 * getRequestUser() is synchronous and used by ~170 routes, so the account state is kept in a
 * small in-process cache that is refreshed in the background. A login whose state is not cached
 * yet (first request after a restart) is allowed once while the state loads, so a restart never
 * logs staff out; from then on every request is checked against state at most REFRESH_MS old.
 * User edits in this process update the cache at once (refreshSessionState).
 */
import { normalizeRole } from "./permissions.js";

export const REFRESH_MS = 30_000;

/** Service sessions minted in-process (Order Hub bridge) are not stored users. */
const SERVICE_USER_IDS = new Set(["6f7264657268756200000001"]);

/** userId -> { user: {status, role, sessionsValidAfter} | null, fetchedAt } */
const cache = new Map();
const inflight = new Map();

let loader = async (userId) => {
  const [{ dbConnect }, { default: User }] = await Promise.all([
    import("./db.js"),
    import("./models/User.model.js"),
  ]);
  await dbConnect();
  return User.findById(userId).select("status role sessionsValidAfter").lean();
};

/** Tests only. */
export function __setSessionLoader(fn) {
  loader = fn;
  cache.clear();
  inflight.clear();
}

export function refreshSessionState(userId) {
  const id = String(userId || "");
  if (!/^[a-f0-9]{24}$/i.test(id)) return Promise.resolve();
  if (inflight.has(id)) return inflight.get(id);
  const p = Promise.resolve()
    .then(() => loader(id))
    .then((user) => {
      cache.set(id, { user: user || null, fetchedAt: Date.now() });
    })
    .catch((e) => {
      // A database hiccup must not log everyone out: keep the last known state.
      console.error("[sessionGuard] refresh failed:", e?.message || e);
    })
    .finally(() => inflight.delete(id));
  inflight.set(id, p);
  return p;
}

/** Why a verified token's account may no longer use it, or "" when it still may. */
export function sessionDenyReason(payload, user) {
  if (!user) return "account removed";
  if (user.status !== "active") return "account inactive";
  if (normalizeRole(user.role) !== normalizeRole(payload.role)) return "role changed";
  const after = user.sessionsValidAfter ? new Date(user.sessionsValidAfter).getTime() : 0;
  const iat = Number(payload.iat) || 0;
  // iat has 1-second resolution: a login in the same second as the change stays valid.
  if (after && (iat + 1) * 1000 <= after) return "signed out after password change";
  return "";
}

/** True when this verified admin JWT payload may still be used. */
export function isSessionAllowed(payload) {
  const id = String(payload?.userId || "");
  if (!id) return false;
  if (SERVICE_USER_IDS.has(id)) return true;
  const entry = cache.get(id);
  if (!entry || Date.now() - entry.fetchedAt > REFRESH_MS) refreshSessionState(id);
  if (!entry) return true;
  return sessionDenyReason(payload, entry.user) === "";
}
