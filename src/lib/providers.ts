// AI providers the advocate can choose, with a simple step-by-step guide to get each key.
// Links and button names checked December 2026.

export interface Step { en: string; hi: string; link?: string }
export interface ProviderInfo {
  id: string;
  name: string;
  company: string;
  color: string;      // brand-neutral tint for the tile
  cost: { en: string; hi: string };
  keyLooksLike: string;
  steps: Step[];
  privacy?: { en: string; hi: string };
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "gemini", name: "Gemini", company: "Google", color: "bg-sky-50 text-sky-700",
    cost: { en: "Free to start (free daily limit). Paid plan only if you need more.", hi: "शुरुआत मुफ़्त (रोज़ की मुफ़्त सीमा)। ज़्यादा उपयोग पर ही भुगतान।" },
    keyLooksLike: "AIza…",
    steps: [
      { en: "Open Google AI Studio's API key page.", hi: "Google AI Studio का API key पेज खोलें।", link: "https://aistudio.google.com/app/apikey" },
      { en: "Sign in with your Google (Gmail) account.", hi: "अपने Google (Gmail) अकाउंट से साइन इन करें।" },
      { en: "Tap \"Create API key\". If it asks for a project, choose the default one or create a new one.", hi: "\"Create API key\" दबाएँ। प्रोजेक्ट पूछे तो default चुनें या नया बनाएँ।" },
      { en: "Tap the copy button next to the new key.", hi: "नई key के पास वाला copy बटन दबाएँ।" },
      { en: "Come back here, paste it in the box below and tap \"Test key\".", hi: "यहाँ वापस आकर नीचे बॉक्स में paste करें और \"Test key\" दबाएँ।" },
    ],
    privacy: { en: "On Google's free tier, Google may use what you send to improve its products. For client data, turning on billing in AI Studio is safer.", hi: "Google के मुफ़्त प्लान में भेजा गया डेटा Google अपने सुधार के लिए उपयोग कर सकता है। क्लाइंट डेटा के लिए AI Studio में billing चालू करना बेहतर है।" },
  },
  {
    id: "anthropic", name: "Claude", company: "Anthropic", color: "bg-orange-50 text-orange-700",
    cost: { en: "Paid. Add a small prepaid credit first (e.g. $5).", hi: "सशुल्क। पहले थोड़ा prepaid credit डालें (जैसे $5)।" },
    keyLooksLike: "sk-ant-…",
    steps: [
      { en: "Open the Claude Console and sign up or sign in.", hi: "Claude Console खोलें और साइन अप / साइन इन करें।", link: "https://platform.claude.com/" },
      { en: "Go to Settings → Billing and buy some credit.", hi: "Settings → Billing में जाकर कुछ credit खरीदें।", link: "https://platform.claude.com/settings/billing" },
      { en: "Go to Settings → API keys and tap \"Create key\". Give it any name, like \"Diary\".", hi: "Settings → API keys में \"Create key\" दबाएँ। कोई भी नाम दें, जैसे \"Diary\"।", link: "https://platform.claude.com/settings/keys" },
      { en: "Copy the key. It is shown only once, so copy it now.", hi: "Key copy करें। यह सिर्फ़ एक बार दिखती है, अभी copy कर लें।" },
      { en: "Come back here, paste it in the box below and tap \"Test key\".", hi: "यहाँ वापस आकर नीचे बॉक्स में paste करें और \"Test key\" दबाएँ।" },
    ],
  },
  {
    id: "openai", name: "ChatGPT", company: "OpenAI", color: "bg-emerald-50 text-emerald-700",
    cost: { en: "Paid. Add prepaid credit first (a ChatGPT Plus subscription does not include it).", hi: "सशुल्क। पहले prepaid credit डालें (ChatGPT Plus subscription में यह शामिल नहीं है)।" },
    keyLooksLike: "sk-…",
    steps: [
      { en: "Open the OpenAI Platform and sign in (you can use your ChatGPT login).", hi: "OpenAI Platform खोलें और साइन इन करें (ChatGPT वाला login चलेगा)।", link: "https://platform.openai.com/" },
      { en: "Open Billing and add credit (e.g. $5).", hi: "Billing खोलें और credit डालें (जैसे $5)।", link: "https://platform.openai.com/settings/organization/billing/overview" },
      { en: "Open the API keys page and tap \"Create new secret key\".", hi: "API keys पेज खोलें और \"Create new secret key\" दबाएँ।", link: "https://platform.openai.com/api-keys" },
      { en: "Copy the key. It is shown only once.", hi: "Key copy करें। यह सिर्फ़ एक बार दिखती है।" },
      { en: "Come back here, paste it in the box below and tap \"Test key\".", hi: "यहाँ वापस आकर नीचे बॉक्स में paste करें और \"Test key\" दबाएँ।" },
    ],
  },
  {
    id: "deepseek", name: "DeepSeek", company: "DeepSeek", color: "bg-indigo-50 text-indigo-700",
    cost: { en: "Paid but very cheap. Top up a small amount first (about $2).", hi: "सशुल्क पर बहुत सस्ता। पहले थोड़ा top-up करें (लगभग $2)।" },
    keyLooksLike: "sk-…",
    steps: [
      { en: "Open the DeepSeek Platform and sign up or sign in.", hi: "DeepSeek Platform खोलें और साइन अप / साइन इन करें।", link: "https://platform.deepseek.com/" },
      { en: "Open \"Top up\" and add a small balance (card or PayPal).", hi: "\"Top up\" खोलें और थोड़ा balance डालें (card या PayPal)।", link: "https://platform.deepseek.com/top_up" },
      { en: "Open \"API keys\" and tap \"Create new API key\".", hi: "\"API keys\" खोलें और \"Create new API key\" दबाएँ।", link: "https://platform.deepseek.com/api_keys" },
      { en: "Copy the key. It is shown only once.", hi: "Key copy करें। यह सिर्फ़ एक बार दिखती है।" },
      { en: "Come back here, paste it in the box below and tap \"Test key\".", hi: "यहाँ वापस आकर नीचे बॉक्स में paste करें और \"Test key\" दबाएँ।" },
    ],
  },
  {
    id: "xai", name: "Grok", company: "xAI", color: "bg-zinc-100 text-zinc-800",
    cost: { en: "Paid. Load credits in the xAI Console first. X Premium is not needed.", hi: "सशुल्क। पहले xAI Console में credit डालें। X Premium की ज़रूरत नहीं।" },
    keyLooksLike: "xai-…",
    steps: [
      { en: "Open the xAI Console and sign up or sign in (a Grok or X account works).", hi: "xAI Console खोलें और साइन अप / साइन इन करें (Grok या X अकाउंट चलेगा)।", link: "https://console.x.ai/" },
      { en: "If asked, create your team (keep the name \"Personal\") and add credits.", hi: "पूछे तो team बनाएँ (नाम \"Personal\" रहने दें) और credit डालें।" },
      { en: "Open \"API Keys\" and tap \"Create API Key\".", hi: "\"API Keys\" खोलें और \"Create API Key\" दबाएँ।", link: "https://console.x.ai/team/default/api-keys" },
      { en: "Copy the key straight away.", hi: "Key तुरंत copy कर लें।" },
      { en: "Come back here, paste it in the box below and tap \"Test key\".", hi: "यहाँ वापस आकर नीचे बॉक्स में paste करें और \"Test key\" दबाएँ।" },
    ],
  },
  {
    id: "mistral", name: "Mistral", company: "Mistral AI", color: "bg-amber-50 text-amber-700",
    cost: { en: "Free mode available (with limits). Pay-as-you-go for more.", hi: "मुफ़्त मोड उपलब्ध (सीमा के साथ)। ज़्यादा के लिए भुगतान।" },
    keyLooksLike: "32 letters/numbers",
    steps: [
      { en: "Open the Mistral console and sign up or sign in.", hi: "Mistral console खोलें और साइन अप / साइन इन करें।", link: "https://console.mistral.ai/" },
      { en: "If asked, choose the free plan (you may need to verify your phone number).", hi: "पूछे तो free plan चुनें (फ़ोन नंबर verify करना पड़ सकता है)।" },
      { en: "Open \"API keys\" and tap \"Create new key\".", hi: "\"API keys\" खोलें और \"Create new key\" दबाएँ।", link: "https://console.mistral.ai/api-keys" },
      { en: "Copy the key. It is shown only once.", hi: "Key copy करें। यह सिर्फ़ एक बार दिखती है।" },
      { en: "Come back here, paste it in the box below and tap \"Test key\".", hi: "यहाँ वापस आकर नीचे बॉक्स में paste करें और \"Test key\" दबाएँ।" },
    ],
    privacy: { en: "On Mistral's free mode, your data may be used for training. For client data, a paid plan is safer.", hi: "Mistral के मुफ़्त मोड में आपका डेटा training के लिए उपयोग हो सकता है। क्लाइंट डेटा के लिए paid plan बेहतर है।" },
  },
  {
    id: "openrouter", name: "OpenRouter", company: "Many models, one key", color: "bg-violet-50 text-violet-700",
    cost: { en: "Paid. Add credit (about $5). One key gives you hundreds of models.", hi: "सशुल्क। credit डालें (लगभग $5)। एक key से सैकड़ों models।" },
    keyLooksLike: "sk-or-…",
    steps: [
      { en: "Open OpenRouter and sign up (Google or email).", hi: "OpenRouter खोलें और साइन अप करें (Google या email)।", link: "https://openrouter.ai/" },
      { en: "Open \"Credits\" and add some credit.", hi: "\"Credits\" खोलें और कुछ credit डालें।", link: "https://openrouter.ai/settings/credits" },
      { en: "Open \"Keys\" and tap \"Create Key\". Give it any name.", hi: "\"Keys\" खोलें और \"Create Key\" दबाएँ। कोई भी नाम दें।", link: "https://openrouter.ai/settings/keys" },
      { en: "Copy the key. It is shown only once.", hi: "Key copy करें। यह सिर्फ़ एक बार दिखती है।" },
      { en: "Come back here, paste it in the box below and tap \"Test key\".", hi: "यहाँ वापस आकर नीचे बॉक्स में paste करें और \"Test key\" दबाएँ।" },
    ],
  },
];

export const providerName = (id?: string | null) => PROVIDERS.find((p) => p.id === id)?.name || id || "";
