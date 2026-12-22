/* Station 9. The Pillars of Creation, 5,700 light-years out.
   Dust columns light-years tall, printed like karst mountains standing in mist. */
(() => {
const { T, V, C, lerp, clamp, ss, rng, n2, fbm, TAU, ink, sky, mesh, merge, M4, paperRoad } = PB.kit, { keys, dir, stars } = PB.space;

/* ---- pillars, drawn the way they are cut: as silhouettes --------------
   Each is a sheaf of worn columns, like a karst tower: [foot x, height, radius, lean, how far it stands forward], in metres.
   The first three are loosely after the famous photograph: tallest on the left, a hooked one, a low horn, all bowing the same way. */
const TALL = [[0, 62, 7.2, .15, 0], [-8, 45, 5.4, .13, 1], [-14, 29, 4.6, .10, 2], [7, 41, 4.6, .16, 1.5], [13, 25, 4.2, .12, 2.5], [-3, 34, 5, .12, 4], [4, 21, 5.4, .08, 5], [-9, 15, 5, .04, 6], [-20, 15, 4.4, .02, 3]];
const HOOK = [[0, 42, 5.8, .20, 0], [-6, 29, 4.6, .16, 1.5], [-11, 17, 4.2, .08, 3], [7, 27, 4, .18, 2], [1, 20, 4.8, .1, 4], [12, 14, 3.8, .1, 3.5]];
const HORN = [[0, 26, 4.8, .42, 0], [-5, 17, 3.8, .25, 2], [6, 13, 3.8, .3, 2.5], [-10, 10, 3.4, .05, 3], [1, 9, 4.4, .1, 4]];
const WALL = [[4, 57, 5.2, .10, 0], [-6, 47, 6, .10, 1], [13, 37, 4.8, .15, 1.5], [-15, 33, 4.8, .08, 2], [-23, 19, 4.4, .02, 3], [19, 22, 4, .14, 3], [0, 31, 5.2, .1, 4], [9, 18, 5, .1, 5], [-9, 17, 5, .05, 5]];
/* turn columns into limbs: a waist, a rounded head, and a crown of small fingers reaching for the light */
const limbs = (cols, seed) => { const r = rng(seed), out = []; for (const [x0, top, w, lean, z] of cols) {
  const at = t => x0 + lean * top * t * t, chain = [[-.1, 1.5], [.14, 1.18], [.32, .98], [.48, .87], [.64, .80], [.78, .79], [.92, .95]].map(([t, k]) => [at(t), t * top, w * k]); out.push({ z, chain });
  const n = Math.round(lerp(2, 5, r())); for (let i = 0; i < n; i++) { const lead = i === 0, a = lead ? lerp(1.75, 1.1, r()) : lerp(1.2, .0, (i - r() * .5) / n), l = w * (lead ? lerp(.7, 1.15, r()) : lerp(.2, .5, r())), g = w * (lead ? lerp(.24, .34, r()) : lerp(.10, .17, r())), hx = at(.92) + Math.cos(a) * w * .72, hy = .92 * top + Math.sin(a) * w * .72, dx = Math.cos(a) * .55 + .28, dy = Math.sin(a) * .5 + .62; out.push({ z, chain: [[hx, hy, g * 1.6], [hx + dx * l * .6, hy + dy * l * .55, g * .8], [hx + dx * l * 1.1, hy + dy * l * 1.2, g * .62]] }); } }
  return out; };
/* bake a silhouette into a small texture: r = distance to the edge (inside negative), g = how squarely it faces the light.
   Heavy, so it runs in the prep generator and pauses every few rows */
const bake = function* (cols, x0, x1, top, seed, step = .32) {
  const W = Math.round((x1 - x0) / step), H = Math.round(top / step), sd = new Float32Array(W * H), hi = new Float32Array(W * H), face = new Float32Array(W * H), px = new Uint16Array(W * H * 4), half = T.DataUtils.toHalfFloat, L = V(.66, .52, .54).normalize();
  const bones = limbs(cols, seed).flatMap(({ z, chain: l }) => l.slice(1).map((b, i) => [l[i], b]).map(([a, b]) => { const R = Math.max(a[2], b[2]); return [...a, ...b, z, Math.min(a[0], b[0]) - R, Math.max(a[0], b[0]) + R, Math.min(a[1], b[1]) - R, Math.max(a[1], b[1]) + R]; }));
  for (let j = 0, q = 0; j < H; j++) { if (j % 4 === 0) yield; for (let i = 0; i < W; i++, q++) {
    let x = x0 + (i + .5) * step, y = (j + .5) * step; const wx = n2(x * .12 + seed, y * .10 + 50) - .5, wy = n2(x * .12 + 90, y * .12 + seed) - .5, c = n2(x * .42 + seed, y * .36 + 9) - .5, e = n2(x * 1.2 + 7, y * 1.0 + seed) - .5; x += wx * 4.6; y += wy * 4;
    let d = 9, h = 0; for (let n = 0; n < bones.length; n++) { const B = bones[n]; if (Math.max(B[7] - x, x - B[8], B[9] - y, y - B[10]) > d + .9) continue; const ax = B[0], ay = B[1], ar = B[2], bx = B[3], by = B[4], br = B[5], z = B[6], ux = bx - ax, uy = by - ay, t = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1)), R = lerp(ar, br, t), ex = x - ax - ux * t, ey = y - ay - uy * t, k = Math.sqrt(ex * ex + ey * ey) - R, m = clamp(.5 + (d - k) / 1.8); d = lerp(d, k, m) - .9 * m * (1 - m);
      if (k < 0) h = Math.max(h, z * .9 + Math.sqrt(-k * (2 * R + k)) * 1.05 + 1); }
    const d0 = d; d += c * 1.7 + e * .6; sd[q] = d; hi[q] = Math.min(h, 2.4 * Math.sqrt(Math.max(0, .4 - d0) * 2.6)) + 1.0 * Math.abs(n2(x * .20 + seed, y * .035 + 3) - .5) + 1.4 * wy + .22 * c;
  } }
  for (let j = 0, q = 0; j < H; j++) { if (j % 32 === 0) yield; for (let i = 0; i < W; i++, q++) {
    const F = sd[q] < 0 ? hi : sd, l = i ? q - 1 : q, r = i < W - 1 ? q + 1 : q, d = j ? q - W : q, u = j < H - 1 ? q + W : q; const gx = (F[r] - F[l]) / 2 / step, gy = (F[u] - F[d]) / 2 / step;
    face[q] = sd[q] < 0 ? (-gx * L.x - gy * L.y + L.z) / Math.hypot(gx, gy, 1) : (gx * L.x + gy * L.y) / (Math.hypot(gx, gy) + 1e-4);
  } }
  /* soften the creases by one texel so that the contour cut along them runs clean */
  for (let j = 0, q = 0; j < H; j++) { if (j % 16 === 0) yield; for (let i = 0; i < W; i++, q++) {
    let v = 0, n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= H || sd[y * W + x] < 0 !== sd[q] < 0) continue; const w = (2 - Math.abs(a)) * (2 - Math.abs(b)); v += face[y * W + x] * w; n += w; }
    px[q * 4] = half(sd[q]); px[q * 4 + 1] = half(v / n); px[q * 4 + 3] = half(1);
  } }
  const t = new T.DataTexture(px, W, H, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
  const g = new T.PlaneGeometry(x1 - x0, top); g.translate((x0 + x1) / 2, top / 2, 0); return { t, g, top };
};
/* the ink on them: dark dust, a plum plane, a rust plane and a pale edge where starlight eats it. Each step is a carved
   contour; strokes run down the faces as a painter draws rock; off the lit side the dust streams away in cut wisps */
