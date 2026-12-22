/* ====================================================================
   The instruments. Every sound is made here from nothing, before it is played; js/audio.js plays them.
   Nothing here needs an AudioContext, so the making can begin before the first click.

   PB.voices.<name>(R, ...) is a generator: call next() until done, a few times between frames. Its value is
   { L, R } or { data }, Float32Arrays at R samples a second, and hz, the note it sounds: play it at rate
   wanted / hz. R need not be the context's: createBuffer takes any rate from 8000, and a low one saves memory.
   Only the halls must be made at the context's own rate. The same call gives the same bytes every time.

   ms: making time in desktop Chrome once warm; two to four times that cold, and again on a slow phone.
   LUFS: loudness at gain 1.

   name                      R      note, zones        seconds   MB      ms    LUFS
   choir(R, hz, vowels)      24000  choir.zones, 11    5.5 loop  1.05*   40    -17   * per vowel; the top four 2.7 s, .5
   solo(R, 'voice', notes)   24000  120 to 450 Hz      any       .1/s    3/s   -10
   solo(R, 'whistle', notes) 24000  900 to 2200 Hz     any       .1/s    2/s   -7    someone whistling to themselves
   solo(R, 'low', notes)     24000  440 to 830 Hz      any       .1/s    1/s   -8    a low whistle, a wooden flute
   solo(R, 'far', notes)     24000  590 to 1700 Hz     any       .1/s    1/s   -12   a spacecraft, very far away
   solo(R, 'plasma', notes)  24000  600 to 900 Hz      any       .1/s    1/s   -14   a whistle that is mostly breath, sliding between long notes
   pipe(R, hz)               12000  pipe.zones, 5      10.9 loop .52     8     -22   from 55 Hz up 5.5 s and stereo, below that mono
   moon(R)                   12000  82.4, hum 41.2     15        1.4     25    -19
   village(R)                12000  370, hum 185       6.5       .3      2     -23
   bike(R, times)            48000  2349               2.8       .5      4     -15   two strokes, or [0] for one
   glass(R)                  24000  880                6         1.2     5     -17
   star(R)                   24000  1760               3.4       .3      1     -13
   ice(R)                    48000  2637               .55       .1      1     -20
   drop(R, 'leaf')           48000  880                .4        .08     1     -25
   drop(R, 'hat')            48000  330                .45       .09     1     -27
   drop(R, 'pond')           48000  880                .9        .17     2     -26
   drop(R, 'jar')            12000  880                3.4       .16     1     -23
   horn(R)                   12000  110                4.2       .2      4     -16
   breath(R, out)            24000  none               1.5, 2    .15     4     -17   in, or out when true
   hall(R, 'valley')         ctx    dies in 2.7 s      2.6       1       9     one ear's energy is 1: wet = dry at gain 1
   hall(R, 'nave')           ctx    dies in 6.2 s      2.5       1       8     fed back
   hall(R, 'dark')           ctx    dies in 13 s       3.6       1.4     9     fed back
   hall(R, 'little nave')    ctx    dies in 6.2 s      1.25      .5      4     fed back sooner: for phones, a third of the work
   hall(R, 'little dark')    ctx    dies in 13 s       1.45      .55     4     the same

   How to play them
   choir   Stretch a zone by 2.5 semitones at most. Value: { hz, oo, oh, ah }, all from the same singers in the same
           breath: start two vowels at one moment, one rate, one offset, and move the gains 1 - x and x in straight
           lines; there is no hole on the way. Start each note at another offset. Fade in .2 to 2 s, out .4 s or more.
           One zone a note is clearest. For a bigger crowd play it twice, 2 s and 5 cents apart. Slow wide chords are
           its best; many close notes low down blur into a drone.
   solo    notes: [[at, hz, seconds, loudness 0..1, vowel 0 oo .. 1 ah], ...]. A note that begins where the last one ends
           is reached by a slide, one that begins later by a new breath. Make the whole phrase as one buffer and play it
           once at rate 1. The low whistle needs gaps of about .08 s, or it turns into an electric thing. The voice
           wants a hall round it.
   pipe    Stretch by 3 semitones at most. Fade in a second or more. A phone hears only its upper partials, 10 dB less.
   moon    Its hum may cancel a pipe on the same note: let one of them step back. 73 to 98 Hz is its own size.
   small   glass, star, ice, drops and one stroke of the bike play any note within an octave of their own.
   halls   ConvolverNode with normalize = false, then into a sum. The valley ends there: sum to the output. The other two
           are short and fed back into themselves: sum > lowpass (dull hz, Q -6) > gain (again) >
           each ear through a delay of every seconds, ears swapped > sum. That costs 3 to 4.5 % of a desktop core
           each; the dark as one 12 second impulse would cost 25 %. Run one at a time, two only while crossing over.
           Phones: the little ones.
   ==================================================================== */
