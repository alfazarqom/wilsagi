import { API } from "../config/api.js";
import { bearerHeaders, requestJson } from "./http.js";

export async function getGiveaways() {
  const result = await requestJson(API.giveaways, {
    headers: bearerHeaders(null),
  });
  if (!Array.isArray(result)) {
    throw new Error("Format data giveaway tidak sesuai.");
  }
  return result;
}

export function performGiveawayAction(payload, token) {
  return requestJson(API.giveawayActions, {
    method: "POST",
    headers: bearerHeaders(token, { "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
}
