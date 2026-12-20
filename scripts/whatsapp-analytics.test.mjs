// scripts/whatsapp-analytics.test.mjs
// WhatsApp sifariş niyyəti GA4-də düzgün və PII-siz ölçülməlidir.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const cart = read('components/CartDrawer.tsx');
const ga = read('public/ga-init.js');
const pixel = read('public/meta-pixel.js');

const start = cart.indexOf('function handleWhatsApp()');
const end = cart.indexOf('onClearCart?.();', start);
assert.ok(start >= 0 && end > start, 'handleWhatsApp checkout flow exists');
const flow = cart.slice(start, end);

assert.ok(!flow.includes("fetch('/api/order'"), 'checkout does not send orders to Sanity');
assert.ok(flow.includes('buildMessage(orderNumber, orderTitle, policyAcceptedAt, policyVersion)'), 'WhatsApp message is built with local consent timestamp and policy version');
assert.ok(flow.includes("const policyAcceptedAt = now.toISOString()"), 'consent timestamp is generated at customer confirmation');
assert.ok(flow.includes("const policyVersion = '2026-12-15-v2'"), 'accepted policy version is included');
assert.ok(flow.includes('openWhatsAppMessage(message)'), 'WhatsApp opens with the prepared message');
assert.ok(flow.includes("currency: 'AZN'"), 'lead value currency is AZN');
assert.ok(flow.includes("method: 'whatsapp'"), 'GA4 recommended method parameter is present');
assert.ok(flow.includes("lead_source: 'whatsapp_order'"), 'lead source identifies WhatsApp checkout');
assert.ok(flow.includes("lead_stage: 'whatsapp_opened'"), 'event describes the actual measured stage');
assert.ok(flow.includes('value: grandTotal'), 'lead value uses checkout total');
assert.ok(flow.includes('order_number: orderNumber'), 'event has a non-PII order reference');
assert.ok(!flow.includes("trackEvent('purchase'"), 'WhatsApp click is never reported as a purchase');
assert.ok(cart.includes('Müştəri çatdırılma və qaytarılma şərtlərini oxuyub qəbul etdiyini təsdiqləyib.'), 'WhatsApp message includes the customer policy consent confirmation');

const config = ga.indexOf("gtag('config'");
const script = ga.indexOf("s.src = 'https://www.googletagmanager.com/gtag/js");
const event = ga.indexOf("gtag('event', eventName");
assert.ok(config >= 0 && script > config && event > script, 'GA4 config is queued before event dispatch and external script loading');
assert.ok(ga.includes("window.location.hostname === 'ravio.az'"), 'GA4 is restricted to the production hostname');
assert.ok(ga.includes("window.location.hostname === 'www.ravio.az'"), 'GA4 supports the canonical www alias');
assert.ok(ga.includes('window.gtag = function() {};'), 'GA4 calls are disabled outside production');
assert.ok(ga.includes('window.trackEvent = function() {};'), 'GA4 custom events are disabled outside production');
assert.ok(ga.indexOf('if (!gaProductionHost)') < ga.indexOf('window.dataLayer = window.dataLayer || [];'), 'GA4 blocks preview hosts before creating its data layer');
assert.ok(pixel.includes("window.location.hostname === 'ravio.az'"), 'Meta Pixel is restricted to the production hostname');
assert.ok(pixel.includes("window.location.hostname === 'www.ravio.az'"), 'Meta Pixel supports the canonical www alias');
assert.ok(pixel.includes('window.fbq = function() {};'), 'Meta Pixel calls are disabled outside production');
assert.ok(pixel.indexOf('if (!pixelProductionHost)') < pixel.indexOf('document.querySelector'), 'Meta Pixel blocks preview hosts before reading its ID');

console.log('PASS  WhatsApp → GA4 generate_lead and production-only analytics: 23 yoxlama keçdi');
