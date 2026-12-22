/* The sound of the ride. No recordings: everything is worked out in code.

   ONE TUNE, TEN TIMES BIGGER. Five notes: D A B F# E. At the pier a bicycle bell plays them in
   three seconds. The bass plays the same five, one note to a print: twice over, and then home to D.
   ONE PARTIAL TO A GEAR. Every chord is one root and its harmonics, in pure whole number ratios. Gear n
   opens partial n, so the chord grows higher and stranger with distance, and always fuses. The tune itself
   is partials 16 24 27 20 18: not until the last gear, the 27th, is all of it in the chord.
   THE MACHINE stays small, dry and close from the first print to the last. It is the measure of everything else.
   THE PLACE, surf and wind and rain, is there as long as there is air. After that the machine is heard
   through its own steel.

   js/voices.js makes the instruments, this file plays them. Nothing runs by the clock: the music looks at
   where the ride is (f.u, f.lift, f.spread, f.stop), so that it can be paused, jumped and ridden backwards.
   PB.audio is at the bottom. engine(ctx, out) can also be run on an OfflineAudioContext. */
(() => {
const PB = window.PB = window.PB || {}, { rng, clamp, lerp, ss, n1, h1, TAU } = PB.kit, V = PB.voices, { slices, fft } = V.tools;

/* ====================================================================
   1. The workshop: the sounds of the machine and of the place. They are
   generators, so that the work can be cut into slices between frames.
   ==================================================================== */

/* fn(i) for each of n small things */
function* many(n, size, fn) { yield* slices(n, size, (a, b) => { for (let i = a; i < b; i++) fn(i); }); }

/* a seamless stereo loop of noise with the given spectrum: mag(hz) */
function* noise(n, rate, seed, mag) {
  const re = new Float32Array(n), im = new Float32Array(n), r = rng(seed);
  yield* slices(n / 2, 8192, (from, to) => { for (let k = Math.max(1, from); k < to; k++) { const m = mag(k * rate / n); if (m < 1e-5) continue; const a = r() * TAU, b = r() * TAU; re[k] = m * Math.cos(a); im[k] = m * Math.sin(a); re[n - k] = m * Math.cos(b); im[n - k] = m * Math.sin(b); } });
  yield* fft(re, im); level(re, .2); yield; level(im, .2); yield; return [re, im];
}
/* a smooth hump on a log frequency scale, for drawing spectra */
const hump = (f, f0, octaves) => Math.exp(-((Math.log2(f / f0) / octaves) ** 2));

/* scale to a given RMS */
const level = (o, rms) => { let s = 0; for (const v of o) s += v * v; const g = rms / Math.sqrt(s / o.length || 1); for (let i = 0; i < o.length; i++) o[i] *= g; return o; };
/* scale to a given peak, and close the end gently */
const peakOf = o => { let p = 0; for (let i = 0; i < o.length; i++) { const a = Math.abs(o[i]); if (a > p) p = a; } return p; };
const finish = (o, peak, tail = .1) => { const g = peak / (peakOf(o) || 1), n = o.length, t = Math.floor(n * tail); for (let i = 0; i < n; i++) o[i] *= g; for (let i = n - t; i < n; i++) { const x = (n - i) / t; o[i] *= x * x * (3 - 2 * x); } return o; };

/* small sounds, added into an array at time `at`; they wrap round so that loops stay seamless */
const ring = (o, R, at, f, t60, amp) => {                       // a struck thing: one decaying sine
  const n = Math.floor(t60 * 1.1 * R), r = 10 ** (-3 / (t60 * R)), w = TAU * f / R, c = 2 * r * Math.cos(w); let i = Math.floor(at * R), y1 = 0, y2 = -amp * Math.sin(w) / r;
  for (let k = 0; k < n; k++) { const y = c * y1 - r * r * y2; o[(i + k) % o.length] += y; y2 = y1; y1 = y; }
};
const glide = (o, R, at, f0, f1, dur, amp, skew = .25) => {      // a sine that slides: drops, bubbles, thumps
  const n = Math.floor(dur * R), i = Math.floor(at * R); let ph = 0;
  for (let k = 0; k < n; k++) { const x = k / n, e = x < skew ? Math.sin(x / skew * Math.PI / 2) ** 2 : Math.cos((x - skew) / (1 - skew) * Math.PI / 2) ** 2; ph += TAU * f0 * (f1 / f0) ** x / R; o[(i + k) % o.length] += amp * e * Math.sin(ph); }
};
const puff = (o, R, at, dur, lo, hi, amp, rise, r) => {          // a burst of noise between two frequencies
  const n = Math.floor(dur * R), i = Math.floor(at * R), a = 1 - Math.exp(-TAU * hi / R), b = 1 - Math.exp(-TAU * lo / R); let x1 = 0, x2 = 0, l = 0;
  for (let k = 0; k < n; k++) { const x = k / n, e = x < rise ? x / rise : (1 - (x - rise) / (1 - rise)) ** 2.2; x1 += a * (r() * 2 - 1 - x1); x2 += a * (x1 - x2); l += b * (x2 - l); o[(i + k) % o.length] += amp * e * (x2 - l); }
};

/* Everything on the shelf. Each recipe returns its channels; `half` means it is kept at half the
   sample rate and `low` at a quarter of it (nothing in it is high enough to need more), `loop` that it runs for ever. */
const LOOP = 1 << 17, SPEED = TAU * .33 * 48 / 18;
const SHELF = {
  /* ---- the machine ---- */
  tick: { *make(R) { const o = new Float32Array(R * .03 | 0), r = rng(3); ring(o, R, 0, 3350, .011, .5); ring(o, R, 0, 5400, .006, .4); ring(o, R, .0004, 1480, .015, .35); ring(o, R, 0, 290, .02, .16); puff(o, R, 0, .003, 1500, 9000, .8, .1, r); return [finish(o, .5)]; } },
  stroke: { *make(R, k) {                                       // a leg, not a drum: cloth, hub and saddle leather. four of them, all different
    const o = new Float32Array(R * .36 | 0), r = rng(5 + k * 11); puff(o, R, 0, .30 + .05 * r(), 90, 300, 2.4, .30 + .1 * r(), r); puff(o, R, .02, .26, 60, 150, 2.2, .4, r); puff(o, R, .05 + .03 * r(), .16, 300, 1300, .22, .45, r);
    if (k > 1) for (let i = 0; i < 9; i++) ring(o, R, .06 + i * (.008 + .001 * k) + r() * .002, 520 + 60 * k + 14 * i, .014, .05 * Math.sin(Math.PI * (i + .5) / 9)); return [finish(o, .7)]; } },
  clunk: { *make(R) {                                           // lever, chain across the teeth, home
    const o = new Float32Array(R * .5 | 0), r = rng(6); ring(o, R, 0, 2750, .012, .30); ring(o, R, 0, 1230, .02, .22); puff(o, R, 0, .006, 900, 7000, .5, .1, r);
    for (let i = 0; i < 4; i++) { const t = .062 + i * .021 + r() * .004, a = .16 + i * .06; ring(o, R, t, 1900 + r() * 900, .016, a); ring(o, R, t, 3900 + r() * 600, .008, a * .7); }
    const t = .152; ring(o, R, t, 196, .11, .55); ring(o, R, t, 415, .07, .42); ring(o, R, t, 968, .045, .34); ring(o, R, t, 2210, .03, .22); puff(o, R, t, .02, 300, 5000, .9, .05, r); return [finish(o, .7)]; } },
  chain: { half: 1, loop: 1, *make(R) {                         // 48 links a turn, and no two alike
    const [o] = yield* noise(LOOP, R, 11, f => .5 * hump(f, 1500, .9)), r = rng(12), T = LOOP / R, n = Math.round(48 * T); level(o, .02);
    yield* many(n, 60, i => { const t = i * T / n, a = .5 + .5 * r(); ring(o, R, t, 2300 + r() * 1300, .010, .11 * a); ring(o, R, t + .003, 3800 + r() * 900, .006, .06 * a); ring(o, R, t, 205 + r() * 30, .03, .085 * (.4 + .6 * r())); });
    return [level(o, .1)]; } },
  /* ---- what the tyres run on ---- */
  wood: { half: 1, loop: 1, *make(R) {                          // boards .24 m wide: 23 a second at cruising speed
    const [o] = yield* noise(LOOP, R, 21, f => hump(f, 170, .9) + .10 * hump(f, 900, 1.1)), r = rng(22), T = LOOP / R, n = Math.round(T * SPEED / .24), pitch = Array.from({ length: 41 }, () => 150 + 190 * r()); level(o, .022);
    yield* many(n, 30, i => { for (const [late, amp] of [[0, 1], [1.02 / SPEED, .8]]) { const t = i * T / n + late, a = amp * (.35 + .65 * r()); ring(o, R, t, pitch[i % 41], .05, .11 * a); ring(o, R, t, pitch[i % 41] * 2.71, .028, .06 * a); if (r() < .3) puff(o, R, t, .012, 500, 2600, .12 * a, .1, r); } });
    return [level(o, .1)]; } },
  road: { half: 1, loop: 1, *make(R) {
    const [o] = yield* noise(LOOP, R, 23, f => hump(f, 1250, 1.05) + .55 * hump(f, 190, .8)), r = rng(24), T = LOOP / R; level(o, .1);
    yield* many(260, 90, () => ring(o, R, r() * T, 700 + 2600 * r() * r(), .008 + .01 * r(), .16 * r() ** 3)); return [level(o, .1)]; } },
  wet: { half: 1, loop: 1, *make(R) {                           // a long hiss with spray in it, wet boards under it
    const [o] = yield* noise(LOOP, R, 25, f => hump(f, 4300, .95) + .35 * hump(f, 700, 1) + .5 * hump(f, 170, .7)), r = rng(26), T = LOOP / R; level(o, .1);
    yield* many(420, 60, () => { const f = 1400 + 3800 * r(); glide(o, R, r() * T, f, f * 1.3, .006 + .014 * r(), .20 * r() ** 2.5); }); return [level(o, .1)]; } },
  snow: { half: 1, loop: 1, *make(R) {                          // crystals giving way, and now and then a squeak
    const [o] = yield* noise(LOOP, R, 27, f => hump(f, 700, 1.3)), r = rng(28), T = LOOP / R; level(o, .03);
    yield* many(900, 120, () => puff(o, R, r() * T, .010 + .02 * r(), 500, 1500 + 2400 * r(), .06 + .28 * r() ** 2, .4, r));
    yield* many(26, 6, i => { const t = (i + .7 * r()) * T / 26, len = .07 + .10 * r(), f = 820 + 620 * r(), up = r() < .5 ? 1.25 : .8, m = Math.round(len * 88), a = .16 + .16 * r(); for (let k = 0; k < m; k++) ring(o, R, t + k / 88 + r() * .001, f * up ** (k / m), .013, a * Math.sin(Math.PI * (k + .5) / m)); });
    return [level(o, .1)]; } },
  dust: { low: 1, loop: 1, *make(R) {
    const [o] = yield* noise(LOOP / 2, R, 29, f => hump(f, 120, .9)), r = rng(30), T = LOOP / 2 / R; level(o, .06);
    yield* many(420, 60, () => puff(o, R, r() * T, .01 + .03 * r(), 60, 320, .5 * r() ** 2, .2, r)); return [level(o, .1)]; } },
  ice: { half: 1, loop: 1, *make(R) {                           // a road of hailstones: the frame rings a little with each
    const [o] = yield* noise(LOOP, R, 31, f => hump(f, 230, .7)), r = rng(32), T = LOOP / R; level(o, .022);
    yield* many(640, 80, () => { const t = r() * T, a = r() ** 2.2; ring(o, R, t, 250 + 170 * r(), .03 + .05 * r(), .17 * a); ring(o, R, t, 2400 + 2600 * r(), .02, .14 * a); }); return [level(o, .1)]; } },
  paper: { half: 1, loop: 1, *make(R) {                         // a whisper, with long soft strokes in it
    const [o] = yield* noise(LOOP, R, 33, f => hump(f, 2400, .8) + .5 * hump(f, 150, .7)), r = rng(34), T = LOOP / R; level(o, .1);
    yield* many(60, 10, () => puff(o, R, r() * T, .12 + .22 * r(), 1200, 4200, .10 * r(), .5, r)); return [level(o, .1)]; } },
  clack: { *make(R) { const o = new Float32Array(R * .14 | 0), r = rng(35); ring(o, R, 0, 205, .10, .5); ring(o, R, 0, 372, .075, .6); ring(o, R, 0, 655, .045, .4); ring(o, R, .0006, 1190, .025, .2); puff(o, R, 0, .012, 300, 3200, .6, .08, r); return [finish(o, .6)]; } },
  knock: { *make(R) { const o = new Float32Array(R * .16 | 0), r = rng(36); ring(o, R, 0, 232, .09, .6); ring(o, R, 0, 331, .12, .4); puff(o, R, 0, .02, 120, 900, .5, .1, r); return [finish(o, .6)]; } },
  land: { *make(R) { const o = new Float32Array(R * .5 | 0), r = rng(38); puff(o, R, 0, .22, 70, 320, 2.6, .10, r); ring(o, R, .01, 150, .22, .5); ring(o, R, .012, 268, .26, .35); ring(o, R, .02, 331, .32, .22); puff(o, R, .06, .3, 120, 700, .35, .3, r); return [finish(o, .7)]; } },
  splash: { *make(R) { const o = new Float32Array(R * .4 | 0), r = rng(37); puff(o, R, 0, .34, 900, 7000, .8, .06, r); for (let i = 0; i < 9; i++) { const f = 500 + 1500 * r(); glide(o, R, .02 + .22 * r(), f, f * 1.5, .02 + .03 * r(), .16 * r()); } return [finish(o, .5)]; } },
  /* ---- the place ---- */
  air: { half: 1, loop: 1, stereo: 1, *make(R) { return yield* noise(LOOP, R, 41, f => (f / 100) ** -.55 / (1 + (75 / f) ** 4)); } },
  rain: { half: 1, loop: 1, stereo: 1, *make(R) {               // on boards, on water, and everywhere else
    const o = yield* noise(LOOP, R, 43, f => hump(f, 3600, 1.3) + .22 * hump(f, 500, .9)), r = rng(44), T = LOOP / R; for (const c of o) { level(c, .036); yield; }
    yield* many(1150, 50, i => { const c = o[i & 1], d = o[1 - (i & 1)], t = r() * T, a = .26 * r() ** 3.2 + .012, side = r() * .5, k = r();
      if (k < .5) { const f = 420 + 1100 * r() * r(); for (const [ch, g] of [[c, 1], [d, side]]) { ring(ch, R, t, f, .018 + .02 * r(), a * g); ring(ch, R, t, f * 2.6, .008, a * g * .5); } }
      else { const f = 900 + 1900 * r(); for (const [ch, g] of [[c, 1], [d, side]]) glide(ch, R, t, f, f * 1.35, .012 + .022 * r(), a * g * .75, .1); } });
    for (const c of o) level(c, .1); return o; } },
  gull: { half: 1, *make(R) {                                    // one long "kyow", rough at the edge
    const n = R * .56 | 0, o = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) { const x = i / n, f = 760 + 560 * ss(0, .16, x) - 420 * ss(.22, 1, x), e = ss(0, .07, x) * (1 - ss(.45, 1, x)); ph += TAU * f / R; let s = 0; for (let h = 1; h < 8 && h * f < R * .45; h++) s += Math.sin(ph * h + h * h) * (.25 + hump(h * f, 2300, .55)) / h ** .7; o[i] = s * e * (1 - .38 * (.5 + .5 * Math.sin(TAU * 58 * i / R + 3 * Math.sin(TAU * 7 * x))) * ss(.1, .3, x)); if (i % 2000 === 0) yield; }
    return [finish(o, .5)]; } },
  lap: { half: 1, *make(R) { const o = new Float32Array(R * .8 | 0), r = rng(46); puff(o, R, 0, .7, 160, 900, .9, .22, r); for (let i = 0; i < 12; i++) { const f = 300 + 700 * r(); glide(o, R, .1 + .45 * r(), f, f * (1.2 + .5 * r()), .03 + .05 * r(), .10 * r()); } return [finish(o, .5, .3)]; } },
  thunder: { low: 1, *make(R) {                                 // far off: only the low part of it arrives, and it takes its time
    const n = R * 7.5 | 0, o = new Float32Array(n), r = rng(47), peaks = Array.from({ length: 9 }, (_, i) => [.25 + i * .55 + r() * .5, (.4 + .6 * r()) * .82 ** i, .25 + .5 * r()]); peaks[0][1] = .55; peaks[1][1] = 1; let a = 0, b = 0, c = 0;
    for (let i = 0; i < n; i++) { const t = i / R, k = 1 - Math.exp(-TAU * (60 + 190 * Math.exp(-t * .45)) / R); let e = 0; for (const [at, g, w] of peaks) if (t > at - .2) e += g * ss(at - .2, at + .08, t) * Math.exp(-Math.max(0, t - at) / w); a += k * (r() * 2 - 1 - a); b += k * (a - b); c += .0025 * (b - c); o[i] = (b - c) * (e + .06 * ss(.1, 1, t)); if (i % 4000 === 0) yield; }
    return [finish(o, .8, .35)]; } },
  /* ---- the desk and the bird ---- */
  dull: { *make(R) {                                             // the same bell with no air round it: two knocks up the handlebar
    const o = new Float32Array(R * .7 | 0), r = rng(53); for (const [t, g] of [[.012, 1], [.205, .74]]) { ring(o, R, t, 186, .20, .5 * g); ring(o, R, t, 312, .30, .55 * g); ring(o, R, t, 447, .20, .25 * g); ring(o, R, t, 1760, .25, .03 * g); puff(o, R, t, .012, 100, 900, .5 * g, .1, r); } return [finish(o, .8)]; } },
  stamp: { *make(R) {
    const o = new Float32Array(R * .42 | 0), r = rng(61); glide(o, R, 0, 165, 74, .15, .65, .04); ring(o, R, 0, 262, .07, .5); ring(o, R, .001, 610, .035, .28); puff(o, R, 0, .04, 250, 3000, 1.2, .05, r); puff(o, R, .004, .11, 120, 700, .5, .05, r);
    puff(o, R, .19, .07, 1400, 6000, .13, .5, r); ring(o, R, .225, 900, .02, .05); return [finish(o, .75)]; } },
  ruffle: { half: 1, *make(R) {                                  // a shiver from the neck to the tail, then everything settles
    const o = new Float32Array(R * 1.7 | 0), r = rng(62); let t = .05, i = 0;
    while (t < 1.22) { const x = t / 1.22, a = Math.sin(Math.PI * Math.min(1, x * 1.05)) ** .8; puff(o, R, t, .055 + .02 * r(), 260 + 200 * r(), 2600 + 2400 * r(), .75 * a * (i % 2 ? .75 : 1), .35, r); glide(o, R, t, 210 - 60 * x, 120, .045, .10 * a); t += .062 + .035 * x * x + r() * .008; i++; }
    puff(o, R, .1, 1.15, 900, 5200, .13, .45, r); puff(o, R, 1.3, .34, 400, 3000, .22, .35, r); return [finish(o, .6)]; } },
  yawn: { low: 1, *make(R) {                                    // a bow drawn across a very large throat
    const n = R * 2.7 | 0, o = new Float32Array(n), r = rng(63), F = [[330, 70, 1], [780, 100, .8], [1500, 160, .4], [2400, 260, .22]].map(([f, w, g]) => ({ f, w, g, a: 0, b: 0 })); let ph = 0, breath = 0, flow = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n, open = ss(.05, .42, x) * (1 - ss(.60, .95, x)), f0 = 92 + 62 * ss(.02, .4, x) - 84 * ss(.5, 1, x) + 2.2 * Math.sin(TAU * 4.6 * i / R) * open, e = ss(0, .14, x) * (1 - ss(.76, 1, x)); ph += f0 / R; const p = ph % 1;
      const air = p < .42 ? .5 - .5 * Math.cos(Math.PI * p / .42) : p < .60 ? Math.cos(Math.PI / 2 * (p - .42) / .18) : 0, push = (air - flow) * R / 2600; flow = air; breath += .5 * (r() * 2 - 1 - breath); const src = push + breath * (.05 + .30 * ss(.6, .95, x)); let y = 0;
      F.forEach((q, j) => { const f = q.f * (1 + [1.05, .55, .2, .1][j] * open), c = Math.exp(-Math.PI * q.w / R), v = src * (1 - c) + 2 * c * Math.cos(TAU * f / R) * q.a - c * c * q.b; q.b = q.a; q.a = v; y += v * q.g; }); o[i] = y * e; if (i % 3000 === 0) yield;
    }
    return [finish(o, .6)]; } },
  gulp: { half: 1, *make(R) {                                    // beak shut, the lump goes down, and a small bubble comes up
    const o = new Float32Array(R * 1.5 | 0), r = rng(64); ring(o, R, .30, 520, .03, .25); ring(o, R, .30, 1150, .015, .16); puff(o, R, .30, .02, 300, 2500, .25, .1, r);
    glide(o, R, .56, 330, 112, .20, .8, .2); glide(o, R, .56, 660, 230, .15, .28, .2); puff(o, R, .58, .16, 150, 900, .3, .3, r); glide(o, R, .80, 105, 74, .18, .45, .2); glide(o, R, 1.02, 170, 420, .085, .34, .5); glide(o, R, 1.02, 340, 830, .07, .09, .5); return [finish(o, .7)]; } }
};
/* the instruments of js/voices.js: how to make each, at how many samples a second. zones: the notes a loop is made on */
const TOOLS = {
  choir: { rate: 24000, loop: 1, zones: V.choir.zones, make: (R, i) => V.choir(R, V.choir.zones[i]) }, pipe: { rate: 12000, loop: 1, zones: V.pipe.zones, make: (R, i) => V.pipe(R, V.pipe.zones[i]) },
  moon: { rate: 12000, make: V.moon }, village: { rate: 12000, make: V.village }, bike: { rate: 48000, make: R => V.bike(R, [0]) }, brring: { rate: 48000, make: R => V.bike(R) }, glass: { rate: 24000, make: V.glass }, star: { rate: 24000, make: V.star }, grain: { rate: 48000, make: V.ice },
  leaf: { rate: 48000, make: R => V.drop(R, 'leaf') }, hat: { rate: 48000, make: R => V.drop(R, 'hat') }, pond: { rate: 48000, make: R => V.drop(R, 'pond') }, jar: { rate: 12000, make: R => V.drop(R, 'jar') }, horn: { rate: 12000, make: V.horn }, breath: { rate: 24000, make: (R, i) => V.breath(R, !!i) },
  solo: { rate: 24000, make: (R, i) => V.solo(R, ...SOLOS[i]) }, hall: { make: (R, i) => V.hall(R, i) }
};

