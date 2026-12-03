import test from "node:test";
import assert from "node:assert/strict";
import {
  clearStoredSession,
  readStoredSession,
  saveStoredSession,
  updateStoredUser,
} from "../static/js/store/session.js";
import { SESSION_KEY } from "../static/js/config/api.js";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

test("returns null when no session exists", () => {
  assert.equal(readStoredSession(createStorage()), null);
});

test("saves and restores a valid session", () => {
  const storage = createStorage();
  const saved = saveStoredSession({
    access_token: "signed-token",
    expires_in: 3600,
    user: { id: "user-1", name: "Tester" },
  }, storage);

  const restored = readStoredSession(storage);
  assert.equal(restored.access_token, "signed-token");
  assert.equal(restored.user.name, "Tester");
  assert.equal(saved.token_type, "Bearer");
});

test("clears malformed and expired sessions", () => {
  const malformed = createStorage({ [SESSION_KEY]: "{" });
  assert.equal(readStoredSession(malformed), null);
  assert.equal(malformed.getItem(SESSION_KEY), null);

  const expired = createStorage({
    [SESSION_KEY]: JSON.stringify({ access_token: "old", expires_at: Date.now() - 1000 }),
  });
  assert.equal(readStoredSession(expired), null);
  assert.equal(expired.getItem(SESSION_KEY), null);
});

test("updates the user from server verification without changing token", () => {
  const storage = createStorage();
  const saved = saveStoredSession({
    access_token: "signed-token",
    expires_in: 3600,
    user: { id: "user-1", name: "Old" },
  }, storage);
  const updated = updateStoredUser(saved, { id: "user-1", name: "Updated" }, storage);
  assert.equal(updated.access_token, "signed-token");
  assert.equal(readStoredSession(storage).user.name, "Updated");
});

test("logout removes only the WILSAGI session key", () => {
  const storage = createStorage({ [SESSION_KEY]: "session", other: "keep" });
  clearStoredSession(storage);
  assert.equal(storage.getItem(SESSION_KEY), null);
  assert.equal(storage.getItem("other"), "keep");
});
