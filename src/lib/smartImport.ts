// Smart Excel import: read any workbook, work out which column is what (AI or keyword guess),
// then convert every row into the diary's format. Conversion always happens here in the app,
// so the advocate sees exactly what will be saved before anything changes.
import * as XLSX from "xlsx";
import type { Case } from "./cases";
import { normalizeKey } from "./normalize";

export const FIELDS = [
  { key: "appellant", label: "Appellant / Petitioner" },
  { key: "respondent", label: "Respondent" },
  { key: "parties", label: "Both parties in one column (A vs B)" },
  { key: "id_number", label: "Case No." },
  { key: "case_type", label: "Case Type" },
  { key: "district", label: "District / Court" },
  { key: "next_date", label: "Next Date" },
  { key: "vakil", label: "Vakil" },
  { key: "mobile_no", label: "Mobile" },
  { key: "office_id", label: "File No." },
  { key: "remarks", label: "Remarks / Stage" },
  { key: "status", label: "Status" },
  { key: "reserved_date", label: "Reserved On" },
  { key: "declared_date", label: "Decided On" },
] as const;
export type Field = (typeof FIELDS)[number]["key"] | "record_id" | "history";
export type DateOrder = "DMY" | "MDY" | "YMD";

export interface Sheet {
  name: string;
  raw: unknown[][];   // real values (numbers stay numbers)
  text: string[][];   // what Excel shows
  width: number;
}

export interface SheetPlan {
  name: string;
  use: boolean;
  header_row: number;       // 1-based, 0 = none
  first_data_row: number;   // 1-based
  columns: Partial<Record<Field, number | null>>;
  extra_to_remarks: number[];
  constants: Partial<Record<Field, string>>;
  date_order: DateOrder;
  note?: string;
}

export type Row = Record<string, unknown>;

// ---------- Reading ----------
export async function readWorkbook(file: File): Promise<Sheet[]> {
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: false, cellNF: true });
  return wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "", blankrows: true });
    const text = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: "", blankrows: true });
    // drop trailing empty rows
    let last = raw.length - 1;
    while (last >= 0 && !(raw[last] || []).some((c) => String(c ?? "").trim())) last--;
    const r = raw.slice(0, last + 1);
    const width = Math.max(0, ...r.map((x) => (x || []).length));
    return { name, raw: r, text: text.slice(0, last + 1).map((x) => (x || []).map((c) => String(c ?? ""))), width };
  }).filter((s) => s.raw.length > 0);
}

/** What the AI gets to see: only the first rows of each sheet. */
export function sampleForAI(sheets: Sheet[]) {
  return sheets.map((s) => ({ name: s.name, totalRows: s.raw.length, rows: s.text.slice(0, 40).map((r) => r.slice(0, 30)) }));
}

