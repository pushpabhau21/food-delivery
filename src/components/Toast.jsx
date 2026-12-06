// Toast — lightweight aria-live notifications (section 11 accessibility).

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null); // { message, tone }
  const timerRef = useRef(null);

  const show = useCallback((message, tone = 'info', detail = '') => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setToast({ message, tone, detail, id: Date.now() });
    timerRef.current = window.setTimeout(() => setToast(null), 3200);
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
            {toast.detail && <div className="mt-1 text-xs font-normal text-gray-200">{toast.detail}</div>}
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
