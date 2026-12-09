import { useMemo, useState } from "react";
import { Search, Users, Pencil } from "lucide-react";
import { useCases } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { smartSearch, type Case } from "@/lib/cases";
import { normalizeKey } from "@/lib/normalize";
import { formatDate } from "@/lib/dates";
import CaseList from "@/components/CaseList";
import CaseEditModal from "@/components/CaseEditModal";
import Loading from "@/components/Loading";

const statusTone: Record<string, string> = {
  active: "bg-secondary", reserved: "bg-amber-100 text-amber-700", declared: "bg-emerald-100 text-emerald-700", missing: "bg-orange-100 text-orange-700",
};

function Detail({ label, value, hi }: { label: string; value: string; hi?: boolean }) {
  return <div><p className="text-xs text-muted-foreground">{label}</p><p className={`text-sm font-medium ${hi ? "text-primary" : ""}`}>{value || "—"}</p></div>;
}

export default function SearchPage() {
  const { data: all = [], isLoading } = useCases();
  const { role } = useAuth();
  const isAdv = role === "advocate"; // Vakil names only in advocate mode
  const [mode, setMode] = useState<"any" | "vakil">("any");
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [picked, setPicked] = useState<Case | null>(null);
  const [editing, setEditing] = useState<Case | null>(null);

  const results = useMemo(() => {
    if (!submitted) return [];
    if (mode === "vakil") {
      const t = normalizeKey(submitted).split(" ").filter(Boolean);
      return all.filter((c) => { const v = normalizeKey(c.vakil); return v && t.every((x) => v.includes(x)); });
    }
    return smartSearch(all, submitted, isAdv);
  }, [all, submitted, mode, isAdv]);

  if (isLoading) return <Loading />;
  const current = picked ? all.find((c) => c.id === picked.id) || null : results.length === 1 ? results[0] : null;

  return (
    <div className="space-y-5 max-w-5xl">
      <h1 className="page-title">Search & Edit</h1>
      <div className="flex gap-2">
        <button className={mode === "any" ? "btn-primary" : "btn-outline"} onClick={() => { setMode("any"); setSubmitted(""); setPicked(null); }}><Search className="w-4 h-4" /> Any detail</button>
        {isAdv && <button className={mode === "vakil" ? "btn-primary" : "btn-outline"} onClick={() => { setMode("vakil"); setSubmitted(""); setPicked(null); }}><Users className="w-4 h-4" /> By Vakil</button>}
      </div>
      <p className="text-sm text-muted-foreground">
        {mode === "any" ? `Type any detail — party name, mobile, case no., file no.${isAdv ? ", vakil" : ""}. Add more words to narrow down.` : "Type the Vakil's name to see all their cases."}
      </p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setSubmitted(q); setPicked(null); }}>
        <input className="input flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder={mode === "any" ? "e.g. Sharma 9876, 123/2024" : "e.g. CM Gupta"} />
        <button className="btn-primary"><Search className="w-4 h-4" /> Find</button>
      </form>

      {submitted && results.length === 0 && <p className="text-muted-foreground">No case found.</p>}

      {current ? (
        <div className="card p-6 space-y-4">
          <div className="flex justify-between items-start gap-3 flex-wrap">
            <h3 className="text-lg font-semibold text-primary">{current.appellant} vs {current.respondent}</h3>
            <div className="flex gap-2">
              {results.length > 1 && <button className="btn-ghost btn-sm" onClick={() => setPicked(null)}>← Back to list</button>}
              {role === "advocate" && !current.deletedAt && <button className="btn-outline btn-sm" onClick={() => setEditing(current)}><Pencil className="w-3.5 h-3.5" /> Edit</button>}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Detail label="File No." value={current.officeId} />
            <Detail label="District" value={current.district} />
            <Detail label="Case Type" value={current.caseType} />
            <Detail label="Case No." value={current.idNumber} />
            {isAdv && <Detail label="Vakil" value={current.vakil} hi />}
            <Detail label="Mobile No." value={current.mobileNo} />
            <Detail label="Next Date" value={formatDate(current.nextDate)} />
            <div><p className="text-xs text-muted-foreground">Status</p><span className={`text-xs px-2 py-0.5 rounded-full ${statusTone[current.status]}`}>{current.status}</span></div>
            {current.reservedDate && <Detail label="Reserved On" value={formatDate(current.reservedDate)} />}
            {current.declaredDate && <Detail label="Decided On" value={formatDate(current.declaredDate)} />}
            <div className="sm:col-span-2"><Detail label="Remarks" value={current.remarks} /></div>
          </div>
          {current.dateHistory.length > 0 && (
            <div className="pt-3 border-t">
              <p className="text-xs text-muted-foreground mb-2">Past dates</p>
              <div className="flex flex-wrap gap-2">{current.dateHistory.map((d, i) => <span key={i} className="px-2 py-0.5 rounded-full bg-secondary text-xs">{formatDate(d.date)}</span>)}</div>
            </div>
          )}
        </div>
      ) : results.length > 1 && (
        <>
          <p className="text-sm font-medium">{results.length} matches — tap one to open</p>
          <CaseList cases={results.slice(0, 200)} extraCols={[
            ...(isAdv ? [{ title: "Vakil", render: (c: Case) => c.vakil }] : []),
            { title: "Status", render: (c) => <span className={`text-xs px-2 py-0.5 rounded-full ${statusTone[c.status]}`}>{c.status}</span> },
          ]} actions={(c) => [{ icon: Search, label: "Open", onClick: () => setPicked(c) }]} />
        </>
      )}
      {editing && <CaseEditModal c={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
