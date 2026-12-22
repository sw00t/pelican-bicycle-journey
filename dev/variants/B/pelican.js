/* The rider. An American white pelican (Pelecanus erythrorhynchos), a long-distance bird.
   Drawn the way a block cutter would: one unbroken contour from tail to crown, a few tapering
   inner lines, black flight feathers with the shafts carved out in white.
   Everything soft is rebuilt each frame from a small skeleton: spine, two wings, two legs, a pouch, a scarf.
   Side convention: wings are solved as if both were the right one (+z) and mirrored when written. */
(() => {
PB.pelican = (k) => {
  const { T, V, ink, mesh, clamp, lerp, ss, TAU, n1, h1, merge, M4, loft } = k, MT = PB.MOUNT, D2R = Math.PI / 180;
  const WHITE = '#f6f1e4', BILL = '#f3aa3a', POUCH = '#e8752b', LEG = '#e8722c', INDIGO = '#24407a';
  const group = new T.Group();

  /* ---- small tools ------------------------------------------------------ */
  const nlerp = (o, a, b, t) => o.set(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)).normalize();
  const ortho = (v, axis) => v.addScaledVector(axis, -v.dot(axis)).normalize();
  const env = (a, b, c, d, t) => ss(a, b, t) * (1 - ss(c, d, t));

  /* ---- several bendable grids in one draw call --------------------------
     defs: { m rows, n columns, closed, id }. done() works out smooth normals from the neighbours */
  const grids = (mat, defs, extra) => {
    let nv = 0, base = 0; for (const d of defs) nv += d.m * (d.n + 1);
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), id = new Float32Array(nv), ix = [], g = new T.BufferGeometry();
    const parts = defs.map(({ m, n, closed, id: gid = 0, flip }) => {
      const o = base, c = n + 1; base += m * c;
      for (let i = 0; i < m; i++) for (let j = 0; j <= n; j++) { const q = o + i * c + j; uv[q * 2] = j / n; uv[q * 2 + 1] = i / (m - 1); id[q] = gid; if (i < m - 1 && j < n) flip ? ix.push(q, q + c, q + 1, q + 1, q + c, q + c + 1) : ix.push(q, q + 1, q + c, q + 1, q + c + 1, q + c); }
      return { o, m, n,
        set(i, j, x, y, z) { const q = (o + i * c + j) * 3; P[q] = x; P[q + 1] = y; P[q + 2] = z; },
        done() { const s = flip ? -1 : 1; for (let i = 0; i < m; i++) { const i0 = o + Math.max(0, i - 1) * c, i1 = o + Math.min(m - 1, i + 1) * c; for (let j = 0; j <= n; j++) {
          const j0 = j ? j - 1 : closed ? n - 1 : 0, j1 = j < n ? j + 1 : closed ? 1 : n, r = o + i * c, a = (r + j0) * 3, b = (r + j1) * 3, e = (i0 + j) * 3, h = (i1 + j) * 3, q = (r + j) * 3;
          const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[h] - P[e], by = P[h + 1] - P[e + 1], bz = P[h + 2] - P[e + 2];
          const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = s / (Math.hypot(x, y, z) || 1); N[q] = x * l; N[q + 1] = y * l; N[q + 2] = z * l; } } } };
    });
    const pa = new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage), na = new T.BufferAttribute(N, 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('aId', new T.BufferAttribute(id, 1)); g.setIndex(ix);
    if (extra) extra(g, nv); const me = mesh(g, mat); group.add(me);
    return { parts, mesh: me, flush() { for (const p of parts) p.done(); pa.needsUpdate = na.needsUpdate = true; } };
  };

  /* GLSL: 1 where the form turns away from the eye. A bold line belongs to a contour, not to a seam */
  const RIM = `float rim(vec3 n,vec3 p){return 1.-smoothstep(.45,.75,abs(dot(n,normalize(cameraPosition-p))));}`;
  /* GLSL: when the rider is far off, thinner lines, so that the colours survive. lod is 0 far, 1 near */
  const LOD = `uniform mat4 projectionMatrix; float lod(float d,float least){return mix(least,1.,smoothstep(60.,190.,projectionMatrix[1][1]*.5*uRes.y/(d*uPx)));}`;
  /* GLSL: one cut of the gouge. A sliver of another id prints as a tapering key line; too fine for the pixel grid, it is left out */
  const STROKE = `void stroke(inout Surf S,float d,float w,float wt){float e=fwidth(d)+1e-6;w=w<e*.22?0.:max(w,e*.55);if(w<=0.)return;d=abs(d);if(d<w+e*4.)S.line=wt;if(d<w)S.id+=.217;}`;

  /* ---- spine: body, neck and head are one skin ---------------------------
     rows of [x, y, angle of travel, half height above, half height below, half width] */
  const smooth = (tab, n) => { const at = (i, c) => tab[clamp(i, 0, tab.length - 1)][c]; return Array.from({ length: n }, (_, q) => { const t = q / (n - 1) * (tab.length - 1), i = Math.min(tab.length - 2, Math.floor(t)), f = t - i; return tab[0].map((_, c) => { const a = at(i - 1, c), b = at(i, c), d = at(i + 1, c), e = at(i + 2, c); return b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }); }); };
  const NB = 22, NN = 20, NH = 13, COL = 26;
  const BODY = smooth([
    [-.565, 1.004, 5, .014, .016, .030], [-.525, 1.002, 6, .040, .040, .080], [-.445, 1.001, 7, .084, .074, .138], [-.335, 1.000, 9, .128, .146, .184], [-.205, 1.004, 15, .166, .266, .212],
    [-.070, 1.030, 24, .184, .296, .224], [.050, 1.078, 36, .172, .272, .214], [.130, 1.144, 50, .138, .212, .176], [.170, 1.212, 60, .100, .146, .124]], NB);
  /* head rows live in head space: x along the bill, origin inside the skull. Two sets: at rest, and with the head thrown back */
  const HEAD0 = smooth([[-.050, -.080, 66, .050, .052, .048], [-.044, -.036, 55, .056, .054, .052], [-.022, -.002, 34, .061, .055, .056], [.010, .010, 12, .058, .057, .057], [.042, .010, 1, .050, .053, .053], [.074, .004, -4, .038, .045, .045], [.100, -.002, -5, .022, .030, .032], [.115, -.004, -5, .008, .012, .014]], NH);
  const HEAD1 = smooth([[-.118, -.040, 20, .050, .054, .048], [-.076, -.022, 18, .054, .055, .052], [-.036, -.004, 14, .059, .056, .056], [.006, .006, 7, .057, .057, .057], [.042, .010, 1, .050, .053, .053], [.074, .004, -4, .038, .045, .045], [.100, -.002, -5, .022, .030, .032], [.115, -.004, -5, .008, .012, .014]], NH);

  const plumage = ink({ color: WHITE, line: 1, self: 1, cut: .34, cutF: 34, th: -.04, aid: 1, vdecl: 'in vec4 aLoc;', vary: 'vec4 vQ', vert: 'vP=aLoc.xyz; vQ=aLoc;', decl: STROKE + RIM + LOD, surf: `
    if(vQ.w<1.5){ S.line*=rim(N,vW);
      /* no seam where the scapulars leave the skin */
      float a=min(vUv.x,1.-vUv.x); if(vQ.w<.5&&vQ.x>-.32&&vQ.x<.12)S.line*=1.-smoothstep(.045,.08,a)*smoothstep(.31,.24,a); }
    else { /* bare skin from the gape to behind the eye; the forehead feathers run down to a point between */
      vec2 e=vec2((vQ.x-.050)/.062,(vQ.y+.004+.10*(vQ.x-.05))/(vQ.y>-.004?.044:.060)); float r=length(e)-1.; if(r<0.&&abs(vQ.z)>.012){S.col=vec3(.941,.588,.227);S.id+=.33;S.line=.42;}else if(vQ.x>.0)S.line=.6;
      if(vQ.x<-.012&&vQ.y>-.07){ float b=vQ.x+.040+.010*sin(vQ.y*160.)+.008*sin(vQ.y*330.+vQ.z*90.); if(b<0.&&vQ.y>-.055+.3*abs(vQ.z))S.col=vec3(.953,.886,.671); S.line*=smoothstep(-.012,.004,vQ.x)*.9; } }
    S.line*=lod(vD,.6);` });
  const spine = grids(plumage, [{ m: NB + NN + NH, n: COL, closed: 1 }], (g, nv) => g.setAttribute('aLoc', new T.BufferAttribute(new Float32Array(nv * 4), 4)));
  const loc = spine.mesh.geometry.attributes.aLoc, skin = spine.parts[0], cosT = [], sinT = []; for (let j = 0; j <= COL; j++) { cosT.push(Math.cos(j / COL * TAU)); sinT.push(Math.sin(j / COL * TAU)); }
  /* write one ring: centre c, n points up and back, s to the right */
  const ring = (i, c, n, s, hu, hd, w) => { for (let j = 0; j <= COL; j++) { const a = cosT[j], h = a > 0 ? a * hu : a * hd, q = sinT[j] * w; skin.set(i, j, c.x + n.x * h + s.x * q, c.y + n.y * h + s.y * q, c.z + n.z * h + s.z * q); } };
  /* the same rings at rest, so gouge marks and skin patches travel with the bird */
  const rest = (i, x, y, ang, hu, hd, w, part) => { const c = Math.cos(ang * D2R), s = Math.sin(ang * D2R); for (let j = 0; j <= COL; j++) { const h = cosT[j] > 0 ? cosT[j] * hu : cosT[j] * hd; loc.setXYZW(i * (COL + 1) + j, x - s * h, y + c * h, sinT[j] * w, part); } };
  BODY.forEach((r, i) => rest(i, ...r, 0)); for (let i = 0; i < NN; i++) { const t = (i + 1) / (NN + 1), r = lerp(.12, .05, t); rest(NB + i, .2, 1.25 + t * .4, 90, r, r, r, 1); } HEAD0.forEach((r, i) => rest(NB + NN + i, ...r, 2));

  /* ---- bill: upper mandible, breeding horn and nail, rigid on the head --- */
  const head = new T.Group(); group.add(head); head.matrixAutoUpdate = false;
  const BL = .600, BX = .052;                                     // bill length, and where it starts in head space
  const top = s => .027 - .040 * s + .014 * s * s, wid = s => s > .985 ? .008 : .043 * (1 - s) ** 1.6 + .0215 + .0125 * Math.exp(-(((s - .84) / .13) ** 2)) - .02 * ss(.93, 1, s), hgt = s => .046 * (1 - s) ** 1.6 + .0165;
  const bill = (() => {
    const rows = [0, .06, .14, .25, .38, .52, .66, .78, .87, .93, .97, .99].map(s => { const w = wid(s), h = hgt(s), y = top(s), x = BX + s * BL; return [[0, 1.08], [.38, .93], [.80, .84], [1, .42], [.96, .06], [.6, 0], [0, 0], [-.6, 0], [-.96, .06], [-1, .42], [-.80, .84], [-.38, .93]].map(([a, b]) => V(x, y - h + b * h, a * w)); });
    const nail = [[.955, .012, 0], [.985, .013, -.001], [1.01, .0125, -.006], [1.024, .010, -.016], [1.026, .006, -.028], [1.02, .0015, -.036]].map(([s, r, dy]) => Array.from({ length: 8 }, (_, j) => { const a = j / 8 * TAU; return V(BX + s * BL + Math.cos(a) * r * .5 * (s > 1.015 ? 1 : .3), top(1) - .006 + dy + Math.cos(a) * r * .7, Math.sin(a) * r); }));
    const hs = k.card([[-.034, 0], [-.026, .026], [-.010, .042], [.010, .043], [.020, .030], [.022, .012], [.030, 0]], { curve: 4, depth: .008 }); hs.translate(BX + .66 * BL, top(.66) - .004, -.004);
    return merge([[loft(rows, { caps: 1 }), { color: BILL, id: 0 }], [loft(nail, { caps: 1 }), { color: '#dd6426', id: 1 }], [hs, { color: '#f0a63c', id: 2 }]]);
  })();
  head.add(mesh(bill, ink({ vcol: 1, aid: 1, line: .8, cut: .2, cutF: 60, th: -.02, decl: STROKE + LOD, surf: ` S.line*=lod(vD,.3);
    float s=(vP.x-${BX.toFixed(3)})/${BL.toFixed(3)}; if(vP.x<.05+.95*${BL.toFixed(3)}&&vC.g>.6&&vC.g<.68){
      stroke(S,abs(vP.z)<.006&&N.y>.2?vP.z:1.,.0016*(1.-s),.3);
      float y=vP.y-(.027-.040*s+.014*s*s)+(.046*pow(max(1.-s,0.),1.6)+.0165)*.56; float px=length(vec2(dFdx(s),dFdy(s)))*uPx; if(abs(vP.z)>.006&&px<.0072) stroke(S,y,.0017*smoothstep(.0,.2,s)*smoothstep(.95,.5,s),.3);}` })));
  /* eyes: pale, small, a dark pupil; the lid is drawn in the shader so that it can hood and blink */
  const uLid = { value: .3 }, EYE = V(.030, .020, .0465);
  const eyes = merge([-1, 1].map(s => [new T.SphereGeometry(.0165, 18, 14), { m: M4(EYE.x, EYE.y, EYE.z * s, 0, -s * .16, 0, [1, 1, .62]), id: 0 }]));
  head.add(mesh(eyes, ink({ color: '#efe6c8', line: .5, emit: .8, uniforms: { uLid }, decl: 'uniform float uLid;' + LOD, surf: `
    vec2 e=(vP.xy-vec2(${EYE.x},${EYE.y}))/.0165; float lid=1.-uLid*2.+.16*e.x; if(e.y>lid||e.y<-.80){S.col=vec3(.88,.50,.19);S.id+=.4;S.line=.6;} else if(length(e-vec2(.10,-.04))<.45){S.col=vec3(.09,.10,.16);S.id+=.2;S.line=.0; if(length(e-vec2(.24,.15))<.095)S.col=vec3(.96,.94,.88);} S.line*=lod(vD,.2);` })));

  /* ---- pouch: hangs from the two rods of the lower jaw to the throat ----- */
  const NP = 19, PC = 14, pouchMat = ink({ color: POUCH, line: .95, cut: .3, cutF: 44, th: -.08, aid: 1, side: T.DoubleSide, decl: STROKE + LOD, surf: `S.line*=lod(vD,.35);
    float long_=1./(length(vec2(dFdx(vUv.y),dFdy(vUv.y)))*uPx+1e-5);          /* how many pixels the pouch measures: fewer folds when it is small */
    if(S.id>uId+.05){S.col=vec3(.945,.63,.21);S.line=mix(.18,.5,smoothstep(80.,200.,long_));} else { if(!gl_FrontFacing)S.col*=vec3(.93,.80,.78);
      /* stretch folds, from the jaw downwards, each a little shorter than the last */
      float a=abs(vUv.x-.5)*2.; for(int i=0;i<5;i++){float fi=float(i);float v0=.10+fi*.135+.03*(1.-a)*(1.-a)*(3.-fi);float reach=.62-.09*fi+.10*h11(fi*3.);if(long_<(mod(fi,2.)>.5?190.:80.))continue; stroke(S,vUv.y-v0,.0045*smoothstep(reach-.42,1.,a)*step(reach-.4,a),.26);} }` });
  const pouch = grids(pouchMat, [{ m: NP, n: PC, id: 0 }, { m: NP, n: 6, closed: 1, id: 1 }, { m: NP, n: 6, closed: 1, id: 1 }]);
  const sacRest = [.124, .118, .089, .054, .021], sac = sacRest.map(() => ({ p: V(), v: V(), t: V() })), sacD = Array.from({ length: 7 }, () => V());

  /* ---- feathers: every one a small bent blade in one buffer -------------- */
  const TS = [0, .24, .47, .66, .80, .90, .965, 1], NS = TS.length;
  const PROF = { round: [.55, .80, .96, 1, .93, .74, .45, .05], finger: [.55, .90, 1, .80, .60, .48, .30, .04], blade: [.55, .82, .96, 1, .95, .78, .46, .05], lance: [.45, .92, 1, .82, .56, .34, .16, .01], square: [.6, .78, .9, 1, 1.04, 1.04, .95, .66], thumb: [.18, .62, .92, 1, .95, .76, .46, .05] };
  /* f: per feather numbers for the shader: line at the tip, line along the side, black above, black below */
  const feathers = [], addF = o => { feathers.push(o); return o; };
  const LH = .265, LF = .345, LP = .145;                         // humerus, forearm, hand
  const vec = a => V(...a).normalize(), mixv = (a, b, t) => V(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)).normalize();
  for (const side of [1, -1]) {
    const row = (n, fn) => { for (let i = 0; i < n; i++) addF(Object.assign({ side, seed: feathers.length }, fn(i / (n - 1), i))); };
    /* primaries, inner to outer. phi: angle from straight back towards the wing tip when open */
    row(9, (t, i) => ({ kind: 'P', bone: 2, u: lerp(.05, 1, t), len: [.345, .375, .41, .445, .475, .50, .51, .50, .45][i], wid: .060, prof: PROF.finger, off: -.004, fold: mixv([-.975, -.09, -.13], [-.93, -.33, -.03], t), phi: lerp(20, 84, t ** .85), roll: .16, bend: .10 + .10 * t, f: [.9, .42, 1, 1], edge: i === 8 ? 1 : 0 }));
    /* secondaries, elbow to wrist: the outer half is black, the next two only underneath, the inner ones white */
    row(10, (t, i) => ({ kind: 'S', bone: 1, u: lerp(.02, .97, t), len: lerp(.315, .325, t), wid: .068, prof: PROF.blade, off: .000, fold: mixv([-.955, -.13, -.24], [-.955, -.20, -.17], t), phi: lerp(-6, 13, t), roll: .15, bend: .05, f: [.85, .34, i > 4 ? 1 : 0, i > 2 ? 1 : 0] }));
    /* tertials along the humerus */
    row(4, t => ({ kind: 'S', bone: 0, u: lerp(.35, .98, t), len: lerp(.27, .31, t), wid: .075, prof: PROF.blade, off: .003, fold: mixv([-.95, -.14, -.22], [-.955, -.13, -.24], t), phi: lerp(-16, -6, t), roll: .13, bend: .04, f: [.7, .3, 0, .0] }));
    /* greater coverts over them, and the white lining underneath */
    row(10, t => ({ kind: 'C', bone: 1, u: lerp(.03, .98, t), len: .185, wid: .064, prof: PROF.round, off: .012, offF: .030, fold: mixv([-.95, -.16, -.20], [-.95, -.26, -.10], t), phi: lerp(-5, 13, t), roll: .16, bend: .02, f: [.36, .22, 0, 0] }));
    row(3, t => ({ kind: 'C', bone: 0, u: lerp(.45, .97, t), len: .185, wid: .074, prof: PROF.round, off: .014, offF: .034, fold: mixv([-.95, -.18, -.16], [-.95, -.16, -.20], t), phi: lerp(-14, -6, t), roll: .16, bend: .02, f: [.36, .2, 0, 0] }));
    row(11, t => ({ kind: 'U', bone: 1, u: lerp(-.25, .97, t), len: lerp(.20, .175, t), wid: .062, prof: PROF.round, off: -.014, fold: mixv([-.95, -.14, -.22], [-.95, -.18, -.16], t), phi: lerp(-8, 13, t), roll: .16, bend: .02, f: [.34, .22, 0, 0] }));
    /* primary coverts: black above, white below */
    row(7, t => ({ kind: 'P', bone: 2, u: lerp(.0, .92, t), len: lerp(.15, .19, t), wid: .046, prof: PROF.round, off: .008, fold: mixv([-.975, -.09, -.13], [-.93, -.33, -.03], t), phi: lerp(20, 80, t ** .85), roll: .15, bend: .05, f: [.4, .3, 1, 1] }));
    row(7, t => ({ kind: 'U', bone: 2, u: lerp(.0, .92, t), len: lerp(.155, .17, t), wid: .050, prof: PROF.round, off: -.012, fold: mixv([-.975, -.09, -.13], [-.93, -.33, -.03], t), phi: lerp(18, 78, t ** .85), roll: .15, bend: .05, f: [.34, .22, 0, 0] }));
    /* thumb (alula): short black feathers that close over the bar, and ring the bell */
    row(2, (t, i) => ({ kind: 'A', bone: 2, u: .02, i, len: [.092, .088][i], wid: .042, prof: PROF.thumb, off: .012, fold: vec([lerp(.88, .60, t), lerp(-.34, -.62, t), .18]), phi: lerp(82, 96, t), roll: .1, bend: -.45, f: [.6, .5, 1, 1] }));
    /* scapulars fall from the back over the root of the wing: laid along the skin, pushed out over the folded sleeve */
    row(5, t => { const an = lerp(46, 88, t) * D2R, on = (i, o) => { const r = BODY[i], q = r[2] * D2R, h = Math.cos(an) * (r[3] + o), z = Math.sin(an) * (r[5] + o); return V(r[0] - Math.sin(q) * h, r[1] + Math.cos(q) * h, z); }, at = on(16, -.022), d = on(8, .034).sub(at).normalize(), n = on(16, .1).sub(at).normalize();
      return { kind: 'B', at, dirB: d, nB: n, atF: at.clone().add(V(-.005, .0, .055 * t)), dirF: d.clone().add(V(0, -.10 * t, .30 * t)).normalize(), len: lerp(.38, .32, t), wid: .092, prof: PROF.blade, roll: -.12, bend: -.03, f: [.42, .26, 0, 0] }; });
  }
  /* tail: short and square, a shallow roof */
  for (let i = 0; i < 7; i++) { const t = i / 6 * 2 - 1; addF({ kind: 'T', side: 1, seed: 300 + i, at: V(-.430, 1.010 - .022 * t * t, t * .062), len: .285 + .006 * t * t, wid: .078, prof: PROF.square, dirB: vec([-.95, .04 - .07 * t * t, t * .20]), nB: vec([-.05, 1, t * .75]), roll: t > 0 ? .10 : -.10, bend: .02, f: [.85, i % 6 ? .24 : .95, 0, 0] }); }
  /* crest: a few pale yellow plumes, lying close to the nape and shaggy at the ends */
  for (let i = 0; i < 11; i++) { const q = i / 10, z = i % 2 ? 1 : -1; addF({ kind: 'N', side: 1, seed: 340 + i, at: V(lerp(-.018, -.066, q), lerp(.050, -.050, q), z * lerp(.010, .020, h1(i))), len: lerp(.070, .092, Math.sin(q * 3)) * lerp(.85, 1.12, h1(i + 3)), wid: .024, prof: PROF.lance, dirB: vec([-.90, lerp(.12, -.86, q), z * .10]), nB: vec([.1, .3, z]), roll: 0, bend: -.10, f: [.6, .5, 0, 0], tint: '#f3e2ab' }); }

  const NF = feathers.length, FV = NS * 3, fP = new Float32Array(NF * FV * 3), fN = new Float32Array(NF * FV * 3);
  const plumes = (() => {
    const uv = new Float32Array(NF * FV * 2), id = new Float32Array(NF * FV), F = new Float32Array(NF * FV * 4), col = new Float32Array(NF * FV * 3), ix = [], c = new T.Color();
    feathers.forEach((f, q) => { f.q = q; f.d = V(); c.set(f.tint || WHITE); for (let i = 0; i < NS; i++) for (let j = 0; j < 3; j++) { const p = q * FV + i * 3 + j; uv[p * 2] = j / 2; uv[p * 2 + 1] = TS[i]; id[p] = q + 1; F.set(f.f, p * 4); if (f.edge) F[p * 4 + 1] = j === 0 ? .95 : .4; col.set([c.r, c.g, c.b], p * 3); if (i < NS - 1 && j < 2) f.side > 0 ? ix.push(p, p + 1, p + 3, p + 1, p + 4, p + 3) : ix.push(p, p + 3, p + 1, p + 1, p + 3, p + 4); } });
    const g = new T.BufferGeometry(), dyn = a => new T.BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', dyn(fP)); g.setAttribute('normal', dyn(fN)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('aId', new T.BufferAttribute(id, 1)); g.setAttribute('aF', new T.BufferAttribute(F, 4)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(ix);
    return g;
  })();
  const uOpen = { value: 0 };
  group.add(mesh(plumes, ink({ vcol: 1, aid: 1, side: T.DoubleSide, line: .4, th: -.04, uniforms: { uOpen }, vdecl: 'in vec4 aF;', vary: 'vec4 vF', vert: 'vF=aF;', decl: 'uniform float uOpen;' + LOD, surf: `
    float u=vUv.x,v=vUv.y,e=fwidth(u)+1e-5,pw=1./(e*uPx),near=smoothstep(6.,17.,pw);
    /* lines start at the tip and die away towards the root; sooner when the wing is folded */
    float side=vF.y*(vF.y>.9?1.:smoothstep(mix(.42,.05,uOpen),mix(.95,.6,uOpen),v)); S.line=mix(side*mix(.2,1.,near),vF.x*(vF.x>.6?1.:mix(.1,1.,near)),smoothstep(.80,.95,v))*lod(vD,.5)*mix(.35,1.,smoothstep(.04,.28,abs(dot(N,normalize(cameraPosition-vW)))));
    if((gl_FrontFacing?vF.z:vF.w)>.5){ S.col=vec3(.149,.169,.239);
      /* white-line cutting: the shaft, and a sliver of light down the leading vane */
      float sh=abs(u-.42-.03*v)/e/uPx, ed=u/e/uPx; float a=(1.-smoothstep(.45,1.1,sh))*smoothstep(1.,.55,v)*near*.65; a=max(a,(1.-smoothstep(.4,1.,abs(ed-2.7)))*smoothstep(.25,.5,v)*smoothstep(1.,.85,v)*near*.8); S.col=mix(S.col,vec3(.70,.72,.76),a); }` })));

  /* write one feather: root r, along d, facing n. bend lifts the tip towards n, roll laps it over its neighbour */
  const blade = (f, r, d, n, L, bend, roll) => {
    let sx = d.y * n.z - d.z * n.y, sy = d.z * n.x - d.x * n.z, sz = d.x * n.y - d.y * n.x; const sl = 1 / (Math.hypot(sx, sy, sz) || 1); sx *= sl; sy *= sl; sz *= sl;
    const nx = sy * d.z - sz * d.y, ny = sz * d.x - sx * d.z, nz = sx * d.y - sy * d.x, m = f.side; let p = f.q * FV * 3;
    for (let i = 0; i < NS; i++) {
      const t = TS[i], w = f.wid * f.prof[i] * .5, b = bend * L * t * t, cx = r.x + d.x * L * t + nx * b, cy = r.y + d.y * L * t + ny * b, cz = r.z + d.z * L * t + nz * b, tb = 2 * bend * t;
      for (let j = -1; j < 2; j++) { const h = -j * roll * w - (j ? w * .10 : 0), a = j * .20; fP[p] = cx + sx * j * w + nx * h; fP[p + 1] = cy + sy * j * w + ny * h; fP[p + 2] = (cz + sz * j * w + nz * h) * m;
        const ax = nx - d.x * tb + sx * a, ay = ny - d.y * tb + sy * a, az = nz - d.z * tb + sz * a, l = 1 / Math.hypot(ax, ay, az); fN[p] = ax * l; fN[p + 1] = ay * l; fN[p + 2] = az * l * m; p += 3; }
    }
  };

  /* ---- the sleeve: skin and small coverts from shoulder to wrist, and the hand --- */
  const NA = 20, AC = 18, NHd = 6, sleeveMat = ink({ color: WHITE, line: .95, th: -.04, cut: .3, cutF: 34, aid: 1, uniforms: { uOpen }, decl: 'uniform float uOpen;' + RIM + LOD, surf: `
    bool hand=S.id>uId+.1; S.id=uId; if(hand)S.line*=smoothstep(.12,.4,vUv.y); else {
      float x=min(vUv.x,1.-vUv.x), y=vUv.y; float px=1./(fwidth(y)*11.*uPx+1e-5);
      S.line=.95*rim(N,vW)*lod(vD,.6)*smoothstep(.24,mix(.62,.52,uOpen),y);
      /* rows of small coverts, scallop under scallop, cut finer towards the front */
      for(int r=0;r<2;r++){ float fr=float(r), c=y*(13.-fr*1.5)+.5*mod(fr,2.), f=fract(c)-.5, e=.235+fr*.095+.050*(1.-4.*f*f);
        if(x<e){ if(x>.12){S.id+=.12*(1.+fr)+.31*mod(floor(c),2.);S.line=(.20+.05*fr)*smoothstep(e-.075,e-.012,x)*smoothstep(8.,18.,px)*smoothstep(.03,.14,y)*smoothstep(1.-.35*fr,.86-.42*fr*(1.-uOpen),y);} break; } }
    }` });
  const sleeve = grids(sleeveMat, [{ m: NA, n: AC, closed: 1 }, { m: NA, n: AC, closed: 1, id: 1, flip: 1 }, { m: NHd, n: 8, closed: 1, id: 2 }, { m: NHd, n: 8, closed: 1, id: 2, flip: 1 }]);

  /* ---- legs: drumstick, shank, webbed foot. Two instances each ------------ */
  const L1 = .335, L2 = .30, lathe = (prof, rs = 12) => loft(prof.map(([y, r, x = 0]) => Array.from({ length: rs }, (_, j) => { const a = j / rs * TAU; return V(x + Math.cos(a) * r, y, Math.sin(a) * r); })), { caps: 1 });
  const thighG = merge([[lathe([[.07, .05], [.03, .088], [-.03, .098], [-.09, .086], [-.14, .062], [-.18, .040], [-.20, .027], [-.205, .014]], 14), { color: WHITE, id: 0 }], [lathe([[-.17, .018], [-.26, .0175], [-L1 + .03, .020], [-L1, .025], [-L1 - .014, .021], [-L1 - .024, .010]]), { color: LEG, id: 1 }]]);
  const shankG = lathe([[.012, .012], [0, .022], [-.03, .0195], [-.10, .017], [-.20, .017], [-L2 + .03, .020], [-L2, .024], [-L2 - .012, .016]]);
  const footG = (() => { /* sole flat on y = 0, origin at the ball of the foot, toes forward, the fourth toe joined on the inside (-z) */
    const o = [[-.082, .004, .018], [-.060, -.026, .016], [-.018, -.064, .010], [.006, -.070, .007], [.026, -.050, .009], [.052, -.048, .009], [.088, -.058, .008], [.106, -.056, .006], [.106, -.034, .008], [.112, -.016, .009], [.140, -.004, .009], [.154, .006, .006], [.144, .018, .008], [.112, .024, .009], [.108, .040, .008], [.122, .058, .006], [.108, .066, .007], [.070, .056, .010], [.010, .042, .013], [-.050, .028, .016]];
    const n = o.length, q = o.map(p => p.slice()), rows = [q.map(p => V(-.045 + (p[0] + .045) * .55, 0, p[1] * .55)), q.map(p => V(p[0], 0, p[1])), q.map(p => V(p[0], p[2], p[1])), q.map(p => V(-.045 + (p[0] + .045) * .62, .021, p[1] * .6)), q.map(p => V(-.052 + (p[0] + .045) * .2, .036, p[1] * .32)), q.map(p => V(-.055 + (p[0] + .045) * .06, .046, p[1] * .2))];
    return loft(rows, { caps: 1 }); })();
  const inst = (g, m) => { const o = new T.InstancedMesh(g, m, 2); o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.frustumCulled = false; group.add(o); return o; };
  const thigh = inst(thighG, ink({ vcol: 1, aid: 1, line: 1, cut: .3, cutF: 34, th: -.04, decl: LOD, surf: 'if(vC.b>.7)S.line=smoothstep(.02,-.10,vP.y)*.95; else S.line=.8; S.line*=lod(vD,.4);' }));
  const shank = inst(shankG, ink({ color: LEG, line: .8, th: -.02, decl: STROKE + LOD, surf: `S.line*=lod(vD,.35);if(vP.y<-.05&&vP.y>-.25){float b=fract(vP.y*25.);if(N.x>.35&&fwidth(vP.y)*uPx<.0016)stroke(S,b-.5,.03,.2);}` }));
  const foot = inst(footG, ink({ color: LEG, line: .85, th: -.02, decl: LOD + `float toe(vec2 p,vec2 b){vec2 a=vec2(-.06,.0);float h=clamp(dot(p-a,b-a)/dot(b-a,b-a),0.,1.);return length(p-a-(b-a)*h);}`, surf: `S.line*=lod(vD,.35);
    /* four toes stand up out of the web; claws are dark */
    vec2 p=vP.xz; float a=min(min(toe(p,vec2(.150,.006)),toe(p,vec2(.102,-.052))),min(toe(p,vec2(.118,.060)),toe(p,vec2(.002,-.066))));
    float w=.0085; if(vP.y>.004){ if(a>w){S.col*=vec3(1.0,.90,.86);S.id+=.13;S.line=.3;}else if(a>w-.004)S.line=.3; } if(p.x>.142||(p.x>.098&&p.y<-.048)||(p.x>.112&&p.y>.054)||(p.y<-.066)){S.col=vec3(.17,.15,.2);}` }));

  /* ---- scarf: a turn round the neck and two tails on a spring chain -------- */
  const tails = [{ n: 13, L: .058, w: .092, z: .016, k: 0 }, { n: 10, L: .056, w: .082, z: -.014, k: 1 }];
  const SW = 18, scarfMat = ink({ color: INDIGO, line: .9, aid: 1, side: T.DoubleSide, th: -.12, shade: '#182a55', decl: STROKE + LOD, surf: `S.line*=lod(vD,.45);
    if(S.id<uId+.12){ float v=vUv.y; if(abs(v-.90)<.012||abs(v-.945)<.012)S.col=vec3(.93,.90,.82); stroke(S,vUv.x-.38-.16*sin(v*5.+uT*.6),.012*smoothstep(.0,.15,v)*smoothstep(.7,.2,v),.25); }
    else stroke(S,abs(vUv.x-.42)-.0+.12*sin(vUv.y*TAU*2.),.03*smoothstep(.9,.4,vUv.y),.25);` });
  const scarf = grids(scarfMat, [{ m: 37, n: 4, id: 0 }, { m: 28, n: 4, id: 1 }, { m: SW + 1, n: 8, closed: 1, id: 3 }, { m: 5, n: 8, closed: 1, id: 4 }]);
  for (const s of tails) { s.p = Array.from({ length: s.n }, () => V()); s.a = new Float32Array(s.n * 4); }   // per link: rise, its speed, drift sideways, its speed

  /* ---- the fish, for the gulp -------------------------------------------- */
  const fishG = merge([[loft([[-.050, .003], [-.035, .010], [-.010, .019], [.018, .019], [.036, .012], [.047, .002]].map(([x, r]) => Array.from({ length: 10 }, (_, j) => V(x, Math.cos(j / 10 * TAU) * r, Math.sin(j / 10 * TAU) * r * .5))), { caps: 1 }), { id: 0 }], [k.card([[-.045, 0], [-.078, .024], [-.068, 0], [-.078, -.024]], { depth: .003 }), { id: 1 }]]);
  const fish = mesh(fishG, ink({ color: '#a9c7d8', shade: '#5d7fa6', line: .7, aid: 1, surf: 'if(vP.y<-.002)S.col=vec3(.93,.95,.93); if(length(vP.xy-vec2(.032,.004))<.0035)S.col=vec3(.08,.1,.16);' })); fish.visible = false; group.add(fish);

  /* ---- everything the pose is made of ------------------------------------- */
  const q = () => V(), Bm = new T.Matrix4(), Bq = new T.Quaternion(), Be = new T.Euler(), Hq = new T.Quaternion(), Hm = new T.Matrix4(), He = new T.Euler(0, 0, 0, 'YZX'), one = V(1, 1, 1);
  const seat = V(MT.saddle.x, MT.saddle.y, 0), H0 = V(.300, 1.690, 0);
  const st = { on: 0, roll: 0, pitch: 0, bump: 0, yaw: 0, tip: 0, t: 0 };
  const c = q(), tn = q(), nn = q(), sv = q(), a = q(), b = q(), t0 = q(), t1 = q(), p0 = q(), p1 = q(), sB = q(), sH = q(), TA = q(), hc = q(), look = q(), tmp = q(), tmp2 = q(), neckAt = q(), neckN = q(), neckS = q(), neckT = q(), prevHead = q(), hip = q(), heel = q();
  const w = { S: q(), E: q(), W: q(), H: q(), bone: [q(), q(), q()], nor: [q(), q(), q()], bs: [q(), q(), q()], cs: [q(), q(), q()], ns: [q(), q(), q()], G: q(), hf: q(), ff: q(), pf: vec([-.95, -.27, .10]), nf: vec([.02, .30, .95]), over: vec([.55, .65, .55]), pole: vec([-1, -.28, .62]), f: q(), r: q(), n: q(), LE: q(), BE: q(), fL: q(), fB: q(), cc: q(), b0: q(), b1: q() };

  /* two-bone solve: joint from root a to target b, bending towards pole. result in o */
  const ik = (o, A, B, l1, l2, pole) => { tmp.copy(B).sub(A); const d0 = tmp.length(), d = clamp(d0, Math.abs(l1 - l2) + .01, (l1 + l2) * .9995); tmp.multiplyScalar(1 / d0); const x = (l1 * l1 + d * d - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); tmp2.copy(pole); ortho(tmp2, tmp); return o.copy(A).addScaledVector(tmp, x).addScaledVector(tmp2, h); };

  const SWEEP = [-.16, .34, -.22], RAISE = [-.30, -.27, -.20], HAND0 = [.024, .030, .026, .021, .015, .004], HAND1 = [.030, .037, .031, .023, .015, .004], lift = [0, 0, 0], open = [0, 0, 0], AXES = ['x', 'y', 'z'];

  /* ---- a wing, solved on the right and written on `side` ------------------- */
  const wing = (f, side, si, ruf, lift0) => {
    const e = f.spread, e1 = ss(0, .8, e), e2 = ss(.05, .92, e), e3 = ss(.16, 1, e), beat = st.t * TAU / 3.6, fl = Math.sin(beat), fl2 = Math.sin(beat - .75), fl3 = Math.sin(beat - 1.35);
    w.S.set(.070, 1.105, lerp(.150, .085, e) * side).applyMatrix4(Bm); w.S.z *= side;
    /* riding: the wrist rests on the bar */
    w.G.copy(MT.grip); w.G.z *= side; w.G.copy(PB.steer(w.G, f.steer || 0)); w.G.z *= side; w.G.y += .034; w.G.x -= .010; w.G.z += .020;
    ik(w.E, w.S, w.G, LH, LF, w.pole); w.hf.copy(w.E).sub(w.S).normalize(); w.ff.copy(w.G).sub(w.E).normalize();
    /* open: shoulder up, wrist forward, tip a little lower, leading edge raised */
    lift[0] = 43 + 14 * fl; lift[1] = 35 + 12 * fl2; lift[2] = 18 + 15 * fl3; open[0] = e1; open[1] = e2; open[2] = e3;
    for (let i = 0; i < 3; i++) { const el = lift[i] * D2R; w.bs[i].set(SWEEP[i], Math.sin(el), Math.cos(el)).normalize(); w.cs[i].set(-1, RAISE[i], 0); ortho(w.cs[i], w.bs[i]); w.ns[i].crossVectors(w.cs[i], w.bs[i]); }
    nlerp(w.bone[0], w.hf, w.bs[0], e1); nlerp(w.bone[1], w.ff, w.bs[1], e2); nlerp(w.bone[2], w.pf, w.bs[2], e3);
    for (let i = 0; i < 3; i++) { nlerp(w.nor[i], w.nf, w.ns[i], open[i]); ortho(w.nor[i], w.bone[i]); }
    const big = 1 + .20 * e; w.E.copy(w.S).addScaledVector(w.bone[0], LH * big); w.W.copy(w.E).addScaledVector(w.bone[1], LF * big); w.H.copy(w.W).addScaledVector(w.bone[2], LP * big);

    /* sleeve: from the straight front edge (shoulder to wrist) back to the bent bones */
    const g = sleeve.parts[si], kn = LH / (LH + LF); w.f.copy(w.W).sub(w.S).normalize();
    for (let i = 0; i < NA; i++) {
      const u = (i / (NA - 1)) ** 1.35, v = u < kn ? u / kn : (u - kn) / (1 - kn), mu = ss(kn - .3, kn + .3, u), arch = Math.sin(Math.pow(u, .75) * Math.PI) * (1 - e);
      w.LE.lerpVectors(w.S, w.W, u); u < kn ? w.BE.lerpVectors(w.S, w.E, v) : w.BE.lerpVectors(w.E, w.W, v);
      nlerp(w.n, w.nor[0], w.nor[1], mu); w.fL.crossVectors(w.n, w.f).normalize(); w.b0.crossVectors(w.bone[0], w.nor[0]); w.b1.crossVectors(w.bone[1], w.nor[1]); nlerp(w.fB, w.b0, w.b1, mu);
      /* rounded off at both ends when folded; open, it runs on into the hand */
      const cap = lerp(Math.sqrt(1 - ss(.82, 1.12, u) ** 2) * (u > .99 ? .35 : 1), u > .99 ? .6 : 1, e) * lerp(Math.sqrt(.02 + .98 * ss(0, .30, u)), 1, e), r = lerp(.066, .036, ss(0, .9, u)) * cap, th = (lerp(.060, .030, ss(0, .9, u)) + ruf * .012) * cap;
      w.LE.addScaledVector(w.fL, r + .034 * arch); w.BE.addScaledVector(w.fB, r * .9 + .012); c.addVectors(w.LE, w.BE).multiplyScalar(.5); a.subVectors(w.LE, w.BE).multiplyScalar(.5);
      for (let j = 0; j <= AC; j++) { const an = j / AC * TAU, ca = Math.cos(an), sa = Math.sin(an) * th * (Math.sin(an) > 0 ? 1.15 : .7); g.set(i, j, c.x + a.x * ca + w.n.x * sa, c.y + a.y * ca + w.n.y * sa, (c.z + a.z * ca + w.n.z * sa) * side); }
    }
    const gh = sleeve.parts[si + 2]; w.cc.crossVectors(w.bone[2], w.nor[2]);
    for (let i = 0; i < NHd; i++) { const u = i / (NHd - 1), r = lerp(HAND0[i], HAND1[i], e); i ? c.lerpVectors(w.W, w.H, (i - 1) / (NHd - 2)) : c.copy(w.W).addScaledVector(w.bone[2], -.012 * (1 - e)).addScaledVector(w.bone[1], -.05 * e); for (let j = 0; j <= 8; j++) { const an = j / 8 * TAU, ca = -Math.cos(an) * r, sa = Math.sin(an) * r * .8; gh.set(i, j, c.x + w.cc.x * ca + w.nor[2].x * sa, c.y + w.cc.y * ca + w.nor[2].y * sa, (c.z + w.cc.z * ca + w.nor[2].z * sa) * side); } }

    /* feathers hang on the bones */
    const air = f.air ?? 1, tm = st.t;
    for (const F of feathers) {
      if (F.side !== side || F.bone === undefined) continue; const B = F.bone, eb = B === 0 ? e1 : B === 1 ? e2 : e3;
      w.r.copy(B === 0 ? w.S : B === 1 ? w.E : w.W).addScaledVector(w.bone[B], F.u * big * (B === 0 ? LH : B === 1 ? LF : LP)); if (F.u < 0) w.r.copy(w.E).addScaledVector(w.bone[0], F.u * LF);
      w.n.copy(w.nor[B]); const off = F.offF ? lerp(F.offF, F.off, eb) : F.off;
      const ph = F.phi * D2R, cp = Math.cos(ph), sp = Math.sin(ph); a.copy(w.cs[B]).multiplyScalar(cp).addScaledVector(w.bs[B], sp); nlerp(F.d, F.fold, a, eb);
      /* wind in the trailing feathers, a shake, or no weight at all */
      const s = F.seed, fl0 = F.kind === 'P' || F.kind === 'S' ? (F.kind === 'P' ? .030 : .012) * air * (1 - .4 * eb) : .004, wob = Math.sin(tm * 13 + s * 1.9) * .6 + Math.sin(tm * 21 + s * 3.7) * .4, li = fl0 * wob + ruf * (F.kind === 'S' || F.kind === 'P' ? .35 : 1) * (.26 + .42 * Math.sin(s * 2.4 + tm * 34)) + lift0 * (.05 + .05 * Math.sin(tm * .9 + s));
      let L = F.len * big, bend = lerp(-.03, F.bend + .05 * (B === 2 ? -fl3 : 0), eb);
      if (F.kind === 'A') { bend = lerp(F.bend, .02, eb); L *= 1 - .25 * eb; w.r.addScaledVector(F.d, -.024); if (side > 0 && f.ring > 0) { const go = Math.sin(clamp(f.ring) * Math.PI) * (1 - e); tmp.copy(MT.bell).sub(w.r).normalize(); F.d.lerp(tmp, go * (F.i ? .6 : 1)).normalize(); L = lerp(L, .15, go * (F.i ? .3 : 1)); bend *= 1 - go; } w.n.copy(nlerp(tmp2, w.over, w.nor[2], eb)); }
      ortho(w.n, F.d); F.d.addScaledVector(w.n, li).normalize(); ortho(w.n, F.d); w.r.addScaledVector(w.n, off);
      blade(F, w.r, F.d, w.n, L, bend, F.roll);
    }
  };

  /* ---- each frame ----------------------------------------------------------- */
  const update = f => {
    const dt = Math.min(.05, f.dt || 0), g = f.g ?? 1, air = f.air ?? 1, stop = f.stop || 0, cad = f.cad ?? 1, tr = f.trick, tt = tr ? tr.t : 0, first = !st.on; st.on = 1; st.t = f.t || 0; const t = st.t, e = f.spread || 0; uOpen.value = e;
    const ease = (now, to, rate) => first ? to : lerp(now, to, 1 - Math.exp(-dt * rate));

    /* tricks, as a few envelopes */
    const yawn = tr && tr.id === 'yawn' ? env(0, .30, .70, 1, tt) : 0, gape = tr && tr.id === 'yawn' ? env(.10, .36, .66, .88, tt) : 0;
    const shake = tr && tr.id === 'ruffle', rufH = shake ? env(0, .12, .35, .55, tt) : 0, rufB = shake ? env(.12, .32, .60, .84, tt) : 0, rufT = shake ? env(.40, .62, .80, 1, tt) : 0, rat = tt * TAU * 15;
    const gulp = tr && tr.id === 'gulp', toss = gulp ? env(0, .10, .14, .20, tt) : 0, wait = gulp ? env(.10, .22, .42, .47, tt) : 0, swallow = gulp ? env(.44, .54, .86, 1, tt) : 0;

    /* body: sits on the saddle, rocks from the hips with the pedals, leans to the planted foot at a stop */
    const ped = f.crank || 0, rock = Math.min(1.2, cad) * (1 - stop), breathe = Math.sin(t * 1.5) * .004;
    Be.set(Math.sin(ped) * .030 * rock + stop * .10 + rufB * Math.sin(rat) * .07, Math.cos(ped) * .018 * rock, .012 * Math.sin(ped * 2 + .6) * rock + e * .10 - stop * .02);
    Bq.setFromEuler(Be); Bm.makeRotationFromQuaternion(Bq); a.copy(seat).applyQuaternion(Bq); Bm.setPosition(seat.x - a.x, seat.y - a.y + .008 * Math.cos(ped * 2) * rock + (1 - g) * .012, seat.z - a.z);
    const puff = 1 + breathe + rufB * .10 + rufT * .03; sB.set(0, 0, 1).applyQuaternion(Bq);
    BODY.forEach((r, i) => { const an = r[2] * D2R; c.set(r[0], r[1], 0).applyMatrix4(Bm); nn.set(-Math.sin(an), Math.cos(an), 0).applyQuaternion(Bq); ring(i, c, nn, sB, r[3] * puff, r[4] * puff, r[5] * puff); });

    /* head: held still in the air while the bicycle works underneath it */
    st.roll = ease(st.roll, (f.sway || 0) + (f.roll || 0), 1.6); st.pitch = ease(st.pitch, f.pitch || 0, 1.6); st.bump = ease(st.bump, f.bump || 0, 1.6);
    const dr = clamp((f.sway || 0) + (f.roll || 0) - st.roll, -.2, .2), dp = clamp((f.pitch || 0) - st.pitch, -.2, .2), db = clamp((f.bump || 0) - st.bump, -.08, .08);
    /* where to look: a target, the road, or now and then the viewer */
    let yaw = 0, pit = -.02;
    if (f.lookV) { look.copy(f.lookV).sub(H0); yaw = Math.atan2(look.z, look.x); pit = Math.atan2(look.y, Math.hypot(look.x, look.z)) * .8; yaw = clamp(yaw * .85, -.85, 1.1); }
    else { const W = 11.5, n = Math.floor(t / W), at = t - n * W - 3 - h1(n * 1.7) * 4.5, gl = env(0, .7, 2.3, 3.1, at); if (gl > 0) { let to = .95; if (f.cam) { look.copy(f.cam.position); to = Math.atan2(look.z, look.x); to = clamp(to * .72, -1.1, 1.1); } yaw = to * gl; pit = -.03; } else yaw = (n1(t * .23) - .5) * .16; }
    st.yaw = ease(st.yaw, yaw, 4.2); st.tip = ease(st.tip, clamp(pit, -.55, .8), 4.2);
    const up = yawn * 1.42 + swallow * .62 + wait * .42 + toss * .22, hp = -.235 + st.tip * (1 - yawn) + up - dp + e * .10 + rufH * .1, hy = st.yaw * (1 - yawn), hr = -dr + rufH * Math.sin(rat) * .42;
    He.set(hr, -hy, hp, 'YZX'); Hq.setFromEuler(He);
    hc.copy(H0); hc.x += Math.abs(Math.sin(hy)) * -.03 - yawn * .10 - swallow * .03 + e * .015; hc.y += -db + yawn * .07 + swallow * .02 + e * .02 - stop * .02 + dp * -.3 + (1 - g) * .015; hc.z += dr * 1.6 + Math.sin(hy) * .035;
    hc.y += Math.sin(t * .8) * .004; Hm.compose(hc, Hq, one); head.matrix.copy(Hm); head.matrixWorldNeedsUpdate = true;

    /* neck: one Hermite S from the breast to the skull, and the head rows blended between two attitudes */
    const flex = ss(.15, 1.1, up), hr0 = i => { const A = HEAD0[i], B = HEAD1[i]; rowT.length = 0; for (let j = 0; j < 6; j++) rowT[j] = lerp(A[j], B[j], flex); return rowT; };
    const R0 = hr0(0); p1.set(R0[0], R0[1], 0).applyMatrix4(Hm); t1.set(Math.cos(R0[2] * D2R), Math.sin(R0[2] * D2R), 0).applyQuaternion(Hq); const hw = R0[5], hbk = R0[3], hfr = R0[4];
    const last = BODY[NB - 1]; p0.set(last[0], last[1], 0).applyMatrix4(Bm); t0.set(Math.cos(last[2] * D2R), Math.sin(last[2] * D2R), 0).applyQuaternion(Bq); sH.set(0, 0, 1).applyQuaternion(Hq);
    const span = p0.distanceTo(p1), m0 = span * 1.75, m1 = span * 1.55, lump = gulp ? 1 - ss(.62, .92, tt) : -1, lumpA = gulp ? env(.60, .66, .88, .94, tt) : 0;
    const herm = (u, P, D) => { const u2 = u * u, u3 = u2 * u, a0 = 2 * u3 - 3 * u2 + 1, a1 = u3 - 2 * u2 + u, a2 = 3 * u2 - 2 * u3, a3 = u3 - u2; P.set(0, 0, 0).addScaledVector(p0, a0).addScaledVector(t0, a1 * m0).addScaledVector(p1, a2).addScaledVector(t1, a3 * m1); const b0 = 6 * u2 - 6 * u, b1 = 3 * u2 - 4 * u + 1, b3 = 3 * u2 - 2 * u; D.set(0, 0, 0).addScaledVector(p0, b0).addScaledVector(t0, b1 * m0).addScaledVector(p1, -b0).addScaledVector(t1, b3 * m1).normalize(); };
    const frame = (u, S, N, D) => { const tw = ss(.15, 1, u); nlerp(S, sB, sH, tw); if (rufH) { a.crossVectors(D, S); S.addScaledVector(a, Math.sin(rat - u * 3 + 3) * .5 * rufH * Math.sin(u * Math.PI)); } ortho(S, D); N.crossVectors(S, D); };
    for (let i = 0; i < NN; i++) {
      const u = (i + 1) / (NN + 1); herm(u, c, tn); frame(u, sv, nn, tn);
      const s0 = (1 - u) ** 3.1, bu = lumpA * .040 * Math.exp(-(((u - lump) / .10) ** 2)), pf = 1 + rufH * .10 * Math.sin(u * Math.PI);
      ring(NB + i, c, nn, sv, (lerp(hbk, last[3], s0) + bu * .4) * pf, (lerp(hfr, last[4], s0) + bu) * pf, (lerp(hw, last[5], s0) + bu * .8) * pf);
    }
    for (let i = 0; i < NH; i++) { const r = hr0(i), an = r[2] * D2R; c.set(r[0], r[1], 0).applyMatrix4(Hm); nn.set(-Math.sin(an), Math.cos(an), 0).applyQuaternion(Hq); ring(NB + NN + i, c, nn, sH, r[3], r[4], r[5]); }
    spine.flush();
    uLid.value = Math.max(.32 + .06 * yawn + .55 * swallow, yawn * .75, blink(t));

    /* pouch: five weights on springs, slung between the jaw and the throat */
    const jaw = gape * .84 + wait * .50 + toss * .30 + .012, bow = 1 + jaw * .9, cj = Math.cos(jaw), sj = Math.sin(jaw), hx = .004, hyy = -.036;
    const along = s => Math.max(0, (lerp(.004, BX + BL * .985, s) - BX) / BL);
    const rim = (s, o) => { const u = along(s), x = lerp(.004, BX + BL * .985, s) - hx, y = (top(u) - hgt(u)) * .92 - .004 - hyy; return o.set(hx + x * cj + y * sj, hyy + y * cj - x * sj, 0).applyMatrix4(Hm); };
    const rimW = s => { const u = Math.min(along(s), .97); return lerp(.0575, wid(u) * .96, ss(0, .09, s)) * (1 - ss(.90, 1, s) * .8) * (1 + (bow - 1) * Math.sin(Math.min(1, s * 1.05) * Math.PI)); };
    herm(.76, neckAt, neckT); frame(.76, neckS, neckN, neckT); TA.copy(neckAt).addScaledVector(neckN, -hfr * .9);
    rim(0, c); sacD[0].copy(TA).sub(c); sacD[6].set(0, 0, 0);
    if (first) prevHead.copy(hc);
    /* rig space, but gravity stays upright */
    const gust = .5 + n1(t * 1.3) * .8 + Math.sin(t * 9) * .12, down = tmp.set(Math.sin(f.pitch || 0), -Math.cos(f.pitch || 0), 0), dn = nn.set(0, -1, 0).applyQuaternion(Hq);
    const lumpP = gulp ? env(.44, .50, .58, .66, tt) : 0, lumpS = gulp ? 1 - ss(.46, .64, tt) : 0;
    for (let i = 0; i < 5; i++) {
      const S = sac[i], s = (i + 1) / 6, dep = sacRest[i], fill = air * gust * Math.sin(s * Math.PI) * .020;
      /* rest: along the jaw's own down, pulled straight by weight, filled from the front by wind */
      S.t.copy(dn).multiplyScalar(dep * lerp(1, .42, g)).addScaledVector(down, dep * .58 * g); S.t.addScaledVector(dn, fill * .7 + lumpP * .035 * Math.exp(-(((s - lumpS) / .16) ** 2))); S.t.x -= fill * .55;
      S.t.z += (1 - g) * .018 * Math.sin(t * 1.1 + i * .9); S.t.y += (1 - g) * (.014 + .034 * Math.sin(t * .8 + i * .9)); S.t.multiplyScalar(1 - .35 * gape * s);
      if (first) { S.p.copy(S.t); S.v.set(0, 0, 0); }
      const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n, kk = lerp(80, 190, g), dd = lerp(2.2, 4.6, g);
      for (let q = 0; q < n && dt > 0; q++) { S.v.addScaledVector(a.copy(S.t).sub(S.p), kk * h); S.v.multiplyScalar(1 - dd * h); S.p.addScaledVector(S.v, h); }
      /* the pedals are felt here, a beat late along its length; so is any sudden turn of the head */
      S.v.y += Math.sin(ped * 2 - i * .55) * .48 * rock * g * (1 + cad) * dt - (hc.y - prevHead.y) * 2; S.v.z += Math.sin(ped - i * .4) * .30 * rock * dt - (hc.z - prevHead.z) * 3;
      if (S.p.length() > .20) S.p.setLength(.20); sacD[i + 1].copy(S.p);
    }
    prevHead.copy(hc);
    const pg = pouch.parts[0], rr = pouch.parts[1], rl = pouch.parts[2], wide = .10 + .10 * air * gust + (1 - g) * .55, hx0 = b.set(1, 0, 0).applyQuaternion(Hq);
    for (let i = 0; i < NP; i++) {
      const s = i / (NP - 1), qf = s * 6, i1 = Math.min(5, Math.floor(qf)), fr = qf - i1, A = sacD[Math.max(0, i1 - 1)], B = sacD[i1], C = sacD[i1 + 1], D = sacD[Math.min(6, i1 + 2)];
      for (const ax of AXES) a[ax] = B[ax] + .5 * fr * (C[ax] - A[ax] + fr * (2 * A[ax] - 5 * B[ax] + 4 * C[ax] - D[ax] + fr * (3 * (B[ax] - C[ax]) + D[ax] - A[ax])));
      rim(s, c); const hw2 = rimW(s);
      for (let j = 0; j <= PC; j++) { const an = j / PC * Math.PI, ca = Math.cos(an) * hw2 * (1 + wide * Math.sin(an) * (1 - s)), sn = Math.sin(an), sa = sn ** .8, bk = .05 * sn * (1 - sn) * (1 - ss(0, .3, s)); pg.set(i, j, c.x + sH.x * ca + a.x * sa - hx0.x * bk, c.y + sH.y * ca + a.y * sa - hx0.y * bk, c.z + sH.z * ca + a.z * sa - hx0.z * bk); }
      const rad = lerp(.0085, .006, s); for (let sg = 1, G = rr; G; G = sg > 0 ? rl : null, sg = -sg) for (let j = 0; j <= 6; j++) { const an = j / 6 * TAU, ca = Math.cos(an) * rad * 1.1, sa = Math.sin(an) * rad * .7; G.set(i, j, c.x + sH.x * (hw2 * sg + sa) - dn.x * ca, c.y + sH.y * (hw2 * sg + sa) - dn.y * ca, c.z + sH.z * (hw2 * sg + sa) - dn.z * ca); }
    }
    pouch.flush();

    /* wings, then the feathers that belong to the body, the tail and the nape */
    const lift0 = 1 - g; wing(f, 1, 0, rufB, lift0); wing(f, -1, 1, rufB, lift0); sleeve.flush();
    for (const F of feathers) {
      if (F.bone !== undefined) continue; const onHead = F.kind === 'N', side = F.side, s = F.seed, ru = onHead ? rufH : F.kind === 'T' ? Math.max(rufT, rufB * .3) : rufB;
      w.r.copy(F.at); F.d.copy(F.dirB); if (F.atF) { w.r.lerp(F.atF, 1 - e); F.d.lerp(F.dirF, 1 - e).normalize(); } w.r.z *= side; F.d.z *= side; w.n.copy(F.nB); w.n.z *= side; w.r.applyMatrix4(onHead ? Hm : Bm); F.d.applyQuaternion(onHead ? Hq : Bq); w.n.applyQuaternion(onHead ? Hq : Bq); w.r.z *= side; F.d.z *= side; w.n.z *= side;
      if (F.kind === 'T') { F.d.z += Math.sin(rat - 2) * .16 * rufT; F.d.y += .10 * e; }
      const wob = Math.sin(t * 11 + s * 1.7) * .6 + Math.sin(t * 17.3 + s * 2.9) * .4; if (onHead) { F.d.x -= .35 * air; F.d.y += .10 * air * wob + (1 - g) * .3; F.d.normalize(); }
      F.d.addScaledVector(w.n, ru * (.24 + .42 * Math.sin(s * 2.4 + t * 34)) + (F.kind === 'T' ? .015 : .006) * air * wob + lift0 * .05).normalize(); ortho(w.n, F.d);
      blade(F, w.r, F.d, w.n, F.len, F.bend, F.roll);
    }
    plumes.attributes.position.needsUpdate = plumes.attributes.normal.needsUpdate = true;

    /* legs */
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1, P = PB.pedal(ped, side), ph = -ped + (side < 0 ? Math.PI : 0), plant = side > 0 ? ss(.15, .95, stop) : 0;
      /* ankling: heel drops on the way down, toes point on the way up */
      let ft = -.10 - .20 * Math.sin(ph + .5); ft = lerp(ft, 0, plant); a.set(P.x + .012, P.y + .013, P.z + .022 * side); b.set(.06, .001, .30); const arc = Math.sin(plant * Math.PI) * .07; a.lerp(b, plant); a.y += arc;
      const toe = lerp(-.16, -.30, plant) * side; He.set(0, toe, ft, 'YZX'); Hq2.setFromEuler(He); FM.compose(a, Hq2, one); foot.setMatrixAt(i, FM);
      heel.set(-.055, .042, 0).applyMatrix4(FM);                            // where the shank meets the foot
      hip.set(.020 + .02 * Math.cos(ph), .815 + .022 * Math.sin(ph) * (1 - plant), .112 * side).applyMatrix4(Bm); if (plant) hip.lerp(b.set(.030, .715, .165), plant);
      b.set(-1, -.05, .10 * side); ik(c, hip, heel, L1, L2, b);
      limb(thigh, i, hip, c, L1, side); limb(shank, i, c, heel, L2, side);
    }
    foot.instanceMatrix.needsUpdate = thigh.instanceMatrix.needsUpdate = shank.instanceMatrix.needsUpdate = true;

    /* scarf: the turn round the neck, the knot, the tails on the wind */
    const US = .20; herm(US, neckAt, neckT); frame(US, neckS, neckN, neckT); const wr = scarf.parts[2], kn = scarf.parts[3], s0 = (1 - US) ** 3.1, Rb = lerp(hbk, last[3], s0) + .008, Rf = lerp(hfr, last[4], s0) + .008, Rw = lerp(hw, last[5], s0) + .008;
    for (let i = 0; i <= SW; i++) { const an = i / SW * TAU, ca = Math.cos(an), sa = Math.sin(an), R = ca > 0 ? Rb : Rf; b.set(0, 0, 0).addScaledVector(neckN, ca * R).addScaledVector(neckS, sa * Rw); a.copy(b).normalize(); b.add(neckAt).addScaledVector(neckT, ca * .022); for (let j = 0; j <= 8; j++) { const q = j / 8 * TAU, o = Math.cos(q) * .014, l = Math.sin(q) * .040; wr.set(i, j, b.x + a.x * o + neckT.x * l, b.y + a.y * o + neckT.y * l, b.z + a.z * o + neckT.z * l); } }
    c.copy(neckAt).addScaledVector(neckN, Rb * .80).addScaledVector(neckS, Rw * .62).addScaledVector(neckT, .012);
    for (let i = 0; i < 5; i++) { const u = i / 4 * 2 - 1, r = Math.sqrt(Math.max(0, 1 - u * u * .96)); for (let j = 0; j <= 8; j++) { const q = j / 8 * TAU; kn.set(i, j, c.x - .030 * u + Math.sin(q) * r * .006, c.y + Math.cos(q) * r * .034 - u * .004, c.z + Math.sin(q) * r * .024); } }
    tails.forEach((s, q) => {
      const A = s.a, n = Math.max(1, Math.ceil(dt / .009)), h = dt / n, blow = clamp(air), gu = .8 + .4 * n1(t * 1.1 + q * 5), still = (1 - blow) * (1 - g);
      s.p[0].copy(c); s.p[0].x -= .018; s.p[0].z += s.z;
      for (let i = 1; i < s.n; i++) {
        const u = i / (s.n - 1), j = i * 4, run = t * (3.2 + 4.2 * blow) - i * .62 + q * 1.9;
        /* each link leans with the wind, sinks with weight, and carries the wave a little later than the last */
        const rise = lerp(lerp(.45 - .3 * q + 1.05 * Math.sin(t * .45 + i * .42 + q * 2.4), -.42 - .1 * q, g), .10 + .10 * q - .10 * g * u, blow) + Math.sin(run) * (.16 + .34 * u) * lerp(.10 + .5 * still, gu, blow), drift = Math.sin(run * .8 + 1.3) * (.10 + .24 * u) * lerp(.2 + still, gu, blow) + (q ? -.10 : .12);
        if (first) { A[j] = rise; A[j + 2] = drift; } const kk = lerp(60, 260, blow), dd = lerp(6, 15, blow);
        for (let z = 0; z < n && dt > 0; z++) { A[j + 1] += ((rise - A[j]) * kk - A[j + 1] * dd) * h; A[j] += A[j + 1] * h; A[j + 3] += ((drift - A[j + 2]) * kk - A[j + 3] * dd) * h; A[j + 2] += A[j + 3] * h; }
        const ca = Math.cos(A[j]), p = s.p[i]; p.set(-ca * Math.cos(A[j + 2]), Math.sin(A[j]), ca * Math.sin(A[j + 2])).multiplyScalar(s.L).add(s.p[i - 1]);
      }
      const G = scarf.parts[q], R = (s.n - 1) * 3, at = i => s.p[clamp(i, 0, s.n - 1)];
      for (let i = 0; i <= R; i++) {
        const u = i / R, i0 = Math.min(s.n - 2, Math.floor(i / 3)), fr = i / 3 - i0, A0 = at(i0 - 1), B0 = at(i0), C0 = at(i0 + 1), D0 = at(i0 + 2);
        for (const ax of AXES) { const e0 = 2 * A0[ax] - 5 * B0[ax] + 4 * C0[ax] - D0[ax], e1 = 3 * (B0[ax] - C0[ax]) + D0[ax] - A0[ax]; tmp[ax] = B0[ax] + .5 * fr * (C0[ax] - A0[ax] + fr * (e0 + fr * e1)); tn[ax] = C0[ax] - A0[ax] + fr * (2 * e0 + 3 * fr * e1); }
        tn.normalize(); const tw = Math.sin(t * (1.1 + 1.6 * blow) - i * .14 + q * 2) * .5 + .30; a.set(0, Math.cos(tw), Math.sin(tw)); ortho(a, tn); b.crossVectors(tn, a); const wd = s.w * lerp(.42, 1, ss(0, .45, u)) * .5;
        for (let j = 0; j <= 4; j++) { const v = j / 2 - 1, cu = (v * v - .5) * .010; G.set(i, j, tmp.x + a.x * v * wd + b.x * cu, tmp.y + a.y * v * wd + b.y * cu, tmp.z + a.z * v * wd + b.z * cu); }
      }
    });
    scarf.flush();

    /* the fish leaves the bill, turns over at the top, and comes down head first */
    fish.visible = !!gulp && tt > .08 && tt < .475; if (fish.visible) { const u = clamp((tt - .08) / .385); a.set(.50, .03, 0).applyMatrix4(Hm); b.set(.20, -.01, 0).applyMatrix4(Hm); fish.position.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + 4 * u * (1 - u) * .46, lerp(a.z, b.z, u)); fish.rotation.set(0, 0, 1.3 - u * 5.6); const sc = 1 - ss(.93, 1, u) * .5; fish.scale.setScalar(1.5 * sc); }
  };

  /* small tools the frame needs */
  const rowT = [], Hq2 = new T.Quaternion(), FM = new T.Matrix4(), LM = new T.Matrix4(), lx = q(), ly = q(), lz = q();
  /* set a limb instance: +y at A, running down to B, its x axis facing forward */
  const limb = (m, i, A, B, L, side) => { ly.copy(A).sub(B); const l = ly.length(); ly.multiplyScalar(1 / l); lx.set(1, 0, 0); ortho(lx, ly); lz.crossVectors(lx, ly); LM.makeBasis(lx, ly.multiplyScalar(l / L), lz).setPosition(A); m.setMatrixAt(i, LM); };
  /* an unhurried blink, sometimes two */
  const blink = t => { const W = 4.7, n = Math.floor(t / W), x = t - n * W - h1(n + 5) * 3.4, one = y => env(0, .07, .10, .24, y); return Math.max(one(x), h1(n * 3.1) > .7 ? one(x - .34) : 0) * 1; };

  return { group, update };
};
})();
