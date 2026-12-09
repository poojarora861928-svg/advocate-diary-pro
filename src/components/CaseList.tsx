import type { LucideIcon } from "lucide-react";
import { Phone, MapPin } from "lucide-react";
import type { Case } from "@/lib/cases";
import { formatDate } from "@/lib/dates";

export interface Action { icon: LucideIcon; label: string; onClick: () => void; tone?: string }
export interface ExtraCol { title: string; render: (c: Case) => React.ReactNode }

function DateBadge({ iso }: { iso?: string }) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return <span className="text-sm text-muted-foreground">—</span>;
  const mon = new Date(`${iso}T00:00:00`).toLocaleString("en-IN", { month: "short" });
  return (
    <div className="w-14 shrink-0 rounded-xl bg-primary-soft text-primary text-center py-1.5 leading-none">
      <p className="text-lg font-extrabold">{m[3]}</p>
      <p className="text-[10px] font-bold uppercase mt-0.5">{mon} {m[1].slice(2)}</p>
    </div>
  );
}

/** Table on computer, cards on phone. */
export default function CaseList({ cases, actions, dateTitle = "Next Date", dateOf = (c) => c.nextDate, extraCols = [], showMobile = true }: {
  cases: Case[];
  actions?: (c: Case) => Action[];
  dateTitle?: string;
  dateOf?: (c: Case) => string | undefined;
  extraCols?: ExtraCol[];
  showMobile?: boolean;
}) {
  return (
    <>
      <div className="hidden md:block card overflow-x-auto">
        <table className="case-table">
          <thead>
            <tr>
              <th>{dateTitle}</th><th>Parties</th><th>Case No.</th><th>Type</th><th>District</th><th>File No.</th>
              {showMobile && <th>Mobile</th>}
              {extraCols.map((e) => <th key={e.title}>{e.title}</th>)}
              {actions && <th className="text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id}>
                <td className="font-bold text-primary whitespace-nowrap">{formatDate(dateOf(c))}</td>
                <td className="min-w-[220px]">
                  <p className="font-semibold text-ink">{c.appellant}</p>
                  <p className="text-xs text-muted-foreground">vs {c.respondent || "—"}</p>
                </td>
                <td className="whitespace-nowrap">{c.idNumber || "—"}</td>
                <td>{c.caseType || "—"}</td>
                <td>{c.district || "—"}</td>
                <td className="text-muted-foreground">{c.officeId || "—"}</td>
                {showMobile && <td className="text-xs whitespace-nowrap">{c.mobileNo || "—"}</td>}
                {extraCols.map((e) => <td key={e.title}>{e.render(c)}</td>)}
                {actions && (
                  <td>
                    <div className="flex gap-1 justify-end flex-wrap">
                      {actions(c).map((a) => (
                        <button key={a.label} title={a.label} className={`btn-outline btn-sm ${a.tone || ""}`} onClick={a.onClick}>
                          <a.icon className="w-3.5 h-3.5" /> {a.label}
                        </button>
                      ))}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="md:hidden space-y-3">
        <p className="text-xs font-semibold text-muted-foreground px-1">{cases.length} case(s)</p>
        {cases.map((c) => {
          const acts = actions ? actions(c) : [];
          return (
            <div key={c.id} className="card p-4">
              <div className="flex gap-3">
                <DateBadge iso={dateOf(c)} />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-ink leading-snug break-words">{c.appellant}</p>
                  <p className="text-sm text-muted-foreground break-words">vs {c.respondent || "—"}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {c.idNumber && <span className="chip bg-muted text-ink">{c.caseType} {c.idNumber}</span>}
                    {c.district && <span className="chip bg-muted text-muted-foreground"><MapPin className="w-3 h-3" />{c.district}</span>}
                    {c.officeId && <span className="chip bg-muted text-muted-foreground">File {c.officeId}</span>}
                  </div>
                </div>
              </div>
              {extraCols.map((e) => <div key={e.title} className="text-xs text-muted-foreground mt-2">{e.title}: {e.render(c)}</div>)}
              {showMobile && c.mobileNo && (
                <a href={`tel:${c.mobileNo}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary mt-3">
                  <Phone className="w-3.5 h-3.5" /> {c.mobileNo}
                </a>
              )}
              {acts.length > 0 && (
                <div className="flex gap-1.5 mt-3 pt-3 border-t overflow-x-auto">
                  {acts.map((a) => (
                    <button key={a.label} className={`btn bg-muted hover:bg-secondary px-3 py-2 text-xs shrink-0 ${a.tone || ""}`} onClick={a.onClick}>
                      <a.icon className="w-3.5 h-3.5" /> {a.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
