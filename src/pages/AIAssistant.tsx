import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { ArrowUp, Loader2, Sparkles, Trash2, KeyRound } from "lucide-react";
import { callFn, useAuth } from "@/lib/auth";
import { providerName } from "@/lib/providers";
import { toast } from "sonner";

interface Msg { role: "user" | "assistant"; content: string }
const suggestions = [
  "Aaj kaun se cases lage hain?",
  "Is hafte ki saari tareekhein dikhao",
  "Kaun se cases reserved hain?",
  "Sharma naam ke saare cases dikhao",
];

export default function AIAssistant() {
  const { ai, role } = useAuth();
  const [msgs, setMsgs] = useState<Msg[]>([]);   // kept only while this page is open
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);

  if (!ai) {
    return (
      <div className="max-w-lg mx-auto card p-8 text-center space-y-4 mt-4">
        <div className="w-14 h-14 rounded-2xl bg-accent-soft text-accent flex items-center justify-center mx-auto"><Sparkles className="w-7 h-7" /></div>
        <h1 className="text-xl font-extrabold text-ink">Ask AI about your cases</h1>
        <p className="text-sm text-muted-foreground">
          {role === "advocate"
            ? "To use this, add your own AI key (Gemini, Claude, ChatGPT, DeepSeek, Grok and others). It takes about 2 minutes, and a simple guide shows you how."
            : "The advocate has not turned on AI yet. Ask them to add an AI key in Settings."}
        </p>
        {role === "advocate" && <Link to="/settings#ai" className="btn-primary"><KeyRound className="w-4 h-4" /> Add my AI key</Link>}
      </div>
    );
  }

  async function send(text = input.trim()) {
    if (!text || busy) return;
    setInput("");
    const history = [...msgs, { role: "user" as const, content: text }];
    setMsgs(history);
    setBusy(true);
    try {
      const r = await callFn<{ answer: string }>("ai-assistant", { messages: history });
      setMsgs([...history, { role: "assistant", content: r.answer }]);
    } catch (e) {
      toast.error((e as Error).message);
      setMsgs(history.slice(0, -1));
      setInput(text);
    } finally { setBusy(false); }
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-13rem)] lg:h-[calc(100dvh-9rem)] max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-3">
        <div><h1 className="page-title">Ask AI</h1><p className="page-sub">Using {providerName(ai.provider)} · answers come only from your diary</p></div>
        {msgs.length > 0 && <button className="btn-ghost btn-sm" onClick={() => setMsgs([])}><Trash2 className="w-4 h-4" /> Clear</button>}
      </div>
      <div ref={box} className="flex-1 overflow-y-auto space-y-4 py-2">
        {msgs.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-5">
            <div className="w-16 h-16 rounded-3xl bg-ink text-accent flex items-center justify-center"><Sparkles className="w-8 h-8" /></div>
            <p className="text-sm text-muted-foreground max-w-sm">Ask in Hindi, Hinglish or English: dates, parties, reserved cases, anything in your diary.</p>
            <div className="grid sm:grid-cols-2 gap-2 w-full">
              {suggestions.map((s) => <button key={s} className="btn-outline justify-start text-left font-medium" onClick={() => send(s)}>{s}</button>)}
            </div>
          </div>
        ) : msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "gap-3"}`}>
            {m.role === "assistant" && <div className="w-8 h-8 shrink-0 rounded-xl bg-ink text-accent flex items-center justify-center"><Sparkles className="w-4 h-4" /></div>}
            <div className={m.role === "user" ? "max-w-[85%] bg-primary text-white rounded-2xl rounded-br-md px-4 py-2.5 text-sm whitespace-pre-wrap" : "max-w-[90%] card px-4 py-3 text-sm prose-chat overflow-x-auto"}>
              {m.role === "user" ? m.content : <ReactMarkdown>{m.content}</ReactMarkdown>}
            </div>
          </div>
        ))}
        {busy && <div className="flex gap-3"><div className="w-8 h-8 rounded-xl bg-ink text-accent flex items-center justify-center"><Loader2 className="w-4 h-4 animate-spin" /></div><p className="text-sm text-muted-foreground self-center">Looking through your diary…</p></div>}
      </div>
      <div className="mt-3 card p-2 flex gap-2 items-end">
        <textarea className="flex-1 resize-none bg-transparent outline-none text-sm px-2 py-2 min-h-[44px] max-h-32" rows={1} value={input} disabled={busy} placeholder="Ask about a case…"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="btn-primary w-11 h-11 p-0 rounded-xl" onClick={() => send()} disabled={busy || !input.trim()} aria-label="Send"><ArrowUp className="w-5 h-5" /></button>
      </div>
    </div>
  );
}
