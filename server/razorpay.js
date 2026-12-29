import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Razorpay from 'razorpay';
import { readDotEnv } from './emailDispatcher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');

/**
 * Resolve Razorpay credentials from .env and process.env.
 * Never falls back to hardcoded keys or exposes RAZORPAY_KEY_SECRET.
 */
export function getRazorpayConfig(rootDir = DEFAULT_ROOT_DIR) {
  const fileEnv = readDotEnv(rootDir);
  const pick = (...keys) => {
    for (const key of keys) {
      const fromFile = fileEnv[key]?.trim();
      if (fromFile) return fromFile;
      const fromProc = process.env[key]?.trim();
      if (fromProc) return fromProc;
    }
    return '';
  };

  return {
    keyId: pick('RAZORPAY_KEY_ID'),
    keySecret: pick('RAZORPAY_KEY_SECRET'),
  };
}

/**
 * Create a Razorpay order via the official Razorpay Node.js SDK.
 * Expects { amount (integer paise >= 100), currency = 'INR', receipt }.
 * Returns { statusCode, body: { order_id, amount, currency } }.
 */
export async function createRazorpayOrder(payload, rootDir = DEFAULT_ROOT_DIR) {
  const { keyId, keySecret } = getRazorpayConfig(rootDir);

  if (!keyId || !keySecret) {
    return {
      statusCode: 500,
      body: {
        error: 'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on the server.',
      },
    };
  }

  const rawAmount = payload?.amount;
  const amount = Number(rawAmount);

  if (
    rawAmount === undefined ||
    rawAmount === null ||
    rawAmount === '' ||
    !Number.isFinite(amount) ||
    !Number.isInteger(amount) ||
    amount < 100
  ) {
    return {
      statusCode: 400,
      body: {
        error: 'Invalid amount. Amount must be an integer of at least 100 paise (INR 1.00).',
      },
    };
  }

  const currency = String(payload?.currency || 'INR').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    return {
      statusCode: 400,
      body: {
        error: 'Invalid currency code. Expected a 3-letter ISO currency code (e.g. INR).',
      },
    };
  }

  const receipt = String(payload?.receipt || `rcpt_${Date.now()}`).trim().slice(0, 40);

  try {
    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const order = await razorpay.orders.create({
      amount,
      currency,
      receipt,
    });

    return {
      statusCode: 200,
      body: {
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
    };
  } catch (err) {
    const rawStatus = Number(err?.statusCode || err?.status || 0);
    const rawDescription =
      err?.error?.description ||
      err?.description ||
      err?.message ||
      'Failed to create Razorpay order';
    const description =
      err instanceof TypeError && /reading 'status'/.test(rawDescription)
        ? 'Unable to reach Razorpay API. Please check network connectivity.'
        : rawDescription;

    const isAuthError =
      rawStatus === 401 ||
      /authentication failed|unauthorized|invalid.*api.*key/i.test(description);

    return {
      statusCode: isAuthError ? 401 : 500,
      body: {
        error: description,
      },
    };
  }
}

/**
 * Verify a Razorpay Checkout payment signature using HMAC-SHA256.
 * Algorithm: HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export function verifyRazorpayPayment(payload, rootDir = DEFAULT_ROOT_DIR) {
  const { keySecret } = getRazorpayConfig(rootDir);

  if (!keySecret) {
    return {
      statusCode: 500,
      body: {
        success: false,
        verified: false,
        error: 'RAZORPAY_KEY_SECRET is not configured on the server.',
      },
    };
  }

  const orderId = typeof payload?.razorpay_order_id === 'string' ? payload.razorpay_order_id : '';
  const paymentId = typeof payload?.razorpay_payment_id === 'string' ? payload.razorpay_payment_id : '';
  const signature = typeof payload?.razorpay_signature === 'string' ? payload.razorpay_signature : '';

  const missing = [];
  if (!orderId) missing.push('razorpay_order_id');
  if (!paymentId) missing.push('razorpay_payment_id');
  if (!signature) missing.push('razorpay_signature');

  if (missing.length > 0) {
    return {
      statusCode: 400,
      body: {
        success: false,
        verified: false,
        error: `Missing required fields: ${missing.join(', ')}`,
      },
    };
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const receivedBuf = Buffer.from(signature, 'utf8');
  const isValid =
    expectedBuf.length === receivedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, receivedBuf);

  if (!isValid) {
    return {
      statusCode: 400,
      body: {
        success: false,
        verified: false,
        error: 'Invalid payment signature. Payment could not be verified.',
      },
    };
  }

  return {
    statusCode: 200,
    body: {
      success: true,
      verified: true,
      order_id: orderId,
      payment_id: paymentId,
    },
  };
}
