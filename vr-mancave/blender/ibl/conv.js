// node conv.js in.hdr out.env [cube size]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const [inp, out, size] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const p = await b.newPage();
  p.on('console', m => console.log('page:', m.text()));
  p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.goto('file://' + path.resolve(__dirname, 'conv.html'));
  const res = await p.evaluate(([u, s]) => window.convert(u, s), ['file://' + path.resolve(inp), parseInt(size || '256')]);
  fs.writeFileSync(out, Buffer.from(res, 'base64'));
  console.log('wrote', out, fs.statSync(out).size);
  await b.close();
})();
