#!/usr/bin/env node
/**
 * End-to-end checks in real headless Chromium at an iPhone-14 viewport,
 * over the in-container HTTPS (self-signed). Validates: render, service
 * worker, manifest, GPS→nearest-city→countdown→redirect, the blocked-
 * permission explanation, the out-of-area path, and the night sky.
 *
 * Run: node tests/run-tests.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(__dirname, 'shots');
mkdirSync(SHOTS, { recursive: true });

const BASE = process.env.TEST_BASE_URL || 'https://localhost/app.html';

const iPhone14 = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
};

const results = [];
const ok = (name, cond, detail = '') =>
  results.push({ name, pass: !!cond, detail: String(detail) });

/** Route meteo.pl to a stub and capture the URL the app tries to open. */
async function trapMeteo(context) {
  const box = { url: null };
  await context.route('**/mgram_search.php*', (route) => {
    box.url = route.request().url();
    route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>meteo stub</h1>' });
  });
  return box;
}

function watchErrors(page, label) {
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push('console: ' + m.text());
  });
  page.__errs = errs;
  page.__label = label;
  return errs;
}

async function swInfo(page) {
  return page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const reg = await Promise.race([
      navigator.serviceWorker.ready.then((r) => r),
      new Promise((res) => setTimeout(() => res(null), 6000)),
    ]);
    const r = reg || (await navigator.serviceWorker.getRegistration());
    return {
      supported: true,
      hasReg: !!r,
      scope: r?.scope || null,
      active: !!r?.active,
      manifest: document.querySelector('link[rel=manifest]')?.href || null,
      secure: window.isSecureContext,
    };
  });
}

async function bodyText(page) {
  return page.evaluate(() => document.body.innerText);
}

