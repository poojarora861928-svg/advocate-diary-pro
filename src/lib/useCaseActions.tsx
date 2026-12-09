import { useState } from "react";
import { CalendarClock, Hourglass, Gavel, CircleHelp, Pencil, Trash2, RotateCcw } from "lucide-react";
import type { Case } from "./cases";
import { moveToTrash, setStatus } from "./cases";
import { useAuth } from "./auth";
import { useAction } from "./hooks";
import { useConfirm } from "./confirm";
import { toast } from "sonner";
import type { Action } from "@/components/CaseList";
import DateActionModal, { type DateMode } from "@/components/DateActionModal";
import CaseEditModal from "@/components/CaseEditModal";

type Key = "date" | "reserve" | "declare" | "missing" | "reactivate" | "edit" | "trash";

/** Shared buttons for every case list. Advocate-only buttons are hidden in clerk mode. */
export function useCaseActions(opts: { reactivateOnDate?: boolean } = {}) {
  const { role } = useAuth();
  const action = useAction();
  const confirm = useConfirm();
  const [modal, setModal] = useState<{ c: Case; mode: DateMode } | null>(null);
  const [editing, setEditing] = useState<Case | null>(null);
  const isAdv = role === "advocate";

  function build(c: Case, keys: Key[]): Action[] {
    const out: Action[] = [];
    for (const k of keys) {
      if (k === "date") out.push({ icon: CalendarClock, label: "Next Date", onClick: () => setModal({ c, mode: "date" }) });
      if (k === "reserve") out.push({ icon: Hourglass, label: "Reserve", tone: "text-amber-600", onClick: () => setModal({ c, mode: "reserve" }) });
      if (k === "declare") out.push({ icon: Gavel, label: "Decided", tone: "text-emerald-600", onClick: () => setModal({ c, mode: "declare" }) });
      if (k === "missing") out.push({
        icon: CircleHelp, label: "Missing", tone: "text-orange-600",
        onClick: async () => {
          if (await confirm({ title: "Mark as Missing?", message: `${c.appellant} vs ${c.respondent}` })) {
            await action.mutateAsync(() => setStatus(c.id, "missing"));
            toast.success("Marked as Missing");
          }
        },
      });
      if (k === "reactivate") out.push({
        icon: RotateCcw, label: "Reactivate",
        onClick: async () => {
          if (await confirm({ title: "Move back to Active?", message: `${c.appellant} vs ${c.respondent}` })) {
            await action.mutateAsync(() => setStatus(c.id, "active"));
            toast.success("Case is Active again");
          }
        },
      });
      if (k === "edit" && isAdv) out.push({ icon: Pencil, label: "Edit", onClick: () => setEditing(c) });
      if (k === "trash" && isAdv) out.push({
        icon: Trash2, label: "Delete", tone: "text-destructive",
        onClick: async () => {
          if (await confirm({ title: "Move this case to Trash?", message: `${c.appellant} vs ${c.respondent}\n\nYou can restore it from Trash for 30 days.`, confirmText: "Move to Trash", danger: true })) {
            await action.mutateAsync(() => moveToTrash(c.id));
            toast.success("Moved to Trash");
          }
        },
      });
    }
    return out;
  }

  const modals = (
    <>
      {modal && <DateActionModal c={modal.c} mode={modal.mode} reactivate={opts.reactivateOnDate} onClose={() => setModal(null)} />}
      {editing && <CaseEditModal c={editing} onClose={() => setEditing(null)} />}
    </>
  );

  return { build, modals };
}
