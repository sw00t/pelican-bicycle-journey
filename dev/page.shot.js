/* node dev/page.shot.js out.png [--w 1280 --h 760 --theme dark --hash moon --wait 2500 --full 1 --dpr 1 --eval "js"] the real page, served locally */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const A = process.argv.slice(2), o = {}; for (let i = 1; i < A.length; i += 2) o[A[i].slice(2)] = A[i + 1]; const root = path.join(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.css') ? 'text/css' : 'text/javascript' }); r.end(d || ''); }); }).listen(0);
  const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined });
  const cx = await b.newContext({ viewport: { width: +(o.w || 1280), height: +(o.h || 760) }, deviceScaleFactor: +(o.dpr || 1), colorScheme: o.theme || 'light', reducedMotion: o.calm ? 'reduce' : 'no-preference' }), pg = await cx.newPage();
  await pg.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: path.join(__dirname, 'three/build/three.min.js'), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  pg.on('console', m => { if (/error/.test(m.type())) console.log('[console]', m.text().slice(0, 400)); }); pg.on('pageerror', e => console.log('[pageerror]', e.stack.slice(0, 600)));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/${o.hash ? '#' + o.hash : ''}`); await pg.waitForTimeout(+(o.wait || 3000)); if (o.eval) { console.log(JSON.stringify(await pg.evaluate(o.eval))); await pg.waitForTimeout(+(o.after || 800)); }
  await pg.screenshot({ path: A[0], fullPage: !!o.full }); console.log(A[0], await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, u: window.__ride?.st.u, fonts: [...document.fonts].filter(f => f.status === 'loaded').length }))); await b.close(); srv.close();
})();
