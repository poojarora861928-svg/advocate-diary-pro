import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addCase, type CaseFields } from "@/lib/cases";
import { useAction } from "@/lib/hooks";
import { CaseForm } from "@/components/CaseEditModal";
import { toast } from "sonner";

const empty: CaseFields = { officeId: "", district: "", caseType: "", idNumber: "", appellant: "", respondent: "", vakil: "", mobileNo: "", nextDate: "", remarks: "" };

export default function AddCase() {
  const nav = useNavigate();
  const action = useAction();
  const [form, setForm] = useState(empty);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.appellant.trim()) {
      toast.error("Appellant is required");
      return;
    }
    await action.mutateAsync(() => addCase(form));
    toast.success("Case added");
    nav("/cases");
  }
  return (
    <div className="max-w-2xl">
      <div className="mb-5"><h1 className="page-title">Add a case</h1><p className="page-sub">Have many cases in Excel? Use Import Excel instead.</p></div>
      <form onSubmit={submit} className="card p-6 space-y-4">
        <CaseForm value={form} onChange={setForm} />
        <div className="flex gap-2">
          <button type="submit" className="btn-primary" disabled={action.isPending}>Add Case</button>
          <button type="button" className="btn-outline" onClick={() => nav("/cases")}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
