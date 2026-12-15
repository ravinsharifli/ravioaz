// scripts/whatsapp-analytics.test.mjs
// WhatsApp sifariş niyyəti GA4-də düzgün və PII-siz ölçülməlidir.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const cart = read('components/CartDrawer.tsx');
const ga = read('public/ga-init.js');

const start = cart.indexOf('function handleWhatsApp()');
const end = cart.indexOf('onClearCart?.();', start);
assert.ok(start >= 0 && end > start, 'handleWhatsApp checkout flow exists');
const flow = cart.slice(start, end);

assert.ok(!flow.includes("fetch('/api/order'"), 'checkout does not send orders to Sanity');
assert.ok(flow.includes('buildMessage(orderNumber, orderTitle, policyAcceptedAt, policyVersion)'), 'WhatsApp message is built with local consent timestamp and policy version');
assert.ok(flow.includes("const policyAcceptedAt = now.toISOString()"), 'consent timestamp is generated at customer confirmation');
assert.ok(flow.includes("const policyVersion = '2026-12-15-v2'"), 'accepted policy version is included');
assert.ok(flow.includes('openWhatsAppMessage(message)'), 'WhatsApp opens with the prepared message');
assert.match(flow, /currency:\s*'AZN'/, 'lead value currency is AZN');
assert.match(flow, /method:\s*'whatsapp'/, 'GA4 recommended method parameter is present');
assert.match(flow, /lead_source:\s*'whatsapp_order'/, 'lead source identifies WhatsApp checkout');
assert.match(flow, /lead_stage:\s*'whatsapp_opened'/, 'event describes the actual measured stage');
assert.match(flow, /value:\s*grandTotal/, 'lead value uses checkout total');
assert.match(flow, /order_number:\s*orderNumber/, 'event has a non-PII order reference');
assert.doesNotMatch(flow, /trackEvent\('purchase'/i, 'WhatsApp click is never reported as a purchase');
assert.match(cart, /Müştəri çatdırılma və qaytarılma şərtlərini oxuyub qəbul etdiyini təsdiqləyib\./, 'WhatsApp message includes the customer policy consent confirmation');

const config = ga.indexOf("gtag('config'");
const script = ga.indexOf("s.src = 'https://www.googletagmanager.com/gtag/js");
const event = ga.indexOf("gtag('event', eventName");
assert.ok(config >= 0 && script > config && event > script, 'GA4 config is queued before event dispatch and external script loading');

console.log('PASS  WhatsApp → GA4 generate_lead: 11 yoxlama keçdi');
