// AI Data Cleanup — suggests one correct spelling for District / Vakil variants.
// Advocate only, Pro plan only. Uses the advocate's OWN AI key.
import { cors, json, loadAI, whoIsCalling } from "../_shared/common.ts";
import { AIError, chat, parseJSON, type Provider } from "../_shared/ai.ts";

// ---- matching rules (safety net after the AI) ----
type Group = { canonical: string; variants: string[] };
const ROLE: Record<string, string> = { adv: "advocate", advocate: "advocate", party: "party", self: "self", sr: "senior", senior: "senior", jr: "junior", junior: "junior" };
const words = (v: string) => v.toLowerCase().replace(/[.,'"`()\-_/\\]+/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function sameVakil(a: string, b: string) {
  const f = (v: string) => { const w = words(v); return { r: [...new Set(w.map((x) => ROLE[x]).filter(Boolean))].sort().join("|"), core: w.filter((x) => !ROLE[x]) }; };
  const x = f(a), y = f(b);
  if (x.r !== y.r) return false;
  const cx = x.core.join(""), cy = y.core.join("");
  if (!cx || !cy) return words(a).join("") === words(b).join("");
  if (cx === cy) return true;
  if (x.core[0]?.[0] !== y.core[0]?.[0]) return false;
  return lev(cx, cy) <= (Math.max(cx.length, cy.length) >= 12 ? 2 : 1);
}
function sameDistrict(a: string, b: string) {
  const f = (v: string) => words(v).filter((w) => !["city", "town", "district"].includes(w)).join("");
  const x = f(a), y = f(b);
  if (!x || !y) return false;
  if (x === y) return true;
  return x[0] === y[0] && lev(x, y) <= Math.max(1, Math.floor(Math.max(x.length, y.length) * 0.2));
}

function prompt(field: "district" | "vakil", values: string[]) {
  const rules = field === "district"
    ? `These are district / city / court place names from Indian court records. Group ONLY obvious typos or spelling variants of the SAME district (e.g. "Nagour"/"Nagaur", "Sawai Madhopud"/"Sawai Madhopur", "S. Madhopur"/"Sawai Madhopur", "JAIPUR"/"Jaipur"). "Jaipur" and "Jaisalmer" are different. Pick the properly spelled, properly cased name.`
    : `These are advocate (vakil) names. Group ONLY variants of the SAME advocate that differ by case, dots, spaces or a clear one-letter typo (e.g. "C.M. Gupta", "cm gupta", "CM Gupta"). Different first names or initials are DIFFERENT people even with the same surname. A name with "Party", "Self", "Adv", "Sr." or "Jr." is a DIFFERENT identity from the same name without it — never merge across these words, and keep them in the canonical.`;
  return `You clean up a list of raw ${field} values. ${rules}
Be conservative: when in doubt keep values separate. Every input value must appear in exactly one group.
Return ONLY JSON like {"groups":[{"canonical":"Nagaur","variants":["Nagaur","Nagour"]}]}.
VALUES (${values.length}): ${JSON.stringify(values)}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { db, role, owner } = await whoIsCalling(req);
    if (role !== "advocate" || !owner) return json({ error: "Only advocate" }, 403);
    const { data: plan } = await db.rpc("my_plan");
    if (plan !== "pro") return json({ error: "AI Data Cleanup is available on the Pro plan. Contact the administrator to upgrade." }, 403);
    const ai = await loadAI(owner);
    if (!ai) return json({ error: "NO_KEY" }, 400);

    const { field, values } = await req.json() as { field: "district" | "vakil"; values: string[] };
    if (field !== "district" && field !== "vakil" || !Array.isArray(values)) return json({ error: "Bad request" }, 400);
    const unique = [...new Set(values.map((v) => String(v || "").trim()).filter(Boolean))].slice(0, 3000);
    if (!unique.length) return json({ groups: [] });

    const text = await chat(ai.provider as Provider, ai.key, ai.model, "You clean up spelling variants in court records. Reply with JSON only.",
      [{ role: "user", content: prompt(field, unique) }], { json: true, maxTokens: 8000 });
    const parsed = parseJSON<{ groups?: Group[] }>(text);
    const input = new Set(unique);
    const same = field === "vakil" ? sameVakil : sameDistrict;
    const groups: Group[] = (Array.isArray(parsed?.groups) ? parsed.groups : [])
      .map((g: Group) => {
        const canonical = String(g?.canonical || "").trim();
        const variants = [...new Set((g?.variants || []).map((v) => String(v).trim()))].filter((v) => input.has(v) && same(canonical, v));
        return { canonical, variants };
      })
      .filter((g: Group) => g.canonical && g.variants.length);
    return json({ groups });
  } catch (e) {
    if (e instanceof AIError) return json({ error: e.message }, 400);
    console.error("cleanup-suggest", e);
    return json({ error: "Failed" }, 500);
  }
});
