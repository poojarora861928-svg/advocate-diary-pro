// Advocate sets (or changes) their clerk's password.
// The old clerk login is removed first, so a clerk already logged in is signed out.
import { adminClient, clerkEmailFor, cors, json, whoIsCalling } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { role, uid, email } = await whoIsCalling(req);
    if (role !== "advocate" || !uid) return json({ error: "Only the advocate can set the clerk password." }, 403);
    const { password, remove } = await req.json() as { password?: string; remove?: boolean };
    const admin = adminClient();

    const { data: old } = await admin.from("profiles").select("id").eq("owner_id", uid).eq("role", "clerk");
    for (const c of old || []) await admin.auth.admin.deleteUser(c.id);
    if (remove) return json({ ok: true });

    if (!password || password.length < 8) return json({ error: "Use at least 8 characters." }, 400);
    const clerkEmail = await clerkEmailFor(email);
    await admin.from("pending_accounts").upsert({ email: clerkEmail, role: "clerk", owner_id: uid, name: "Clerk" });
    const { error } = await admin.auth.admin.createUser({ email: clerkEmail, password, email_confirm: true });
    if (error) { await admin.from("pending_accounts").delete().eq("email", clerkEmail); throw error; }
    return json({ ok: true });
  } catch (e) {
    console.error("clerk-password", e);
    return json({ error: "Could not set the clerk password." }, 500);
  }
});
