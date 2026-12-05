// Team (owner only, section 7.8) — list admins, add a staff member by the
// UID created in the Firebase console, change roles, remove access.

import { useEffect, useState } from 'react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { fetchTeam } from '../../services/adminService.js';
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

  async function refresh() {
    setMembers(await fetchTeam());
  }

  useEffect(() => {
    refresh().catch(() => setMembers([]));
  }, []);

  async function addMember(e) {
    e.preventDefault();
    if (!uid.trim() || busy) return;
    setBusy(true);
    try {
      // The user must already exist in Firebase Authentication (README steps).
      await setDoc(
        doc(db, 'admins', uid.trim()),
        {
          role,
          email: email.trim(),
          name: name.trim(),
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );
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
    try {
      await setDoc(doc(db, 'admins', member.uid), { role: newRole }, { merge: true });
      await refresh();
      show('Role updated.', 'success');
    } catch {
      show('Could not update the role.', 'error');
    }
  }

  if (members === undefined) return <Spinner label="Loading team…" />;

  return (
    <div className="max-w-3xl">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Team</h1>
      <p className="text-muted text-sm mt-1">
        Staff accounts are created in <strong>Firebase Console → Authentication → Users → Add user</strong>. Copy the
        UID, paste it below and pick a role.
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
        <button
          type="submit"
          disabled={busy || !uid.trim()}
          className="rounded-full bg-primary text-white font-extrabold text-sm px-6 min-h-[46px] hover:bg-deep disabled:opacity-50"
        >
          {busy ? 'Adding…' : 'Add member'}
        </button>
      </form>

      <ul className="mt-5 space-y-3">
        {members.map((m) => (
          <li key={m.uid} className="bg-white rounded-2xl shadow-card border border-hairline/60 p-4 flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-ink">{m.name || m.email || 'Unnamed'}</p>
              <p className="text-muted text-xs font-mono truncate">{m.uid}</p>
            </div>
            <select
              value={m.role || 'staff'}
              onChange={(e) => changeRole(m, e.target.value)}
              disabled={m.uid === admin.uid}
              aria-label={`Role for ${m.name || m.uid}`}
              className="min-h-[40px] rounded-xl border border-hairline bg-cream px-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
            >
              <option value="owner">Owner</option>
              <option value="staff">Staff</option>
              <option value="removed">Removed</option>
            </select>
            {m.uid === admin.uid && <span className="text-primary text-[11px] font-extrabold">You</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
