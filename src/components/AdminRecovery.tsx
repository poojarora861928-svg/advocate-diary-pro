import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, History, RotateCcw, Trash2, Archive } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { rowToCase, type Case } from "@/lib/cases";
import { useConfirm } from "@/lib/confirm";
import { formatDate, formatDateTime } from "@/lib/dates";
import { toast } from "sonner";

type Tab = "trash" | "removed" | "changes";
interface ArchiveRow { archive_id: number; archived_at: string; archived_by: string; row: Record<string, unknown> }
interface AuditRow { id: number; case_id: string; action: string; changed_by: string; changed_at: string; before_row: Record<string, unknown> | null; after_row: Record<string, unknown> | null }

const parties = (r: Record<string, unknown> | null) => (r ? `${r.appellant || ""} vs ${r.respondent || ""}` : "");
const daysLeft = (d: string) => Math.max(0, 30 - Math.floor((Date.now() - new Date(d).getTime()) / 86400000));

/** What changed between two versions of a case, in plain words. */
function describe(a: AuditRow): string {
  if (a.action === "insert") return "Case added";
  if (a.action === "delete") return "Case removed for good";
  const b = a.before_row || {}, n = a.after_row || {};
  const label: Record<string, string> = { next_date: "Next date", status: "Status", appellant: "Appellant", respondent: "Respondent", id_number: "Case No.", district: "District", vakil: "Vakil", mobile_no: "Mobile", remarks: "Remarks", case_type: "Type", office_id: "File No.", reserved_date: "Reserved on", declared_date: "Decided on" };
  if (b.deleted_at == null && n.deleted_at != null) return "Moved to Trash";
  if (b.deleted_at != null && n.deleted_at == null) return "Taken out of Trash";
  const parts = Object.keys(label).filter((k) => (b[k] ?? "") !== (n[k] ?? "")).map((k) => {
    const isDate = /date/.test(k);
    const v = (x: unknown) => (isDate ? formatDate(String(x || "")) : String(x || "—"));
    return `${label[k]}: ${v(b[k])} → ${v(n[k])}`;
  });
  return parts.join(" · ") || "Updated";
}

