/* The rider. An American white pelican (Pelecanus erythrorhynchos), a long-distance bird.
   Drawn the way a block cutter would: one unbroken contour from tail to crown, a few tapering
   inner lines, black flight feathers with the shafts carved out in white.
   Everything soft is rebuilt each frame from a small skeleton: spine, two wings, two legs, a pouch, a scarf.
   Side convention: wings are solved as if both were the right one (+z) and mirrored when written. */
(() => {
PB.pelican = (k) => {
  const { T, V, ink, mesh, clamp, lerp, ss, TAU, n1, h1, merge, M4, loft } = k, MT = PB.MOUNT, D2R = Math.PI / 180;
  const WHITE = '#f6f1e4', BILL = '#f3aa3a', POUCH = '#e8752b', LEG = '#e8722c', INDIGO = '#24407a', BILL_ID = .41, SKIN_ID = .2, LEG_ID = .63;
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

  /* All white plumage shares one id, SKIN_ID, so that it prints as one shape with one whole contour. An inner line is cut only where
     a part lets its id drift a little away from the others: too slowly to show on the part itself, enough to show against its neighbour. */
  /* GLSL: when the rider is far off, thinner lines, so that the colours survive. lod is for the big shapes, fine for the thin ones; each runs from `least` to 1 */
  const LOD = `uniform mat4 projectionMatrix; float ppm(float d){return projectionMatrix[1][1]*.5*uRes.y/(d*uPx);} float lod(float d,float least){return mix(least,1.,smoothstep(60.,190.,ppm(d)));} float fine(float d,float least){return mix(least,1.,smoothstep(130.,420.,ppm(d)));}
    /* in the gutter between two prints there is only the key block, so the small shapes need their lines there at any size */
    bool bare(){vec2 o=abs(gl_FragCoord.xy-uRect.xy-uRect.zw*.5)-uRect.zw*.5;return max(o.x,o.y)>0.||abs(gl_FragCoord.x-uMid)<.5*max(34.,min(uRect.z,uRect.w*1.6)*.16);}
    /* the line of a thin limb: thinner far off, but always whole */
    float limb(float w,float d){return w*fine(d,.48);}`;
  /* GLSL: what is orange stays orange in the shade. It gets its own deep tone, which takes just a little of the light's colour */
  const DEEP = `void deep(inout Surf S,int k,vec3 c){vec3 u=uShd[k];float l=dot(u,vec3(.3,.59,.11));S.hasShade=1.;S.shade=c*mix(vec3(1.),u/max(l,.05),.2)*mix(.76,1.,smoothstep(.15,.55,l));}`;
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

  const plumage = ink({ id: SKIN_ID, color: WHITE, line: 1, self: 1, cut: .34, cutF: 34, th: -.04, aid: 1, vdecl: 'in vec4 aLoc;', vary: 'vec4 vQ', vert: 'vP=aLoc.xyz; vQ=aLoc;', decl: LOD + DEEP, surf: `
    if(vQ.w>1.5){ /* bare skin from the gape to behind the eye; the forehead feathers run down to a point between */
      float far=1.-smoothstep(230.,420.,ppm(vD)); vec2 e=vec2((vQ.x-.048)/(.064+.006*far),(vQ.y+.004+.10*(vQ.x-.05))/(vQ.y>-.004?.047+.010*far:.060)); float r=length(e)-1.; if(r<0.&&abs(vQ.z)>.012){S.col=vec3(.941,.588,.227);deep(S,k,vec3(.80,.43,.13));S.id+=.33;S.line=.5*(1.-far);}else if(vQ.x>.0)S.line=.6; }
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
  /* GLSL: the outer end of the bill keeps a least depth in the print, so that there is orange left between its two edges. s runs from 0 to 1 along it, w is its true depth */
  const DEEPER = (s, w) => `p.y+=n.y*.5*smoothstep(.45,.85,${s})*max(0.,4.6/ppmAt(p,M)-${w});`;
  const PPM = `float ppmAt(vec3 p,mat4 M){return projectionMatrix[1][1]*.5*uRes.y/(uPx*-(viewMatrix*M*vec4(p,1.)).z);}`;
  head.add(mesh(bill, ink({ id: BILL_ID, vcol: 1, aid: 1, line: .8, cut: .2, cutF: 60, th: -.02, vdecl: PPM, vert: DEEPER(`(position.x-${BX.toFixed(3)})/${BL.toFixed(3)}`, '.026'), decl: STROKE + LOD + DEEP, surf: `deep(S,k,vC*vec3(.86,.74,.58));
    float near=smoothstep(230.,420.,ppm(vD)); if(ppm(vD)<215.)S.id=uId;    /* small, the horn and the nail are one shape with the bill */
    S.line*=bare()?mix(.5,1.,near):fine(vD,.36)*mix(smoothstep(.08,.11,vP.x),1.,near);
    float s=(vP.x-${BX.toFixed(3)})/${BL.toFixed(3)}; if(vP.x<.05+.95*${BL.toFixed(3)}&&vC.g>.6&&vC.g<.68){
      stroke(S,abs(vP.z)<.006&&N.y>.2?vP.z:1.,.0016*(1.-s),.3);
      float y=vP.y-(.027-.040*s+.014*s*s)+(.046*pow(max(1.-s,0.),1.6)+.0165)*.56; float px=length(vec2(dFdx(s),dFdy(s)))*uPx; S.line*=mix(smoothstep(-.006,.003,y),1.,near);   /* from afar one line does for the lower edge and the jaw */
      if(abs(vP.z)>.006&&px<.0050) stroke(S,y,.0017*smoothstep(.0,.2,s)*smoothstep(.95,.5,s),.3);}` })));
  /* eyes: a pale iris, a dark pupil, and a calm lid that is drawn in the shader so that it can hood and blink.
     Far off the eye is cut larger, as a printmaker would, so that it still looks at you */
  const uLid = { value: .3 }, ER = .0200, EYE = V(.027, .018, .0455);
  const eyes = merge([-1, 1].map(s => [new T.SphereGeometry(ER, 18, 14), { m: M4(EYE.x, EYE.y, EYE.z * s, 0, -s * .16, 0, [1, 1, .62]), id: 0 }]));
  head.add(mesh(eyes, ink({ color: '#f3ead0', line: .5, emit: .8, uniforms: { uLid },
    vert: `float m=projectionMatrix[1][1]*.5*uRes.y/(uPx*-(viewMatrix*M*vec4(p,1.)).z); vec3 o=vec3(${EYE.x},${EYE.y},${EYE.z}*sign(p.z)); p=o+(p-o)*(1.+.50*(1.-smoothstep(230.,420.,m)));`,
    decl: 'uniform float uLid;' + LOD, surf: `
    vec2 e=(vP.xy-vec2(${EYE.x},${EYE.y}))/${ER}; float near=smoothstep(230.,420.,ppm(vD)), lid=1.-uLid*mix(1.8,2.,near)+.18*e.x;
    if(e.y>lid||e.y<-.84){ S.col=vec3(.90,.52,.19); if(e.y<lid+.20&&e.y>-.84)S.col=mix(S.col,vec3(.16,.14,.20),near); }
    else if(length(e-vec2(.12,-.10))<.50){ S.col=vec3(.09,.10,.16); if(length(e-vec2(.28,.10))<.13)S.col=mix(S.col,vec3(.96,.94,.88),near); }
    if(bare()){ S.line=.5; if(S.col.r<.2)S.id+=.2; } else S.line*=near;` })));

  /* ---- pouch: hangs from the two rods of the lower jaw to the throat ----- */
  const uToHead = { value: new T.Matrix4() }, uSide = { value: 1 };      // how squarely the pouch faces the viewer: a turn towards him matters less than one away
  const NP = 19, PC = 14, pouchMat = ink({ color: POUCH, uniforms: { uSide, uToHead }, line: .95, cut: .3, cutF: 44, th: -.08, aid: 1, side: T.DoubleSide, vdecl: PPM, vary: 'float vRod', vert: `vRod=aId; if(aId>.5){${DEEPER('uv.y', '.026')}}`, decl: 'uniform float uSide; uniform mat4 uToHead;' + STROKE + LOD + DEEP, surf: `S.line*=lod(vD,.35); deep(S,k,vec3(.80,.35,.12));
    /* small, the jaw is one shape with the bill it shuts against, and so is what little of the pouch lies over the bill's outer end: lines between them would fill it */
    vec3 h=(uToHead*vec4(vP,1.)).xyz; float s=(h.x-${BX.toFixed(3)})/${BL.toFixed(3)}, low=.027-.040*s+.014*s*s-.046*pow(max(1.-s,0.),1.6)-.0165;
    if(ppm(vD)<420.&&(vRod>.5||s>.5&&h.y>low-4./ppm(vD)))S.id=${BILL_ID};
    float long_=uSide<.72?0.:1./(length(vec2(dFdx(vUv.y),dFdy(vUv.y)))*uPx+1e-5);          /* how many pixels the pouch measures: fewer folds when it is small, and none when it turns away, where they would break up */
    if(S.id>uId+.05){S.col=vec3(.945,.63,.21);S.shade*=vec3(1.02,1.34,1.05);S.line=mix(.30,.5,smoothstep(230.,420.,ppm(vD))); if(ppm(vD)<300.)S.id=${BILL_ID};} else { if(!gl_FrontFacing){S.col*=vec3(.93,.80,.78);S.shade*=vec3(.93,.84,.8);}
      /* stretch folds, from the jaw downwards, each a little shorter than the last */
      float a=abs(vUv.x-.5)*2.; for(int i=0;i<5;i++){float fi=float(i);float v0=.10+fi*.135+.03*(1.-a)*(1.-a)*(3.-fi);float reach=1.12-.09*fi+.10*h11(fi*3.)-.5*smoothstep(.72,.84,uSide);if(long_<(mod(fi,2.)>.5?190.:80.))continue; stroke(S,vUv.y-v0,.0045*smoothstep(reach-.42,1.,a)*step(reach-.4,a),.26);} }` });
  const pouch = grids(pouchMat, [{ m: NP, n: PC, id: 0 }, { m: NP, n: 6, closed: 1, id: 1 }, { m: NP, n: 6, closed: 1, id: 1 }]);
  const sacRest = [.124, .118, .089, .054, .021], sac = sacRest.map(() => ({ p: V(), v: V(), t: V() })), sacD = Array.from({ length: 7 }, () => V());

  /* ---- feathers: every one a small bent blade in one buffer -------------- */
  const TS = [0, .24, .47, .66, .80, .90, .965, 1], NS = TS.length;
  const PROF = { round: [.55, .80, .96, 1, .93, .74, .45, .05], finger: [.55, .90, 1, .88, .74, .60, .38, .05], blade: [.55, .82, .96, 1, .95, .78, .46, .05], lance: [.80, 1, .92, .70, .46, .26, .11, .01], square: [.6, .78, .9, 1, 1.04, 1.04, .95, .66], thumb: [.18, .62, .92, 1, .95, .76, .46, .05] };
  /* f: per feather numbers for the shader: has its own line (2: along its upper edge alone; .9 and .5: only from nearer and from close by, where feathers lie nearly parallel and lines would crowd) when the wing is folded, when it is open, black above, black below. .8 there means black from .4 of its length on: no dark specks between the coverts */
  const feathers = [], addF = o => { feathers.push(o); return o; };
  const LH = .265, LF = .345, LP = .145;                         // humerus, forearm, hand
  const vec = a => V(...a).normalize(), mixv = (a, b, t) => V(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)).normalize();
  for (const side of [1, -1]) {
    const row = (n, fn) => { for (let i = 0; i < n; i++) addF(Object.assign({ side, seed: feathers.length }, fn(i / (n - 1), i))); };
    /* primaries, inner to outer. phi: angle from straight back towards the wing tip when open */
    row(9, (t, i) => ({ kind: 'P', bone: 2, u: lerp(.05, 1, t), len: [.345, .375, .41, .445, .475, .50, .51, .50, .45][i], wid: .068, prof: PROF.finger, off: -.004, fold: mixv([-.975, -.09, -.13], [-.93, -.33, -.03], t), phi: lerp(12, 84, t ** .9), roll: .16, bend: .10 + .10 * t, f: [i % 3 ? 0 : 1, 1, .9, .9] }));
    /* secondaries, elbow to wrist: the outer half is black, the next two only underneath, the inner ones white */
    row(10, (t, i) => ({ kind: 'S', bone: 1, u: lerp(.02, .97, t), len: lerp(.315, .325, t), wid: .068, prof: PROF.blade, off: .000, fold: mixv([-.955, -.13, -.24], [-.955, -.20, -.17], t), phi: lerp(-6, 13, t), roll: .15, bend: .05, f: [i % 2 / 2, 1, i > 4 ? .8 : 0, i > 2 ? .8 : 0] }));
    /* tertials along the humerus */
    row(4, (t, i) => ({ kind: 'S', bone: 0, u: lerp(.35, .98, t), len: lerp(.27, .31, t), wid: .075, prof: PROF.blade, off: .003, fold: mixv([-.95, -.14, -.22], [-.955, -.13, -.24], t), phi: lerp(-16, -6, t), roll: .13, bend: .04, f: [i % 2 / 2, 0, 0, 0] }));
    /* greater coverts over them, and the white lining underneath */
    row(10, (t, i) => ({ kind: 'C', bone: 1, u: lerp(.03, .98, t), len: .185, wid: .064, prof: PROF.round, off: .012, offF: .030, fold: mixv([-.95, -.16, -.20], [-.95, -.26, -.10], t), phi: lerp(-5, 13, t), roll: .16, bend: .02, f: [0, +(i % 3 === 1), 0, 0] }));
    row(3, t => ({ kind: 'C', bone: 0, u: lerp(.45, .97, t), len: .185, wid: .074, prof: PROF.round, off: .014, offF: .034, fold: mixv([-.95, -.18, -.16], [-.95, -.16, -.20], t), phi: lerp(-14, -6, t), roll: .16, bend: .02, f: [0, 0, 0, 0] }));
    row(11, (t, i) => ({ kind: 'U', bone: 1, u: lerp(-.25, .97, t), len: lerp(.20, .175, t), wid: .062, prof: PROF.round, off: -.014, fold: mixv([-.95, -.14, -.22], [-.95, -.18, -.16], t), phi: lerp(-8, 13, t), roll: .16, bend: .02, f: [0, +(i % 3 === 1), 0, 0] }));
    /* primary coverts: black above, white below */
    row(7, t => ({ kind: 'P', bone: 2, u: lerp(.0, .92, t), len: lerp(.15, .19, t), wid: .046, prof: PROF.round, off: .008, fold: mixv([-.975, -.09, -.13], [-.93, -.33, -.03], t), phi: lerp(20, 80, t ** .85), roll: .15, bend: .05, f: [0, 1, .8, .8] }));
    row(7, (t, i) => ({ kind: 'U', bone: 2, u: lerp(.0, .92, t), len: lerp(.155, .17, t), wid: .050, prof: PROF.round, off: -.012, fold: mixv([-.975, -.09, -.13], [-.93, -.33, -.03], t), phi: lerp(18, 78, t ** .85), roll: .15, bend: .05, f: [0, i % 2, 0, 0] }));
    /* thumb (alula): short feathers that close over the bar, and ring the bell */
    row(2, (t, i) => ({ kind: 'A', bone: 2, u: .02, i, len: [.092, .088][i], wid: .042, prof: PROF.thumb, off: .012, fold: vec([lerp(.88, .60, t), lerp(-.34, -.62, t), .18]), phi: lerp(82, 96, t), roll: .1, bend: -.45, f: [1, 1, 0, 0] }));
    /* scapulars fall from the back over the root of the wing: laid along the skin, pushed out over the folded sleeve */
    row(5, t => { const an = lerp(46, 88, t) * D2R, on = (i, o) => { const r = BODY[i], q = r[2] * D2R, h = Math.cos(an) * (r[3] + o), z = Math.sin(an) * (r[5] + o); return V(r[0] - Math.sin(q) * h, r[1] + Math.cos(q) * h, z); }, at = on(16, -.022), d = on(8, .034).sub(at).normalize(), n = on(16, .1).sub(at).normalize();
      return { kind: 'B', at, dirB: d, nB: n, atF: at.clone().add(V(-.005, .0, .055 * t)), dirF: d.clone().add(V(0, -.10 * t, .30 * t)).normalize(), len: lerp(.38, .32, t), wid: .092, prof: PROF.blade, roll: -.12, bend: -.03, f: [t ? t > .3 ? 2 : 1 : 0, 0, 0, 0] }; });
  }
  /* tail: short and square, a shallow roof, carried well clear of the creel */
  for (let i = 0; i < 7; i++) { const t = i / 6 * 2 - 1; addF({ kind: 'T', side: 1, seed: 300 + i, at: V(-.420, 1.016 - .020 * t * t, t * .058), len: .315 + .006 * t * t, wid: .080, prof: PROF.square, dirB: vec([-.95, .23 - .06 * t * t, t * .24]), nB: vec([.2, 1, t * .75]), roll: t > 0 ? .10 : -.10, bend: .02, f: [i % 2 * .9, i % 2, 0, 0] }); }
  /* crest: six pale yellow tufts at the nape, cut as one shape with one contour */
  [[-.014, .050, 27, .104], [-.030, .040, 13, .136], [-.042, .022, -2, .152], [-.050, .000, -18, .146], [-.054, -.024, -35, .126], [-.054, -.048, -52, .098]].forEach(([x, y, dir, len], i) => {
    const z = i % 2 ? .010 : -.010, r = dir * D2R; addF({ kind: 'N', side: 1, seed: 340 + i, splay: (i % 2 ? 1 : -1) * (.12 + .12 * i), id: 999, at: V(x, y, z), len, wid: .040, prof: PROF.lance, dirB: vec([-Math.cos(r), Math.sin(r), z * 5]), nB: vec([-Math.sin(r) * .25, -Math.cos(r) * .25, 1]), roll: 0, bend: 0, curl: -.20, f: [0, 0, -1, -1], tint: '#f2d98e' }); });

  const NF = feathers.length, FV = NS * 3, fP = new Float32Array(NF * FV * 3), fN = new Float32Array(NF * FV * 3);
  const plumes = (() => {
    const uv = new Float32Array(NF * FV * 2), id = new Float32Array(NF * FV), F = new Float32Array(NF * FV * 4), col = new Float32Array(NF * FV * 3), ix = [], c = new T.Color();
    feathers.forEach((f, q) => { f.q = q; f.d = V(); c.set(f.tint || WHITE); for (let i = 0; i < NS; i++) for (let j = 0; j < 3; j++) { const p = q * FV + i * 3 + j; uv[p * 2] = j / 2; uv[p * 2 + 1] = TS[i]; id[p] = f.id ?? q + 1; F.set(f.f, p * 4); col.set([c.r, c.g, c.b], p * 3); if (i < NS - 1 && j < 2) f.side > 0 ? ix.push(p, p + 1, p + 3, p + 1, p + 4, p + 3) : ix.push(p, p + 3, p + 1, p + 1, p + 3, p + 4); } });
    const g = new T.BufferGeometry(), dyn = a => new T.BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', dyn(fP)); g.setAttribute('normal', dyn(fN)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('aId', new T.BufferAttribute(id, 1)); g.setAttribute('aF', new T.BufferAttribute(F, 4)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(ix);
    return g;
  })();
  const uOpen = { value: 0 };
  group.add(mesh(plumes, ink({ id: SKIN_ID, vcol: 1, aid: 1, side: T.DoubleSide, line: .52, self: 1, th: -.04, uniforms: { uOpen }, vdecl: 'in vec4 aF;', vary: 'vec4 vF', vert: 'vF=aF;', decl: 'uniform float uOpen;' + LOD + DEEP, surf: `
    float u=vUv.x,v=vUv.y,e=fwidth(u)+1e-5,pw=1./(e*uPx),near=smoothstep(6.,17.,pw), tag=floor((S.id-uId)/.0731+.5);
    S.line*=lod(vD,.6);
    if(vF.z<-.5){ S.line=.55*smoothstep(.04,.30,v); deep(S,k,vec3(.84,.67,.30)); }   /* the crest is one shape with one contour */
    else { /* inner lines start at the tip and die away towards the root, sooner when the wing is folded. Far off there are none */
      float dark=gl_FrontFacing?vF.z:vF.w, finest=ppm(vD)*uPx-(dark>.5?100.:0.), own=uOpen<.5?vF.x:vF.y; if(own>1.5)S.line*=smoothstep(.25,.55,u);
      /* a line is cut whole or not at all: the smaller she is, the fewer feathers have one */
      S.id=uId+(.004+.004*mod(tag,3.))*step(.1,own)*smoothstep(mix(.40,.10,uOpen),mix(.95,.7,uOpen),v)*step(own<.75?700.:own<.95?260.:mix(100.,170.,fract(tag*.618)),finest);
      if(dark>.5&&v>2.-2.*dark){ S.col=vec3(.185,.212,.305); S.id+=.27;
        /* white-line cutting: the shaft, and a sliver of light down the leading vane */
        float sh=abs(u-.42-.03*v)/e/uPx, ed=u/e/uPx; float a=(1.-smoothstep(.45,1.1,sh))*smoothstep(1.,.55,v)*near*.65; a=max(a,(1.-smoothstep(.4,1.,abs(ed-2.7)))*smoothstep(.25,.5,v)*smoothstep(1.,.85,v)*near*.8); S.col=mix(S.col,vec3(.70,.72,.76),a); } }` })));

  /* write one feather: root r, along d, facing n. bend lifts the tip towards n, curl turns it within its own plane, roll laps it over its neighbour */
  const blade = (f, r, d, n, L, bend, roll, curl = 0) => {
    let sx = d.y * n.z - d.z * n.y, sy = d.z * n.x - d.x * n.z, sz = d.x * n.y - d.y * n.x; const sl = 1 / (Math.hypot(sx, sy, sz) || 1); sx *= sl; sy *= sl; sz *= sl;
    const nx = sy * d.z - sz * d.y, ny = sz * d.x - sx * d.z, nz = sx * d.y - sy * d.x, m = f.side; let p = f.q * FV * 3;
    for (let i = 0; i < NS; i++) {
      const t = TS[i], w = f.wid * f.prof[i] * .5, b = bend * L * t * t, q = curl * L * t * t, cx = r.x + d.x * L * t + nx * b + sx * q, cy = r.y + d.y * L * t + ny * b + sy * q, cz = r.z + d.z * L * t + nz * b + sz * q, tb = 2 * bend * t;
      for (let j = -1; j < 2; j++) { const h = -j * roll * w - (j ? w * .10 : 0), a = j * .07; fP[p] = cx + sx * j * w + nx * h; fP[p + 1] = cy + sy * j * w + ny * h; fP[p + 2] = (cz + sz * j * w + nz * h) * m;
        const ax = nx - d.x * tb + sx * a, ay = ny - d.y * tb + sy * a, az = nz - d.z * tb + sz * a, l = 1 / Math.hypot(ax, ay, az); fN[p] = ax * l; fN[p + 1] = ay * l; fN[p + 2] = az * l * m; p += 3; }
    }
  };

  /* ---- the sleeve: skin and small coverts from shoulder to wrist, and the hand --- */
  const NA = 20, AC = 18, NHd = 6, sleeveMat = ink({ id: SKIN_ID, color: WHITE, line: .95, self: 1, th: -.04, cut: .3, cutF: 34, aid: 1, uniforms: { uOpen }, decl: 'uniform float uOpen;' + LOD, surf: `
    /* its front edge shows against the body, from the elbow on when folded; behind, the feathers take over */
    float x=min(vUv.x,1.-vUv.x), y=S.id>uId+.1?1.:vUv.y; S.line*=lod(vD,.6);
    S.id=uId+.005*smoothstep(.16,mix(.66,.50,uOpen),y)*smoothstep(.36,.08,x);` });
  const sleeve = grids(sleeveMat, [{ m: NA, n: AC, closed: 1 }, { m: NA, n: AC, closed: 1, id: 1, flip: 1 }, { m: NHd, n: 8, closed: 1, id: 2 }, { m: NHd, n: 8, closed: 1, id: 2, flip: 1 }]);

  /* ---- legs: drumstick, shank, webbed foot. Two instances each ------------ */
  const L1 = .335, L2 = .30, lathe = (prof, rs = 12) => loft(prof.map(([y, r, x = 0]) => Array.from({ length: rs }, (_, j) => { const a = j / rs * TAU; return V(x + Math.cos(a) * r, y, Math.sin(a) * r); })), { caps: 1 });
  const thighG = merge([[lathe([[.07, .05], [.03, .088], [-.03, .098], [-.09, .086], [-.14, .062], [-.18, .040], [-.20, .027], [-.205, .014]], 14), { color: WHITE, id: 0 }], [lathe([[-.17, .018], [-.26, .0175], [-L1 + .03, .020], [-L1, .025], [-L1 - .014, .021], [-L1 - .024, .010]]), { color: LEG, id: 1 }]]);
  const shankG = lathe([[.012, .012], [0, .022], [-.03, .0195], [-.10, .017], [-.20, .017], [-L2 + .03, .020], [-L2, .024], [-L2 - .012, .016]]);
  const footG = (() => { /* sole flat on y = 0, origin at the ball of the foot, toes forward, the fourth toe joined on the inside (-z) */
    const o = [[-.082, .004, .018], [-.060, -.026, .016], [-.018, -.064, .010], [.006, -.070, .007], [.026, -.050, .009], [.052, -.048, .009], [.088, -.058, .008], [.106, -.056, .006], [.106, -.034, .008], [.112, -.016, .009], [.140, -.004, .009], [.154, .006, .006], [.144, .018, .008], [.112, .024, .009], [.108, .040, .008], [.122, .058, .006], [.108, .066, .007], [.070, .056, .010], [.010, .042, .013], [-.050, .028, .016]];
    const n = o.length, q = o.map(p => p.slice()), rows = [q.map(p => V(-.045 + (p[0] + .045) * .55, 0, p[1] * .55)), q.map(p => V(p[0], 0, p[1])), q.map(p => V(p[0], p[2], p[1])), q.map(p => V(-.045 + (p[0] + .045) * .62, .021, p[1] * .6)), q.map(p => V(-.052 + (p[0] + .045) * .2, .036, p[1] * .32)), q.map(p => V(-.055 + (p[0] + .045) * .06, .046, p[1] * .2))];
    return loft(rows, { caps: 1 }); })();
  /* a leg keeps a least width in the print, so that there is room for its colour between its two lines */
  const STOUT = w => `p+=n*.5*max(0.,5./(projectionMatrix[1][1]*.5*uRes.y/(uPx*-(viewMatrix*M*vec4(p,1.)).z))-${w});`;
  const inst = (g, m) => { const o = new T.InstancedMesh(g, m, 2); o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.frustumCulled = false; group.add(o); return o; };
  const thigh = inst(thighG, ink({ vcol: 1, aid: 1, line: .95, self: 1, cut: .3, cutF: 34, th: -.04, vert: `if(aId>.5){${STOUT('.036')}}`, decl: LOD + DEEP, surf: `
    /* the thigh grows out of the belly without a seam, and the shank out of its lower end: one id for the whole bare leg and its foot */
    if(vC.b>.7){ S.line*=lod(vD,.6); S.id=${SKIN_ID}+.006*smoothstep(.03,-.10,vP.y); } else { S.id=${LEG_ID}+vInst*.38196; S.line=limb(.8,vD); deep(S,k,vec3(.74,.32,.12)); }` }));
  const shank = inst(shankG, ink({ id: LEG_ID, color: LEG, line: .8, th: -.02, vert: STOUT('.036'), decl: STROKE + LOD + DEEP, surf: `S.line=limb(.8,vD);deep(S,k,vec3(.74,.32,.12));if(vP.y<-.05&&vP.y>-.25){float b=fract(vP.y*25.);if(N.x>.35&&fwidth(vP.y)*uPx<.0016)stroke(S,b-.5,.03,.2);}` }));
  const foot = inst(footG, ink({ id: LEG_ID, color: LEG, line: .85, th: -.02, decl: LOD + DEEP + `float toe(vec2 p,vec2 b){vec2 a=vec2(-.06,.0);float h=clamp(dot(p-a,b-a)/dot(b-a,b-a),0.,1.);return length(p-a-(b-a)*h);}`, surf: `S.line=limb(.85,vD);deep(S,k,vec3(.74,.32,.12));
    /* four toes stand up out of the web; claws are dark */
    vec2 p=vP.xz; float a=min(min(toe(p,vec2(.150,.006)),toe(p,vec2(.102,-.052))),min(toe(p,vec2(.118,.060)),toe(p,vec2(.002,-.066))));
    float w=.0085; if(vP.y>.004){ if(a>w){S.col*=vec3(1.0,.90,.86);S.id+=.13;S.line=.3;}else if(a>w-.004)S.line=.3; if(ppm(vD)<300.)S.id=uId+vInst*.38196; } if(p.x>.142||(p.x>.098&&p.y<-.048)||(p.x>.112&&p.y>.054)||(p.y<-.066)){S.col=vec3(.17,.15,.2);S.shade=S.col*.7;}` }));

  /* ---- scarf: a turn round the neck and two tails on a spring chain -------- */
  const tails = [{ n: 13, L: .058, w: .092, z: .016, k: 0 }, { n: 10, L: .056, w: .082, z: -.014, k: 1 }];
  const SW = 18, scarfMat = ink({ color: INDIGO, line: .9, aid: 1, side: T.DoubleSide, th: -.12, shade: '#182a55', decl: STROKE + LOD, surf: `S.line*=lod(vD,.45);
    if(S.id<uId+.12){ float v=vUv.y, w=max(.012,.95*fwidth(v)*uPx); if(abs(v-.89)<w||abs(v-.945)<w){S.col=vec3(.93,.90,.82);S.hasShade=0.;S.emit=.5;} stroke(S,vUv.x-.38-.16*sin(v*5.+uT*.6),.012*smoothstep(.0,.15,v)*smoothstep(.7,.2,v),.25); }
    else stroke(S,abs(vUv.x-.42)-.0+.12*sin(vUv.y*TAU*2.),.03*smoothstep(.9,.4,vUv.y),.25);` });
  const scarf = grids(scarfMat, [{ m: 37, n: 4, id: 0 }, { m: 28, n: 4, id: 1 }, { m: SW + 1, n: 8, closed: 1, id: 3 }, { m: 5, n: 8, closed: 1, id: 4 }]);
  for (const s of tails) { s.p = Array.from({ length: s.n }, () => V()); s.a = new Float32Array(s.n * 4); }   // per link: rise, its speed, drift sideways, its speed

  /* ---- the fish, for the gulp -------------------------------------------- */
  const fishG = merge([[loft([[-.050, .003], [-.035, .010], [-.010, .019], [.018, .019], [.036, .012], [.047, .002]].map(([x, r]) => Array.from({ length: 10 }, (_, j) => V(x, Math.cos(j / 10 * TAU) * r, Math.sin(j / 10 * TAU) * r * .5))), { caps: 1 }), { id: 0 }], [k.card([[-.045, 0], [-.078, .024], [-.068, 0], [-.078, -.024]], { depth: .003 }), { id: 1 }]]);
  const fish = mesh(fishG, ink({ color: '#a9c7d8', shade: '#5d7fa6', line: .7, aid: 1, surf: 'if(vP.y<-.002)S.col=vec3(.93,.95,.93); if(length(vP.xy-vec2(.032,.004))<.0035)S.col=vec3(.08,.1,.16);' })); fish.visible = false; group.add(fish);

  /* ---- everything the pose is made of ------------------------------------- */
  const q = () => V(), Bm = new T.Matrix4(), Bq = new T.Quaternion(), Be = new T.Euler(), Hq = new T.Quaternion(), Hm = new T.Matrix4(), He = new T.Euler(0, 0, 0, 'YZX'), one = V(1, 1, 1);
  const seat = V(MT.saddle.x, MT.saddle.y, 0), H0 = V(.300, 1.690, 0);
  const st = { on: 0, open: 0, dopen: 0, beat: 0, alert: 0, near: 0, far: 0, nearUp: 0, farUp: 0, flare: 0, farFlare: 0, roll: 0, pitch: 0, bump: 0, yaw: 0, lead: 0, tip: 0, wave: 0, twist: 0, t: 0 };
  const c = q(), tn = q(), nn = q(), sv = q(), a = q(), b = q(), t0 = q(), t1 = q(), p0 = q(), p1 = q(), sB = q(), sH = q(), sTurn = q(), sRock = q(), TA = q(), hc = q(), look = q(), tmp = q(), tmp2 = q(), neckAt = q(), neckN = q(), neckS = q(), neckT = q(), prevHead = q(), hip = q(), heel = q();
  const w = { S: q(), E: q(), W: q(), H: q(), bone: [q(), q(), q()], nor: [q(), q(), q()], cs: [q(), q(), q()], K: [q(), q(), q()], G: q(), pf: vec([-.95, -.27, .10]), nf: vec([.02, .30, .95]), over: vec([.55, .65, .55]), pole: vec([-1, -.28, .62]), f: q(), r: q(), n: q(), LE: q(), BE: q(), fL: q(), fB: q(), cc: q(), b0: q(), b1: q(), v: q() };

  /* two-bone solve: joint from root a to target b, bending towards pole. result in o */
  const ik = (o, A, B, l1, l2, pole) => { tmp.copy(B).sub(A); const d0 = tmp.length(), d = clamp(d0, Math.abs(l1 - l2) + .01, (l1 + l2) * .9995); tmp.multiplyScalar(1 / d0); const x = (l1 * l1 + d * d - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); tmp2.copy(pole); ortho(tmp2, tmp); return o.copy(A).addScaledVector(tmp, x).addScaledVector(tmp2, h); };

  const HAND0 = [.024, .030, .026, .021, .015, .004], HAND1 = [.028, .030, .023, .016, .010, .003], AXES = ['x', 'y', 'z'];

  /* key poses of an opening wing: at o = 0 it is folded with the wrist on the bar (solved), then shrugged clear of the body,
     raised with the hand still swept back, and full. Each row: direction and upper side of upper arm, forearm and hand */
  const START = 1.2, KEY_O = [0, .30, .58, 1], pose = r => r.map(a => vec(a)), KEY_B = [null, pose([[-.70, .45, .55], [.45, .50, .74], [-.40, .10, .90]]), pose([[-.42, .70, .56], [.20, .82, .54], [-.80, .52, .32]]), pose([[-.20, .74, .64], [.20, .78, .60], [-.12, .80, .58]])],
    KEY_N = [null, pose([[-.20, .90, .35], [-.68, .70, .20], [0, .90, .35]]), pose([[-.20, .55, -.80], [-.22, .55, -.80], [-.12, .40, -.91]]), pose([[-.16, .62, -.77], [-.16, .60, -.78], [-.22, .56, -.80]])];
  /* what the station asks for, and the pose that answers: the awkward middle, where the wing is edge on, is never held */
  const unfold = s => s < .15 ? s * .4 : s < .30 ? lerp(.06, .56, (s - .15) / .15) : lerp(.56, 1, (s - .30) / .70);
  const turnX = (v, r) => { const c = Math.cos(r), s = Math.sin(r), y = v.y; v.y = y * c + v.z * s; v.z = v.z * c - y * s; }, turnY = (v, r) => { const c = Math.cos(r), s = Math.sin(r), x = v.x; v.x = x * c + v.z * s; v.z = v.z * c - x * s; };

  /* ---- a wing, solved on the right and written on `side` ------------------- */
  const wing = (f, side, si, ruf, lift0) => {
    const o = st.open + ruf * .10 * (1 - st.open), e = ss(.05, .62, o), beat = st.beat, up = ss(.45, 1, o), sw = ss(.32, .72, o), aft = ss(.08, .42, o), tw = (side > 0 ? st.flare : st.farFlare) * sw;
    w.S.set(lerp(.070, .010, e), lerp(1.105, 1.165, e), lerp(.150, .070, e) * side).applyMatrix4(Bm); w.S.z *= side;
    /* riding: the wrist rests on the bar */
    w.G.copy(MT.grip); w.G.z *= side; w.G.copy(PB.steer(w.G, f.steer || 0)); w.G.z *= side; w.G.y += .034; w.G.x -= .010; w.G.z += .020;
    ik(w.E, w.S, w.G, LH, LF, w.pole); w.K[0].copy(w.E).sub(w.S).normalize(); w.K[1].copy(w.G).sub(w.E).normalize(); w.K[2].copy(w.pf);
    /* open: the upper arm leads, the hand follows; then the beat runs down the wing a little late at every joint */
    for (let i = 0; i < 3; i++) {
      const q = clamp(o * (1.18 - .09 * i) - .09 * i * (1 - o)), n = q < KEY_O[1] ? 0 : q < KEY_O[2] ? 1 : 2, x = (q - KEY_O[n]) / (KEY_O[n + 1] - KEY_O[n]), t = lerp(x, x * x * (3 - 2 * x), .6), B = w.bone[i], N = w.nor[i];
      nlerp(B, n ? KEY_B[n][i] : w.K[i], KEY_B[n + 1][i], t); nlerp(N, n ? KEY_N[n][i] : w.nf, KEY_N[n + 1][i], t);
      const r = Math.sin(beat - i * .62) * (.20 + .05 * i) * up + (side > 0 ? st.nearUp : st.farUp) * sw, y = (side > 0 ? st.near : st.far) * aft; turnX(B, r); turnX(N, r); turnY(B, y); turnY(N, y);
      ortho(N, B); w.cs[i].crossVectors(B, N); N.multiplyScalar(Math.cos(tw)).addScaledVector(w.cs[i], Math.sin(tw)); w.cs[i].crossVectors(B, N);
    }
    const big = 1 + .32 * e; w.E.copy(w.S).addScaledVector(w.bone[0], LH * big); w.W.copy(w.E).addScaledVector(w.bone[1], LF * big); w.H.copy(w.W).addScaledVector(w.bone[2], LP * big);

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
    const air = f.air ?? 1, tm = st.t, fan = ss(.28, .85, o), fl3 = Math.sin(beat - 1.6), tuck = 1 - .3 * env(.10, .28, .34, .54, o);
    /* where the viewer is. The hand feathers turn a little on their shafts towards him, or an opening wing would shrink to a few wires */
    f.cam ? w.v.copy(f.cam.position).sub(H0).normalize() : w.v.set(0, 0, 1); w.v.z *= side;
    for (const F of feathers) {
      if (F.side !== side || F.bone === undefined) continue; const B = F.bone, eb = B === 2 ? ss(.03, .36, o) : e;
      w.r.copy(B === 0 ? w.S : B === 1 ? w.E : w.W).addScaledVector(w.bone[B], F.u * big * (B === 0 ? LH : B === 1 ? LF : LP)); if (F.u < 0) w.r.copy(w.E).addScaledVector(w.bone[0], F.u * LF);
      w.n.copy(w.nor[B]); const off = F.offF ? lerp(F.offF, F.off, eb) : F.off;
      /* the hand opens like a fan: closed, every primary lies along the bone */
      const ph = (B === 2 ? lerp(86, F.phi, fan) : F.phi) * D2R; a.copy(w.cs[B]).multiplyScalar(Math.cos(ph)).addScaledVector(w.bone[B], Math.sin(ph)); nlerp(F.d, F.fold, a, eb);
      /* wind in the trailing feathers, a shake, or no weight at all */
      const s = F.seed, fl0 = F.kind === 'P' || F.kind === 'S' ? (F.kind === 'P' ? .030 : .012) * air * (1 - .4 * eb) : .004, wob = Math.sin(tm * 13 + s * 1.9) * .6 + Math.sin(tm * 21 + s * 3.7) * .4, li = fl0 * wob + ruf * (F.kind === 'S' || F.kind === 'P' ? .35 : 1) * (.26 + .42 * Math.sin(s * 2.4 + tm * 34)) + lift0 * (.05 + .05 * Math.sin(tm * .9 + s));
      let L = F.len * big * (F.kind === 'S' ? 1 + .16 * e : B === 2 ? tuck : 1), bend = lerp(-.03, F.bend + .05 * (B === 2 ? -fl3 : 0), eb);
      if (F.kind === 'A') { bend = lerp(F.bend, .02, eb); L *= 1 - .25 * eb; w.r.addScaledVector(F.d, -.024); if (side > 0 && f.ring > 0) { const go = Math.sin(clamp(f.ring) * Math.PI) * (1 - e); tmp.copy(MT.bell).sub(w.r).normalize(); F.d.lerp(tmp, go * (F.i ? .6 : 1)).normalize(); L = lerp(L, .15, go * (F.i ? .3 : 1)); bend *= 1 - go; } w.n.copy(nlerp(tmp2, w.over, w.nor[2], eb)); }
      ortho(w.n, F.d); F.d.addScaledVector(w.n, li).normalize(); ortho(w.n, F.d); w.r.addScaledVector(w.n, off);
      let roll = F.roll; if (B === 2) { const nv = w.n.dot(w.v), sv = tmp.crossVectors(F.d, w.n).dot(w.v); roll += .8 * clamp(nv / .12, -1, 1) * clamp(sv / .3, -1, 1) * (1 - ss(.15, .6, Math.abs(nv))); }
      blade(F, w.r, F.d, w.n, L, bend, roll);
    }
  };

  /* ---- each frame ----------------------------------------------------------- */
  const update = f => {
    const dt = Math.min(.05, f.dt || 0), g = f.g ?? 1, air = f.air ?? 1, stop = f.halt || 0, cad = f.cad ?? 1, tr = f.trick, t = f.t || 0;
    /* a jump in time is a new picture: start from rest */
    const first = !st.on || Math.abs(t - st.t) > .25; st.on = 1; st.t = t;
    const ease = (now, to, rate) => first ? to : lerp(now, to, 1 - Math.exp(-dt * rate));
    /* the wings have weight: they answer in about a second and a half, whatever is asked */
    { const to = unfold(f.spread || 0), W = 3.6; if (first) { st.open = to; st.dopen = 0; } st.dopen += ((to - st.open) * W * W - 2 * W * st.dopen) * dt; st.open = clamp(st.open + st.dopen * dt); uOpen.value = st.open; }
    /* one beat in 3.4 s, quicker down than up. It starts anew whenever the wings open, so that they reach their full width on the way down. Seen from the side the near wing sweeps back and the far one stays forward, so there are always two */
    { if (first || st.open < .03) st.from = st.open > .5 ? t - 1.05 : t; const x = START + (t - st.from) * TAU / 3.4, v = f.cam ? Math.atan2(f.cam.position.x, f.cam.position.z) / D2R : 0; st.beat = x + .28 * Math.sin(x); const fr = ss(4, 38, v), bk = ss(0, 28, -v); const go = (k, side, front, back) => st[k] = ease(st[k], lerp(lerp(side, front, fr), back, bk) * D2R, 2); go('near', -46, -10, -32); go('far', 6, 16, -34); go('nearUp', -9, -9, 4); go('farUp', 8, -6, -16); go('flare', 6, 28, 0); go('farFlare', 0, -10, 0); }

    /* tricks, as a few envelopes in seconds, timed to the sounds in audio.js: ruffle 1.6 s, yawn and gulp 2.8 s */
    const id = tr && tr.id, sec = tr ? tr.t * (id === 'ruffle' ? 1.6 : 2.8) : 0, yawn = id === 'yawn' ? env(0, .95, 1.75, 2.75, sec) : 0, gape = id === 'yawn' ? env(.14, 1.15, 1.65, 2.55, sec) : 0;
    /* a shiver from the head to the tail, and a moment for every feather to lie down again */
    const shake = id === 'ruffle', rufH = shake ? env(0, .16, .46, .74, sec) : 0, rufB = shake ? env(.16, .42, .78, 1.20, sec) : 0, rufT = shake ? env(.55, .80, 1.08, 1.45, sec) : 0, rat = sec * TAU * 7.5;
    /* gulp: up goes the fish, the bill shuts on it at .30, the lump leaves the pouch at .56 and is down by 1.1; one hiccup */
    const gulp = id === 'gulp', snap = gulp ? env(0, .10, .21, .30, sec) : 0, back = gulp ? .32 * ss(0, .16, sec) + .34 * ss(.24, .54, sec) - .66 * ss(1.15, 1.85, sec) - .06 * env(.99, 1.06, 1.10, 1.28, sec) : 0, savour = gulp ? env(.40, .62, 1.10, 1.70, sec) : 0;

    /* at a stop the bicycle leans to the planted foot (bike.js sets f.halt and f.lean), and the bird slides a little that way */
    const lean = f.lean || 0; group.rotation.x = lean;
    /* the leg goes out while she brakes, the foot just clear of the ground. She sets it down as the wheels come to rest, and her weight follows */
    const plant = ss(.15, .95, stop), landed = plant * (1 - ss(.08, .36, f.v || 0));
    /* body: sits on the saddle, rocks from the hips with the pedals */
    const ped = f.crank || 0, rock = Math.min(1.2, cad) * (1 - stop), breathe = Math.sin(t * 1.5) * .004, fly = ss(.2, .9, st.open);
    Be.set(Math.sin(ped) * .030 * rock + stop * .10 + rufB * Math.sin(rat) * .07, Math.cos(ped) * .018 * rock, .012 * Math.sin(ped * 2 + .6) * rock + fly * .10 + stop * .05);
    Bq.setFromEuler(Be); Bm.makeRotationFromQuaternion(Bq); a.copy(seat).applyQuaternion(Bq); Bm.setPosition(seat.x - a.x, seat.y - a.y + .008 * Math.cos(ped * 2) * rock + (1 - g) * .012 + .016 * (1 - Math.sin(st.beat - .5)) * ss(.5, 1, st.open) - stop * .016 - landed * .014, seat.z - a.z + stop * .035);
    const puff = 1 + breathe + rufB * .15 + rufT * .04; sB.set(0, 0, 1).applyQuaternion(Bq);
    BODY.forEach((r, i) => { const an = r[2] * D2R; c.set(r[0], r[1], 0).applyMatrix4(Bm); nn.set(-Math.sin(an), Math.cos(an), 0).applyQuaternion(Bq); ring(i, c, nn, sB, r[3] * puff, r[4] * puff, r[5] * puff); });

    /* head: held still in the air while the bicycle works underneath it */
    st.roll = ease(st.roll, (f.sway || 0) + (f.roll || 0), 1.6); st.pitch = ease(st.pitch, f.pitch || 0, 1.6); st.bump = ease(st.bump, f.bump || 0, 1.6);
    const dr = clamp((f.sway || 0) + (f.roll || 0) - st.roll, -.2, .2), dp = clamp((f.pitch || 0) - st.pitch, -.2, .2), db = clamp((f.bump || 0) - st.bump, -.08, .08);
    /* where to look: a target, the road, or now and then the viewer. To the side a turn of the head is enough, and never so far that the bill
       points straight away from the viewer or straight at him: birds look with one eye. For a target straight behind her she looks back over the shoulder nearer to him, so that her face passes by on the way */
    let yaw = 0, pit = -.02; const seen = f.cam ? Math.atan2(f.cam.position.z, f.cam.position.x) : Math.PI / 2;
    if (f.lookV) {
      look.copy(f.lookV).sub(H0); yaw = Math.atan2(look.z, look.x); pit = Math.atan2(look.y, Math.hypot(look.x, look.z)) * .8;
      if (-look.x > .94 * look.length()) { yaw = Math.min(Math.abs(yaw), 2.75) * (seen < 0 ? -1 : 1); pit = Math.max(pit, -.2); } else yaw = clamp(yaw * .85, clamp(seen - 2.4, -.95, 0), clamp(seen - .9, 0, .95));
    } else { const W = 11.5, n = Math.floor(t / W), at = t - n * W - 3 - h1(n * 1.7) * 4.5, gl = env(0, .7, 2.3, 3.1, at); if (gl > 0) { yaw = clamp(seen - 1.05, 0, .72) * gl; pit = -.03; } else yaw = (n1(t * .23) - .5) * .16; }
    /* the neck starts to turn first and the head follows; both come to rest softly, never faster than a calm bird would */
    const pace = 1.5 - .35 * ss(1.2, 2.4, Math.abs(yaw)), turn = (k, to) => { if (first) { st[k] = to; st[k + 'V'] = 0; } st[k + 'V'] = clamp(st[k + 'V'] + ((to - st[k]) * 20 - 9 * st[k + 'V']) * dt, -pace, pace); st[k] += st[k + 'V'] * dt; };
    st.alert = ease(st.alert, f.lookV ? 1 : fly, 2); turn('lead', yaw); turn('yaw', st.lead); turn('tip', clamp(pit, -.55, .8));
    const up = yawn * 1.42 + back, hp = -.235 + st.tip * (1 - yawn) + up - dp + fly * .10 + rufH * .1, calm = (1 - yawn) * (1 - savour), hy = st.yaw * calm, hl = st.lead * calm, turned = ss(1.1, 2.7, Math.abs(hl)), hr = -dr - lean * .85 + rufH * Math.sin(rat) * .30;
    He.set(hr, -hy, hp, 'YZX'); Hq.setFromEuler(He);
    hc.copy(H0); hc.x += Math.abs(Math.sin(hl)) * -.03 - turned * .13 - yawn * .10 - savour * .03 + fly * .015 - stop * .02; hc.y += -db + yawn * .07 + savour * .02 + fly * .02 + stop * .012 + dp * -.3 + (1 - g) * .015; hc.z += dr * 1.6 + Math.sin(hl) * .045 - lean * .55;
    hc.y += Math.sin(t * .8) * .004; Hm.compose(hc, Hq, one); head.matrix.copy(Hm); head.matrixWorldNeedsUpdate = true;

    /* neck: one Hermite S from the breast to the skull, and the head rows blended between two attitudes */
    const flex = ss(.15, 1.1, up), hr0 = i => { const A = HEAD0[i], B = HEAD1[i]; rowT.length = 0; for (let j = 0; j < 6; j++) rowT[j] = lerp(A[j], B[j], flex); return rowT; };
    const R0 = hr0(0); p1.set(R0[0], R0[1], 0).applyMatrix4(Hm); t1.set(Math.cos(R0[2] * D2R), Math.sin(R0[2] * D2R), 0).applyQuaternion(Hq); const hw = R0[5], hbk = R0[3], hfr = R0[4];
    const last = BODY[NB - 1]; p0.set(last[0], last[1], 0).applyMatrix4(Bm); t0.set(Math.cos(last[2] * D2R), Math.sin(last[2] * D2R), 0).applyQuaternion(Bq); sH.set(0, 0, 1).applyQuaternion(Hq);
    /* the skin of the neck turns with the head, more and more on the way up */
    sTurn.set(Math.sin(hy), 0, -Math.cos(hy)).add(sH); sRock.set(0, 0, -1).add(sB);
    const span = p0.distanceTo(p1), m0 = span * 1.75, m1 = span * 1.55, lump = gulp ? 1.02 - .92 * ss(.54, 1.14, sec) : -1, lumpA = gulp ? env(.52, .62, .94, 1.10, sec) : 0;
    const herm = (u, P, D) => { const u2 = u * u, u3 = u2 * u, a0 = 2 * u3 - 3 * u2 + 1, a1 = u3 - 2 * u2 + u, a2 = 3 * u2 - 2 * u3, a3 = u3 - u2; P.set(0, 0, 0).addScaledVector(p0, a0).addScaledVector(t0, a1 * m0).addScaledVector(p1, a2).addScaledVector(t1, a3 * m1); const b0 = 6 * u2 - 6 * u, b1 = 3 * u2 - 4 * u + 1, b3 = 3 * u2 - 2 * u; D.set(0, 0, 0).addScaledVector(p0, b0).addScaledVector(t0, b1 * m0).addScaledVector(p1, -b0).addScaledVector(t1, b3 * m1).normalize(); };
    const frame = (u, S, N, D) => { const tw = ss(.15, 1, u), y = hy * tw; S.set(-Math.sin(y), 0, Math.cos(y)).addScaledVector(sTurn, tw).addScaledVector(sRock, 1 - tw); if (rufH) { a.crossVectors(D, S); S.addScaledVector(a, Math.sin(rat - u * 3 + 3) * .5 * rufH * Math.sin(u * Math.PI)); } ortho(S, D); N.crossVectors(S, D); };
    const bulge = u => lumpA * .040 * Math.exp(-(((u - lump) / .10) ** 2));
    for (let i = 0; i < NN; i++) {
      const u = (i + 1) / (NN + 1); herm(u, c, tn); frame(u, sv, nn, tn);
      const s0 = (1 - u) ** 3.1, bu = bulge(u), pf = 1 + rufH * .26 * Math.sin(u * Math.PI);
      ring(NB + i, c, nn, sv, (lerp(hbk, last[3], s0) + bu * .4) * pf, (lerp(hfr, last[4], s0) + bu) * pf, (lerp(hw, last[5], s0) + bu * .8) * pf);
    }
    for (let i = 0; i < NH; i++) { const r = hr0(i), an = r[2] * D2R; c.set(r[0], r[1], 0).applyMatrix4(Hm); nn.set(-Math.sin(an), Math.cos(an), 0).applyQuaternion(Hq); ring(NB + NN + i, c, nn, sH, r[3], r[4], r[5]); }
    spine.flush();
    uLid.value = Math.max(.32 + .30 * savour, yawn * .75, blink(t));

    /* pouch: five weights on springs, slung between the jaw and the throat */
    const jaw = gape * .84 + snap * .62, bow = 1 + jaw * .9, cj = Math.cos(jaw), sj = Math.sin(jaw), hx = .004, hyy = -.036;
    const along = s => Math.max(0, (lerp(.004, BX + BL * .985, s) - BX) / BL);
    const rim = (s, o) => { const u = along(s), x = lerp(.004, BX + BL * .985, s) - hx, y = (top(u) - hgt(u)) * .92 - .004 - hyy; return o.set(hx + x * cj + y * sj, hyy + y * cj - x * sj, 0).applyMatrix4(Hm); };
    const rimW = s => { const u = Math.min(along(s), .97); return lerp(.0575, wid(u) * .96, ss(0, .09, s)) * (1 - ss(.90, 1, s) * .8) * (1 + (bow - 1) * Math.sin(Math.min(1, s * 1.05) * Math.PI)); };
    herm(.76, neckAt, neckT); frame(.76, neckS, neckN, neckT); TA.copy(neckAt).addScaledVector(neckN, -hfr * .9);
    rim(0, c); sacD[0].copy(TA).sub(c); sacD[6].set(0, 0, 0);
    if (first) prevHead.copy(hc);
    /* rig space, but gravity stays upright */
    const gust = .5 + n1(t * 1.3) * .8 + Math.sin(t * 9) * .12, down = tmp.set(Math.sin(f.pitch || 0), -Math.cos(f.pitch || 0), 0), dn = nn.set(0, -1, 0).applyQuaternion(Hq);
    const lumpP = gulp ? env(.24, .32, .52, .66, sec) : 0, lumpS = gulp ? .8 - .8 * ss(.30, .60, sec) : 0;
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
    prevHead.copy(hc); uToHead.value.copy(Hm).invert(); uSide.value = f.cam ? Math.abs(tmp2.copy(f.cam.position).sub(hc).normalize().dot(sH)) + .5 * Math.max(0, tmp2.dot(a.set(1, 0, 0).applyQuaternion(Hq))) : 1;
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
    /* seen from right behind, the crest would be six bare edges: there it spreads into a small fan. w.v is still mirrored from the far wing */
    w.v.z *= -1; const away = ss(.76, .99, -tmp.set(1, 0, 0).applyQuaternion(Hq).dot(w.v));
    for (const F of feathers) {
      if (F.bone !== undefined) continue; const onHead = F.kind === 'N', side = F.side, s = F.seed, ru = onHead ? rufH : F.kind === 'T' ? Math.max(rufT, rufB * .3) : rufB;
      w.r.copy(F.at); F.d.copy(F.dirB); if (F.atF) { w.r.lerp(F.atF, 1 - fly); F.d.lerp(F.dirF, 1 - fly).normalize(); } w.r.z *= side; F.d.z *= side; w.n.copy(F.nB); w.n.z *= side; if (onHead) { F.d.set(F.d.x * (1 - .5 * away), F.d.y + .45 * away, F.d.z + F.splay * away).normalize(); w.n.x -= 2 * away; ortho(w.n, F.d); } w.r.applyMatrix4(onHead ? Hm : Bm); F.d.applyQuaternion(onHead ? Hq : Bq); w.n.applyQuaternion(onHead ? Hq : Bq); w.r.z *= side; F.d.z *= side; w.n.z *= side;
      if (F.kind === 'T') { F.d.z += Math.sin(rat - 2) * .16 * rufT; F.d.y += .10 * fly + .13 * stop; }
      const wob = Math.sin(t * 11 + s * 1.7) * .6 + Math.sin(t * 17.3 + s * 2.9) * .4; if (onHead) { const sway = air * (.20 * Math.sin(t * 5.2 - s * .9) + .08 * Math.sin(t * 12.4 + s * 2.1)) + .05 * Math.sin(t * 1.3 + s); F.d.x -= .22 * air; F.d.y += sway + (1 - g) * .18 + st.alert * .22; F.d.normalize(); }
      F.d.addScaledVector(w.n, ru * (.24 + .42 * Math.sin(s * 2.4 + t * 34)) + (F.kind === 'T' ? .015 : .006) * air * wob + lift0 * .05).normalize(); ortho(w.n, F.d);
      /* when the head turns, the two lowest tufts would sink into the neck and show there as slivers: they draw in */
      blade(F, w.r, F.d, w.n, F.len * (onHead && s > 343 ? 1 - .97 * ss(.06, .32, Math.abs(hl)) : 1), F.bend, F.roll, F.curl);
    }
    plumes.attributes.position.needsUpdate = plumes.attributes.normal.needsUpdate = true;

    /* legs */
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1, P = PB.pedal(ped, side), ph = -ped + (side < 0 ? Math.PI : 0), out = side > 0 ? plant : 0;
      /* ankling: heel drops on the way down, toes point on the way up */
      let ft = -.10 - .20 * Math.sin(ph + .5); ft = lerp(ft, -.26, out); a.set(P.x + .012, P.y + .013, P.z + .022 * side); b.set(.150, .030 * Math.cos(lean) + .315 * Math.sin(lean), .315 * Math.cos(lean) - .030 * Math.sin(lean)); const arc = Math.sin(out * Math.PI) * .07; a.lerp(b, out); a.y += arc + (out - (side > 0 ? landed : 0)) * .05;
      const toe = lerp(-.16, -.30, out) * side; He.set(-lean * out, toe, ft, 'YZX'); Hq2.setFromEuler(He); FM.compose(a, Hq2, one); foot.setMatrixAt(i, FM);
      heel.set(-.055, .042, 0).applyMatrix4(FM);                            // where the shank meets the foot
      hip.set(.020 + .02 * Math.cos(ph), .815 + .022 * Math.sin(ph) * (1 - out), .112 * side).applyMatrix4(Bm); hip.y -= .045 * out; hip.x += .03 * out;
      b.set(-1, -.05, .10 * side); ik(c, hip, heel, L1, L2, b);
      limb(thigh, i, hip, c, L1, side); limb(shank, i, c, heel, L2, side);
    }
    foot.instanceMatrix.needsUpdate = thigh.instanceMatrix.needsUpdate = shank.instanceMatrix.needsUpdate = true;

    /* scarf: the turn round the neck, the knot, the tails on the wind */
    const US = .20; herm(US, neckAt, neckT); frame(US, neckS, neckN, neckT); const wr = scarf.parts[2], kn = scarf.parts[3], s0 = (1 - US) ** 3.1, Rb = lerp(hbk, last[3], s0) + .008, Rf = lerp(hfr, last[4], s0) + .008 + bulge(US), Rw = lerp(hw, last[5], s0) + .008;
    for (let i = 0; i <= SW; i++) { const an = i / SW * TAU, ca = Math.cos(an), sa = Math.sin(an), R = ca > 0 ? Rb : Rf; b.set(0, 0, 0).addScaledVector(neckN, ca * R).addScaledVector(neckS, sa * Rw); a.copy(b).normalize(); b.add(neckAt).addScaledVector(neckT, ca * .022); for (let j = 0; j <= 8; j++) { const q = j / 8 * TAU, o = Math.cos(q) * .014, l = Math.sin(q) * .040; wr.set(i, j, b.x + a.x * o + neckT.x * l, b.y + a.y * o + neckT.y * l, b.z + a.z * o + neckT.z * l); } }
    c.copy(neckAt).addScaledVector(neckN, Rb * .80).addScaledVector(neckS, Rw * .62).addScaledVector(neckT, .012);
    for (let i = 0; i < 5; i++) { const u = i / 4 * 2 - 1, r = Math.sqrt(Math.max(0, 1 - u * u * .96)); for (let j = 0; j <= 8; j++) { const q = j / 8 * TAU; kn.set(i, j, c.x - .030 * u + Math.sin(q) * r * .006, c.y + Math.cos(q) * r * .034 - u * .004, c.z + Math.sin(q) * r * .024); } }
    const blow = clamp(air), open = ss(.2, .6, st.open); st.wave = first ? t * 7 : st.wave + dt * (3.2 + 4.2 * blow); st.twist = first ? t * 2.5 : st.twist + dt * (.5 + 2.2 * blow);
    tails.forEach((s, q) => {
      const A = s.a, n = Math.max(1, Math.ceil(dt / .009)), h = dt / n, gu = .8 + .4 * n1(t * 1.1 + q * 5);
      s.p[0].copy(c); s.p[0].x -= .018; s.p[0].z += s.z;
      for (let i = 1; i < s.n; i++) {
        const u = i / (s.n - 1), j = i * 4, run = st.wave - i * .62 + q * 1.9;
        /* each link leans with the wind, sinks with weight, and carries the wave a little later than the last.
           With no air and no weight the two ends still trail behind her, one over the other, on one long slow wave */
        const swim = (.24 - .28 * q + .46 * ss(.02, .4, u) * Math.sin(t * .8 - i * .5 + q * .6)) * (1 - .5 * open);
        const rise = lerp(lerp(swim, -.42 - .1 * q, g), .10 + .10 * q - .10 * g * u, blow) + Math.sin(run) * (.16 + .34 * u) * gu * blow, drift = Math.sin(run * .8 + 1.3) * (.10 + .24 * u) * lerp(.12, gu, blow) * (1 - .6 * open) + lerp(q ? -.10 * blow : .12, -.10 - .06 * q, open);
        if (first) { A[j] = rise; A[j + 2] = drift; A[j + 1] = A[j + 3] = 0; } const kk = lerp(60, 260, blow), dd = lerp(6, 15, blow);
        for (let z = 0; z < n && dt > 0; z++) { A[j + 1] += ((rise - A[j]) * kk - A[j + 1] * dd) * h; A[j] += A[j + 1] * h; A[j + 3] += ((drift - A[j + 2]) * kk - A[j + 3] * dd) * h; A[j + 2] += A[j + 3] * h; }
        const ca = Math.cos(A[j]), p = s.p[i]; p.set(-ca * Math.cos(A[j + 2]), Math.sin(A[j]), ca * Math.sin(A[j + 2])).multiplyScalar(s.L).add(s.p[i - 1]);
        /* the open wings leave it a narrow lane along the back */
        p.z = lerp(p.z, clamp(p.z, -.045 - .03 * q, .015 - .03 * q), open * Math.min(1, i / 3));
      }
      const G = scarf.parts[q], R = (s.n - 1) * 3, at = i => s.p[clamp(i, 0, s.n - 1)];
      for (let i = 0; i <= R; i++) {
        const u = i / R, i0 = Math.min(s.n - 2, Math.floor(i / 3)), fr = i / 3 - i0, A0 = at(i0 - 1), B0 = at(i0), C0 = at(i0 + 1), D0 = at(i0 + 2);
        for (const ax of AXES) { const e0 = 2 * A0[ax] - 5 * B0[ax] + 4 * C0[ax] - D0[ax], e1 = 3 * (B0[ax] - C0[ax]) + D0[ax] - A0[ax]; tmp[ax] = B0[ax] + .5 * fr * (C0[ax] - A0[ax] + fr * (e0 + fr * e1)); tn[ax] = C0[ax] - A0[ax] + fr * (2 * e0 + 3 * fr * e1); }
        tn.normalize(); const tw = Math.sin(st.twist - i * .14 + q * 2) * lerp(.32, .5, blow) + .30; ortho(b.set(0, 0, 1), tn); a.crossVectors(tn, b).multiplyScalar(Math.cos(tw)).addScaledVector(b, Math.sin(tw)); b.crossVectors(tn, a); const wd = s.w * lerp(.42, 1, ss(0, .45, u)) * .5;
        for (let j = 0; j <= 4; j++) { const v = j / 2 - 1, cu = (v * v - .5) * .010; G.set(i, j, tmp.x + a.x * v * wd + b.x * cu, tmp.y + a.y * v * wd + b.y * cu, tmp.z + a.z * v * wd + b.z * cu); }
      }
    });
    scarf.flush();

    /* the fish leaves the bill, turns over at the top, and comes down head first */
    fish.visible = gulp && sec > .03 && sec < .29; if (fish.visible) { const u = clamp((sec - .03) / .25); a.set(.46, .03, 0).applyMatrix4(Hm); b.set(.22, -.01, 0).applyMatrix4(Hm); fish.position.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + 4 * u * (1 - u) * .24, lerp(a.z, b.z, u)); fish.rotation.set(0, 0, 1.3 - u * 5.0); fish.scale.setScalar(1.5 - .6 * ss(.85, 1, u)); }
  };

  /* small tools the frame needs */
  const rowT = [], Hq2 = new T.Quaternion(), FM = new T.Matrix4(), LM = new T.Matrix4(), lx = q(), ly = q(), lz = q();
  /* set a limb instance: +y at A, running down to B, its x axis facing forward */
  const limb = (m, i, A, B, L, side) => { ly.copy(A).sub(B); const l = ly.length(); ly.multiplyScalar(1 / l); lx.set(1, 0, 0); ortho(lx, ly); lz.crossVectors(lx, ly); LM.makeBasis(lx, ly.multiplyScalar(l / L), lz).setPosition(A); m.setMatrixAt(i, LM); };
  /* an unhurried blink, sometimes two */
  const blink = t => { const W = 4.7, n = Math.floor(t / W), x = t - n * W - h1(n + 5) * 3.4, one = y => env(0, .07, .10, .24, y); return Math.max(one(x), h1(n * 3.1) > .7 ? one(x - .34) : 0); };

  return { group, update };
};
})();
