// Advocate saves, tests or removes their OWN AI key. The key is stored encrypted and never sent back to the browser.
import { adminClient, cors, encrypt, json, loadAI, whoIsCalling } from "../_shared/common.ts";
import { AIError, listModels, PROVIDERS, recommendModel, type Provider } from "../_shared/ai.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { role, owner } = await whoIsCalling(req);
    if (role !== "advocate" || !owner) return json({ error: "Only the advocate can change the AI key." }, 403);
    const body = await req.json() as { action: string; provider?: Provider; key?: string; model?: string };
    const admin = adminClient();

    if (body.action === "remove") {
      await admin.from("ai_secrets").delete().eq("owner_id", owner);
      await admin.from("ai_settings").delete().eq("owner_id", owner);
      return json({ ok: true });
    }

    // Models for the saved key (to change model without re-entering the key)
    if (body.action === "models") {
      const ai = await loadAI(owner);
      if (!ai) return json({ error: "No AI key saved yet." }, 400);
      const models = await listModels(ai.provider as Provider, ai.key);
      return json({ models, recommended: recommendModel(ai.provider as Provider, models) });
    }

    if (body.action === "set_model") {
      if (!body.model) return json({ error: "Choose a model." }, 400);
      await admin.from("ai_settings").update({ model: body.model, updated_at: new Date().toISOString() }).eq("owner_id", owner);
      return json({ ok: true });
    }

    const provider = body.provider as Provider;
    const key = String(body.key || "").trim();
    if (!PROVIDERS.includes(provider)) return json({ error: "Choose an AI provider." }, 400);
    if (key.length < 10 || /\s/.test(key)) return json({ error: "This does not look like a complete key. Copy it again." }, 400);

    // Test = check the key works and list its models
    const models = await listModels(provider, key);
    if (!models.length) return json({ error: "The key works, but no usable models were found on this account." }, 400);
    const recommended = recommendModel(provider, models);
    if (body.action === "test") return json({ ok: true, models, recommended });

    if (body.action === "save") {
      const model = body.model && models.includes(body.model) ? body.model : recommended;
      await admin.from("ai_secrets").upsert({ owner_id: owner, cipher: await encrypt(key) });
      await admin.from("ai_settings").upsert({ owner_id: owner, provider, model, key_hint: `••••${key.slice(-4)}`, updated_at: new Date().toISOString() });
      return json({ ok: true, model });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    if (e instanceof AIError) return json({ error: e.message }, 400);
    console.error("ai-key", e);
    return json({ error: "Could not reach the AI provider. Try again." }, 500);
  }
});
