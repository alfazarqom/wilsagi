import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

type TokenClaims = {
  iss: string;
  aud: string;
  sub: string;
  iat: number;
  exp: number;
  phone?: string;
  role?: string;
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

function getSigningSecret(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;

  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      if (typeof keys.default === "string" && keys.default) return keys.default;
    } catch {
      // Use the explicit configuration error below.
    }
  }
  throw new Error("Server signing key is not configured");
}

function getSupabaseConfig() {
  const url = Deno.env.get("SUPABASE_URL");
  if (!url) throw new Error("SUPABASE_URL is not configured");
  return { url, key: getSigningSecret() };
}

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function verifyWilsagiToken(token: string): Promise<TokenClaims | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;

    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1]))) as TokenClaims;
    const now = Math.floor(Date.now() / 1000);
    if (
      payload.iss !== "wilsagi-auth" ||
      payload.aud !== "wilsagi-app" ||
      typeof payload.sub !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.sub) ||
      typeof payload.iat !== "number" ||
      payload.iat > now + 60 ||
      typeof payload.exp !== "number" ||
      payload.exp <= now
    ) return null;

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(getSigningSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      cryptoKey,
      decodeBase64Url(parts[2]),
      new TextEncoder().encode(parts[0] + "." + parts[1]),
    );
    return valid ? payload : null;
  } catch {
    return null;
  }
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.get("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);

  const token = getBearerToken(req);
  if (!token) return json({ success: false, error: "Token autentikasi wajib disertakan." }, 401);

  const claims = await verifyWilsagiToken(token);
  if (!claims) return json({ success: false, error: "Token tidak valid atau kedaluwarsa." }, 401);

  try {
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ success: false, error: "Request body tidak valid." }, 400);
    }

    const { url, key } = getSupabaseConfig();
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Tokens are valid for seven days; also ensure the account still exists.
    const { data: account, error: accountError } = await supabase
      .from("wilsagi_users")
      .select("id")
      .eq("id", claims.sub)
      .maybeSingle();

    if (accountError) {
      console.error("Account validation failed:", accountError.message);
      return json({ success: false, error: "Tidak dapat memvalidasi akun." }, 500);
    }
    if (!account) return json({ success: false, error: "Akun tidak ditemukan." }, 401);

    if (body.action === "join") {
      const giveawayId = typeof body.giveaway_id === "string" ? body.giveaway_id.trim() : "";
      if (!giveawayId || giveawayId.length > 128) {
        return json({ success: false, error: "Giveaway ID tidak valid.", code: "INVALID_ARGUMENT" }, 400);
      }

      const { data, error } = await supabase.rpc("wilsagi_join_giveaway", {
        p_giveaway_id: giveawayId,
        p_user_id: claims.sub,
      });

      if (error) {
        console.error("Atomic giveaway join failed:", error.message);
        return json({ success: false, error: "Gagal memproses partisipasi giveaway." }, 500);
      }

      const result = data as Record<string, unknown>;
      if (!result?.success) {
        const code = String(result?.code ?? "JOIN_FAILED");
        const status = code === "GIVEAWAY_NOT_FOUND" ? 404
          : code === "INVALID_ARGUMENT" ? 400
          : 409;
        return json({
          success: false,
          code,
          error: String(result?.message ?? "Partisipasi tidak dapat diproses."),
        }, status);
      }

      return json({
        success: true,
        message: result.message,
        entry: result.entry,
        total_participants: result.total_participants,
      }, 201);
    }

    if (body.action === "my_entries") {
      const { data: rows, error: entriesError } = await supabase
        .from("wisalgi_giveaway_entries")
        .select("id,giveaway_id,created_at")
        .eq("user_id", claims.sub)
        .order("created_at", { ascending: false });

      if (entriesError) {
        console.error("Giveaway history query failed:", entriesError.message);
        return json({ success: false, error: "Gagal mengambil riwayat giveaway." }, 500);
      }

      const entries = rows ?? [];
      const giveawayIds = [...new Set(entries.map((entry) => entry.giveaway_id))];
      let giveawaysById = new Map<string, Record<string, unknown>>();

      if (giveawayIds.length > 0) {
        const { data: giveawayRows, error: giveawaysError } = await supabase
          .from("wisalgi_giveaways")
          .select("id,title,description,prize_name,prize_value,total_winners,total_participants,start_date,end_date,status")
          .in("id", giveawayIds);

        if (giveawaysError) {
          console.error("Giveaway details query failed:", giveawaysError.message);
          return json({ success: false, error: "Gagal mengambil detail riwayat giveaway." }, 500);
        }

        giveawaysById = new Map((giveawayRows ?? []).map((item) => [item.id, item]));
      }

      return json({
        success: true,
        entries: entries.map((entry) => ({
          id: entry.id,
          giveaway_id: entry.giveaway_id,
          created_at: entry.created_at,
          giveaway: giveawaysById.get(entry.giveaway_id) ?? null,
        })),
      });
    }

    return json({
      success: false,
      error: "Action tidak dikenal.",
      supported_actions: ["join", "my_entries"],
    }, 400);
  } catch (error) {
    console.error("wilsagi-giveaway-actions error:", error);
    return json({ success: false, error: "Terjadi kesalahan pada server." }, 500);
  }
});
