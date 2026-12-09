import { useQuery } from "@tanstack/react-query";
import { History, Undo2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { undoLast } from "@/lib/cases";
import { useAction } from "@/lib/hooks";
import { useConfirm } from "@/lib/confirm";
import { formatDate, formatDateTime } from "@/lib/dates";
import Loading from "@/components/Loading";
import { toast } from "sonner";

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Row { id: number; batch_id: string; action: string; before_row: any; after_row: any; changed_by: string; changed_at: string }

function describe(r: Row): string {
  const b = r.before_row, a = r.after_row;
  const who = (x: any) => x ? `${x.appellant} vs ${x.respondent} (${x.id_number})` : "";
  if (r.action === "insert") return `Added ${who(a)}`;
  if (r.action === "delete") return `Deleted forever ${who(b)}`;
  const parts: string[] = [];
  if (b.next_date !== a.next_date) parts.push(`date ${formatDate(b.next_date)} → ${formatDate(a.next_date)}`);
  if (b.status !== a.status) parts.push(`status ${b.status} → ${a.status}`);
  if (!b.deleted_at && a.deleted_at) parts.push("moved to Trash");
  if (b.deleted_at && !a.deleted_at) parts.push("restored from Trash");
  for (const k of ["office_id", "district", "case_type", "id_number", "appellant", "respondent", "vakil", "mobile_no", "remarks"]) {
    if (b[k] !== a[k]) parts.push(`${k.replace("_", " ")} "${b[k]}" → "${a[k]}"`);
  }
  return `${who(b)}: ${parts.join(", ") || "updated"}`;
}

export default function HistoryPage() {
  const action = useAction();
  const confirm = useConfirm();
  const { data = [], isLoading } = useQuery({
    queryKey: ["history"],
    queryFn: async () => {
      const { data, error } = await supabase.from("case_audit").select("*").order("changed_at", { ascending: false }).order("id", { ascending: false }).limit(300);
      if (error) throw error;
      return data as Row[];
    },
  });
  if (isLoading) return <Loading />;

  // group rows of one action together
  const groups: { batch: string; rows: Row[] }[] = [];
  for (const r of data) {
    const g = groups[groups.length - 1];
    if (g && g.batch === r.batch_id) g.rows.push(r); else groups.push({ batch: r.batch_id, rows: [r] });
  }

  async function undo() {
    const last = groups[0];
    if (!last) return;
    const msg = last.rows.length > 1 ? `This will undo ${last.rows.length} changes made together.` : describe(last.rows[0]);
    if (!(await confirm({ title: "Undo the last action?", message: msg, confirmText: "Undo" }))) return;
    const res = await action.mutateAsync(undoLast);
    toast.success(String(res));
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <h1 className="page-title flex items-center gap-2"><History className="w-6 h-6 text-primary" /> History & Undo</h1>
      <p className="text-sm text-muted-foreground">Every change from the last 30 days. Undo works on the most recent action first; press it again to go further back.</p>
      <button className="btn-primary" onClick={undo} disabled={!groups.length || action.isPending}><Undo2 className="w-4 h-4" /> Undo last action</button>
      {groups.length === 0 ? <p className="text-muted-foreground py-10 text-center">No changes yet</p> : (
        <div className="card divide-y">
          {groups.map((g, i) => (
            <div key={g.batch} className={`p-3 text-sm ${i === 0 ? "bg-amber-50" : ""}`}>
              <div className="flex justify-between gap-2 text-xs text-muted-foreground mb-1">
                <span>{formatDateTime(g.rows[0].changed_at)} · {g.rows[0].changed_by?.includes("clerk") ? "Clerk" : "Advocate"}</span>
                {g.rows.length > 1 && <span className="font-medium">{g.rows.length} changes together</span>}
              </div>
              {g.rows.slice(0, 3).map((r) => <p key={r.id}>{describe(r)}</p>)}
              {g.rows.length > 3 && <p className="text-xs text-muted-foreground">…and {g.rows.length - 3} more</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
