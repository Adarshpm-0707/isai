/**
 * Email Notification Service for Isai Tarang Sarees
 * Automatically dispatches simultaneous order notifications to:
 * 1. Customer: "Order Placed Successfully!" + order details
 * 2. Admin: "New Order Placed" + order details + customer details
 */

import { supabase } from '../lib/supabaseClient.js';
import { adminLogService } from './adminLogService.js';
import {
  formatINR,
  generateCustomerEmailHtml,
  generateAdminEmailHtml,
} from '../utils/orderEmailTemplates.js';

export { generateCustomerEmailHtml, generateAdminEmailHtml };

const ADMIN_EMAIL_DEFAULT = 'isaitarangind@gmail.com';

async function sendViaResend(apiKey, { to, subject, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Isai Tarang Sarees <onboarding@resend.dev>',
      to: [to],
      subject,
      html,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || 'Resend API dispatch failed');
  }
  return data;
}

async function sendViaEmailJS(serviceId, templateId, publicKey, templateParams) {
  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: templateParams,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'EmailJS dispatch failed');
  }
  return { success: true };
}

async function sendViaWeb3Forms(accessKey, { to, subject, html, order }) {
  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      access_key: accessKey,
      subject,
      to_email: to,
      from_name: 'Isai Tarang Sarees',
      order_id: order.order_id || order.id,
      customer_name: order.customer_name || order.shipping_address?.name,
      total_amount: order.total || order.total_amount,
      message_html: html,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(data?.message || 'Web3Forms dispatch failed');
  }
  return data;
}

