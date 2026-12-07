const crypto = require('crypto');
const nodemailer = require('nodemailer');

function hasBrevoConfig() {
  return Boolean(process.env.BREVO_API_KEY);
}

function hasSmtpConfig() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function hasEmailProvider() {
  return hasBrevoConfig() || hasSmtpConfig();
}

function getOtpSecret() {
  return process.env.JWT_SECRET || 'jobmatch-otp-fallback-secret';
}

function hashOtpCode(identifier, purpose, code) {
  const normalized = `${String(identifier || '').trim().toLowerCase()}:${String(purpose || '')}:${String(code || '').trim()}`;
  return crypto.createHmac('sha256', getOtpSecret()).update(normalized).digest('hex');
}

function verifyOtpHash(identifier, purpose, code, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const candidateHash = hashOtpCode(identifier, purpose, code);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function buildOtpEmailHtml({ code, purpose }) {
  const title =
    purpose === 'reset_password'
      ? 'Reset your JobMatch password'
      : 'Verify your JobMatch email';
  const subtitle =
    purpose === 'reset_password'
      ? 'Use the 6-digit verification code below to reset your JobMatch password.'
      : 'Enter this 6-digit verification code to complete your JobMatch registration.';

  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;color:#0f172a;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:20px;">
        <span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:999px;background:#16a34a;color:#ffffff;font-weight:700;font-size:12px;">JM</span>
        <span style="font-size:16px;font-weight:800;letter-spacing:-0.02em;">JobMatch</span>
      </div>
      <h2 style="margin:0 0 8px;font-size:20px;font-weight:800;color:#0f172a;">${title}</h2>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#475569;">${subtitle}</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:18px;text-align:center;margin-bottom:20px;">
        <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#0f172a;">${code}</span>
      </div>
      <p style="margin:0 0 8px;font-size:12px;color:#64748b;">
        This code expires in <strong>5 minutes</strong>. Never share this code with anyone.
      </p>
      <p style="margin:0;font-size:11px;color:#94a3b8;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
  `;
}

/**
 * Pluggable OTP sender supporting Brevo HTTPS API (port 443, Render-safe),
 * Nodemailer SMTP fallback (local dev), and an SMS provider hook.
 */
async function sendOtp({ channel = 'email', to, code, purpose }) {
  if (channel === 'sms') {
    // Hook ready for MSG91 / Twilio credentials in .env
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[JobMatch OTP DEV][SMS -> ${to}] (${purpose}) Code: ${code}`);
    }
    return { delivered: true, provider: 'sms-hook' };
  }

  const subject =
    purpose === 'reset_password'
      ? `${code} is your JobMatch password reset code`
      : `${code} is your JobMatch verification code`;
  const htmlContent = buildOtpEmailHtml({ code, purpose });

  // 1. Primary Production Transport: Brevo Transactional Email HTTP API (HTTPS/443)
  if (hasBrevoConfig()) {
    const senderEmail = process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER;
    if (!senderEmail) {
      throw new Error('BREVO_SENDER_EMAIL (or SMTP_USER) is required when BREVO_API_KEY is configured.');
    }

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': process.env.BREVO_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'JobMatch', email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      console.error(`[JobMatch OTP] Brevo HTTP ${res.status} (${purpose}): ${errBody}`);
      throw new Error(`Brevo email API failed with status ${res.status}`);
    }

    if (process.env.NODE_ENV !== 'production') {
      console.info(`[JobMatch OTP] Delivered via Brevo (${purpose}) to ${to}`);
    }
    return { delivered: true, provider: 'brevo' };
  }

  // 2. Fallback Transport: Nodemailer SMTP (local development / custom SMTP)
  if (!hasSmtpConfig()) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n[JobMatch OTP DEV] (${purpose}) Email: ${to} | Code: ${code} (expires in 5 min)\n`);
    } else {
      console.warn(`[JobMatch OTP] No email provider configured (BREVO_API_KEY or SMTP_*); skipped delivery (${purpose}).`);
    }
    return { delivered: false, provider: 'console-dev' };
  }

  const port = Number(process.env.SMTP_PORT) || 587;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const fromAddress = process.env.SMTP_FROM || `JobMatch <${process.env.SMTP_USER}>`;

  await transporter.sendMail({
    from: fromAddress,
    to,
    subject,
    text: `Your JobMatch verification code is ${code}. It expires in 5 minutes.`,
    html: htmlContent,
  });

  if (process.env.NODE_ENV !== 'production') {
    console.info(`[JobMatch OTP] Delivered via SMTP (${purpose}) to ${to}`);
  }
  return { delivered: true, provider: 'smtp' };
}

module.exports = {
  hasBrevoConfig,
  hasSmtpConfig,
  hasEmailProvider,
  hashOtpCode,
  verifyOtpHash,
  sendOtp,
};
