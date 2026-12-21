import {
  getFirestoreDocAdmin,
  hasServiceAccount,
  patchFirestoreFieldsAdmin,
} from './_lib/firebaseAdminRest.js';

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    eventId,
    applicationId,
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    reason,
  } = parseBody(req);

  const cleanEventId = String(eventId || '').trim();
  const cleanAppId = String(applicationId || '').trim();
  const cleanOrderId = String(orderId || '').trim();

  if (!cleanEventId || !cleanAppId || !cleanOrderId) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  if (!hasServiceAccount()) {
    return res.status(200).json({ updated: false });
  }

  const docPath = `events/${encodeURIComponent(cleanEventId)}/applications/${encodeURIComponent(
    cleanAppId
  )}`;

  try {
    const existing = await getFirestoreDocAdmin(docPath);
    if (!existing) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    // Only allow recording failure for the matching order, and never overwrite a Paid record
    if (existing.razorpayOrderId && existing.razorpayOrderId !== cleanOrderId) {
      return res.status(400).json({ error: 'Order ID mismatch.' });
    }
    if (existing.paymentStatus === 'Paid' && existing.paymentVerified) {
      return res.status(200).json({ updated: false, alreadyPaid: true });
    }

    await patchFirestoreFieldsAdmin(docPath, {
      paymentStatus: 'Failed',
      ...(paymentId ? { razorpayPaymentId: String(paymentId).trim() } : {}),
      paymentFailureReason: String(reason || 'Payment failed or cancelled').slice(0, 240),
      paymentUpdatedAt: new Date(),
    });

    return res.status(200).json({ updated: true, paymentStatus: 'Failed' });
  } catch (err) {
    console.error('payment-mark-failed error:', err);
    return res.status(500).json({ error: err?.message || 'Could not update failure status.' });
  }
}
