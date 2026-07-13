const nodemailer = require('nodemailer');

// Lazily created and cached so we only pay the setup cost (and, in the dev
// fallback case, only hit Ethereal's account-creation API) once per process.
let transporterPromise = null;

function buildTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    return Promise.resolve(
      nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT) || 587,
        secure: Number(SMTP_PORT) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      })
    );
  }

  // No real SMTP creds configured (e.g. local dev/demo) - spin up a free
  // Ethereal test inbox instead of failing outright. The "sent" email never
  // leaves Ethereal, but sendNotification() logs a preview URL so the flow
  // is still fully demonstrable without asking a reviewer to set up SMTP.
  console.warn('[mailer] No SMTP_HOST configured - falling back to an Ethereal test inbox for this session.');
  return nodemailer.createTestAccount().then((testAccount) =>
    nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    })
  );
}

function getTransporter() {
  if (!transporterPromise) {
    transporterPromise = buildTransporter();
  }
  return transporterPromise;
}

async function sendNotification({ subject, text, html }) {
  const transporter = await getTransporter();
  const from = process.env.MAIL_FROM || 'ledger@example.com';
  const to = process.env.NOTIFY_TO || from;

  const info = await transporter.sendMail({ from, to, subject, text, html });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`[mailer] Notification sent - preview: ${previewUrl}`);
  }

  return info;
}

module.exports = { sendNotification };