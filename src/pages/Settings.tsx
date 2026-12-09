import { useEffect, useState } from "react";
import { Download, KeyRound, LogOut, Save, Sparkles, UserRound, Users, Lock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { callFn, useAuth } from "@/lib/auth";
import { useCases } from "@/lib/hooks";
import { useConfirm } from "@/lib/confirm";
import { exportCases } from "@/lib/excel";
import AISetup from "@/components/AISetup";
import { PasswordForm } from "./ChangePassword";
import { toast } from "sonner";

function Section({ id, icon: Icon, title, sub, children }: { id?: string; icon: typeof Save; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card p-5 md:p-6 scroll-mt-24">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></div>
        <div><h2 className="font-extrabold text-ink">{title}</h2>{sub && <p className="text-sm text-muted-foreground">{sub}</p>}</div>
      </div>
      {children}
    </section>
  );
}

export default function Settings() {
  const { profile, reload, signOut } = useAuth();
  const { data: cases = [] } = useCases();
  const confirm = useConfirm();
  const [p, setP] = useState({ name: "", firm_name: "", phone: "" });
  const [clerkPwd, setClerkPwd] = useState("");
  const [hasClerk, setHasClerk] = useState(false);
  const [busy, setBusy] = useState("");

  useEffect(() => { if (profile) setP({ name: profile.name, firm_name: profile.firm_name, phone: profile.phone }); }, [profile]);
  useEffect(() => {
    if (!profile) return;
    supabase.from("profiles").select("id").eq("owner_id", profile.id).eq("role", "clerk").then(({ data }) => setHasClerk(!!data?.length));
  }, [profile, busy]);
  useEffect(() => { if (window.location.hash === "#ai") setTimeout(() => document.getElementById("ai")?.scrollIntoView({ behavior: "smooth" }), 200); }, []);

  async function saveProfile() {
    setBusy("profile");
    const { error } = await supabase.rpc("update_my_profile", { p_name: p.name, p_firm: p.firm_name, p_phone: p.phone });
    setBusy("");
    if (error) toast.error(error.message); else { toast.success("Saved"); reload(); }
  }

  async function setClerk() {
    if (clerkPwd.length < 8) { toast.error("Use at least 8 characters"); return; }
    setBusy("clerk");
    try { await callFn("clerk-password", { password: clerkPwd }); toast.success("Clerk password set"); setClerkPwd(""); }
    catch (e) { toast.error((e as Error).message); }
    setBusy("");
  }

  async function removeClerk() {
    if (!(await confirm({ title: "Turn off clerk login?", message: "The clerk will be logged out and cannot sign in until you set a new password.", danger: true, confirmText: "Turn off" }))) return;
    setBusy("clerk");
    try { await callFn("clerk-password", { remove: true }); toast.success("Clerk login turned off"); }
    catch (e) { toast.error((e as Error).message); }
    setBusy("");
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div><h1 className="page-title">Settings</h1><p className="page-sub">{profile?.email}</p></div>

      <Section id="ai" icon={Sparkles} title="AI features" sub="Use your own AI key for Ask AI, smart Excel import and Data Cleanup.">
        <AISetup />
      </Section>

      <Section icon={UserRound} title="Your details" sub="Shown at the top of printed cause lists.">
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1.5"><span className="label">Name</span><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
          <label className="space-y-1.5"><span className="label">Phone</span><input className="input" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} /></label>
          <label className="space-y-1.5 sm:col-span-2"><span className="label">Firm / chamber name</span><input className="input" value={p.firm_name} onChange={(e) => setP({ ...p, firm_name: e.target.value })} /></label>
        </div>
        <button className="btn-primary mt-4" onClick={saveProfile} disabled={busy === "profile"}><Save className="w-4 h-4" /> Save</button>
      </Section>

      <Section icon={Users} title="Clerk login" sub={hasClerk ? "Clerk login is ON." : "Clerk login is OFF."}>
        <div className="text-sm text-muted-foreground space-y-2 mb-4">
          <p>Your clerk signs in on the <b>Clerk</b> tab with <b>your email</b> ({profile?.email}) and the clerk password you set here.</p>
          <p>A clerk can view cases (without Vakil names), set dates and mark reserved / decided / missing. A clerk cannot add, edit or delete cases, import, undo or open Settings.</p>
        </div>
        <div className="flex gap-2 flex-col sm:flex-row">
          <input className="input" type="password" autoComplete="new-password" placeholder={hasClerk ? "New clerk password (min 8)" : "Clerk password (min 8)"} value={clerkPwd} onChange={(e) => setClerkPwd(e.target.value)} />
          <button className="btn-primary shrink-0" onClick={setClerk} disabled={busy === "clerk" || clerkPwd.length < 8}><KeyRound className="w-4 h-4" /> {hasClerk ? "Change" : "Turn on"}</button>
        </div>
        {hasClerk && <button className="btn-ghost btn-sm text-destructive mt-3" onClick={removeClerk} disabled={busy === "clerk"}>Turn off clerk login</button>}
      </Section>

      <Section icon={Download} title="Backup" sub="Download all your cases as an Excel file. You can import it back later without losing past dates.">
        <button className="btn-outline" onClick={() => exportCases(cases)} disabled={!cases.length}><Download className="w-4 h-4" /> Download backup ({cases.length} cases)</button>
      </Section>

      <Section icon={Lock} title="Your password">
        <PasswordForm />
        <div className="border-t mt-5 pt-4">
          <button className="btn-outline" onClick={async () => { if (await confirm({ title: "Log out on every device?", message: "You will need to sign in again everywhere." })) signOut(true); }}>
            <LogOut className="w-4 h-4" /> Log out on all devices
          </button>
        </div>
      </Section>
    </div>
  );
}
