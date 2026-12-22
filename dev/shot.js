/* node dev/shot.js out.png --u 1.2 [--w 960 --h 540] [--yaw 0 --pitch 0] [--gap .5] [--act '{"spread":1}'] [--shot '{"size":2}'] [--t 4 --s 40 --crank 1.1]
   Many frames in one go, tiled:  --sheet '[{"u":0.5},{"u":2,"crank":2}]' --cols 3
   --js file.js  loads your variant of a script in place of the one with the same name in js/ (for A/B work) */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const A = process.argv.slice(2), out = A[0], o = {}; for (let i = 1; i < A.length; i += 2) o[A[i].slice(2)] = A[i + 1];
const root = path.join(__dirname, '..'), num = k => o[k] != null ? +o[k] : undefined, J = k => o[k] ? JSON.parse(o[k]) : undefined;
(async () => {
  const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); let file = p; if (o.js && path.basename(p) === path.basename(o.js)) file = path.resolve(o.js); fs.readFile(file, (e, d) => { if (e) { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end('/* missing */'); } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : 'text/javascript' }); r.end(d); }); }).listen(0);
  const port = srv.address().port, b = await chromium.launch(), w = +(o.w || 960), h = +(o.h || 540), pg = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  let bad = 0; pg.on('console', m => { const t = m.text(); if (/deprecat|GPU stall|build\/three/i.test(t)) return; if (m.type() === 'error' || m.type() === 'warning') { bad++; if (bad < 12) console.log('[' + m.type() + ']', /Shader Error/.test(t) ? t.split('\n').filter(l => /ERROR:|^>/.test(l)).join('\n').slice(0, 1200) : t.slice(0, 600)); } }); pg.on('pageerror', e => { bad++; console.log('[pageerror]', e.stack.slice(0, 800)); });
  await pg.goto(`http://127.0.0.1:${port}/dev/bench.html`); await pg.evaluate(m => boot(m), num('margin') ?? 24);
  const base = { u: num('u'), yaw: num('yaw'), pitch: num('pitch'), gap: num('gap'), t: num('t'), s: num('s'), crank: num('crank'), cad: num('cad'), act: J('act'), shot: J('shot'), blank: o.blank ? 1 : 0, trick: o.trick, tt: num('tt') }, list = J('sheet') || [base], cols = +(o.cols || Math.ceil(Math.sqrt(list.length))), rows = Math.ceil(list.length / cols);
  const t0 = Date.now(), url = await pg.evaluate(async ({ list, base, cols, rows, w, h }) => { const c = document.getElementById('c'), k = document.createElement('canvas'); k.width = w * cols; k.height = h * rows; const x = k.getContext('2d'); list.forEach((q, i) => { ride.still(Object.assign({}, base, q)); x.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h, w, h); }); return k.toDataURL('image/png'); }, { list, base, cols, rows, w, h });
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); const inf = await pg.evaluate(() => ({ calls: ride.P.R.info.render.calls, tris: ride.P.R.info.render.triangles })); console.log(out, `${list.length} frame(s) ${Date.now() - t0}ms`, `draw calls ${inf.calls}, triangles ${inf.tris}`, bad ? bad + ' problems' : 'clean');
  await b.close(); srv.close();
})();
