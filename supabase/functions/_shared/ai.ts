// One way to talk to every AI provider. Each advocate uses their OWN key.

export type Provider = "anthropic" | "openai" | "gemini" | "deepseek" | "xai" | "mistral" | "openrouter";
export const PROVIDERS: Provider[] = ["anthropic", "openai", "gemini", "deepseek", "xai", "mistral", "openrouter"];

const COMPAT: Record<string, string> = {
  openai: "https://api.openai.com/v1",
  deepseek: "https://api.deepseek.com",
  xai: "https://api.x.ai/v1",
  mistral: "https://api.mistral.ai/v1",
  openrouter: "https://openrouter.ai/api/v1",
};

export interface Msg { role: "user" | "assistant"; content: string }

export class AIError extends Error {
  constructor(message: string, public status = 500) { super(message); }
}

/** Turn a provider's error into plain words the advocate understands. */
async function fail(res: Response, provider: string): Promise<never> {
  const body = await res.text().catch(() => "");
  console.error(provider, res.status, body.slice(0, 500));
  if (res.status === 401 || res.status === 403) throw new AIError("The AI key was not accepted. Check that you copied the whole key.", 401);
  if (res.status === 402) throw new AIError("Your AI account has no credit left. Add credit on the provider's website.", 402);
  if (res.status === 429) {
    if (/quota|credit|billing|balance|insufficient/i.test(body)) throw new AIError("Your AI account has no credit or free quota left. Add credit on the provider's website.", 402);
    throw new AIError("The AI is busy (too many requests). Try again in a minute.", 429);
  }
  if (res.status === 400 && /context|too long|token/i.test(body)) throw new AIError("Too much data for this AI model. Choose a model with a bigger limit in Settings.", 400);
  if (res.status === 404) throw new AIError("This AI model is not available on your account. Choose another model in Settings.", 404);
  throw new AIError(`The AI service returned an error (${res.status}).`, 502);
}

/** List models the key can use. Also proves the key works. */
export async function listModels(provider: Provider, key: string): Promise<string[]> {
  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/models?limit=100", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
    if (!res.ok) await fail(res, provider);
    const d = await res.json();
    return (d.data || []).map((m: { id: string }) => m.id);
  }
  if (provider === "gemini") {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
    if (!res.ok) await fail(res, provider);
    const d = await res.json();
    return (d.models || [])
      .filter((m: { supportedGenerationMethods?: string[] }) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m: { name: string }) => m.name.replace(/^models\//, ""))
      .filter((id: string) => /^gemini/i.test(id) && !/embedding|image|tts|audio|live|robotics|computer/i.test(id));
  }
  if (provider === "openrouter") {
    const check = await fetch("https://openrouter.ai/api/v1/key", { headers: { Authorization: `Bearer ${key}` } });
    if (!check.ok) await fail(check, provider);
    const res = await fetch("https://openrouter.ai/api/v1/models", { headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) await fail(res, provider);
    const d = await res.json();
    return ["openrouter/auto", ...(d.data || []).map((m: { id: string }) => m.id)];
  }
  const res = await fetch(`${COMPAT[provider]}/models`, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) await fail(res, provider);
  const d = await res.json();
  let ids: string[] = (d.data || []).map((m: { id: string }) => m.id);
  if (provider === "openai") ids = ids.filter((id) => /^(gpt|o\d|chatgpt)/i.test(id) && !/audio|realtime|transcribe|tts|image|search|embedding|moderation|instruct|codex/i.test(id));
  if (provider === "xai") ids = ids.filter((id) => !/image|imagine|vision|video/i.test(id));
  if (provider === "mistral") ids = ids.filter((id) => !/embed|moderation|ocr|voxtral/i.test(id));
  return ids;
}

const ver = (id: string) => (id.match(/\d+(\.\d+)?/g) || []).map(Number);
function newest(ids: string[]): string | undefined {
  return ids.slice().sort((a, b) => {
    const x = ver(a), y = ver(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0);
    return a.length - b.length;
  })[0];
}

/** A sensible default model from the list (good quality, not the most expensive). */
export function recommendModel(provider: Provider, ids: string[]): string {
  const pick = (re: RegExp) => newest(ids.filter((id) => re.test(id)));
  const stable = ids.filter((id) => !/preview|exp|beta|latest-?\d|\d{8}$/i.test(id));
  let m: string | undefined;
  if (provider === "anthropic") m = ids.find((id) => /sonnet/i.test(id)) || ids[0];
  if (provider === "openai") m = newest(stable.filter((id) => /^gpt-\d+(\.\d+)?$/i.test(id))) || pick(/^gpt-\d+(\.\d+)?-mini$/i) || pick(/^gpt/i);
  if (provider === "gemini") m = newest(stable.filter((id) => /^gemini-[\d.]+-flash$/i.test(id))) || pick(/flash/i) || ids[0];
  if (provider === "deepseek") m = ids.find((id) => id === "deepseek-chat") || ids[0];
  if (provider === "xai") m = newest(stable.filter((id) => /^grok-\d/i.test(id) && !/mini|code/i.test(id))) || pick(/^grok/i);
  if (provider === "mistral") m = ids.find((id) => id === "mistral-large-latest") || ids.find((id) => id === "mistral-medium-latest") || ids[0];
  if (provider === "openrouter") m = "openrouter/auto";
  return m || ids[0] || "";
}

/** Send a conversation and get the full answer back as text. */
export async function chat(provider: Provider, key: string, model: string, system: string, messages: Msg[], opts: { json?: boolean; maxTokens?: number } = {}): Promise<string> {
  const maxTokens = opts.maxTokens || 4096;
  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: maxTokens, system, messages }),
    });
    if (!res.ok) await fail(res, provider);
    const d = await res.json();
    return (d.content || []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
  }
  if (provider === "gemini") {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: maxTokens, ...(opts.json ? { responseMimeType: "application/json" } : {}) },
      }),
    });
    if (!res.ok) await fail(res, provider);
    const d = await res.json();
    return (d?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join("");
  }
  const body: Record<string, unknown> = { model, messages: [{ role: "system", content: system }, ...messages] };
  // OpenAI reasoning models spend part of the limit on "thinking", so give them more room
  if (provider === "openai") body.max_completion_tokens = maxTokens * 4; else body.max_tokens = maxTokens;
  if (opts.json && ["openai", "deepseek", "mistral", "xai"].includes(provider)) body.response_format = { type: "json_object" };
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  if (provider === "openrouter") { headers["HTTP-Referer"] = "https://advocatediarypro.app"; headers["X-Title"] = "Advocate Diary Pro"; }
  const res = await fetch(`${COMPAT[provider]}/chat/completions`, { method: "POST", headers, body: JSON.stringify(body) });
  if (!res.ok) await fail(res, provider);
  const d = await res.json();
  return d?.choices?.[0]?.message?.content || "";
}

/** Read JSON out of an AI answer even if it is wrapped in ``` or has extra words. */
export function parseJSON<T>(text: string): T {
  const t = text.replace(/```(?:json)?/gi, "").trim();
  try { return JSON.parse(t); } catch { /* try the outermost braces */ }
  const s = t.indexOf("{"), e = t.lastIndexOf("}");
  if (s >= 0 && e > s) return JSON.parse(t.slice(s, e + 1));
  throw new AIError("The AI gave an answer that could not be read. Try again.", 502);
}
