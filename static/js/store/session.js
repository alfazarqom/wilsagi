import { SESSION_KEY } from "../config/api.js";

export function readStoredSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    const session = JSON.parse(raw);
    if (!session?.access_token || (session.expires_at && session.expires_at <= Date.now())) {
      clearStoredSession();
      return null;
    }
    return session;
  } catch {
    clearStoredSession();
    return null;
  }
}

export function saveStoredSession(result) {
  const session = {
    access_token: result.access_token,
    token_type: result.token_type || "Bearer",
    expires_at: Date.now() + (Number(result.expires_in) || 604800) * 1000,
    user: result.user,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearStoredSession() {
  localStorage.removeItem(SESSION_KEY);
}
