import { useState } from "react";
import { Check, ChevronRight, ExternalLink, KeyRound, Loader2, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { callFn, useAuth } from "@/lib/auth";
import { useConfirm } from "@/lib/confirm";
import { PROVIDERS, providerName } from "@/lib/providers";
import { toast } from "sonner";

/** Choose an AI provider, follow the guide, paste the key, test, save. */
export default function AISetup() {
  const { ai, reload } = useAuth();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(!ai);
  const [pick, setPick] = useState<string>(ai?.provider || "");
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [key, setKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [tested, setTested] = useState(false);
  const [busy, setBusy] = useState("");
  const info = PROVIDERS.find((p) => p.id === pick);

  async function test() {
    setBusy("test"); setTested(false);
    try {
      const r = await callFn<{ models: string[]; recommended: string }>("ai-key", { action: "test", provider: pick, key });
      setModels(r.models); setModel(r.recommended); setTested(true);
      toast.success("The key works!");
    } catch (e) { toast.error((e as Error).message); }
    setBusy("");
  }

  async function save() {
    setBusy("save");
    try {
      await callFn("ai-key", { action: "save", provider: pick, key, model });
      await reload();
      toast.success("AI is on. Your key is saved securely.");
      setKey(""); setTested(false); setEditing(false);
    } catch (e) { toast.error((e as Error).message); }
    setBusy("");
  }

  async function loadModels() {
    setBusy("models");
    try {
      const r = await callFn<{ models: string[]; recommended: string }>("ai-key", { action: "models" });
      setModels(r.models); setModel(ai?.model || r.recommended);
    } catch (e) { toast.error((e as Error).message); }
    setBusy("");
  }

  async function changeModel(m: string) {
    setModel(m);
    try { await callFn("ai-key", { action: "set_model", model: m }); await reload(); toast.success("Model changed"); }
    catch (e) { toast.error((e as Error).message); }
  }

  async function remove() {
    if (!(await confirm({ title: "Remove your AI key?", message: "Ask AI, smart import and Data Cleanup will stop working until you add a key again.", confirmText: "Remove", danger: true }))) return;
    try { await callFn("ai-key", { action: "remove" }); await reload(); setEditing(true); setPick(""); toast.success("AI key removed"); }
    catch (e) { toast.error((e as Error).message); }
  }

  if (ai && !editing) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-primary-soft/60">
          <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center"><Check className="w-5 h-5" /></div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-ink">AI is on: {providerName(ai.provider)}</p>
            <p className="text-xs text-muted-foreground truncate">Key {ai.key_hint} · Model {ai.model}</p>
          </div>
        </div>
        <div className="space-y-1.5">
          <span className="label">Model</span>
          {models.length ? (
            <select className="input" value={model} onChange={(e) => changeModel(e.target.value)}>
              {models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          ) : (
            <button className="btn-outline btn-sm" onClick={loadModels} disabled={busy === "models"}>
              {busy === "models" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} Change model
            </button>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="btn-outline" onClick={() => { setEditing(true); setPick(ai.provider); }}><KeyRound className="w-4 h-4" /> Use a different key</button>
          <button className="btn-ghost text-destructive" onClick={remove}><Trash2 className="w-4 h-4" /> Remove key</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="label mb-2">1. Choose your AI</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PROVIDERS.map((p) => (
            <button key={p.id} type="button" onClick={() => { setPick(p.id); setTested(false); setModels([]); }}
              className={`text-left p-3 rounded-2xl border-2 transition ${pick === p.id ? "border-primary bg-primary-soft/50" : "border-transparent bg-muted hover:bg-secondary"}`}>
              <span className={`chip ${p.color}`}>{p.name}</span>
              <p className="text-[11px] text-muted-foreground mt-1.5 leading-tight">{p.company}</p>
            </button>
          ))}
        </div>
      </div>

      {info && (
        <>
          <div className="rounded-2xl border bg-background p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="label">2. Get your {info.name} key</p>
              <div className="flex bg-muted rounded-lg p-0.5 text-xs font-semibold">
                <button className={`px-2.5 py-1 rounded-md ${lang === "en" ? "bg-card shadow-soft" : ""}`} onClick={() => setLang("en")}>English</button>
                <button className={`px-2.5 py-1 rounded-md ${lang === "hi" ? "bg-card shadow-soft" : ""}`} onClick={() => setLang("hi")}>हिंदी</button>
              </div>
            </div>
            <p className="text-xs font-semibold text-accent bg-accent-soft rounded-lg px-3 py-2">{info.cost[lang]}</p>
            <ol className="space-y-2.5">
              {info.steps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-6 h-6 shrink-0 rounded-full bg-ink text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  <div className="text-sm pt-0.5">
                    <p>{s[lang]}</p>
                    {s.link && (
                      <a href={s.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary font-bold text-xs mt-1 hover:underline break-all">
                        {s.link.replace(/^https:\/\//, "")} <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {info.privacy && <p className="text-xs text-muted-foreground border-t pt-3">{info.privacy[lang]}</p>}
          </div>

          <div className="space-y-2">
            <p className="label">3. Paste your key</p>
            <div className="flex gap-2 flex-col sm:flex-row">
              <input className="input font-mono" type="password" autoComplete="off" spellCheck={false}
                placeholder={`Paste your ${info.name} key (${info.keyLooksLike})`} value={key}
                onChange={(e) => { setKey(e.target.value.trim()); setTested(false); }} />
              <button className="btn-outline shrink-0" onClick={test} disabled={key.length < 10 || !!busy}>
                {busy === "test" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Test key
              </button>
            </div>
          </div>

          {tested && (
            <div className="space-y-3 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <p className="text-sm font-bold text-emerald-700 flex items-center gap-1.5"><Check className="w-4 h-4" /> Key works. {models.length} models available.</p>
              <label className="block space-y-1.5">
                <span className="label">Model (the suggested one is fine)</span>
                <select className="input" value={model} onChange={(e) => setModel(e.target.value)}>
                  {models.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
              <button className="btn-primary" onClick={save} disabled={busy === "save"}>
                {busy === "save" ? <Loader2 className="w-4 h-4 animate-spin" /> : <ChevronRight className="w-4 h-4" />} Save and turn on AI
              </button>
            </div>
          )}
          <p className="text-xs text-muted-foreground flex gap-1.5"><ShieldCheck className="w-4 h-4 shrink-0 text-primary" /> Your key is stored encrypted and is never shown again, not even to you. AI costs are charged by your provider to your own account.</p>
          {ai && <button className="btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel, keep current key</button>}
        </>
      )}
    </div>
  );
}
