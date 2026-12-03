import test from "node:test";
import assert from "node:assert/strict";
import { checkPhone, login, normalizePhone, register, verifySession } from "../static/js/services/auth.service.js";

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

test("normalizes Indonesian phone input before sending it to the API", () => {
  assert.equal(normalizePhone(" +62 812-3456-7890 "), "6281234567890");
  assert.equal(normalizePhone("0812 3456 7890"), "081234567890");
});

test("checkPhone maps the server response to the expected auth step", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return mockResponse({ success: true, exists: true, step: "loginStep" });
  };

  try {
    const result = await checkPhone("+62 812-3456-7890");
    assert.deepEqual(result, { exists: true, step: "loginStep" });
    assert.equal(JSON.parse(request.options.body).phone, "6281234567890");
    assert.equal(JSON.parse(request.options.body).action, "check_phone");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("login sends the existing backend action and accepts token response", async () => {
  const originalFetch = globalThis.fetch;
  let body;
  globalThis.fetch = async (_url, options) => {
    body = JSON.parse(options.body);
    return mockResponse({
      success: true,
      access_token: "signed-token",
      expires_in: 604800,
      user: { id: "user-1", name: "Tester" },
    });
  };

  try {
    const result = await login("081234567890", "password");
    assert.equal(body.action, "login");
    assert.equal(body.phone, "081234567890");
    assert.equal(body.password, "password");
    assert.equal(result.access_token, "signed-token");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("register sends phone, name, and password", async () => {
  const originalFetch = globalThis.fetch;
  let body;
  globalThis.fetch = async (_url, options) => {
    body = JSON.parse(options.body);
    return mockResponse({
      success: true,
      access_token: "new-token",
      expires_in: 604800,
      user: { id: "user-2", name: "New User" },
    }, 201);
  };

  try {
    await register("081234567890", " New User ", "password123");
    assert.deepEqual(body, {
      action: "register",
      phone: "081234567890",
      name: "New User",
      password: "password123",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("verifySession sends the custom JWT as a bearer token", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (_url, options) => {
    request = options;
    return mockResponse({ success: true, user: { id: "user-1", name: "Verified" } });
  };

  try {
    const user = await verifySession("signed-token");
    assert.equal(request.headers.Authorization, "Bearer signed-token");
    assert.deepEqual(JSON.parse(request.body), { action: "verify_token" });
    assert.equal(user.name, "Verified");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