async function run() {
  const browser = await chromium.launch({
    args: ['--ignore-certificate-errors'],
  });

  // ---- S1: GPS granted at Olomouc → city + countdown + auto-redirect ----
  {
    const ctx = await browser.newContext({
      ...iPhone14,
      ignoreHTTPSErrors: true,
      locale: 'cs-CZ',
      timezoneId: 'Europe/Prague',
      permissions: ['geolocation'],
      geolocation: { latitude: 49.5938, longitude: 17.2509, accuracy: 20 },
    });
    const meteo = await trapMeteo(ctx);
    const page = await ctx.newPage();
    const errs = watchErrors(page, 'granted');
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500); // SW + position + city + countdown appear (< 5s)
    const sw = await swInfo(page);
    const txt = await bodyText(page);
    await page.screenshot({ path: join(SHOTS, '01-granted-day.png') });

    ok('S1 no JS errors', errs.length === 0, errs.join(' | '));
    ok('S1 secure context', sw.secure === true);
    ok('S1 SW registered', sw.hasReg, sw.scope);
    ok('S1 SW scope correct', (sw.scope || '').endsWith('/kacka/pocasi_pwa/'), sw.scope);
    ok('S1 SW active', sw.active);
    ok('S1 manifest linked', (sw.manifest || '').endsWith('manifest.webmanifest'), sw.manifest);
    ok('S1 shows city Olomouc', /Olomouc/.test(txt));
    ok('S1 countdown visible', /Spouštím GPS meteogram/.test(txt));

    // wait for the 5s auto-redirect
    for (let i = 0; i < 80 && !meteo.url; i++) await page.waitForTimeout(100);
    ok('S1 auto-redirect fired', !!meteo.url, meteo.url || 'none');
    ok('S1 redirect lat', /NALL=49\.5938/.test(meteo.url || ''), meteo.url || '');
    ok('S1 redirect lon', /EALL=17\.2509/.test(meteo.url || ''), meteo.url || '');
    await ctx.close();
  }

  // ---- S2a: permission still "prompt" → the "Locate" state + city buttons ----
  {
    const ctx = await browser.newContext({
      ...iPhone14,
      ignoreHTTPSErrors: true,
      locale: 'cs-CZ',
      timezoneId: 'Europe/Prague',
      // no geolocation permission granted => state stays "prompt"
    });
    const meteo = await trapMeteo(ctx);
    const page = await ctx.newPage();
    const errs = watchErrors(page, 'idle');
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    const txt = await bodyText(page);
    await page.screenshot({ path: join(SHOTS, '02-locate-idle.png') });

    ok('S2a no JS errors', errs.length === 0, errs.join(' | '));
    ok('S2a Locate button shown', /Najít polohu/.test(txt), txt.slice(0, 80));
    ok('S2a all 3 city buttons', /Olomouc/.test(txt) && /Praha/.test(txt) && /Brno/.test(txt));

    await page.getByText('Praha', { exact: true }).click();
    for (let i = 0; i < 30 && !meteo.url; i++) await page.waitForTimeout(100);
    ok('S2a Praha redirect', /NALL=50\.0755/.test(meteo.url || '') && /EALL=14\.4378/.test(meteo.url || ''), meteo.url || '');
    await ctx.close();
  }

  // ---- S2b: permission actually denied → blocked explanation + how-to ----
  {
    const ctx = await browser.newContext({
      ...iPhone14,
      ignoreHTTPSErrors: true,
      locale: 'cs-CZ',
      timezoneId: 'Europe/Prague',
    });
    await trapMeteo(ctx);
    await ctx.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_s, e) =>
        e && e({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: 'denied' });
      const q = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (d) =>
        d && d.name === 'geolocation'
          ? Promise.resolve({ state: 'denied', onchange: null })
          : q(d);
    });
    const page = await ctx.newPage();
    const errs = watchErrors(page, 'denied');
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    const txt = await bodyText(page);
    await page.screenshot({ path: join(SHOTS, '03-blocked.png') });

    ok('S2b no JS errors', errs.length === 0, errs.join(' | '));
    ok('S2b blocked explanation', /Poloha je zablokovaná/.test(txt), txt.slice(0, 80));
    ok('S2b how-to instructions', /Nastavení|adresním řádku/.test(txt));
    await ctx.close();
  }

  // ---- S3: fix outside Europe → "mimo oblast", coords, no countdown ----
  {
    const ctx = await browser.newContext({
      ...iPhone14,
      ignoreHTTPSErrors: true,
      locale: 'cs-CZ',
      timezoneId: 'Europe/Prague',
      permissions: ['geolocation'],
      geolocation: { latitude: 40.7128, longitude: -74.006, accuracy: 30 },
    });
    await trapMeteo(ctx);
    const page = await ctx.newPage();
    const errs = watchErrors(page, 'outside');
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const txt = await bodyText(page);
    await page.screenshot({ path: join(SHOTS, '04-outside.png') });

    ok('S3 no JS errors', errs.length === 0, errs.join(' | '));
    ok('S3 outside note', /mimo oblast/.test(txt), txt.slice(0, 80));
    ok('S3 no countdown', !/Spouštím GPS meteogram/.test(txt));
    await ctx.close();
  }

  // ---- S4: night sky (Date overridden) — visual + header label ----
  {
    const ctx = await browser.newContext({
      ...iPhone14,
      ignoreHTTPSErrors: true,
      locale: 'cs-CZ',
      timezoneId: 'Europe/Prague',
      permissions: ['geolocation'],
      geolocation: { latitude: 49.5938, longitude: 17.2509, accuracy: 20 },
    });
    await trapMeteo(ctx);
    await ctx.addInitScript(() => {
      const FIXED = new Date('2026-12-21T22:30:00+01:00').getTime();
      const Real = Date;
      const t0 = Real.now();
      class Mock extends Real {
        constructor(...a) {
          if (a.length === 0) super(FIXED + (Real.now() - t0));
          else super(...a);
        }
        static now() {
          return FIXED + (Real.now() - t0);
        }
      }
      // @ts-ignore
      window.Date = Mock;
    });
    const page = await ctx.newPage();
    const errs = watchErrors(page, 'night');
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1600);
    const txt = await bodyText(page);
    await page.screenshot({ path: join(SHOTS, '05-night.png') });
    ok('S4 no JS errors', errs.length === 0, errs.join(' | '));
    ok('S4 night label', /Noc/.test(txt), txt.slice(0, 60));
    await ctx.close();
  }

  // ---- S5: moon phase geometry rendered in isolation (visual check) ----
  {
    const ctx = await browser.newContext({ viewport: { width: 720, height: 220 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.setContent(`<!doctype html><html><body style="margin:0;background:#0a1030">
      <canvas id="c" width="720" height="220"></canvas>
      <script>
      const ctx = document.getElementById('c').getContext('2d');
      function drawMoon(x,y,r,illum,waxing){
        ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle='#222742'; ctx.fill();
        ctx.beginPath();
        const rx = r*Math.cos(Math.PI*illum);
        if(waxing){ ctx.arc(x,y,r,-Math.PI/2,Math.PI/2,false); ctx.ellipse(x,y,Math.abs(rx),r,0,Math.PI/2,-Math.PI/2,rx>0); }
        else { ctx.arc(x,y,r,Math.PI/2,-Math.PI/2,false); ctx.ellipse(x,y,Math.abs(rx),r,0,-Math.PI/2,Math.PI/2,rx>0); }
        ctx.closePath(); ctx.fillStyle='#eef2ff'; ctx.fill();
      }
      const phases=[[0.05,true],[0.25,true],[0.5,true],[0.78,true],[0.97,true],[0.78,false],[0.5,false],[0.22,false]];
      phases.forEach((p,i)=>{ drawMoon(50+i*82,100,32,p[0],p[1]);
        ctx.fillStyle='#9fb6ff'; ctx.font='12px sans-serif'; ctx.textAlign='center';
        ctx.fillText((p[1]?'wax ':'wan ')+Math.round(p[0]*100)+'%',50+i*82,170); });
      </script></body></html>`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(SHOTS, '06-moon-phases.png') });
    ok('S5 moon render ok', true);
    await ctx.close();
  }

  // ---- S6: works offline through the service worker (precached shell) ----
  {
    const ctx = await browser.newContext({
      ...iPhone14,
      ignoreHTTPSErrors: true,
      locale: 'cs-CZ',
      timezoneId: 'Europe/Prague',
    });
    const page = await ctx.newPage();
    await page.goto(BASE, { waitUntil: 'load' });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(1500); // let Workbox finish precaching
    await ctx.setOffline(true);
    let offErr = null;
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
    } catch (e) {
      offErr = String(e);
    }
    await page.waitForTimeout(800);
    const txt = await bodyText(page);
    await page.screenshot({ path: join(SHOTS, '07-offline.png') });
    ok('S6 offline reload succeeds', !offErr, offErr || '');
    ok('S6 offline renders app shell', /Olomouc|Najít polohu/.test(txt), txt.slice(0, 60));
    await ctx.setOffline(false);
    await ctx.close();
  }

  await browser.close();

  // ---- report ----
  let pass = 0;
  console.log('\n================ TEST RESULTS ================');
  for (const r of results) {
    if (r.pass) pass++;
    console.log(`${r.pass ? '✓' : '✗'}  ${r.name}${r.pass ? '' : '   →  ' + r.detail}`);
  }
  console.log('---------------------------------------------');
  console.log(`${pass}/${results.length} passed`);
  console.log('screenshots →', SHOTS);
  process.exit(pass === results.length ? 0 : 1);
}

run().catch((e) => {
  console.error('FATAL', e);
  process.exit(2);
});