const slim = asp => ss(1.5, .9, asp);                 // slim: 1 in a tall print, 0 in a wide one
const dust = (b, pal, o) => ink({ line: o.line, emit: 1, fog: o.fog ?? 1, grain: .8, side: T.DoubleSide, uniforms: { uTex: { value: b.t }, uPal: { value: pal.map(c => C(c)) }, uO: { value: new T.Vector2(b.top, o.near) } }, decl: 'uniform sampler2D uTex; uniform vec3 uPal[5]; uniform vec2 uO;', surf: `
  vec2 m=texture(uTex,vUv).xy, q=vP.xy; float d=m.x, v=m.y, near=sat(1.6-vD*uO.y), t=vP.y/uO.x;
  /* feet in the mist */
  float mist=smoothstep(.30,.036,t+.14*(n2(q*vec2(.10,.35))-.5));
  /* outside the edge: wisps, each a tongue that grows from the rock and tapers away. inside: four flat planes, the lit rim and the strokes */
  float s=q.x*.70-q.y*.72, a=q.x*.72+q.y*.70, wisp=n2(vec2(s*.95,uT*.05))+.35*n2(vec2(s*2.7,uT*.09));
  if(mist>.97) discard;
  float a1=aastep(.30,v), a2=aastep(.70,v), a3=aastep(.90,v), rim=aastep(-.30-.42*n2(q*.5),d)*step(.42,v);
  float st=abs(fract(q.x*.85+n2(vec2(q.x*.5,q.y*.16))*3.+q.y*.05)-.5)*2., dark=(1.-smoothstep(.0,.42,.30-v))*step(v,.30), turn=(1.-smoothstep(0.,.24,.70-v))*step(.30,v)*step(v,.70);
  float s1=aastep(1.02-.60*dark,st)*near*step(.02,dark), s2=aastep(1.02-.55*turn,st)*near*step(.02,turn);
  if(d>0.){
    if(v<.05||(d>.42&&wisp<.80+(d-.42)*.22+(1.-v)*.30)||mist>.5) discard; S.col=mix(uPal[4],uFogC[k],.25*sat(d*.2)); S.line=0.; S.id+=.5; }
  else {
    vec3 c=mix(uPal[0],uPal[1],max(a1,s1)); c=mix(c,uPal[2],max(a2,s2)); c=mix(c,uPal[3],a3); c=mix(c,uPal[4],rim);
    S.col=mix(c,uFogC[k],mist*.95); S.id+=a1*.13+a2*.29*(1.-rim)+a3*.17*(1.-rim)+rim*.4; S.line*=mix(.30,1.,smoothstep(-1.2,-.2,d))*(1.-mist); }` });

