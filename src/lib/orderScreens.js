// Order-done screen copy, as a pure function so the wording is unit-tested.
//
// Rule for the whole app: a customer NEVER sees "confirmed / congratulations"
// before the restaurant has verified the money. Only `confirmed` and later
// statuses get the green tick; `payment_submitted` gets an amber clock.
//
// tone: 'green' | 'amber' | 'red'
// icon: 'check' | 'clock'

const CONFIRMED_STATUSES = ['confirmed', 'preparing', 'out_for_delivery', 'delivered'];

export function orderDoneScreen(status, { eta = '30–40 mins', rejectReason = '' } = {}) {
  if (status === 'payment_submitted') {
    return {
      tone: 'amber',
      icon: 'clock',
      overline: 'Almost there',
      heading: 'WAITING FOR PAYMENT VERIFICATION',
      text:
        'The restaurant is checking your payment. This usually takes a few minutes. ' +
        'This page updates automatically — you do not need to refresh.',
    };
  }

  if (CONFIRMED_STATUSES.includes(status)) {
    return {
      tone: 'green',
      icon: 'check',
      overline: 'All set',
      heading: 'ORDER CONFIRMED',
      text: `The restaurant has confirmed your order. Estimated time: ${eta}.`,
    };
  }

  if (status === 'rejected') {
    return {
      tone: 'red',
      icon: 'clock',
      overline: 'Action needed',
      heading: 'PAYMENT NOT RECEIVED',
      text: rejectReason
        ? `The restaurant could not match your payment: ${rejectReason}`
        : 'The restaurant could not match your payment to this order.',
    };
  }

  if (status === 'cancelled') {
    return {
      tone: 'red',
      icon: 'clock',
      overline: 'Order closed',
      heading: 'ORDER CANCELLED',
      text: 'This order was cancelled. Nothing will be delivered and no payment is expected.',
    };
  }

  if (status === 'placed') {
    return {
      tone: 'amber',
      icon: 'clock',
      overline: 'Order placed',
      heading: 'ORDER PLACED',
      text: 'Waiting for the restaurant to confirm your order. This page updates automatically.',
    };
  }

  // awaiting_payment (or an unknown status): the customer has not paid yet.
  return {
    tone: 'amber',
    icon: 'clock',
    overline: 'Not paid yet',
    heading: 'WAITING FOR YOUR PAYMENT',
    text:
      'Your order is saved but not paid yet. Pay now and the restaurant will start on it ' +
      'after checking the payment.',
  };
}

/** Why a status chip must not look like success while money is unverified. */
export function isUnverifiedStatus(status) {
  return status === 'awaiting_payment' || status === 'payment_submitted';
}
