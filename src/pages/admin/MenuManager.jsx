// Menu manager (owner only, section 7.6) — categories + items with
// optimistic-concurrency saves (version check), inline price editing,
// search, move up/down, and the one-time "Load default menu" seeder.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '../../components/Toast.jsx';
import Modal from '../../components/Modal.jsx';
import { Spinner } from '../../components/Loading.jsx';
import { subscribeMenu, saveMenu, loadDefaultMenu, MenuConflictError } from '../../services/menuService.js';
import { validateImageSource, validateIntRange } from '../../lib/validators.js';
import { logAdminAction } from '../../services/adminService.js';
import { useAdmin } from '../../admin/AdminGuard.jsx';
import { applyDefaultImages } from '../../data/defaultImages.js';

// ~800 KB Firestore doc soft limit (section 7.6).
const SIZE_WARN = 800 * 1024;

export default function MenuManager() {
  const { show } = useToast();
  const { admin } = useAdmin();
  const [remote, setRemote] = useState(undefined); // undefined = loading
  const [draft, setDraft] = useState(null); // local edits
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [search, setSearch] = useState('');
  const [itemModal, setItemModal] = useState(null); // {…newItem} or editing
  const [catModal, setCatModal] = useState(null);
  const [sizeWarn, setSizeWarn] = useState(false);
  const [applyPlan, setApplyPlan] = useState(null); // pending "Apply default images"
  const [applying, setApplying] = useState(false);
  const expectedVersion = useRef(null);

  useEffect(() => {
    return subscribeMenu(
      (data) => {
        setRemote(data);
        if (!dirty) {
          setDraft(data ? JSON.parse(JSON.stringify(data)) : null);
          expectedVersion.current = data?.version ?? null;
        }
      },
      () => setRemote(null)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty]);

  // Warn when the document approaches the 800 KB limit.
  useEffect(() => {
    if (!draft) return;
    const size = JSON.stringify(draft).length;
    setSizeWarn(size > SIZE_WARN * 0.8);
  }, [draft]);

  const loading = remote === undefined;

  function mutate(fn) {
    setDraft((d) => {
      const next = JSON.parse(JSON.stringify(d));
      fn(next);
      return next;
    });
    setDirty(true);
    setConflict(false);
  }

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    try {
      await saveMenu(draft, expectedVersion.current);
      expectedVersion.current = (expectedVersion.current || 0) + 1;
      setDirty(false);
      await logAdminAction({ adminUid: admin.uid, action: 'menu:save', detail: `${draft.items.length} items` });
      show('Menu saved.', 'success');
    } catch (err) {
      if (err instanceof MenuConflictError || err?.name === 'MenuConflictError') {
        setConflict(true);
        show('Menu was changed elsewhere. Reload.', 'error');
      } else {
        show(err?.message || 'Could not save the menu.', 'error');
      }
    } finally {
      setSaving(false);
    }
  }

  async function seedDefaults() {
    try {
      await loadDefaultMenu();
      await logAdminAction({ adminUid: admin.uid, action: 'menu:seed' });
      show('Default menu, settings and coupons loaded.', 'success');
    } catch (err) {
      show(err?.message || 'Could not load the default menu.', 'error');
    }
  }

  /**
   * “Apply default images” — fills bundled photos into items/categories that
   * have none (or only the neutral placeholder). Anything the owner set
   * (https URL or another /images/… path) is never touched. The change is
   * saved with the normal saveMenu() transaction, so versioning and the
   * Firestore rules stay exactly as they are.
   */
  function planApplyDefaultImages() {
    if (!draft || applying) return;
    const plan = applyDefaultImages(draft);
    if (plan.itemCount === 0 && plan.categoryCount === 0) {
      show('Every item already has a photo — nothing to fill in.', 'info');
      return;
    }
    setApplyPlan(plan);
  }

  async function confirmApplyDefaultImages() {
    if (!applyPlan || applying) return;
    setApplying(true);
    try {
      const next = applyPlan.menu;
      await saveMenu(next, expectedVersion.current);
      expectedVersion.current = (expectedVersion.current || 0) + 1;
      setDraft(next);
      setDirty(false);
      await logAdminAction({
        adminUid: admin.uid,
        action: 'menu:applyDefaultImages',
        detail: `${applyPlan.itemCount} items, ${applyPlan.categoryCount} categories`,
      });
      show(
        `Added ${applyPlan.itemCount} item photos and ${applyPlan.categoryCount} category photos.`,
        'success'
      );
      setApplyPlan(null);
    } catch (err) {
      if (err instanceof MenuConflictError || err?.name === 'MenuConflictError') {
        setConflict(true);
        show('Menu was changed elsewhere. Reload.', 'error');
      } else {
        show(err?.message || 'Could not apply the default images.', 'error');
      }
    } finally {
      setApplying(false);
    }
  }

  function reload() {
    setDirty(false);
    setConflict(false);
    // The live subscription will refresh `remote`; force a fresh copy.
    setDraft(remote ? JSON.parse(JSON.stringify(remote)) : null);
    expectedVersion.current = remote?.version ?? null;
  }

  if (loading) return <Spinner label="Loading menu…" />;

  // One-time seeder (only while menu/current does not exist).
  if (draft === null) {
    return (
      <div className="max-w-3xl">
        <h1 className="font-display font-extrabold text-2xl text-ink">Menu</h1>
        <div className="bg-white rounded-3xl shadow-card p-8 mt-5 border border-hairline/60 text-center">
          <p className="font-bold text-ink">No menu has been loaded yet.</p>
          <p className="text-muted text-sm mt-2">
            Press the button below to load the default 21 categories / 109 items, default settings and the three
            starter coupons. You can edit everything afterwards.
          </p>
          <button
            type="button"
            onClick={seedDefaults}
            className="mt-6 rounded-full bg-primary text-white font-extrabold text-sm px-8 min-h-[48px] hover:bg-deep"
          >
            Load default menu
          </button>
        </div>
      </div>
    );
  }

  // ---- Derived lists ------------------------------------------------------
  const q = search.trim().toLowerCase();
  const categories = [...draft.categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const visibleCategories = q
    ? categories.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          draft.items.some((i) => i.categoryId === c.id && i.name.toLowerCase().includes(q))
      )
    : categories;

  function itemsOf(catId) {
    const list = draft.items.filter((i) => i.categoryId === catId);
    return q ? list.filter((i) => i.name.toLowerCase().includes(q)) : list;
  }

  function moveCategory(idx, dir) {
    mutate((m) => {
      const sorted = [...m.categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      const j = idx + dir;
      if (j < 0 || j >= sorted.length) return;
      const tmp = sorted[idx];
      sorted[idx] = sorted[j];
      sorted[j] = tmp;
      sorted.forEach((c, i) => {
        c.order = i;
      });
      m.categories = sorted;
    });
  }

  function moveItem(catId, itemId, dir) {
    mutate((m) => {
      const list = m.items.filter((i) => i.categoryId === catId);
      const idx = list.findIndex((i) => i.id === itemId);
      const j = idx + dir;
      if (idx < 0 || j < 0 || j >= list.length) return;
      const tmp = list[idx];
      list[idx] = list[j];
      list[j] = tmp;
      // Persist order by rebuilding the category's slice of m.items.
      const others = m.items.filter((i) => i.categoryId !== catId);
      m.items = [...others, ...list];
    });
  }

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Menu</h1>
          <p className="text-muted text-sm mt-0.5">
            {draft.categories.length} categories · {draft.items.length} items · v{draft.version}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={planApplyDefaultImages}
            disabled={applying}
            className="rounded-full border-2 border-primary bg-white text-primary font-extrabold text-xs px-5 min-h-[44px] hover:bg-mint disabled:opacity-60"
            title="Fill food photos into items that have no image yet"
          >
            Apply default images
          </button>
          {dirty && (
            <>
              <button
                type="button"
                onClick={reload}
                className="rounded-full border-2 border-hairline bg-white text-muted font-extrabold text-xs px-5 min-h-[44px]"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="rounded-full bg-primary text-white font-extrabold text-xs px-6 min-h-[44px] hover:bg-deep disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save menu'}
              </button>
            </>
          )}
        </div>
      </div>

      {conflict && (
        <div className="mt-4 rounded-2xl bg-red-50 border border-red-300 p-4 text-red-700 text-sm font-bold" role="alert">
          Menu was changed elsewhere.{' '}
          <button type="button" className="underline" onClick={reload}>
            Reload
          </button>
        </div>
      )}

      {sizeWarn && (
        <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-300 p-4 text-amber-900 text-sm font-bold" role="alert">
          The menu document is getting large. Consider removing unused images (Firestore limit is 1 MB per document).
        </div>
      )}

      {/* Search + add */}
      <div className="flex flex-wrap gap-3 mt-5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search categories and items"
          aria-label="Search menu"
          className="flex-1 min-w-[220px] min-h-[44px] rounded-2xl border border-hairline bg-white px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="button"
          onClick={() => setCatModal({ name: '', emoji: '🍽️', image: '', active: true })}
          className="rounded-full bg-deep text-white font-extrabold text-xs px-5 min-h-[44px] hover:bg-primary"
        >
          + Add category
        </button>
      </div>

      {/* Categories */}
      <div className="space-y-5 mt-5">
        {visibleCategories.map((cat, idx) => (
          <section key={cat.id} className="bg-white rounded-3xl shadow-card border border-hairline/60 overflow-hidden">
            <header className="flex flex-wrap items-center gap-3 px-4 py-3 bg-mint/60 border-b border-hairline">
              <span className="text-2xl" aria-hidden="true">
                {cat.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-ink uppercase tracking-wide truncate">{cat.name}</p>
                <p className="text-muted text-xs">
                  {itemsOf(cat.id).length} items {cat.active === false ? '· HIDDEN' : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <IconBtn label="Move up" onClick={() => moveCategory(idx, -1)}>
                  ↑
                </IconBtn>
                <IconBtn label="Move down" onClick={() => moveCategory(idx, 1)}>
                  ↓
                </IconBtn>
                <IconBtn
                  label="Edit category"
                  onClick={() =>
                    setCatModal({
                      id: cat.id,
                      name: cat.name,
                      emoji: cat.emoji || '',
                      image: cat.image || '',
                      active: cat.active !== false,
                    })
                  }
                >
                  ✎
                </IconBtn>
              </div>
            </header>

            <ul className="divide-y divide-hairline">
              {itemsOf(cat.id).map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm uppercase tracking-wide text-ink truncate">{item.name}</p>
                    <div className="flex flex-wrap gap-2 mt-1 text-[10px] font-bold">
                      {item.bestSeller && <span className="text-gold">★ BESTSELLER</span>}
                      {item.jain && <span className="text-primary">JAIN</span>}
                      {item.available === false && <span className="text-red-600">UNAVAILABLE</span>}
                    </div>
                  </div>

                  {/* Quick inline price edit */}
                  <label className="flex items-center gap-1.5 text-xs font-bold text-muted">
                    ₹
                    <input
                      type="number"
                      min={1}
                      value={item.price}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutate((m) => {
                          const it = m.items.find((x) => x.id === item.id);
                          if (it) it.price = v === '' ? '' : Number(v);
                        });
                      }}
                      onBlur={(e) => {
                        const err = validateIntRange(e.target.value, 1, 100000, 'Price');
                        if (err) {
                          show(err, 'error');
                          mutate((m) => {
                            const it = m.items.find((x) => x.id === item.id);
                            if (it) it.price = 1;
                          });
                        }
                      }}
                      className="w-20 min-h-[40px] rounded-xl border border-hairline bg-cream px-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary"
                      aria-label={`Price of ${item.name}`}
                    />
                  </label>

                  <Toggle
                    on={item.available !== false}
                    label="Available"
                    onChange={(v) =>
                      mutate((m) => {
                        const it = m.items.find((x) => x.id === item.id);
                        if (it) it.available = v;
                      })
                    }
                  />
                  <Toggle
                    on={Boolean(item.bestSeller)}
                    label="Best seller"
                    onChange={(v) =>
                      mutate((m) => {
                        const it = m.items.find((x) => x.id === item.id);
                        if (it) it.bestSeller = v;
                      })
                    }
                  />

                  <div className="flex items-center gap-1.5">
                    <IconBtn label="Move item up" onClick={() => moveItem(cat.id, item.id, -1)}>
                      ↑
                    </IconBtn>
                    <IconBtn label="Move item down" onClick={() => moveItem(cat.id, item.id, 1)}>
                      ↓
                    </IconBtn>
                    <IconBtn label="Edit item" onClick={() => setItemModal({ ...item })}>
                      ✎
                    </IconBtn>
                  </div>
                </li>
              ))}
              {itemsOf(cat.id).length === 0 && (
                <li className="px-4 py-3 text-muted text-sm">No items{q ? ' match your search' : ' yet'}.</li>
              )}
            </ul>

            <div className="px-4 py-3 border-t border-hairline">
              <button
                type="button"
                onClick={() =>
                  setItemModal({
                    id: '',
                    categoryId: cat.id,
                    name: '',
                    price: 100,
                    available: true,
                    bestSeller: false,
                    jain: cat.id === 'jain-special',
                    image: '',
                  })
                }
                className="text-primary font-extrabold text-xs min-h-[40px] hover:underline"
              >
                + Add item to {cat.name}
              </button>
            </div>
          </section>
        ))}
      </div>

      {/* Category modal */}
      <Modal
        open={Boolean(catModal)}
        onClose={() => setCatModal(null)}
        title={catModal?.id ? 'Edit category' : 'Add category'}
      >
        {catModal && (
          <div className="space-y-4">
            <Field label="Name" value={catModal.name} onChange={(v) => setCatModal({ ...catModal, name: v })} />
            <Field label="Emoji" value={catModal.emoji} onChange={(v) => setCatModal({ ...catModal, emoji: v })} />
            <Field
              label="Image URL (https:// link or /images/… path)"
              value={catModal.image}
              onChange={(v) => setCatModal({ ...catModal, image: v })}
              error={catModal.image ? validateImageSource(catModal.image) : null}
            />
            <ImagePreview value={catModal.image} alt={`${catModal.name || 'Category'} preview`} />
            <label className="flex items-center gap-2 text-sm font-bold text-ink">
              <input
                type="checkbox"
                checked={catModal.active !== false}
                onChange={(e) => setCatModal({ ...catModal, active: e.target.checked })}
                className="w-5 h-5 accent-primary"
              />
              Visible on the storefront
            </label>
            <button
              type="button"
              onClick={() => {
                if (!catModal.name.trim()) return;
                mutate((m) => {
                  if (catModal.id) {
                    const c = m.categories.find((x) => x.id === catModal.id);
                    if (c) Object.assign(c, catModal);
                  } else {
                    const slug = catModal.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                    m.categories.push({
                      id: slug,
                      slug,
                      name: catModal.name.trim(),
                      emoji: catModal.emoji,
                      image: catModal.image,
                      active: catModal.active !== false,
                      order: m.categories.length,
                    });
                  }
                });
                setCatModal(null);
              }}
              className="w-full rounded-full bg-primary text-white font-extrabold text-sm min-h-[48px] disabled:opacity-50"
              disabled={!catModal.name.trim()}
            >
              Save category
            </button>
            {catModal.id && (
              <DeleteCategoryButton
                itemCount={draft.items.filter((i) => i.categoryId === catModal.id).length}
                onDelete={() => {
                  mutate((m) => {
                    m.items = m.items.filter((i) => i.categoryId !== catModal.id);
                    m.categories = m.categories.filter((c) => c.id !== catModal.id);
                  });
                  setCatModal(null);
                }}
              />
            )}
          </div>
        )}
      </Modal>

      {/* Item modal */}
      <Modal open={Boolean(itemModal)} onClose={() => setItemModal(null)} title={itemModal?.id ? 'Edit item' : 'Add item'}>
        {itemModal && (
          <div className="space-y-4">
            <Field label="Name" value={itemModal.name} onChange={(v) => setItemModal({ ...itemModal, name: v })} />
            <Field
              label="Price (₹)"
              type="number"
              value={itemModal.price}
              onChange={(v) => setItemModal({ ...itemModal, price: v })}
              error={validateIntRange(String(itemModal.price), 1, 100000, 'Price')}
            />
            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">Category</label>
              <select
                value={itemModal.categoryId}
                onChange={(e) => setItemModal({ ...itemModal, categoryId: e.target.value })}
                className="w-full min-h-[48px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="Image URL (optional: https:// link or /images/… path)"
              value={itemModal.image || ''}
              onChange={(v) => setItemModal({ ...itemModal, image: v })}
              error={itemModal.image ? validateImageSource(itemModal.image) : null}
            />
            <ImagePreview value={itemModal.image} alt={`${itemModal.name || 'Item'} preview`} />
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm font-bold text-ink">
                <input
                  type="checkbox"
                  checked={itemModal.available !== false}
                  onChange={(e) => setItemModal({ ...itemModal, available: e.target.checked })}
                  className="w-5 h-5 accent-primary"
                />
                Available
              </label>
              <label className="flex items-center gap-2 text-sm font-bold text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(itemModal.bestSeller)}
                  onChange={(e) => setItemModal({ ...itemModal, bestSeller: e.target.checked })}
                  className="w-5 h-5 accent-primary"
                />
                Best seller
              </label>
              <label className="flex items-center gap-2 text-sm font-bold text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(itemModal.jain)}
                  onChange={(e) => setItemModal({ ...itemModal, jain: e.target.checked })}
                  className="w-5 h-5 accent-primary"
                />
                Jain
              </label>
            </div>
            <button
              type="button"
              disabled={!itemModal.name.trim() || validateIntRange(String(itemModal.price), 1, 100000, 'Price') !== null}
              onClick={() => {
                mutate((m) => {
                  const payload = {
                    ...itemModal,
                    id:
                      itemModal.id ||
                      `${itemModal.categoryId}--${itemModal.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
                    name: itemModal.name.trim(),
                    price: Number(itemModal.price),
                    image: (itemModal.image || '').trim(),
                  };
                  if (itemModal.id) {
                    const idx = m.items.findIndex((x) => x.id === itemModal.id);
                    if (idx >= 0) m.items[idx] = payload;
                    else m.items.push(payload);
                  } else {
                    // Avoid id collisions with an existing item.
                    let id = payload.id;
                    let n = 2;
                    while (m.items.some((x) => x.id === id)) id = `${payload.id}-${n++}`;
                    payload.id = id;
                    m.items.push(payload);
                  }
                });
                setItemModal(null);
              }}
              className="w-full rounded-full bg-primary text-white font-extrabold text-sm min-h-[48px] disabled:opacity-50"
            >
              Save item
            </button>
          </div>
        )}
      </Modal>

      {/* “Apply default images” confirmation */}
      <Modal open={Boolean(applyPlan)} onClose={() => (applying ? null : setApplyPlan(null))} title="Apply default images">
        {applyPlan && (
          <div className="space-y-4">
            <p className="text-sm text-ink">
              This will add the food photos that come with the app to{' '}
              <strong>{applyPlan.itemCount}</strong> {applyPlan.itemCount === 1 ? 'item' : 'items'} and{' '}
              <strong>{applyPlan.categoryCount}</strong> {applyPlan.categoryCount === 1 ? 'category' : 'categories'}.
            </p>
            <p className="text-sm text-muted">
              Only empty or placeholder images are replaced. Photos you set yourself (an https link or your own
              /images/… path) are never overwritten. The menu is saved immediately with the normal version check.
            </p>
            {(applyPlan.itemNames.length > 0 || applyPlan.categoryNames.length > 0) && (
              <div className="rounded-2xl bg-cream border border-hairline p-3 max-h-48 overflow-y-auto">
                <ul className="text-xs text-ink space-y-1">
                  {applyPlan.categoryNames.map((n) => (
                    <li key={`c-${n}`}>• {n} <span className="text-muted">(category photo)</span></li>
                  ))}
                  {applyPlan.itemNames.map((n) => (
                    <li key={`i-${n}`}>• {n}</li>
                  ))}
                </ul>
              </div>
            )}
            {dirty && (
              <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-300 rounded-2xl p-3">
                You have unsaved edits on this page — they will be saved too.
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setApplyPlan(null)}
                disabled={applying}
                className="flex-1 rounded-full border-2 border-hairline bg-white text-muted font-extrabold text-sm min-h-[48px] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmApplyDefaultImages}
                disabled={applying}
                className="flex-1 rounded-full bg-primary text-white font-extrabold text-sm min-h-[48px] hover:bg-deep disabled:opacity-60"
              >
                {applying ? 'Applying…' : `Apply to ${applyPlan.itemCount + applyPlan.categoryCount}`}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ---- small pieces ---- */

/** Live preview for an admin-entered image (https URL or /images/… path). */
function ImagePreview({ value, alt }) {
  const [failed, setFailed] = useState(false);
  const v = String(value || '').trim();

  useEffect(() => {
    setFailed(false);
  }, [v]);

  if (!v) return null;

  if (failed) {
    return (
      <p className="text-xs font-bold text-red-600">
        That image could not be loaded — check the URL or the /images/… path.
      </p>
    );
  }

  return (
    <img
      src={v}
      alt={alt}
      width={96}
      height={96}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="w-24 h-24 rounded-2xl object-cover border border-hairline bg-mint"
    />
  );
}

function IconBtn({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="w-9 h-9 rounded-lg bg-white border border-hairline text-ink font-bold hover:bg-mint"
    >
      {children}
    </button>
  );
}

function Toggle({ on, label, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${on ? 'bg-primary' : 'bg-hairline'}`}
      title={label}
    >
      <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

function Field({ label, value, onChange, error, type = 'text' }) {
  return (
    <div>
      <label className="block text-xs font-bold text-muted mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full min-h-[48px] rounded-2xl border bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary ${
          error ? 'border-red-400' : 'border-hairline'
        }`}
      />
      {error && <p className="text-red-600 text-xs font-bold mt-1">{error}</p>}
    </div>
  );
}

// Section 7.6: deleting a category with items requires moving or deleting
// its items first — so the button is blocked until it is empty.
function DeleteCategoryButton({ itemCount, onDelete }) {
  if (itemCount > 0) {
    return (
      <p className="text-red-600 text-xs font-bold text-center">
        This category still has {itemCount} item(s). Move or delete them first, then delete the category.
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onDelete('deleteItems')}
      className="w-full rounded-full border-2 border-red-300 text-red-600 font-extrabold text-sm min-h-[46px] hover:bg-red-50"
    >
      Delete category
    </button>
  );
}