/* Making things, one slice at a time, the most urgent first. It can start before there is any sound, and so before
   the first click. `made` holds what is ready, until the engine takes it */
const made = {}, queue = [];
const start = name => { const [kind, i] = name.split(':'), q = SHELF[kind], T = TOOLS[kind], R = q ? q.low ? 12000 : q.half ? 24000 : 48000 : T.rate; return { name, R, it: q ? q.make(R, +i || 0) : T.make(R, isNaN(i) ? i : +i) }; };
const order = name => { const i = queue.findIndex(e => e.name === name); if (i) queue.unshift(i > 0 ? queue.splice(i, 1)[0] : start(name)); };
/* everything that is wanted from now on, in this order. Anything else is dropped, begun or not */
const plan = names => { for (const n in made) if (!names.includes(n)) delete made[n]; const begun = queue.splice(0); for (const n of names) if (!made[n]) queue.push(begun.find(e => e.name === n) || start(n)); };
const work = ms => { const t0 = performance.now(); while (queue.length) { const e = queue[0], q = e.it.next(); if (q.done) { made[e.name] = { v: q.value, R: e.R }; queue.shift(); } if (performance.now() - t0 >= ms) break; } };

/* ====================================================================
   2. The stations: what the tyres run on and what is in the air.
   skin   what the tyres hiss on, and how loud      road   what they hit: [every m, scatter, sound, loudness]
   surf, wind [loudness, hz], rain loudness, pour (its course over the print)      gulls, laps [least, most] seconds between
   hush   the machine is heard this much more quietly      soft   and the feet this much
   leaves the road lifts off the ground at this u   hops   the bird leaves the ground here now and then
   ==================================================================== */
