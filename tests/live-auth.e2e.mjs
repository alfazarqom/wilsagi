import assert from "node:assert/strict";
import { chromium } from "playwright";

const {
  BASE_URL = "http://127.0.0.1:4173",
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  TEST_PHONE,
  TEST_NAME,
  TEST_PASSWORD,
} = process.env;

const required = {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  TEST_PHONE,
  TEST_NAME,
  TEST_PASSWORD,
};
for (const [key, value] of Object.entries(required)) {
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
}
assert.match(TEST_PHONE, /^[0-9]{8,15}$/, "Test phone must be 8-15 digits");

const authUrl = `${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/wilsagi-auth`;
let browser;
let registeredUserId = null;
let registrationResponseSeen = false;

async function cleanupTestAccount() {
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };

  // Resolve by the unique phone + unique run label if the browser failed
  // between the database insert and LocalStorage persistence.
  if (!registeredUserId) {
    const lookup = new URL(`${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/wilsagi_users`);
    lookup.search = new URLSearchParams({
      select: "id,phone,name,role",
      phone: `eq.${TEST_PHONE}`,
      name: `eq.${TEST_NAME}`,
      role: "eq.user",
      limit: "2",
    }).toString();

    const response = await fetch(lookup, { headers });
    if (!response.ok) {
      throw new Error(`Cleanup lookup failed with HTTP ${response.status}`);
    }
    const rows = await response.json();
    if (rows.length > 1) {
      throw new Error("Cleanup stopped: more than one exact test-account match was found.");
    }
    if (rows.length === 1) registeredUserId = rows[0].id;
  }

  if (!registeredUserId) {
    console.log("CLEANUP: no test account was created; nothing to delete.");
    return;
  }

  const target = new URL(`${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/wilsagi_users`);
  target.search = new URLSearchParams({
    id: `eq.${registeredUserId}`,
    phone: `eq.${TEST_PHONE}`,
    name: `eq.${TEST_NAME}`,
    role: "eq.user",
  }).toString();

  const response = await fetch(target, {
    method: "DELETE",
    headers: { ...headers, Prefer: "return=representation" },
  });
  if (!response.ok) {
    throw new Error(`Cleanup delete failed with HTTP ${response.status}: ${await response.text()}`);
  }
  const deleted = await response.json();
  if (!Array.isArray(deleted) || deleted.length !== 1 || deleted[0].id !== registeredUserId) {
    throw new Error("Cleanup did not delete exactly the expected test account.");
  }
  console.log("CLEANUP: deleted exactly one run-owned test account.");
}

async function run() {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();

  page.on("response", async (response) => {
    if (!response.url().includes("/functions/v1/wilsagi-auth")) return;
    try {
      const request = response.request();
      const payload = request.postDataJSON();
      if (payload?.action !== "register") return;
      registrationResponseSeen = true;
      const body = await response.json();
      if (body?.user?.id) registeredUserId = body.user.id;
    } catch {
      // Cleanup will fall back to the exact unique phone + run label lookup.
    }
  });

  try {
    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.locator("#auth-phone").waitFor();

    // Registration: check_phone -> registerStep -> register.
    await page.locator("#auth-phone").fill(TEST_PHONE);
    await page.locator("#auth-submit").click();
    await page.locator("#auth-name").waitFor();
    await page.locator("#auth-name").fill(TEST_NAME);
    await page.locator("#auth-password").fill(TEST_PASSWORD);
    await page.locator("#auth-submit").click();
    await page.getByText("Authentication berhasil").waitFor();
    const firstSession = await page.evaluate(() => JSON.parse(localStorage.getItem("wilsagi_auth")));
    assert.ok(firstSession?.access_token, "Registration must persist an access token");
    assert.ok(firstSession?.user?.id, "Registration must persist the user identity");
    registeredUserId ??= firstSession.user.id;
    assert.equal(firstSession.user.phone, TEST_PHONE);
    console.log("PASS: live registration and initial session persistence");

    // Logout must clear the exact application session key.
    await page.locator("#auth-logout").click();
    await page.locator("#auth-phone").waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("wilsagi_auth")), null);
    console.log("PASS: logout clears LocalStorage and returns to phoneStep");

    // Login through the actual browser UI.
    await page.locator("#auth-phone").fill(TEST_PHONE);
    await page.locator("#auth-submit").click();
    await page.locator("#auth-password").waitFor();
    await page.locator("#auth-password").fill(TEST_PASSWORD);
    await page.locator("#auth-submit").click();
    await page.getByText("Authentication berhasil").waitFor();
    const loginSession = await page.evaluate(() => JSON.parse(localStorage.getItem("wilsagi_auth")));
    assert.ok(loginSession?.access_token);
    assert.equal(loginSession.user.id, registeredUserId);
    console.log("PASS: live login returns the same Supabase user");

    // Reload forces app bootstrap to call verify_token using the saved bearer token.
    let verifyTokenStatus = null;
    page.on("response", (response) => {
      if (!response.url().includes("/functions/v1/wilsagi-auth")) return;
      try {
        if (response.request().postDataJSON()?.action === "verify_token") {
          verifyTokenStatus = response.status();
        }
      } catch {}
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("Authentication berhasil").waitFor();
    assert.equal(verifyTokenStatus, 200, "Reload must verify the saved token against Supabase");
    const restoredSession = await page.evaluate(() => JSON.parse(localStorage.getItem("wilsagi_auth")));
    assert.equal(restoredSession.user.id, registeredUserId);
    console.log("PASS: reload restores session after live verify_token");

    // Final logout after restoration.
    await page.locator("#auth-logout").click();
    await page.locator("#auth-phone").waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("wilsagi_auth")), null);
    console.log("PASS: final logout clears restored session");
    console.log(`LIVE_AUTH_E2E=PASS user_id=${registeredUserId}`);
  } finally {
    try {
      await cleanupTestAccount();
    } finally {
      await browser?.close();
    }
  }
}

try {
  await run();
} catch (error) {
  console.error("LIVE_AUTH_E2E=FAIL", error);
  if (registrationResponseSeen && !registeredUserId) {
    console.error("Registration response was observed; cleanup used the exact phone/name lookup.");
  }
  process.exitCode = 1;
}
