import { useState } from "react";
import type { Case } from "@/lib/cases";
import { setNextDate, setStatus } from "@/lib/cases";
import { useAction } from "@/lib/hooks";
import { toast } from "sonner";
import DateInput from "./DateInput";

export type DateMode = "date" | "reserve" | "declare";
const titles: Record<DateMode, string> = { date: "Set next date", reserve: "Judgment reserved on", declare: "Decided on" };

/** One box for changing a date, reserving or declaring. `reactivate` = case comes back to Active (Missing page). */
export default function DateActionModal({ c, mode, reactivate = false, onClose }: {
  c: Case; mode: DateMode; reactivate?: boolean; onClose: () => void;
}) {
  const action = useAction();
  const [date, setDate] = useState("");

  async function save() {
    if (!date) return;
    try {
      await action.mutateAsync(() =>
        mode === "date" ? setNextDate(c, date, reactivate ? { status: "active" } : {})
        : mode === "reserve" ? setStatus(c.id, "reserved", { reserved_date: date })
        : setStatus(c.id, "declared", { declared_date: date }));
    } catch { return; }
    toast.success("Saved");
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-3" onClick={onClose}>
      <div className="bg-card rounded-t-3xl sm:rounded-2xl p-6 w-full sm:max-w-md shadow-lift safe-bottom" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-extrabold text-ink">{titles[mode]}</h3>
        <p className="text-sm text-muted-foreground mb-5">{c.appellant} vs {c.respondent} {c.idNumber && `· ${c.idNumber}`}</p>
        <DateInput value={date} onChange={setDate} className="mb-5" autoFocus />
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-outline py-2.5" onClick={onClose}>Cancel</button>
          <button className="btn-primary py-2.5" disabled={!date || action.isPending} onClick={save}>Save</button>
        </div>
      </div>
    </div>
  );
}
