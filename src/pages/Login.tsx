import { useState } from "react";
import { ArrowRight, BookOpenCheck, CalendarCheck, KeyRound, Lock, Sparkles, UserCog } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { callFn, clerkEmailFor } from "@/lib/auth";
import { toast } from "sonner";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${light ? "bg-white/15" : "bg-primary"}`}>
        <BookOpenCheck className="w-5 h-5 text-white" />
      </div>
      <div className="leading-tight">
        <p className={`font-extrabold text-[15px] ${light ? "text-white" : "text-ink"}`}>Advocate Diary <span className="text-accent">Pro</span></p>
      </div>
    </div>
  );
}

export default function Login() {
  const setup = window.location.pathname === "/setup";
  const [mode, setMode] = useState<"advocate" | "clerk">("advocate");
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !pwd) return;
    setBusy(true);
    const loginEmail = mode === "clerk" ? await clerkEmailFor(email) : email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: pwd });
    setBusy(false);
    setPwd("");
    if (error) toast.error(mode === "clerk" ? "Wrong advocate email or clerk password" : "Wrong email or password");
  }

  async function firstSetup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await callFn("admin-users", { action: "bootstrap", email, password: pwd });
      await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pwd });
      window.history.replaceState(null, "", "/");
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr]">
      {/* Left: brand panel (computer only) */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-ink text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-primary/40 blur-3xl" />
        <div className="absolute -left-16 bottom-0 w-80 h-80 rounded-full bg-accent/25 blur-3xl" />
        <Logo light />
        <div className="relative space-y-6 max-w-md">
          <h1 className="text-4xl font-extrabold leading-tight">Your court diary,<br />organised in seconds.</h1>
          <div className="space-y-3 text-white/80">
            <p className="flex gap-3"><CalendarCheck className="w-5 h-5 text-accent shrink-0" /> Every hearing date, reserved and decided case in one place.</p>
            <p className="flex gap-3"><Sparkles className="w-5 h-5 text-accent shrink-0" /> Upload your old Excel in any format, and AI arranges it for you.</p>
            <p className="flex gap-3"><UserCog className="w-5 h-5 text-accent shrink-0" /> A separate clerk login with limited access.</p>
          </div>
        </div>
        <p className="relative text-xs text-white/50">Your data is private to your account.</p>
      </div>

      {/* Right: form */}
      <div className="flex items-center justify-center p-5">
        <div className="w-full max-w-sm space-y-7">
          <div className="lg:hidden"><Logo /></div>
          {setup ? (
            <form onSubmit={firstSetup} className="space-y-4">
              <div>
                <h2 className="text-2xl font-extrabold text-ink">First-time setup</h2>
                <p className="page-sub">Create the administrator password. This works only once.</p>
              </div>
              <input className="input" type="email" placeholder="Administrator email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <input className="input" type="password" placeholder="New password (min 8 characters)" value={pwd} onChange={(e) => setPwd(e.target.value)} />
              <button className="btn-primary w-full py-3" disabled={busy || !email || pwd.length < 8}><KeyRound className="w-4 h-4" /> Create admin login</button>
            </form>
          ) : (
            <form onSubmit={login} className="space-y-4">
              <div>
                <h2 className="text-2xl font-extrabold text-ink">Welcome back</h2>
                <p className="page-sub">Sign in to your case diary</p>
              </div>
              <div className="grid grid-cols-2 gap-1 bg-muted p-1 rounded-xl">
                {(["advocate", "clerk"] as const).map((m) => (
                  <button key={m} type="button" onClick={() => setMode(m)}
                    className={`btn ${mode === m ? "bg-card shadow-soft text-ink" : "text-muted-foreground"}`}>
                    {m === "advocate" ? "Advocate" : "Clerk"}
                  </button>
                ))}
              </div>
              <label className="block space-y-1.5">
                <span className="label">{mode === "clerk" ? "Your advocate's email" : "Email"}</span>
                <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label className="block space-y-1.5">
                <span className="label">{mode === "clerk" ? "Clerk password" : "Password"}</span>
                <input className="input" type="password" autoComplete="current-password" value={pwd} onChange={(e) => setPwd(e.target.value)} />
              </label>
              <button className="btn-primary w-full py-3" disabled={busy || !email || !pwd}>
                {busy ? "Signing in…" : <>Sign in <ArrowRight className="w-4 h-4" /></>}
              </button>
              <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Forgot your password? Contact the administrator.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
