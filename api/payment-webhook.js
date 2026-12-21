import crypto from 'node:crypto';
import {
  getFirestoreDocAdmin,
  hasServiceAccount,
  patchFirestoreFieldsAdmin,
} from './_lib/firebaseAdminRest.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function safeCompareHex(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (!webhookSecret) {
    return res.status(503).json({ error: 'Webhook secret not configured.' });
  }

  const signature = String(req.headers['x-razorpay-signature'] || '').trim();
  const rawBody = await readRawBody(req);

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  if (!safeCompareHex(expectedSignature, signature)) {
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }

  let eventPayload;
  try {
    eventPayload = JSON.parse(rawBody);
  } catch {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }

  const eventType = String(eventPayload?.event || '');
  const paymentEntity = eventPayload?.payload?.payment?.entity || null;
  const orderEntity = eventPayload?.payload?.order?.entity || null;
  const notes = paymentEntity?.notes || orderEntity?.notes || {};

  const eventId = String(notes.eventId || '').trim();
  const applicationId = String(notes.applicationId || '').trim();

  if (!eventId || !applicationId) {
    return res.status(200).json({ ok: true, ignored: 'Missing eventId/applicationId notes' });
  }

  if (!hasServiceAccount()) {
    return res.status(503).json({ error: 'Firebase service account not configured.' });
  }

  const docPath = `events/${encodeURIComponent(eventId)}/applications/${encodeURIComponent(
    applicationId
  )}`;
  const now = new Date();

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const amountPaise = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
      await patchFirestoreFieldsAdmin(docPath, {
        paymentRequired: true,
        paymentStatus: 'Paid',
        paymentVerified: true,
        paymentSource: 'Razorpay',
        ...(paymentEntity?.order_id || orderEntity?.id
          ? { razorpayOrderId: String(paymentEntity?.order_id || orderEntity?.id) }
          : {}),
        ...(paymentEntity?.id ? { razorpayPaymentId: String(paymentEntity.id) } : {}),
        ...(paymentEntity?.method
          ? { paymentMethod: String(paymentEntity.method).toUpperCase() }
          : {}),
        ...(amountPaise > 0 ? { paymentAmount: amountPaise / 100 } : {}),
        paymentCurrency: 'INR',
        paymentFailureReason: '',
        paidAt: now,
        paymentUpdatedAt: now,
      });
    } else if (eventType === 'payment.failed') {
      // Never downgrade an already Paid application
      const existing = await getFirestoreDocAdmin(docPath);
      if (existing?.paymentStatus === 'Paid' && existing?.paymentVerified) {
        return res.status(200).json({ ok: true, ignored: 'Already paid' });
      }
      await patchFirestoreFieldsAdmin(docPath, {
        paymentStatus: 'Failed',
        ...(paymentEntity?.order_id
          ? { razorpayOrderId: String(paymentEntity.order_id) }
          : {}),
        ...(paymentEntity?.id ? { razorpayPaymentId: String(paymentEntity.id) } : {}),
        paymentFailureReason: String(
          paymentEntity?.error_description || paymentEntity?.error_reason || 'Payment failed'
        ).slice(0, 240),
        paymentUpdatedAt: now,
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('payment-webhook error:', err);
    return res.status(500).json({ error: err?.message || 'Webhook processing error' });
  }
}