/* ---- mist in the manner of gold cloud screens: level bars with round ends, printed as one flat shape */
const bar = (x0, x1, y, h, P) => { const r = h / 2, n = 9, pts = []; for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI; pts.push([x0 + r + Math.cos(a) * r, y + Math.sin(a) * r]); } for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; pts.push([x1 - r + Math.cos(a) * r, y + Math.sin(a) * r]); } P.push([PB.kit.card(pts)]); };
const mistBand = (seed, w, rows, h) => { const r = rng(seed), P = [], q = []; let y = 0, c = 0; for (let i = 0; i < rows; i++) { const l = w * lerp(.35, 1, r()) * (i === 1 ? 1 : .8); c += (r() - .5) * w * .4; const hh = h * lerp(.75, 1.15, r()); q.push([c - l / 2, c + l / 2, y, hh]); y += hh * .72; }
  /* the bar in the middle reaches as far as both of its neighbours do, or a slit of sky is left between them */
  const [a, m, b] = q; m[0] = Math.min(m[0], Math.max(a[0], b[0]) - h); m[1] = Math.max(m[1], Math.min(a[1], b[1]) + h); q.forEach(e => bar(...e, P)); return merge(P); };
const mistInk = (a, b, w, o) => ink({ color: a, emit: 1, line: .4, fog: .15, grain: .7, uniforms: { uEnd: { value: C(b) } }, decl: 'uniform vec3 uEnd;', surf: `S.col=mix(S.col,uEnd,smoothstep(-.1,.9,vP.x/${w.toFixed(1)}+.35+.25*n2(vP.xy*vec2(.3,2.))));`, side: T.DoubleSide, ...o });

/* ---- a sea of gas: heaped billows on a ring round the rider, so it can turn past for ever.
   uv = (angle, depth below the crest), so contour lines run parallel to the crest */
