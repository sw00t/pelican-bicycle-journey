/* The ride. u = log10(metres from the pier). Each gear is one power of ten. */
(() => {
const PB = window.PB, { T, V, clamp, lerp, ss, TAU, counted } = PB.kit;
const WHEEL_R = .33, RATIO = 48 / 18, SPEED = TAU * WHEEL_R * RATIO;      // 60 rpm in 48x18 = 5.5 m/s
const SHOT = { yaw: 12, pitch: 4, fov: 28, size: 3.2, wide: 2.9, at: [0, -.14], tx: .08, ty: .86, roll: 0 };
const ACT = { spread: 0, tilt: 0, lift: 0, g: 1, air: 1, rough: .15, stop: 0, look: null, lamp: 0, wet: 0, roll: 0, flutter: 0 };
const order = PB.order = ['pier', 'coast', 'rain', 'antipode', 'moon', 'saturn', 'voyager', 'dark', 'pillars', 'galaxy', 'web', 'horizon'];
const END = PB.END = 26.1981;
const span = { pier: [0, 3.2, 15], coast: [3.2, 5.3, 15], rain: [5.3, 6.9, 15], antipode: [6.9, 8, 18], moon: [8, 10.2, 16], saturn: [10.2, 12.9, 17], voyager: [12.9, 14.2, 16], dark: [14.2, 17.2, 17], pillars: [17.2, 20.2, 16], galaxy: [20.2, 22.9, 17], web: [22.9, 25.6, 16], horizon: [25.6, END, 14] };
PB.span = span;

PB.ride = (canvas, printEl) => {
  const P = PB.press(canvas), built = {}, blank = () => { const scene = new T.Scene(); scene.add(PB.kit.sky({ stops: [[0, '#e8e4d8'], [1, '#c8ccd0']] })); return { scene, update() { } }; };
  const world = id => api.blank ? api.blank : built[id] || (built[id] = (() => { const def = PB.worlds[id]; if (!def) return Object.assign(blank(), { def: { id } }); api.prepare(id, Infinity); const scene = new T.Scene(), r = counted(id, () => def.build(PB.kit, scene, prep[id]?.out)) || {}; return { scene, def, update: r.update || (() => { }) }; })());
  /* heavy sums live in an optional generator def.prep(k), run here a few milliseconds at a time; its result reaches build as the third argument */
  const prep = {}; let shy = 0;
  const prepare = (id, ms) => { const d = PB.worlds[id]; if (built[id] || !d?.prep) return true; const q = prep[id] = prep[id] || { gen: d.prep(PB.kit) }, t = performance.now(); while (!q.done) { const r = counted(id, () => q.gen.next()); if (r.done) { q.done = true; q.out = r.value; } else if (performance.now() - t > ms) return false; } return true; };
  /* the rider */
  const hero = new T.Scene(), rig = new T.Group(); hero.add(rig); PB.heroMode = true;
  const bike = PB.bike ? counted('rider', () => PB.bike(PB.kit)) : null; if (bike) rig.add(bike.group);
  const bird = PB.pelican ? counted('rider', () => PB.pelican(PB.kit, bike)) : null; if (bird) rig.add(bird.group); PB.heroMode = false;

  const st = { u: 0, t: 0, s: 0, crank: 0, cad: 1, push: 0, a: 'pier', b: null, x: 0, dur: 2.7, goal: null, drag: { x: 0, y: 0 }, hold: false, ended: false, entered: {} };
  const f = {}, api = { st, f, P, world, bike, bird, hero, rig, listeners: {}, prepare };
  const emit = (k, v) => (api.listeners[k] || []).forEach(fn => fn(v)); api.on = (k, fn) => (api.listeners[k] = api.listeners[k] || []).push(fn);
  const at = api.stationAt = u => order.find(id => u < span[id][1]) || 'horizon';
  /* the print being left keeps the picture it had when she was called on from it (out). So does the one coming in (held), once she has been called back from it */
  const prog = (id, q = st) => id === q.a && q.out != null && (q.b || at(q.goal ?? q.u) !== id) ? q.out : q.b && id === q.b && q.held != null ? q.held : clamp((q.u - span[id][0]) / (span[id][1] - span[id][0]));
  const act = id => { const d = local(id).def; return Object.assign({}, ACT, d.act ? d.act(prog(id), f) : {}); };
  const shot = (id, p) => { const d = world(id).def, r = P.S ? 1 : P.rect.w / P.rect.h; return Object.assign({}, SHOT, d.shot ? d.shot(p, r) : {}); };
  const mix = (A, B, t) => { const o = {}; for (const k in A) { const a = A[k], b = B[k]; o[k] = typeof a === 'number' && typeof b === 'number' ? lerp(a, b, t) : Array.isArray(a) && Array.isArray(b) ? a.map((v, i) => lerp(v, b[i], t)) : t < .5 ? a : b; } return o; };

  const smooth = x => x * x * x * (x * (x * 6 - 15) + 10);
  const callBack = u => { if (st.b && at(u) !== st.b && u < st.u) st.held ??= prog(st.b); };
  api.go = u => { u = clamp(u, 0, END); callBack(u); st.goal = u; };                       // ride quickly to u
  api.shift = n => { const base = st.goal ?? st.u, g = Math.floor(base + 1e-6) + n; st.push = 1; api.go(clamp(g + 1e-4, 0, END)); emit('shift', n); };
  /* carve the coming blocks while this one is on the press: one small step per call, in riding order */
  api.ahead = ms => {
    if (st.b || shy-- > 0) return; const i = order.indexOf(st.a), id = order.map((_, n) => order[(i + n) % 12]).find(q => !built[q]);
    if (!id) { shy = 1e9; return; } if (!prepare(id, ms)) return;
    const w = world(id); shy = 20; P.R.compileAsync?.(w.scene, P.cam).catch(() => { });
  };
  /* the road under the ride q for dt seconds. Used by the ride itself, and to look ahead */
  const halt = (id, q) => PB.worlds[id]?.act?.(prog(id, q), f).stop || 0;
  const move = (q, dt) => {
    q.t += dt; q.push = Math.max(0, q.push - dt * .8);
    const [u0, u1, dur] = span[q.b || q.a];
    if (q.goal != null) { const d = q.goal - q.u, v = Math.max(1.6, Math.abs(d) * 1.4) * dt; if (Math.abs(d) <= v) { q.u = q.goal; q.goal = null; } else q.u += Math.sign(d) * v; }
    else if (!q.hold) q.u = Math.min(END, q.u + (u1 - u0) / dur * dt * (q.b ? lerp(.25, 1, ss(.35, .65, q.x)) : 1));
    const want = at(q.goal ?? q.u); if (!q.b && want === q.a) q.out = prog(q.a, q);
    if (!q.b && want !== q.a) { q.out ??= prog(q.a, q); q.b = want; q.x = 0; }
    if (q.b) { q.x += dt / (q.goal != null ? 1.6 : q.dur); if (q.x >= 1) { q.out = prog(q.b, q); if (q.held != null && want === q.b) q.u = lerp(span[q.b][0], span[q.b][1], q.held); q.held = null; q.a = q.b; q.b = null; q.x = 0; } }
    const A = halt(q.a, q), stop = q.b ? lerp(A, halt(q.b, q), ss(.3, .7, q.x)) : A;
    q.cad += ((1 + q.push * .5) * (1 - stop) - q.cad) * Math.min(1, dt * 2.2); if (stop > .99 && q.cad < .02) q.cad = 0;
    q.crank += q.cad * TAU * dt; q.s += q.cad * SPEED * dt;
  };
  /* The plain ride, from the pier to the end without a shift: u and s at every sixtieth of a second, and where and when it enters each station.
     Every print takes its scroll and its clock from it, so a station looks the same however one gets there */
  const plain = { u: [], s: [], in: { pier: { s: 0, t: 0 } } };
  for (const q = { ...st }; ;) { const s = q.s; plain.u.push(q.u); plain.s.push(s); if (q.u >= END) break; move(q, 1 / 60); if (q.b) plain.in[q.b] ??= { s, t: q.t }; }
  const plainAt = u => { let a = 0, b = plain.u.length - 1; while (b - a > 1) { const m = a + b >> 1; if (plain.u[m] <= u) a = m; else b = m; } const x = clamp((u - plain.u[a]) / (plain.u[b] - plain.u[a])); return { s: lerp(plain.s[a], plain.s[b], x), t: (a + x) / 60 }; };
  /* st.entered[id]: when and where she would have come in, for the picture at u to be the one the plain ride has there */
  api.arrive = (id, u, q = st) => { const p = plainAt(u), e = plain.in[id]; return { s: q.s - p.s + e.s, t: q.t - p.t + e.t }; };
  /* the same while a crossing begins: look ahead to where it will have ended, and the legs have calmed down */
  const enter = id => { const q = { ...st }; for (let i = 0; i < 1200 && (q.b || q.goal != null); i++) move(q, 1 / 60); q.s += SPEED * (q.push * q.push * .3125 + (q.cad - 1) / 2.2); return api.arrive(id, q.u, q); };
  /* f as the print of one station knows it: metres and seconds since she came in (ls, lt) and since the pier (s, t) */
  const local = id => { const e = st.entered[id] || plain.in.pier, p = plain.in[id], w = world(id); f.ls = st.s - e.s; f.lt = st.t - e.t; w.s = PB.kit.G.uS.value = f.s = p.s + f.ls; w.t = PB.kit.G.uT.value = f.t = p.t + f.lt; return w; };
  api.home = () => { st.ended = false; if ((st.b || st.a) === 'pier') return api.go(0); callBack(0); st.goal = null; st.u = 0; };
  api.gear = () => Math.min(27, Math.floor(st.u + 1e-9) + 1);

  api.step = dt => {
    const { a, b } = st; move(st, dt);
    if (st.b && !b) { st.entered[st.b] = enter(st.b); emit('leave', a); } else if (b && !st.b) emit('station', st.a);
    if (st.u >= END && !st.ended) { st.ended = true; emit('end'); } if (st.u < END - .01) st.ended = false;
    pose(dt, mood());
  };
  const mood = () => { const A = act(st.a); return st.b ? mix(A, act(st.b), ss(.3, .7, st.x)) : A; };

  const pose = (dt, K) => {
    Object.assign(f, K, { dt, t: st.t, s: st.s, u: st.u, crank: st.crank, wheel: st.s / WHEEL_R, cad: st.cad, v: st.cad * SPEED, push: st.push });
    /* road buzz under each wheel */
    const b = x => (PB.kit.n1(x * 1.7) - .5) * .05 + (PB.kit.n1(x * 6.1 + 40) - .5) * .018; const r = f.rough * Math.min(1, st.cad * 1.2), yf = b(st.s + .56) * r, yr = b(st.s - .46) * r;
    f.bump = (yf + yr) / 2; f.pitch = Math.atan2(yf - yr, 1.02) + f.tilt; f.sway = Math.sin(st.crank) * .018 * Math.min(1.4, st.cad); f.steer = (PB.kit.n1(st.s * .22 + 9) - .5) * .10 - f.sway * .9;
    if (st.trick) { st.trick.t += dt / st.trick.dur; if (st.trick.t >= 1) st.trick = null; } f.trick = st.trick || null; st.ring = Math.max(0, (st.ring || 0) - dt * 1.6); f.ring = st.ring;
    rig.position.set(0, f.bump + f.lift, 0); rig.rotation.set(f.sway + f.roll, 0, f.pitch);
    f.lookV = f.look ? V(...f.look) : null;
    if (bike) bike.update(f); if (bird) bird.update(f);
    P.U.uBoil.value = Math.floor(st.t * 7) % 5;
  };

  api.draw = () => {
    const A = world(st.a), B = st.b ? world(st.b) : null, pa = prog(st.a), pb = B ? prog(st.b) : 0, r = P.rect;
    const q = B ? mix(shot(st.a, pa), shot(st.b, pb), smooth(st.x)) : shot(st.a, pa);
    P.aim(q, st.drag); f.cam = P.cam; f.asp = r.w / r.h;
    local(st.a); A.update(f, pa); P.set(0, A.def); if (B) { local(st.b); B.update(f, pb); P.set(1, B.def); } f.s = st.s; f.t = st.t;
    let gap = null; if (B) { const gw = Math.max(34, Math.min(r.w, r.h * 1.6) * .16), e = st.x, x0 = lerp(r.x + r.w + 4, r.x - gw - 4, lerp(e, ss(0, 1, e), .25)); gap = { x0, x1: x0 + gw }; }
    api.gap = gap; const on = d => d.shadow !== null; P.draw(A, B, gap, hero, [on(A.def), B ? on(B.def) : false], st);
  };
  /* one-off performances: ruffle, yawn, gulp; and the bell */
  api.trick = (id, dur = 2.4) => { if (!st.trick) st.trick = { id, t: 0, dur }; }; api.bell = () => { st.ring = 1; emit('bell'); };
  /* a single deterministic frame, for proofs and for reduced motion: what the plain ride shows at u. s and t, if given, are metres and seconds since she entered the station */
  api.still = o => {
    api.blank = o.blank ? Object.assign(blank(), { def: { id: 'blank', shadow: '#b9b4ae', light: { dir: [.55, .75, .5], shade: '#a9a4c4' } } }) : null;
    st.u = o.u ?? 0; st.a = at(st.u); st.b = null; st.x = 0; st.goal = st.out = st.held = null; st.entered = {}; st.crank = o.crank ?? 1.1; st.cad = o.cad ?? 1; st.drag.x = (o.yaw || 0) * Math.PI / 180; st.drag.y = (o.pitch || 0) * Math.PI / 180;
    const p = plainAt(st.u), e = plain.in[st.a], n = o.settle ?? 40; st.s = o.s ?? p.s - e.s; st.t = o.t ?? p.t - e.t;
    st.trick = o.trick ? { id: o.trick, t: o.tt ?? .5, dur: 1e9 } : null; st.ring = o.ring || 0;
    if (o.gap != null) { st.b = order[Math.min(11, order.indexOf(st.a) + 1)]; st.x = o.gap; st.entered[st.b] = { s: st.s, t: st.t }; }
    const K = Object.assign(mood(), o.act); if (K.stop > .99) st.cad = 0;
    if (P.rect.h > 1) { const r = P.rect; P.aim(shot(st.a, prog(st.a)), st.drag); f.cam = P.cam; f.asp = r.w / r.h; }     // the wings are set by the camera, so aim it first
    st.t -= n / 60; st.s -= st.cad * SPEED * n / 60; for (let i = 0; i < n; i++) { st.t += 1 / 60; st.crank += st.cad * TAU / 60; st.s += st.cad * SPEED / 60; pose(1 / 60, K); }
    if (o.shot) { const d = world(st.a).def, old = d.shot; d.shot = (p, r) => Object.assign(old ? old(p, r) : {}, o.shot); api.draw(); d.shot = old; } else api.draw();
  };
  return api;
};
})();
