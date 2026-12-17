// Meta Conversions API (server-side) — WhatsApp sifarişləri backend-dən Meta-ya göndərir.
// Bu, brauzerdəki fbq() Pixel hadisəsini TƏKRARLAMIR, ona əlavə olaraq göndərir (dedup: event_id = orderNumber).
import crypto from 'crypto';

function getPixelId() {
  const value = String(process.env.META_PIXEL_ID || '').trim();
  return /^\\d{5,25}$/.test(value) ? value : '';
}
const GRAPH_API_VERSION = 'v23.0';

function sha256(value) {
  return crypto.createHash('sha256').update(String(value).trim().toLowerCase()).digest('hex');
}

// Azərbaycan nömrələrini Meta-nın gözlədiyi formata (994XXXXXXXXX) çevirir
function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('994')) return digits;
  if (digits.startsWith('0')) return `994${digits.slice(1)}`;
  return `994${digits}`;
}

// Cookie header-dən _fbp / _fbc dəyərlərini oxuyur (bunlar hash EDİLMİR — Meta-nın öz brauzer ID-ləridir)
function parseCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

// İstifadəçi məlumatı (telefon hash-i, IP, brauzer, _fbp/_fbc cookie-ləri) — hər iki hadisə növü üçün EYNİDİR.
// (Əvvəl bu blok sendMetaPurchaseEvent və sendMetaEvent-də ayrı-ayrı təkrarlanırdı.)
function buildUserData(req, phone) {
  const userData = {};
  const normalizedPhone = normalizePhone(phone);
  if (normalizedPhone) {
    userData.ph = [sha256(normalizedPhone)];
  }
  const forwardedFor = req?.headers?.['x-forwarded-for'];
  if (forwardedFor) {
    userData.client_ip_address = String(forwardedFor).split(',')[0].trim();
  }
  if (req?.headers?.['user-agent']) {
    userData.client_user_agent = req.headers['user-agent'];
  }
  // Pixel-in brauzerdə qoyduğu _fbp/_fbc cookie-ləri (eyni domendən gələn sorğuda avtomatik gəlir) — Event Match Quality-ni yüksəldir
  const cookieHeader = req?.headers?.cookie;
  const fbp = parseCookie(cookieHeader, '_fbp');
  const fbc = parseCookie(cookieHeader, '_fbc');
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;
  return userData;
}

// Meta Graph API-yə bir hadisə göndərir. Xəta olsa sifariş axını QIRILMIR — null qaytarılır.
async function postToMeta(token, eventData, extra = {}) {
  const pixelId = getPixelId();
  if (!pixelId) {
    console.error('META_PIXEL_ID Vercel-də etibarlı rəqəm kimi quraşdırılmayıb — Meta CAPI hadisəsi göndərilmədi');
    return null;
  }
  const payload = { data: [eventData], ...extra };
  try {
    const response = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${pixelId}/events`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      }
    );
    const result = await response.json();
    if (!response.ok) {
      console.error('Meta CAPI xətası:', result);
    }
    return result;
  } catch (error) {
    console.error('Meta CAPI göndərmə xətası:', error);
    return null;
  }
}

export async function sendMetaPurchaseEvent({ orderNumber, value, currency = 'AZN', phone, items, req }) {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) {
    console.error('META_CAPI_TOKEN Vercel-də quraşdırılmayıb — server-side Meta hadisəsi göndərilmədi');
    return null;
  }

  const customData = { currency, value };
  if (Array.isArray(items) && items.length > 0) {
    const contents = items
      .filter((i) => i?.productId)
      .map((i) => ({
        id: i.productId,
        quantity: i.quantity || 1,
        item_price: i.unitPrice,
      }));
    if (contents.length > 0) {
      customData.contents = contents;
      customData.content_ids = contents.map((c) => c.id);
      customData.content_type = 'product';
    }
  }

  return postToMeta(token, {
    event_name: 'Purchase',
    event_time: Math.floor(Date.now() / 1000),
    event_id: String(orderNumber),
    action_source: 'website',
    event_source_url: 'https://ravio.az',
    user_data: buildUserData(req, phone),
    custom_data: customData,
  });
}

// extra (ixtiyari): { eventId, value, currency, contentIds } — eventId brauzerdəki fbq(..., { eventID })
// ilə EYNİ olmalıdır; onda Meta Pixel + CAPI hadisəsini bir hadisə sayır (dublikat olmur).
export async function sendMetaEvent(eventName, req, phone, extra = {}) {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) {
    console.error('META_CAPI_TOKEN Vercel-də quraşdırılmayıb');
    return null;
  }

  const eventData = {
    event_name: eventName,
    event_time: Math.floor(Date.now() / 1000),
    action_source: 'website',
    event_source_url: req?.headers?.['referer'] || 'https://ravio.az',
    user_data: buildUserData(req, phone),
  };
  if (extra.eventId) eventData.event_id = String(extra.eventId);
  const customData = {};
  if (Number(extra.value) > 0) {
    customData.value = Number(extra.value);
    customData.currency = extra.currency || 'AZN';
  }
  if (Array.isArray(extra.contentIds) && extra.contentIds.length > 0) {
    customData.content_ids = extra.contentIds;
    customData.content_type = 'product';
  }
  if (Object.keys(customData).length > 0) eventData.custom_data = customData;

  // Vercel-də META_TEST_EVENT_CODE dəyəri əlavə etsən, testlər Events Manager-də görünər.
  // Test bitəndə Vercel-dən sadəcə həmin dəyişəni silərsən, kodu dəyişmək lazım deyil.
  // (Purchase hadisəsinə test kodu BİLƏRƏKDƏN əlavə edilmir — bu, əvvəlki davranışdır.)
  if (process.env.META_TEST_EVENT_CODE) {
    eventData.test_event_code = process.env.META_TEST_EVENT_CODE;
  }

  return postToMeta(token, eventData);
}
