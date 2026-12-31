// Takes the README pictures from the running app (Windows, WebView2). Start the app first, with its own
// identifier so your places and settings stay out of the pictures, then run `node tools/capture_readme.mjs`:
//
//   $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=9223"
//   npx tauri dev --config tools/readme/tauri.conf.json -- -- -- "$PWD\tools\readme\Utrecht walk.kml"
//
// The window must be 1440 x 900 with dark mode on. For the tour picture, start the app again with
// "$PWD\tests\fixtures\tour.kml" instead and run `node tools/capture_readme.mjs tour`.
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'docs/pictures';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await fetch('http://127.0.0.1:9223/json').then((r) => r.json());
const page = list.find((t) => t.type === 'page' && t.url.startsWith('http://localhost'));
if (!page) throw new Error('No Orbis page on port 9223.');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) waiting.get(m.id)?.(m.result);
};
const send = (method, params = {}) =>
  new Promise((r) => {
    waiting.set(++id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
const js = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;

/** Finds a button by its text or aria-label and clicks (or double-clicks) it. */
async function press(label, scope = 'body', event = 'click') {
  const found = await js(`(() => {
    const b = [...document.querySelectorAll('${scope} button')].find((b) =>
      b.ariaLabel === ${JSON.stringify(label)} || b.textContent.trim().endsWith(${JSON.stringify(label)}));
    b?.dispatchEvent(new MouseEvent('${event}', { bubbles: true }));
    return !!b;
  })()`);
  if (!found) throw new Error(`No button "${label}" in ${scope}`);
  await sleep(500);
}
const closeBalloon = () => js(`document.querySelector('main .balloon-close')?.click()`);
const go = async (name, wait = 9000) => {
  await press(`View: ${name}`, '.tree', 'dblclick');
  await closeBalloon();
  await sleep(wait);
};
/** The part of the window that holds the globe. */
const box = () => js(`(() => { const r = document.querySelector('main').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
async function shot(name, clip) {
  const params = { format: 'jpeg', quality: 88 };
  if (clip) params.clip = { ...clip, scale: 1 };
  writeFileSync(`${OUT}/${name}.jpg`, Buffer.from((await send('Page.captureScreenshot', params)).data, 'base64'));
  console.log(`${OUT}/${name}.jpg`);
}
async function mouse(x, y) {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
  await sleep(700);
}
const key = async (name, code) => {
  for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: name, windowsVirtualKeyCode: code });
  await sleep(500);
};

/** Settings → Layout: float, rail or max (black and white). */
async function layout(value) {
  await press('Settings');
  await js(`(() => {
    const s = [...document.querySelectorAll('dialog select')].find((s) => [...s.options].some((o) => o.value === 'max'));
    s.value = '${value}';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await press('Close', 'dialog');
  await sleep(1000);
}

const shots = {
  /** The black and white design, from space. */
  async globe() {
    await layout('max');
    await go('Europe');
    await press('Zoom out');
    await sleep(3000);
    await shot('globe');
    await layout('float');
  },
  async window() {
    await go('Utrecht');
    await shot('window');
  },
  async kml() {
    await go('Utrecht');
    await shot('kml', await box());
  },
  async time() {
    await go('Utrecht');
    await press('Time slider', 'nav');
    await js(`document.querySelector('input[type=range]').focus()`);
    await key('Home', 36);
    await sleep(15000);
    await shot('time', await box());
    await press('Time slider', 'nav');
  },
  async buildings() {
    await go('Rotterdam', 15000);
    await shot('buildings', await box());
  },
  async mountains() {
    await go('Lauterbrunnen', 15000);
    await shot('mountains', await box());
  },
  async measure() {
    await go('Lauterbrunnen', 12000);
    const area = await box();
    await press('Ruler', 'nav');
    await press('Path', '.ruler');
    for (const [fx, fy] of [[0.2, 0.55], [0.45, 0.4], [0.62, 0.55]]) await mouse(area.x + fx * area.width, area.y + fy * area.height);
    await key('Enter', 13);
    await press('Elevation profile', '.ruler');
    await sleep(6000);
    await shot('measure', area);
    await key('Escape', 27);
  },
  /** The other layout, in light mode, with a placemark being edited. */
  async rail() {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
    await layout('rail');
    await go('Utrecht');
    await press('Park', '.tree');
    await press('Properties', '.places');
    await sleep(1000);
    await shot('rail');
    await press('Cancel', '.properties');
    await layout('float');
    await send('Emulation.setEmulatedMedia', { features: [] });
  },
  async tour() {
    await press('Play tour', '.tree');
    await sleep(9000);
    await shot('tour', await box());
    await key('Escape', 27);
  },
};

mkdirSync(OUT, { recursive: true });
// Every picture starts from the floating panels, whatever was last chosen.
await layout('float');
// The tour needs its own start: run the app with tests/fixtures/tour.kml only and ask for `tour`.
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(shots).filter((n) => n !== 'tour'))
  await shots[name]();
ws.close();
