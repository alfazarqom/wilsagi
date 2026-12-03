import { API } from "../config/api.js";
import { bearerHeaders, requestJson } from "./http.js";

export function authenticate(payload, token = null) {
  return requestJson(API.auth, {
    method: "POST",
    headers: bearerHeaders(token, { "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
}

export async function verifySession(token) {
  const result = await authenticate({ action: "verify_token" }, token);
  if (!result?.success || !result.user) {
    throw new Error("Session tidak valid.");
  }
  return result.user;
}