export const colLetter = (i: number) => {
  let s = "", n = i + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

// ---------- Guess without AI (keywords, English + Hindi) ----------
const KEYWORDS: [Field, RegExp][] = [
  ["record_id", /^record id$/],
  ["history", /^history/],
  ["office_id", /file\s*no|office\s*id|office|फाइल|पत्रावली|^s\.?\s*no|serial|क्रम/],
  ["parties", /parties|party name|पक्षकार|cause title|title/],
  ["appellant", /appellant|petitioner|plaintiff|applicant|अपीलार्थी|प्रार्थी|वादी|निगरानीकर्ता|अपीलान्ट/],
  ["respondent", /respondent|defendant|opposite|non.?applicant|प्रत्यर्थी|अप्रार्थी|प्रतिवादी|रेस्पोंडेंट/],
  ["id_number", /case\s*no|case\s*number|i\.?d\.?\s*no|reg.*no|number|वाद\s*सं|प्रकरण\s*सं|केस\s*नं|नंबर|संख्या/],
  ["case_type", /case\s*type|^type|nature|प्रकार|किस्म/],
  ["district", /district|court|place|city|tehsil|जिला|न्यायालय|कोर्ट|तहसील/],
  ["next_date", /next|hearing|n\.?d\.?|date|तारीख|तिथि|पेशी|दिनांक/],
  ["vakil", /vakil|advocate|counsel|lawyer|वकील|अधिवक्ता/],
  ["mobile_no", /mobile|phone|contact|cell|मोबाइल|फोन|मो\./],
  ["remarks", /remark|stage|purpose|note|कैफियत|विवरण|टिप्पणी|प्रयोजन/],
  ["status", /status|स्थिति/],
  ["reserved_date", /reserv/],
  ["declared_date", /declar|decided|disposal|decision|निर्णय/],
];

export function guessPlan(s: Sheet): SheetPlan {
  // header row = row (in first 15) whose cells match the most keywords
  let best = -1, bestScore = 0;
  for (let i = 0; i < Math.min(15, s.text.length); i++) {
    const score = s.text[i].filter((c) => c.trim() && KEYWORDS.some(([, re]) => re.test(c.trim().toLowerCase()))).length;
    if (score > bestScore) { best = i; bestScore = score; }
  }
  const columns: SheetPlan["columns"] = {};
  if (best >= 0 && bestScore >= 2) {
    const used = new Set<number>();
    const header = s.text[best].map((c) => c.trim().toLowerCase());
    for (const [field, re] of KEYWORDS) {
      const idx = header.findIndex((h, i) => h && !used.has(i) && re.test(h));
      if (idx >= 0) { columns[field] = idx; used.add(idx); }
    }
    // "Next Date" should win over other date-like headers
    if (columns.parties !== undefined && (columns.appellant !== undefined || columns.respondent !== undefined)) delete columns.parties;
  }
  const headerRow = best >= 0 && bestScore >= 2 ? best + 1 : 0;
  return {
    name: s.name, use: headerRow > 0, header_row: headerRow, first_data_row: headerRow + 1,
    columns, extra_to_remarks: [], constants: {}, date_order: "DMY",
    note: headerRow ? "Columns matched by their headings." : "Could not find a heading row. Choose the columns yourself.",
  };
}

/** Clean up whatever the AI sends back so it can never break the app. */
export function sanitizePlans(sheets: Sheet[], fromAI: unknown[]): SheetPlan[] {
  return sheets.map((s) => {
    const p = (fromAI as SheetPlan[]).find((x) => x && String(x.name) === s.name);
    if (!p) return { ...guessPlan(s), use: false, note: "The AI skipped this sheet." };
    const okCol = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < s.width ? v : null);
    const columns: SheetPlan["columns"] = {};
    for (const f of FIELDS) { const c = okCol(p.columns?.[f.key]); if (c !== null) columns[f.key] = c; }
    // keep our own backup columns if present
    const g = guessPlan(s);
    if (g.columns.record_id !== undefined) { columns.record_id = g.columns.record_id; columns.history = g.columns.history; }
    const constants: SheetPlan["constants"] = {};
    for (const k of ["district", "case_type"] as const) { const v = p.constants?.[k]; if (typeof v === "string" && v.trim()) constants[k] = v.trim().slice(0, 100); }
    const used = new Set(Object.values(columns));
    return {
      name: s.name,
      use: p.use !== false,
      header_row: Math.max(0, Math.min(Number(p.header_row) || 0, s.raw.length)),
      first_data_row: Math.max(1, Math.min(Number(p.first_data_row) || 1, s.raw.length)),
      columns,
      extra_to_remarks: (Array.isArray(p.extra_to_remarks) ? p.extra_to_remarks : []).map(okCol).filter((c): c is number => c !== null && !used.has(c)),
      constants,
      date_order: (["DMY", "MDY", "YMD"].includes(p.date_order) ? p.date_order : "DMY") as DateOrder,
      note: typeof p.note === "string" ? p.note.slice(0, 200) : undefined,
    };
  });
}

// ---------- Converting values ----------
const DEV = "०१२३४५६७८९";
const toAsciiDigits = (s: string) => s.replace(/[०-९]/g, (d) => String(DEV.indexOf(d)));
const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  "जनवरी": 1, "फरवरी": 2, "मार्च": 3, "अप्रैल": 4, "मई": 5, "जून": 6, "जुलाई": 7, "अगस्त": 8,
  "सितंबर": 9, "सितम्बर": 9, "अक्टूबर": 10, "अक्तूबर": 10, "नवंबर": 11, "नवम्बर": 11, "दिसंबर": 12, "दिसम्बर": 12,
};