const billows = (R, seed, size, base) => {
  const r = rng(seed), w = R * TAU, heaps = []; for (let x = 0; x < w - size * .6;) { const s = size * lerp(.45, 1.3, Math.pow(r(), 1.4)); heaps.push([x, s, (r() - .4) * size * .5]); x += s * lerp(.75, 1.25, r()); }
  const top = x => { let y = -size * .3; for (const [c, s, o] of heaps) { let d = Math.abs(x - c); d = Math.min(d, w - d); if (d < s) y = Math.max(y, o + Math.sqrt(s * s - d * d) * .72); } return y; };
  const n = Math.round(w / size * 9), pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, y = top(i % n / n * w), sx = Math.sin(a) * R, sz = -Math.cos(a) * R; pos.push(sx, base, sz, sx, y, sz); uv.push(a, y - base, a, 0); if (i < n) { const q = i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
const gasInk = (cols, R, size, o) => ink({ emit: 1, fog: .6, grain: 1, side: T.DoubleSide, uniforms: { uG: { value: cols.map(c => C(c)) } }, decl: 'uniform vec3 uG[4]; uniform mat4 projectionMatrix;' + PB.space.CALM, surf: `
  float d=vUv.y/${size.toFixed(2)}, w=n2(vec2(sin(vUv.x),cos(vUv.x))*${(R / size * 1.3).toFixed(2)}+d*vec2(.5,.8)+uG[3].x*50.+uT*.03)-.5; float a=aastep(.16+.16*w,d), b=aastep(.46+.7*w,d), e=aastep(1.0+1.3*w,d);${o.plain ? ' b=e=0.;' : ''}
  S.col=mix(uG[0],uG[1],a); S.col=mix(S.col,uG[2],b); S.col=mix(S.col,uG[3],e); S.id+=a*.21+b*.17+e*.13; S.line*=1.-.45*a;
  /* behind the rider it lies in one flat tone with no lines, and breaks up into level streaks round about */
  vec2 e2=gl_FragCoord.xy/uRes; float q=calm(e2*2.-1.,projectionMatrix,vec3(.05,.80,0.),vec2(.8,1.9)); q=smoothstep(.30,.62,q+.42*(n2(gl_FragCoord.xy/uPx*vec2(.012,.16))-.5)); S.col=mix(S.col,vec3(.89,.605,.447),q); S.line*=1.-q;`, ...o });

/* ---- the paper road, bent far away: a ribbon through points. Underfoot it is level; in the distance it turns its face to us, as a painter would draw it */
const ribbon = pts => {
  const cu = new T.CatmullRomCurve3(pts, false, 'centripetal'), n = 420, len = cu.getLength(), pos = [], uv = [], ix = [], eye = V(0, 2, 12);
  for (let i = 0; i <= n; i++) {
    const p = cu.getPointAt(i / n), t = cu.getTangentAt(i / n), far = ss(6, 60, Math.abs(p.z)), level = V(-t.z, 0, t.x).normalize(), facing = t.clone().cross(p.clone().sub(eye).normalize()); if (p.y < eye.y) facing.negate();
    const d = level.lerp(facing, far * .14 + .24 * ss(120, 260, -p.z)).normalize().multiplyScalar(1.15 * (1 + far * .5)), a = p.clone().sub(d), b = p.clone().add(d), L = i / n * len;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, b.x, b.y - .05 - far * .12, b.z); uv.push(L, 0, L, 1, L, 1.05); if (i < n) { const k = i * 3; ix.push(k, k + 1, k + 4, k, k + 4, k + 3, k + 1, k + 2, k + 5, k + 1, k + 5, k + 4); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
};

PB.world('pillars', {
  light: { dir: [.55, .62, .55], tint: '#ffefcf', shade: '#9a6f93' }, fog: { color: '#e9a883', near: 70, far: 520 }, shadow: '#d9b49a', ink: '#2a1224', grain: 1,
  /* a tall print sees only a slice of all this, so it is led past the parts in turn: the tall pillar, the road, the wall */
  shot: (p, asp) => ({ yaw: lerp(keys(p, [[0, -16], [.5, -2], [1, 16]]), keys(p, [[0, -16], [.42, 7], [1, 35]]), slim(asp)), pitch: keys(p, [[0, 4], [1, 1.5]]), size: keys(p, [[0, 4.2], [.45, 5.0], [1, 4.6]]), at: [keys(p, [[0, -.2], [.5, -.22], [1, .1]]), -.25] }),
  act: p => ({ rough: .05, air: .25, g: .2, look: [20, 14, -9] }),
  /* all of the carving is done ahead of time, a few milliseconds per frame: every yield is a place to pause */
  *prep(k) {
    const scene = new T.Group(), tall = yield* bake(TALL, -35, 32, 78, 3), hook = yield* bake(HOOK, -25, 28, 56, 8), horn = yield* bake(HORN, -18, 28, 38, 13), wall = yield* bake(WALL, -37, 36, 72, 31, .36);
    /* gas lit from behind the pillars, graded by hand from one bright place: gold, sage, teal, and rose above the sea */
    scene.add(sky({ stops: [[-1, '#c8452f'], [0, '#d9705a'], [1, '#0f4a54']], uniforms: { uSun: { value: new T.Vector2(.64, .56) } }, decl: 'uniform vec2 uSun;', surf: `
      vec2 m=vec2(q.x*asp,q.y), c=vec2((q.x-uSun.x)*min(asp,1.6)*.50,q.y-uSun.y); float w=fbm(m*vec2(1.1,2.6)+3.)-.5, r=length(c)+w*.13;
      col=mix(vec3(.975,.895,.700),vec3(.945,.760,.505),smoothstep(.02,.22,r)); col=mix(col,vec3(.610,.710,.590),smoothstep(.20,.38,r)); col=mix(col,vec3(.170,.450,.460),smoothstep(.34,.56,r)); col=mix(col,vec3(.040,.185,.240),smoothstep(.52,.86,r));
      col=mix(col,vec3(.880,.480,.345),smoothstep(.30,-.06,h+w*.25)*.95);` }));
    scene.add(stars({ seed: 77, n: 1500, bright: 0, size: 1.0, tint: ['#fbf3dc', '#fbf3dc', '#f6d9a0'] }));

    yield;
    /* new stars, still in their cradles: cut large, with rays */
    const r = rng(9), born = [[-29, 14, .22], [-19, 17, .13], [-9, 12.5, .30], [-4, 17.5, .15], [17, 15, .26], [21, 8, .12], [34, 16, .17], [41, 12, .28], [50, 16.5, .15], [57, 9, .22], [-42, 10, .26], [-51, 16, .16], [70, 14, .24]];
    scene.add(k.scatter(PB.space.rayed(12, 5.5), ink({ color: '#fff3d2', emit: 1, line: 0, fog: 0, grain: .1, side: T.DoubleSide }), born.length, i => PB.space.onSky(dir(born[i][0], born[i][1]), born[i][2], r())));

    yield;
    /* everything colossal is one rigid landscape that eases past while we ride */
    const land = new T.Group(); scene.add(land);
    const warm = ['#2b1830', '#54293f', '#a24a3c', '#d98a58', '#f8e2b0'], cool = ['#553450', '#78455a', '#b06a58', '#dc9a6c', '#f6dcab'], pale = ['#a06a6c', '#b67c70', '#d0937a', '#e6b48c', '#f3d6a6'];
    const put = (b, pal, line, near, x, y, z, s = 1, flip = 1) => { const o = mesh(b.g, dust(b, pal, { line, near }), x, y, z); o.scale.set(s * flip, s, 1); o.rotation.y = Math.atan2(-x, 12 - z) * .9; land.add(o); return o; };
    yield;
    /* the three of the photograph stand to the right, a wall of them to the left. Between them lies an open bay, all light, and the rider crosses it */
    const first = put(tall, warm, .95, .004, 66, -29, -105); put(hook, warm, .9, .004, 91, -22, -85); put(horn, warm, .85, .004, 102, -21, -59, 1.2);
    const last = put(wall, warm, .95, .004, -60, -25, -108); put(hook, warm, .9, .004, -122, -20, -96, 1.1, -1);
    put(hook, cool, .5, .003, -88, -20, -200, 1.3, -1); put(tall, cool, .5, .003, 170, -30, -210, 1.35, -1); put(horn, cool, .5, .003, -150, -20, -240, 1.6);
    put(tall, pale, .25, .002, -140, -36, -390, 2.1); put(tall, warm, .8, .004, 182, -30, -66, 1.1); put(hook, cool, .5, .003, 262, -26, -120, 1.5); put(horn, cool, .5, .003, -200, -20, -90, 1.6, -1); put(wall, pale, .25, .002, 380, -40, -190, 2); put(horn, pale, .25, .002, -50, -28, -400, 3); put(hook, pale, .25, .002, 104, -36, -410, 2.4, -1);
    yield;
    /* the road swings out to the right and behind the tall one, then winds up the sky over the bay until it is lost.
       The bay part is laid out as it is seen: degrees to the right of straight ahead, degrees up, metres off */
    const seen = [[44, 1, 156], [32, 2.4, 156], [21, 3.7, 160], [10, 4.6, 166], [0, 5.2, 174], [-6, 6.2, 184], [-5, 7.4, 196], [2, 8.2, 208], [10, 8.7, 220], [14, 9.6, 235], [12, 10.7, 255], [5, 11.3, 275], [0, 12, 300], [1.5, 12.9, 330], [6, 13.4, 365], [9, 14, 410], [7.5, 14.8, 470], [4, 15.3, 540], [4, 16, 640]].map(([a, e, d]) => dir(a, 0).multiplyScalar(d).setY(1.5 + d * Math.tan(e * TAU / 360)));
    const road = paperRoad({ mat: { line: .7 } }); road.geometry = ribbon([V(-240, -18, -190), V(-150, -18, -168), V(-84, -17, -146), V(-54, -15, -112), V(-56, -9, -66), V(-54, -2, -26), V(-38, 0, -6), V(-24, 0, 0), V(-12, 0, 0), V(0, 0, 0), V(12, 0, 0), V(26, 0, 0), V(42, 0, 0), V(58, 0, 0), V(84, -.5, -10), V(112, -1.5, -34), V(136, -1, -70), ...seen]); land.add(road);

    yield;
    /* the sea of gas in heaped rows, each turning past at its own pace, and a dark ceiling of colder gas hung upside down */
    const rows = [], gas = (R, y, size, cols, line, par, seed, o = {}) => { const m = mesh(billows(R, seed, size, -60), gasInk(cols, R, size, { line, ...o }), 0, y, 0); scene.add(m); rows.push([m, par / R]); return m; };
    gas(300, -20, 22, ['#f0c693', '#e39a75', '#d77f63', '#cf6a52'], .22, .02, 4);
    gas(165, -17, 13, ['#f3cf98', '#e08a66', '#d1614a', '#bd4636'], .4, .05, 5);
    yield;
    gas(95, -14, 9, ['#f4d6a0', '#dc7657', '#c74a36', '#a5342f'], .55, .09, 6);
    /* in a tall print the pillars stand right over the rider: there a bank of mist comes up in front of their feet, with its crest above her head */
    const bank = gas(100, 0, 9, ['#f3cf98', '#e39a72', '#e39a72', '#e39a72'], .5, .06, 21, { plain: 1 });
    gas(46, -9.5, 5, ['#f5dcab', '#d4603f', '#b83c30', '#8d2a30'], .7, .16, 7);
    yield;
    gas(25, -9.5, 3, ['#efb583', '#b83c30', '#8d2a30', '#6a2131'], .7, .28, 8);
    yield;
    gas(520, 172, 26, ['#5b9d92', '#2d7478', '#1c5a63', '#12434f'], .3, .03, 11, { fog: 0 }).scale.y = -1;
    gas(430, 158, 20, ['#3f8785', '#1b5660', '#113f4b', '#0c2f3b'], .4, .05, 12, { fog: 0 }).scale.y = -1;

    yield;
    /* bands of mist, each depth at its own pace */
    const mist = (seed, w, rows, h, a, b, n, L, par, y, z, line) => { const g = mistBand(seed, w, rows, h), r = rng(seed); scene.add(k.scatter(g, mistInk(a, b, w, { wrap: L, par, line }), n, i => M4((i + r() * .4) / n * L - L / 2, y + (r() - .5) * h * 5, z + i * .7, 0, 0, 0, [lerp(.7, 1.25, r()), 1, 1]), seed)); };
    mist(31, 130, 3, 4.0, '#fbeec8', '#f3cf96', 5, 900, .10, 20, -170, .3);
    mist(32, 62, 3, 2.1, '#fcf0cd', '#f2c98c', 5, 480, .22, 15, -84, .45);
    /* in a really tall print the bay is narrower, or it would be empty of pillars for too long */
    return { scene, update(f, p) { const s = slim(f.asp), n = ss(1.05, .85, f.asp); land.position.x = (1 - 2 * p) * (11 + 30 * s * (1 - s)) - 36 * s; first.position.x = 66 - 15 * n; last.position.x = -60 + 21 * n; bank.position.y = lerp(-30, 5.4 + 2 * p, s); bank.visible = s > 0; for (const [m, rate] of rows) m.rotation.y = f.s * rate % TAU; } };
  },
  build(k, scene, made) { scene.add(made.scene); return made; }
});
})();
