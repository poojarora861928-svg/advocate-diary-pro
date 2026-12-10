import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { toast } from "sonner";

export type Role = "admin" | "advocate" | "clerk";

export interface Profile {
  id: string;
  role: Role;
  owner_id: string | null;
  email: string;
  name: string;
  firm_name: string;
  phone: string;
  must_change_password: boolean;
  plan: "normal" | "pro";
}

export interface AISettings { provider: string; model: string; key_hint: string }

interface AuthState {
  loading: boolean;
  session: Session | null;
  role: Role | null;
  profile: Profile | null;      // the logged-in account
  owner: Profile | null;        // the advocate whose diary this is (same as profile for advocate)
  ai: AISettings | null;        // the advocate's AI provider (null = no key yet)
  isPro: boolean;               // Pro plan: Ask AI + AI Data Cleanup
  reload: () => Promise<void>;
  signOut: (everywhere?: boolean) => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);
const IDLE_MINUTES = 30;

/** Clerk login email is worked out from the advocate's email. */
export async function clerkEmailFor(advocateEmail: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(advocateEmail.trim().toLowerCase()));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `clerk-${hex.slice(0, 24)}@clerk.advocatediarypro.app`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [owner, setOwner] = useState<Profile | null>(null);
  const [ai, setAI] = useState<AISettings | null>(null);
  const idleTimer = useRef<number>();

  const clear = () => { setRole(null); setProfile(null); setOwner(null); setAI(null); };

  const signOut = useCallback(async (everywhere = false) => {
    await supabase.auth.signOut({ scope: everywhere ? "global" : "local" });
    clear();
  }, []);

  const load = useCallback(async (uid: string): Promise<Role | null> => {
    const { data: r } = await supabase.rpc("my_role");
    if (r !== "admin" && r !== "advocate" && r !== "clerk") return null;
    const { data: me } = await supabase.from("profiles").select("*").eq("id", uid).single();
    if (!me) return null;
    setProfile(me as Profile);
    setRole(r as Role);
    if (r === "admin") { setOwner(null); setAI(null); return r; }
    if (me.owner_id === me.id) setOwner(me as Profile);
    else {
      const { data: o } = await supabase.from("profiles").select("*").eq("id", me.owner_id).single();
      setOwner((o as Profile) || null);
    }
    const { data: s } = await supabase.from("ai_settings").select("provider, model, key_hint").maybeSingle();
    setAI((s as AISettings) || null);
    return r as Role;
  }, []);

  const resolve = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { clear(); setLoading(false); return; }
    const r = await load(s.user.id);
    if (!r) {
      toast.error("This account is switched off or not allowed. Please contact the administrator.");
      await supabase.auth.signOut();
      clear(); setLoading(false); return;
    }
    if (r === "advocate") supabase.rpc("purge_old_trash").then(() => undefined);
    setLoading(false);
  }, [load]);

  const reload = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) await load(data.session.user.id);
  }, [load]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // run outside the callback (calling Supabase inside it can freeze the login)
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(() => resolve(s), 0);
      else if (event === "TOKEN_REFRESHED") setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [resolve]);

  // Auto logout after inactivity
  useEffect(() => {
    if (!session) return;
    const reset = () => {
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => {
        toast.info("Logged out after 30 minutes of no use.");
        signOut();
      }, IDLE_MINUTES * 60 * 1000);
    };
    const events = ["mousemove", "keydown", "touchstart", "scroll", "click"];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      window.clearTimeout(idleTimer.current);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [session, signOut]);

  return (
    <Ctx.Provider value={{ loading, session, role, profile, owner, ai, isPro: owner?.plan === "pro", reload, signOut }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside provider");
  return v;
}

export function useIsAdvocate() {
  return useAuth().role === "advocate";
}

/** Call a server function and turn any failure into a readable message. */
export async function callFn<T = Record<string, unknown>>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === "function") { const j = await ctx.json(); if (j?.error) msg = j.error; }
    } catch { /* keep default */ }
    throw new Error(msg || "Something went wrong");
  }
  if (data && typeof data === "object" && "error" in data && (data as { error?: string }).error) throw new Error((data as { error: string }).error);
  return data as T;
}
