const SUPABASE_FUNCTIONS_BASE = "https://mvwflakurihhakdrlteg.supabase.co/functions/v1";

export const API = Object.freeze({
  auth: `${SUPABASE_FUNCTIONS_BASE}/wilsagi-auth`,
  users: `${SUPABASE_FUNCTIONS_BASE}/wilsagi-get-users`,
  giveaways: `${SUPABASE_FUNCTIONS_BASE}/wisalgi-get-giveaways`,
  giveawayActions: `${SUPABASE_FUNCTIONS_BASE}/wilsagi-giveaway-actions`,
});

export const SESSION_KEY = "wilsagi_auth";
