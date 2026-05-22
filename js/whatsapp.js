// ============================================
// SupportAI — WhatsApp helpers
// ============================================

const API_BASE = '/api';
export const SUPPORT_PHONE = '994503094773';
const FALLBACK_SUPPORT_PHONE = SUPPORT_PHONE;

let cachedSupportPhone = null;

export function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

export function buildWhatsAppUrl(phone, text) {
  const digits = normalizePhone(phone);
  if (!digits) return null;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export async function fetchSupportPhone() {
  if (cachedSupportPhone) return cachedSupportPhone;
  try {
    const res = await fetch(`${API_BASE}/support/whatsapp`);
    if (res.ok) {
      const data = await res.json();
      const phone = normalizePhone(data.phone);
      if (phone) {
        cachedSupportPhone = phone;
        return cachedSupportPhone;
      }
    }
  } catch {
    // use fallback below
  }
  cachedSupportPhone = FALLBACK_SUPPORT_PHONE;
  return cachedSupportPhone;
}

export function clearSupportPhoneCache() {
  cachedSupportPhone = null;
}

export function formatSupportMessage({ userName, userEmail, userPhone, message, type = 'Chat' }) {
  const lines = [
    `*SupportAI — ${type}*`,
    '',
    `👤 ${userName || 'User'}`,
    `📧 ${userEmail || '-'}`,
  ];
  if (userPhone) lines.push(`📱 ${userPhone}`);
  lines.push('', message);
  return lines.join('\n');
}

/** Opens WhatsApp only when openWindow is true (e.g. explicit user action). */
export async function notifySupportViaWhatsApp({ user, message, type = 'Support Message', openWindow = false }) {
  const phone = await fetchSupportPhone();
  if (!phone) {
    console.warn('Support WhatsApp number is not configured');
    return false;
  }

  const text = formatSupportMessage({
    userName: user?.name,
    userEmail: user?.email,
    userPhone: user?.phone,
    message,
    type,
  });

  const url = buildWhatsAppUrl(phone, text);
  if (!url) return false;

  if (openWindow) {
    window.open(url, 'supportai_whatsapp');
  }
  return url;
}

export async function updateWhatsAppFab(userMessage = '') {
  const fab = document.getElementById('whatsapp-fab');
  if (!fab) return;

  const phone = (await fetchSupportPhone()) || SUPPORT_PHONE;
  const text = userMessage || 'Hello SupportAI Team!';
  fab.href = buildWhatsAppUrl(phone, text);
  fab.title = `WhatsApp: +${phone.slice(0, 3)} ${phone.slice(3, 5)} ${phone.slice(5, 8)} ${phone.slice(8, 10)} ${phone.slice(10)}`;

  const homeCard = document.getElementById('home-whatsapp-card');
  if (homeCard) {
    homeCard.href = buildWhatsAppUrl(phone, 'Hello SupportAI Team!');
  }
}