const HERE = {
  pier: { skin: { wood: .30 }, road: [[3, 0, 'clack', .24]], surf: [.12, 1600], wind: [.05, 420], gulls: [7, 15], laps: [1.6, 4.5] },
  coast: { skin: { road: .20 }, road: [[9, .9, 'tick', .03]], surf: [.16, 1200], wind: [.11, 620], gulls: [16, 30] },
  rain: { skin: { wet: .30, wood: .12 }, road: [[3, 0, 'clack', .10], [11, .9, 'splash', .10]], surf: [.05, 260], wind: [.06, 300], rain: .34, pour: s => .35 + .65 * ss(0, 2.5, s) - .55 * ss(3.4, 5.4, s) + .75 * ss(8, 9.4, s) - .75 * ss(11, 15, s) },
  antipode: { soft: .5, skin: { snow: .46 }, surf: [0, 260], wind: [.045, 480], leaves: 7.335 },
  moon: { hops: 1, skin: { dust: .24 }, road: [[7, .9, 'knock', .14]] },
  saturn: { skin: { ice: .34 }, road: [[2.3, .9, 'knock', .08]] },
  voyager: { hush: .8, skin: { paper: .12 } }, dark: { hush: .7, skin: { paper: .10 } }, pillars: { skin: { paper: .13 } }, galaxy: { skin: { paper: .13 } }, web: { skin: { paper: .12 } },
  horizon: { skin: { wood: .34 }, road: [[3, 0, 'clack', .26]], surf: [.07, 1500], wind: [.03, 360], laps: [6, 12] }
};

/* ====================================================================
   3. The score. All times are in seconds of the plain ride, counted from where the print begins (u at the
   start of its span). All notes are partials: n sounds n times the print's f1. So D major is 4 5 6, and the
   octave below is a half.
   ==================================================================== */
const D = 36.708;                                                // the lowest D of the ride: it puts the A at 440.5 Hz
const TUNE = [16, 24, 27, 20, 18];                               // the tune
/* and when its notes fall, in beats. Each player has a way with it: the bell is a hair early, a whistler stays on the top note and slips over the
   short one, a voice takes its time, singers wait for each other. At the very end the bell is not sure. Only the web is clockwork */
const TIME = { bell: [0, 1.02, 1.95, 3.55, 4.02], whistle: [0, 1.05, 2.12, 3.78, 4.32], glass: [0, 1.04, 2.12, 3.64, 4.24], voice: [0, 1.08, 2.2, 4, 4.6], choir: [0, 1.04, 2.1, 3.7, 4.25], last: [0, 1.1, 2.3, 4.1, 4.9], clock: [0, 1, 2, 3.5, 4] };
const LOUD = [.76, .88, 1, .74, .8];                             // it grows to the third note, and the fourth falls away

/* one held note: what plays it, its partial, how loud, from and to. up, down: seconds to come and go. pan -1 .. 1.
   open: a vowel of its own      bend: cents off its note      tide: it breathes with the sea      both: it may have to change its vowel later
   give: [second, share] from then on only this share of it stays, because somebody is singing */
const hold = (kind, n, g, on, off = 99, q) => ({ kind, n, g, on, off, up: 1.5, down: 1, pan: 0, ...q });
/* a chord that opens from the bottom: each note a little later and further out than the one below. notes: [partial, loudness] */
const chord = (kind, notes, on, off, { open = .12, wide = .14, ...q } = {}) => notes.map(([n, g], i) => hold(kind, n, g, on + i * open, off, { pan: (i % 2 ? 1 : -1) * Math.min(.9, i * wide), ...q }));
/* the tune as held notes, k its home note, each handing over to the next */
const sung = (kind, k, beat, g, on, { last = 2, time = TIME.choir, ...q } = {}) => TUNE.map((n, i) => hold(kind, k * n / 16, g, on + time[i] * beat, on + (i < 4 ? time[i + 1] : 4 + last) * beat, { up: Math.min(.5, beat * .4), down: Math.min(.7, beat * .5), ...q }));
/* a part in a chorale: one partial for each note of the tune. A note that stays is held, not sung again */
const part = (kind, notes, beat, g, on, { last = 2, rise = 1.3, ...q } = {}) => notes.flatMap((n, i) => { if (n === notes[i - 1]) return []; let j = i; while (notes[j + 1] === n) j++; const T = TIME.choir; return hold(kind, n, g, on + T[i] * beat - (i ? .1 : 0), on + (j < 4 ? T[j + 1] : 4 + last) * beat, { up: i ? Math.min(.6, beat * .4) : rise, down: Math.min(.8, beat * .5), ...q }); });
/* the tune for one player, as solo() in js/voices.js wants it: [at, hz, seconds, loudness, vowel] */
const alone = (hz, beat, time, { gap = 0, last = 2, loud = [.65, .85, 1, .8, .7], vowel = [.2, .6, 1, .7, .4] } = {}) => TUNE.map((n, i) => [time[i] * beat, hz * n / 16, (i < 4 ? time[i + 1] - time[i] : last) * beat - gap, loud[i], vowel[i]]);
const LANES = [16, 18, 20, 24, 27, 32, 36, 40, 48, 54, 64, 72, 80, 96];       // the notes of the tune over the width of Saturn's rings
const SOLOS = {
  whistle: ['whistle', alone(D * 32, .62, TIME.whistle, { gap: .05, last: 1.6 })],
  flute: ['low', alone(D * 12, .70, TIME.whistle, { gap: .10, last: 2.6 })],
  plasma: ['plasma', [[0, 640, 2, .45], [2, 668, 1.7, .65], [3.7, 742, 1.2, .9], [4.9, 881, 2, .7]]],
  voyager: ['far', alone(D * 24, .92, TIME.whistle, { gap: .12, last: 2.4 })],
  star: ['voice', alone(D * 27 / 4, 1.32, TIME.voice, { last: 1.9 })],
  canon: ['whistle', alone(D * 32, .62, TIME.clock, { gap: .05, last: 1 })],
  summit: ['voice', alone(D * 8, 1.6, TIME.voice, { last: 3.6, loud: [.8, .92, 1, .85, .72], vowel: [.8, 1, 1, .8, .4] })],
  answer: ['voice', [...alone(D * 8, 1.3, TIME.voice), [8.58, D * 8, 4.8, .75, .3]]]
};
/* the tune over and over, five beats to a round and louder each time, so that players of every speed come home at the same moment */
const canon = (beat, from, home, g, play) => { const out = []; for (let at = home - 5 * beat; at > from; at -= 5 * beat) { const v = g * (.4 + .6 * ss(from, home, at)); out.push([at, c => play(c, v)]); } return out; };

/* f1    the root, in hertz      high   the gears ring this many times higher      stars   and this loud      wait   but not before this second
   hall  room, and how much of it, less a share dry      arc   loudness over the print      open   the vowel, 0 oo .. 1 ah
   held  notes held      pose, rest   while she stands still: hold the chord of this second, and play this once
   cues  [when, what, latest]: a rider who jumps in after `when` but before `latest` still gets it */
