import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Eye } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { rowToCase, type CaseStatus } from "@/lib/cases";
import { formatDate } from "@/lib/dates";
import CaseList from "@/components/CaseList";
import CaseFilters, { applyFilters, emptyFilters } from "@/components/CaseFilters";
import Loading from "@/components/Loading";
import AdminRecovery from "@/components/AdminRecovery";

/** Admin: read-only view of one advocate's diary. */
export default function AdminCases() {
  const { id = "" } = useParams();
  const [f, setF] = useState(emptyFilters);
  const [status, setStatus] = useState<CaseStatus>("active");

  const { data: who } = useQuery({
    queryKey: ["adv", id],
    queryFn: async () => (await supabase.from("profiles").select("name, email, firm_name").eq("id", id).single()).data,
  });
  const { data: all = [], isLoading } = useQuery({
    queryKey: ["adv-cases", id],
    queryFn: async () => {
      const out: unknown[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from("cases").select("*").eq("owner_id", id).is("deleted_at", null).order("next_date").range(from, from + 999);
        if (error) throw error;
        out.push(...(data || []));
        if (!data || data.length < 1000) break;
      }
      return out.map(rowToCase);
    },
  });
  const byStatus = useMemo(() => all.filter((c) => c.status === status), [all, status]);
  if (isLoading) return <Loading />;
  const list = applyFilters(byStatus, f, true).slice(0, 300);
  const tabs: [CaseStatus, string][] = [["active", "Active"], ["reserved", "Reserved"], ["declared", "Decided"], ["missing", "Missing"]];

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3 flex-wrap">
      <div>
        <Link to="/admin" className="btn-ghost btn-sm -ml-2 mb-1"><ArrowLeft className="w-4 h-4" /> All advocates</Link>
        <h1 className="page-title">{who?.name || who?.email || "Advocate"}</h1>
        <p className="page-sub flex items-center gap-1.5"><Eye className="w-4 h-4" /> View only · {all.length} cases</p>
      </div>
      <button className="btn-primary" disabled={!all.length} onClick={async () => {
        const { exportCases } = await import("@/lib/excel");
        exportCases(all, who?.name || who?.email || "advocate");
        toast.success("Backup downloaded");
      }}><Download className="w-4 h-4" /> Download backup ({all.length} cases)</button>
      </div>
      <div className="flex gap-2 flex-wrap">
        {tabs.map(([s, label]) => (
          <button key={s} onClick={() => setStatus(s)} className={`chip py-1.5 px-3 ${status === s ? "bg-ink text-white" : "bg-muted text-ink"}`}>
            {label} ({all.filter((c) => c.status === s).length})
          </button>
        ))}
      </div>
      <CaseFilters cases={byStatus} value={f} onChange={setF} />
      {list.length === 0 ? <div className="card py-14 text-center text-muted-foreground">No cases</div> : (
        <CaseList cases={list} extraCols={[{ title: "Vakil", render: (c) => c.vakil || "—" }, ...(status !== "active" ? [{ title: "Last date", render: (c: (typeof list)[number]) => formatDate(c.nextDate) }] : [])]} />
      )}
      {byStatus.length > 300 && <p className="text-xs text-muted-foreground text-center">Showing first 300. Use search to narrow down.</p>}
      <AdminRecovery ownerId={id} name={who?.name || who?.email || "advocate"} />
    </div>
  );
}