(() => {
const PB = window.PB = window.PB || {}, { rng, clamp, lerp, ss, TAU } = PB.kit;

/* ====================================================================
   1. Tools. Everything that takes time is a generator, so that the work
   can be cut into slices between frames.
   ==================================================================== */

/* long work in slices: fn(from, to) over 0..n */
function* slices(n, size, fn) { for (let i = 0; i < n; i += size) { fn(i, Math.min(n, i + size)); yield; } }

/* Fourier transform in place, n a power of two. fft(re, im) goes there, fft(im, re) comes back */
const turns = {};
function* fft(re, im) {
  const n = re.length, [C, S] = turns[n] || (turns[n] = [new Float32Array(n / 2), new Float32Array(n / 2)]);
  if (!C[0]) yield* slices(n / 2, 16384, (a, b) => { for (let i = a; i < b; i++) { C[i] = Math.cos(TAU * i / n); S[i] = Math.sin(TAU * i / n); } });
  let j = 0; yield* slices(n, 16384, (a, b) => { for (let i = Math.max(1, a); i < b; i++) { let k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } });
  for (let len = 2; len <= n; len *= 2) yield* slices(n / len, Math.max(1, 32768 / len), (a, b) => butterflies(re, im, C, S, len, a, b));
}
const butterflies = (re, im, C, S, len, from, to) => {
  const h = len / 2, step = C.length / h;
  for (let b = from; b < to; b++) for (let k = 0, i = b * len, j = i + h; k < h; k++, i++, j++) {
    const c = C[k * step], s = S[k * step], x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
  }
};

/* loudness: every channel to the same RMS, or all together to a given peak with the end closed gently */
function* level(chans, rms) { for (const o of chans) { let s = 0; yield* slices(o.length, 65536, (a, b) => { for (let i = a; i < b; i++) s += o[i] * o[i]; }); const g = rms / Math.sqrt(s / o.length || 1); yield* slices(o.length, 65536, (a, b) => { for (let i = a; i < b; i++) o[i] *= g; }); } }
function* finish(chans, peak, tail = .1) {
  let p = 1e-9; for (const o of chans) yield* slices(o.length, 65536, (a, b) => { for (let i = a; i < b; i++) { const v = Math.abs(o[i]); if (v > p) p = v; } });
  for (const o of chans) { const n = o.length, t = Math.floor(n * tail), g = peak / p; yield* slices(n, 65536, (a, b) => { for (let i = a; i < b; i++) o[i] *= i < n - t ? g : g * ss(0, t, n - i); }); }
}

/* a struck thing: one decaying sine added into o. rise: seconds to reach full strength */
const ring = (o, R, at, f, t60, amp, ph = 0, rise = .001) => {
  if (f > R * .47) return; const i = Math.round(at * R), n = Math.min(o.length - i, Math.floor(t60 * 1.2 * R)), r = 10 ** (-3 / (t60 * R)), w = TAU * f / R, c = 2 * r * Math.cos(w), up = 1 - Math.exp(-1 / (rise * R / 3));
  let y1 = amp * Math.sin(ph - w) / r, y2 = amp * Math.sin(ph - 2 * w) / (r * r), e = 0;
  for (let k = 0; k < n; k++) { const y = c * y1 - r * r * y2; y2 = y1; y1 = y; e += up * (1 - e); o[i + k] += y * e; }
};
/* a burst of noise between two frequencies */
const puff = (o, R, at, dur, lo, hi, amp, rise, r) => {
  const i = Math.floor(at * R), n = Math.min(o.length - i, Math.floor(dur * R)), a = 1 - Math.exp(-TAU * hi / R), b = 1 - Math.exp(-TAU * lo / R); let x1 = 0, x2 = 0, l = 0;
  for (let k = 0; k < n; k++) { const x = k / n, e = x < rise ? x / rise : (1 - (x - rise) / (1 - rise)) ** 2.2; x1 += a * (r() * 2 - 1 - x1); x2 += a * (x1 - x2); l += b * (x2 - l); o[i + k] += amp * e * (x2 - l); }
};

/* one turn of a wave, from its harmonics: amp(h) */
const TURN = 2048, SINE = Float32Array.from({ length: TURN }, (_, i) => Math.sin(TAU * i / TURN));
const wave = (most, amp, seed = 1) => {
  const o = new Float32Array(TURN + 1), r = rng(seed);
  for (let h = 1; h <= most; h++) { const a = amp(h), p = r() * .9, c = a * Math.cos(p), s = a * Math.sin(p); if (a > 1e-5) for (let i = 0; i <= TURN; i++) { const k = h * i & TURN - 1; o[i] += c * SINE[k] + s * SINE[k + TURN / 4 & TURN - 1]; } }
  return o;
};

/* ====================================================================
   2. Many people on one note. Each has a pitch, a vibrato, a loudness and
   a place of their own; all of it comes round after n samples, so the loop
   has no seam. Then the sound of their throats (or of the wood) is laid over
   the whole crowd at once, by its loudness only and never its phase: two
   vowels made from one crowd can be faded into each other without a hole.
   ==================================================================== */
function* crowd(n, R, hz, q) {
  const L = new Float32Array(n), Q = new Float32Array(n), T = n / R, base = Math.round(hz * T), most = Math.floor(q.top / hz), r = rng(q.seed + base), waves = q.ranks.map((f, i) => wave(most, f, 7 + i)); yield;
  for (let i = 0; i < q.people; i++) {
    const side = (i + .5) / q.people * 2 - 1, place = (i * 5 % q.people + .5) / q.people * 2 - 1, turnsRound = base + Math.round(base * (2 ** (q.apart * Math.sign(side) * Math.abs(side) ** 1.6 / 1200) - 1));
    /* what bends the pitch: vibrato, its own slow unevenness, and drift. [times round the loop, phase, turns] */
    const v = Math.round(T * lerp(...q.vibrato, r())), bend = (m, cents) => [TAU * m / n, r() * TAU, base * (2 ** (cents / 1200) - 1) / (TAU * m)], deep = q.depth * (.6 + .8 * r());
    const bends = [bend(v, deep), bend(v + 1, deep * .45), bend(Math.max(1, v - 2), deep * .3), bend(1 + Math.floor(r() * 3), q.drift), bend(4 + Math.floor(r() * 5), q.drift * .8), bend(9 + Math.floor(r() * 7), q.drift * .6)];
    const s1 = TAU * (1 + Math.floor(r() * 3)) / n, s2 = TAU * (4 + Math.floor(r() * 6)) / n, a1 = r() * TAU, a2 = r() * TAU, ph0 = r(), wav = waves[i % waves.length], loud = .75 + .5 * r();
    const late = Math.round((place * .5 + .5) * .0007 * R), pan = (place * q.wide + 1) * Math.PI / 4, gl = Math.cos(pan), gr = Math.sin(pan);
    const phase = k => { let p = ph0 + turnsRound * k / n; for (const [w, a, d] of bends) p += d * Math.sin(w * k + a); return p; }, amp = k => loud * (1 + .22 * Math.sin(s1 * k + a1) + .16 * Math.sin(s2 * k + a2));
    yield* slices(n, 16384, (a, b) => {
      let p = phase(a), g = amp(a);
      for (let k = a; k < b; k += 32) {
        const p2 = phase(k + 32), g2 = amp(k + 32), dp = (p2 - p) / 32, dg = (g2 - g) / 32;
        for (let j = k, x = p - Math.floor(p), y = g; j < k + 32; j++) { const z = x * TURN, c = z | 0, s = y * (wav[c] + (z - c) * (wav[c + 1] - wav[c])); L[j] += gl * s; Q[(j + late) & (n - 1)] += gr * s; x += dp; if (x >= 1) x -= 1; y += dg; }
        p = p2; g = g2;
      }
    });
  }
  if (q.breath) yield* slices(n, 16384, (a, b) => { for (let i = a; i < b; i++) { L[i] += (r() - .5) * q.breath; Q[i] += (r() - .5) * q.breath; } });
  return { L, R: Q, hz: base / T };
}
/* lay a spectrum over one or more crowds that have been through fft(). loud[j](hz) belongs to the j-th crowd */
function* colour(crowds, R, loud) {
  const n = crowds[0].L.length, a = new Float32Array(n), b = new Float32Array(n), grid = 24, m = new Float32Array(n / 2 / grid + 2);
  for (const [j, { L, R: Q }] of crowds.entries()) {
    yield* slices(m.length, 300, (from, to) => { for (let i = from; i < to; i++) m[i] = loud[j](Math.max(1, i * grid * R / n)); });
    yield* slices(n / 2, 16384, (from, to) => { for (let k = Math.max(1, from); k < to; k++) { const z = k / grid, c = z | 0, g = m[c] + (z - c) * (m[c + 1] - m[c]); a[k] += L[k] * g; b[k] += Q[k] * g; a[n - k] += L[n - k] * g; b[n - k] += Q[n - k] * g; } });
  }
  yield* fft(b, a); yield* level([a, b], .1); return { L: a, R: b };
}

/* a throat: how loud each frequency leaves it. Five formants, each [hz, width, dB], for men and for women */
const VOWELS = {
  oo: [[[350, 65, 0], [640, 90, -13], [2400, 150, -28], [2700, 170, -27], [3100, 200, -34]], [[370, 75, 0], [760, 100, -14], [2700, 200, -32], [3700, 220, -38], [4900, 300, -50]]],
  oh: [[[420, 70, 0], [780, 90, -9], [2420, 140, -20], [2700, 150, -19], [3050, 200, -28]], [[480, 80, 0], [850, 100, -8], [2830, 180, -22], [3750, 200, -27], [4950, 280, -42]]],
  ah: [[[620, 90, 0], [1050, 100, -6], [2500, 140, -15], [2820, 150, -14], [3250, 200, -22]], [[800, 100, 0], [1180, 120, -4], [2880, 170, -20], [3800, 200, -24], [4950, 280, -38]]]
};
const throat = (f0, vowel, size = 1) => { const w = ss(140, 360, f0), [men, women] = VOWELS[vowel]; return men.map((q, i) => { const [f, b, d] = q.map((v, j) => lerp(v, women[i][j], w)), F = f * size; return [i ? F : Math.max(F, f0 * 1.03), b, 10 ** (d / 20)]; }); };
const through = (f, [first, ...rest]) => { const [F, B] = first; let g = F * B / Math.sqrt((F * F - f * f) ** 2 + (B * f) ** 2); for (const [G, W, a] of rest) g += a / Math.sqrt(1 + ((f - G) * 2 / W) ** 2); return g; };

/* the four lowest partials pass the throat evenly, or a formant beside them would pull the pitch towards it */
const even = (f, hz) => { const h = f / hz, k = Math.round(h); return k >= 1 && k <= 4 ? hz * (k + Math.sign(h - k) * Math.max(0, Math.abs(h - k) - .08 * k) / (1 - .16 * k)) : f; };

/* where the crowd's note really lies: the middle of the energy round its two lowest partials */
function* centre(crowds, R, hz) {
  const n = crowds[0].L.length; let cents = 0;
  for (const h of [1, 2]) { let e = 0, m = 0; const k0 = hz * h * n / R; for (const { L, R: Q } of crowds) for (let k = Math.floor(k0 * .95); k < k0 * 1.05; k++) { const w = L[k] ** 2 + Q[k] ** 2 + L[n - k] ** 2 + Q[n - k] ** 2; e += w; m += w * Math.log2(k / k0); } cents += m / e / 2; yield; }
  return hz * 2 ** cents;
}

/* two groups of four, one with smaller heads than the other. Low voices shake less than high ones */
function* choir(R, hz, vowels = ['oo', 'ah']) {
  const n = hz < 560 ? 1 << 17 : 1 << 16, sizes = [.95, 1.06], groups = [], out = {};
  for (const i of [0, 1]) { const c = yield* crowd(n, R, hz, { seed: 100 + 50 * i, people: 4, top: Math.min(9500, R * .45), ranks: [.25, .35, .45].map(t => h => h ** -t), apart: 10, vibrato: [4.9, 6.1], depth: 42 * lerp(.5, 1, ss(120, 260, hz)), drift: 5, wide: .85, breath: .05 }); yield* fft(c.L, c.R); groups.push(c); }
  out.hz = yield* centre(groups, R, groups[0].hz);
  for (const v of vowels) out[v] = yield* colour(groups, R, sizes.map(size => { const t = throat(hz, v, size).map(([F, B, a]) => [F, B * .37, a]); return f => ss(hz * .4, hz * .9, f) * through(even(f, hz), t); }));
  return out;
}
choir.zones = [80.3, 107, 143, 191, 255, 340, 454, 607, 760, 960, 1310];

/* ====================================================================
   3. One alone. A line is a list of notes, [at, hz, seconds, loudness, vowel 0 oo .. 1 ah]; a note that
   begins where the last one ends is reached by a slide, otherwise by a new breath.
   ==================================================================== */
const SOLO = {
  voice: { harmonic: [h => h ** -1.6, h => h ** -.3], depth: 56, rate: 5.4, late: .45, grow: .9, slide: [.08, .03], scoop: 130, attack: .16, release: .45, jitter: 8, air: .35, even: .5 },
  whistle: { harmonic: [h => [0, 1, .01][h] || 0, h => [0, 1, .03][h] || 0], depth: 34, rate: 5.6, late: .25, grow: .5, slide: [.09, .01], scoop: 150, attack: .045, release: .09, jitter: 5, air: .15, hiss: .04, edge: 90 },
  low: { harmonic: [h => [0, 1, .05, .11][h] || 0, h => [0, 1, .09, .22, .06][h] || 0], depth: 25, rate: 5.1, late: .55, grow: .6, slide: [.07, .005], scoop: 12, attack: .045, release: .12, jitter: 4, air: .03, hiss: .10, edge: 126 },
  plasma: { harmonic: [h => [0, .03][h] || 0, h => [0, .045][h] || 0], depth: 0, rate: 1, late: 0, grow: 1, slide: [.55, .04], scoop: 90, rise: .4, attack: .6, release: .8, jitter: 24, air: 2.4, hiss: .03, edge: 30 },
  far: { harmonic: [h => [0, .35][h] || 0, h => [0, .35, .02][h] || 0], depth: 9, rate: 7.3, late: .1, grow: .3, slide: [.16, .02], scoop: 420, rise: .16, attack: .10, release: .5, jitter: 14, air: 1.6, hiss: .02, edge: 8 }
};
function* solo(R, kind, notes) {
  const q = SOLO[kind], sung = kind === 'voice', STEP = 32, r = rng(31), highest = Math.max(...notes.map(m => m[1])), end = Math.max(...notes.map(([at, , len]) => at + len));
  const n = Math.ceil((end + q.release * 1.6 + .1) * R), out = new Float32Array(n), [soft, full] = q.harmonic.map((f, i) => wave(Math.floor(R * .46 / highest / 1.06), f, 3 + i));
  const joined = j => j > 0 && j < notes.length && notes[j][0] - notes[j - 1][0] - notes[j - 1][2] < .06;
  /* the pitch on its way from note j - 1 to note j, in octaves */
  const slide = (j, t) => { const [from, to] = [j - 1, j].map(i => Math.log2(notes[i][1])), g = q.slide[0] + q.slide[1] * Math.abs(to - from) * 12, at = notes[j][0]; return lerp(from, to, ss(at - g * .62, at + g * .38, t)); };
  const st = new Float64Array(12), co = new Float64Array(15), round = Math.exp(-Math.PI * (q.edge || 0) / R), thin = Math.sqrt(1 - round * round);
  let ph = r(), vib = 0, amp = 0, mouth = notes[0][4] ?? 1, self = .02, ear = 1, slow = 0, quick = 0, shim = 0, nz = 0, k = 0;
  for (let i = 0; i < n; i += STEP) {
    /* the hand or the throat, looked at every 32 samples: where in the line we are, vibrato that wakes late, pitch */
    const t = i / R; while (k < notes.length - 1 && t >= notes[k + 1][0]) k++;
    const [at, , len, loud = .7, vowel = 1] = notes[k], x = t - at, before = joined(k), after = joined(k + 1);
    slow += .004 * (r() * 2 - 1 - slow); quick += .05 * (r() * 2 - 1 - quick); shim += .02 * (r() * 2 - 1 - shim); vib += (q.rate + 6 * slow) * STEP / R;
    const shake = Math.sin(TAU * vib), deep = q.depth * ss(q.late, q.late + q.grow, x) * (after ? 1 - .6 * ss(len - .25, len, x) : 1) * (1 + 3 * slow);
    const note = after && t > at + len / 2 ? slide(k + 1, t) : before ? slide(k, t) : Math.log2(notes[k][1]), scoop = before ? 0 : q.scoop * Math.exp(-Math.max(0, x) / (q.rise || .07));
    const hz = 2 ** (note + (deep * shake + q.jitter * (14 * slow + 3 * quick) - scoop) / 1200), dp = hz / R;
    /* swell: into the middle of the note and away again, with a small dip where two notes join */
    const swell = loud * lerp(before || after ? .78 : .6, 1, Math.sin(Math.PI * clamp(x / len, 0, 1)) ** .8), live = swell * (1 - (before ? .16 * Math.exp(-((x / .07) ** 2)) : 0)) * (1 + .10 * shake * ss(.4, 1.2, x) + 1.2 * shim);
    const want = x < 0 ? 0 : x <= len ? live : after ? swell : 0, tau = want > amp ? q.attack * .4 : x > len ? q.release * .4 : .05, next = amp + (want - amp) * (1 - Math.exp(-STEP / R / tau)), da = (next - amp) / STEP, effort = clamp(amp * 1.15);
    /* the throat between two vowels, as five resonators; ear keeps the loudness even while they move */
    if (sung) {
      mouth += (vowel - mouth) * (1 - Math.exp(-STEP / R / .11)); const v = mouth * 2, m = v < 1 ? v : v - 1, lo = throat(hz, v < 1 ? 'oo' : 'oh'), hi = throat(hz, v < 1 ? 'oh' : 'ah');
      for (let j = 0; j < 5; j++) { const [F, B, A] = lo[j].map((a, i) => lerp(a, hi[j][i], m)), f = F * (1 + .10 * slow * (j + 1)), c = Math.exp(-Math.PI * B * (j ? .42 : .48) / R), g = A * (j ? lerp(.45, 1.15, effort) * (j > 1 ? 2 : 1) : 1); co[j * 3] = 2 * c * Math.cos(TAU * f / R); co[j * 3 + 1] = -c * c; co[j * 3 + 2] = g * (1 - c * c) * Math.sin(TAU * f / R); }
      ear = (amp * amp / (self + 1e-4)) ** (q.even / 2);
    }
    const bend = 2 * round * Math.cos(TAU * dp);
    for (let j = i; j < Math.min(n, i + STEP); j++) {
      const w = ph * TURN, c = w | 0, u = w - c, s = lerp(soft[c] + u * (soft[c + 1] - soft[c]), full[c] + u * (full[c + 1] - full[c]), effort); ph += dp; if (ph >= 1) ph -= 1; amp += da; nz += .5 * (r() * 2 - 1 - nz); let y = 0;
      if (sung) {
        const e = amp * (s + (r() * 2 - 1 - nz) * q.air * (.675 + .325 * Math.sin(TAU * ph)));
        for (let b = 0; b < 5; b++) { const o = co[b * 3 + 2] * e + co[b * 3] * st[b * 2] + co[b * 3 + 1] * st[b * 2 + 1]; st[b * 2 + 1] = st[b * 2]; st[b * 2] = o; y += b & 1 ? -o : o; } self += (y * y - self) * 2.5 / R;
      } else { /* a whistle has no throat: its breath is a narrow band of noise that follows the note, and a little that does not */
        const o = (nz - st[3]) * thin + bend * st[0] - round * round * st[1]; st[1] = st[0]; st[0] = o; st[3] = st[2]; st[2] = nz; st[4] += .1 * (nz - st[4]); y = amp * (s + q.air * o + q.hiss * (nz - st[4]));
      }
      out[j] = y * ear;
    }
    amp = next; if ((i / STEP) % 128 === 127) yield;
  }
  yield* finish([out], .8, .02); return { data: out, hz: notes[0][1] };
}

/* ====================================================================
   4. The great pipes, made like the choir: three ranks of the same note, very slightly apart. Their upper
   partials let a phone that cannot play the note imply it
   ==================================================================== */
function* pipe(R, hz) {
  const ranks = [h => [0, 1, .12, .30, .04, .10, .02, .04][h] || 0, h => .8 * h ** -1.4, h => .34 * h ** -.8 * (1 + 1.6 * Math.exp(-((Math.log2(h * hz / 420) / .9) ** 2)))];
  const c = yield* crowd(hz < 50 ? 1 << 17 : 1 << 16, R, hz, { seed: 300, people: 6, top: 1500, ranks, apart: 5, vibrato: [.5, 1.6], depth: .5, drift: 2, wide: .5 });
  yield* level([c.L, c.R], .1); return hz < 50 ? { data: c.L, hz: c.hz } : c;
}
pipe.zones = [30.9, 41.2, 55, 82.4, 123.5];

/* ====================================================================
   5. Struck things. A bell is a list of its ways to ring: [ratio, loudness, seconds to die away, rise];
   each is a pair a little apart, one to the left and one to the right, so that the bell turns slowly in the air
   ==================================================================== */
function* bell(R, hz, secs, modes, split, stereo = true) {
  const n = Math.floor(secs * R), out = stereo ? [new Float32Array(n), new Float32Array(n)] : [new Float32Array(n)], r = rng(Math.round(hz));
  for (const [k, a, t60, rise] of modes) { const d = split * (.6 + .8 * r()), p = r() * TAU, near = .74 + .14 * r(); for (const [f, w] of [[-.5, near], [.5, 1 - near]]) { ring(out[0], R, 0, hz * k + f * d, t60, a * w, p, rise); yield; if (stereo) ring(out[1], R, 0, hz * k + f * d, t60, a * (1 - w), p + .9 * f, rise); yield; } }
  return out;
}
/* The Moon, 82 Hz with a hum an octave below. No bell was ever cast this big, so nobody knows its voice: two octaves
   up it carries the voice of a real one, with a major third. The eleventh partial wakes late and floats longest */
function* moon(R) {
  const hz = 82.4069, body = [[.5, .88, 34, .05], [1, 1.3, 26, .02], [1.5, .5, 14, .03], [2, 1.18, 14, .01], [3, .59, 10, .01], [5.5, .23, 11, 1.1], [11, .10, 8, 1.6], [13, .06, 7, 2], [17, .037, 6, 2.2]],
    voice = [[4, .17, 11, .006], [5, .155, 9.3, .006], [6, .056, 7.4, .006], [8, .28, 7.4, .004], [10.1, .068, 5, .004], [10.7, .062, 4.7, .004], [12.04, .17, 5.5, .003], [16.7, .14, 4, .003], [21.7, .093, 2.9, .003], [27.2, .062, 2, .003], [32.8, .04, 1.4, .003], [38.7, .025, 1, .003]];
  const o = yield* bell(R, hz, 15, [...body, ...voice], .46), r = rng(501);
  for (const c of o) { puff(c, R, 0, .5, 25, 130, 1.2, .06, r); puff(c, R, 0, .10, 160, 1200, 1.1, .05, r); yield; } yield* finish(o, .85, .35); return { L: o[0], R: o[1], hz };
}
/* a village bell heard from above: hum, prime, minor third, fifth and octave, as they are cast */
function* village(R) {
  const hz = 370, o = yield* bell(R, hz, 6.5, [[.5, .34, 8], [1, .5, 6], [1.2, .55, 4.6], [1.5, .16, 3], [2, 1, 3.6], [2.52, .22, 2], [2.67, .2, 1.9], [3.01, .5, 2.2], [4.17, .42, 1.5], [5.43, .24, 1], [6.79, .14, .7], [8.21, .08, .5]], .9, false);
  puff(o[0], R, 0, .02, 900, 5000, .5, .1, rng(502)); yield* finish(o, .8, .4); return { data: o[0], hz };
}
/* the handlebar bell: a small steel dome. times: when the hammer falls */
function* bike(R, times = [0, .19]) {
  const hz = 2349.32, n = Math.floor((2.6 + times[times.length - 1]) * R), o = new Float32Array(n), r = rng(503);
  for (const [i, at] of times.entries()) { const g = i ? .8 : 1; puff(o, R, at, .003, 3000, 12000, .5 * g, .1, r); for (const [k, a, t, d] of [[1, 1, 2.4, 3.1], [2.32, .42, 1.5, 5], [2.71, .30, 1.3, 7], [4.35, .22, .8, 9], [5.18, .16, .6, 11], [7.4, .08, .3, 13]]) { ring(o, R, at, hz * k, t, a * g * .6, r() * TAU); ring(o, R, at, hz * k + d, t * .85, a * g * .4, r() * TAU); yield; } }
  yield* finish([o], .7, .35); return { data: o, hz };
}
/* a wine glass, stroked and then let go */
function* glass(R) {
  const hz = 880, o = yield* bell(R, hz, 6, [[1, 1, 6.5, .05], [2, .035, 3, .08], [2.37, .16, 3.4, .012], [4.31, .07, 1.8, .006], [6.72, .03, 1, .004]], 1.1), r = rng(504);
  for (const c of o) puff(c, R, 0, .10, 2500, 8000, .02, .3, r); yield* finish(o, .7, .4); return { L: o[0], R: o[1], hz };
}
/* a star switched on: one pure tone with a soft edge and a grain of light on it */
function* star(R) { const hz = 1760, o = yield* bell(R, hz, 3.4, [[1, 1, 3.6, .018], [3, .05, 1.1, .006], [5.04, .02, .4, .003]], .7, false); yield* finish(o, .7, .4); return { data: o[0], hz }; }
/* a grain of ring ice against another */
function* ice(R) { const hz = 2637, o = yield* bell(R, hz, .55, [[1, 1, .5], [2.76, .35, .16], [5.4, .16, .05]], 4, false); puff(o[0], R, 0, .002, 4000, 14000, .5, .1, rng(505)); yield* finish(o, .7, .4); return { data: o[0], hz }; }

/* ====================================================================
   6. Rain that can play a tune. leaf: a tap with a note in it. hat: a drum of woven straw.
   pond: the bubble a drop leaves under it, whose note slides up as it closes, and smaller ones after it.
   jar: a drop falling into a jar buried in the earth, the water harp of Japanese gardens
   ==================================================================== */
const DROPS = {
  leaf: { hz: 880, secs: .4, tap: [.006, 1200, 7000, 1], modes: [[1, 1, .22], [2.62, .3, .06], [4.1, .15, .03]] },
  hat: { hz: 330, secs: .45, tap: [.012, 500, 3500, 1.2], modes: [[1, 1, .22], [1.59, .5, .12], [2.14, .35, .09], [2.65, .22, .06], [3.6, .15, .04]] },
  pond: { hz: 880, secs: .9, tap: [.008, 1500, 9000, .35], modes: [[1, .15, .8, .01]], wet: 1 },
  jar: { hz: 880, secs: 3.4, tap: [.008, 1500, 9000, .35], modes: [[1, .34, 2.8, .01], [1.004, .22, 2.4, .02], [2.01, .10, 1.5, .01], [2.74, .10, 1.1], [4.2, .04, .6]], wet: 1 }
};
const bubble = (o, R, at, f, amp, life) => { let ph = 0; for (let i = Math.floor(at * R), t = 0; t < life * 9 && i < o.length; i++, t += 1 / R) { ph += TAU * f * (1 - .47 * Math.exp(-2.2 * t / life)) / R; o[i] += amp * Math.sin(ph) * Math.min(1, t / .0015) * Math.exp(-t / life); } };
function* drop(R, kind) {
  const { hz, secs, tap: [dur, lo, hi, amp], modes, wet } = DROPS[kind], o = new Float32Array(Math.floor(secs * R)), r = rng(kind.length * 77 + hz), at = wet ? .019 : 0; puff(o, R, 0, dur, lo, hi, amp, .1, r);
  if (wet) { bubble(o, R, at, hz, 1, .019); for (let i = 0; i < 5; i++) bubble(o, R, at + .01 + .12 * r(), hz * (1.4 + 2.4 * r()), .27 * (.4 + .6 * r()), .004 + .008 * r()); } yield;
  for (const [k, a, t, rise] of modes) { ring(o, R, at, hz * k, t, a, r() * TAU, rise); yield; }
  yield* finish([o], .7, .3); return { data: o, hz };
}

/* ====================================================================
   7. The lighthouse, and breath
   ==================================================================== */
/* a great reed blown by a compressor: it speaks with a cough, holds, and falls off its note at the end */
function* horn(R) {
  const hz = 110, n = Math.floor(4.2 * R), o = new Float32Array(n), r = rng(601), w = wave(Math.min(48, Math.floor(R * .46 / 55)), h => (h % 2 ? .04 : 1) * Math.exp(-((Math.log2(h * 55 / 240) / 1.3) ** 2)), 9); let ph = 0, a = 0, b = 0, rough = 0;
  yield* slices(n, 4000, (from, to) => { for (let i = from; i < to; i++) {
    const t = i / R, e = ss(0, .16, t) * (1 - ss(3.45, 3.85, t)) * (.86 + .14 * ss(.2, 1.2, t)); ph += 55 * (1 - .10 * Math.exp(-t / .07) - .30 * ss(3.15, 3.6, t)) / R; if (ph >= 1) ph -= 1; rough += .02 * (r() * 2 - 1 - rough);
    const z = ph * TURN, c = z | 0, s = w[c] + (z - c) * (w[c + 1] - w[c]) + .35 * (r() * 2 - 1) * ss(.2, .9, ph), k = 1 - Math.exp(-TAU * 2600 * (.4 + .6 * e) / R); a += k * (s * (1 + 2 * rough) - a); b += k * (a - b); o[i] = b * e; } });
  yield* finish([o], .8, .1); return { data: o, hz };
}
/* a large bird breathing: air in through the beak, or out from the pouch */
function* breath(R, out) {
  const n = Math.floor((out ? 2 : 1.45) * R), o = new Float32Array(n), r = rng(out ? 603 : 602), st = new Float64Array(6), size = out ? .82 : 1; let l = 0, wet = 0;
  yield* slices(n, 3000, (from, to) => { for (let i = from; i < to; i++) {
    const x = i / n, e = out ? ss(0, .10, x) * (1 - x) ** 1.6 : ss(0, .5, x) * (1 - ss(.8, 1, x)), m = size * (out ? 1 - .35 * x : .9 + .35 * x); l += .43 * (r() * 2 - 1 - l); wet += .004 * (r() * 2 - 1 - wet); const v = l * e * (1 + 10 * wet); let y = 0;
    for (let j = 0; j < 3; j++) { const c = Math.exp(-Math.PI * [85, 142, 425][j] / R), q = v * (1 - c * c) + 2 * c * Math.cos(TAU * [562 * m, 2245 * m, 4287][j] / R) * st[j * 2] - c * c * st[j * 2 + 1]; st[j * 2 + 1] = st[j * 2]; st[j * 2] = q; y += q * [1, .91, .28][j]; } o[i] = y; } });
  yield* finish([o], .6, .05); return { data: o };
}

/* ====================================================================
   8. Rooms. Noise that dies away while its brightness sinks, the deepest part shared by both ears.
   t60: seconds to die away     bright: from, to (hz), and how fast it sinks (s)     swell: how gently it begins
   walls: near surfaces, trunks or pillars     seam: overlap when the room is fed back into itself
   ==================================================================== */
const HALLS = {
  valley: { secs: 2.6, t60: 2.7, bright: [9000, 1700, .6], deep: .5, swell: .035, walls: 8 },
  nave: { secs: 2.5, t60: 6.2, bright: [8000, 1000, 1.3], deep: .9, seam: .13, dull: 2600 },
  dark: { secs: 3.6, t60: 13, bright: [5200, 900, 1.1], deep: .9, seam: .45, dull: 2200 },
  /* the same two for phones: a third of the work, and the echo of the echo does the rest */
  'little nave': { secs: 1.25, t60: 6.2, bright: [8000, 1500, .9], deep: .9, seam: .13, dull: 2600 },
  'little dark': { secs: 1.45, t60: 13, bright: [5200, 1300, .8], deep: .9, seam: .35, dull: 2200 }
};
function* hall(R, kind) {
  const { secs, t60, bright: [from, to, sink], deep, swell, walls = 0, seam, dull } = HALLS[kind], n = Math.floor(secs * R), o = [new Float32Array(n), new Float32Array(n)], r = rng(700 + kind.length), st = new Float64Array(5), fall = 10 ** (-3 / (t60 * R)), low = TAU * 170 / R, cut = TAU * 45 / R; let g = 1, k = 0, up = 0;
  yield* slices(n, 3000, (a, b) => { for (let i = a; i < b; i++) {
    if (i % 32 === 0) { const t = i / R; k = 1 - Math.exp(-TAU * (to + (from - to) * Math.exp(-t / sink)) / R); up = seam ? Math.sin(Math.PI / 2 * Math.min(1, t / seam)) * Math.cos(Math.PI / 2 * clamp((t - secs + seam) / seam)) : 1 - Math.exp(-t / swell); }
    st[4] += low * (r() * 2 - 1 - st[4]);
    for (let c = 0; c < 2; c++) { const j = c * 2; st[j] += k * (r() * 2 - 1 - st[j]); st[j + 1] += k * (st[j] - st[j + 1]); o[c][i] = (st[j + 1] + deep * 3 * st[4]) * g * up; }
    g *= fall; } });
  for (const c of o) { for (let i = 0; i < walls; i++) { const at = Math.floor((.011 + .013 * i + .009 * r()) * R), a = (r() < .5 ? -1 : 1) * 1.5 * .84 ** i; let l = 0; for (let j = 0; j < 160; j++) { l += .25 * ((r() * 2 - 1) * (1 - j / 160) ** 2 - l); c[at + j] += a * l; } }
    let l = 0; yield* slices(n, 32768, (a, b) => { for (let i = a; i < b; i++) { l += cut * (c[i] - l); c[i] -= l; } }); }
  let e = 0; for (const c of o) yield* slices(n, 32768, (a, b) => { for (let i = a; i < b; i++) e += c[i] * c[i]; });
  const loud = 1 / Math.sqrt(e / 2), m = seam ? 0 : Math.floor(n * .1); for (const c of o) yield* slices(n, 32768, (a, b) => { for (let i = a; i < b; i++) c[i] *= loud * (i < n - m ? 1 : ss(0, m, n - i)); });
  return seam ? { L: o[0], R: o[1], every: secs - seam, again: 10 ** (-3 * (secs - seam) / t60), dull } : { L: o[0], R: o[1] };
}

PB.voices = { tools: { slices, fft, level, finish, ring, puff }, choir, solo, pipe, moon, village, bike, glass, star, ice, drop, horn, breath, hall };
})();