const HOME = 11.1, NODE = 12.2;                                  // in the web: when all the clocks come home, and when the great node is there
const SCORE = {
  /* almost nothing: a bell, someone whistling, a bare fifth that could be the sea. At the end something very low, for the first time */
  pier: { f1: 2 * D, hall: ['valley', .25], pose: 15,
    arc: [[0, .8]],
    held: [hold('pipe', 1, .045, 2, 99, { up: 5 }), hold('pipe', 1.5, .03, 4, 99, { up: 5 }), hold('pipe', .5, .17, 12.2, 99, { up: 2.6 })],
    cues: [[4.69, c => c.tune('bike', 16, .62, .14, { row: 'near', time: TIME.bell }), 8], [9.38, c => c.solo('whistle', .06, { pan: .25 }), 11]] },
  /* the foghorn gives the root and the fifth gear the third: now it is a chord. A low whistle, and in the quiet between two waves the bay answers */
  coast: { f1: 3 * D, hall: ['valley', .45],
    arc: [[0, .8]],
    held: [hold('pipe', .5, .20, 1.8, 99, { up: 3, tide: 1 }), hold('pipe', 1, .10, 2.6, 99, { up: 3, tide: 1 }), hold('pipe', 1.5, .08, 11, 99, { up: 3, pan: -.3, tide: 1 })],
    cues: [[2.1, c => c.ring('horn', 1, .34, { row: 'far', pan: -.5 })], [2.6, c => c.wave(5.8)], [5.75, c => c.solo('flute', .135, { pan: .15 }), 10.4], [10.5, c => c.solo('flute', .20, { row: 'far', pan: .8 })], [12.4, c => c.ring('horn', 1, .22, { row: 'far', pan: -.6 })]] },
  /* the rain plays it. Then the last thunder, and the root is in the thunder */
  rain: { f1: D * 27 / 16, high: 2, hall: ['valley', .55],
    arc: [[0, .62]],
    held: [hold('pipe', .5, .10, 1.5, 8, { up: 2.5 }), hold('pipe', .5, .75, 8.5, 11, { up: 1.2, down: 4.5 }), hold('pipe', 1, .30, 8.7, 10.5, { up: 1.6, down: 4 })],
    drops: { beat: .88, at: 3.6, from: .9, to: 14.6 },
    cues: [[1.6, c => c.sound('thunder', .16, .8, -.5)], [3.6, c => c.tune('jar', 8, .88, .5, { loud: [.55, .85, 1.15, .85, .85] }), 9], [8.3, c => c.sound('thunder', 1, .74, .1)], [8.9, c => c.sound('thunder', .55, .55, -.3)]] },
  /* a village bell. The wheels leave the ground, the air runs out, and there are voices: the notes of the tune, each held until they are the chord */
  antipode: { f1: D * 5 / 2, hall: ['nave', .42], open: f => ss(.1, .95, f.spread),
    arc: [[12.9, .62], [13.8, .32], [14.1, .54]],
    held: [...[[4, 0, .26], [6, 1.04, .26], [6.75, 2.1, .23, 12.5], [5, 3.6, .28], [4.5, 4.3, .22]].map(([n, b, g, off], i) => hold('choir', n, g, 8.4 + b * 1.05, off || 99, { up: 1.1, down: 1.4, both: 1, pan: [0, -.3, .3, .5, -.6][i] })),
      hold('pipe', .75, .30, 9.8, 13.3, { up: 3, down: .7 }), hold('pipe', .5, .78, 13.95, 99, { up: 1.3 }), hold('pipe', 1, .42, 13.95, 99, { up: 1.3 }), ...chord('choir', [[1, .34], [1.5, .27], [2, .30], [3, .30], [8, .26], [9, .16], [10, .13]], 14, 99, { up: 1.5, wide: .13, both: 1 })],
    cues: [[2.4, c => c.ring('village', 4, .34, { row: 'far', pan: .5 })], [5.0, c => c.ring('village', 4, .20, { row: 'far', pan: .5 })]] },
  /* no air. Each landing strikes the whole Moon. The music for it is in landing(), below */
  moon: { f1: D * 9 / 4, hall: ['nave', .75], pose: 14, rest: c => c.ring('moon', 1, .28),
    arc: [[0, .41]],
    held: [hold('choir', 5.5, .085, 9.6, 99, { up: 3, pan: .5 }), hold('choir', 4, .085, 8.6, 99, { up: 3, pan: -.5 }), hold('choir', 3, .06, 10.4, 99, { up: 3 })], cues: [] },
  /* the ring ice is a harp. Then the thirteenth gear, and the whole planet: the tune on top of all of it, in glass and in voices */
  saturn: { f1: 2 * D, hall: ['nave', .36], open: (f, s) => ss(10.6, 12.8, s),
    arc: [[0, .75], [9.4, .75], [10.3, .15], [10.75, .68]],
    held: [hold('pipe', .75, .22, 1.4, 9.8, { up: 3, down: .8 }), hold('pipe', 1.5, .08, 2.4, 9.8, { up: 3, down: .8 }), hold('pipe', .5, .8, 10.7, 99, { up: 1.2 }), hold('pipe', 1, .4, 10.7, 99, { up: 1.2 }), hold('choir', 1, .26, 10.75, 99),
      ...[[[2, 3, 2.25, 2, 1.5], .30, .1], [[4, 3.75, 4.5, 4, 3.75], .20, -.4], [[5, 4.5, 5.625, 5, 4.5], .20, .5], [[6, 6, 6.75, 6, 6], .20, -.7], [[8, 12, 13.5, 10, 9], .44, .2]].flatMap(([notes, g, pan]) => part('choir', notes, 1.1, g, 10.8, { last: 4, pan }))],
    cues: [[2.2, c => c.lanes(1.36, .16), 5], [10.85, c => c.tune('glass', 8, 1.1, .34, { pan: .2, time: TIME.choir })]] },
  /* one small machine a long way from home. It whistles, it is rung at, it answers */
  voyager: { f1: 3 * D, high: .5, stars: () => .3, wait: 3.4, hall: ['dark', .60],
    arc: [[0, .75]],
    held: [hold('pipe', .25, .20, 2, 99, { up: 4 }), hold('pipe', .5, .05, 3, 99, { up: 4 })],
    cues: [[1.7, c => c.solo('plasma', .10, { row: 'far', pan: .6 })], [9.3, c => c.solo('voyager', .15, { row: 'far', pan: .3 }), 11.5]] },
  /* one note, more pressure than sound. It sinks, and there is nothing at all. Then one voice */
  dark: { f1: D * 27 / 16, high: 2, hall: ['dark', .85], pose: 3.3, stars: s => .5 * (1 - ss(6, 8, s)),
    arc: [[0, .42]],
    held: [hold('pipe', .5, .20, .8, 3.4, { up: 2.4, down: 2 })],
    cues: [[8.9, c => c.solo('star', .23), 14]] },
  /* men in unison, then a second row of them an octave higher. Stars are switched on above them, and stay. It gathers */
  pillars: { f1: D * 5 / 2, hall: ['nave', .40], open: (f, s) => .75 + .25 * ss(10, 14, s),
    arc: [[0, .25], [4, .32], [9.5, .62], [15.4, .72]],
    held: [...sung('choir', 1, 1.78, .62, 1.6, { last: 2.4 }), ...sung('choir', 2, 1.78, .44, 1.6, { last: 2.4, pan: .3 }).slice(2),
      ...[[16, 4.4], [24, 6], [20, 7.4], [18, 8.4], [30, 9.3], [27, 10.2], [32, 11], [40, 11.7]].map(([n, on], i) => hold('sine', n, .0075 - .0004 * i, on, 99, { up: .5, pan: [-.8, .7, -.3, .9, .4, -.9, .2, -.6][i] })),
      hold('pipe', .5, .6, 10.6, 99, { up: 5 }), hold('pipe', 1, .3, 10.6, 99, { up: 5 }), ...chord('choir', [[1.5, .28], [2, .26], [3, .24], [4, .24], [5, .24], [6, .24], [7, .20], [8, .20], [9, .15]], 9.8, 99, { open: .5, up: 2.6 })],
    cues: [] },
  /* everything, on the first beat, and the bass has the tune. Then nearly everything goes: a few voices, with their mouths almost closed. Out of that quiet
     Andromeda comes, a second choir, from the right. It is sharp because it is coming; against the one note both of them have it beats, slower and slower, until the two are one */
  galaxy: { f1: D * 9 / 4, hall: ['nave', .32], open: (f, s) => ss(.5, 2.2, s) * (1 - ss(8, 10.4, s)),
    arc: [[2, 1], [4, .86], [6.4, .80], [9.6, .34], [13, .42], [17, .30]],
    held: [...sung('pipe', .5, 1.8, .55, .9, { up: .8, down: .7, last: 1.2 }), ...sung('pipe', 1, 1.8, .3, .9, { up: .8, down: .7, last: 1.2 }), ...sung('choir', 1, 1.8, .28, .9, { up: 1, down: .8, last: 1.2 }), hold('pipe', .5, .5, 13.6, 99, { up: 2.4 }),
      ...[[[3, 3, 3.375, 4, 4.5], .28, -.3], [[4, 4.5, 4.5, 5, 6], .28, .35], [[5, 6, 5.625, 6, 7.5], .30, -.6], [[6, 7.5, 6.75, 8, 9], .30, .6], [[8, 9, 9, 10, 12], .34, -.1]].flatMap(([notes, g, pan]) => part('choir', notes, 1.8, g, .9, { last: 1, pan, rise: .9 })),
      ...[[4, .30, -.5], [5, .26, -.7], [6, .26, -.3]].map(([n, g, pan], i) => hold('choir', n, g, 9.2 + .3 * i, 99, { up: 1.6, pan })),
      ...[[6, .36, 9.9], [7.5, .40, 10.3], [9, .36, 10.8]].map(([n, g, on], i) => hold('choir', n, g, on, 99, { up: 2.4, pan: [.8, 1, .9][i], open: () => 1, bend: s => 50 * (1 - ss(10.4, 14, s)) }))],
    cues: [[1.2, c => c.ring('star', 16, .1, { pan: -.5 })]] },
  /* the tune at five speeds at once, each twice as fast as the last, one after the other. The middle one is the speed of the pier, and it is the whistle from the pier.
     The slowest is the bass, already under way when the print opens. All of them come home together, and there is nothing there: she takes a breath. Then the great node */
  web: { f1: 2 * D, hall: ['nave', .45], open: (f, s) => ss(5, 10, s),
    arc: [[1.5, .30], [10.2, .62], [11, .02], [NODE - .15, .02], [NODE, .96], [NODE + 2, .92], [16, .82]],
    held: [...[['pipe', .5, .50], ['pipe', 1, .20]].flatMap(([kind, k, g]) => sung(kind, k, 2.48, g, HOME - 5 * 2.48, { last: 1, up: 1, time: TIME.clock })), ...sung('choir', 4, 1.24, .26, HOME - 5 * 1.24, { last: 1, pan: -.4, time: TIME.clock }), ...sung('choir', 6, 1.24, .13, HOME - 5 * 1.24, { last: 1, pan: .5, time: TIME.clock }),
      hold('pipe', .5, .80, NODE - .05, 99, { up: .9 }), hold('pipe', 1, .45, NODE - .05, 99, { up: .9 }), ...chord('choir', [[1, .28], [1.5, .22], [3, .28], [4, .32], [5, .32], [6, .32], [8, .34], [10, .30], [12, .28], [16, .14], [20, .12]], NODE, 99, { up: .8, open: .08, wide: .18, both: 1, give: [NODE + 1.8, .45] }), hold('choir', 12, .24, NODE + 3.2, 99, { up: .5, pan: .2, both: 1 }),
      ...[18, 24, 25].map((n, i) => hold('sine', n, .008, NODE + .8 + .3 * i, 99, { up: 1.5, pan: [.7, -.9, 0][i] }))],
    cues: [...canon(.62, 1, HOME, .11, (c, g) => c.solo('canon', g, { pan: .2 })), ...canon(.31, 4, HOME, .13, (c, g) => c.tune('glass', 8, .31, g, { pan: -.6, time: TIME.clock })), ...canon(.155, 7, HOME, .06, (c, g) => c.tune('grain', 32, .155, g, { pan: .8, time: TIME.clock })),
      [HOME - .1, c => c.sound('breath:0', .07, 1, 0, 'near')], [NODE + .05, c => c.ring('moon', .5, .36)], [NODE + 1.5, c => c.solo('summit', .66)]] },
  /* the great chord crosses the paper with her. The light from here arrives stretched: all of it sinks together, faster and faster, and stays in tune, and it goes out
     from the top. The echo steps back for that, because it still has the old pitch. The voice ends on the note before the last, and is left there. Then, alone, the last partial, and nothing; and at the very end a small bell that knows how it goes on */
  horizon: { f1: 2 * D, hall: ['dark', .60], dry: s => .6 * ss(0, 2.5, s) * (1 - ss(11, 14, s)), open: (f, s) => 1 - ss(2, 6.5, s), stars: () => .5, sink: s => -520 * (clamp(s - 1.5, 0, 7.5) / 7) ** 2.2,
    arc: [[0, .82], [3, .94], [6, .94], [8.6, .56], [10.5, .12], [13, .10], [13.8, .46]],
    held: [...[[.5, .78, 4.8], [1, .42, 4.4]].map(([n, g, off]) => hold('pipe', n, g, -2, off, { down: 2.6 })), ...[[1, .18, 5.8], [1.5, .15, 5.6], [3, .16, 5.4], [4, .17, 4.9], [5, .16, 4.2], [6, .16, 3.5], [8, .17, 2.8], [10, .15, 2.1], [12, .14, 1.5], [16, .07, 1], [20, .06, .5]].map(([n, g, off]) => hold('choir', n, g, -2, off, { up: 1, down: 2.2, both: 1 })),
      ...[[13.5, .26, -2, 2.95], [10, .24, 3.0, 3.95], [9, .20, 4.0, 5.6]].map(([n, g, on, off]) => hold('choir', n, g, on, off, { up: .5, down: .8, pan: .2, both: 1 }))],
    cues: [[14.3, c => c.tune('bike', 16, .62, .115, { row: 'near', time: TIME.last })], [18.45, c => c.ring('bike', 16, .135, { row: 'near' })], [20.4, c => c.solo('answer', .10, { row: 'far' })], [20.5, c => c.wave(9)], [33.2, c => c.sound('gull', .05, .94, -.9)], [35.6, c => c.sound('lap', .06, .9, -.3)]] }
};

