// InstallAppButton — polite "Download app" banner for the Home page.
// Renders nothing unless Chrome on Android fires beforeinstallprompt (and
// the app is not already installed / recently dismissed), so iPhone,
// in-app browsers and desktop see the page exactly as before.
import { useEffect, useState } from 'react';
import {
  isStandalone,
  isDismissedRecently,
  rememberDismissed,
  shouldShowInstall,
} from '../lib/pwaInstall.js';

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(() =>
    isDismissedRecently(typeof window === 'undefined' ? null : getStorage(), Date.now(), 7),
  );
  const [standalone] = useState(() =>
    typeof window === 'undefined' ? false : isStandalone(window),
  );
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setClosed(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function handleInstall() {
    const promptEvent = deferredPrompt;
    if (!promptEvent) return;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      // A saved prompt event can only be used once — always clear it.
      setDeferredPrompt(null);
      if (!choice || choice.outcome !== 'accepted') {
        rememberDismissed(getStorage(), Date.now());
        setDismissed(true);
      }
    } catch {
      setDeferredPrompt(null);
      setClosed(true);
    }
  }

  function handleDismiss() {
    rememberDismissed(getStorage(), Date.now());
    setDismissed(true);
  }

  const visible =
    !closed &&
    shouldShowInstall({
      hasPrompt: Boolean(deferredPrompt),
      standalone,
      dismissed,
    });
  if (!visible) return null;

  return (
    <section
      className="mt-5 bg-mint rounded-[22px] shadow-card p-4 sm:p-5 flex flex-wrap items-center gap-x-3 gap-y-3"
      aria-label="Download app"
    >
      <div className="w-full sm:w-auto sm:flex-1 min-w-0">
        <p className="font-display font-extrabold text-deep text-[15px] sm:text-base leading-snug">
          Download app for a better experience
        </p>
        <p className="text-muted text-sm mt-0.5">Faster ordering, right from your phone.</p>
      </div>
      <button
        type="button"
        onClick={handleInstall}
        className="flex-1 sm:flex-none min-h-[48px] rounded-full bg-primary text-white font-extrabold px-4 sm:px-5 hover:bg-deep transition-colors"
      >
        Download app
      </button>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss"
        className="shrink-0 w-11 h-11 rounded-full text-primary text-xl leading-none hover:bg-white/70 transition-colors"
      >
        <span aria-hidden="true">×</span>
      </button>
    </section>
  );
}
