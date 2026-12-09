import { useState } from "react";
import { KeyRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Logo } from "./Login";

/** Change own password. Shown on first login (forced) and from Settings. */
export function PasswordForm({ onDone }: { onDone?: () => void }) {
  const { reload } = useAuth();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (a.length < 8) { toast.error("Use at least 8 characters"); return; }
    if (a !== b) { toast.error("The two passwords do not match"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: a });
    if (error) { toast.error(/different|same/i.test(error.message) ? "Choose a password different from the old one" : error.message); setBusy(false); return; }
    await supabase.rpc("password_changed");
    await reload();
    setBusy(false); setA(""); setB("");
    toast.success("Password changed");
    onDone?.();
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <input className="input" type="password" autoComplete="new-password" placeholder="New password (min 8 characters)" value={a} onChange={(e) => setA(e.target.value)} />
      <input className="input" type="password" autoComplete="new-password" placeholder="Type it again" value={b} onChange={(e) => setB(e.target.value)} />
      <button className="btn-primary" disabled={busy || !a || !b}><KeyRound className="w-4 h-4" /> Save password</button>
    </form>
  );
}

export default function ChangePassword() {
  const { signOut } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full max-w-sm space-y-6">
        <Logo />
        <div>
          <h2 className="text-2xl font-extrabold text-ink">Set your own password</h2>
          <p className="page-sub">You signed in with a temporary password. Choose a new one that only you know.</p>
        </div>
        <PasswordForm />
        <button className="btn-ghost btn-sm" onClick={() => signOut()}>Log out</button>
      </div>
    </div>
  );
}