/* what each print needs from the workshop, the most urgent first: the lowest pipe and the two strongest voices, so that there is a chord early;
   what is only played now and then; the rest of the chord; and what the rider may ask for anywhere */
const near = (kind, f) => TOOLS[kind].zones.reduce((b, z, i, all) => Math.abs(Math.log(f / z)) < Math.abs(Math.log(f / all[b])) ? i : b, 0);
const NEEDS = {
  pier: 'air bike solo:whistle wood clack gull lap', coast: 'air road horn solo:flute', rain: 'rain air jar wet wood leaf pond hat thunder clack splash', antipode: 'air snow village paper',
  moon: 'moon dust knock land', saturn: 'grain ice knock', voyager: 'solo:plasma solo:voyager paper', dark: 'solo:star paper', pillars: 'paper', galaxy: 'paper', web: 'solo:summit solo:canon moon grain paper', horizon: 'bike solo:answer air wood clack gull lap'
};
const ALWAYS = 'glass chain tick stroke:0 stroke:1 stroke:2 stroke:3 breath:0 breath:1 star clunk brring stamp dull ruffle gulp yawn';
const LIST = Object.keys(SCORE), after = id => LIST[(LIST.indexOf(id) + 1) % 12];
const needs = id => { const P = SCORE[id], tone = kind => P.held.filter(e => e.kind === kind).sort((a, b) => b.g - a.g).map(e => `${kind}:${near(kind, e.n * P.f1)}`), pipes = tone('pipe'), choir = [...new Set(tone('choir'))]; return [...new Set([...pipes.slice(0, 1), ...choir.slice(0, 2), ...NEEDS[id].split(' '), ...pipes, ...choir, ...ALWAYS.split(' ')])]; };

/* ====================================================================
   4. The engine
   ==================================================================== */
