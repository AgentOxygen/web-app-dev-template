// The browser tool's command line (docker compose run --rm browser ...). Two forms:
//
//   URL [--shot FILE] [--clip SELECTOR] [--size WxH] [--scale N] [--wait JS] [--eval JS]...
//       [--settle MS] [--ignore REGEX]... [--dark] [--text] [--logs] [--timeout MS]
//     Load one page and print one JSON line: status, errors, warnings, failed_requests, evals, shot.
//     --text adds the page's accessibility tree (text, controls, their states) as `text`: what a
//     model that cannot read images can check instead of a screenshot. Canvas content is not in it.
//     --wait polls a JS expression until truthy ('window.app.ready'); --eval runs expressions in
//     order (statements need an IIFE) and returns each result; --settle lets rendering run before the shot.
//
//   SCRIPT.json... [--url URL] [--var NAME=VALUE]... [--out-dir DIR] [--full]
//     Run playtests (play.mjs) in one browser. One script prints its whole report; several print a
//     PASS/FAIL summary each (--full for every report). --url replaces each script's own URL.
//
// Exit status is 0 only when everything passed and the pages logged no errors or failed requests.
// Relative paths for shots and --out-dir resolve under .shots/ (git-ignored); open the images to look at them.
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { launch, openPage } from './lib.mjs';
import { runScript } from './play.mjs';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    shot: { type: 'string' },
    clip: { type: 'string' },
    size: { type: 'string', default: '1280x800' },
    scale: { type: 'string', default: '1' },
    wait: { type: 'string' },
    eval: { type: 'string', multiple: true, default: [] },
    settle: { type: 'string', default: '500' },
    ignore: { type: 'string', multiple: true, default: [] },
    dark: { type: 'boolean', default: false },
    text: { type: 'boolean', default: false },
    logs: { type: 'boolean', default: false },
    timeout: { type: 'string', default: '30000' },
    url: { type: 'string' },
    var: { type: 'string', multiple: true, default: [] },
    'out-dir': { type: 'string', default: 'playtests' },
    full: { type: 'boolean', default: false },
  },
});

if (!positionals.length) {
  console.error('usage: browser URL [--shot FILE] ...  |  browser SCRIPT.json... (see tools/browser/cli.mjs)');
  process.exit(2);
}

const SHOTS = path.resolve('.shots');
const browser = await launch();
let ok;

if (positionals.every((p) => p.endsWith('.json'))) {
  const outDir = path.resolve(SHOTS, o['out-dir']);
  const vars = Object.fromEntries(o.var.map((v) => [v.split('=')[0], v.split('=').slice(1).join('=')]));
  const reports = [];
  for (const file of positionals) {
    const t0 = Date.now();
    const report = await runScript(browser, JSON.parse(readFileSync(file, 'utf8')), { url: o.url, outDir, vars });
    reports.push({ file, report, s: (Date.now() - t0) / 1000 });
  }
  if (reports.length === 1 || o.full) for (const { file, report } of reports) console.log(JSON.stringify({ file, ...report }, null, 1));
  else
    for (const { file, report, s } of reports) {
      console.log(`${report.ok ? 'PASS' : 'FAIL'}  ${file}  (${report.steps.length} steps, ${s.toFixed(1)} s)`);
      for (const st of report.steps.filter((x) => !x.ok)) console.log(`      step ${st.i} ${st.do}: ${st.error}`);
      for (const e of report.errors) console.log(`      console: ${e.text}`);
      for (const f of report.failed_requests) console.log(`      request: ${f.status ?? f.error} ${f.url}`);
    }
  ok = reports.every((r) => r.report.ok);
} else {
  const [url] = positionals;
  const timeout = Number(o.timeout);
  const s = await openPage(browser, url, {
    size: o.size.split('x').map(Number),
    scale: Number(o.scale),
    ignore: o.ignore,
    timeout,
    colorScheme: o.dark ? 'dark' : undefined,
  });
  const extra = {};
  if (o.wait) await s.page.waitForFunction(o.wait, null, { timeout }).catch(() => (extra.wait_timed_out = o.wait));
  for (const expression of o.eval) {
    try {
      (extra.evals ??= []).push(await s.page.evaluate(expression));
    } catch (e) {
      (extra.evals ??= []).push({ error: e.message.split('\n')[0] });
      extra.eval_failed = true;
    }
  }
  await s.page.waitForTimeout(Number(o.settle));
  if (o.shot) {
    const file = path.resolve(SHOTS, o.shot);
    mkdirSync(path.dirname(file), { recursive: true });
    await (o.clip ? s.page.locator(o.clip) : s.page).screenshot({ path: file });
    extra.shot = file;
  }
  if (o.text) extra.text = await s.page.locator('body').ariaSnapshot();
  const report = s.report({ logs: o.logs });
  report.ok &&= !extra.wait_timed_out && !extra.eval_failed;
  ok = report.ok;
  console.log(JSON.stringify({ ...report, ...extra }));
}

await browser.close();
process.exit(ok ? 0 : 1);
