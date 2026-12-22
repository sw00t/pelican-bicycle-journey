/* The page around the print: margin notes, odometer, ruler, card, input, sound, saving a print.
   quality = canvas pixels per CSS pixel; plain screens start at up to 1.5, which gives the cut lines a smooth edge. */
(() => {
const $ = id => document.getElementById(id), ST = PB.stations, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('sheet'), box = $('print'), main = $('ride');
let ride, P, paused = calm, visible = true, last = 0, quality = Math.min(2, Math.max(Math.min(devicePixelRatio || 1, Math.sqrt(4.6e6 / (innerWidth * innerHeight))), Math.min(1.5, Math.sqrt(3.2e6 / (innerWidth * innerHeight))))), got = new Set(), shownLine = '', shownPace = '', paceAt = 0, placeId = '';

/* ---- the ruler and the card ---- */
$('route').innerHTML = `<li class="done" aria-hidden="true"></li><li class="bird" aria-hidden="true"></li>` + ST.map((s, i) => `<li class="stop" data-id="${s.id}" style="left:calc((100% - 48px)*${(s.at / PB.END).toFixed(4)})"><button id="go-${s.id}" aria-label="Ride to ${s.name}, ${s.dist}" title="${s.name}, ${s.dist}">${PB.stampSvg(s, i)}</button></li>`).join('');
$('boxes').innerHTML = ST.map((s, i) => `<li data-id="${s.id}"><h3>${s.name}</h3>${PB.stampSvg(s, i)}<span class="dist">${s.dist}</span><span class="vh">Stamped</span><p class="fact">${s.fact}</p></li>`).join('');
$('notes').innerHTML = PB.notes || ''; if (calm) document.querySelector('#notes li').textContent = 'Your device asks for less motion, so the prints hold still. Press Ride to set them moving.';
const each = (id, fn) => document.querySelectorAll(`[data-id="${id}"]`).forEach(fn);
const keep = () => { try { localStorage.setItem('pelican-card', JSON.stringify([...got])); } catch { } };
const stamp = (id, quiet) => { if (got.has(id)) return; got.add(id); const b = $('go-' + id); b.setAttribute('aria-label', b.title + ', stamped'); each(id, e => { e.classList.add('got'); if (!quiet) { e.classList.add('press'); setTimeout(() => e.classList.remove('press'), 500); } }); if (!quiet) { PB.audio?.isOn() && PB.audio.stamp(); keep(); } };

/* ---- layout ---- */
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n);
const ink = () => { const probe = (v, fb) => { const d = document.createElement('i'); d.style.color = v; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); const m = c.match(/[\d.]+/g); return m ? m.slice(0, 3).map(n => (/srgb/.test(c) ? +n : n / 255)) : fb; }; P.U.uPage.value.setRGB(...probe('var(--paper)', [.94, .92, .89])); P.U.uPageInk.value.setRGB(...probe('var(--ink)', [.1, .14, .2])); };
const fit = () => { const m = main.getBoundingClientRect(), r = box.getBoundingClientRect(); P.size(m.width, m.height, quality, { x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height }); ride.draw(); };      // a new size clears the sheet, so print again at once

/* ---- margin text ---- */
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const notes = () => {
  const u = ride.st.u, id = ride.st.b && ride.st.x >= .5 ? ride.st.b : ride.st.a, s = ST.find(q => q.id === id), m = 10 ** u;
  if (id !== placeId) { placeId = id; setText($('place'), s.name); document.querySelectorAll('.stop').forEach(e => e.classList.toggle('now', e.dataset.id === id)); const e = $('go-' + id).parentElement, R = $('ruler'); R.scrollTo({ left: e.offsetLeft - R.clientWidth / 2 + 24, behavior: calm ? 'auto' : 'smooth' }); try { history.replaceState(null, '', '#' + id); } catch { } }
  let line = s.lines[0][1]; for (const [from, t] of s.lines) if (u >= from) line = t; if (s.coda && ride.st.ended && ride.st.t - endAt > 11) line = s.coda;
  if (line !== shownLine) { shownLine = line; const el = $('line'); el.classList.add('off'); setTimeout(() => { el.textContent = shownLine; el.classList.remove('off'); }, calm ? 0 : 240); }
  const end = u >= PB.END - 1e-4, [n, w] = PB.distance(m); setText($('num'), n); setText($('unit'), w);
  const [u0, u1, d] = PB.span[id], v = end || paused ? 0 : Math.LN10 * (u1 - u0) / d * m;
  /* four times a second is as fast as anyone reads; every digit sits in a cell of its own so the line holds still */
  const now = performance.now(), pace = end ? 'Gear 27. There is no gear 28.' : `Gear ${ride.gear()} of 27, ${paused ? 'resting' : id === 'horizon' && ride.f.stop > .05 ? 'braking' : Math.max(1, Math.round(ride.st.cad * 60)) + ' rpm, ' + PB.speed(v)}`;
  if (pace !== shownPace && (end || paused || now - paceAt > 250)) { shownPace = pace; paceAt = now; $('pace').innerHTML = pace.replace(/\d/g, '<i>$&</i>'); }
  const k = u / PB.END; document.querySelector('.done').style.width = `calc((100% - 48px)*${k.toFixed(4)})`; document.querySelector('#route .bird').style.left = `calc((100% - 48px)*${k.toFixed(4)})`;
  if ($('home').hidden === end) { const f = document.activeElement, had = f === $('home') || f === $('up'); $('home').hidden = !end; $('up').hidden = end; if (had) $(end ? 'home' : 'up').focus({ preventScroll: true }); }
};