const STEP = .09, AHEAD = .26;                                   // seconds between looks at the ride, and how far ahead to plan
const engine = (ctx, dest, o = {}) => {
  const r = rng(27), now = () => ctx.currentTime;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  /* move a dial smoothly, and only when it has somewhere to go */
  const dials = new Map(), turn = (p, v, tau = .12, step = .004) => { const was = dials.get(p); if (was === undefined || Math.abs(v - was) > 1e-5 + Math.abs(was) * step) { dials.set(p, v); p.setTargetAtTime(v, now(), tau); } };
  /* bend everything in the list by so many cents. params: [dial, its value unbent] */
  const bend = (params, cents) => { for (const [p, base] of params) turn(p, base * 2 ** (cents / 1200), .1, 1e-5); };

  /* ---- the desk: nothing is held down but the very loudest moments, and a last curve cannot pass -2 dB ---- */
  const fader = gain(0, dest), curve = ctx.createWaveShaper(), trim = gain(.90, curve), comp = ctx.createDynamicsCompressor(), bus = filter('highpass', 24, -3, comp);
  const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x), k = .60; c[i] = Math.sign(x) * (a < k ? a : k + (.80 - k) * Math.tanh((a - k) / (.80 - k))); } curve.curve = c; curve.connect(fader);
  comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 5; comp.attack.value = .02; comp.release.value = .5; comp.connect(trim);
  /* the world is what comes through air; the frame is what comes through steel. `self` is the rider: always close, always dry */
  const world = gain(1, bus), air = filter('lowpass', 18000, -3, world), steel = gain(0, bus), tube = filter('peaking', 340, 1.4, steel), tube2 = filter('lowpass', 2600, -6, tube), tube3 = filter('highpass', 150, -3, tube2), bike = gain(1, air), self = gain(1, bus); tube.gain.value = 6; bike.connect(tube3);
  /* the music. stage: heard and echoed. far: hardly anything but the echo. Both close when the rider crosses bare paper */
  const send = gain(0), stage = gain(1), dry = gain(0, bus), far = filter('lowpass', 2300, -3), haze = gain(.10, dry); stage.connect(dry); stage.connect(send); far.connect(haze); far.connect(send);
  const calls = gain(.55, air), callSend = gain(.35, send); calls.connect(callSend);
  const rows = { near: self, stage, far, calls }, seats = {}, seat = (row, pan) => { const p = Math.round(pan * 5) / 5, k = row + p; if (!p) return rows[row]; if (!seats[k]) { seats[k] = ctx.createStereoPanner(); seats[k].pan.value = p; seats[k].connect(rows[row]); } return seats[k]; };

  /* ---- the shelf: sounds ready to play, the longest untouched first. When it is full, what neither this print nor the next one needs goes ---- */
  const SPACE = 28e6, shelf = new Map(), hall = id => { const k = SCORE[id].hall[0]; return 'hall:' + (o.light && k !== 'valley' ? 'little ' : '') + k; }; let route = '', keep = [], load = 0; TOOLS.hall.rate = ctx.sampleRate;
  const buffer = (chans, rate) => { const b = ctx.createBuffer(chans.length, chans[0].length, rate); chans.forEach((a, i) => b.copyToChannel(a, i)); return b; };
  const get = (name, atOnce) => {
    if (shelf.has(name)) return shelf.get(name); if (!made[name]) order(name); while (!made[name] && (o.eager || atOnce)) work(0); if (!made[name]) return null;
    const { v, R } = made[name], q = SHELF[name.split(':')[0]], two = w => buffer(w.data ? [w.data] : [w.L, w.R], R); delete made[name];
    const e = name.startsWith('hall') ? v : { hz: v.hz || 1, bufs: v.oo ? [two(v.oo), two(v.ah)] : [q ? buffer(v.slice(0, q.stereo ? 2 : 1), R) : two(v)] }; e.bytes = e.bufs ? e.bufs.reduce((a, b) => a + b.length * b.numberOfChannels * 4, 0) : 8 * v.L.length; shelf.set(name, e); load += e.bytes;
    for (const [n, e] of shelf) if (load > SPACE && !keep.includes(n)) { shelf.delete(n); load -= e.bytes; } return e;
  };
  /* where she is and where she goes from here: that is what has to be made, and in a crossing the new print comes first */
  const follow = (id, next) => {
    if (route === id + next) return; route = id + next; const [a, b] = next === after(id) ? [id, next] : [next, id]; keep = [...new Set([a, b].flatMap(q => [hall(q), ...needs(q)]))];
    for (const n of keep) { const e = shelf.get(n); if (e) { shelf.delete(n); shelf.set(n, e); } } plan(keep.filter(n => !shelf.has(n)));
  };

  /* ---- rooms: two of them, never more. In one she rides; in the other the last print rings out, and then it is built again as the room of the next.
     The echo is cut into pieces of a second or less, each in a convolver of its own behind a delay, because setting one up takes a few milliseconds: one piece to a look ---- */
  const rooms = [null, null]; let here = 0, lived = '';
  const build = (i, name) => {
    const h = get(name); if (!h) return false; const { L, R, every, again, dull } = h, count = Math.ceil(L.length / ctx.sampleRate / .95), size = Math.ceil(L.length / count), m = rooms[i] ??= { name, into: gain(0), out: gain(0), sum: gain(1), parts: [], n: 0, left: 0 }, from = m.n++ * size;
    const conv = ctx.createConvolver(); conv.normalize = false; conv.buffer = buffer([L, R].map(a => a.subarray(from, from + size)), ctx.sampleRate); conv.connect(m.sum); m.parts.push(conv);
    if (from) { const late = ctx.createDelay(from / ctx.sampleRate + .01); late.delayTime.value = from / ctx.sampleRate; m.into.connect(late); late.connect(conv); m.parts.push(late); } else m.into.connect(conv); if (m.n < count) return true;
    /* a long room is a short one heard again and again, a little duller each time, from the other side */
    if (every) { m.loop = again; m.again = gain(again); const low = filter('lowpass', dull, -6, m.again), split = ctx.createChannelSplitter(2), join = ctx.createChannelMerger(2); m.sum.connect(low); m.again.connect(split); m.parts.push(low, m.again, split, join); for (const ear of [0, 1]) { const d = ctx.createDelay(every + .1); d.delayTime.value = every; split.connect(d, ear); d.connect(join, 0, 1 - ear); m.parts.push(d); } join.connect(m.sum); }
    m.sum.connect(m.out); return m.ready = true;
  };
  const wreck = i => { const m = rooms[i]; if (m.on) send.disconnect(m.into); for (const n of [m.into, m.sum, m.out, ...m.parts]) n.disconnect(); for (const p of [m.into, m.out, m.again]) if (p) dials.delete(p.gain); rooms[i] = null; };
  /* id: the print she is in, next: the one after it. hurry: she is already crossing over, so the old room must be empty at once. True if something was set up */
  const listen = (id, next, hurry, shut, dt) => {
    if (lived !== id) { if (lived) here = 1 - here; lived = id; }
    rooms.forEach((m, i) => {
      if (!m) return; const mine = i === here;
      if (mine && m.ready && !m.on) { send.connect(m.into); m.out.connect(bus); m.on = true; }
      if (m.on) { turn(m.into.gain, mine ? 1 : 0, .04); turn(m.out.gain, mine ? 1 - .82 * shut : 0, mine ? .12 : hurry ? .07 : .9); if (m.again) turn(m.again.gain, mine ? m.loop : 0, .2); m.left = mine ? 0 : m.left + dt; }
      if (m.left > (hurry ? .35 : 5) || !m.on && m.name !== hall(mine ? id : next)) wreck(i);
    });
    const i = rooms[here]?.ready ? 1 - here : here, name = hall(i === here ? id : next); while (o.eager && i === here && !rooms[i]?.ready) build(i, name); return !rooms[i]?.ready && !rooms[i]?.on && build(i, name);
  };

  /* ---- playing something from the shelf ---- */
  let sounding = 0, calm = false, struck = [];
  const play = (name, to, at, g, rate = 1, atOnce) => {
    const e = get(name, atOnce); if (!e || g < 1e-5) return null; const s = ctx.createBufferSource(), a = gain(g, to); s.buffer = e.bufs[0]; s.playbackRate.value = rate; s.connect(a); sounding++; at = Math.max(at, now());
    s.onended = () => { a.disconnect(); dials.delete(s.playbackRate); sounding--; }; s.start(at); return { s, a, at, until: at + e.bufs[0].duration / rate, params: [[s.playbackRate, rate]] };
  };
  const hush = (n, tau) => { if (n.at > t + .02) { n.s.stop(); return; } n.a.gain.cancelScheduledValues(t); n.a.gain.setTargetAtTime(0, t, tau); n.s.stop(t + tau * 8); };
  /* one struck note at hz. False if its sound is not made yet. When there are very many, a drop or a grain that is already sounding makes room */
  const strike = (name, hz, at, g, { row = 'stage', pan = 0, soft } = {}) => {
    const e = get(name); if (!e) return false; const n = play(name, seat(row, pan), at, g, hz / e.hz); if (!n) return; if (soft) { n.a.gain.setValueAtTime(0, n.at); n.a.gain.linearRampToValueAtTime(g, n.at + soft); }
    n.small = /grain|leaf|hat|pond/.test(name); struck = struck.filter(q => q.until > t); struck.push(n); if (struck.length > 60) { const i = struck.findIndex(q => q.small && q.at < t); if (i >= 0) hush(struck.splice(i, 1)[0], .1); }
  };
  /* a loop with a volume dial; it only runs while it is wanted */
  const loops = {}, loop = (id, name, to, v, rate = 1, tau = .15) => {
    let l = loops[id]; if (!l && v < .0005) return null;
    if (!l) { const e = get(name); if (!e) return null; const b = e.bufs[0]; l = loops[id] = { s: ctx.createBufferSource(), g: gain(0, to), quiet: 0 }; l.s.buffer = b; l.s.loop = true; l.s.connect(l.g); l.s.start(now(), r() * b.duration * .9); }
    turn(l.g.gain, v, tau); turn(l.s.playbackRate, rate, tau); l.quiet = v < .0005 ? l.quiet + STEP : 0; if (l.quiet > 2.5) { l.s.stop(); l.g.disconnect(); dials.delete(l.g.gain); dials.delete(l.s.playbackRate); delete loops[id]; } return l;
  };

  /* ---- 4a. the machine ---- */
  let t = 0, vac = 0, cad0 = 0, coast = 0, up = false, peak = 0, gap = 0; const rulers = {}, SKINS = ['wood', 'road', 'wet', 'snow', 'dust', 'ice', 'paper'];
  /* call fn(time, k) for each mark on a ruler that is about to be passed. a jump is forgotten, never caught up */
  const pass = (key, pos, speed, step, fn, scatter = 0) => {
    const to = pos + speed * AHEAD; let done = rulers[key]; if (done === undefined || pos > done || pos < done - speed * AHEAD * 2 - step * 2) done = pos;
    if (speed > .01) for (let k = Math.floor(done / step) - 1; k * step <= to; k++) { const at = (k + scatter * h1(k)) * step; if (at > done && at <= to) fn(t + (at - pos) / speed, k); }
    rulers[key] = Math.max(done, to);
  };
  const ride = (f, A, B, x, dt) => {
    const v = f.v / SPEED, go = clamp(v * 1.4), slow = clamp((cad0 - f.cad) / Math.max(dt, .02) * 2.2 - .10) * (1 - .7 * ss(.95, 1.1, f.cad)); cad0 = f.cad; coast += (slow * (v > .03) - coast) * .5; const effort = (1 - coast) * clamp(f.cad * 1.5) * (.85 + .5 * (f.push || 0));
    /* tyres: the old surface, a breath of bare paper in the gutter, the new surface. in mid-hop, nothing; where the road leaves the ground, hardly anything */
    const a = B ? 1 - ss(.36, .50, x) : 1, b = B ? ss(.54, .68, x) : 0, aloft = f.lift > .01 && A.hops, touch = aloft ? 0 : v ** 1.2, off = A.leaves ? ss(0, .008, f.u - A.leaves) : 0;
    for (const k of SKINS) loop(k, k, bike, .34 * touch * (a * (1 - off) * (A.skin[k] || 0) + b * (B && B.skin[k] || 0) + (k === 'paper' ? (1 - a - b) * .15 + a * off * .10 : 0)), .4 + .6 * clamp(v, .1, 1.6), aloft ? .03 : .1);
    if (aloft) peak = Math.max(peak, f.lift); else if (up && A.hops) { play('land', bike, t, .22); landing(peak); peak = 0; } up = aloft;
    /* what the road does to both wheels, front then back */
    for (const [h, w] of [[A, a], [B, b]]) if (h && h.road && w > .3 && !aloft) for (const [every, scatter, name, g] of h.road) for (const [wheel, at0, soft] of [['front', .56, 1], ['back', -.46, .78]]) pass(name + wheel, f.s + at0, f.v, every, (at, k) => play(name, bike, at, g * w * go * soft * (.8 + .35 * h1(k + at0)), (.93 + .07 * soft) * (.95 + .1 * h1(k * 3.1))), scatter);
    /* two beats to a turn: the right foot a little heavier than the left */
    const hum = loop('chain', 'chain', bike, .09 * (.25 + .75 * effort) * clamp(f.cad * 1.3), clamp(f.cad, .3, 1.6), .08);
    pass('stroke', f.crank, f.cad * TAU, Math.PI, (at, k) => { play('stroke:' + Math.floor(r() * 4), bike, at - .06, (k & 1 ? .13 : .16) * effort * Math.min(A.soft || 1, B && B.soft || 1) * (.8 + .4 * r()), (k & 1 ? 1.12 : .98) * (.96 + .08 * r())); if (hum && effort > .2) { const g = hum.g.gain, top = .11 * effort; g.setTargetAtTime(top, at, .05); g.setTargetAtTime(top * .55, at + .17, .10); dials.set(g, top * .55); } });
    /* the freewheel: eighteen teeth, only when the chain stops pulling. And one loose spoke that ticks once a turn: out where there is nothing else, it is the clock */
    if (coast > .04) pass('tooth', f.wheel, f.v / .33, TAU / 18, (at, k) => play('tick', bike, at, .15 * (1 + 2 * vac) * Math.sqrt(coast) * (.75 + .25 * h1(k)), .97 + .06 * h1(k * 1.7)));
    pass('spoke', f.wheel, f.v / .33, TAU, (at, k) => { play('tick', self, at, (.012 + .034 * vac) * go * (.8 + .4 * h1(k)), 1.3); });
    /* breath: in over two turns of the pedals, out over the next two. In the gutter one deep breath and nothing else */
    if (!B) pass('breath', f.crank, f.cad * TAU, 4 * Math.PI, (at, k) => play('breath:' + (k & 1), self, at, (.010 + .035 * vac) * (.8 + .4 * h1(k)) * clamp(f.cad * 1.5), .96 + .08 * h1(k * 2.3))); else if (x > .3 && gap <= .3) play('breath:0', self, t, .06); gap = B ? x : 0;
  };

  /* ---- 4b. the place ---- */
  const swells = [[-.35, .3, 8], [.4, .75, 10]].map(([pan, at, long]) => { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(air); return { at, long, due: 0, haste: 0, wash: filter('lowpass', 400, -3, p) }; }), breeze = filter('bandpass', 500, .7, air), due = {};
  const sometimes = (key, span, fn, first) => { if (!span) { delete due[key]; return; } if (due[key] === undefined) due[key] = t + (first ?? span[0] * r()); if (t >= due[key]) { due[key] = t + lerp(span[0], span[1], r()); fn(); } };
  let pour = 1, tide = 0;
  /* bend the pace of the waves so that the next one turns over `secs` from now, and its neighbour soon after */
  const wave = secs => swells.forEach((w, i) => { const way = (1.42 - w.at) % 1; w.due = t + secs + .9 * i; w.haste = (secs + .9 * i) / (way < .35 ? way + 1 : way); });
  const place = (f, A, B, x, dt, id) => {
    const k = B ? ss(.25, .75, x) : 0, mix = (key, i) => { const a = A[key], b = B && B[key]; const p = a ? (i == null ? a : a[i]) : i === 1 ? (b ? b[1] : 400) : 0, q = B ? b ? (i == null ? b : b[i]) : i === 1 ? p : 0 : p; return lerp(p, q, k); }, dip = 1 - .75 * (B ? Math.sin(Math.PI * clamp((x - .2) / .6)) : 0);
    /* the road out of the snow leaves the air behind: the wind gets up, then thins, and then there is none. Long after the last bell the pier is there again, very faint */
    vac = LIST.indexOf(id) > 3 ? 1 - .8 * (id === 'horizon' ? ss(24.5, 30, S.at) : 0) : ss(7.36, 7.60, f.u); const lift = ss(7.22, 7.38, f.u), thin = 1 - .6 * ss(7.38, 7.47, f.u), deep = id === 'horizon' ? .05 : .20;
    turn(world.gain, (1 - vac) ** 1.3, .15); turn(air.frequency, 18000 * (130 / 18000) ** vac, .15); turn(steel.gain, (.12 + .26 * vac) * lerp(A.hush || 1, B ? B.hush || 1 : A.hush || 1, k), .2);
    for (const w of swells) { w.at += dt / (t < w.due ? w.haste : w.long); if (w.at > 1) { w.at -= 1; w.long = 7 + 5 * r(); } }
    if (vac > .998 && Object.keys(loops).every(l => !['surf0', 'wind', 'rain'].includes(l))) return;
    /* surf: two waves that never fall into step. Each gathers, turns over, and drains away hissing */
    const surf = mix('surf', 0) * dip; swells.forEach((w, i) => {
      const body = ss(0, .42, w.at) ** 1.4 * (1 - ss(.42, 1, w.at)), hiss = ss(.24, .46, w.at) * (1 - ss(.46, 1, w.at)); if (!i) tide = body;
      loop('surf' + i, 'air', w.wash, surf * (deep + .50 * body + .30 * hiss), 1 - .12 * i, .3); turn(w.wash.frequency, mix('surf', 1) * (.8 + .5 * body + 3.4 * hiss), .3);
    });
    const gust = n1(t * .23) * .6 + n1(t * .71 + 40) * .4; loop('wind', 'air', breeze, (mix('wind', 0) * (.35 + 1.1 * gust) + (id === 'antipode' ? .24 * lift * thin : 0)) * dip, 1.13, .25); turn(breeze.frequency, mix('wind', 1) * (.7 + .7 * gust) * (1 + 1.6 * lift), .3);
    if (HERE[id].pour) pour = HERE[id].pour(S.at); loop('rain', 'rain', air, mix('rain') * pour * .62 * dip * (.9 + .2 * n1(t * .5)), 1, .3);
    if (B || vac > .3) return; const at = t + .1;
    sometimes('gull', A.gulls, () => { const n = 2 + Math.floor(r() * 5), p = r() * 1.6 - .8, g = .05 + .05 * r(), k = .88 + .24 * r(); let s = at; for (let i = 0; i < n; i++) { play('gull', seat('calls', clamp(p + i * .05, -1, 1)), s, g * (1 - .1 * i), k * (1 - .025 * i) * (i ? 1 : .94)); s += (i ? .34 : .52) + r() * .06; } }, 2.4);
    sometimes('lap', A.laps, () => play('lap', seat('calls', r() * 1.6 - .8), at, .06 + .10 * r(), .8 + .5 * r()));
  };

  /* ---- 4c. the score ---- */
  /* at: seconds into the print. rate: how fast they pass. done: how far the cues have been read. late: cues whose sound was not ready.
     gear, aim: the last one opened, the one pressed for. still: how long she has stood. bridge: the last chord came over the paper with her */
  const S = { id: null, u: 0, at: 0, rate: 0, done: 0, rush: false, fired: new Set(), late: new Set(), gear: null, aim: 0, pressed: -9, since: 0, still: 0 }, held = new Map(), rung = {};
  const level = keys => { const s = S.at; if (!keys) return 1; let i = 0; while (i < keys.length && keys[i][0] <= s) i++; const a = keys[i - 1] || keys[i], b = keys[i] || a; return a === b ? a[1] : lerp(a[1], b[1], (s - a[0]) / (b[0] - a[0])); };
  /* the notes that are held: each looks at where the ride is and goes there, never faster than a second from nothing to full */
  const sustain = (f, P, dt) => {
    const s = still(f) && P.pose || S.at, sunk = P.sink ? P.sink(s) : 0;
    P.held.forEach((e, i) => {
      const want = e.g * ss(e.on, e.on + e.up, s) * (1 - ss(e.off, e.off + e.down, s)) * (e.tide ? .3 + .7 * tide : 1) * (e.give ? lerp(1, e.give[1], ss(e.give[0], e.give[0] + 1.5, s)) : 1), shape = e.open || P.open, open = shape ? clamp(shape(f, s)) : 0; let v = held.get(e);
      if (!v) { if (want < .0004) return; v = begin(e, e.n * P.f1, open % 1 || e.both ? [0, 1] : [open]); if (!v) return; held.set(e, v); }
      v.lv += clamp(want - v.lv, -dt * e.g / .5, dt * e.g / Math.min(1, e.up)); const g = v.lv * (e.kind === 'sine' ? .45 + 1.1 * n1(t * .8 + i * 7.3) : .86 + .28 * n1(t * .13 + i * 5.1));
      if (v.dials.length > 1) { turn(v.dials[0].gain, g * (1 - open), .1); turn(v.dials[1].gain, g * open, .1); } else turn(v.dials[0].gain, g, .1);
      bend(v.params, sunk + (e.bend ? e.bend(s) : 0));
      v.quiet = want < .0004 && v.lv < .0004 ? v.quiet + dt : 0; if (v.quiet > .8) { cease(v, .05); held.delete(e); }
    });
    for (const n of struck) if (n.sinks) bend(n.params, sunk);
  };
  const still = f => calm && f.cad === 0;
  /* vowels: which of the two a choir needs, oo and ah. Both only where one turns into the other */
  const begin = (e, hz, vowels) => {
    const to = seat('stage', e.pan), v = { lv: 0, quiet: 0, srcs: [], dials: [], params: [] };
    if (e.kind === 'sine') { const q = ctx.createOscillator(); q.frequency.value = hz; v.params.push([q.frequency, hz]); v.srcs.push(q); v.dials.push(gain(0, to)); q.connect(v.dials[0]); q.start(now()); sounding++; q.onended = () => { sounding--; }; }
    else {
      const k = get(`${e.kind}:${near(e.kind, hz)}`); if (!k) return null; const from = r() * k.bufs[0].duration * .98, at = now();
      for (const b of k.bufs.length > 1 ? vowels.map(i => k.bufs[i]) : k.bufs) { const q = ctx.createBufferSource(), g = gain(0, to); q.buffer = b; q.loop = true; q.playbackRate.value = hz / k.hz; v.params.push([q.playbackRate, hz / k.hz]); q.connect(g); q.start(at, from); v.srcs.push(q); v.dials.push(g); sounding++; q.onended = () => { g.disconnect(); sounding--; }; }
    }
    return v;
  };
  const cease = (v, tau) => { const at = now(); v.dials.forEach(g => { g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(0, at, tau); dials.delete(g.gain); }); v.srcs.forEach(q => q.stop(at + tau * 8)); v.params.forEach(([p]) => dials.delete(p)); };
  /* what a cue can ask for, `at` being the moment it is due. False: not yet, the sound is still being made */
  const say = at => ({
    ring: (name, n, g, q = {}) => strike(name, n * SCORE[S.id].f1, at, g, q),
    tune: (name, k, beat, g, { time = TIME.glass, loud = LOUD, ...q } = {}) => !!get(name) && TUNE.forEach((n, i) => strike(name, k * n / 16 * SCORE[S.id].f1, at + time[i] * beat, g * loud[i], q)),
    solo: (name, g, q) => strike('solo:' + name, get('solo:' + name)?.hz, at, g, q),
    sound: (name, g, rate, pan, row = 'calls') => !!get(name) && void play(name, seat(row, pan), at, g, rate),
    wave: secs => wave(secs),
    /* a ring particle's note follows its orbit: the inner ones go round faster. Each note of the tune is run up to, or down to, from lane to lane */
    lanes: (beat, g) => !!get('grain') && !!get('glass') && TUNE.forEach((n, i) => { const due = at + .6 + TIME.glass[i] * beat, up = i % 2 ? -1 : 1, home = LANES.indexOf(n * 2), f1 = SCORE[S.id].f1; for (let j = 7; j >= 0; j--) if (LANES[home - up * j]) strike('grain', LANES[home - up * j] * f1, due - .075 * j, g * (.75 - .07 * j), { pan: up * (.3 - .16 * j) }); strike('glass', n * f1, due, g * LOUD[i], { pan: up * .3 }); })
  });
  /* the partial of gear n, in the key of print P: once, clear and high */
  const switchOn = (n, at, g, P) => { const hz = n * P.f1 * (P.high || 1); rung[n] = t; strike('glass', hz, at, g * (hz < 400 ? 1 : .8), { pan: n % 2 ? .3 : -.3 }); strike(hz < 700 ? 'glass' : 'star', hz < 700 ? hz * 2 : hz, at, g * .4, { pan: n % 2 ? .4 : -.4 }); };
  /* a wheel comes down on the Moon. After the great leap the tune is there, far up over the ringing; a skip while it plays is a small one */
  const landing = high => { const great = high > .6, f1 = SCORE.moon.f1, song = t - S.leapt < 9; strike('moon', f1, t, great ? .40 : song ? .12 : .26); strike('moon', f1 * 2, t, great ? .17 : song ? .03 : .07); if (great) { S.leapt = t; say(t + 3).tune('glass', 8, 1.05, .24, { pan: -.2, soft: .35 }); } };
  /* rain that knows the tune: while it is being played the drops around it fall on its notes */
  const drops = (P, w) => { const q = P.drops; pass('drop', S.at, S.rate, .115, (at, k) => {
    const s = S.at + (at - t) * S.rate, amount = ss(q.from, q.from + 2, s) * (1 - ss(q.to - 5, q.to, s)), b = (s - q.at) / q.beat, i = TIME.glass.findIndex((c, j) => b >= c - .1 && b < (TIME.glass[j + 1] ?? 6) - .1); if (h1(k * 1.7) > .74 * amount) return;
    const n = i >= 0 ? TUNE[i] / 4 : [4, 5, 6, 6, 7, 8, 9][Math.floor(h1(k * 3.3) * 7)], oct = [1, 2, 2, 4][Math.floor(h1(k * 5.9) * 4)], kind = oct > 3 ? 'leaf' : ['hat', 'pond', 'leaf', 'jar'][Math.floor(h1(k * 7.7) * 4)]; strike(kind, n * oct * P.f1, at, w * (.05 + .30 * h1(k * 9.1) ** 3), { pan: h1(k * 2.9) * 1.8 - .9 });
  }, .8); };
  const enter = id => {
    /* from the web into the last print the great chord goes on: what is in both chords is handed over, and what was struck rings on */
    const bridge = id === 'horizon' && S.id === 'web', over = new Map();
    for (const [e, v] of held) { const to = bridge && SCORE[id].held.find(q => q.kind === e.kind && q.n === e.n && !over.has(q)); if (to) over.set(to, v); else cease(v, bridge ? .5 : .06); }
    held.clear(); over.forEach((v, e) => held.set(e, v)); for (const n of struck) if (bridge) { n.sinks = true; n.until += 6; } else hush(n, .08); if (!bridge) struck = [];
    Object.assign(S, { id, bridge, fired: new Set(), late: new Set(), rush: false, rate: 0, since: 0, still: 0, fresh: true });
  };
  const score = (f, id, dt, B, x) => {
    const [a, b, d] = PB.span[id], was = S.at; if (id !== S.id) enter(id); const P = SCORE[id];
    /* at the end the bird must stand still, and be quiet, for a while. Then the last print goes on by the clock */
    const ended = id === 'horizon' && f.u > b - .001; S.still = ended && f.cad < .03 ? S.still + dt : 0; if (!ended) S.since = 0; else if (S.still > 1.7) S.since += dt;
    S.at = clamp((f.u - a) / (b - a)) * d + S.since; if (S.fresh) { S.fresh = false; S.done = S.at; S.rush = S.at > 2; } else S.rate = (S.at - was) / Math.max(dt, .01); S.u = f.u;
    /* bare paper: everything goes, then the new print opens. Only the greatest chord of all is too big for that */
    const shut = B && !S.bridge && !(id === 'web' && B === HERE.horizon) ? Math.min(ss(.06, .36, x), 1 - ss(.55, .76, x)) : 0, float = up && f.spread > .1 ? 1 - .75 * ss(.1, .8, f.spread) : 1, g = (1 - shut) * level(P.arc) * float * (calm ? .5 : 1); turn(dry.gain, g, .10); turn(send.gain, g * P.hall[1] * (P.dry ? 1 - P.dry(S.at) : 1), .10); S.shut = Math.max(shut, 1 - ss(0, .15, level(P.arc)));
    /* cues. A rider rushing past hears none; one who has just arrived gets those that still make sense */
    const to = S.at + Math.max(0, S.rate) * AHEAD, fire = (q, at) => { if (q[1](say(at)) === false) S.late.add(q); else S.fired.add(q); };
    if (Math.abs(S.rate) > 2.4) { if (!S.rush) for (const n of struck.splice(0)) if (!n.sinks) hush(n, .3); S.rush = true; S.done = S.at; } else {
      if (S.at < S.done - 1) { S.done = S.at; for (const q of S.fired) if (q[0] > S.at) S.fired.delete(q); }
      for (const q of P.cues) if (!S.fired.has(q)) { if (q[0] > S.done && q[0] <= to) fire(q, t + (q[0] - S.at) / Math.max(.2, S.rate)); else if (S.rush && q[2] && q[0] <= S.at && S.at < q[2]) fire(q, t + .9); else if (S.late.has(q) && S.at < (q[2] || q[0] + 2)) fire(q, t + .05); }
      S.rush = false; S.done = Math.max(S.done, to); if (P.drops) drops(P, 1);
    }
    sustain(f, P, dt); if (P.rest && still(f) && !S.fired.has(P) && P.rest(say(t + .5)) !== false) S.fired.add(P);
    /* every gear opens its partial. In the gutter it waits for the next print */
    const n = Math.min(27, Math.floor(f.u + 1e-9) + 1); if (n < S.gear) S.gear = n; S.gear ??= n - 1; if (n > S.gear && shut < .3 && S.at >= (P.wait || 0)) { for (let k = Math.max(S.gear + 1, n - 9); k <= n; k++) if (!(t - rung[k] < 4)) switchOn(k, t + .06 * (k - S.gear - 1), .11 * (P.stars ? P.stars(S.at) : 1), P); S.gear = n; }
  };

  /* ---- 4d. looking at the ride, about ten times a second ---- */
  let last = -1, frame = 0;
  const update = (f, id, nextId, x = 0) => {
    /* time for making sounds: 3 ms of a quick frame, more of a slow one; and more while this print still lacks something and hardly anything can be heard */
    const at = now(), inside = nextId && x > .5 ? nextId : id, bare = held.size < 3 && queue.length && needs(inside).some(n => !shelf.has(n) && !made[n]), ms = o.eager ? 1e9 : bare ? 10 : clamp((at - frame) * 180, 3, 8); frame = at;
    if (last >= 0 && at - last < STEP && (!up || f.lift > .01)) { work(ms); return; } const dt = last < 0 ? STEP : at - last; last = t = at;
    const A = HERE[id], B = nextId ? HERE[nextId] : null, next = B && x <= .5 ? nextId : after(inside); follow(inside, next);
    score(f, inside, dt, B, x); if (!listen(inside, next, !!B && x <= .5, S.shut, dt)) work(ms); place(f, A, B, x, Math.min(dt, .5), inside); ride(f, A, B, x, dt);
  };
  /* the nearest note to f0 in the chord of the moment, as a playing speed */
  const tuned = f0 => { const f1 = SCORE[S.id || 'pier'].f1; let best = 9; for (const n of [1, 1.25, 1.5]) for (let k = -3; k < 7; k++) { const q = n * 2 ** k * f1 / f0; if (Math.abs(Math.log(q)) < Math.abs(Math.log(best))) best = q; } return best; };
  return {
    update, work, follow, quiet: v => { calm = v; }, stats: () => ({ sounding, held: held.size, loops: Object.keys(loops), jobs: queue.length, at: S.at, vac, bytes: load }),
    fade: (v, secs) => { const g = fader.gain, at = now(); g.cancelScheduledValues(at); g.setValueAtTime(g.value, at); g.linearRampToValueAtTime(v, at + secs); },
    /* the bell is always in tune with the chord it is rung in. Without air it comes up the handlebar, and something very large answers */
    bell: () => { t = now(); const q = tuned(2349); play('brring', self, t, .34 * (1 - .6 * vac), q, true); if (vac > .5) play('dull', steel, t, .22, 1, true); play('brring', rows.far, t, .10 + .2 * vac, q, true); },
    /* one lever, one gear, and its partial: press it again and again and you are playing the harmonic series */
    shift: n => { t = now(); play('clunk', bike, t, .5, n > 0 ? 1.07 : .93, true); if (t - S.pressed > 1.6) { S.aim = Math.min(27, Math.floor(S.u + 1e-6) + 1); S.key = SCORE[S.id || 'pier']; } S.aim = clamp(S.aim + n, 1, 27); S.pressed = t; switchOn(S.aim, t + .04, .24, S.key); },
    stamp: () => { t = now(); play('stamp', self, t + .02, .34, tuned(262), true); },
    trick: k => { if (['ruffle', 'yawn', 'gulp'].includes(k)) play(k, bike, now(), { ruffle: .42, yawn: .42, gulp: .38 }[k] * (1 - .35 * vac), k === 'yawn' ? tuned(154) : 1, true); }
  };
};

