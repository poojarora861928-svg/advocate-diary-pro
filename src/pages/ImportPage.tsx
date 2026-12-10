import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, FileSpreadsheet, Loader2, RotateCcw, Sparkles, Upload, Wand2 } from "lucide-react";
import { callFn, useAuth } from "@/lib/auth";
import { useAction, useCases } from "@/lib/hooks";
import { useConfirm } from "@/lib/confirm";
import { importRows } from "@/lib/cases";
import { formatDate } from "@/lib/dates";
import {
  FIELDS, colLetter, convert, guessPlan, readWorkbook, sampleForAI, sanitizePlans,
  type DateOrder, type Field, type Sheet, type SheetPlan,
} from "@/lib/smartImport";
import { toast } from "sonner";

type Step = "pick" | "reading" | "map" | "saving" | "done";

export default function ImportPage() {
  const { ai: hasKey, isPro } = useAuth();
  const ai = isPro && hasKey;
  const { data: existing = [] } = useCases();
  const action = useAction();
  const confirm = useConfirm();
  const file = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("pick");
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [plans, setPlans] = useState<SheetPlan[]>([]);
  const [byAI, setByAI] = useState(false);
  const [aiError, setAiError] = useState("");
  const [tab, setTab] = useState(0);
  const [includeDup, setIncludeDup] = useState(false);
  const [progress, setProgress] = useState(0);
  const [imported, setImported] = useState(0);
  const [drag, setDrag] = useState(false);

  const result = useMemo(() => (sheets.length ? convert(sheets, plans, existing) : null), [sheets, plans, existing]);
  const toSave = result ? (includeDup ? [...result.rows, ...result.duplicates] : result.rows) : [];

  async function arrangeWithAI(ss: Sheet[]) {
    setAiError("");
    try {
      const res = await callFn<{ sheets: unknown[] }>("smart-import", { sheets: sampleForAI(ss) });
      const p = sanitizePlans(ss, res.sheets || []);
      setPlans(p); setByAI(true);
      setTab(Math.max(0, p.findIndex((x) => x.use)));
    } catch (e) {
      const msg = (e as Error).message === "NO_KEY" ? "No AI key saved yet." : (e as Error).message;
      setAiError(msg);
      setPlans(ss.map(guessPlan)); setByAI(false);
    }
  }

  async function onFile(f: File) {
    if (f.size > 15 * 1024 * 1024) { toast.error("This file is too big (over 15 MB)."); return; }
    setFileName(f.name); setStep("reading");
    try {
      const ss = await readWorkbook(f);
      if (!ss.length) { toast.error("This file has no data."); setStep("pick"); return; }
      setSheets(ss);
      if (ai) await arrangeWithAI(ss);
      else { const p = ss.map(guessPlan); setPlans(p); setByAI(false); setTab(Math.max(0, p.findIndex((x) => x.use))); }
      setStep("map");
    } catch (e) {
      console.error(e);
      toast.error("Could not open this file. Save it as .xlsx or .csv and try again.");
      setStep("pick");
    }
  }

  function setPlan(i: number, patch: Partial<SheetPlan>) {
    setPlans((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  }
  function setCol(i: number, field: Field, value: string) {
    const c = value === "" ? null : Number(value);
    setPlans((ps) => ps.map((p, j) => {
      if (j !== i) return p;
      const columns = { ...p.columns };
      // a column can only feed one field
      if (c !== null) for (const k of Object.keys(columns) as Field[]) if (columns[k] === c && k !== "record_id" && k !== "history") columns[k] = null;
      columns[field] = c;
      return { ...p, columns, extra_to_remarks: p.extra_to_remarks.filter((x) => x !== c) };
    }));
  }

  async function save() {
    if (!toSave.length) return;
    if (!(await confirm({ title: `Import ${toSave.length} case(s)?`, message: "You can undo the whole import in one step from History & Undo.", confirmText: "Import now" }))) return;
    setStep("saving"); setProgress(0);
    try {
      const n = await action.mutateAsync(() => importRows(toSave, setProgress)) as number;
      setImported(n); setStep("done");
    } catch { setStep("map"); }
  }

  function reset() { setStep("pick"); setSheets([]); setPlans([]); setFileName(""); setAiError(""); setIncludeDup(false); }

  // ---------- screens ----------
  if (step === "pick" || step === "reading") {
    return (
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="page-title">Import from Excel</h1>
          <p className="page-sub">Upload your case list in any layout, English or Hindi. You'll check everything before it's saved.</p>
        </div>
        <button
          onClick={() => file.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); }}
          disabled={step === "reading"}
          className={`w-full card border-2 border-dashed p-10 md:p-14 flex flex-col items-center gap-4 text-center transition ${drag ? "border-primary bg-primary-soft" : "border-primary/25 hover:bg-primary-soft/40"}`}>
          {step === "reading" ? (
            <>
              <Loader2 className="w-10 h-10 text-primary animate-spin" />
              <p className="font-bold text-ink">{ai ? "AI is reading your file…" : "Reading your file…"}</p>
              <p className="text-sm text-muted-foreground">{fileName}</p>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-2xl bg-primary-soft text-primary flex items-center justify-center"><Upload className="w-7 h-7" /></div>
              <div>
                <p className="font-bold text-ink text-lg">Tap to choose a file</p>
                <p className="text-sm text-muted-foreground">or drag it here · .xlsx, .xls, .csv</p>
              </div>
            </>
          )}
        </button>
        <input ref={file} type="file" accept=".xlsx,.xls,.csv,.ods" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
        <div className={`card p-4 flex gap-3 ${ai ? "" : "bg-accent-soft/40"}`}>
          <Sparkles className={`w-5 h-5 shrink-0 ${ai ? "text-primary" : "text-accent"}`} />
          <p className="text-sm">
            {ai ? <>AI is on. It looks at the first rows of each sheet to work out which column is what. Only those rows are sent to your AI provider; the full file stays here.</>
              : isPro ? <>Without an AI key, the app matches columns by their headings and you can fix the rest yourself. <Link to="/settings#ai" className="font-bold text-accent underline">Add your AI key</Link> to have messy files arranged for you.</>
              : <>The app matches columns by their headings, and you choose the rest yourself before saving. Smart AI import comes with the Pro plan.</>}
          </p>
        </div>
      </div>
    );
  }

  if (step === "saving" || step === "done") {
    return (
      <div className="max-w-md mx-auto card p-8 text-center space-y-4 mt-6">
        {step === "saving" ? (
          <>
            <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto" />
            <p className="font-bold text-ink">Saving {progress} of {toSave.length}…</p>
            <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${(progress / Math.max(1, toSave.length)) * 100}%` }} /></div>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto"><Check className="w-7 h-7" /></div>
            <p className="text-xl font-extrabold text-ink">{imported} case(s) imported</p>
            <p className="text-sm text-muted-foreground">Made a mistake? You can undo the whole import in one step from History & Undo.</p>
            <div className="flex gap-2 justify-center flex-wrap">
              <Link to="/cases" className="btn-primary">View cases</Link>
              <Link to="/history" className="btn-outline"><RotateCcw className="w-4 h-4" /> History & Undo</Link>
              <button className="btn-ghost" onClick={reset}>Import another file</button>
            </div>
          </>
        )}
      </div>
    );
  }

  // step === "map"
  const p = plans[tab];
  const s = sheets[tab];
  const headerCells = p?.header_row ? s.text[p.header_row - 1] || [] : [];
  const colName = (c: number) => `${colLetter(c)}${headerCells[c]?.trim() ? ` · ${headerCells[c].trim().slice(0, 28)}` : ` · e.g. ${(s.text[(p?.first_data_row || 1) - 1]?.[c] || "").slice(0, 20) || "empty"}`}`;
  const preview = result ? [...result.rows, ...(includeDup ? result.duplicates : [])].slice(0, 30) : [];
  const usedSheets = plans.filter((x) => x.use).length;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <button className="btn-ghost btn-sm -ml-2 mb-1" onClick={reset}><ArrowLeft className="w-4 h-4" /> Choose another file</button>
          <h1 className="page-title">Check before importing</h1>
          <p className="page-sub flex items-center gap-1.5"><FileSpreadsheet className="w-4 h-4" /> {fileName}</p>
        </div>
        <button className="btn-primary py-3 px-5" onClick={save} disabled={!toSave.length || action.isPending}>
          <Check className="w-4 h-4" /> Import {toSave.length} case(s)
        </button>
      </div>

      {byAI ? (
        <div className="card p-4 flex gap-3 bg-primary-soft/50 border-primary/20">
          <Sparkles className="w-5 h-5 text-primary shrink-0" />
          <p className="text-sm">AI has arranged your file. Check the columns below and change any that look wrong. The preview updates as you change them.</p>
        </div>
      ) : (
        <div className="card p-4 flex gap-3 bg-accent-soft/40 border-accent/20">
          <AlertTriangle className="w-5 h-5 text-accent shrink-0" />
          <div className="text-sm flex-1">
            {aiError ? <p><b>AI could not arrange this file:</b> {aiError}</p> : <p>Columns were matched by their headings.</p>}
            <p className="text-muted-foreground">Choose the right column for each item below.</p>
          </div>
          {ai && <button className="btn-outline btn-sm self-start" onClick={async () => { setStep("reading"); await arrangeWithAI(sheets); setStep("map"); }}><Wand2 className="w-3.5 h-3.5" /> Try AI again</button>}
        </div>
      )}

      {/* Summary */}
      {result && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="card p-4"><p className="text-2xl font-extrabold text-primary">{result.rows.length}</p><p className="text-xs font-semibold text-muted-foreground">New cases ready</p></div>
          <div className="card p-4"><p className="text-2xl font-extrabold text-ink">{result.duplicates.length}</p><p className="text-xs font-semibold text-muted-foreground">Already in diary / repeated</p></div>
          <div className="card p-4"><p className="text-2xl font-extrabold text-ink">{result.noDate}</p><p className="text-xs font-semibold text-muted-foreground">Without a next date</p></div>
          <div className="card p-4"><p className="text-2xl font-extrabold text-ink">{result.skippedEmpty}</p><p className="text-xs font-semibold text-muted-foreground">Rows skipped (no case)</p></div>
        </div>
      )}
      {result && result.duplicates.length > 0 && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="w-4 h-4 accent-[hsl(var(--primary))]" checked={includeDup} onChange={(e) => setIncludeDup(e.target.checked)} />
          Also import the {result.duplicates.length} case(s) that look already in the diary (same case no. and appellant)
        </label>
      )}

      {/* Sheet tabs */}
      {sheets.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {sheets.map((sh, i) => (
            <button key={sh.name} onClick={() => setTab(i)} className={`chip py-1.5 px-3 shrink-0 ${i === tab ? "bg-ink text-white" : "bg-muted text-ink"}`}>
              {sh.name} {plans[i]?.use ? "✓" : "· skipped"}
            </button>
          ))}
          <span className="text-xs text-muted-foreground self-center shrink-0">{usedSheets} of {sheets.length} sheets used</span>
        </div>
      )}

      {p && (
        <div className="grid lg:grid-cols-[360px_1fr] gap-5 items-start">
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-bold text-ink">Sheet "{s.name}"</p>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="w-4 h-4" checked={p.use} onChange={(e) => setPlan(tab, { use: e.target.checked })} /> Use
              </label>
            </div>
            {p.note && <p className="text-xs text-muted-foreground bg-muted rounded-lg p-2">{p.note}</p>}
            {p.use && (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1"><span className="label">Heading row</span>
                    <input className="input py-2" type="number" min={0} max={s.raw.length} value={p.header_row}
                      onChange={(e) => { const v = Math.max(0, Number(e.target.value) || 0); setPlan(tab, { header_row: v, first_data_row: Math.max(p.first_data_row, v + 1) }); }} />
                  </label>
                  <label className="space-y-1"><span className="label">Cases start</span>
                    <input className="input py-2" type="number" min={1} max={s.raw.length} value={p.first_data_row} onChange={(e) => setPlan(tab, { first_data_row: Math.max(1, Number(e.target.value) || 1) })} />
                  </label>
                  <label className="space-y-1"><span className="label">Dates as</span>
                    <select className="input py-2" value={p.date_order} onChange={(e) => setPlan(tab, { date_order: e.target.value as DateOrder })}>
                      <option value="DMY">DD/MM</option><option value="MDY">MM/DD</option><option value="YMD">YYYY-MM</option>
                    </select>
                  </label>
                </div>
                <div className="space-y-2.5">
                  {FIELDS.map((f) => (
                    <label key={f.key} className="grid grid-cols-[130px_1fr] items-center gap-2">
                      <span className="text-xs font-semibold text-ink">{f.label}</span>
                      <select className={`input py-1.5 text-xs ${p.columns[f.key] != null ? "border-primary/40 bg-primary-soft/30" : ""}`}
                        value={p.columns[f.key] ?? ""} onChange={(e) => setCol(tab, f.key, e.target.value)}>
                        <option value="">— not in file —</option>
                        {Array.from({ length: s.width }, (_, c) => <option key={c} value={c}>{colName(c)}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="space-y-1"><span className="label">District for all rows</span>
                    <input className="input py-2 text-xs" placeholder="optional" value={p.constants.district || ""} onChange={(e) => setPlan(tab, { constants: { ...p.constants, district: e.target.value } })} />
                  </label>
                  <label className="space-y-1"><span className="label">Case type for all</span>
                    <input className="input py-2 text-xs" placeholder="optional" value={p.constants.case_type || ""} onChange={(e) => setPlan(tab, { constants: { ...p.constants, case_type: e.target.value } })} />
                  </label>
                </div>
                {(() => {
                  const used = new Set(Object.values(p.columns).filter((x) => x != null));
                  const free = Array.from({ length: s.width }, (_, c) => c).filter((c) => !used.has(c));
                  if (!free.length) return null;
                  return (
                    <div className="space-y-1.5">
                      <span className="label">Add these columns to Remarks</span>
                      <div className="flex flex-wrap gap-1.5">
                        {free.map((c) => {
                          const on = p.extra_to_remarks.includes(c);
                          return (
                            <button key={c} type="button" className={`chip py-1 ${on ? "bg-primary text-white" : "bg-muted text-ink"}`}
                              onClick={() => setPlan(tab, { extra_to_remarks: on ? p.extra_to_remarks.filter((x) => x !== c) : [...p.extra_to_remarks, c] })}>
                              {colName(c)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>

          <div className="space-y-2 min-w-0">
            <p className="text-sm font-bold text-ink">Preview <span className="font-normal text-muted-foreground">(first {preview.length} of {toSave.length} from all sheets)</span></p>
            <div className="card overflow-x-auto">
              <table className="case-table">
                <thead><tr><th>Next Date</th><th>Appellant</th><th>Respondent</th><th>Case No.</th><th>Type</th><th>District</th><th>Vakil</th><th>Mobile</th><th>Status</th><th>Remarks</th></tr></thead>
                <tbody>
                  {preview.map((r, i) => (
                    <tr key={i}>
                      <td className="whitespace-nowrap font-semibold text-primary">{r.next_date ? formatDate(String(r.next_date)) : <span className="text-orange-600">—</span>}</td>
                      <td>{String(r.appellant || "")}</td><td>{String(r.respondent || "")}</td><td className="whitespace-nowrap">{String(r.id_number || "")}</td>
                      <td>{String(r.case_type || "")}</td><td>{String(r.district || "")}</td><td>{String(r.vakil || "")}</td><td>{String(r.mobile_no || "")}</td>
                      <td>{String(r.status)}</td><td className="text-xs text-muted-foreground max-w-[240px] truncate" title={String(r.remarks || "")}>{String(r.remarks || "")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!preview.length && <p className="text-center text-sm text-muted-foreground py-10">No cases found with these settings. Choose the Appellant or Case No. column.</p>}
            </div>
            <details className="card p-4">
              <summary className="text-sm font-semibold cursor-pointer">See the original sheet (first 15 rows)</summary>
              <div className="overflow-x-auto mt-3">
                <table className="text-xs">
                  <thead><tr><th className="px-2 text-muted-foreground">#</th>{Array.from({ length: s.width }, (_, c) => <th key={c} className="px-2 text-muted-foreground">{colLetter(c)}</th>)}</tr></thead>
                  <tbody>
                    {s.text.slice(0, 15).map((r, i) => (
                      <tr key={i} className={i + 1 === p.header_row ? "bg-primary-soft font-semibold" : ""}>
                        <td className="px-2 text-muted-foreground">{i + 1}</td>
                        {Array.from({ length: s.width }, (_, c) => <td key={c} className="px-2 py-1 border-t whitespace-nowrap max-w-[180px] truncate">{r[c] || ""}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </div>
      )}
    </div>
  );
}
