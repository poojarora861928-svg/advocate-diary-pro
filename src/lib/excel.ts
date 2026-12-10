import * as XLSX from "xlsx";
import type { Case } from "./cases";
import { todayIST } from "./dates";

const HEADERS = ["File No.", "District", "Case Type", "Case No.", "Appellant", "Respondent", "Vakil", "Mobile", "Next Date", "Remarks", "Status", "Reserved On", "Decided On", "Past Dates", "Record ID", "History (do not edit)"];

/** Full backup to an Excel file. It can be imported back without losing anything. */
/** Excel backup of cases. `name` goes into the file name (e.g. the advocate's name). */
export function exportCases(cases: Case[], name = "") {
  const rows = cases.map((c) => [
    c.officeId, c.district, c.caseType, c.idNumber, c.appellant, c.respondent, c.vakil, c.mobileNo, c.nextDate, c.remarks,
    c.status, c.reservedDate || "", c.declaredDate || "", c.dateHistory.map((d) => d.date).join(", "), c.id, JSON.stringify(c.dateHistory),
  ]);
  const ws = XLSX.utils.aoa_to_sheet([HEADERS, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Cases");
  const who = name.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  XLSX.writeFile(wb, `${who ? who + "-" : ""}backup-${todayIST()}.xlsx`);
}