/* ====================================================================
   5. The switch
   ==================================================================== */
let ctx = null, E = null, on = false, paused = false, nap = 0, clock = 0, heard = 0;
/* the ride as last seen. When the page stops telling us about it (paused, or scrolled out of sight)
   the bird rolls to a stop, freewheel and all, and sits; the sea goes on, and the chord is held, more quietly */
const seen = { f: { u: 0, s: 0, crank: 0, wheel: 0, cad: 0, v: 0, push: 0, lift: 0, spread: 0, stop: 0 }, id: 'pier', next: null, x: 0 };
const look = (f, id, next, x) => { for (const k in seen.f) seen.f[k] = f[k] || 0; seen.id = id; seen.next = next || null; seen.x = x || 0; heard = performance.now(); };
const watch = () => {
  const idle = paused || performance.now() - heard > 350, f = seen.f; E.quiet(idle); if (!idle || ctx.state !== 'running') return;
  f.cad = f.cad < .03 ? 0 : f.cad * .86; f.v = f.cad * SPEED; f.s += f.v * .1; f.wheel = f.s / .33; f.push = 0; E.work(5); E.update(f, seen.id, seen.next, seen.x);
};
const wake = secs => { clearTimeout(nap); clearInterval(clock); clock = setInterval(watch, 100); ctx.resume(); E.fade(1, secs); };
const doze = () => { clearInterval(clock); E.fade(0, .5); clearTimeout(nap); nap = setTimeout(() => ctx.suspend(), 700); };
/* a phone call stops the sound from outside. It comes back by itself if it may, or else with the next touch */
const revive = () => { if (on && !document.hidden && ctx.state !== 'running') wake(.3); };
const stopped = () => { if (!on || document.hidden || ctx.state === 'running') return; ctx.resume().catch(() => { }); for (const e of ['pointerdown', 'keydown']) addEventListener(e, revive, { once: true, capture: true }); };
/* tell a phone that this is music to listen to: then it plays with the ring switch on silent too */
const session = type => { if (navigator.audioSession) navigator.audioSession.type = type; };

