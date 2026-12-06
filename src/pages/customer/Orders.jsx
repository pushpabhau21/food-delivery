// Orders (`/orders`) — "YOUR HISTORY" list with VIEW ORDER + REORDER (4.7).

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useMenu } from '../../context/MenuContext.jsx';
import FoodImage from '../../components/FoodImage.jsx';
import { resolveItemImage } from '../../services/imageService.js';
import { useToast } from '../../components/Toast.jsx';
import StatusChip from '../../components/StatusChip.jsx';
import { EmptyState, Spinner } from '../../components/Loading.jsx';
import { IconBox } from '../../components/icons.jsx';
import { rupees, dateTime, itemsLabel } from '../../lib/format.js';
import { subscribeMyOrders, cancelMyUnpaidOrder } from '../../services/orderService.js';import { STATUS_CHIPS } from '../../config/constants.js';

export default function Orders() {
  const { user } = useAuth();
  const { itemById, categoryById } = useMenu();
  const { add, clear } = useCart();
  const { show } = useToast();
  const navigate = useNavigate();

  const [orders, setOrders] = useState(undefined); // undefined = loading
  const [reorderBusy, setReorderBusy] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null); // unpaid order to cancel
  const [cancelBusy, setCancelBusy] = useState(false);

  // Live subscription: the customer's latest 50 orders, newest first.
  useEffect(() => {
    if (!user) return undefined;
    return subscribeMyOrders(
      user.uid,
      (list) => setOrders(list),
      () => setOrders([])
    );
  }, [user]);

  if (orders === undefined) return <Spinner label="Loading your orders…" />;

  // REORDER: add this order's items at CURRENT prices, skipping unavailable
  // ones and telling the customer what was skipped (section 4.7).
  async function reorder(order) {
    if (reorderBusy) return;
    setReorderBusy(true);
    const skipped = [];
    clear();
    for (const line of order.items || []) {
      const current = itemById.get(line.itemId);
      if (!current || current.available === false) {
        skipped.push(line.name);
        continue;
      }
      add(current.id, line.qty);
    }
    setReorderBusy(false);
    if (skipped.length > 0) show(`Skipped unavailable: ${skipped.join(', ')}`, 'error');
    else show('Added to cart at current prices.', 'success');
    navigate('/cart');
  }

  // Cancel an unpaid (awaiting_payment) order. The list updates live.
  async function cancelUnpaid() {
    if (!cancelTarget || cancelBusy) return;
    setCancelBusy(true);
    try {
      await cancelMyUnpaidOrder({ orderId: cancelTarget.orderId });
      show('Order cancelled.', 'success');
      setCancelTarget(null);
    } catch (err) {
      show(err?.message || 'Could not cancel the order.', 'error');
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <div className={`mx-auto px-4 pt-6 pb-32 ${orders.length === 0 ? 'max-w-wide' : 'max-w-narrow'}`}>
      <p className="text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase">Your history</p>
      <h1 className="font-display font-extrabold text-[38px] leading-tight text-ink mt-1">My orders</h1>

      {orders.length === 0 ? (
        <EmptyState
          icon={<IconBox className="w-9 h-9" />}
          title="No orders yet."
          subtitle="Your delicious journey starts here."
          action={
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-[20px] bg-primary text-white font-extrabold text-sm uppercase tracking-wide px-8 h-[69px] w-full sm:w-[226px] hover:bg-deep transition-colors"
            >
              Browse Menu
            </button>
          }
        />
      ) : (
        <ul className="mt-5 space-y-4">
          {orders.map((order) => {
            const qty = (order.items || []).reduce((n, i) => n + i.qty, 0);
            const first = order.items?.[0];
            const firstItem = first ? itemById.get(first.itemId) : null;
            const thumb = firstItem
              ? resolveItemImage(firstItem, categoryById.get(firstItem.categoryId))
              : '/images/placeholder.jpg';
            return (
              <li key={order.orderId} className="bg-white rounded-[28px] shadow-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display font-extrabold text-[22px] text-ink">{order.orderId}</p>
                    <p className="text-muted text-[17px] mt-0.5">{dateTime(order.createdAt)}</p>
                  </div>
                  <StatusChip status={order.status} />
                </div>

                <div className="flex items-center gap-3 mt-4">
                  <FoodImage
                    src={thumb}
                    alt={firstItem?.name || 'Order items'}
                    width={44}
                    height={44}
                    className="w-[44px] h-[44px] rounded-full object-cover bg-mint shrink-0"
                  />
                  <p className="text-[19px] text-muted">
                    {itemsLabel(qty)} · {rupees(order.pricing.total)} · {STATUS_CHIPS[order.status]}
                  </p>
                </div>

                <div className="flex gap-3 mt-4">
                  <button
                    type="button"
                    onClick={() => navigate(`/orders/${order.orderId}`)}
                    className="flex-1 rounded-[18px] bg-primary text-white font-extrabold text-sm uppercase tracking-wide h-[52px] hover:bg-deep transition-colors"
                  >
                    View Order
                  </button>
                  <button
                    type="button"
                    onClick={() => reorder(order)}
                    disabled={reorderBusy}
                    className="w-[124px] rounded-[18px] bg-white border border-hairline text-ink font-extrabold text-sm uppercase tracking-wide h-[52px] hover:bg-mint transition-colors disabled:opacity-60"
                  >
                    {reorderBusy ? 'Adding…' : 'Reorder'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Cancel-unpaid confirmation */}
      <Modal open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} title="Cancel this order?">
        <p className="text-sm text-muted">
          Order <strong className="text-ink">{cancelTarget?.orderId}</strong> has not been paid yet.
          Cancelling removes it — it will never reach the kitchen.
        </p>
        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={() => setCancelTarget(null)}
            className="flex-1 min-h-[48px] rounded-full border-2 border-hairline font-extrabold text-sm text-muted"
          >
            Keep order
          </button>
          <button
            type="button"
            onClick={cancelUnpaid}
            disabled={cancelBusy}
            className="flex-1 min-h-[48px] rounded-full bg-red-600 text-white font-extrabold text-sm disabled:opacity-50"
          >
            {cancelBusy ? 'Cancelling…' : 'Yes, cancel'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
