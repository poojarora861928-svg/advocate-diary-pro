// Admin: create advocate accounts, switch them on/off, reset passwords.
// Also the one-time "first admin" setup (only works while no admin exists).
import { adminClient, clerkEmailFor, cors, json, whoIsCalling } from "../_shared/common.ts";

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const body = await req.json() as Record<string, string | boolean>;
    const action = String(body.action || "");
    const admin = adminClient();

    if (action === "bootstrap") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (password.length < 8) return json({ error: "Use at least 8 characters for the password." }, 400);
      const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
      if ((count || 0) > 0) return json({ error: "Setup is already done. Please log in." }, 403);
      const { data: allowed } = await admin.from("admin_emails").select("email").eq("email", email).maybeSingle();
      if (!allowed) return json({ error: "This email is not the administrator email." }, 403);
      const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) throw error;
      return json({ ok: true });
    }

    const { role } = await whoIsCalling(req);
    if (role !== "admin") return json({ error: "Only the administrator can do this." }, 403);

    if (action === "create") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!emailOk(email)) return json({ error: "Enter a valid email." }, 400);
      if (password.length < 8) return json({ error: "Use at least 8 characters for the password." }, 400);
      if (email.endsWith("@clerk.advocatediarypro.app")) return json({ error: "Enter a valid email." }, 400);
      await admin.from("pending_accounts").upsert({
        email, role: "advocate", owner_id: null,
        name: String(body.name || "").trim(), firm_name: String(body.firm_name || "").trim(), phone: String(body.phone || "").trim(),
        must_change_password: true,
        plan: body.plan === "pro" ? "pro" : "normal",
      });
      const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) {
        await admin.from("pending_accounts").delete().eq("email", email);
        if (/already/i.test(error.message)) return json({ error: "An account with this email already exists." }, 400);
        throw error;
      }
      return json({ ok: true });
    }

    const id = String(body.id || "");
    const { data: target } = await admin.from("profiles").select("id, role, email").eq("id", id).maybeSingle();
    if (!target || target.role !== "advocate") return json({ error: "Advocate not found." }, 404);

    if (action === "set_active") {
      const active = body.active === true;
      // Switched-off accounts (and their clerk) lose access to all data at once — the database checks this on every request.
      await admin.from("profiles").update({ active }).eq("id", id);
      return json({ ok: true });
    }

    if (action === "reset_password") {
      const password = String(body.password || "");
      if (password.length < 8) return json({ error: "Use at least 8 characters for the password." }, 400);
      const { error } = await admin.auth.admin.updateUserById(id, { password });
      if (error) throw error;
      await admin.from("profiles").update({ must_change_password: true }).eq("id", id);
      return json({ ok: true });
    }

    if (action === "update") {
      const newEmail = String(body.email || target.email).trim().toLowerCase();
      const password = String(body.password || "");
      if (!emailOk(newEmail) || newEmail.endsWith("@clerk.advocatediarypro.app")) return json({ error: "Enter a valid email." }, 400);
      if (password && password.length < 8) return json({ error: "Use at least 8 characters for the password." }, 400);

      if (newEmail !== target.email) {
        const { data: taken } = await admin.from("profiles").select("id").eq("email", newEmail).maybeSingle();
        if (taken) return json({ error: "An account with this email already exists." }, 400);
        const { error } = await admin.auth.admin.updateUserById(id, { email: newEmail, email_confirm: true });
        if (error) return json({ error: /already/i.test(error.message) ? "An account with this email already exists." : error.message }, 400);
        // the clerk signs in with the advocate's email, so move the clerk login too
        const { data: clerk } = await admin.from("profiles").select("id").eq("owner_id", id).eq("role", "clerk");
        const clerkEmail = await clerkEmailFor(newEmail);
        for (const c of clerk || []) {
          await admin.auth.admin.updateUserById(c.id, { email: clerkEmail, email_confirm: true });
          await admin.from("profiles").update({ email: clerkEmail }).eq("id", c.id);
        }
      }
      if (password) {
        const { error } = await admin.auth.admin.updateUserById(id, { password });
        if (error) throw error;
      }
      await admin.from("profiles").update({
        email: newEmail,
        name: String(body.name || "").trim(), firm_name: String(body.firm_name || "").trim(), phone: String(body.phone || "").trim(),
        ...(body.plan === "pro" || body.plan === "normal" ? { plan: body.plan } : {}),
        ...(password ? { must_change_password: true } : {}),
      }).eq("id", id);
      return json({ ok: true });
    }

    if (action === "delete") {
      // removes the advocate, their clerk, all cases, history and AI key
      const clerkEmail = await clerkEmailFor(target.email);
      const { data: clerk } = await admin.from("profiles").select("id").eq("owner_id", id).eq("role", "clerk");
      for (const c of clerk || []) await admin.auth.admin.deleteUser(c.id);
      await admin.from("case_audit").delete().eq("owner_id", id);
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
      await admin.from("pending_accounts").delete().eq("email", clerkEmail);
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("admin-users", e);
    return json({ error: (e as Error).message || "Failed" }, 500);
  }
});
