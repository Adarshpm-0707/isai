/**
 * Email Delivery Diagnostic & Test Tool for Isai Tarang
 * Usage:
 *   node test-email.js
 *   node test-email.js customer@example.com
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatchOrderEmails, getEmailConfig } from './server/emailDispatcher.js';
import {
  generateAdminEmailHtml,
  generateCustomerEmailHtml,
} from './src/utils/orderEmailTemplates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const config = getEmailConfig(__dirname);
const customerTestEmail = process.argv[2]?.trim() || config.adminEmail;

console.log('\n======================================================');
console.log('       ISAI TARANG EMAIL SYSTEM DIAGNOSTIC');
console.log('======================================================\n');
console.log(`Admin / Sender Email: ${config.adminEmail}`);
console.log(`Gmail User:           ${config.gmailUser}`);
console.log(
  `Gmail App Password:   ${
    config.gmailAppPassword
      ? `Configured (****${config.gmailAppPassword.slice(-4)}, ${config.gmailAppPassword.length} chars)`
      : 'MISSING (Not set in .env)'
  }`
);
if (config.smtpHost) {
  console.log(`Custom SMTP Host:     ${config.smtpHost}:${config.smtpPort}`);
}
console.log(`Resend API Key:       ${config.resendApiKey ? 'Configured' : 'MISSING (Not set in .env)'}`);
console.log(`Web3Forms Access Key: ${config.web3FormsKey ? 'Configured' : 'MISSING (Not set in .env)'}`);
console.log(`Customer Test Target: ${customerTestEmail}`);
console.log('------------------------------------------------------\n');

async function main() {
  if (!config.hasSmtp && !config.hasResend) {
    console.log('⚠️  NO EMAIL CREDENTIALS ARE CURRENTLY SET IN .env');
    console.log('   Because no credentials are set, real emails cannot be delivered.\n');
    printSetupHelp();
    return;
  }

  if (config.gmailAppPassword && !config.smtpHost) {
    if (config.gmailAppPassword.length !== 16 || /[^a-z]/.test(config.gmailAppPassword)) {
      console.warn(
        '⚠️  Notice: Google App Passwords are normally 16 lowercase letters (a-z) with no uppercase letters or symbols.'
      );
      console.warn(
        `   Current GMAIL_APP_PASSWORD has ${config.gmailAppPassword.length} non-space character(s); Gmail may reject uppercase/non-standard characters.\n`
      );
    }
  }

  const sampleOrder = {
    order_id: 'ORD-TEST-1001',
    customer_name: 'Test Customer',
    customer_email: customerTestEmail,
    customer_phone: '9876543210',
    payment_method: 'cod',
    subtotal: 4999,
    discount: 0,
    total: 4999,
    shipping_address: {
      name: 'Test Customer',
      email: customerTestEmail,
      phone: '9876543210',
      addressLine1: '12 Heritage Weaver Street',
      city: 'Kannur',
      state: 'Kerala',
      pincode: '670004',
    },
    items: [
      {
        name: 'Kanchipuram Pure Silk Zari Saree',
        quantity: 1,
        price: 4999,
      },
    ],
    created_at: new Date().toISOString(),
  };

  console.log(`🚀 Testing simultaneous dispatch to Customer (${customerTestEmail}) and Admin (${config.adminEmail})...\n`);

  const { statusCode, body } = await dispatchOrderEmails(
    {
      order: sampleOrder,
      emails: [
        {
          type: 'customer_order_placed',
          to: customerTestEmail,
          subject: `Order Placed Successfully! Your Isai Tarang Order #${sampleOrder.order_id}`,
          html: generateCustomerEmailHtml(sampleOrder),
        },
        {
          type: 'admin_new_order_alert',
          to: config.adminEmail,
          subject: `🔔 New Order Placed: #${sampleOrder.order_id} - ₹4,999`,
          html: generateAdminEmailHtml(sampleOrder),
        },
      ],
    },
    __dirname
  );

  if (body.success) {
    console.log(`✅ SUCCESS (HTTP ${statusCode}) via ${body.provider}!`);
    for (const res of body.results || []) {
      console.log(`   - ${res.type} -> ${res.to}: ${res.success ? `SENT (${res.messageId})` : `FAILED (${res.error})`}`);
    }
    console.log('');
    return;
  }

  console.error(`❌ Dispatch Failed (HTTP ${statusCode}):`, body.error || body.warning || 'Unknown error');
  if (String(body.error || '').includes('535-5.7.8') || String(body.error || '').includes('Invalid login')) {
    printSetupHelp();
  }
  process.exitCode = 1;
}

function printSetupHelp() {
  console.log('\n👉 HOW TO FIX GMAIL SMTP IN 60 SECONDS:');
  console.log('   1. Sign in to Google Account for isaitarangind@gmail.com -> https://myaccount.google.com/security');
  console.log('   2. Make sure 2-Step Verification is turned ON');
  console.log('   3. Open: https://myaccount.google.com/apppasswords');
  console.log('   4. Create a new App Password (name: "Isai Tarang") -> copy the exact 16 lowercase letters');
  console.log('   5. Update .env:');
  console.log('      GMAIL_USER=isaitarangind@gmail.com');
  console.log('      GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx');
  console.log('\n   Then re-run: node test-email.js\n');
}

main().catch((err) => {
  console.error('❌ Diagnostic crashed:', err);
  process.exitCode = 1;
});
