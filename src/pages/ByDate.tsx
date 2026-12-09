import { useState } from "react";
import { Calendar, Printer } from "lucide-react";
import { useCases } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { useCaseActions } from "@/lib/useCaseActions";
import { formatDate, todayIST } from "@/lib/dates";
import CaseFilters, { applyFilters, emptyFilters } from "@/components/CaseFilters";
import CaseList from "@/components/CaseList";
import DateInput from "@/components/DateInput";
import Loading from "@/components/Loading";

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));

export default function ByDate() {
  const { data: all = [], isLoading } = useCases();
  const { role, owner } = useAuth();
  const [date, setDate] = useState(todayIST());
  const [f, setF] = useState(emptyFilters);
  const { build, modals } = useCaseActions();
  if (isLoading) return <Loading />;
  const forDate = all.filter((c) => c.status === "active" && c.nextDate === date);
  const list = applyFilters(forDate, f, role === "advocate");

  function print() {
    const w = window.open("", "_blank");
    if (!w) return;
    const rows = list.map((c, i) => `<tr><td>${i + 1}</td>${[c.officeId, c.district, c.caseType, c.idNumber, c.appellant, c.respondent, c.mobileNo || "—"].map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`).join("");
    w.document.write(`<html><head><title>Cases ${formatDate(date)}</title><style>
      body{font-family:Arial,sans-serif;padding:20px}h2{text-align:center;margin:0}p.s{text-align:center;color:#666}
      table{width:100%;border-collapse:collapse;font-size:12px}th{background:#0f766e;color:#fff;padding:7px;text-align:left;font-size:11px}
      td{padding:6px;border-bottom:1px solid #ddd}tr:nth-child(even){background:#f7f7f7}</style></head><body>
      <h2>${esc(owner?.firm_name || owner?.name || "Case List")}</h2><p class="s">Date: ${formatDate(date)} | Total Cases: ${list.length}</p>
      <table><thead><tr><th>S.No</th><th>File No.</th><th>District</th><th>Case Type</th><th>Case No.</th><th>Appellant</th><th>Respondent</th><th>Mobile</th></tr></thead>
      <tbody>${rows}</tbody></table></body></html>`);
    w.document.close();
    w.print();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div><h1 className="page-title">Cases by date</h1><p className="page-sub">Pick a date to see and print its cause list</p></div>
        <button className="btn-outline" onClick={print} disabled={!list.length}><Printer className="w-4 h-4" /> Print List</button>
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        
        <DateInput value={date} onChange={(d) => d && setDate(d)} className="w-48" />
        <button className="btn-ghost btn-sm" onClick={() => setDate(todayIST())}>Today</button>
        <span className="text-sm text-muted-foreground">{list.length} case(s) on {formatDate(date)}</span>
      </div>
      <CaseFilters cases={forDate} value={f} onChange={setF} />
      {list.length === 0 ? <p className="text-center py-16 text-muted-foreground">No cases for this date</p>
        : <CaseList cases={list} actions={(c) => build(c, ["date", "reserve", "declare", "missing"])} />}
      {modals}
    </div>
  );
}
