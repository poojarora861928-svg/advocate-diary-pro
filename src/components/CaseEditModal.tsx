import { useState } from "react";
import type { Case, CaseFields } from "@/lib/cases";
import { editCase } from "@/lib/cases";
import { useAction } from "@/lib/hooks";
import { toast } from "sonner";
import DateInput from "./DateInput";

export const FIELD_LIST: { key: keyof CaseFields; label: string; required?: boolean }[] = [
  { key: "officeId", label: "File No." },
  { key: "district", label: "District" },
  { key: "caseType", label: "Case Type" },
  { key: "idNumber", label: "Case No." },
  { key: "appellant", label: "Appellant", required: true },
  { key: "respondent", label: "Respondent" },
  { key: "vakil", label: "Vakil" },
  { key: "mobileNo", label: "Mobile No." },
  { key: "nextDate", label: "Next Date" },
  { key: "remarks", label: "Remarks" },
];

export function CaseForm({ value, onChange }: { value: CaseFields; onChange: (v: CaseFields) => void }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {FIELD_LIST.map((f) => (
        <label key={f.key} className="block">
          <span className="label mb-1">{f.label}{f.required && " *"}</span>
          {f.key === "nextDate"
            ? <DateInput value={value.nextDate} onChange={(iso) => onChange({ ...value, nextDate: iso })} />
            : <input className="input" type={f.key === "mobileNo" ? "tel" : "text"} value={value[f.key]}
                onChange={(e) => onChange({ ...value, [f.key]: e.target.value })} />}
        </label>
      ))}
    </div>
  );
}

/** Advocate-only: edit every field of a case. */
export default function CaseEditModal({ c, onClose }: { c: Case; onClose: () => void }) {
  const action = useAction();
  const [form, setForm] = useState<CaseFields>({
    officeId: c.officeId, district: c.district, caseType: c.caseType, idNumber: c.idNumber, appellant: c.appellant,
    respondent: c.respondent, vakil: c.vakil, mobileNo: c.mobileNo, nextDate: c.nextDate, remarks: c.remarks,
  });

  async function save() {
    if (!form.appellant.trim()) {
      toast.error("Appellant is required");
      return;
    }
    await action.mutateAsync(() => editCase(c.id, form));
    toast.success("Case updated");
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-3" onClick={onClose}>
      <div className="bg-card rounded-t-3xl sm:rounded-2xl p-6 w-full max-w-2xl shadow-lift max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-extrabold text-ink mb-4">Edit case</h3>
        <CaseForm value={form} onChange={setForm} />
        {c.dateHistory.length > 0 && (
          <p className="text-xs text-muted-foreground mt-3">Past dates are kept automatically.</p>
        )}
        <div className="flex justify-end gap-2 mt-4">
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={action.isPending} onClick={save}>Save Changes</button>
        </div>
      </div>
    </div>
  );
}
