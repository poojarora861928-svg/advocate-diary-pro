// AI Assistant — answers questions using ONLY the logged-in advocate's cases, with the advocate's OWN AI key.
import { cors, json, loadAI, whoIsCalling } from "../_shared/common.ts";
import { AIError, chat, type Msg, type Provider } from "../_shared/ai.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { db, role, owner } = await whoIsCalling(req);
    if ((role !== "advocate" && role !== "clerk") || !owner) return json({ error: "Not allowed" }, 403);
    const { data: plan } = await db.rpc("my_plan");
    if (plan !== "pro") return json({ error: "Ask AI is available on the Pro plan. Contact the administrator to upgrade." }, 403);
    const ai = await loadAI(owner);
    if (!ai) return json({ error: "NO_KEY" }, 400);

    const { messages } = await req.json() as { messages: Msg[] };
    const recent = (messages || []).slice(-12).map((m) => ({ role: m.role === "assistant" ? "assistant" as const : "user" as const, content: String(m.content || "").slice(0, 4000) }));
    if (!recent.length || recent[recent.length - 1].role !== "user") return json({ error: "Ask a question" }, 400);

    // Read cases as this user (database rules apply: only their own cases)
    const cols = role === "advocate"
      ? "office_id,district,case_type,id_number,appellant,respondent,vakil,mobile_no,next_date,status,reserved_date,declared_date,remarks"
      : "office_id,district,case_type,id_number,appellant,respondent,mobile_no,next_date,status,reserved_date,declared_date,remarks";
    const cases: Record<string, unknown>[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("cases").select(cols).is("deleted_at", null).order("next_date").range(from, from + 999);
      if (error) throw error;
      cases.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    // compact: drop empty fields
    const compact = cases.map((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== "" && v !== null)));
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const system = `You are the assistant inside an Indian advocate's case diary app.
Answer in the language the user writes in (Hindi, Hinglish or English). Keep answers short and clear.
- Find cases by ANY partial detail: party name, part of mobile number, case number, office ID, district, vakil, remarks.
- For matching cases show: Case No., Parties, District, Next Date, Status (and other fields if asked).
- Show dates as DD/MM/YYYY (data is YYYY-MM-DD). Today is ${today}.
- Use short markdown tables for several cases. If many match, list them and ask which one.
- Never invent anything that is not in the data. You cannot change data.
CASES (${compact.length}): ${JSON.stringify(compact)}`;

    const answer = await chat(ai.provider as Provider, ai.key, ai.model, system, recent, { maxTokens: 4000 });
    return json({ answer: answer || "(No answer)" });
  } catch (e) {
    if (e instanceof AIError) return json({ error: e.message }, 400);
    console.error("ai-assistant", e);
    return json({ error: "AI request failed. Try again." }, 500);
  }
});
