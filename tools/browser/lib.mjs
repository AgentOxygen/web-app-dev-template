// Playwright setup shared by the one-shot check and the playtest runner. For anything neither can
// express, write a script next to this file and run it with --entrypoint node:
//
//   import { launch, openPage } from './lib.mjs';
//   const browser = await launch();
//   const s = await openPage(browser, 'http://localhost:5173/');
//   await s.page.mouse.move(400, 300); /* ... */
//   console.log(JSON.stringify(s.report())); await browser.close();
import { chromium } from 'playwright-core';

// Software-GL chatter and the favicon, which a bare dev server does not serve.
const NOISE = [/GL Driver Message/, /favicon\.ico/, /GPU stall due to ReadPixels/];

// Chromium does not read HTTP(S)_PROXY, so pass it explicitly. Loopback goes direct anyway;
// NO_PROXY and dotless names (<local>: compose service names) are added to the bypass list.
function proxy() {
  const server = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  if (!server) return undefined;
  const bypass = [...(process.env.NO_PROXY ?? '').split(',').map((s) => s.trim()).filter(Boolean), '<local>'];
  return { server, bypass: bypass.join(',') };
}

export function launch() {
  return chromium.launch({
    proxy: proxy(),
    // No GPU in a container: SwiftShader gives WebGL 1 and 2 (float textures included), slowly.
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
}

/** A fresh context and page that records console messages and failed requests from the start. */
export async function openPage(browser, url, { size = [1280, 800], scale = 1, ignore = [], timeout = 30000, colorScheme } = {}) {
  const start = Date.now();
  const skip = [...NOISE, ...ignore.map((p) => new RegExp(p))];
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] },
    deviceScaleFactor: scale,
    colorScheme,
    // A sandbox proxy re-signs TLS with its own CA, which Chromium does not trust.
    ignoreHTTPSErrors: Boolean(proxy()),
  });
  const page = await context.newPage();
  page.setDefaultTimeout(timeout);

  const messages = [];
  const failed = [];
  page.on('console', (m) => messages.push({ level: m.type(), text: m.text() }));
  // Module link errors (a missing export) arrive with an empty stack: always lead with name and message.
  page.on('pageerror', (e) => {
    const at = e.stack?.match(/\n\s+at (.*)/)?.[1];
    messages.push({ level: 'error', text: `${e.name}: ${e.message}${at ? ` (at ${at})` : ''}` });
  });
  page.on('response', (r) => r.status() >= 400 && failed.push({ status: r.status(), url: r.url() }));
  page.on('requestfailed', (r) => {
    const error = r.failure()?.errorText;
    if (error !== 'net::ERR_ABORTED') failed.push({ error, url: r.url() });
  });

  let status = null;
  let navError = null;
  try {
    status = (await page.goto(url, { timeout }))?.status() ?? null;
    await page.waitForLoadState('networkidle', { timeout: Math.min(timeout, 10000) }).catch(() => {});
  } catch (e) {
    navError = e.message.split('\n')[0];
  }

  const grouped = (level) => {
    const counts = new Map();
    for (const m of messages) {
      if (m.level !== level || skip.some((re) => re.test(m.text))) continue;
      // Failed loads are reported with their URL in failed_requests; drop Chromium's duplicate.
      if (m.text.startsWith('Failed to load resource')) continue;
      counts.set(m.text, (counts.get(m.text) ?? 0) + 1);
    }
    return [...counts].map(([text, count]) => ({ text, count }));
  };

  return {
    page,
    context,
    /** What the page has done so far; call it after the interaction under test. */
    report({ logs = false } = {}) {
      const errors = grouped('error');
      const failedRequests = failed.filter((f) => !skip.some((re) => re.test(f.url)));
      const out = {
        url,
        status,
        elapsed_s: Math.round((Date.now() - start) / 100) / 10,
        errors,
        warnings: grouped('warning'),
        failed_requests: failedRequests,
      };
      if (navError) out.nav_error = navError;
      if (logs) out.logs = messages.filter((m) => !['error', 'warning'].includes(m.level) && !skip.some((re) => re.test(m.text)));
      out.ok = !navError && status !== null && status < 400 && !errors.length && !failedRequests.length;
      return out;
    },
  };
}
