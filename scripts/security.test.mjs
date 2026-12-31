import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clipMetaText, withPrice } from '../lib/priceMeta.mjs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const index = read('index.html');
const injector = read('inject-seo.mjs');
const csp = read('vercel.json');
const worker = read('public/sw.js');
const productPage = read('components/ProductPage.tsx');
const cart = read('components/CartDrawer.tsx');
const catalogLayout = read('components/catalog/CatalogLayout.tsx');
const metaCapi = read('lib/metaCapi.js');

const clipped = clipMetaText('Bu məhsul üçün çox uzun təsvir söz sərhədində düzgün şəkildə kəsilməlidir və son söz yarımçıq qalmamalıdır.', 70);
assert.ok(clipped.length <= 70);
assert.ok(clipped.endsWith('…'));

const desc = withPrice('Qiymət: köhnə prefiks olmadan məhsul üçün fərdi lazer yazılı hədiyyə təsviri.', [{ price: 25, discountPrice: 25.49 }]);
assert.ok(!desc.startsWith('Qiymət:'));
assert.ok(desc.includes('Qiymət 25 AZN.'));
assert.ok(!desc.includes('25.49'));
assert.ok(desc.length <= 160);

const inlineExecutable = [...index.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/gi)]
  .filter((match) => match[1].trim());
assert.equal(inlineExecutable.length, 0, 'index.html must not contain inline executable scripts');
assert.ok(index.includes('/fbc-init.js'));
const pixelScript = read('public/meta-pixel.js');
assert.ok(index.includes('__META_PIXEL_ID__'));
assert.ok(read('inject-seo.mjs').includes('process.env.META_PIXEL_ID'));
assert.ok(pixelScript.includes("meta[name=\"ravio-meta-pixel-id\"]"));
assert.ok(!pixelScript.includes('1660843438327381'));

assert.ok(worker.includes('/fbc-init.js'));
assert.ok(worker.includes("ravio-v13"));

const scriptSrc = csp.match(/script-src[^;]*/)?.[0] || '';
const styleSrc = csp.match(/style-src[^;]*/)?.[0] || '';
assert.ok(!scriptSrc.includes("'unsafe-inline'"), 'script-src should not require unsafe-inline');
assert.ok(styleSrc.includes("'unsafe-inline'"), 'style-src remains inline because React uses style attributes');

assert.ok(injector.includes("type: 'product'"));
assert.ok(injector.includes('og:image:type'));
assert.ok(injector.includes('clipMetaText'));
assert.ok(injector.includes("html.replace(/<!-- INJECT_SEO:SKELETON_PRODUCT_SLOT -->/g, '')"));

assert.ok(!metaCapi.includes('access_token='));
assert.ok(metaCapi.includes('Authorization:') && metaCapi.includes('Bearer'));
assert.ok(cart.includes("'noopener,noreferrer'"));
assert.ok(catalogLayout.includes('useState(24)'));
assert.ok(catalogLayout.includes('filteredProducts.slice(0, visibleCount)'));
assert.ok(catalogLayout.includes("t('catalog.showMore')"));
assert.ok(read('components/ProductGrid.tsx').includes('width={480}') && read('components/ProductGrid.tsx').includes('height={480}'));
assert.ok(productPage.includes('WHATSAPP_NUMBER') && productPage.includes('PHONE_DISPLAY'));
assert.ok(read('lib/productPrice.ts').includes('getEffectiveUnitPrice'));
assert.ok(read('components/ProductGrid.tsx').includes('getEffectiveUnitPrice'));
assert.ok(read('components/home/PromoRow.tsx').includes('getEffectiveUnitPrice'));
assert.ok(read('components/Navbar.tsx').includes('getEffectiveUnitPrice'));
assert.ok(read('components/CartDrawer.tsx').includes('getEffectiveUnitPrice'));


const packageManifest = JSON.parse(read('package.json'));
const packageLock = JSON.parse(read('package-lock.json'));
assert.equal(packageManifest.overrides.ws, '8.23.4', 'ws override must remain on the patched release');
assert.equal(packageLock.packages['node_modules/ws']?.version, '8.23.4', 'package-lock must match the patched ws override');

console.log('PASS security/SEO: 22 checks');