/** Admin: get back deleted cases or undo a wrong change, for 30 days. */
export default function AdminRecovery({ ownerId, name }: { ownerId: string; name: string }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("trash");

  const trash = useQuery({
    queryKey: ["adm-trash", ownerId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cases").select("*").eq("owner_id", ownerId).not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return (data || []).map(rowToCase);
    },
  });
  const removed = useQuery({
    queryKey: ["adm-archive", ownerId],
    queryFn: async () => {
      const { data, error } = await supabase.from("case_archive").select("archive_id, archived_at, archived_by, row").eq("owner_id", ownerId).order("archived_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return (data || []) as ArchiveRow[];
    },
  });
  const changes = useQuery({
    queryKey: ["adm-audit", ownerId],
    queryFn: async () => {
      const { data, error } = await supabase.from("case_audit").select("id, case_id, action, changed_by, changed_at, before_row, after_row").eq("owner_id", ownerId).order("changed_at", { ascending: false }).limit(300);
      if (error) throw error;
      return (data || []) as AuditRow[];
    },
  });
  const refresh = () => ["adm-trash", "adm-archive", "adm-audit", "adv-cases"].forEach((k) => qc.invalidateQueries({ queryKey: [k, ownerId] }));

  async function rpc(fn: string, args: Record<string, unknown>, ok: string) {
    const { error } = await supabase.rpc(fn, args);
    if (error) { toast.error(error.message); return; }
    toast.success(ok); refresh();
  }

  async function download(cases: Case[], suffix: string) {
    const { exportCases } = await import("@/lib/excel");
    exportCases(cases, `${name}-${suffix}`);
  }

  const tabs: [Tab, string, typeof Trash2, number][] = [
    ["trash", "In Trash", Trash2, trash.data?.length || 0],
    ["removed", "Removed for good", Archive, removed.data?.length || 0],
    ["changes", "Changes", History, changes.data?.length || 0],
  ];

  return (
    <section className="card p-5 space-y-4">
      <div>
        <h2 className="font-extrabold text-ink">Recovery (last 30 days)</h2>
        <p className="text-sm text-muted-foreground">Get back cases that were deleted, or put a case back the way it was before a wrong change, for example by a clerk.</p>
      </div>
      <div className="flex gap-2 flex-wrap">
        {tabs.map(([t, label, Icon, n]) => (
          <button key={t} onClick={() => setTab(t)} className={`chip py-1.5 px-3 ${tab === t ? "bg-ink text-white" : "bg-muted text-ink"}`}><Icon className="w-3.5 h-3.5" /> {label} ({n})</button>
        ))}
      </div>

      {tab === "trash" && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Cases the advocate deleted. They stay in Trash for 30 days.</p>
          {trash.data?.length ? (
            <>
              <div className="flex gap-2 flex-wrap">
                <button className="btn-primary btn-sm" onClick={async () => { if (await confirm({ title: `Restore all ${trash.data!.length} case(s)?`, message: "They go back into the advocate's diary." })) rpc("admin_restore_trash", { p_ids: trash.data!.map((c) => c.id) }, "Restored"); }}><RotateCcw className="w-3.5 h-3.5" /> Restore all</button>
                <button className="btn-outline btn-sm" onClick={() => download(trash.data!, "trash")}><Download className="w-3.5 h-3.5" /> Excel</button>
              </div>
              <div className="divide-y border rounded-xl">
                {trash.data.map((c) => (
                  <div key={c.id} className="flex items-center gap-3 p-3 text-sm">
                    <div className="flex-1 min-w-0"><p className="font-semibold truncate">{c.appellant} vs {c.respondent}</p><p className="text-xs text-muted-foreground">{c.caseType} {c.idNumber} · deleted {c.deletedAt ? formatDateTime(c.deletedAt) : ""}</p></div>
                    <button className="btn-outline btn-sm" onClick={() => rpc("admin_restore_trash", { p_ids: [c.id] }, "Restored")}><RotateCcw className="w-3.5 h-3.5" /> Restore</button>
                  </div>
                ))}
              </div>
            </>
          ) : <p className="text-sm text-muted-foreground py-4 text-center">Trash is empty</p>}
        </div>
      )}

      {tab === "removed" && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Cases emptied from Trash. Kept 30 days, then gone for good.</p>
          {removed.data?.length ? (
            <>
              <div className="flex gap-2 flex-wrap">
                <button className="btn-primary btn-sm" onClick={async () => { if (await confirm({ title: `Restore all ${removed.data!.length} case(s)?`, message: "They go back into the advocate's diary." })) rpc("admin_restore_archived", { p_ids: removed.data!.map((r) => r.archive_id) }, "Restored"); }}><RotateCcw className="w-3.5 h-3.5" /> Restore all</button>
                <button className="btn-outline btn-sm" onClick={() => download(removed.data!.map((r) => rowToCase(r.row as never)), "removed")}><Download className="w-3.5 h-3.5" /> Excel</button>
              </div>
              <div className="divide-y border rounded-xl">
                {removed.data.map((r) => (
                  <div key={r.archive_id} className="flex items-center gap-3 p-3 text-sm">
                    <div className="flex-1 min-w-0"><p className="font-semibold truncate">{parties(r.row)}</p><p className="text-xs text-muted-foreground">{String(r.row.case_type || "")} {String(r.row.id_number || "")} · removed {formatDateTime(r.archived_at)} · {daysLeft(r.archived_at)} day(s) left</p></div>
                    <button className="btn-outline btn-sm" onClick={() => rpc("admin_restore_archived", { p_ids: [r.archive_id] }, "Restored")}><RotateCcw className="w-3.5 h-3.5" /> Restore</button>
                  </div>
                ))}
              </div>
            </>
          ) : <p className="text-sm text-muted-foreground py-4 text-center">Nothing removed in the last 30 days</p>}
        </div>
      )}

      {tab === "changes" && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Every change in the last 30 days and who made it. "Put back" returns that case to how it was just before the change.</p>
          {changes.data?.length ? (
            <div className="divide-y border rounded-xl max-h-[480px] overflow-y-auto">
              {changes.data.map((a) => (
                <div key={a.id} className="flex items-start gap-3 p-3 text-sm">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{parties(a.after_row || a.before_row)}</p>
                    <p className="text-xs">{describe(a)}</p>
                    <p className="text-[11px] text-muted-foreground">{formatDateTime(a.changed_at)} · by {a.changed_by?.includes("@clerk.") ? "Clerk" : a.changed_by}</p>
                  </div>
                  {a.before_row && a.action === "update" && (
                    <button className="btn-outline btn-sm shrink-0" onClick={async () => { if (await confirm({ title: "Put this case back?", message: "The case returns to how it was just before this change." })) rpc("admin_restore_version", { p_audit_id: a.id }, "Case put back"); }}><RotateCcw className="w-3.5 h-3.5" /> Put back</button>
                  )}
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground py-4 text-center">No changes in the last 30 days</p>}
        </div>
      )}
    </section>
  );
}
