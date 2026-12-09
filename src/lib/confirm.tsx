import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

interface Opts { title: string; message?: string; confirmText?: string; danger?: boolean }
type Fn = (o: Opts) => Promise<boolean>;
const Ctx = createContext<Fn | null>(null);

/** Friendly in-page confirmation box (instead of the browser's popup). */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(Opts & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = useCallback<Fn>((o) => new Promise((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[60] bg-ink/40 backdrop-blur-[2px] flex items-center justify-center p-3" onClick={() => close(false)}>
          <div className="card p-6 w-full max-w-md shadow-lift" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold text-ink mb-2">{state.title}</h3>
            {state.message && <p className="text-sm text-muted-foreground whitespace-pre-line mb-4">{state.message}</p>}
            <div className="flex justify-end gap-2">
              <button className="btn-outline" onClick={() => close(false)}>Cancel</button>
              <button className={state.danger ? "btn-danger" : "btn-primary"} onClick={() => close(true)}>
                {state.confirmText || "Yes, continue"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useConfirm() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useConfirm outside provider");
  return v;
}
