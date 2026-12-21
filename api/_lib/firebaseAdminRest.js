import crypto from 'node:crypto';

let cachedToken = null;
let cachedTokenExpiryMs = 0;

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function getServiceAccountConfig() {
  const rawJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.client_email && parsed.private_key) {
        return {
          projectId:
            parsed.project_id ||
            process.env.VITE_FIREBASE_PROJECT_ID ||
            'sri-ranganatha-gaudiya-math',
          clientEmail: parsed.client_email,
          privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
        };
      }
    } catch {
      return null;
    }
  }

  const clientEmail = String(process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || '')
    .trim()
    .replace(/\\n/g, '\n');

  if (clientEmail && privateKey) {
    return {
      projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'sri-ranganatha-gaudiya-math',
      clientEmail,
      privateKey,
    };
  }

  return null;
}

export function getFirebaseProjectId() {
  const cfg = getServiceAccountConfig();
  return cfg?.projectId || process.env.VITE_FIREBASE_PROJECT_ID || 'sri-ranganatha-gaudiya-math';
}

export function hasServiceAccount() {
  return Boolean(getServiceAccountConfig());
}

async function getAccessToken() {
  const nowMs = Date.now();
  if (cachedToken && cachedTokenExpiryMs - 60000 > nowMs) {
    return cachedToken;
  }

  const cfg = getServiceAccountConfig();
  if (!cfg) {
    throw new Error(
      'Missing Firebase service account credentials (set FIREBASE_SERVICE_ACCOUNT_JSON in Vercel).'
    );
  }

  const nowSec = Math.floor(nowMs / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(cfg.privateKey));

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${signingInput}.${signature}`,
    }).toString(),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to obtain Firebase access token (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  cachedToken = data.access_token;
  cachedTokenExpiryMs = nowMs + (Number(data.expires_in) || 3600) * 1000;
  return cachedToken;
}

function encodeFirestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    if (Number.isInteger(value)) return { integerValue: String(value) };
    return { doubleValue: value };
  }
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(encodeFirestoreValue) } };
  }
  if (typeof value === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) fields[k] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) return (val.arrayValue?.values || []).map(decodeFirestoreValue);
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export function decodeFirestoreDoc(doc) {
  const out = {};
  for (const [k, v] of Object.entries(doc?.fields || {})) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

export async function readPublicFirestoreDoc(docPath) {
  const projectId = getFirebaseProjectId();
  const cleanPath = String(docPath || '').replace(/^\/+/, '');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/${cleanPath}`;

  const res = await fetch(url);
  if (!res.ok) return null;
  const doc = await res.json();
  return decodeFirestoreDoc(doc);
}

export async function getFirestoreDocAdmin(docPath) {
  const projectId = getFirebaseProjectId();
  const token = await getAccessToken();
  const cleanPath = String(docPath || '').replace(/^\/+/, '');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/${cleanPath}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore read failed (${res.status}): ${errText.slice(0, 200)}`);
  }
  const doc = await res.json();
  return decodeFirestoreDoc(doc);
}

export async function patchFirestoreFieldsAdmin(docPath, fieldsObj) {
  const projectId = getFirebaseProjectId();
  const token = await getAccessToken();
  const cleanPath = String(docPath || '').replace(/^\/+/, '');

  const entries = Object.entries(fieldsObj).filter(([, v]) => v !== undefined);
  const query = new URLSearchParams();
  const fields = {};
  for (const [k, v] of entries) {
    query.append('updateMask.fieldPaths', k);
    fields[k] = encodeFirestoreValue(v);
  }

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/${cleanPath}?${query.toString()}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore update failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const updated = await res.json();
  return decodeFirestoreDoc(updated);
}