/* While the sound is off, whatever the print she is in and the next one need is made when the page is idle, so that it is there when somebody presses Sound */
const idle = window.requestIdleCallback ? fn => requestIdleCallback(fn, { timeout: 400 }) : fn => setTimeout(fn, 30); let ahead = '';
const prepare = () => {
  const id = window.__ride?.st.a || 'pier'; if (on) ahead = ''; else { if (id !== ahead) { ahead = id; E ? E.follow(id, after(id)) : plan([...new Set([...needs(id), ...needs(after(id))])]); } work(2); }
  if (queue.length && !on) idle(prepare); else setTimeout(prepare, 1000);
};
setTimeout(prepare, 1500);

const when = fn => (...a) => { if (on) fn(...a); };
PB.audio = {
  engine, isOn: () => on, busy: () => on && queue.length > 0,
  /* call from a click: browsers only let sound begin there. The very first time everything fades in on its own dial, so the whole need not */
  on() {
    const first = !E, AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; on = true; session('playback');
    if (first) { ctx = new AC({ latencyHint: 'balanced' }); E = engine(ctx, ctx.destination, { light: matchMedia('(pointer: coarse)').matches && ((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4) }); ctx.onstatechange = stopped; document.addEventListener('visibilitychange', () => on && (document.hidden ? doze() : wake(.6))); }
    wake(first ? .05 : 1.5);
  },
  off() { on = false; session('auto'); if (E) doze(); },
  /* every frame while on. While resting it only takes note of where the bird is */
  update: when((f, id, next, x) => { look(f, id, next, x); if (!paused && ctx.state === 'running') E.update(f, id, next, x); }),
  rest(v) { paused = !!v; },
  /* the bell must be heard at once, even if the sound is only just coming up */
  bell: when(() => { E.fade(1, .05); E.bell(); }), shift: when(n => E.shift(n)), stamp: when(() => E.stamp()), trick: when(id => E.trick(id))
};
})();
