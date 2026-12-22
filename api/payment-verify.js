import crypto from 'node:crypto';
import { hasServiceAccount, patchFirestoreFieldsAdmin } from './_lib/firebaseAdminRest.js';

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

  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    return res.status(503).json({
      verified: false,
      error: 'Razorpay is not configured on the server.',
    });
  }

  const {
    eventId,
    applicationId,
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = parseBody(req);

  const cleanEventId = String(eventId || '').trim();
  const cleanAppId = String(applicationId || '').trim();
  const cleanOrderId = String(orderId || '').trim();
  const cleanPaymentId = String(paymentId || '').trim();
  const cleanSignature = String(signature || '').trim();

  if (!cleanEventId || !cleanAppId || !cleanOrderId || !cleanPaymentId || !cleanSignature) {
    return res.status(400).json({
      verified: false,
      error: 'Missing required payment verification fields.',
    });
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${cleanOrderId}|${cleanPaymentId}`)
    .digest('hex');

  if (!safeCompareHex(expectedSignature, cleanSignature)) {
    return res.status(400).json({
      verified: false,
      error: 'Invalid payment signature. Verification failed.',
    });
  }

  let paymentMethod = '';
  let amountInr;
  let paymentEmail = '';
  let paymentContact = '';

  try {
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
    const pRes = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(cleanPaymentId)}`,
      { headers: { Authorization: authHeader } }
    );
    if (pRes.ok) {
      const pData = await pRes.json();
      paymentMethod = String(pData.method || '').toUpperCase();
      if (Number.isFinite(Number(pData.amount))) {
        amountInr = Number(pData.amount) / 100;
      }
      paymentEmail = String(pData.email || '');
      paymentContact = String(pData.contact || '');
    }
  } catch {
    // Non-fatal: signature already proved authenticity
  }

  const now = new Date();
  let savedToFirestore = false;
  let saveError = '';

  if (hasServiceAccount()) {
    try {
      await patchFirestoreFieldsAdmin(
        `events/${encodeURIComponent(cleanEventId)}/applications/${encodeURIComponent(
          cleanAppId
        )}`,
        {
          paymentRequired: true,
          paymentStatus: 'Paid',
          paymentVerified: true,
          paymentSource: 'Razorpay',
          razorpayOrderId: cleanOrderId,
          razorpayPaymentId: cleanPaymentId,
          paymentMethod,
          ...(amountInr !== undefined ? { paymentAmount: amountInr } : {}),
          paymentCurrency: 'INR',
          paymentEmail,
          paymentContact,
          paymentFailureReason: '',
          paidAt: now,
          paymentUpdatedAt: now,
        }
      );
      savedToFirestore = true;
    } catch (err) {
      saveError = err?.message || 'Unknown Firestore update error';
      console.error('payment-verify Firestore update failed:', saveError);
    }
  } else {
    console.warn(
      'Payment verified, but Firebase service account env vars are missing so Firestore was not updated.'
    );
  }

  return res.status(saveError ? 500 : 200).json({
    verified: true,
    savedToFirestore,
    paymentStatus: 'Paid',
    paymentId: cleanPaymentId,
    orderId: cleanOrderId,
    paymentMethod,
    amountInr,
    paidAt: now.toISOString(),
    error: saveError ? `Payment verified, but Firestore update failed: ${saveError}` : undefined,
    warning:
      !savedToFirestore && !saveError
        ? 'Payment verified, but Firebase service account env vars are not set in Vercel to auto-update Admin Panel.'
        : undefined,
  });
}
