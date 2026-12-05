// Firebase initialisation — everything reads from VITE_ env vars (see .env.example).
// Firebase web config values are public identifiers, not secrets (section 9.6).

import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentSingleTabManager,
  connectFirestoreEmulator,
} from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

// True when the .env still holds the example placeholders — the app then runs
// in "demo data" mode (local seed menu/settings) instead of crashing.
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.apiKey !== 'YOUR_API_KEY'
);

export const app = initializeApp(firebaseConfig);

// Auth + Firestore are only initialised when the env is configured —
// otherwise `getAuth` throws auth/invalid-api-key and the app would show a
// blank screen instead of the "not configured" banner (README §2).
export const auth = isFirebaseConfigured ? getAuth(app) : null;

// Firestore with the persistent local cache so repeat visits cost ~0 reads
// (section 8 read budget). Multi-tab manager keeps one cache across tabs.
export const db = isFirebaseConfigured
  ? initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentSingleTabManager({}) }),
    })
  : null;

// App Check (section 9.8): only wired when a reCAPTCHA key is provided.
// Skipped silently otherwise so the app works out of the box on Spark.
if (isFirebaseConfigured && env.VITE_RECAPTCHA_SITE_KEY) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(env.VITE_RECAPTCHA_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    // App Check is optional — never block the app if it fails to start.
    console.warn('App Check skipped:', err?.message || err);
  }
}

// Local emulators (README "Develop without a real Firebase project"):
//   VITE_USE_AUTH_EMULATOR=1 and/or VITE_USE_FIRESTORE_EMULATOR=1
if (isFirebaseConfigured && env.VITE_USE_AUTH_EMULATOR === '1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
if (isFirebaseConfigured && env.VITE_USE_FIRESTORE_EMULATOR === '1') {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
