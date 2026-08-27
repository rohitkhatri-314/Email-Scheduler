import { createContext, useCallback, useContext, useState, ReactNode } from 'react';

interface Toast { id: number; message: string; kind: 'success' | 'error'; }
const ToastCtx = createContext<(message: string, kind?: 'success' | 'error') => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id}
            className={`rounded-lg px-4 py-2.5 text-sm text-white shadow-lg ${t.kind === 'error' ? 'bg-red-600' : 'bg-brand'}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
