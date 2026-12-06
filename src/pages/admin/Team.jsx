// Team (owner only, section 7.8) — list admins, add a staff member by the
// UID created in the Firebase console, change roles, remove access.
// Lock-out protection (Part A1): an owner can never remove/demote themselves,
// and the last remaining owner can never be removed (enforced here in the UI
// and in firestore.rules).

import { useEffect, useMemo, useState } from 'react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { fetchTeam, addTeamMember, removeTeamMember } from '../../services/adminService.js';
import { validateTeamUid, validateTeamRole, validateTeamEmail, validateTeamName } from '../../lib/validators.js';
import { useAdmin } from '../../admin/AdminGuard.jsx';
import { useToast } from '../../components/Toast.jsx';
import { Spinner } from '../../components/Loading.jsx';

export default function Team() {
  const { admin } = useAdmin();
  const { show } = useToast();
  const [members, setMembers] = useState(undefined);
  const [uid, setUid] = useState('');
  const [role, setRole] = useState('staff');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);

  async function refresh() {
    setMembers(await fetchTeam());
  }

  useEffect(() => {
    refresh().catch(() => setMembers([]));
  }, []);

  const ownerCount = useMemo(
    () => (members || []).filter((m) => m.role === 'owner').length,
    [members]
  );

  function lockReason(member) {
    if (member.uid === admin?.uid) return 'You cannot remove or demote yourself.';
    if (member.role === 'owner' && ownerCount <= 1) return 'The last remaining owner cannot be removed.';
    return null;
  }

  async function addMember(e) {
    e.preventDefault();
    if (busy) return;
    // Validate everything before saving (Part A2) — clear English errors.
    const uidErr = validateTeamUid(uid);
    const roleErr = validateTeamRole(role);
    const emailErr = validateTeamEmail(email);
    const nameErr = validateTeamName(name);
    const firstError = uidErr || roleErr || emailErr || nameErr;
    if (firstError) {
      setFormError(firstError);
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      await addTeamMember({
        uid: uid.trim(),
        role,
        email: email.trim(),
        name: name.trim(),
      });
      show('Team member added.', 'success');
      setUid('');
      setEmail('');
      setName('');
      await refresh();
    } catch (err) {
      show(err?.message || 'Could not add the member. Check the UID.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(member, newRole) {
    const lock = lockReason(member);
    if (lock && newRole !== 'owner') {
      show(lock, 'error');
      return;
    }
    try {
      await setDoc(doc(db, 'admins', member.uid), { role: newRole }, { merge: true });
      await refresh();
      show('Role updated.', 'success');
    } catch {
      show('Could not update the role.', 'error');
    }
  }

  async function removeMember(member) {
    const lock = lockReason(member);
    if (lock) {
      show(lock, 'error');
      return;
    }
    try {
      await removeTeamMember(member.uid);
      await refresh();
      show('Team member removed. They no longer have admin access.', 'success');
    } catch (err) {
      show(err?.message || 'Could not remove the member.', 'error');
    }
  }

  if (members === undefined) return <Spinner label="Loading team…" />;

  return (
    <div className="max-w-3xl">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Team</h1>
      <p className="text-muted text-sm mt-1">
        First create the user in Firebase Console → Authentication → Users → Add user, then paste their UID here.
      </p>

      <form onSubmit={addMember} className="bg-white rounded-3xl shadow-card p-5 border border-hairline/60 mt-5 space-y-4">
        <h2 className="font-display font-extrabold text-lg text-ink">Add team member</h2>
        <div>
          <label htmlFor="t-uid" className="block text-xs font-bold text-muted mb-1.5">
            UID (from the Firebase console)
          </label>
          <input
            id="t-uid"
            value={uid}
            onChange={(e) => setUid(e.target.value)}
            placeholder="e.g. 8Xk…abcXYZ"
            className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="t-email" className="block text-xs font-bold text-muted mb-1.5">
              Email (optional)
            </label>
            <input
              id="t-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="t-name" className="block text-xs font-bold text-muted mb-1.5">
              Display name (optional)
            </label>
            <input
              id="t-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>
        <div>
          <label htmlFor="t-role" className="block text-xs font-bold text-muted mb-1.5">
            Role
          </label>
          <select
            id="t-role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="staff">Staff — orders, dashboard, customers, reports (read-only)</option>
            <option value="owner">Owner — everything including menu, settings, coupons and team</option>
          </select>
        </div>
        {formError && (
          <p className="text-red-600 text-sm font-bold" role="alert">
            {formError}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || !uid.trim()}
          className="rounded-full bg-primary text-white font-extrabold text-sm px-6 min-h-[46px] hover:bg-deep disabled:opacity-50"
        >
          {busy ? 'Adding…' : 'Add member'}
        </button>
      </form>

      <ul className="mt-5 space-y-3">
        {members.map((m) => {
          const lock = lockReason(m);
          const locked = Boolean(lock);
          return (
            <li key={m.uid} className="bg-white rounded-2xl shadow-card border border-hairline/60 p-4 flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-ink">{m.name || m.email || 'Unnamed'}</p>
                <p className="text-muted text-xs font-mono truncate">{m.uid}</p>
                {lock && <p className="text-muted text-xs mt-1">{lock}</p>}
              </div>
              <select
                value={m.role || 'staff'}
                onChange={(e) => changeRole(m, e.target.value)}
                disabled={locked}
                title={lock || undefined}
                aria-label={`Role for ${m.name || m.uid}`}
                className="min-h-[40px] rounded-xl border border-hairline bg-cream px-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
              >
                <option value="owner">Owner</option>
                <option value="staff">Staff</option>
                <option value="removed">Removed</option>
              </select>
              <button
                type="button"
                onClick={() => removeMember(m)}
                disabled={locked}
                title={lock || 'Remove admin access'}
                className="min-h-[40px] rounded-xl border border-red-200 text-red-600 font-extrabold text-xs px-4 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Remove
              </button>
              {m.uid === admin?.uid && <span className="text-primary text-[11px] font-extrabold">You</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
