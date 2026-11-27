import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FRONTEND_DIR = path.resolve(import.meta.dirname, '..');
const PREVIEW_PORT = 4179;
const CDP_PORT = 9232;
const BASE_URL = `http://localhost:${PREVIEW_PORT}`;
const TRIALS = 20;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  path.join(process.env.USERPROFILE || os.homedir(), 'AppData', 'Local', 'ms-playwright', 'chromium-1105', 'chrome-win', 'chrome.exe'),
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const CHROME_PATH = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));
if (!CHROME_PATH) {
  throw new Error('Chromium binary not found. Set CHROME_PATH to run performance benchmarks.');
}

const MOCK_USER = {
  id: 'user-perf-1',
  name: 'Alex Morgan',
  email: 'alex@example.com',
  createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
  updatedAt: new Date().toISOString(),
};

const now = Date.now();
const MOCK_NOTES = [
  { id: 'n1', userId: 'user-perf-1', title: 'Ship v1 roadmap', content: '<p>Finalize stages</p>', tags: ['work'], color: 'teal', isPinned: true, status: 'in_progress', createdAt: new Date(now - 5 * 86400000).toISOString(), updatedAt: new Date(now - 3600000).toISOString() },
  { id: 'n2', userId: 'user-perf-1', title: 'Draft launch note', content: '<p>Keep copy clear</p>', tags: ['work'], color: 'slate', isPinned: false, status: 'todo', createdAt: new Date(now - 3 * 86400000).toISOString(), updatedAt: new Date(now - 7200000).toISOString() },
  { id: 'n3', userId: 'user-perf-1', title: 'Review accessibility', content: '<p>Check 4.5:1 contrast</p>', tags: ['qa'], color: 'sage', isPinned: false, status: 'done', createdAt: new Date(now - 2 * 86400000).toISOString(), updatedAt: new Date(now - 10800000).toISOString() },
  { id: 'n4', userId: 'user-perf-1', title: 'Loose idea', content: '', tags: [], color: 'sand', isPinned: false, status: null, createdAt: new Date(now - 86400000).toISOString(), updatedAt: new Date(now - 1800000).toISOString() },
  { id: 'n5', userId: 'user-perf-1', title: 'Old draft', content: '', tags: ['archive'], color: 'slate', isPinned: false, status: null, createdAt: new Date(now - 10 * 86400000).toISOString(), updatedAt: new Date(now - 9 * 86400000).toISOString() },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function computePercentiles(samples) {
  if (!samples.length) return { count: 0, p50: null, p95: null, max: null };
  const sorted = [...samples].sort((left, right) => left - right);
  const pick = (fraction) => sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)];
  return {
    count: sorted.length,
    p50: Math.round(pick(0.5) * 10) / 10,
    p95: Math.round(pick(0.95) * 10) / 10,
    max: Math.round(sorted[sorted.length - 1] * 10) / 10,
  };
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }

  close() {
    this.ws.close();
  }
}

