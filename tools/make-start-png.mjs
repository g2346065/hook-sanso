// 「はじめよう」ページ（start.html）の「あそびかた」説明書を、PDFと同じ見た目（印刷用）でPNGにする。
// PDFと違い、説明書の中のダウンロードボタンも写す。
// 出力：pdf/hook-sanso-asobikata.png
// 使い方：サイトを http://127.0.0.1:8000 で開いた状態で（例：python -m http.server 8000 --bind 127.0.0.1）
//   node tools/make-start-png.mjs
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ = 'http://127.0.0.1:8000/start.html';
const PAD = 12;      // 画像の四方の白い余白（px）
const WIDTH = 733 + PAD * 2;   // 中身はA4（余白8mm）の印刷幅と同じ733px。PDFと同じ並びになる
const SCALE = 3;     // 3倍の解像度（約2200px幅）
const PORT = 9333;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'pdf', 'hook-sanso-asobikata.png');

const browser = [
  `${process.env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe`,
].find((p) => p && existsSync(p));
if (!browser) throw new Error('Edge か Chrome が見つかりません');

const proc = spawn(browser, [
  '--headless', '--disable-gpu', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'hook-sanso-png-'))}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl; }
  catch { await sleep(200); }
}
if (!wsUrl) throw new Error('ブラウザに接続できませんでした');

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const waiters = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
  } else if (m.method) {
    for (const w of waiters) if (w.method === m.method) w.resolve(m.params);
  }
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const n = ++id;
  pending.set(n, { resolve, reject });
  ws.send(JSON.stringify({ id: n, method, params, sessionId }));
});
const once = (method) => new Promise((resolve) => waiters.push({ method, resolve }));

try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s('Page.enable');
  await s('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: 1200, deviceScaleFactor: SCALE, mobile: false });
  await s('Emulation.setEmulatedMedia', { media: 'print' });
  const loaded = once('Page.loadEventFired');
  await s('Page.navigate', { url: URL_ });
  await loaded;
  await s('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
  // 画像には、説明書の中の［あそびかたをPDFでダウンロード］ボタンも写す（PDFには入れない）
  await s('Runtime.evaluate', { expression: `document.body.style.padding = '${PAD}px';
    document.head.insertAdjacentHTML('beforeend', '<style>.rulebook .start-pdf { display: flex !important; }</style>')` });
  await sleep(500);
  const { result } = await s('Runtime.evaluate', {
    expression: 'JSON.stringify((() => { const r = document.querySelector(".rulebook").getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })())',
  });
  const box = JSON.parse(result.value);
  const clip = { x: box.x - PAD, y: box.y - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2, scale: 1 };
  const shot = await s('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(`作りました: ${out}`);
} finally {
  ws.close();
  proc.kill();
}
