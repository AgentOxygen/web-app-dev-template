// Tests for the browser tool itself, against a tiny local server. Run them inside the image (they
// need Chromium), and only after changing tools/browser:
//   docker compose run --rm --entrypoint node browser --test tools/browser/test/
// Each test says what a failure means.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const CLI = path.join(import.meta.dirname, '..', 'cli.mjs');

// A page with a WebGL2 canvas and the window.app contract (a button whose click goes through a bus log).
const PAGE = `<canvas id=c width=64 height=64></canvas><button data-app="button:b" style="position:absolute;top:100px;left:100px">b</button>
<script>
  const gl = c.getContext('webgl2');
  window.gl2 = Boolean(gl) && Boolean(gl.getExtension('EXT_color_buffer_float'));
  if (gl) { gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  if (location.search.includes('bad')) { console.error('boom'); fetch('/missing.json'); }
  if (location.search.includes('link')) { const m = document.createElement('script'); m.type = 'module'; m.textContent = "import x from 'data:text/javascript,export const y = 1'"; document.head.append(m); }
  const log = []; let count = 0;
  const dispatch = (c, source) => { count += 1; const result = { ok: true, value: count }; log.push({ n: log.length + 1, kind: 'command', cmd: c.cmd, source, result }); return result; };
  document.querySelector('button').onclick = () => dispatch({ cmd: 'b.press' }, 'ui');
  window.app = { ready: true, idle: true, head: () => log.length, log: (n) => log.filter((e) => e.n > n), state: () => ({ count }),
    dispatch: (c) => dispatch(c, 'api'),
    query: ({ id } = {}) => [...document.querySelectorAll('[data-app]')].filter((el) => id === undefined || el.dataset.app === id).map((el) => {
      const r = el.getBoundingClientRect(); const b = { x: r.x, y: r.y, w: r.width, h: r.height };
      return { id: el.dataset.app, type: el.dataset.app.split(':')[0], bounds: b, visibleBounds: b }; }) };
</script>`;

let server;
let base;
let dir;
before(async () => {
  server = http.createServer((req, res) => {
    const ok = req.url === '/' || req.url.startsWith('/?');
    res.writeHead(ok ? 200 : 404, { 'content-type': 'text/html' }).end(ok ? PAGE : 'nope');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}/`;
  dir = mkdtempSync(path.join(tmpdir(), 'browser-test-'));
});
after(() => server.close());

// Resolves with {code, out} instead of rejecting, since a non-zero exit is an expected result.
const cli = (...args) =>
  new Promise((resolve) =>
    execFile('node', [CLI, ...args], { cwd: dir }, (err, stdout) => resolve({ code: err?.code ?? 0, out: JSON.parse(stdout) })),
  );
const script = (name, steps) => {
  const file = path.join(dir, `${name}.json`);
  writeFileSync(file, JSON.stringify({ url: base, steps }));
  return file;
};

test('clean page: exit 0, WebGL2 with float rendering, screenshot written, eval returned', async () => {
  // Failing here means the happy path is broken, or software GL lost the float textures that
  // data-on-the-GPU pages need (check the flags in lib.mjs before blaming the app).
  const { code, out } = await cli(base, '--wait', 'window.app.ready', '--eval', 'window.gl2', '--shot', 'smoke.png');
  assert.equal(code, 0, JSON.stringify(out));
  assert.deepEqual(out.evals, [true]);
  assert.ok(statSync(out.shot).size > 0);
});

test('--text: the page as an accessibility tree, for a model that cannot read images', async () => {
  // Failing here means text-only agents lose their only view of the page's controls and text.
  const { code, out } = await cli(base, '--text');
  assert.equal(code, 0, JSON.stringify(out));
  assert.match(out.text, /- button "b"/);
});

test('console error and a 404 subrequest: exit 1 and both reported', async () => {
  // Failing here means a broken page would pass the check.
  const { code, out } = await cli(`${base}?bad`);
  assert.equal(code, 1);
  assert.deepEqual(out.errors, [{ text: 'boom', count: 1 }]);
  assert.equal(out.failed_requests[0].status, 404);
});

test('a module that fails to link: exit 1 and the error names what is missing', async () => {
  // Failing here means an import error (a library without a default export) reports an empty message.
  const { code, out } = await cli(`${base}?link`);
  assert.equal(code, 1);
  assert.match(out.errors[0].text, /^SyntaxError: .*export named 'default'/);
});

test('unreachable server: exit 1 with nav_error, not a screenshot of an error page', async () => {
  // Failing here means a dead dev server would pass the check.
  const { code, out } = await cli('http://127.0.0.1:59999/', '--timeout', '5000');
  assert.equal(code, 1);
  assert.match(out.nav_error, /ERR_CONNECTION_REFUSED/);
});

test('playtest: a real click reaches the handler, the log proves it, and the report says so', async () => {
  // Failing here means playtests cannot drive a page at all (query, mouse input or log reading).
  const file = script('pass', [
    { do: 'click', target: 'button:b' },
    { do: 'expect', log: { cmd: 'b.press', source: 'ui', result: { ok: true } } },
    { do: 'dispatch', cmd: { cmd: 'b.press' } },
    { do: 'expect', js: 'window.app.state().count === 2' },
    { do: 'screenshot', out: 'b.png', target: 'button:b' },
  ]);
  const { code, out } = await cli(file, '--out-dir', dir);
  assert.equal(code, 0, JSON.stringify(out.steps));
  assert.deepEqual(out.steps[0].caused, [{ n: 1, cmd: 'b.press', source: 'ui', result: { ok: true, value: 1 } }]);
  assert.ok(statSync(out.screenshots[0]).size > 0);
});

test('playtest: a failed expectation, a missing entity or a console error fails the run', async () => {
  // Failing here means a broken feature would pass its playtest.
  const wrong = await cli(script('wrong', [{ do: 'expect', js: 'window.app.state().count === 5' }]));
  assert.equal(wrong.code, 1);
  assert.match(wrong.out.steps[0].error, /falsy/);
  const missing = await cli(script('missing', [{ do: 'click', target: 'button:nope' }]));
  assert.equal(missing.code, 1);
  assert.match(missing.out.steps[0].error, /no entity "button:nope"/);
  const noisy = await cli(script('noisy', [{ do: 'wait', ms: 10 }]), '--url', `${base}?bad`);
  assert.equal(noisy.code, 1);
  assert.equal(noisy.out.errors[0].text, 'boom');
});

test('playtest: an expect log only sees what the last action caused', async () => {
  // Failing here means an old log entry could satisfy an expectation about a new action.
  const { code, out } = await cli(script('stale', [
    { do: 'click', target: 'button:b' },
    { do: 'wait', ms: 10 },
    { do: 'expect', log: { cmd: 'b.press' } },
  ]));
  assert.equal(code, 1);
  assert.match(out.steps[2].error, /no log entry matching/);
});
