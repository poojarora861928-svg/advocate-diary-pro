// Shared helpers for every server function.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

export type Role = "admin" | "advocate" | "clerk";

/** Database client acting AS the logged-in user (database rules apply), plus who they are. */
export async function whoIsCalling(req: Request): Promise<{ db: SupabaseClient; role: Role | null; owner: string | null; uid: string | null; email: string }> {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    auth: { persistSession: false },
  });
  const [{ data: role }, { data: owner }, { data: u }] = await Promise.all([db.rpc("my_role"), db.rpc("my_owner"), db.auth.getUser()]);
  const ok = role === "admin" || role === "advocate" || role === "clerk";
  return { db, role: ok ? role : null, owner: (owner as string) || null, uid: u?.user?.id || null, email: u?.user?.email || "" };
}

/** Full-power client. Only used for things normal users must never do directly. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
}

/** Clerk login email is worked out from the advocate's email (the clerk types the advocate's email + clerk password). */
export async function clerkEmailFor(advocateEmail: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(advocateEmail.trim().toLowerCase()));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `clerk-${hex.slice(0, 24)}@clerk.advocatediarypro.app`;
}

// ---------- Encryption of advocates' AI keys ----------
async function cryptoKey(): Promise<CryptoKey> {
  const secret = Deno.env.get("AI_KEY_SECRET") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ai-key-v1:" + secret));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function encrypt(text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cryptoKey(), new TextEncoder().encode(text)));
  return `${b64(iv)}.${b64(ct)}`;
}

export async function decrypt(cipher: string): Promise<string> {
  const [iv, ct] = cipher.split(".");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await cryptoKey(), unb64(ct));
  return new TextDecoder().decode(pt);
}

/** The advocate's saved AI provider, model and (decrypted) key. */
export async function loadAI(owner: string): Promise<{ provider: string; model: string; key: string } | null> {
  const admin = adminClient();
  const [{ data: s }, { data: k }] = await Promise.all([
    admin.from("ai_settings").select("provider, model").eq("owner_id", owner).maybeSingle(),
    admin.from("ai_secrets").select("cipher").eq("owner_id", owner).maybeSingle(),
  ]);
  if (!s || !k) return null;
  return { provider: s.provider, model: s.model, key: await decrypt(k.cipher) };
}
