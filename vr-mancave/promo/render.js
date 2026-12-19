// usage: node render.js out_dir [test|from-to] [w h]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = __dirname;
const types = { '.html': 'text/html', '.json': 'application/json', '.glb': 'model/gltf-binary', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const avg = fs.readFileSync(path.join(DIR, 'avg.rgb'));
// shots in plan coordinates: [start, end, eye0, eye1, tgt0, tgt1, hfov0, hfov1]
const S = [
  [0, 270, [17.8, 1.3, 15.6], [15.0, 0.95, 12.5], [12, 0.7, 9.5], [12, 0.75, 9.5], 60, 52],
  [270, 510, [20.4, 2.0, 5.4], [20.4, 2.0, 10.6], [23.5, 2.1, 6.2], [23.5, 2.1, 9.9], 72, 72],
  [510, 750, [19.3, 1.8, 13.8], [20.3, 1.5, 12.45], [22.85, 1.3, 12.0], [22.85, 1.36, 12.3], 78, 74],
  [750, 1200, [9.6, 2.2, 9.5], [2.9, 1.65, 9.5], [0, 1.6, 9.5], [0, 1.9, 9.5], 84, 70],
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
  if (range === 'test') frames = S.map(s => Math.round((s[0] + s[1]) / 2)).concat([0, 1199]);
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
