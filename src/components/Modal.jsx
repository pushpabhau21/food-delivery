// Modal — accessible dialog with backdrop, ESC to close and focus trap-lite.
//
// Focus handling (Fix 1): the effect below depends ONLY on [open]. Callers pass
// inline onClose closures that change on every render; if the effect depended
// on onClose it would re-run (and steal focus) on every keystroke. The latest
// onClose is kept in a ref instead. Initial focus is chosen once on open:
// explicit [data-autofocus] first, then the first text field, then the first
// button that is not the header close (✕) button. Focus is restored to the
// element that opened the dialog when it closes.

import { useEffect, useRef } from 'react';
import { IconClose } from './icons.jsx';

export default function Modal({ open, onClose, title, children, wide = false }) {
  const panelRef = useRef(null);
  const openerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    // Remember the opener so focus can return to it on close.
    openerRef.current = document.activeElement;

    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);

    // Initial focus, once, only when the dialog opens.
    const panel = panelRef.current;
    const buttons = panel ? [...panel.querySelectorAll('button')] : [];
    const target =
      panel?.querySelector('[data-autofocus], [autofocus]') ||
      panel?.querySelector('textarea, input, select') ||
      buttons.find((b) => b.getAttribute('aria-label') !== 'Close');
    if (target) target.focus();

    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      const opener = openerRef.current;
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
        opener.focus();
      }
      openerRef.current = null;
    };
  }, [open]);

  if (!open) return null;

  const close = () => onCloseRef.current();

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-black/45"
        onClick={close}
        tabIndex={-1}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative bg-white w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'} max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-card p-5 sm:p-6`}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-lg text-ink">{title}</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="w-10 h-10 rounded-full bg-mint text-primary grid place-items-center hover:bg-primary hover:text-white transition-colors"
          >
            <IconClose />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