function iso(y: number, m: number, d: number): string | null {
  if (y < 100) y += y > 70 ? 1900 : 2000;
  if (y < 1950 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const s = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const t = new Date(`${s}T00:00:00Z`);
  return t.toISOString().slice(0, 10) === s ? s : null;
}

/** Any date the advocate might have typed → YYYY-MM-DD, or null. */
export function parseDate(v: unknown, order: DateOrder = "DMY"): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") {
    if (v > 20000 && v < 80000) { const d = XLSX.SSF.parse_date_code(v); return d ? iso(d.y, d.m, d.d) : null; }
    return null;
  }
  if (v instanceof Date) return isNaN(v.getTime()) ? null : iso(v.getFullYear(), v.getMonth() + 1, v.getDate());
  const s = toAsciiDigits(String(v)).trim().toLowerCase();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})\s*[-/.\s]\s*(\d{1,2})\s*[-/.\s]\s*(\d{2,4})\b/.exec(s);
  if (m) {
    const a = +m[1], b = +m[2], y = +m[3];
    if (a > 12) return iso(y, b, a);
    if (b > 12) return iso(y, a, b);
    return order === "MDY" ? iso(y, a, b) : iso(y, b, a);
  }
  const monthRe = Object.keys(MONTHS).join("|");
  m = new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?[\\s.,-]*(${monthRe})[^\\d]*?(\\d{2,4})`).exec(s);
  if (m) return iso(+m[3], MONTHS[m[2]], +m[1]);
  m = new RegExp(`(${monthRe})[a-z]*[\\s.,-]*(\\d{1,2})(?:st|nd|rd|th)?[\\s.,-]+(\\d{2,4})`).exec(s);
  if (m) return iso(+m[3], MONTHS[m[1]], +m[2]);
  if (/^\d{5}$/.test(s)) return parseDate(Number(s), order);
  return null;
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(v);
  return String(v).replace(/\s+/g, " ").trim();
}

function splitParties(s: string): [string, string] {
  const parts = s.split(/\s+(?:vs\.?|v\/s\.?|v\.|versus|बनाम|विरुद्ध)\s+/i);
  if (parts.length >= 2) return [parts[0].trim(), parts.slice(1).join(" vs ").trim()];
  return [s.trim(), ""];
}

function toStatus(s: string): string {
  const t = s.toLowerCase();
  if (/reserv|सुरक्षित/.test(t)) return "reserved";
  if (/decid|dispos|declar|decree|निर्णित|निस्तारित|फैसला|निर्णय/.test(t)) return "declared";
  if (/missing|गुम/.test(t)) return "missing";
  return "active";
}

export interface Converted {
  rows: Row[];               // ready to import
  skippedEmpty: number;
  noDate: number;
  duplicates: Row[];         // same case already in diary or earlier in the file
}

const dupKey = (idNumber: string, appellant: string) => `${normalizeKey(idNumber)}|${normalizeKey(appellant)}`;

/** Turn every sheet into diary rows using the plans. */
export function convert(sheets: Sheet[], plans: SheetPlan[], existing: Case[]): Converted {
  const seen = new Set(existing.filter((c) => c.idNumber || c.appellant).map((c) => dupKey(c.idNumber, c.appellant)));
  const existingIds = new Set(existing.map((c) => c.id));
  const out: Converted = { rows: [], skippedEmpty: 0, noDate: 0, duplicates: [] };

  sheets.forEach((s, si) => {
    const p = plans[si];
    if (!p?.use) return;
    const col = p.columns;
    const header = p.header_row ? (s.text[p.header_row - 1] || []).map((h) => h.trim()) : [];
    const headerKey = header.join("|").toLowerCase();
    const get = (r: unknown[], f: Field) => { const c = col[f]; return c === null || c === undefined ? "" : cellText(r[c]); };

    for (let i = Math.max(p.first_data_row - 1, p.header_row); i < s.raw.length; i++) {
      const r = s.raw[i] || [];
      const t = s.text[i] || [];
      if (header.length && t.map((x) => x.trim()).join("|").toLowerCase() === headerKey) continue; // repeated heading
      let appellant = get(r, "appellant"), respondent = get(r, "respondent");
      if (col.parties !== undefined && col.parties !== null && !appellant && !respondent) [appellant, respondent] = splitParties(get(r, "parties"));
      const idNumber = get(r, "id_number");
      if (!appellant && !respondent && !idNumber) { if (t.some((x) => x.trim())) out.skippedEmpty++; continue; }

      const dateCell = col.next_date !== undefined && col.next_date !== null ? r[col.next_date] : "";
      const nextDate = parseDate(dateCell, p.date_order) || "";
      const remarks: string[] = [];
      const rem = get(r, "remarks"); if (rem) remarks.push(rem);
      if (!nextDate && cellText(dateCell)) remarks.push(`Date in file: ${cellText(dateCell)}`);
      for (const c of p.extra_to_remarks) {
        const v = cellText(r[c]);
        if (v) remarks.push(header[c] ? `${header[c]}: ${v}` : v);
      }
      const statusText = get(r, "status");
      const reserved = parseDate(col.reserved_date != null ? r[col.reserved_date] : "", p.date_order);
      const declared = parseDate(col.declared_date != null ? r[col.declared_date] : "", p.date_order);
      let status = statusText ? toStatus(statusText) : "active";
      if (status === "active" && declared) status = "declared";
      else if (status === "active" && reserved) status = "reserved";
      if (status === "active" && statusText && !/pend|active|चालू|लंबित/i.test(statusText)) remarks.push(`Status: ${statusText}`);

      const row: Row = {
        office_id: get(r, "office_id"),
        district: get(r, "district") || p.constants.district || "",
        case_type: get(r, "case_type") || p.constants.case_type || "",
        id_number: idNumber,
        appellant, respondent,
        vakil: get(r, "vakil"),
        mobile_no: get(r, "mobile_no"),
        next_date: nextDate,
        remarks: remarks.join(" · "),
        status,
        reserved_date: reserved || "",
        declared_date: declared || "",
      };
      // our own backup file: keep record id and past dates
      const rid = get(r, "record_id");
      if (/^[0-9a-f-]{36}$/i.test(rid)) row.id = rid;
      const hist = get(r, "history");
      if (hist) { try { const h = JSON.parse(hist); if (Array.isArray(h)) row.date_history = h; } catch { /* ignore */ } }

      if (!nextDate && status === "active") out.noDate++;
      const key = dupKey(idNumber, appellant);
      if ((row.id && existingIds.has(String(row.id))) || ((idNumber || appellant) && seen.has(key))) { out.duplicates.push(row); continue; }
      seen.add(key);
      out.rows.push(row);
    }
  });
  return out;
}
