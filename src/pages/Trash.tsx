import { RotateCcw, Trash2 } from "lucide-react";
import { useAction, useTrash } from "@/lib/hooks";
import { useConfirm } from "@/lib/confirm";
import { deleteForever, restoreFromTrash } from "@/lib/cases";
import { formatDateTime } from "@/lib/dates";
import CaseList from "@/components/CaseList";
import Loading from "@/components/Loading";
import { toast } from "sonner";

export default function Trash() {
  const { data: list = [], isLoading } = useTrash();
  const action = useAction();
  const confirm = useConfirm();
  if (isLoading) return <Loading />;
  return (
    <div className="space-y-4">
      <h1 className="page-title flex items-center gap-2"><Trash2 className="w-6 h-6 text-destructive" /> Trash</h1>
      <p className="text-sm text-muted-foreground">Deleted cases stay here for 30 days, then are removed automatically.</p>
      {list.length === 0 ? <p className="text-center py-16 text-muted-foreground">Trash is empty</p> : (
        <CaseList cases={list} extraCols={[{ title: "Deleted", render: (c) => formatDateTime(c.deletedAt!) }]}
          actions={(c) => [
            { icon: RotateCcw, label: "Restore", onClick: async () => { await action.mutateAsync(() => restoreFromTrash(c.id)); toast.success("Restored"); } },
            {
              icon: Trash2, label: "Delete forever", tone: "text-destructive",
              onClick: async () => {
                if (await confirm({ title: "Delete forever?", message: `${c.appellant} vs ${c.respondent}\n\nThis removes the case from Trash. You can still undo it from History & Undo for 30 days.`, confirmText: "Delete forever", danger: true })) {
                  await action.mutateAsync(() => deleteForever(c.id));
                  toast.success("Deleted");
                }
              },
            },
          ]} />
      )}
    </div>
  );
}
