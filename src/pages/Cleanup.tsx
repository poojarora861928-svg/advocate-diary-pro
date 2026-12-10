import { useState } from "react";
import { Wrench, Search, Trash2, Sparkles, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { callFn, useAuth } from "@/lib/auth";
import { useCases, useAction } from "@/lib/hooks";
import { useConfirm } from "@/lib/confirm";
import { bulkApply } from "@/lib/cases";
import { equalsNormalized } from "@/lib/normalize";
import { toast } from "sonner";

type Field = "district" | "vakil";
interface Change { field: Field; from: string; to: string; ids: string[] }

async function aiGroups(field: Field, values: string[]): Promise<{ canonical: string; variants: string[] }[]> {
  try {
    const data = await callFn<{ groups?: { canonical: string; variants: string[] }[] }>("cleanup-suggest", { field, values });
    return data?.groups || [];
  } catch (e) {
    throw new Error((e as Error).message === "NO_KEY" ? "Add your AI key in Settings to use AI suggestions." : (e as Error).message);
  }
}

export default function Cleanup() {
  const { data: all = [] } = useCases();
  const { ai: hasKey, isPro } = useAuth();
  const ai = hasKey && isPro;
  const action = useAction();
  const confirm = useConfirm();
  const [changes, setChanges] = useState<Change[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [mField, setMField] = useState<Field>("district");
  const [mMode, setMMode] = useState<"ai" | "smart" | "exact">("smart");
  const [mFrom, setMFrom] = useState("");
  const [mTo, setMTo] = useState("");

  async function preview() {
    setScanning(true);
    try {
      const out: Change[] = [];
      for (const field of ["district", "vakil"] as Field[]) {
        const get = (c: (typeof all)[number]) => (field === "district" ? c.district : c.vakil).trim();
        const values = Array.from(new Set(all.map(get).filter(Boolean)));
        const groups = await aiGroups(field, values);
        const canon = new Map<string, string>();
        groups.forEach((g) => g.variants.forEach((v) => canon.set(v, g.canonical)));
        const map = new Map<string, Change>();
        for (const c of all) {
          const raw = get(c);
          const to = canon.get(raw);
          if (!raw || !to || to === raw) continue;
          const key = `${raw}→${to}`;
          const ch = map.get(key) || { field, from: raw, to, ids: [] };
          ch.ids.push(c.id);
          map.set(key, ch);
        }
        out.push(...map.values());
      }
      out.sort((a, b) => b.ids.length - a.ids.length);
      setChanges(out);
      toast.success(out.length ? `${out.length} suggestion(s). Edit or remove any before applying.` : "Data is already clean");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setScanning(false);
    }
  }

  async function apply() {
    const valid = (changes || []).filter((c) => c.to.trim() && c.to.trim() !== c.from);
    const rows = valid.reduce((s, c) => s + c.ids.length, 0);
    if (!valid.length) return;
    if (!(await confirm({ title: `Apply ${valid.length} change(s) to ${rows} case(s)?`, message: "This can be undone in one step from History & Undo." }))) return;
    const n = await action.mutateAsync(() => bulkApply(valid.map((c) => ({ field: c.field, ids: c.ids, value: c.to.trim() })))) as number;
    toast.success(`Updated ${n} case(s)`);
    setChanges(null);
  }

  async function manual() {
    const from = mFrom.trim(), to = mTo.trim();
    if (!from || !to || from === to) return;
    const get = (c: (typeof all)[number]) => (mField === "district" ? c.district : c.vakil).trim();
    let variants = new Set<string>([from]);
    if (mMode === "ai") {
      const values = Array.from(new Set(all.map(get).filter(Boolean)));
      if (!values.includes(from)) values.push(from);
      const g = (await aiGroups(mField, values)).find((x) => x.variants.some((v) => v.toLowerCase() === from.toLowerCase()));
      if (g) variants = new Set(g.variants);
    }
    const ids = all.filter((c) => {
      const v = get(c);
      return mMode === "exact" ? v === from : mMode === "smart" ? equalsNormalized(v, from) : variants.has(v);
    }).map((c) => c.id);
    if (!ids.length) { toast.error(`No cases with "${from}"`); return; }
    const msg = mMode === "ai" ? `Variants found:\n${[...variants].map((v) => `• ${v}`).join("\n")}` : undefined;
    if (!(await confirm({ title: `Change ${ids.length} case(s) to "${to}"?`, message: msg }))) return;
    const n = await action.mutateAsync(() => bulkApply([{ field: mField, ids, value: to }])) as number;
    toast.success(`Updated ${n} case(s)`);
    setMFrom(""); setMTo("");
  }

  const section = (field: Field, title: string) => {
    const items = (changes || []).map((c, i) => ({ c, i })).filter(({ c }) => c.field === field);
    if (!items.length) return null;
    return (
      <div className="card p-4">
        <h3 className="font-semibold mb-2">{title}</h3>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-muted-foreground border-b"><th className="py-2">From</th><th>To (editable)</th><th className="text-right">Cases</th><th /></tr></thead>
          <tbody>
            {items.map(({ c, i }) => (
              <tr key={i} className="border-b last:border-0">
                <td className="py-2 pr-3"><code className="text-xs">{c.from}</code></td>
                <td className="pr-3"><input className="input py-1 text-xs" value={c.to} onChange={(e) => setChanges((p) => p!.map((x, j) => j === i ? { ...x, to: e.target.value } : x))} /></td>
                <td className="text-right font-medium">{c.ids.length}</td>
                <td><button className="btn-ghost btn-sm" title="Skip" onClick={() => setChanges((p) => p!.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="page-title">Data Cleanup</h1>
        <p className="text-sm text-muted-foreground">Fix different spellings of the same District or Vakil. Preview first; nothing changes until you press Apply.</p>
      </div>
      {!isPro ? <div className="card p-4 text-sm bg-accent-soft/40">AI suggestions come with the Pro plan. Contact the administrator to upgrade. Manual change below works on every plan.</div>
        : !hasKey && <div className="card p-4 text-sm bg-accent-soft/40">AI suggestions need your own AI key. <Link to="/settings#ai" className="font-bold text-accent underline">Add it in Settings</Link>. Manual change below works without AI.</div>}
      <div className="flex gap-2 flex-wrap">
        <button className="btn-primary" onClick={preview} disabled={scanning || !ai}><Search className="w-4 h-4" /> {scanning ? "Scanning…" : "Preview Changes"}</button>
        {changes && changes.length > 0 && <button className="btn-primary" onClick={apply} disabled={action.isPending}><Wrench className="w-4 h-4" /> Apply changes</button>}
      </div>
      {section("district", "District changes")}
      {section("vakil", "Vakil changes")}

      <div className="card p-4 space-y-3">
        <h3 className="font-semibold">Manual change</h3>
        <div className="grid md:grid-cols-2 gap-3">
          <label className="text-sm">Field
            <select className="input mt-1" value={mField} onChange={(e) => setMField(e.target.value as Field)}><option value="district">District</option><option value="vakil">Vakil</option></select>
          </label>
          <label className="text-sm">Match
            <select className="input mt-1" value={mMode} onChange={(e) => setMMode(e.target.value as typeof mMode)}>
              <option value="smart">Ignore capitals / spaces / dots</option>
              {ai && <option value="ai">AI — also find typos</option>}
              <option value="exact">Exact text only</option>
            </select>
          </label>
        </div>
        <div className="grid md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
          <label className="text-sm">From<input className="input mt-1" value={mFrom} onChange={(e) => setMFrom(e.target.value)} /></label>
          <ArrowRight className="hidden md:block w-5 h-5 mb-2 text-muted-foreground" />
          <label className="text-sm">To<input className="input mt-1" value={mTo} onChange={(e) => setMTo(e.target.value)} /></label>
        </div>
        <button className="btn-primary" onClick={manual} disabled={!mFrom.trim() || !mTo.trim() || action.isPending}>
          {mMode === "ai" ? <Sparkles className="w-4 h-4" /> : <Wrench className="w-4 h-4" />} Change now
        </button>
      </div>
    </div>
  );
}
