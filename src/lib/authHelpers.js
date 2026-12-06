// Pure auth helpers (Part A/C) — no Firebase imports, so they are unit
// testable in plain Node. AuthProvider and the route guards use these.

// Admin roles that grant access. Anything else ('removed', unknown, missing)
// grants nothing — see isAdmin() in firestore.rules.
export function isAdminRole(role) {
  return role === 'owner' || role === 'staff';
}

export function isOwnerRole(role) {
  return role === 'owner';
}

// Display name for a new Google account profile: the Google display name
// trimmed to 60 chars; if shorter than 2 chars, the part of the email
// before '@' (also trimmed to 60).
export function googleFallbackName(displayName, email) {
  const fromGoogle = String(displayName || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (fromGoogle.length >= 2) return fromGoogle;
  const local = String(email || '').split('@')[0].trim().slice(0, 60);
  return local || 'Customer';
}

// "Needs login" route helper for protected customer pages.
// Returns true only when the guard should redirect to /login right now:
//  - signed out, or
//  - signed in but email not verified (verify-email screen lives on /login), or
//  - profile finished loading and there is no profile yet.
// While the profile is still loading it returns false (guard shows a spinner
// instead of bouncing the user through /login).
export function needsLogin({ user, isVerified = false, profile = null, profileLoaded = false } = {}) {
  if (!user) return true;
  if (!isVerified) return true;
  if (!profileLoaded) return false;
  return !profile;
}

// Where to send the user after a successful login: the remembered target
// page (state.from) or home. Only same-origin absolute paths are honoured.
export function postLoginPath(from) {
  const p =
    typeof from === 'string'
      ? from
      : from && typeof from.pathname === 'string'
        ? from.pathname + (from.search || '')
        : '';
  if (!p.startsWith('/') || p.startsWith('//') || p === '/login') return '/';
  return p;
}
