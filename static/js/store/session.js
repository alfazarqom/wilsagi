import { SESSION_KEY } from "../config/api.js";

export function readStoredSession(storage = globalThis.localStorage) {
  const raw = storage.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    const session = JSON.parse(raw);
    if (
      !session ||
      typeof session.access_token !== "string" ||
      !session.access_token ||
      (session.expires_at && Number(session.expires_at) <= Date.now())
    ) {
      clearStoredSession(storage);
      return null;
    }
    return session;
  } catch {
    clearStoredSession(storage);
    return null;
  }
}

export function saveStoredSession(result, storage = globalThis.localStorage) {
  if (!result?.access_token || !result?.user) {
    throw new Error("Respons autentikasi tidak memiliki token atau data pengguna.");
  }

  const expiresIn = Number(result.expires_in);
  const session = {
    access_token: result.access_token,
    token_type: result.token_type || "Bearer",
    expires_at: Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 604800) * 1000,
    user: result.user,
  };

  storage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function updateStoredUser(session, user, storage = globalThis.localStorage) {
  if (!session?.access_token || !user) return null;
  const updated = { ...session, user };
  storage.setItem(SESSION_KEY, JSON.stringify(updated));
  return updated;
}

export function clearStoredSession(storage = globalThis.localStorage) {
  storage.removeItem(SESSION_KEY);
}
