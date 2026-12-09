import { Search } from "lucide-react";
import type { Case } from "@/lib/cases";
import { useAuth } from "@/lib/auth";
import { dedupeByNormalized, equalsNormalized, normalizeKey } from "@/lib/normalize";

export interface FilterState { search: string; district: string; caseType: string; vakil: string }
export const emptyFilters: FilterState = { search: "", district: "", caseType: "", vakil: "" };

export function applyFilters(cases: Case[], f: FilterState, showVakil = true): Case[] {
  const q = normalizeKey(f.search);
  return cases.filter((c) => {
    const okSearch = !q || [c.officeId, c.appellant, c.respondent, showVakil ? c.vakil : "", c.idNumber, c.district, c.mobileNo]
      .some((v) => normalizeKey(v).includes(q));
    return okSearch
      && (!f.district || equalsNormalized(c.district, f.district))
      && (!f.caseType || equalsNormalized(c.caseType, f.caseType))
      && (!f.vakil || equalsNormalized(c.vakil, f.vakil));
  });
}

export default function CaseFilters({ cases, value, onChange }: { cases: Case[]; value: FilterState; onChange: (f: FilterState) => void }) {
  const sel = "input w-auto flex-1 min-w-[120px] md:flex-initial";
  const showVakil = useAuth().role === "advocate"; // Vakil names are hidden in clerk mode
  return (
    <div className="flex flex-wrap gap-2">
      <div className="relative w-full md:flex-1 md:min-w-[220px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input className="input pl-9" placeholder="Search by name, case no, mobile..." value={value.search}
          onChange={(e) => onChange({ ...value, search: e.target.value })} />
      </div>
      <select className={sel} value={value.district} onChange={(e) => onChange({ ...value, district: e.target.value })}>
        <option value="">All Districts</option>
        {dedupeByNormalized(cases.map((c) => c.district)).map((d) => <option key={d}>{d}</option>)}
      </select>
      <select className={sel} value={value.caseType} onChange={(e) => onChange({ ...value, caseType: e.target.value })}>
        <option value="">All Case Types</option>
        {dedupeByNormalized(cases.map((c) => c.caseType)).map((d) => <option key={d}>{d}</option>)}
      </select>
      {showVakil && <select className={sel} value={value.vakil} onChange={(e) => onChange({ ...value, vakil: e.target.value })}>
        <option value="">All Vakils</option>
        {dedupeByNormalized(cases.map((c) => c.vakil)).map((d) => <option key={d}>{d}</option>)}
      </select>}
    </div>
  );
}
