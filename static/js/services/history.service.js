import { performGiveawayAction } from "./giveaway.service.js";

export async function getMyGiveawayEntries(token) {
  const result = await performGiveawayAction({ action: "my_entries" }, token);
  if (!result?.success || !Array.isArray(result.entries)) {
    throw new Error("Format riwayat giveaway tidak sesuai.");
  }
  return result.entries;
}
