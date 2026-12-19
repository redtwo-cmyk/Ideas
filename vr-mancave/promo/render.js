// usage: node render.js out_dir [test|from-to] [w h]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = __dirname;
const types = { '.html': 'text/html', '.json': 'application/json', '.glb': 'model/gltf-binary', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const avg = fs.readFileSync(path.join(DIR, 'avg.rgb'));
// shots in plan coordinates: [start, end, eye0, eye1, tgt0, tgt1, hfov0, hfov1]
const S = [
  [0, 90, [16.8, 1.2, 14.6], [15.4, 1.0, 12.9], [12, 0.7, 9.5], [12, 0.75, 9.5], 58, 54],
  [90, 165, [20.4, 2.0, 6.0], [20.4, 2.0, 8.2], [23.5, 2.1, 6.8], [23.5, 2.1, 8.9], 66, 66],
  [165, 240, [19.6, 1.7, 13.3], [20.3, 1.5, 12.5], [22.85, 1.3, 12.1], [22.85, 1.36, 12.3], 76, 74],
  [240, 420, [9.4, 2.2, 9.5], [4.35, 1.15, 9.5], [0, 1.4, 9.5], [0, 1.4, 9.5], 82, 84],
  [420, 600, [4.35, 1.15, 9.5], [4.15, 1.15, 9.45], [0, 1.4, 9.8], [0, 1.5, 9.4], 84, 78],
  [600, 780, [5.5, 1.1, 6.3], [5.1, 1.1, 6.8], [0.5, 1.6, 10.2], [0.5, 1.65, 10.0], 70, 66],
  [780, 960, [5.9, 1.32, 10.2], [5.6, 1.3, 9.9], [0, 1.2, 9.3], [0, 1.1, 9.4], 68, 66],
  [960, 1200, [4.2, 1.15, 9.5], [2.6, 1.5, 9.5], [0, 1.5, 9.5], [0, 1.9, 9.5], 80, 68],
];
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function at(f) {
  const s = S.find(s => f >= s[0] && f < s[1]) || S[S.length - 1];
  const t = ease(Math.min(1, (f - s[0]) / (s[1] - s[0] - 1)));
  return [lerp(s[2], s[3], t), lerp(s[4], s[5], t), s[6] + (s[7] - s[6]) * t];
}
(async () => {
  const [out, range = 'test', w = 1920, h = 1080] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  let frames;
  if (range === 'test') frames = S.map(s => s[0] + 5).concat([1199]);
  else { const [a, b] = range.split('-').map(Number); frames = []; for (let f = a; f < b; f++) frames.push(f); }
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.on('console', m => console.log('console:', m.text()));
  p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.route('http://repo.local/**', r => {
    const f = decodeURIComponent(new URL(r.request().url()).pathname);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: types[path.extname(f)] || 'application/octet-stream' });
  });
  await p.goto(`http://repo.local${DIR}/promo.html?w=${w}&h=${h}`);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 900000 });
  console.log(await p.evaluate(() => window.info()));
  const simU = +(process.env.SIMU || 1);
  for (const f of frames) {
    const t0 = Date.now();
    const [eye, tgt, hfov] = at(f);
    const rgb = [avg[f * 3], avg[f * 3 + 1], avg[f * 3 + 2]];
    const url = `http://repo.local${DIR}/clip/${String(f + 1).padStart(5, '0')}.jpg`;
    await p.evaluate(a => window.frame(...a), [eye, tgt, hfov, url, rgb, simU]);
    await p.locator('canvas').screenshot({ path: path.join(out, `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 93 });
    if (range === 'test' || f % 50 === 0) console.log('frame', f, Date.now() - t0, 'ms');
  }
  await b.close();
})();
