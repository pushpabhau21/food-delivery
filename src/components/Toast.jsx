// Toast — lightweight aria-live notifications (section 11 accessibility).

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null); // { message, tone }
  const timerRef = useRef(null);

  // `detail` is an optional small grey line under the message so a failure
  // never hides its cause (e.g. "Error code: permission-denied · step: checkout").
  const show = useCallback((message, tone = 'info', detail = null) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setToast({ message, tone, detail, id: Date.now() });
    timerRef.current = window.setTimeout(() => setToast(null), detail ? 6500 : 3200);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* aria-live so screen readers announce toasts without stealing focus */}
      <div aria-live="polite" aria-atomic="true" className="fixed inset-x-0 top-20 z-[70] flex justify-center px-4 pointer-events-none">
        {toast && (
          <div
            key={toast.id}
            role="status"
            className={`max-w-sm rounded-2xl px-4 py-3 text-sm font-semibold shadow-card text-white ${
              toast.tone === 'error' ? 'bg-red-600' : toast.tone === 'success' ? 'bg-primary' : 'bg-deep'
            }`}
          >
            {toast.message}
            {toast.detail && (
              <span className="block text-[11px] font-medium text-white/80 mt-1 break-words">{toast.detail}</span>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
