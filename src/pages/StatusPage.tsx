import { ShieldCheck, Gavel, HelpCircle } from "lucide-react";
import { useCases } from "@/lib/hooks";
import { useCaseActions } from "@/lib/useCaseActions";
import { formatDate } from "@/lib/dates";
import CaseList from "@/components/CaseList";
import Loading from "@/components/Loading";
import type { CaseStatus } from "@/lib/cases";

const cfg = {
  reserved: { title: "Reserved Cases", icon: ShieldCheck, color: "text-amber-500", note: "" },
  declared: { title: "Decided Cases", icon: Gavel, color: "text-emerald-500", note: "" },
  missing: { title: "Missing Cases", icon: HelpCircle, color: "text-orange-500", note: "Set a new date to bring a case back to Active." },
} as const;

export default function StatusPage({ status }: { status: Exclude<CaseStatus, "active"> }) {
  const { data: all = [], isLoading } = useCases();
  const { build, modals } = useCaseActions({ reactivateOnDate: status === "missing" });
  if (isLoading) return <Loading />;
  const c = cfg[status];
  const list = all.filter((x) => x.status === status).sort((a, b) =>
    status === "reserved" ? (b.reservedDate || "").localeCompare(a.reservedDate || "")
    : status === "declared" ? (b.declaredDate || "").localeCompare(a.declaredDate || "")
    : a.nextDate.localeCompare(b.nextDate));
  return (
    <div className="space-y-4">
      <h1 className="page-title flex items-center gap-2"><c.icon className={`w-6 h-6 ${c.color}`} /> {c.title}</h1>
      <p className="text-sm text-muted-foreground">{list.length} case(s). {c.note}</p>
      {list.length === 0 ? <p className="text-center py-16 text-muted-foreground">Nothing here</p> : status === "reserved" ? (
        <CaseList cases={list} dateTitle="Reserved On" dateOf={(x) => x.reservedDate}
          extraCols={[{ title: "Last Date", render: (x) => formatDate(x.nextDate) }]}
          actions={(x) => build(x, ["declare", "reactivate", "edit"])} />
      ) : status === "declared" ? (
        <CaseList cases={list} dateTitle="Decided On" dateOf={(x) => x.declaredDate}
          extraCols={[{ title: "Last Date", render: (x) => formatDate(x.nextDate) }]}
          actions={(x) => build(x, ["reactivate", "edit", "trash"])} />
      ) : (
        <CaseList cases={list} actions={(x) => build(x, ["date", "reserve", "declare", "reactivate", "edit"])} />
      )}
      {modals}
    </div>
  );
}