/* ---- the loop: lowers its own resolution if a phone cannot keep up ---- */
let seen = 0, sum = 0, before = 0, sharp = 0, held = false, tick = 0, was = 0, endAt = 0;
const frame = now => {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (paused || !visible || document.hidden) return;
  const dt = Math.min(.05, raw); ride.step(dt); ride.draw(); if (++tick % 4 === 0) notes(); if (tick > 45) ride.ahead(4);
  const s = ride.st; hear(); if (s.u > 13.5 && was <= 13.5 && s.goal == null) bell(); if (s.u > 15.2 && was <= 15.2 && s.goal == null) play('yawn'); was = s.u;
  for (const q of ST) if (!got.has(q.id) && (s.b || s.a) === q.id && s.u >= q.at && (!s.b || s.x > .5)) stamp(q.id);
  /* a step down that does not help (a display held at 30 frames a second) is taken back, once and for all.
     frames that also had sounds to make say nothing about the picture and are not counted */
  if (raw < .2 && !held && !PB.audio?.busy()) { sum += raw; if (++seen === 45) { const avg = sum / seen; sum = seen = 0;
    if (before && avg > before * .92) { quality = sharp; held = true; fit(); }
    else if (avg > .024 && quality > .7) { before = avg; sharp = quality; quality = Math.max(.7, quality * .8); fit(); }
    else before = 0; } }
};
const setPaused = v => { paused = v; $('pause').classList.toggle('on', v); setText($('pause'), v ? 'Ride' : 'Pause'); PB.audio?.rest?.(v); if (calm) { $('up').setAttribute('aria-label', v ? 'Next control' : 'Shift up one gear'); $('down').setAttribute('aria-label', v ? 'Last control' : 'Shift down one gear'); } if (ride) { ride.draw(); notes(); } };

const hear = () => { const s = ride.st; if (PB.audio?.isOn()) PB.audio.update(ride.f, s.a, s.b, s.x); };

/* ---- getting about ---- */
const still = id => { const s = ST.find(q => q.id === id); ride.still({ u: Math.min(PB.END, Math.max(s.at, PB.span[id][0] + .01)) }); hear(); stamp(id); notes(); };
const goto = id => { if (paused && calm) return still(id); if (paused) setPaused(false); ride.go(Math.min(PB.END, Math.max(ST.find(q => q.id === id).at - .06, PB.span[id][0] + .001))); };
const shift = n => { if (paused && calm) { const i = PB.order.indexOf(ride.st.a); return still(PB.order[Math.max(0, Math.min(11, i + n))]); } if (paused) setPaused(false); ride.shift(n); PB.audio?.isOn() && PB.audio.shift(n); };
const bell = () => { if (PB.audio?.isOn()) PB.audio.bell(); ride.bell(); };
const ring = () => { if (PB.audio && !PB.audio.isOn()) sound(); bell(); };          // a bell someone presses should be heard
const play = t => { ride.trick(t, t === 'ruffle' ? 1.6 : 2.8); PB.audio?.isOn() && PB.audio.trick(t); };
const sound = () => { const a = PB.audio; if (!a) return; a.isOn() ? a.off() : a.on(); const v = a.isOn(); if (v) hear(); $('sound').setAttribute('aria-pressed', v); };
const home = () => { if (paused && calm) return still('pier'); ride.home(); if (paused) setPaused(false); };

/* save the print with its margin, like one pulled from the block */
const save = async dl => {
  const w = 2400, h = 1500, m = 110, foot = 190, old = paused; paused = true; P.size(w, h, 1, { x: m, y: m, w: w - 2 * m, h: h - m - foot }); const g = ride.st, a0 = g.a, b0 = g.b; if (b0) { if (g.x >= .5) g.a = b0; g.b = null; } ride.draw();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, w, h); const s = ST.find(q => q.id === g.a), [n, un] = PB.distance(10 ** g.u);
  x.fillStyle = getComputedStyle(document.body).color; x.font = '800 58px "Kaisei Tokumin", serif'; x.fillText(s.name, m, h - foot + 88); x.font = '400 34px "Zen Kaku Gothic New", sans-serif'; x.fillText('A Pelican Riding a Bicycle', m, h - foot + 140); x.textAlign = 'right'; x.font = '800 58px "Kaisei Tokumin", serif'; x.fillText(`${n} ${un}`, w - m, h - foot + 88); x.font = '400 34px "Zen Kaku Gothic New", sans-serif'; x.fillText(`Gear ${ride.gear()} of 27`, w - m, h - foot + 140);
  g.a = a0; g.b = b0; paused = old; fit(); const blob = await new Promise(r => c.toBlob(r, 'image/png')); try { await dl.save({ filename: `pelican-${s.id}.png`, data: blob }); } catch { } };