async function main() {
  const userDataDir = path.join(os.tmpdir(), `pinnate-perf-${Date.now()}`);
  const preview = spawn(
    'node',
    ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PREVIEW_PORT), '--strictPort'],
    { cwd: FRONTEND_DIR, stdio: 'pipe' }
  );

  let chrome;
  let cdp;
  try {
    for (let i = 0; i < 30; i += 1) {
      try {
        const resp = await fetch(BASE_URL);
        if (resp.ok) break;
      } catch {
        // Preview server still starting
      }
      await sleep(250);
    }

    fs.mkdirSync(userDataDir, { recursive: true });
    let chromeErr = '';
    chrome = spawn(CHROME_PATH, [
      '--headless',
      `--remote-debugging-port=${CDP_PORT}`,
      '--remote-debugging-address=127.0.0.1',
      '--remote-allow-origins=*',
      `--user-data-dir=${userDataDir}`,
      '--no-sandbox',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--window-size=1440,900',
      'about:blank',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    chrome.stderr.on('data', (chunk) => { chromeErr += chunk.toString(); });

    let targetWsUrl = null;
    for (let i = 0; i < 40; i += 1) {
      try {
        const targets = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`).then((r) => r.json());
        const page = targets.find((t) => t.type === 'page');
        if (page) {
          targetWsUrl = page.webSocketDebuggerUrl;
          break;
        }
      } catch {
        // Waiting for DevTools socket
      }
      await sleep(250);
    }
    if (!targetWsUrl) {
      throw new Error(`Chrome CDP target unavailable: ${chromeErr.slice(0, 400)}`);
    }

    cdp = new CDPClient(targetWsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/api/*', requestStage: 'Request' }] });

    cdp.on('Fetch.requestPaused', async ({ requestId, request }) => {
      let body = { success: true, data: [] };
      if (request.url.includes('/api/users/me')) body = { success: true, data: MOCK_USER };
      else if (request.url.includes('/api/notes')) body = { success: true, data: MOCK_NOTES };
      await cdp.send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [
          { name: 'Content-Type', value: 'application/json' },
          { name: 'Access-Control-Allow-Origin', value: '*' },
        ],
        body: Buffer.from(JSON.stringify(body)).toString('base64'),
      }).catch((err) => console.error('Fetch fulfill failed:', err.message));
    });

    const navigateAndMeasure = async (url, waitSelector, auth = false) => {
      await cdp.send('Page.navigate', { url: `${BASE_URL}/scratchpad` });
      await sleep(90);
      await cdp.eval(
        auth
          ? `localStorage.setItem('notes_auth_token','perf-token');localStorage.setItem('notes_user_data',${JSON.stringify(JSON.stringify(MOCK_USER))});`
          : `localStorage.removeItem('notes_auth_token');localStorage.removeItem('notes_user_data');`
      );
      await cdp.send('Page.navigate', { url: `${BASE_URL}${url}` });
      return cdp.eval(`new Promise((resolve) => {
        const poll = () => {
          if (document.querySelector(${JSON.stringify(waitSelector)})) {
            const nav = performance.getEntriesByType('navigation')[0];
            const fcp = performance.getEntriesByName('first-contentful-paint')[0];
            resolve({
              domMs: Math.round(nav ? nav.domContentLoadedEventEnd : performance.now()),
              fcpMs: Math.round(fcp ? fcp.startTime : performance.now()),
            });
          } else {
            requestAnimationFrame(poll);
          }
        };
        poll();
      })`);
    };

    const report = {
      environment: 'Headless desktop Chromium CDP throttling (not a physical mid-range phone)',
      trialsPerSurface: TRIALS,
      coldCacheThrottled4xSlow4G: {},
      interactive: {},
      viewports: {},
    };

    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: Math.floor((1.6 * 1024 * 1024) / 8),
      uploadThroughput: Math.floor((750 * 1024) / 8),
    });

    report.coldCacheThrottled4xSlow4G['/'] = await navigateAndMeasure('/', 'h1', false);
    report.coldCacheThrottled4xSlow4G['/scratchpad'] = await navigateAndMeasure('/scratchpad', 'input[aria-label="Quick jot input"]', false);
    report.coldCacheThrottled4xSlow4G['/dashboard'] = await navigateAndMeasure('/dashboard', 'button[aria-label="Quick add a note"]', true);
    report.coldCacheThrottled4xSlow4G['/insights'] = await navigateAndMeasure('/insights', 'h1', true);

    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

    for (const rate of [1, 4]) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      await navigateAndMeasure('/dashboard', 'button[aria-label="Quick add a note"]', true);
      await cdp.eval(`
        window.__perfEvents = { start: 0, focusAt: null };
        if (!window.__perfBound) {
          window.__perfBound = true;
          document.addEventListener('focusin', (e) => {
            if (e.target && e.target.tagName === 'INPUT') {
              window.__perfEvents.focusAt = performance.now();
            }
          }, true);
        }
      `);
      await sleep(120);

      const measureLoop = async (triggerExpr, expectedCheckExpr, closeExpr, settleMs) => {
        const times = [];
        let syncHits = 0;
        for (let i = 0; i < TRIALS; i += 1) {
          await cdp.eval(`(() => {
            if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
            window.__perfEvents.focusAt = null;
            window.__perfEvents.start = performance.now();
            ${triggerExpr}
            window.__perfEvents.sync = ${expectedCheckExpr};
          })()`);
          await sleep(settleMs);
          const sample = await cdp.eval(`({
            sync: window.__perfEvents.sync,
            ms: window.__perfEvents.focusAt ? window.__perfEvents.focusAt - window.__perfEvents.start : null,
          })`);
          if (sample.sync) syncHits += 1;
          if (sample.ms !== null) times.push(sample.ms);
          await cdp.eval(`(() => { ${closeExpr} })()`);
          await sleep(15);
        }
        return { ...computePercentiles(times), syncFocusRate: `${syncHits}/${TRIALS}` };
      };

      const settle = rate === 4 ? 100 : 30;
      const quickAddQ = await measureLoop(
        `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));`,
        `document.activeElement?.getAttribute('aria-label') === 'Quick note input'`,
        `document.querySelector('button[aria-label="Collapse quick add"]')?.click();`,
        settle
      );
      const quickAddButton = await measureLoop(
        `document.querySelector('button[aria-label="Quick add a note"]')?.click();`,
        `document.activeElement?.getAttribute('aria-label') === 'Quick note input'`,
        `document.querySelector('button[aria-label="Collapse quick add"]')?.click();`,
        settle
      );
      const commandPaletteCtrlK = await measureLoop(
        `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));`,
        `document.activeElement?.getAttribute('aria-label') === 'Command or search notes'`,
        `document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));`,
        rate === 4 ? 120 : 40
      );
      const newNoteTitle = await measureLoop(
        `const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.includes('New Note')); if (b) b.click();`,
        `document.activeElement?.getAttribute('placeholder') === 'Note title...'`,
        `const c = document.querySelector('button[aria-label="Close"]') || Array.from(document.querySelectorAll('button')).find(x => x.textContent === 'Cancel'); if (c) c.click();`,
        rate === 4 ? 120 : 40
      );

      await cdp.eval(`(() => {
        const br = Array.from(document.querySelectorAll('button[role="radio"]')).find(x => x.textContent.includes('Board'));
        if (br) br.click();
      })()`);
      await sleep(100);
      const boardColumnPlus = await measureLoop(
        `document.querySelector('button[aria-label*="Add note to"]')?.click();`,
        `document.activeElement?.getAttribute('aria-label') === 'Filter existing notes'`,
        `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));`,
        settle
      );

      report.interactive[`${rate}x`] = {
        quickAddQ,
        quickAddButton,
        commandPaletteCtrlK,
        newNoteTitle,
        boardColumnPlus,
      };
    }

    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    for (const width of [375, 768, 1440]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width <= 768 });
      await navigateAndMeasure('/dashboard', 'button[aria-label="Quick add a note"]', true);
      await sleep(100);
      report.viewports[`w${width}`] = await cdp.eval(`(() => {
        const pill = document.querySelector('button[aria-label="Quick add a note"]');
        const rect = pill ? pill.getBoundingClientRect() : null;
        return {
          overflowX: document.documentElement.scrollWidth > window.innerWidth,
          quickAddHeight: rect ? Math.round(rect.height) : 0,
        };
      })()`);
    }

    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (cdp) cdp.close();
    if (chrome) chrome.kill('SIGKILL');
    preview.kill('SIGKILL');
    await sleep(300);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch { /* Windows lock cleanup */ }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
