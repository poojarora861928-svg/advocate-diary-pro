import { supabase } from "./supabase";
import { normalizeKey } from "./normalize";

export type CaseStatus = "active" | "reserved" | "declared" | "missing";

export interface Case {
  id: string;
  officeId: string;
  district: string;
  caseType: string;
  idNumber: string;
  appellant: string;
  respondent: string;
  vakil: string;
  mobileNo: string;
  nextDate: string;
  remarks: string;
  status: CaseStatus;
  dateHistory: { date: string; addedAt: string }[];
  reservedDate?: string;
  declaredDate?: string;
  deletedAt?: string;
}

export type CaseFields = Pick<Case,
  "officeId" | "district" | "caseType" | "idNumber" | "appellant" | "respondent" | "vakil" | "mobileNo" | "nextDate" | "remarks">;

/* eslint-disable @typescript-eslint/no-explicit-any */
export function rowToCase(r: any): Case {
  return {
    id: r.id, officeId: r.office_id, district: r.district, caseType: r.case_type, idNumber: r.id_number,
    appellant: r.appellant, respondent: r.respondent, vakil: r.vakil, mobileNo: r.mobile_no,
    nextDate: r.next_date, remarks: r.remarks, status: r.status,
    dateHistory: Array.isArray(r.date_history) ? r.date_history : [],
    reservedDate: r.reserved_date || undefined, declaredDate: r.declared_date || undefined,
    deletedAt: r.deleted_at || undefined,
  };
}

function fieldsToRow(f: Partial<CaseFields>) {
  const map: Record<keyof CaseFields, string> = {
    officeId: "office_id", district: "district", caseType: "case_type", idNumber: "id_number",
    appellant: "appellant", respondent: "respondent", vakil: "vakil", mobileNo: "mobile_no",
    nextDate: "next_date", remarks: "remarks",
  };
  const out: Record<string, string> = {};
  (Object.keys(f) as (keyof CaseFields)[]).forEach((k) => {
    if (f[k] !== undefined) out[map[k]] = (f[k] as string).trim();
  });
  return out;
}

async function fetchAll(build: () => any): Promise<any[]> {
  const size = 1000;
  let from = 0;
  let all: any[] = [];
  for (;;) {
    const { data, error } = await build().range(from, from + size - 1);
    if (error) throw error;
    all = all.concat(data || []);
    if (!data || data.length < size) break;
    from += size;
  }
  return all;
}

/** All cases that are not in Trash. */
export async function fetchCases(): Promise<Case[]> {
  const rows = await fetchAll(() => supabase.from("cases").select("*").is("deleted_at", null).order("office_id").order("id"));
  return rows.map(rowToCase);
}

export async function fetchTrash(): Promise<Case[]> {
  const rows = await fetchAll(() => supabase.from("cases").select("*").not("deleted_at", "is", null).order("deleted_at", { ascending: false }).order("id"));
  return rows.map(rowToCase);
}

function check<T>(res: { data: T; error: any }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export async function addCase(f: CaseFields): Promise<void> {
  check(await supabase.from("cases").insert({ ...fieldsToRow(f), status: "active", date_history: [] }));
}

export async function editCase(id: string, f: Partial<CaseFields>): Promise<void> {
  check(await supabase.from("cases").update(fieldsToRow(f)).eq("id", id));
}

/** Set a new next date; the old one goes into date history. */
export async function setNextDate(c: Case, newDate: string, extra: Record<string, unknown> = {}): Promise<void> {
  const history = [...c.dateHistory];
  if (c.nextDate && c.nextDate !== newDate) history.push({ date: c.nextDate, addedAt: new Date().toISOString() });
  check(await supabase.from("cases").update({ next_date: newDate, date_history: history, ...extra }).eq("id", c.id));
}

export async function setStatus(id: string, status: CaseStatus, extra: Record<string, unknown> = {}): Promise<void> {
  check(await supabase.from("cases").update({ status, ...extra }).eq("id", id));
}

export async function moveToTrash(id: string): Promise<void> {
  check(await supabase.from("cases").update({ deleted_at: new Date().toISOString() }).eq("id", id));
}

export async function restoreFromTrash(id: string): Promise<void> {
  check(await supabase.from("cases").update({ deleted_at: null }).eq("id", id));
}

export async function deleteForever(id: string): Promise<void> {
  check(await supabase.from("cases").delete().eq("id", id));
}

export async function undoLast(): Promise<string> {
  return check(await supabase.rpc("undo_last")) as string;
}

export async function bulkApply(changes: { field: "district" | "vakil"; ids: string[]; value: string }[]): Promise<number> {
  return check(await supabase.rpc("bulk_apply", { p_changes: changes })) as number;
}

/** Import many rows. The whole import is ONE undoable action (same batch id for every chunk). */
export async function importRows(rows: Record<string, unknown>[], onProgress?: (done: number) => void): Promise<number> {
  const batch = crypto.randomUUID();
  let total = 0;
  for (let i = 0; i < rows.length; i += 500) {
    total += check(await supabase.rpc("import_cases", { p_rows: rows.slice(i, i + 500), p_batch: batch })) as number;
    onProgress?.(Math.min(i + 500, rows.length));
  }
  return total;
}

/** Find cases matching every word typed, across all main fields. */
export function smartSearch(cases: Case[], query: string, includeVakil = true): Case[] {
  const tokens = query.trim().split(/[\s,]+/).filter(Boolean);
  if (!tokens.length) return [];
  return cases.filter((c) => {
    const blob = [c.officeId, c.idNumber, c.appellant, c.respondent, includeVakil ? c.vakil : "", c.district, c.caseType, c.remarks, c.mobileNo]
      .map(normalizeKey).join(" | ");
    const digits = `${c.mobileNo} ${c.idNumber} ${c.officeId}`.replace(/\D/g, "");
    return tokens.every((t) => {
      const nt = normalizeKey(t);
      const dt = t.replace(/\D/g, "");
      return (nt && blob.includes(nt)) || (dt.length >= 3 && digits.includes(dt));
    });
  });
}

export function caseLabel(c: Case): string {
  return `${c.appellant} vs ${c.respondent}`;
}
