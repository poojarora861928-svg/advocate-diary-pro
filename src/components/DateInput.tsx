import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";

function isoToDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}
function displayToIso(t: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t.trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(iso);
  return isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

/** Always DD/MM/YYYY on screen; ISO (YYYY-MM-DD) underneath. Rejects impossible dates. */
export default function DateInput({ value, onChange, className = "", autoFocus }: {
  value: string; onChange: (iso: string) => void; className?: string; autoFocus?: boolean;
}) {
  const [text, setText] = useState(isoToDisplay(value));
  const [bad, setBad] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { setText(isoToDisplay(value)); }, [value]);

  function handle(raw: string) {
    const d = raw.replace(/\D/g, "").slice(0, 8);
    const f = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
    setText(f);
    if (f.length === 10) {
      const iso = displayToIso(f);
      setBad(!iso);
      onChange(iso || "");
    } else {
      setBad(false);
      onChange("");
    }
  }

  return (
    <div className={`relative ${className}`}>
      <input
        className={`input pr-10 ${bad ? "border-destructive ring-1 ring-destructive" : ""}`}
        inputMode="numeric" placeholder="DD/MM/YYYY" value={text} autoFocus={autoFocus}
        onChange={(e) => handle(e.target.value)}
      />
      <button type="button" aria-label="Open calendar" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
        onClick={() => picker.current?.showPicker?.()}>
        <CalendarDays className="w-4 h-4" />
      </button>
      <input ref={picker} type="date" tabIndex={-1} value={value || ""}
        className="absolute right-0 top-0 h-full w-8 opacity-0 pointer-events-none"
        onChange={(e) => { onChange(e.target.value); setText(isoToDisplay(e.target.value)); setBad(false); }} />
      {bad && <p className="text-xs text-destructive mt-1">This date doesn't exist</p>}
    </div>
  );
}
