/**
 * contactLinks.js — Privacy-Safe Indian Phone Normalization & WhatsApp Deep-Links
 */

/**
 * Normalizes and validates a raw Indian phone number string.
 * Strips non-digits, strips leading '91' or '0' country codes when present,
 * and validates that the remaining 10 digits match the Indian mobile prefix /^[6-9]\d{9}$/.
 *
 * @param {string|number} rawPhone
 * @returns {{ valid: boolean, clean10: string, formatted: string, telHref: string }}
 */
export function normalizeIndianPhone(rawPhone) {
  if (!rawPhone) {
    return { valid: false, clean10: '', formatted: '', telHref: '' };
  }

  const str = String(rawPhone).trim();
  let digits = str.replace(/\D/g, '');

  // Strip international prefix +91 / 91 if length is 12
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  // Strip leading trunk prefix '0' if length is 11
  else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  // If longer than 10, take the trailing 10 digits
  else if (digits.length > 10) {
    digits = digits.slice(-10);
  }

  const isValid = digits.length === 10 && /^[6-9]\d{9}$/.test(digits);

  if (!isValid) {
    return { valid: false, clean10: '', formatted: '', telHref: '' };
  }

  const formatted = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  const telHref = `tel:+91${digits}`;

  return {
    valid: true,
    clean10: digits,
    formatted,
    telHref,
  };
}

/**
 * Builds a direct WhatsApp click-to-chat URL with an optional pre-filled message.
 * Returns null if the phone number is invalid.
 *
 * @param {string|number} rawPhone
 * @param {string} [message]
 * @returns {string|null}
 */
export function buildWhatsAppUrl(rawPhone, message = '') {
  const { valid, clean10 } = normalizeIndianPhone(rawPhone);
  if (!valid) return null;

  const baseUrl = `https://wa.me/91${clean10}`;
  if (!message || !message.trim()) {
    return baseUrl;
  }

  return `${baseUrl}?text=${encodeURIComponent(message.trim())}`;
}

/**
 * Builds a direct Gmail web-compose URL with pre-filled recipient, subject, and body.
 * Returns null if the email address is missing or invalid.
 */
export function buildGmailUrl(email, subject = 'JobMatch Inquiry', body = '') {
  if (!email || typeof email !== 'string') return null;
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) return null;
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: clean,
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}
