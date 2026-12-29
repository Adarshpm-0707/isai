import { supabase } from '../lib/supabaseClient.js';

const ADMIN_EMAIL_DEFAULT = 'isaitarangind@gmail.com';

export function getStoreContactEmail() {
  return String(
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMIN_EMAIL) || ADMIN_EMAIL_DEFAULT
  ).trim();
}

/**
 * Sends a contact inquiry to the store's own email (isaitarangind@gmail.com)
 * via /api/send-contact-email (Gmail/Custom SMTP or Resend on server/dev/Vercel),
 * falling back to the Supabase Edge Function send-contact-email on static hosts.
 */
export async function sendContactInquiry({ name, email, phone, subject, message }) {
  const payload = {
    name: String(name || '').trim(),
    email: String(email || '').trim(),
    phone: String(phone || '').trim(),
    subject: String(subject || '').trim() || 'General Enquiry',
    message: String(message || '').trim(),
  };

  if (!payload.name || !payload.email || !payload.message) {
    throw new Error('Please fill in your name, email address, and message.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    throw new Error('Please enter a valid email address.');
  }

  let shouldTryEdge = false;
  let lastError = null;

  try {
    const res = await fetch('/api/send-contact-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      shouldTryEdge = true;
    } else {
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        return data;
      }
      if (data?.simulated || res.status === 404 || res.status === 405) {
        shouldTryEdge = true;
        lastError = data?.warning || data?.error || null;
      } else {
        throw new Error(data?.error || 'Could not send your message. Please try again.');
      }
    }
  } catch (err) {
    if (err?.name === 'TypeError') {
      shouldTryEdge = true;
    } else if (!shouldTryEdge) {
      throw err;
    }
    lastError = err?.message || lastError;
  }

  if (shouldTryEdge) {
    const { data, error } = await supabase.functions.invoke('send-contact-email', {
      body: payload,
    });
    if (error) {
      throw new Error(lastError || error.message || 'Email delivery service is not configured yet.');
    }
    if (data?.success) {
      return data;
    }
    throw new Error(
      data?.error ||
        lastError ||
        'Email delivery credentials are not configured yet. Please add GMAIL_APP_PASSWORD in .env or use WhatsApp/Email below.'
    );
  }

  throw new Error(lastError || 'Could not send your message right now.');
}