/* ---- input ---- */
const input = () => {
  $('up').onclick = () => shift(1); $('down').onclick = () => shift(-1); $('bell').onclick = ring; $('pause').onclick = () => setPaused(!paused); $('sound').onclick = sound; $('home').onclick = home;
  $('route').onclick = e => { const b = e.target.closest('.stop'); if (b) goto(b.dataset.id); };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const onBtn = e.target.closest?.('button,a'), k = e.key, rest = k === ' ' && !onBtn && visible; if (e.repeat && /^(Arrow(Left|Right)|[bs ])$/i.test(k)) { if (k !== ' ' || rest) e.preventDefault(); return; } if (k === 'ArrowRight') shift(1); else if (k === 'ArrowLeft') shift(-1); else if (k === 'b' || k === 'B') ring(); else if (k === 's' || k === 'S') sound(); else if (rest) setPaused(!paused); else return; e.preventDefault(); });
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (PB.span[id] && id !== placeId) goto(id); });
  /* drag to look round; it eases back. a tap on the bird gets a reaction */
  let d = null, moved = 0, n = 0; const tricks = ['ruffle', 'gulp', 'yawn'], D = ride.st.drag, onBird = e => { const r = box.getBoundingClientRect(), m = main.getBoundingClientRect(), v = PB.kit.V(.2, 1.15, 0).project(P.cam), x = (v.x * .5 + .5) * m.width + m.left, y = (.5 - v.y * .5) * m.height + m.top, R = r.height / Math.max(3, P.dist * .5) * .8; return Math.hypot(e.clientX - x, e.clientY - y) < R; };
  box.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY }; moved = 0; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => { if (!d) { box.classList.toggle('bird', onBird(e)); return; } const dx = e.clientX - d.x, dy = e.clientY - d.y; moved += Math.abs(dx) + Math.abs(dy); d = { x: e.clientX, y: e.clientY }; D.x = Math.max(-1.1, Math.min(1.1, D.x - dx * .006)); D.y = Math.max(-.12, Math.min(.55, D.y + dy * .005)); if (paused) ride.draw(); });
  const up = e => { if (d && moved < 8 && e.type === 'pointerup' && onBird(e)) { const t = tricks[n++ % 3]; if (paused) { if (!calm) setPaused(false); } play(t); } d = null; }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  const ease = () => { requestAnimationFrame(ease); if (!d && !paused && (Math.abs(D.x) > .001 || Math.abs(D.y) > .001)) { D.x *= .975; D.y *= .975; } }; ease();
};

/* ---- first pull ---- */
const start = kept => {
  try { ride = PB.ride(canvas); } catch (e) { $('wait').textContent = 'This print needs WebGL 2, which this browser does not offer.'; document.querySelector('.tools').hidden = document.querySelector('.levers').hidden = true; $('ruler').inert = true; console.error(e); return; }
  P = ride.P; ink(); let saved = kept?.got; if (!saved) try { saved = JSON.parse(localStorage.getItem('pelican-card') || '[]'); } catch { } (saved || []).forEach(id => PB.span[id] && stamp(id, true));
  const id = location.hash.slice(1); if (kept?.u) ride.st.u = kept.u; else if (PB.span[id]) ride.st.u = Math.min(ST.find(q => q.id === id).at - .06, PB.span[id][1]); ride.st.u = Math.max(0, ride.st.u); ride.st.a = ride.stationAt(ride.st.u);
  ride.st.entered[ride.st.a] = ride.arrive(ride.st.a, ride.st.u); was = ride.st.u; ride.step(1 / 60); fit(); canvas.classList.add('on'); box.classList.add('inked'); if (calm) still(ride.st.a); else notes(); input(); setPaused(paused);
  new ResizeObserver(fit).observe(main); new ResizeObserver(fit).observe(box); new IntersectionObserver(e => { visible = e.at(-1).isIntersecting; }).observe(main);
  new MutationObserver(() => { ink(); if (paused) ride.draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { ink(); if (paused) ride.draw(); });
  document.fonts?.ready.then(fit); ride.on('end', () => { endAt = ride.st.t; }); last = performance.now(); requestAnimationFrame(frame);
  window.claude?.hot?.snapshot?.(() => ({ u: ride.st.u, got: [...got] }));
  window.claude?.use?.('downloads').then(dl => { if (dl) { $('save').hidden = false; $('save').onclick = () => save(dl); } }).catch(() => { });
  canvas.addEventListener('webglcontextrestored', () => { if (paused) ride.draw(); });
  window.__ride = ride;
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
