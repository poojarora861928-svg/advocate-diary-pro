import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useCases } from "@/lib/hooks";
import { useCaseActions } from "@/lib/useCaseActions";
import CaseFilters, { applyFilters, emptyFilters } from "@/components/CaseFilters";
import CaseList from "@/components/CaseList";
import Loading from "@/components/Loading";

export default function ViewCases() {
  const { data: all = [], isLoading } = useCases();
  const { role } = useAuth();
  const [f, setF] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const { build, modals } = useCaseActions();
  if (isLoading) return <Loading />;
  const active = all.filter((c) => c.status === "active");
  const list = applyFilters(active, f, role === "advocate").sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const per = 20;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const shown = list.slice((page - 1) * per, page * per);
  return (
    <div className="space-y-4">
      <h1 className="page-title">View Cases</h1>
      <CaseFilters cases={active} value={f} onChange={(v) => { setF(v); setPage(1); }} />
      <p className="text-sm text-muted-foreground">{list.length} active cases</p>
      <CaseList cases={shown} actions={(c) => build(c, ["date", "reserve", "declare", "missing", "edit", "trash"])} />
      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button className="btn-outline btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
          <button className="btn-outline btn-sm" disabled={page === pages} onClick={() => setPage(page + 1)}><ChevronRight className="w-4 h-4" /></button>
        </div>
      )}
      {modals}
    </div>
  );
}
