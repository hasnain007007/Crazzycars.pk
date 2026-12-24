/**
 * Reads admin JWT from request cookies and returns payload or null.
 */
import { verifyToken } from "./auth";
import { JWT_COOKIE_NAME } from "./constants";
import { isSessionAllowed } from "./sessionGuard";

export function getRequestUser(request) {
  const token = request.cookies.get(JWT_COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  // Switched-off, deleted, re-roled or password-changed accounts lose access at once.
  return isSessionAllowed(payload) ? payload : null;
}
