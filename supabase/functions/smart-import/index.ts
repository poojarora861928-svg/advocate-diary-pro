// Smart Excel import: the AI looks at the TOP rows of each sheet and works out which column is what.
// Pro plan only. Only a small sample is sent to the AI; the app then converts every row itself and shows a preview.
import { cors, json, loadAI, whoIsCalling } from "../_shared/common.ts";
import { AIError, chat, parseJSON, type Provider } from "../_shared/ai.ts";

const FIELDS = {
  office_id: "Office / file / serial number the advocate uses internally",
  district: "District, city, tehsil or court place",
  case_type: "Type of case (Appeal, Revision, Nigrani, TA, LR, Civil Suit, Writ, अपील, निगरानी …)",
  id_number: "Case number / registration number (e.g. 1234/2024, Appeal/TA/123/2023)",
  appellant: "First party: appellant / petitioner / plaintiff / applicant (अपीलार्थी, प्रार्थी, वादी)",
  respondent: "Second party: respondent / defendant / opposite party (प्रत्यर्थी, अप्रार्थी, प्रतिवादी)",
  parties: "ONE column holding BOTH parties, like 'Ram vs Shyam' or 'राम बनाम श्याम' (use only if there are no separate party columns)",
  vakil: "Advocate / counsel / vakil name (often the other side's or the associate)",
  mobile_no: "Client mobile / phone number",
  next_date: "Next hearing date (अगली तारीख / पेशी)",
  remarks: "Remarks, stage, notes, purpose of hearing (कैफियत, स्टेज)",
  status: "Status like pending / reserved / decided / disposed",
  reserved_date: "Date judgment was reserved",
  declared_date: "Date of decision / order / disposal",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { db, role, owner } = await whoIsCalling(req);
    if (role !== "advocate" || !owner) return json({ error: "Only the advocate can import." }, 403);
    const { data: plan } = await db.rpc("my_plan");
    if (plan !== "pro") return json({ error: "Smart AI import is available on the Pro plan." }, 403);
    const ai = await loadAI(owner);
    if (!ai) return json({ error: "NO_KEY" }, 400);

    const { sheets } = await req.json() as { sheets: { name: string; totalRows: number; rows: string[][] }[] };
    if (!Array.isArray(sheets) || !sheets.length) return json({ error: "The file is empty." }, 400);
    const sample = sheets.slice(0, 15).map((s) => ({
      name: String(s.name).slice(0, 60),
      totalRows: s.totalRows,
      rows: (s.rows || []).slice(0, 40).map((r, i) => `${i + 1}: ${JSON.stringify((r || []).slice(0, 30).map((c) => String(c ?? "").slice(0, 80)))}`).join("\n"),
    }));

    const system = `You map an Indian advocate's messy Excel case list onto a fixed case-diary format.
The file can be in English, Hindi or both. Headers may be missing, merged, on row 2-5, or repeated. Some sheets may be blank, summaries or notes.
Target fields (key: meaning):
${Object.entries(FIELDS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}

For EACH sheet decide:
- "use": true if it holds a case list, false otherwise.
- "header_row": 1-based row number of the header row (0 if there is no header row).
- "first_data_row": 1-based row number where case rows start.
- "columns": for each target field, the 0-based column index that holds it, or null. Never use one column for two fields, except that a combined "parties" column replaces appellant+respondent.
- "extra_to_remarks": 0-based indexes of other useful columns (e.g. stage, court room, purpose) whose text should be added to remarks. Do not include serial-number-only columns.
- "constants": values that apply to the whole sheet when there is no column for them, e.g. {"district":"Ajmer"} if the sheet name or a title row clearly says so. Otherwise {}.
- "date_order": "DMY", "MDY" or "YMD" — how dates are written in this sheet (Indian files are almost always DMY).
- "note": one short plain-English sentence about what you found.
Return ONLY JSON: {"sheets":[{"name":"...","use":true,"header_row":1,"first_data_row":2,"columns":{"office_id":null,...},"extra_to_remarks":[],"constants":{},"date_order":"DMY","note":"..."}]}`;

    const text = await chat(ai.provider as Provider, ai.key, ai.model, system,
      [{ role: "user", content: `SHEETS:\n${sample.map((s) => `### Sheet "${s.name}" (${s.totalRows} rows in total)\n${s.rows}`).join("\n\n")}` }],
      { json: true, maxTokens: 6000 });
    const parsed = parseJSON<{ sheets: unknown[] }>(text);
    return json({ sheets: Array.isArray(parsed?.sheets) ? parsed.sheets : [] });
  } catch (e) {
    if (e instanceof AIError) return json({ error: e.message }, 400);
    console.error("smart-import", e);
    return json({ error: "The AI could not read this file. Try again, or match the columns yourself." }, 500);
  }
});
