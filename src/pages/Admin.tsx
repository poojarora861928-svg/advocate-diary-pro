import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, Eye, KeyRound, MessageCircle, RotateCcw, Send, Loader2, MoreVertical, Pencil, Power, Search, Trash2, UserPlus, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { callFn } from "@/lib/auth";
import { useConfirm } from "@/lib/confirm";
import { formatDateTime } from "@/lib/dates";
import { providerName } from "@/lib/providers";
import Loading from "@/components/Loading";
import { toast } from "sonner";

export interface Advocate {
  id: string; email: string; name: string; firm_name: string; phone: string; active: boolean;
  created_at: string; cases: number; has_clerk: boolean; ai_provider: string | null; last_sign_in: string | null; plan: "normal" | "pro"; deleted_at: string | null;
}

/** Pro / Normal picker used when creating and editing an advocate. */
function PlanPicker({ value, onChange }: { value: "normal" | "pro"; onChange: (v: "normal" | "pro") => void }) {
  const opts = [
    { v: "normal" as const, title: "Normal", sub: "Diary, clerk, Excel import (no AI)" },
    { v: "pro" as const, title: "Pro", sub: "Normal + Ask AI, smart AI import, AI cleanup" },
  ];
  return (
    <div className="space-y-1.5">
      <span className="label">Plan *</span>
      <div className="grid grid-cols-2 gap-2">
        {opts.map((o) => (
          <button key={o.v} type="button" onClick={() => onChange(o.v)}
            className={`text-left p-3 rounded-xl border-2 transition ${value === o.v ? (o.v === "pro" ? "border-accent bg-accent-soft/60" : "border-primary bg-primary-soft/50") : "border-transparent bg-muted"}`}>
            <p className="font-bold text-ink text-sm">{o.title}</p>
            <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{o.sub}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

const strongPassword = () => {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const a = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(a, (n) => chars[n % chars.length]).join("");
};

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-3" onClick={onClose}>
      <div className="bg-card rounded-t-3xl sm:rounded-2xl p-6 w-full sm:max-w-md shadow-lift max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-extrabold text-ink">{title}</h3>
          <button className="btn-ghost p-1.5" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

const TOOLS = {
  normal: ["Case diary with hearing dates", "Today's list and cause list by date (print)", "Reserved, decided and missing cases", "Search, history & undo, trash", "Excel import", "Separate clerk login"],
  pro: ["Everything in Normal", "Ask AI about your cases (Hindi / English)", "Smart AI Excel import", "AI Data Cleanup"],
};

/** The login message the admin sends to an advocate. */
export function loginMessage(a: { name: string; email: string; plan: "normal" | "pro" }, password?: string) {
  const tools = a.plan === "pro" ? TOOLS.pro : TOOLS.normal;
  return [
    `Namaste ${a.name || ""}`.trim() + ",",
    "",
    "Your Advocate Diary Pro account:",
    `Website: ${window.location.origin}`,
    `Email (login ID): ${a.email}`,
    password ? `Temporary password: ${password}` : "Password: the one you set (ask me if you forgot it)",
    password ? "You will be asked to set your own password the first time you sign in." : "",
    "",
    `Your plan: ${a.plan === "pro" ? "PRO" : "Normal"}`,
    "Your tools:",
    ...tools.map((t) => `• ${t}`),
    "",
    "Clerk login: set a clerk password in Settings. Your clerk signs in on the Clerk tab with your email and that clerk password.",
  ].filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n");
}

function MessageBox({ text, phone, note }: { text: string; phone?: string; note?: string }) {
  const digits = (phone || "").replace(/\D/g, "");
  const wa = digits ? `https://wa.me/${digits.length === 10 ? "91" + digits : digits}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
  return (
    <div className="space-y-3">
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <pre className="bg-muted rounded-xl p-3 text-xs whitespace-pre-wrap font-body max-h-72 overflow-y-auto">{text}</pre>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-outline" onClick={() => { navigator.clipboard.writeText(text); toast.success("Copied"); }}><Copy className="w-4 h-4" /> Copy</button>
        <a className="btn-primary" href={wa} target="_blank" rel="noopener noreferrer"><Send className="w-4 h-4" /> WhatsApp</a>
      </div>
      <p className="text-[11px] text-muted-foreground">WhatsApp opens with the message ready. Nothing is sent until you press send there.</p>
    </div>
  );
}

function Credentials({ adv, password }: { adv: { name: string; email: string; plan: "normal" | "pro"; phone?: string }; password: string }) {
  return <MessageBox text={loginMessage(adv, password)} phone={adv.phone} note="Send this to the advocate. The temporary password is shown only now." />;
}

/** Generate the login message any time, optionally with a new temporary password. */
function LoginMessage({ adv, onReset }: { adv: Advocate; onReset: (pwd: string) => Promise<boolean> }) {
  const [pwd, setPwd] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-4">
      <MessageBox text={loginMessage(adv, pwd || undefined)} phone={adv.phone} />
      {!pwd && (
        <div className="border-t pt-3">
          <p className="text-xs text-muted-foreground mb-2">Forgot their password? Make a new temporary one and add it to the message. Their old password stops working.</p>
          <button className="btn-outline btn-sm" disabled={busy} onClick={async () => {
            const p = strongPassword(); setBusy(true);
            if (await onReset(p)) setPwd(p);
            setBusy(false);
          }}><KeyRound className="w-3.5 h-3.5" /> Add a new password to the message</button>
        </div>
      )}
    </div>
  );
}

type FormData = { name: string; email: string; phone: string; firm_name: string; password: string; plan: "normal" | "pro" };

/** The same form for "New advocate" and "Edit advocate". */
function AdvocateForm({ value, onChange, onSubmit, busy, editing }: {
  value: FormData; onChange: (v: FormData) => void; onSubmit: (e: React.FormEvent) => void; busy: boolean; editing?: { email: string };
}) {
  const set = (k: keyof FormData, v: string) => onChange({ ...value, [k]: v });
  const emailChanged = editing && value.email.trim().toLowerCase() !== editing.email;
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block space-y-1.5"><span className="label">Name *</span><input className="input" required value={value.name} onChange={(e) => set("name", e.target.value)} /></label>
      <label className="block space-y-1.5"><span className="label">Email (their login) *</span><input className="input" type="email" required value={value.email} onChange={(e) => set("email", e.target.value)} /></label>
      {emailChanged && <p className="text-xs text-accent font-semibold -mt-1">They (and their clerk) will sign in with this new email from now on.</p>}
      <label className="block space-y-1.5"><span className="label">Mobile</span><input className="input" value={value.phone} onChange={(e) => set("phone", e.target.value)} /></label>
      <label className="block space-y-1.5"><span className="label">Firm / chamber</span><input className="input" value={value.firm_name} onChange={(e) => set("firm_name", e.target.value)} /></label>
      <PlanPicker value={value.plan} onChange={(plan) => onChange({ ...value, plan })} />
      <label className="block space-y-1.5"><span className="label">{editing ? "New temporary password (leave empty to keep current)" : "Temporary password"}</span>
        <div className="flex gap-2">
          <input className="input font-mono" placeholder={editing ? "Keep current password" : ""} value={value.password} onChange={(e) => set("password", e.target.value)} />
          <button type="button" className="btn-outline shrink-0" onClick={() => set("password", strongPassword())}>New</button>
        </div>
      </label>
      <button className="btn-primary w-full py-3" disabled={busy || (!editing && value.password.length < 8) || (!!value.password && value.password.length < 8)}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : editing ? <Pencil className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />} {editing ? "Save changes" : "Create account"}
      </button>
    </form>
  );
}

export default function Admin() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const blank = () => ({ name: "", email: "", phone: "", firm_name: "", password: strongPassword(), plan: "normal" as "normal" | "pro" });
  const [form, setForm] = useState(blank);
  const [done, setDone] = useState<{ adv: { name: string; email: string; plan: "normal" | "pro"; phone?: string }; password: string } | null>(null);
  const [msgFor, setMsgFor] = useState<Advocate | null>(null);
  const [editing, setEditing] = useState<Advocate | null>(null);
  const [editForm, setEditForm] = useState<FormData>(blank());
  const [menu, setMenu] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: list = [], isLoading } = useQuery({
    queryKey: ["advocates"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_advocates");
      if (error) throw error;
      return data as Advocate[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["advocates"] });
  useEffect(() => { callFn("admin-users", { action: "purge" }).catch(() => undefined); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await callFn("admin-users", { action: "create", ...form });
      setDone({ adv: { name: form.name, email: form.email.trim().toLowerCase(), plan: form.plan, phone: form.phone }, password: form.password });
      setCreating(false);
      setForm(blank());
      refresh();
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }

  async function act(a: Advocate, action: string, extra: Record<string, unknown> = {}) {
    setMenu(null);
    try { await callFn("admin-users", { action, id: a.id, ...extra }); refresh(); return true; }
    catch (err) { toast.error((err as Error).message); return false; }
  }

  async function backup(a: Advocate) {
    setMenu(null);
    const out: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("cases").select("*").eq("owner_id", a.id).is("deleted_at", null).order("next_date").range(from, from + 999);
      if (error) { toast.error(error.message); return; }
      out.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    if (!out.length) { toast.info("This advocate has no cases yet"); return; }
    const [{ exportCases }, { rowToCase }] = await Promise.all([import("@/lib/excel"), import("@/lib/cases")]);
    exportCases(out.map(rowToCase), a.name || a.email);
    toast.success(`Backup downloaded (${out.length} cases)`);
  }

  async function toggle(a: Advocate) {
    const on = !a.active;
    if (!(await confirm({ title: on ? `Switch on ${a.name || a.email}?` : `Switch off ${a.name || a.email}?`,
      message: on ? "They and their clerk can sign in again. All their cases are still there." : "They and their clerk lose access at once. Their cases are kept, and you can switch them on again any time.",
      confirmText: on ? "Switch on" : "Switch off", danger: !on }))) return;
    if (await act(a, "set_active", { active: on })) toast.success(on ? "Switched on" : "Switched off");
  }

  async function resetPwd(a: Advocate) {
    if (!(await confirm({ title: `Reset password for ${a.name || a.email}?`, message: "A new temporary password will be made. They must set their own password when they next sign in." }))) return;
    const password = strongPassword();
    if (await act(a, "reset_password", { password })) setDone({ adv: a, password });
  }

  async function del(a: Advocate) {
    if (!(await confirm({ title: `Delete ${a.name || a.email}?`, message: `They and their clerk lose access at once. Their account and all ${a.cases} case(s) are kept for 30 days, and you can restore them from "Deleted accounts" during that time. After 30 days everything is removed for good.`, confirmText: "Delete", danger: true }))) return;
    if (await act(a, "delete")) toast.success("Deleted. Kept for 30 days.");
  }

  async function restoreAccount(a: Advocate) {
    if (await act(a, "restore")) toast.success(`${a.name || a.email} restored`);
  }

  function openEdit(a: Advocate) {
    setMenu(null);
    setEditing(a);
    setEditForm({ name: a.name, email: a.email, phone: a.phone, firm_name: a.firm_name, plan: a.plan, password: "" });
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    const ok = await act(editing, "update", { ...editForm });
    setBusy(false);
    if (!ok) return;
    toast.success("Saved");
    if (editForm.password) setDone({ adv: { name: editForm.name, email: editForm.email.trim().toLowerCase(), plan: editForm.plan, phone: editForm.phone }, password: editForm.password });
    setEditing(null);
  }

  if (isLoading) return <Loading />;
  const live = list.filter((a) => !a.deleted_at);
  const deleted = list.filter((a) => a.deleted_at);
  const shown = live.filter((a) => !q || `${a.name} ${a.email} ${a.firm_name} ${a.phone}`.toLowerCase().includes(q.toLowerCase()));
  const daysLeft = (d: string) => Math.max(0, 30 - Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
  const activeCount = live.filter((a) => a.active).length;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div><h1 className="page-title">Advocates</h1><p className="page-sub">{live.length} account(s) · {activeCount} switched on · {live.filter((a) => a.plan === "pro").length} Pro</p></div>
        <button className="btn-accent py-2.5" onClick={() => setCreating(true)}><UserPlus className="w-4 h-4" /> New advocate</button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input className="input pl-10" placeholder="Search name, email, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {shown.length === 0 ? <div className="card py-16 text-center text-muted-foreground">{live.length ? "No match" : "No advocates yet. Tap “New advocate” to create the first account."}</div> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {shown.map((a) => (
            <div key={a.id} className={`card p-5 relative ${a.active ? "" : "opacity-60"}`}>
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-primary-soft text-primary font-extrabold flex items-center justify-center">{(a.name || a.email)[0]?.toUpperCase()}</div>
                <button type="button" className="flex-1 min-w-0 text-left" onClick={() => openEdit(a)} title="Edit">
                  <p className="font-bold text-ink truncate hover:text-primary">{a.name || "—"} <Pencil className="inline w-3 h-3 text-muted-foreground" /></p>
                  <p className="text-xs text-muted-foreground truncate">{a.email}</p>
                  {a.firm_name && <p className="text-xs text-muted-foreground truncate">{a.firm_name}</p>}
                </button>
                <button className="btn-ghost p-1.5" onClick={() => setMenu(menu === a.id ? null : a.id)}><MoreVertical className="w-4 h-4" /></button>
                {menu === a.id && (
                  <div className="absolute right-4 top-12 z-10 card shadow-lift p-1.5 w-52 grid">
                    <button className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-muted text-sm" onClick={() => openEdit(a)}><Pencil className="w-4 h-4" /> Edit advocate</button>
                    <button className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-muted text-sm" onClick={() => { setMenu(null); setMsgFor(a); }}><MessageCircle className="w-4 h-4" /> Login message</button>
                    <button className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-muted text-sm" onClick={() => backup(a)}><Download className="w-4 h-4" /> Download backup</button>
                    <button className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-muted text-sm" onClick={() => resetPwd(a)}><KeyRound className="w-4 h-4" /> Reset password</button>
                    <button className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-muted text-sm text-destructive" onClick={() => { setMenu(null); del(a); }}><Trash2 className="w-4 h-4" /> Delete account</button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-4">
                <span className={`chip ${a.plan === "pro" ? "bg-accent text-white" : "bg-ink/80 text-white"}`}>{a.plan === "pro" ? "PRO" : "NORMAL"}</span>
                <span className={`chip ${a.active ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{a.active ? "On" : "Off"}</span>
                <span className="chip bg-muted text-ink">{a.cases} cases</span>
                <span className="chip bg-muted text-ink">{a.has_clerk ? "Clerk on" : "No clerk"}</span>
                <span className={`chip ${a.ai_provider ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground"}`}>{a.ai_provider ? `AI: ${providerName(a.ai_provider)}` : "No AI key"}</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">{a.phone && `${a.phone} · `}Last sign-in: {a.last_sign_in ? formatDateTime(a.last_sign_in) : "never"}</p>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <Link to={`/admin/${a.id}`} className="btn-outline btn-sm py-2"><Eye className="w-3.5 h-3.5" /> Open cases</Link>
                <button className="btn-outline btn-sm py-2 col-span-2 order-last" onClick={() => setMsgFor(a)}><MessageCircle className="w-3.5 h-3.5" /> Login message</button>
                <button className={`btn-sm py-2 btn ${a.active ? "bg-muted hover:bg-secondary" : "bg-primary text-white"}`} onClick={() => toggle(a)}><Power className="w-3.5 h-3.5" /> {a.active ? "Switch off" : "Switch on"}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {deleted.length > 0 && (
        <section className="space-y-3 pt-4">
          <div><h2 className="text-lg font-extrabold text-ink">Deleted accounts</h2><p className="page-sub">Kept for 30 days after deleting. Restore brings back the account, clerk and all cases.</p></div>
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {deleted.map((a) => (
              <div key={a.id} className="card p-5 border-dashed border-destructive/30">
                <p className="font-bold text-ink truncate">{a.name || a.email}</p>
                <p className="text-xs text-muted-foreground truncate">{a.email} · {a.cases} cases</p>
                <p className="text-xs font-semibold text-destructive mt-2">Removed for good in {daysLeft(a.deleted_at!)} day(s)</p>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  <button className="btn-primary btn-sm py-2" onClick={() => restoreAccount(a)}><RotateCcw className="w-3.5 h-3.5" /> Restore</button>
                  <Link to={`/admin/${a.id}`} className="btn-outline btn-sm py-2"><Eye className="w-3.5 h-3.5" /> Cases</Link>
                  <button className="btn-outline btn-sm py-2" onClick={() => backup(a)}><Download className="w-3.5 h-3.5" /> Excel</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {creating && (
        <Modal title="New advocate" onClose={() => setCreating(false)}>
          <AdvocateForm value={form} onChange={setForm} onSubmit={create} busy={busy} />
        </Modal>
      )}
      {done && <Modal title="Login details" onClose={() => setDone(null)}><Credentials {...done} /></Modal>}
      {msgFor && (
        <Modal title={`Login message for ${msgFor.name || msgFor.email}`} onClose={() => setMsgFor(null)}>
          <LoginMessage adv={msgFor} onReset={async (password) => { const ok = await act(msgFor, "reset_password", { password }); if (ok) toast.success("New temporary password set"); return ok; }} />
        </Modal>
      )}
      {editing && (
        <Modal title={`Edit ${editing.name || "advocate"}`} onClose={() => setEditing(null)}>
          <AdvocateForm value={editForm} onChange={setEditForm} onSubmit={saveEdit} busy={busy} editing={editing} />
        </Modal>
      )}
    </div>
  );
}
