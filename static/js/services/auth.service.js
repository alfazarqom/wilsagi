import { API } from "../config/api.js";
import { bearerHeaders, requestJson } from "./http.js";

export function normalizePhone(value) {
  return String(value ?? "").trim().replace(/[\s()+.-]/g, "");
}

export async function checkPhone(phone) {
  const result = await requestJson(API.auth, {
    method: "POST",
    headers: bearerHeaders(null, { "Content-Type": "application/json" }),
    body: JSON.stringify({ action: "check_phone", phone: normalizePhone(phone) }),
  });

  if (!result?.success || !["loginStep", "registerStep"].includes(result.step)) {
    throw new Error(result?.error || "Nomor telepon tidak dapat diperiksa.");
  }
  return { exists: Boolean(result.exists), step: result.step };
}

export async function login(phone, password) {
  return submitCredentials({ action: "login", phone: normalizePhone(phone), password });
}

export async function register(phone, name, password) {
  return submitCredentials({
    action: "register",
    phone: normalizePhone(phone),
    name: String(name ?? "").trim(),
    password,
  });
}

async function submitCredentials(payload) {
  const result = await requestJson(API.auth, {
    method: "POST",
    headers: bearerHeaders(null, { "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });

  if (!result?.success || !result.access_token || !result.user) {
    throw new Error(result?.error || "Autentikasi gagal.");
  }
  return result;
}

export async function verifySession(token) {
  if (!token) throw new Error("Token session tidak tersedia.");
  const result = await requestJson(API.auth, {
    method: "POST",
    headers: bearerHeaders(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({ action: "verify_token" }),
  });

  if (!result?.success || !result.user) {
    throw new Error(result?.error || "Session tidak valid.");
  }
  return result.user;
}