async function sendBatchViaBackendApi(payload) {
  const serialized = JSON.stringify(payload);
  const res = await fetch('/api/send-order-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: serialized,
    keepalive: serialized.length < 60000,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const err = new Error('Backend email API is unavailable on this host');
    err.unavailable = true;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Backend email returned status ${res.status}`);
    err.response = data;
    err.unavailable = res.status === 404 || res.status === 405;
    throw err;
  }
  return data;
}

async function sendBatchViaSupabaseEdge(payload) {
  const { data, error } = await supabase.functions.invoke('send-order-email', {
    body: payload,
  });
  if (error) {
    throw new Error(error.message || 'Supabase email edge function failed');
  }
  return data;
}

function applyBatchResponse(results, responseData) {
  if (!responseData) return;

  if (Array.isArray(responseData.results)) {
    const cust = responseData.results.find((r) => r.type === 'customer_order_placed');
    const adm = responseData.results.find((r) => r.type === 'admin_new_order_alert');
    if (cust) {
      results.customerSent = Boolean(cust.success);
      results.customerProvider = cust.provider || responseData.provider;
      if (cust.error) results.customerError = cust.error;
      if (cust.simulated) results.customerSimulated = true;
    }
    if (adm) {
      results.adminSent = Boolean(adm.success);
      results.adminProvider = adm.provider || responseData.provider;
      if (adm.error) results.adminError = adm.error;
      if (adm.simulated) results.adminSimulated = true;
    }
  } else if (responseData.success) {
    if (typeof responseData.customerSent === 'boolean') results.customerSent = responseData.customerSent;
    if (typeof responseData.adminSent === 'boolean') results.adminSent = responseData.adminSent;
    results.provider = responseData.provider;
  }

  if (responseData.simulated) {
    results.customerSimulated = Boolean(results.customerEmail);
    results.adminSimulated = Boolean(results.adminEmail);
    results.warning = responseData.warning;
  }
  if (responseData.provider) {
    results.provider = responseData.provider;
  }
}

/**
 * MAIN FUNCTION: Dispatches simultaneous emails to both Customer and Admin
 * 1. Customer Email: "Order Placed Successfully!" + order details
 * 2. Admin Email: "New Order Placed" + order details + customer details
 *
 * @param {Object} order - Full placed order object
 * @returns {Promise<Object>}
 */
export async function sendOrderConfirmationEmails(order) {
  if (!order) return { success: false, error: 'No order data provided' };

  const customerEmail = String(
    order.customer_email ||
      order.shipping_address?.email ||
      order.profiles?.email ||
      order.email ||
      ''
  ).trim();

  const adminEmail = String(
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMIN_EMAIL) || ADMIN_EMAIL_DEFAULT
  ).trim();

  const orderId = order.order_id || order.id || 'N/A';
  const customerSubject = `Order Placed Successfully! Your Isai Tarang Order #${orderId}`;
  const adminSubject = `🔔 New Order Placed: #${orderId} - ${formatINR(order.total || order.total_amount || 0)}`;

  const customerHtml = generateCustomerEmailHtml(order);
  const adminHtml = generateAdminEmailHtml(order);

  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const resendApiKey = env.VITE_RESEND_API_KEY || '';
  const emailjsServiceId = env.VITE_EMAILJS_SERVICE_ID || '';
  const emailjsPublicKey = env.VITE_EMAILJS_PUBLIC_KEY || '';
  const emailjsCustTemplate = env.VITE_EMAILJS_TEMPLATE_CUSTOMER_ID || '';
  const emailjsAdminTemplate = env.VITE_EMAILJS_TEMPLATE_ADMIN_ID || '';
  const web3FormsKey = env.VITE_WEB3FORMS_ACCESS_KEY || '';

  const results = {
    success: false,
    customerSent: false,
    adminSent: false,
    customerEmail,
    adminEmail,
    orderId,
    timestamp: new Date().toISOString(),
  };

  const hasCustomer = Boolean(customerEmail && customerEmail.includes('@'));
  const hasAdmin = Boolean(adminEmail && adminEmail.includes('@'));

  const emailTasks = [];
  if (hasCustomer) {
    emailTasks.push({
      type: 'customer_order_placed',
      to: customerEmail,
      subject: customerSubject,
      html: customerHtml,
    });
  }
  if (hasAdmin) {
    emailTasks.push({
      type: 'admin_new_order_alert',
      to: adminEmail,
      subject: adminSubject,
      html: adminHtml,
    });
  }

  if (emailTasks.length === 0) {
    results.error = 'No valid customer or admin email address found';
    return results;
  }

  // Direct client-configured providers run simultaneously in parallel
  if (resendApiKey || (emailjsServiceId && emailjsPublicKey && (emailjsCustTemplate || emailjsAdminTemplate)) || web3FormsKey) {
    const parallelJobs = emailTasks.map(async (task) => {
      const isCust = task.type === 'customer_order_placed';
      if (resendApiKey) {
        await sendViaResend(resendApiKey, task);
        return { task, provider: 'resend' };
      }
      if (emailjsServiceId && emailjsPublicKey && (isCust ? emailjsCustTemplate : emailjsAdminTemplate)) {
        const templateId = isCust ? emailjsCustTemplate : emailjsAdminTemplate;
        await sendViaEmailJS(emailjsServiceId, templateId, emailjsPublicKey, {
          to_email: task.to,
          customer_name: order.customer_name || order.shipping_address?.name,
          customer_email: customerEmail,
          customer_phone: order.customer_phone || order.shipping_address?.phone,
          order_id: orderId,
          total_amount: formatINR(order.total || order.total_amount || 0),
          html_content: task.html,
        });
        return { task, provider: 'emailjs' };
      }
      await sendViaWeb3Forms(web3FormsKey, { ...task, order });
      return { task, provider: 'web3forms' };
    });

    const settled = await Promise.allSettled(parallelJobs);
    settled.forEach((outcome, idx) => {
      const task = emailTasks[idx];
      const isCust = task.type === 'customer_order_placed';
      if (outcome.status === 'fulfilled') {
        if (isCust) {
          results.customerSent = true;
          results.customerProvider = outcome.value.provider;
        } else {
          results.adminSent = true;
          results.adminProvider = outcome.value.provider;
        }
      } else {
        const msg = outcome.reason?.message || 'Dispatch failed';
        if (isCust) results.customerError = msg;
        else results.adminError = msg;
      }
    });
  } else {
    // Primary path: single simultaneous batch request to unified backend (/api/send-order-email)
    const batchPayload = {
      order: {
        id: order.id,
        order_id: orderId,
        total: order.total || order.total_amount || 0,
        payment_method: order.payment_method || order.paymentMethod || 'prepaid',
      },
      emails: emailTasks,
    };
    let shouldTryEdgeFallback = false;

    try {
      const backendRes = await sendBatchViaBackendApi(batchPayload);
      applyBatchResponse(results, backendRes);
      if (backendRes?.simulated) {
        shouldTryEdgeFallback = true;
      }
    } catch (apiErr) {
      if (apiErr?.response) {
        applyBatchResponse(results, apiErr.response);
      }
      if (apiErr?.unavailable || apiErr?.name === 'TypeError') {
        shouldTryEdgeFallback = true;
      } else {
        if (hasCustomer && !results.customerSent && !results.customerError) {
          results.customerError = apiErr.message;
        }
        if (hasAdmin && !results.adminSent && !results.adminError) {
          results.adminError = apiErr.message;
        }
      }
    }

    // Fallback for static hosting (Firebase Hosting / Vercel / Netlify) -> Supabase Edge Function
    if (shouldTryEdgeFallback && (!results.customerSent || !results.adminSent)) {
      try {
        const edgeRes = await sendBatchViaSupabaseEdge(batchPayload);
        applyBatchResponse(results, edgeRes);
      } catch (edgeErr) {
        if (!results.customerSent && !results.customerError) {
          results.customerError = edgeErr.message;
        }
        if (!results.adminSent && !results.adminError) {
          results.adminError = edgeErr.message;
        }
      }
    }
  }

  results.success = Boolean(
    (!hasCustomer || results.customerSent) && (!hasAdmin || results.adminSent)
  );

  // Record dispatch log in localStorage and admin activity logs
  try {
    if (typeof localStorage !== 'undefined') {
      const logs = JSON.parse(localStorage.getItem('isai_email_dispatch_log') || '[]');
      logs.unshift(results);
      if (logs.length > 50) logs.pop();
      localStorage.setItem('isai_email_dispatch_log', JSON.stringify(logs));
    }
  } catch {}

  try {
    adminLogService
      .logAction('ORDER_NOTIFICATIONS_DISPATCHED', 'orders', orderId, {
        customer_email: customerEmail,
        admin_email: adminEmail,
        customer_sent: results.customerSent,
        admin_sent: results.adminSent,
        provider: results.provider || null,
        customer_error: results.customerError || null,
        admin_error: results.adminError || null,
      })
      .catch(() => {});
  } catch {}

  console.log(
    `%c[EmailNotificationService] Simultaneous Emails Dispatched:
  ✉️ Customer (${customerEmail || 'N/A'}): ${results.customerSent ? 'SENT' : `FAILED (${results.customerError || results.warning || 'Not configured'})`}
  🔔 Admin (${adminEmail || 'N/A'}): ${results.adminSent ? 'SENT' : `FAILED (${results.adminError || results.warning || 'Not configured'})`}
  Order: #${orderId}`,
    'color: #DFC18A; font-weight: bold;'
  );

  return results;
}
