import {
  hasServiceAccount,
  patchFirestoreFieldsAdmin,
  readPublicFirestoreDoc,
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

  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    return res.status(503).json({
      error:
        'Razorpay payment gateway is not configured yet. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel environment variables.',
    });
  }

  const { eventId, applicationId, applicationNo } = parseBody(req);
  const cleanEventId = String(eventId || '').trim();
  const cleanAppId = String(applicationId || '').trim();
  const cleanAppNo = String(applicationNo || cleanAppId).trim();

  if (!cleanEventId || !cleanAppId) {
    return res.status(400).json({ error: 'Missing eventId or applicationId.' });
  }

  try {
    // Always read the authoritative fee amount from Firestore (never trust client amount)
    const eventDoc = await readPublicFirestoreDoc(
      `events/${encodeURIComponent(cleanEventId)}`
    );
    if (!eventDoc) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const paymentEnabled = Boolean(eventDoc.paymentEnabled);
    const feeInr = Number(eventDoc.registrationFee || 0);

    if (!paymentEnabled || !Number.isFinite(feeInr) || feeInr <= 0) {
      return res.status(400).json({ error: 'Online payment is not enabled for this event.' });
    }

    const amountPaise = Math.round(feeInr * 100);
    if (!Number.isInteger(amountPaise) || amountPaise < 100) {
      return res.status(400).json({
        error: 'Registration fee must be at least ₹1 (100 paise) for Razorpay orders.',
      });
    }
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

    const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: cleanAppNo.slice(0, 40),
        notes: {
          eventId: cleanEventId,
          applicationId: cleanAppId,
          applicationNo: cleanAppNo,
          eventTitle: String(eventDoc.title || '').slice(0, 120),
        },
      }),
    });

    const rzpData = await rzpResponse.json().catch(() => ({}));
    if (rzpResponse.status === 401) {
      return res.status(401).json({
        error:
          rzpData?.error?.description ||
          'Razorpay authentication failed. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      });
    }
    if (!rzpResponse.ok || !rzpData?.id) {
      return res.status(500).json({
        error: rzpData?.error?.description || 'Could not create Razorpay order.',
      });
    }

    // Store the order ID on the application doc server-side when service account is configured
    if (hasServiceAccount()) {
      try {
        await patchFirestoreFieldsAdmin(
          `events/${encodeURIComponent(cleanEventId)}/applications/${encodeURIComponent(
            cleanAppId
          )}`,
          {
            paymentRequired: true,
            paymentStatus: 'Pending',
            paymentAmount: feeInr,
            paymentCurrency: 'INR',
            razorpayOrderId: rzpData.id,
            paymentUpdatedAt: new Date(),
          }
        );
      } catch (err) {
        console.warn('Could not persist razorpayOrderId to Firestore:', err?.message);
      }
    }

    return res.status(200).json({
      keyId,
      orderId: rzpData.id,
      amountPaise,
      amountInr: feeInr,
      currency: 'INR',
      eventTitle: String(eventDoc.title || 'Event Registration').trim(),
      paymentNote: String(eventDoc.paymentNote || '').trim(),
    });
  } catch (err) {
    console.error('payment-create-order error:', err);
    return res.status(500).json({ error: err?.message || 'Unable to initialize payment.' });
  }
}
