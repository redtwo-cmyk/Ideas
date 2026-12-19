// usage: node render.js out_dir [test|from-to] [w h]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = __dirname;
const types = { '.html': 'text/html', '.json': 'application/json', '.glb': 'model/gltf-binary', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const avg = fs.readFileSync(path.join(DIR, 'avg.rgb'));
// shots in plan coordinates: [start, end, eye0, eye1, tgt0, tgt1, hfov0, hfov1]
const S = [
  [0, 150, [20.2, 5.0, 15.0], [19.2, 4.5, 13.8], [4, 1.2, 9.5], [5, 1.0, 9.5], 88, 84],
  [150, 330, [16.6, 0.35, 13.2], [16.6, 0.35, 6.4], [8, 0.9, 9.8], [8, 0.9, 9.2], 70, 70],
  [330, 480, [16.4, 1.3, 13.2], [16.6, 1.1, 7.4], [12, 0.8, 9.5], [12, 0.8, 9.5], 60, 58],
  [480, 660, [19.3, 1.8, 13.8], [20.3, 1.5, 12.45], [22.85, 1.3, 12.0], [22.85, 1.36, 12.3], 78, 74],
  [660, 810, [22.4, 1.7, 15.4], [21.2, 1.45, 16.2], [4, 1.3, 9.5], [4, 1.2, 9.5], 80, 78],
  [810, 960, [6.6, 5.4, 5.4], [4.8, 5.4, 5.6], [2.6, 0.6, 10.6], [2.6, 0.6, 10.2], 80, 78],
  [960, 1200, [9.5, 0.5, 7.4], [7.0, 1.25, 8.8], [0.5, 1.4, 9.5], [0.5, 1.6, 9.5], 76, 64],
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
  if (range === 'test') frames = S.flatMap(s => [s[0] + 2, s[1] - 2]);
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
