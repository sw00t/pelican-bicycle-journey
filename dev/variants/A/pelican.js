/* The rider: an American white pelican (Pelecanus erythrorhynchos).
   Everything soft (body, neck, pouch, arms, scarf) is a loft rewritten each frame.
   Everything feathered is one instanced blade laid over those forms in ordered rows.
   Rig space: x forward, y up, z to the rider's right. The left wing and leg are computed
   as right ones inside a group mirrored in z. */
(() => {
PB.pelican = k => {
const { T, V, C, ink, mesh, loft, tube, merge, M4, clamp, lerp, ss, TAU, rng, n1, h1 } = k, MOUNT = PB.MOUNT, Q = () => new T.Quaternion();
const group = new T.Group(), head = new T.Group(), jaw = new T.Group(); group.add(head); head.add(jaw);
const COL = { white: '#f6f1e4', bill: '#f5b041', skin: '#f3a43a', pouch: '#ec8a2c', leg: '#ea8130', nail: '#d9652b', black: '#343a4d', crest: '#f3dfa0', scarf: '#24407a' };
const deg = Math.PI / 180;

/* ---- small tools ---------------------------------------------------- */
/* piecewise smooth table: rows [x, a, b, ...] */
const table = rows => (x, c = 1) => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1]; return lerp(a[c], b[c], ss(a[0], b[0], x) * .5 + clamp((x - a[0]) / (b[0] - a[0])) * .5); };
/* rotation whose x axis is `dir` and whose y axis leans towards `nor` */
const bx = V(), by = V(), bz = V(), bm = new T.Matrix4();
const basis = (dir, nor, q = Q()) => { bx.copy(dir).normalize(); bz.crossVectors(bx, nor).normalize(); by.crossVectors(bz, bx); return q.setFromRotationMatrix(bm.makeBasis(bx, by, bz)); };
/* a skin over m rings of n points, rewritten in place. open = a strip that does not close */
const skin = (m, n, mat, open) => {
  const w = n + 1, P = new Float32Array(m * w * 3), N = new Float32Array(m * w * 3), uv = [], ix = [];
  for (let i = 0; i < m; i++) for (let j = 0; j <= n; j++) { uv.push(j / n, i / (m - 1)); if (i < m - 1 && j < n) { const a = i * w + j; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } }
  const g = new T.BufferGeometry(), pa = new T.BufferAttribute(P, 3), na = new T.BufferAttribute(N, 3); pa.usage = na.usage = T.DynamicDrawUsage;
  g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return { mesh: mesh(g, mat), P,
    put(i, j, x, y, z) { const q = (i * w + j) * 3; P[q] = x; P[q + 1] = y; P[q + 2] = z; },
    done() {
      for (let i = 0; i < m; i++) { const u = (i ? i - 1 : 0) * w, d = (i < m - 1 ? i + 1 : i) * w;
        for (let j = 0; j <= n; j++) {
          const l = (i * w + (j ? j - 1 : open ? 0 : n - 1)) * 3, r = (i * w + (j < n ? j + 1 : open ? n : 1)) * 3, a = (u + j) * 3, b = (d + j) * 3, q = (i * w + j) * 3;
          const ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], cx = P[b] - P[a], cy = P[b + 1] - P[a + 1], cz = P[b + 2] - P[a + 2];
          N[q] = ay * cz - az * cy + 1e-9; N[q + 1] = az * cx - ax * cz; N[q + 2] = ax * cy - ay * cx; } }
      pa.needsUpdate = na.needsUpdate = true; } };
};

/* ---- materials ------------------------------------------------------ */
const uB = { uAir: { value: .5 }, uRuf: { value: new T.Vector2() }, uLid: { value: .4 } };
/* `mm`: metres covered by one design pixel here. Lines thin out as the rider gets small in the print */
const MM = 'float mm=min(length(dFdx(vW)),length(dFdy(vW)))*uPx, far=smoothstep(.0013,.0044,mm);';
/* bare skin and horn keep a warm shadow whatever the world's shade colour is */
const WARM = 'S.hasShade=1.; S.shade=S.col*mix(uShd[k],vec3(.93,.60,.52),.62);';
/* plumage of body, neck and head: flat white with small carved feather marks */
const marks = MM + `S.line*=1.-.35*far;
  vec2 fq=vUv*vec2(22.,FEA); float fr=floor(fq.y); fq.x+=mod(fr,2.)*.5; vec2 fc=fract(fq)-.5; float fa=abs(length(fc*vec2(1.,.85))-.38);
  float fm=step(.12,DIR fc.y)*aastep(-.035,-fa)*step(.47,n2(vec2(floor(fq.x)*.7,fr*.45)+3.))*sat(1.5-fwidth(fq.y)*8.); S.col=mix(S.col,S.col*vec3(.78,.76,.82),fm*.8);`;
const feat = (n, dir = '-') => marks.replace('FEA', n + '.').replace('DIR', dir), white = 0.137, plume = o => ink(Object.assign({ id: white, color: COL.white, line: 1, self: .7, cut: .24, cutF: 62, th: .02 }, o));
const mBody = plume({ surf: feat(44) });

/* one blade for every feather. x runs along the shaft (0..1), z across it, y is the upper face.
   aA = line weight, droop, finger (primary with a notched tip), flutter; aB = flutter speed, phase, place along the bird 0..1, tip line */
const blade = (() => { const nx = 9, pos = [], nor = [], uv = [], ix = [];
  for (let i = 0; i <= nx; i++) { const x = 1 - Math.pow(1 - i / nx, 1.7), w = Math.min(1, .5 + 1.5 * x) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (x - .7) / .3), 2.2)));
    for (let j = 0; j < 3; j++) { pos.push(x, 0, (j - 1) * .5 * Math.max(w, .02)); nor.push(0, 1, 0); uv.push(x, j / 2); if (i < nx && j < 2) { const a = i * 3 + j; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } } }
  return { pos, nor, uv, ix }; })();
const mFeather = ink({ color: '#ffffff', line: .3, side: T.DoubleSide, id: .41, uniforms: uB, grain: .4,
  vdecl: 'in vec4 aA,aB; uniform float uAir; uniform vec2 uRuf;', vary: 'vec4 vA; float vTip',
  vert: `float x=uv.x, sd=uv.y*2.-1.; vA=aA; vTip=aB.w;
    p.z*=1.-aA.z*.46*smoothstep(.36,.60,x)*(sd<0.?1.:.8);
    float rf=uRuf.x*smoothstep(aB.z*.5,aB.z*.5+.22,uRuf.y)*smoothstep(1.,.75,uRuf.y+.25-aB.z*.25);
    float ph=uT*aB.x+aB.y, fl=aA.w*uAir*(sin(ph-x*3.)*.7+sin(ph*2.3-x*5.)*.3)+rf*(.30+.17*sin(uT*47.+aB.y*3.));
    p.y+=-aA.y*x*x+fl*x*x-(sd*sd)*.02; n=normalize(vec3(2.*(aA.y-fl)*x,1.,sd*.10));`,
  surf: `${MM} float sd=vUv.y*2.-1., x=vUv.x, dk=step(vC.g,.4), px=fwidth(sd)*uPx;
    S.line=mix(vA.x,vTip,smoothstep(.55,.9,x)); S.line*=mix(1.-.62*far,1.-.5*far,smoothstep(.6,.95,x))*clamp(1.2-px*3.,.35,1.); if(vC.r>.9&&vC.b<.7)S.th=-1.;
    float shaft=aastep(-.05-px*.35,-abs(sd+.12*dk))*step(x,.93)*sat(1.5-px*3.);
    float barb=step(.62,fract(x*13.+abs(sd)*2.6))*step(.45,abs(sd))*step(.35,n2(vec2(x*19.+vInst*7.,sd*2.)))*sat(1.3-px*5.);
    S.col=mix(S.col,S.col*vec3(.80,.78,.84),(1.-dk)*max(shaft*.8,barb*.5));
    S.col=mix(S.col,vec3(.62,.66,.74),dk*max(max(shaft*.75,.35*barb),.8*step(abs(-sd-1.+px*3.),px*.75)*step(px,.25)*step(.12,x))); if(dk>.5){S.hasShade=1.;S.shade=S.col*vec3(.62,.62,.72);}` });
/* a set of feathers. list: {len, wid, col, line, tip, droop, finger, flut, at} */
const plumage = list => {
  const n = list.length, g = new T.BufferGeometry(), r = rng(31), A = [], B = [];
  g.setAttribute('position', new T.Float32BufferAttribute(blade.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(blade.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(blade.uv, 2)); g.setIndex(blade.ix);
  for (const q of list) { A.push(q.line ?? .2, q.droop ?? 0, q.finger ?? 0, q.flut ?? .02); B.push(7 + r() * 5, r() * 40, q.at ?? .5, q.tip ?? q.line ?? .2); }
  g.setAttribute('aA', new T.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new T.InstancedBufferAttribute(new Float32Array(B), 4));
  const m = new T.InstancedMesh(g, mFeather, n); m.frustumCulled = false; list.forEach((q, i) => m.setColorAt(i, C(q.col ?? COL.white))); m.instanceMatrix.usage = T.DynamicDrawUsage; return m;
};
/* write one feather: root position, rotation, length, width */
const setFeather = (arr, i, p, q, l, w) => {
  const x = q.x, y = q.y, z = q.z, s = q.w, o = i * 16;
  arr[o] = (1 - 2 * (y * y + z * z)) * l; arr[o + 1] = 2 * (x * y + z * s) * l; arr[o + 2] = 2 * (x * z - y * s) * l; arr[o + 3] = 0;
  arr[o + 4] = 2 * (x * y - z * s) * l; arr[o + 5] = (1 - 2 * (x * x + z * z)) * l; arr[o + 6] = 2 * (y * z + x * s) * l; arr[o + 7] = 0;
  arr[o + 8] = 2 * (x * z + y * s) * w; arr[o + 9] = 2 * (y * z - x * s) * w; arr[o + 10] = (1 - 2 * (x * x + y * y)) * w; arr[o + 11] = 0;
  arr[o + 12] = p.x; arr[o + 13] = p.y; arr[o + 14] = p.z; arr[o + 15] = 1;
};

/* ---- body and neck: one skin from tail to skull ---------------------- */
/* along the trunk: x, y of the axis, then height above it, depth below it, half width */
const TRUNK = [[-.590, .982, .004, .004, .004], [-.580, .982, .022, .022, .044], [-.52, .980, .044, .052, .082], [-.44, .974, .078, .102, .122], [-.35, .966, .115, .188, .158], [-.26, .960, .146, .244, .188], [-.16, .958, .168, .264, .205], [-.06, .970, .182, .262, .209], [.02, .998, .184, .244, .202]];
/* along the neck, 0 at the breast, 1 inside the skull: back, throat, half width */
const NECK = table([[0, .166, .200, .188], [.12, .140, .170, .162], [.26, .104, .124, .124], [.42, .078, .084, .090], [.6, .063, .064, .071], [.78, .053, .052, .058], [.92, .047, .044, .050], [1, .036, .034, .040]]);
const nT = TRUNK.length, nN = 34, nR = nT + nN, nS = 36, body = skin(nR, nS, mBody); group.add(body.mesh);
const cosT = [], sinT = []; for (let j = 0; j <= nS; j++) { cosT.push(Math.cos(j / nS * TAU)); sinT.push(Math.sin(j / nS * TAU)); }
const ax = Array.from({ length: nR }, () => V()), rad = Array.from({ length: nR }, () => [0, 0, 0]), frU = ax.map(() => V()), frR = ax.map(() => V());
const PIV = V(-.19, .72, 0), bodyP = V(), bodyQ = Q();                      // the trunk rocks about the saddle
const toRig = (v, o = V()) => o.copy(v).sub(PIV).applyQuaternion(bodyQ).add(PIV).add(bodyP);
const ctl = Array.from({ length: 8 }, () => V()), tan = V(), vU = V(), vR = V(), sideB = V(), sideH = V(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), q3 = Q(), E1 = new T.Euler();
/* point on the neck curve through the control points */
const cr = (p, t, o) => { const i = Math.min(p.length - 4, Math.floor(t * (p.length - 3))), f = t * (p.length - 3) - i, f2 = f * f, f3 = f2 * f, a = -.5 * f3 + f2 - .5 * f, b = 1.5 * f3 - 2.5 * f2 + 1, c = -1.5 * f3 + 2 * f2 + .5 * f, d = .5 * f3 - .5 * f2; return o.set(0, 0, 0).addScaledVector(p[i], a).addScaledVector(p[i + 1], b).addScaledVector(p[i + 2], c).addScaledVector(p[i + 3], d); };

/* ---- the folded wing lies on this shell beside the body ------------- */
const axis = 20 * deg, ca = Math.cos(axis), sa = Math.sin(axis);
const shellZ = (x, y) => { const dx = x + .10, dy = y - .985, a = dx * ca + dy * sa, b = Math.max(0, -dx * sa + dy * ca + .02); return .268 - .17 * Math.pow(Math.max(0, -a) / .6, 2) - .185 * Math.pow(b / .2, 2.2); };
const shell = (x, y, lift = 0) => { const e = .004, p = V(x, y, shellZ(x, y)), n = V(-(shellZ(x + e, y) - shellZ(x - e, y)) / (2 * e), -(shellZ(x, y + e) - shellZ(x, y - e)) / (2 * e), 1).normalize(); return { p: p.addScaledVector(n, lift), n }; };
/* a feather on the shell: root, angle below straight back, length, lift, roll of the blade */
const onShell = (x, y, a, len, lift, roll = .10) => { const A = shell(x, y, lift), B = shell(x - Math.cos(a) * len * .9, y - Math.sin(a) * len * .9, lift * .8), M = shell(x - Math.cos(a) * len * .45, y - Math.sin(a) * len * .45, lift), d = B.p.clone().sub(A.p), bow = M.p.clone().sub(A.p.clone().add(B.p).multiplyScalar(.5)).dot(M.n) / len;
  const q = basis(d.clone().normalize().addScaledVector(M.n, bow * 4), M.n).multiply(Q().setFromAxisAngle(V(1, 0, 0), roll)); return { p: A.p, q, droop: bow * 4 }; };

/* ---- wings ----------------------------------------------------------- */
/* reference joints of the open wing, lying flat: shoulder, elbow, wrist, end of hand */
const SH = V(.085, 1.120, .150), EL = SH.clone().add(V(-.10, 0, .285)), WR = EL.clone().add(V(.165, 0, .32)), HA = WR.clone().add(V(-.055, 0, .20));
const L1 = SH.distanceTo(EL), L2 = EL.distanceTo(WR), L3 = WR.distanceTo(HA), UP = V(0, 1, 0), OUT = V(0, 0, 1), wristAt = MOUNT.grip.clone().add(V(-.012, .028, 0));
/* two bones from a to c, bending towards `hint`; returns the joint */
const bend = (a, c, l1, l2, hint, o) => { t1.copy(c).sub(a); const d = Math.min(t1.length(), (l1 + l2) * .999); t1.normalize(); const u = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - u * u)); t2.copy(hint).addScaledVector(t1, -hint.dot(t1)).normalize(); return o.copy(a).addScaledVector(t1, u).addScaledVector(t2, h); };
const ELBOW = V(-1, -.25, .35);
/* bone rotations when folded on the bars, and when open */
const foldE = bend(SH, wristAt, L1, L2, ELBOW, V()), foldQ = [basis(foldE.clone().sub(SH), OUT), basis(wristAt.clone().sub(foldE), OUT), basis(V(-1, -.08, .05), OUT)], foldO = [SH, foldE, wristAt];
const openQ = [basis(EL.clone().sub(SH), UP), basis(WR.clone().sub(EL), UP), basis(HA.clone().sub(WR), UP)], openO = [SH, EL, WR];
/* half way the wing is carried out to the side, palm down, so it opens like a wing and not like a door */
const midQ = [basis(V(-.45, .10, .88), V(0, .85, .5)), basis(V(.72, .05, .70), V(-.1, .85, .5)), basis(V(-.72, .10, .70), V(.1, .85, .5))];
/* two points of the leading edge, each carried by its own bone, so the arm keeps the arch of the wing */
const edge = [[0, V(.112, SH.y, lerp(SH.z, EL.z, .75))], [1, V(.142, SH.y, lerp(EL.z, WR.z, .5))]].map(([b, p]) => p.sub(openO[b]).applyQuaternion(openQ[b].clone().invert()));
const feathers = (() => {
  const L = [], r = rng(12), j = a => (r() - .5) * a;
  /* bone, folded {p,q}, open root + direction, and the look of the feather */
  const add = (bone, fold, root, ang, up, o) => { const d = V(-Math.cos(ang), 0, Math.sin(ang)), n = up > 0 ? UP : V(0, -1, 0), qs = basis(d, n).multiply(Q().setFromAxisAngle(V(1, 0, 0), up * .075));
    const i0 = foldQ[bone].clone().invert(), i1 = openQ[bone].clone().invert(), a = i0.clone().multiply(fold.q), b = i1.clone().multiply(qs); if (a.dot(b) < 0) b.set(-b.x, -b.y, -b.z, -b.w);
    L.push(Object.assign({ bone, pf: fold.p.clone().sub(foldO[bone]).applyQuaternion(i0), qf: a, po: root.clone().sub(openO[bone]).applyQuaternion(i1), qo: b, df: fold.droop, dop: 0 }, o)); };
  /* front edge of the folded wing, shoulder to wrist, and the lie of the feathers */
  const front = v => [lerp(.150, .280, v), lerp(1.165, .935, Math.pow(v, .9))], lie = v => lerp(25, 8, v) * deg;
  const fold = (v, back, len, lift, da = 0) => { const [x, y] = front(v), a = lie(v) + da; return onShell(x - Math.cos(a) * back, y - Math.sin(a) * back, a, len, lift); };
  /* leading edge of the open wing at z */
  const lead = z => z < WR.z ? lerp(.135, .19, ss(SH.z, WR.z, z)) : lerp(.19, .12, (z - WR.z) / .2), boneAt = z => z < EL.z ? 0 : z < WR.z ? 1 : 2;
  const row = (n, z0, z1, c, y, up, len, wid, back, lift, o) => { for (let i = 0; i < n; i++) { const v = (i + .5) / n, u = i % 2, vf = (i - u + 1) / (n + n % 2), z = lerp(z0, z1, v), s = 1 + j(.08), l = (Array.isArray(len) ? lerp(len[0], len[1], v) : len) * s; add(boneAt(z), fold(lerp(o.hand ? .92 : 0, 1, vf), back + u * .012, l, lift - u * .003 - vf * .008), V(lead(z) - c, SH.y + y, z), lerp(-4, 18, v) * deg + j(.05), up, Object.assign({ len: l, wid: wid * (1 + j(.1)), at: .25 + v * .1 + back }, o)); } };
  /* ten primaries: black, fingered, fanning from trailing edge to wing tip */
  const PL = [.35, .39, .425, .455, .48, .495, .50, .495, .47, .425];
  PL.forEach((l, i) => { const u = i / 9, root = WR.clone().lerp(HA, u).add(V(-.012, -.004 - u * .010, 0)), a = lerp(4, 12, u) * deg, ang = lerp(20, 82, Math.pow(u, .92)) * deg;
    add(2, onShell(.215 - .02 * u, .916 - .005 * i, a, l, -.028 - .003 * i, .04), root, ang, 1, { len: l, wid: lerp(.080, .070, u), col: COL.black, line: .5, tip: .8, finger: ss(2, 6, i), flut: .05 + .03 * u, dop: -.10 - .07 * u, at: .7 }); });
  /* secondaries: black, the innermost (tertials) long and white */
  for (let i = 0; i < 17; i++) { const v = i / 16, z = lerp(EL.z - .06, WR.z - .005, v), l = lerp(.285, .335, v); add(boneAt(z), fold(lerp(.76, .98, v), .19, l * .92, -.018 - .008 * v), V(lerp(EL.x, WR.x, ss(EL.z, WR.z, z)) + .01, SH.y - .002, z), lerp(-2, 17, v) * deg, 1, { len: l, wid: .058, col: COL.black, line: .4, tip: .7, flut: .02, dop: -.03, at: .6 }); }
  for (let i = 0; i < 7; i++) { const v = i / 6, z = lerp(SH.z + .012, EL.z - .055, v), l = lerp(.30, .285, v); add(0, fold(lerp(.02, .72, v), lerp(.32, .20, v), l, .010 - .0036 * i, lerp(0, .13, v)), V(.075, SH.y + .004, z), lerp(-8, -2, v) * deg, 1, { len: l, wid: .075, line: .3, tip: .75, flut: .015, at: .6 }); }
  /* upper coverts, greater to lesser: each row lies over the roots of the next */
  row(8, WR.z + .01, HA.z + .01, .07, .006, 1, [.15, .19], .05, .15, -.006, { hand: 1, col: COL.black, line: .4, tip: .5 });
  row(17, SH.z + .02, WR.z - .01, .135, .012, 1, [.180, .160], .062, .165, .013, { line: .2, tip: .34 });
  row(15, SH.z + .01, WR.z + .01, .085, .021, 1, .125, .060, .105, .019, { line: .18, tip: .28 });
  row(15, SH.z + .01, WR.z + .05, .060, .027, 1, .095, .052, .055, .026, { line: .15, tip: .24 });
  row(14, SH.z + .02, HA.z - .02, .046, .017, 1, .085, .050, .012, .032, { line: .14, tip: .22, dop: -.05 });
  /* scapulars cloak the joint of wing and back, and swing out over the wing root */
  for (const [n, back, len, lift, c, y] of [[6, .16, .25, .036, .085, .030], [6, .06, .19, .044, .030, .038], [5, -.03, .13, .050, -.015, .040]]) for (let i = 0; i < n; i++) { const v = i / (n - 1), a = lerp(20, 26, v) * deg, s = onShell(.135 - back - v * .015, 1.205 - Math.max(0, back) * .36 - v * .10, a, len, lift - v * .004, .05);
    add(0, s, V(.115 - c, SH.y + y - v * .010, lerp(.085, .30, v)), -.10 + .08 * v, 1, { len: len * (1 + j(.08)), wid: .072, line: .2, tip: .36, dop: .10, at: .3 + back }); }
  /* lining of the wing, seen from below: white over the black flight feathers */
  row(9, WR.z + .01, HA.z + .02, .06, -.012, -1, [.15, .20], .055, .15, -.020, { hand: 1, line: .2, tip: .34 });
  row(18, SH.z + .02, WR.z, .125, -.012, -1, [.18, .165], .062, .15, -.016, { line: .2, tip: .34 });
  row(16, SH.z + .02, HA.z - .02, .06, -.024, -1, .125, .060, .10, -.022, { line: .16, tip: .26 });
  row(15, SH.z + .02, HA.z - .04, .036, -.026, -1, .085, .052, .04, -.024, { line: .14, tip: .22 });
  /* the thumb (alula): three short blades that close round the grip */
  for (let i = 0; i < 3; i++) add(2, { p: wristAt.clone().add(V(.020, .014 - i * .004, -.022 + i * .020)), q: basis(V(.72, -.62, -.12 + i * .1), V(.62, .72, .1)), droop: .75 }, WR.clone().add(V(.005 - i * .012, .014 - i * .004, .02)), (62 + i * 9) * deg, 1, { len: .098 - i * .012, wid: .040, line: .45, tip: .8, thumb: i + 1, at: .3 });
  return L;
})();
/* the ring: the thumb nearest the bell straightens and reaches it, the other two only lift. Rotations in the folded hand */
const THUMB = feathers.filter(q => q.thumb), ringQ = THUMB.map((q, i) => { const inv = foldQ[2].clone().invert(), root = q.pf.clone().applyQuaternion(foldQ[2]).add(wristAt); return i ? q.qf.clone().slerp(inv.multiply(basis(MOUNT.bell.clone().add(V(0, .03, .05)).sub(root), UP)), .3 / i) : inv.multiply(basis(MOUNT.bell.clone().add(V(0, .022, 0)).sub(root), UP)); });
const mArm = plume({ id: .57, line: .85, surf: feat(26, '') });
const wing = side => {
  const g = new T.Group(); g.scale.z = side; group.add(g);
  const arm = skin(18, 14, mArm), fl = plumage(feathers), aA = fl.geometry.attributes.aA; g.add(arm.mesh, fl);
  const O = [V(), V(), V(), V()], B = [Q(), Q(), Q()], c = Array.from({ length: 7 }, () => V()), cn = V(), el = V(), e = [0, 0, 0], th = [0, 0, 0];
  const R = [[.088, .050, .054, .090], [.086, .054, .056, .092], [.062, .040, .046, .074], [.044, .036, .034, .056], [.036, .032, .026, .042], [.012, .010, .008, .014]];
  let done = -1, was = 0;
  /* s: open 0..1, beat phase, flick of the thumb, everything already mirrored to the right hand side */
  return (s, wrist, phase, flick, amp, mir) => {
    for (let i = 0; i < 3; i++) { e[i] = ss(.05 + .01 * i, .68 + .04 * i, s); }
    O[0].copy(mir(SH)); bend(O[0], wrist, L1, L2, ELBOW, el);
    basis(t3.copy(el).sub(O[0]), OUT, B[0]); basis(t3.copy(wrist).sub(el), OUT, B[1]); B[2].copy(foldQ[2]);
    /* the beat: shoulder leads, elbow and hand follow */
    th[0] = .54 + .26 * amp * Math.sin(phase); th[1] = .28 + .38 * amp * Math.sin(phase - .45); th[2] = -.02 + .54 * amp * Math.sin(phase - .95);
    for (let i = 0; i < 3; i++) { E1.set(-th[i], 0, -(.10 + .10 * Math.cos(phase - i * .4)) * (.6 + .3 * i)); q2.setFromEuler(E1).multiply(openQ[i]); if (e[i] > 0) B[i].slerp(midQ[i], e[i]).slerp(q3.copy(midQ[i]).slerp(q2, e[i]), e[i]); }
    O[1].set(L1, 0, 0).applyQuaternion(B[0]).add(O[0]); O[2].set(L2, 0, 0).applyQuaternion(B[1]).add(O[1]); O[3].set(L3 * lerp(.42, 1, e[2]), 0, 0).applyQuaternion(B[2]).add(O[2]);
    /* the arm under the coverts, from shoulder along the leading edge to the hand */
    c[1].copy(O[0]).add(t3.set(-.012, -.028 * (1 - e[0]), -.062)); c[0].copy(c[1]).add(t3.set(-.02, -.02, -.06));
    for (const i of [0, 1]) c[i + 2].copy(O[0]).lerp(O[2], i ? .7 : .34).add(t3.set(0, i ? .006 : .016, i ? .012 : .02)).lerp(t3.copy(edge[i]).applyQuaternion(B[i]).add(O[i]), e[1]);
    c[4].copy(O[2]).addScaledVector(t3.set(.024, .004, 0), 1 - e[2]); c[5].copy(O[3]); c[6].copy(O[3]).multiplyScalar(2).sub(O[2]);
    for (let i = 0; i < 18; i++) { const u = i / 17, f = u * 5, a = Math.min(4, Math.floor(f)), w = f - a, bi = u < .3 ? 0 : u < .62 ? 1 : 2, be = e[Math.min(2, bi)];
      cr(c, u, t3); cr(c, Math.min(1, u + .01), t4); cr(c, Math.max(0, u - .01), tan); tan.subVectors(t4, tan).normalize();
      cn.set(0, 1, 0).applyQuaternion(B[bi]); vR.crossVectors(tan, cn).normalize(); cn.crossVectors(vR, tan);
      const thick = lerp(lerp(R[a][0], R[a + 1][0], w), Math.min(.026, lerp(R[a][2], R[a + 1][2], w) * .62), be), wide = lerp(lerp(R[a][1], R[a + 1][1], w), lerp(R[a][3], R[a + 1][3], w), be); t3.addScaledVector(vR, be * wide * .45);
      for (let j = 0; j <= 14; j++) { const q = j / 14 * TAU, y = Math.cos(q) * thick * .5, z = Math.sin(q) * wide * .62; arm.put(i, j, t3.x + cn.x * y + vR.x * z, t3.y + cn.y * y + vR.y * z, t3.z + cn.z * y + vR.z * z); } }
    arm.done();
    /* carry every feather with its bone, turning it from folded lie to open lie */
    const M = fl.instanceMatrix.array, move = Math.abs(done - s) > 1e-4 || flick !== was;
    for (let i = 0; i < feathers.length; i++) { const q = feathers[i], b = q.bone, u = ss(0, .8, e[b]);
      t3.lerpVectors(q.pf, q.po, u).applyQuaternion(B[b]).add(O[b]); q3.copy(q.qf); if (u > 0) q3.slerp(q.qo, u);
      if (q.thumb && flick > 0) q3.slerp(ringQ[q.thumb - 1], flick);
      setFeather(M, i, t3, q3.premultiply(B[b]), q.len, q.wid); if (move) aA.setY(i, lerp(q.df, q.dop, u) * (q.thumb === 1 ? 1 - .85 * flick : 1)); }
    fl.instanceMatrix.needsUpdate = true; if (move) { aA.needsUpdate = true; done = s; was = flick; }
  };
};
const wingR = wing(1), wingL = wing(-1);

/* ---- feathers that stay with the trunk: scapulars, rump, tail, breast --- */
const trunkF = (() => {
  const L = [], r = rng(5), j = a => (r() - .5) * a, put = (p, q, o) => L.push(Object.assign({ p, q }, o));
  /* tail: broad feathers, short and square, with coverts over them */
  for (let i = 0; i < 9; i++) { const v = i / 8 * 2 - 1, a = v * .36; put(V(-.545, 1.000 - v * v * .024, v * .060), basis(V(-Math.cos(a), .04 - v * v * .10, Math.sin(a)), V(-.05, 1, v * 1.1)), { len: .180 - .012 * Math.abs(v), wid: .070, droop: .06, line: .3, tip: .6, flut: .012, at: 1 }); }
  /* rump and lower back: rows whose roots are sunk in the skin, so only the tips show */
  for (const [n, x, y, fall, z, dy, len, line] of [[6, -.470, 1.018, .014, .046, -.06, .150, .12], [5, -.380, 1.046, .014, .050, -.16, .160, .09]]) for (let i = 0; i < n; i++) { const v = i / (n - 1) * 2 - 1, a = v * .30; put(V(x + .02 * v * v, y - v * v * fall, v * z), basis(V(-Math.cos(a), dy, Math.sin(a)), V(-.2, 1, v * 1.1)), { len: len * (1 + j(.1)), wid: .088, droop: .07, line, tip: line * 2, at: .65 - x * .5 }); }
  const m = plumage(L); L.forEach((q, i) => setFeather(m.instanceMatrix.array, i, q.p.clone().sub(PIV), q.q, q.len, q.wid)); group.add(m); return m;
})();

/* ---- head -------------------------------------------------------------- */
/* skull stations: x, top, bottom, half width */
const SKULL = [[-.092, .006, -.008, .006], [-.086, .024, -.024, .022], [-.066, .042, -.040, .036], [-.035, .052, -.047, .0445], [.000, .054, -.047, .0475], [.032, .049, -.043, .0465], [.060, .041, -.036, .042], [.085, .034, -.027, .036], [.108, .028, -.014, .024], [.122, .022, .004, .008]];
{ const rings = SKULL.map(([x, a, b, w]) => Array.from({ length: 24 }, (_, j) => { const t = -j / 24 * TAU, c = Math.cos(t), s = Math.sin(t), m = (a + b) / 2, h = (a - b) / 2; return V(x, m + c * h, Math.sign(s) * Math.pow(Math.abs(s), .9) * w); }));
  /* bare orange skin round the eye and the lores; the white forehead runs down to a point on the bill */
  head.add(mesh(loft(rings), plume({ surf: `
    vec2 fp=vP.xy-vec2(.031,.012), fd=vec2(.075,-.030); float fh=sat(dot(fp,fd)/dot(fd,fd));
    float sk=step(length(fp-fd*fh),.0285+.002*fh)*step(vP.y,.0365-.11*(vP.x-.03));
    if(sk>.5){S.col=vec3(.957,.655,.243);S.id+=.21;S.line=.45;S.self=0.;${WARM}}` }))); }
/* eyes: pale iris, dark pupil, a calm lid drawn down over the top */
const EYE = V(.033, .016, .0425), eyeR = .0148;
head.add(mesh(merge([1, -1].map(s => [new T.SphereGeometry(eyeR, 20, 14), { m: M4(EYE.x, EYE.y, EYE.z * s) }])), ink({ id: .83, color: '#e6e6d2', shade: '#c5c8c8', line: .55, self: 0, grain: 0, uniforms: uB, decl: 'uniform float uLid;', surf: `
  vec3 e=(vP-vec3(${EYE.x},${EYE.y},sign(vP.z)*${EYE.z}))/${eyeR}; float r=length(e.xy-vec2(.12,-.04)); S.emit=1.;
  S.col=mix(S.col,vec3(.08,.09,.14),aastep(-.60,-r)); S.col=mix(S.col,vec3(1.),aastep(-.15,-length(e.xy-vec2(.32,.14))));
  float lid=step(uLid,e.y+.10*e.x); if(lid>.5||r>1.02){S.col=vec3(.90,.52,.20);S.emit=0.;S.id+=.3*lid;} ${MM} S.line*=1.-.6*far;` })));

/* upper mandible: flat topped with a central ridge, spoon tip, hooked nail, and the breeding horn */
const BL = .47, BX = .040, billW = table([[0, .038], [.1, .034], [.3, .0275], [.55, .0235], [.78, .0255], [.9, .0275], [.97, .021], [1, .008]]), billH = table([[0, .043], [.1, .037], [.3, .029], [.55, .0225], [.8, .019], [.93, .018], [1, .010]]), droopY = s => -.010 * s * s;
{ const up = Array.from({ length: 20 }, (_, i) => { const s = i / 19, w = billW(s), h = billH(s), x = BX + s * BL, y = droopY(s) - .012; return [[0, h], [.22, h * .90], [.55, h * .84], [.86, h * .62], [1, h * .22], [.94, -.002], [.6, -.004], [0, -.002]].reduce((r, [a, b], j) => { r.right.push(V(x, y + b, a * w)); if (j && j < 7) r.left.unshift(V(x, y + b, -a * w)); return r; }, { right: [], left: [] }); }).map(r => [...r.right, ...r.left].reverse());
  const nail = tube([V(BX + BL - .040, -.008, 0), V(BX + BL - .012, -.010, 0), V(BX + BL + .003, -.019, 0), V(BX + BL + .002, -.038, 0)], t => lerp(.0125, .0035, t * t), { rs: 8, seg: 10 });
  const hs = [[-.030, 0], [-.026, .022], [-.012, .037], [.004, .040], [.018, .034], [.027, .018], [.032, 0]], horn = k.card(hs, { depth: .009, curve: false });
  const g = merge([[loft(up, { caps: true }), { color: COL.bill }], [nail, { color: COL.nail, id: 1 }], [horn, { color: '#f0973a', id: 2, m: M4(BX + BL * .64, .004, -.0045) }]]);
  head.add(mesh(g, ink({ vcol: 1, aid: 1, line: .95, self: .4, th: -.05, cut: .15, id: .29, surf: MM + ` S.line*=1.-.55*far; if(vC.g<.45)S.line*=1.-.7*far;
    if(vC.b>.2&&vC.b<.26){ float rd=abs(vP.z); if(N.y>.2){S.col=mix(S.col,S.col*vec3(.93,.74,.55),aastep(-.0022,-abs(rd-.0085))*step(.10,vP.x)*step(vP.x,.47));} } ` + WARM }))); }
/* lower mandible: two slim rami that meet at the tip and bow apart when it gapes */
const HINGE = V(.030, -.020, 0), LJ = BL - .002, gape = table([[-.09, .030], [0, .037], [.05, .035], [.15, .029], [.3, .0235], [.40, .020], [.44, .012], [LJ, .002]]);
{ const side = s => { const p = Array.from({ length: 14 }, (_, i) => { const x = i / 13 * LJ; return V(x, droopY(x / BL) - .0025, s * gape(x)); }); return tube(p, t => lerp(.0105, .0065, t), { rs: 8, seg: 26, squash: .6 }); };
  jaw.position.copy(HINGE); jaw.add(mesh(merge([[side(1)], [side(-1)]]), ink({ color: '#f2a035', line: .7, id: .47, self: .2, surf: MM + 'S.line*=1.-.6*far;' + WARM }))); }

/* the pouch: a soft bag slung from the rami to the throat */
const pM = 26, pN = 14, pouch = skin(pM, pN, ink({ color: COL.pouch, side: T.DoubleSide, line: .95, self: .4, th: -.02, cut: .22, cutF: 40, id: .71, surf: `
  if(!gl_FrontFacing){S.col=vec3(.80,.36,.20);} ${MM} S.line*=1.-.45*far; float a=abs(vUv.x-.5)*2.;
  float w=vUv.y*13.+a*a*1.3+n2(vec2(vUv.y*9.,a*2.))*.5, f=aastep(-.055-fwidth(w)*.35,-abs(fract(w)-.5))*step(.12,a)*step(a,.55+.4*h11(floor(w)))*step(.25,h11(floor(w)+3.));
  S.col=mix(S.col,S.col*vec3(.86,.66,.52),f*sat(1.4-fwidth(w)*2.)); ${WARM}` }), true); head.add(pouch.mesh);
const bag = table([[0, .30], [.08, .55], [.2, .92], [.32, 1], [.5, .74], [.7, .42], [.88, .13], [.96, .03], [1, 0]]);
const nodes = [.10, .30, .50, .70, .90].map(s => ({ s, p: V(), v: V() })), swell = { x: .4, v: 0 };
/* crest: a few loose pale yellow plumes, hinged at the nape */
const crest = new T.Group(), NAPE = V(-.055, .030, 0); crest.position.copy(NAPE); head.add(crest);
{ const L = []; for (let i = 0; i < 9; i++) { const v = i / 8, z = (i % 3 - 1) * .013; L.push({ p: V(-.036 - .030 * v, .036 - .046 * v, z * .8), q: basis(V(-1, .22 - .95 * v, z * 5), V(.3 - v * .6, 1, z * 12)), len: .122 - .036 * v, wid: .036, droop: .22, line: .3, tip: .5, flut: .10, col: COL.crest, at: 0 }); }
  const m = plumage(L); L.forEach((q, i) => setFeather(m.instanceMatrix.array, i, q.p.sub(NAPE), q.q, q.len, q.wid)); crest.add(m); }

/* ---- legs --------------------------------------------------------------- */
const LT = .335, LS = .300, mLeg = ink({ surf: MM + 'S.line*=1.-.35*far;' + WARM, line: .6, self: .3, id: .91, aid: 1, vcol: 1, cut: .15 });
/* feathered thigh, unit length along x, with a ragged hem over the shank */
const thighG = (() => { const st = [[-.02, .050, .075], [.10, .092, .096], [.3, .098, .088], [.5, .080, .066], [.7, .054, .044], [.86, .034, .030], [1, .021, .021]]; return loft(st.map(([x, h, w]) => Array.from({ length: 16 }, (_, j) => { const t = -j / 16 * TAU; return V(x, Math.cos(t) * h, Math.sin(t) * w); }))); })();
const mThigh = plume({ line: .95, side: T.DoubleSide, surf: feat(9, '') + 'if(vP.x>.90+.09*abs(fract(vUv.x*7.)-.5)*2.)discard;' });
/* shank with a knuckle at the ankle; x runs from ankle to foot */
const shankG = merge([[tube([V(-.012, 0, 0), V(.02, 0, 0), V(.10, .002, 0), V(.20, .001, 0), V(LS - .02, 0, 0), V(LS + .006, 0, 0)], t => .0195 + .0085 * Math.exp(-t * t * 90) + .004 * ss(.8, 1, t), { rs: 10, seg: 16, squash: .85 }), { color: COL.leg }]]);
/* the webbed foot: all four toes joined. origin at the joint, sole at y = -.018 */
const footG = side => { const toes = [[-66, .082], [-27, .150], [4, .180], [33, .162]].map(([a, l]) => [a * deg, l]), y = x => -.010 - .30 * Math.max(0, x - .105) ** 1.6 * 4;
  const tip = ([a, l], s = 1) => V(Math.cos(a) * l * s, 0, Math.sin(a) * l * s * side), P = [], out = [];
  const lift = v => { v.y = y(v.x); return v; };
  /* web: rows from the joint to a scalloped rim */
  const n = 24, m = 6; for (let i = 0; i <= m; i++) P.push(Array.from({ length: n + 1 }, (_, j) => { const u = j / n * 3, a = Math.min(2, Math.floor(u)), w = u - a, A = toes[a], B = toes[a + 1], an = lerp(A[0], B[0], w), l = lerp(A[1], B[1], w) * (1 - .20 * Math.sin(w * Math.PI)) * .97, s = i / m; const v = V(Math.cos(an) * l * s, 0, Math.sin(an) * l * s * side); return lift(v).add(V(0, .001 - .004 * Math.sin(w * Math.PI) * s, 0)); }));
  const web = new T.BufferGeometry(), pos = [], ix = []; P.forEach((r, i) => r.forEach((v, j) => { pos.push(v.x, v.y, v.z); if (i < m && j < n) { const a = i * (n + 1) + j; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } })); web.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); web.setIndex(ix); web.computeVertexNormals();
  out.push([web, { color: '#f2953d', id: 1 }]);
  toes.forEach((q, i) => { const p = [.0, .35, .7, 1].map(s => lift(tip(q, s)).add(V(0, .005 * (1 - s * .5), 0))); out.push([tube(p, t => lerp(.0135, .0085, t), { rs: 7, seg: 9 }), { color: COL.leg, id: 2 + i }]); const e = lift(tip(q, 1)), f = lift(tip(q, 1 + .018 / q[1])).add(V(0, -.004, 0)); out.push([tube([e.clone().add(V(0, .003, 0)), f], t => lerp(.006, .0012, t), { rs: 6, seg: 2, straight: 1 }), { color: '#5a3a30', id: 7 }]); });
  out.push([new T.SphereGeometry(.0185, 12, 9), { color: COL.leg, id: 0 }]); return merge(out); };
const mFoot = ink({ line: .5, self: 0, id: .91, aid: 1, vcol: 1, side: T.DoubleSide, surf: MM + 'if(vC.b>.23&&vC.b<.25)S.line=.35; S.line*=1.-.4*far;' + WARM });
const legs = [1, -1].map(side => { const th = mesh(thighG, mThigh), sh = mesh(shankG, mLeg), ft = mesh(footG(side), mFoot); group.add(th, sh, ft); return { side, th, sh, ft, knee: V(), foot: V(), ank: V() }; });

/* ---- scarf ----------------------------------------------------------------- */
const mScarf = ink({ color: COL.scarf, shade: '#172a55', line: .8, self: .5, id: .19, side: T.DoubleSide, surf: MM + 'float w=vUv.y*3.2+sin(vUv.x*TAU+.6)*.55; S.id+=floor(w)*.03; S.line=.5-.2*far;' });
const mTail = ink({ color: COL.scarf, shade: '#172a55', line: .8, self: .5, id: .23, side: T.DoubleSide, surf: MM + 'S.line*=1.-.45*far; float b=vUv.y; S.col=mix(S.col,vec3(.95,.90,.78),step(.84,b)*step(b,.875)+step(.91,b)*step(b,.945)); if(b>.975&&fract(vUv.x*5.)>.62)discard;' });
const wrap = skin(15, 30, mScarf); group.add(wrap.mesh);
const knot = mesh(new T.SphereGeometry(.026, 12, 9), ink({ color: COL.scarf, shade: '#172a55', line: .8, id: .33 })); knot.scale.set(1.1, 1.25, .8); group.add(knot);
const sN = 12, tails = [{ len: .50, w: .078, z: .012 }, { len: .37, w: .070, z: -.022 }].map((o, i) => ({ ...o, i, p: Array.from({ length: sN }, () => V()), o: Array.from({ length: sN }, () => V()), s: skin(sN, 4, mTail, true) })); tails.forEach(t => group.add(t.s.mesh));

/* ---- a small silver-blue fish for the gulp ------------------------------------ */
const fish = (() => { const st = [[.072, .003, .003], [.060, .011, .008], [.035, .019, .012], [.005, .021, .013], [-.03, .013, .008], [-.055, .006, .004], [-.066, .012, .002], [-.090, .026, .0012], [-.084, .001, .001]];
  const m = mesh(loft(st.map(([x, h, w]) => Array.from({ length: 12 }, (_, j) => { const t = -j / 12 * TAU; return V(x, Math.cos(t) * h, Math.sin(t) * w); }))), ink({ color: '#c3d4dc', shade: '#7e97ab', line: .8, id: .63, surf: 'S.col=mix(S.col,vec3(.27,.43,.58),step(.004,vP.y)); S.col=mix(S.col,vec3(.08,.1,.16),aastep(-.0035,-length(vP.xy-vec2(.052,.001))));' })); m.visible = false; group.add(m); return m; })();

/* ---- the performance ------------------------------------------------------------ */
const HB = V(.315, 1.655, 0), TIP = V(BX + BL, -.02, 0), TOSS = V(.785, 1.565, 0), hp = V(), hq = Q(), rigP = V(), rigQ = Q(), steadyQ = Q(), headV = V(), headO = V(), acc = V(), grip = V(), mR = v => toRig(v, t3), mL = v => { toRig(t4.set(v.x, v.y, -v.z), t3).z *= -1; return t3; };
const st = { t: -99, yaw: 0, pit: 0, rol: 0 };
const bump = (a, b, c, d, t) => ss(a, b, t) * (1 - ss(c, d, t));

/* what a trick does to head, jaw and throat at time t: pitch, open, dx, dy, bow, roll, bulge place on pouch / neck */
const act = (id, t) => {
  const o = { pit: 0, open: 0, dx: 0, dy: 0, bow: 0, roll: 0, yaw: 0, lid: 0, sac: -1, neck: -1, puff: 0, free: 0 };
  if (id === 'yawn') { const e = bump(.02, .30, .72, .98, t), g = bump(.14, .40, .66, .90, t); o.pit = 1.42 * e; o.open = .72 * g; o.dx = -.085 * e; o.dy = .075 * e; o.bow = g; o.lid = .75 * g; o.free = e; }
  if (id === 'gulp') { const up = bump(.17, .30, .70, .92, t); o.pit = -.42 * bump(0, .10, .13, .20, t) + .98 * up; o.open = .10 * bump(.0, .03, .17, .19, t) + .55 * bump(.19, .30, .50, .555, t); o.dx = -.05 * up; o.dy = .05 * up - .03 * bump(0, .1, .13, .2, t); o.free = up; o.lid = .5 * bump(.60, .66, .85, .95, t); if (t > .54 && t < .73) o.sac = lerp(.62, -.02, ss(.54, .73, t)); if (t > .70 && t < .97) o.neck = lerp(1, .04, ss(.70, .97, t)); }
  if (id === 'ruffle') { const e = bump(0, .10, .42, .62, t); o.roll = .42 * e * Math.sin(t * TAU * 11); o.yaw = .16 * e * Math.sin(t * TAU * 11 + 1); o.dy = .02 * e; o.puff = bump(.05, .3, .75, 1, t); o.lid = .55 * e; o.pit = -.10 * e; }
  return o;
};

/* push a point of cloth out of the body: each ring of the skin guards its own slice.
   Folded wings make the back wider and hollow, so there the cloth settles towards the middle */
const slice = V(), offBody = (p, o, sp) => {
  for (let i = 1; i < nR - 4; i++) { const c = ax[i]; slice.subVectors(ax[i + 1], ax[i - 1]); const half = slice.length() * .3; slice.normalize(); t2.subVectors(p, c); if (Math.abs(t2.dot(slice)) > half) continue;
    const back = i < nT ? 1 : 0, a = rad[i][0] + .016 + .022 * back, w = rad[i][2] + .016 + .07 * back * (1 - sp); let y = t2.dot(frU[i]), z = t2.dot(frR[i]); if (y < -.5 * a) { if (y < -rad[i][1] || Math.abs(z) > w) continue; y = .2 * a; }
    const r = Math.hypot(y / a, z / w); if (r >= 1) continue;
    const m = 1 / Math.max(r, .05); p.addScaledVector(frU[i], y * m - t2.dot(frU[i])).addScaledVector(frR[i], z * m - z - (z - .02) * .22 * back * (1 - sp)); o.lerp(p, .35); }
};

const update = f => {
  const fresh = Math.abs(f.t - st.t) > .4 || f.t < st.t, dt = clamp(f.dt || 1 / 60, 1 / 240, 1 / 24), ease = r => fresh ? 1 : 1 - Math.exp(-dt * r); st.t = f.t;
  const tr = f.trick, A = act(tr ? tr.id : '', tr ? tr.t : 0), cad = Math.min(1.5, f.cad), c = f.crank, sp = clamp(f.spread), stop = f.stop, wingT = f.t * TAU / 3.6, beat = Math.sin(wingT - .3) * sp;

  /* trunk: bobs twice a turn, rocks once a turn, sits up when the wings open or the ride halts */
  bodyP.set(.004 * Math.sin(2 * c) * cad + .012 * sp, .006 * Math.sin(2 * c + .8) * cad + (.030 - .018 * beat) * sp - .012 * stop, .008 * Math.sin(c) * cad + .012 * stop);
  E1.set(.034 * Math.sin(c + .3) * cad + .03 * stop + (tr && tr.id === 'ruffle' ? .10 * bump(.2, .35, .7, .95, tr.t) * Math.sin(tr.t * TAU * 11 - 1.2) : 0), .03 * Math.sin(c) * cad, .014 * Math.sin(2 * c) * cad + .10 * sp - .02 * beat - .05 * stop); bodyQ.setFromEuler(E1);

  /* head: held still in the world while the bicycle moves under it, then turned to look */
  E1.set(f.sway + f.roll, 0, f.pitch); rigQ.setFromEuler(E1); rigP.set(0, f.bump + f.lift, 0); E1.set(f.roll * .55, 0, f.tilt * .7); steadyQ.setFromEuler(E1);
  hp.copy(HB).add(t1.set(.02 * sp + A.dx - .012 * stop, .035 * sp + .02 * stop + A.dy + .006 * Math.sin(f.t * .9), 0)); t2.copy(hp).applyQuaternion(steadyQ); t2.y += f.lift + f.bump * .15;
  t2.sub(rigP).applyQuaternion(q1.copy(rigQ).invert()); t2.sub(hp); const far = t2.length(); if (far > .10) t2.multiplyScalar(.10 / far); hp.addScaledVector(t2, .92);
  let yaw = .02 * Math.sin(f.t * .37), pit = -.20 + .05 * sp, rol = 0;
  const wd = Math.floor(f.t / 11), g0 = 5 + h1(wd + 3) * 4, gl = f.t - wd * 11 - g0; if (gl > 0 && gl < 1.9 && !tr) { yaw = -.98; pit = -.12; rol = .10; }
  if (f.lookV && !tr) { t1.copy(f.lookV).sub(hp); yaw = clamp(Math.atan2(-t1.z, t1.x), -1.35, 1.35); if (t1.x < 0 && Math.abs(t1.z) < .3) yaw = -1.2; pit = clamp(Math.atan2(t1.y, Math.hypot(t1.x, t1.z)) - .06, -.75, 1.0); rol = yaw * -.08; }
  const r = ease(3.4); st.yaw += (yaw * (1 - A.free) - st.yaw) * r; st.pit += (pit - st.pit) * r; st.rol += (rol - st.rol) * r;
  E1.set(st.rol + A.roll, st.yaw + A.yaw, st.pit * (1 - A.free) + A.pit, 'YZX'); hq.setFromEuler(E1); E1.order = 'XYZ'; q1.copy(rigQ).invert().multiply(steadyQ); hq.premultiply(q1);
  /* turning the head swings the skull a little round the top of the neck */
  hp.add(t1.set(-.03 * (1 - Math.cos(st.yaw)), 0, -.03 * Math.sin(st.yaw)));
  head.position.copy(hp); head.quaternion.copy(hq); jaw.rotation.z = -A.open; jaw.scale.z = 1 + .75 * A.bow; crest.rotation.z = -.75 * A.free;
  /* lid: always a little hooded, with a slow blink now and then */
  const bl = f.t % 4.7, blink = bump(4.3, 4.38, 4.44, 4.58, bl), lid = Math.max(A.lid, blink); uB.uLid.value = lerp(.27, -1.05, lid);
  uB.uAir.value = f.air * (.35 + .65 * Math.min(1, cad + sp)); uB.uRuf.value.set(tr && tr.id === 'ruffle' ? 1 : 0, tr ? tr.t : 0);

  /* neck: control points tied to the trunk below and the skull above */
  toRig(t1.set(-.06, .978, 0), ctl[0]); toRig(t1.set(.075, 1.032, 0), ctl[1]); toRig(t1.set(.190, 1.115, 0), ctl[2]); toRig(t1.set(.282, 1.235, 0), ctl[3]);
  t2.set(-.128, -.175, 0).applyQuaternion(q2.copy(hq).slerp(q1.identity(), .72)).add(hp); ctl[4].copy(t2).lerp(toRig(t1.set(.225, 1.40, 0), t3), .42);
  ctl[5].set(-.060, -.062, 0).applyQuaternion(q2.copy(hq).slerp(q1.identity(), .35)).add(hp); ctl[6].set(-.012, -.004, 0).applyQuaternion(hq).add(hp); ctl[7].set(.10, .03, 0).applyQuaternion(hq).add(hp);
  if (A.free) { ctl[4].lerp(t1.copy(ctl[3]).lerp(ctl[5], .5), A.free * .6); }
  sideB.set(0, 0, 1).applyQuaternion(bodyQ); sideH.set(0, 0, 1).applyQuaternion(hq);
  const breath = 1 + .008 * Math.sin(f.t * 1.7), puff = A.puff;
  for (let i = 0; i < nR; i++) { const a = rad[i]; if (i < nT) { const q = TRUNK[i]; toRig(t1.set(q[0], q[1], 0), ax[i]); const s = breath + .10 * puff; a[0] = q[2] * s; a[1] = q[3] * breath + .10 * puff * q[3]; a[2] = q[4] * s; }
    else { const u = (i - nT) / (nN - 1); cr(ctl, u, ax[i]); const s = 1 + .34 * puff * Math.sin(Math.min(1, u * 1.3) * Math.PI) + (A.neck >= 0 ? .42 * Math.exp(-Math.pow((u - A.neck) / .085, 2)) * ss(0, .25, u) : 0); a[0] = NECK(u, 1) * lerp(1, s, .5); a[1] = NECK(u, 2) * s; a[2] = NECK(u, 3) * s; } }
  for (let i = 0; i < nR; i++) { tan.subVectors(ax[Math.min(nR - 1, i + 1)], ax[Math.max(0, i - 1)]).normalize(); const u = clamp((i - nT) / (nN - 1)); vR.copy(sideB).lerp(sideH, u * u); vU.crossVectors(vR, tan).normalize(); vR.crossVectors(tan, vU); frU[i].copy(vU); frR[i].copy(vR);
    const p = ax[i], [a, b, w] = rad[i]; for (let j = 0; j <= nS; j++) { const y = cosT[j] * (cosT[j] > 0 ? a : b), z = sinT[j] * w; body.put(i, j, p.x + vU.x * y + vR.x * z, p.y + vU.y * y + vR.y * z, p.z + vU.z * y + vR.z * z); } }
  body.done(); trunkF.position.copy(PIV).add(bodyP); trunkF.quaternion.copy(bodyQ);

  /* wings on the bars, or open */
  grip.copy(PB.steer(MOUNT.grip, f.steer)).add(t1.set(-.012, .028, 0)); wingR(sp, grip, wingT, bump(0, .12, .22, .60, f.ring > 0 ? 1 - f.ring : 0) * (1 - sp), lerp(.55, 1, sp), mR);
  t2.copy(MOUNT.grip); t2.z *= -1; grip.copy(PB.steer(t2, f.steer)).add(t1.set(-.012, .028, 0)); grip.z *= -1; wingL(sp, grip, wingT + .06, 0, lerp(.55, 1, sp), mL);

  /* legs: ankle behind, sole on the pedal, right foot down when halted */
  for (const g of legs) { const s = g.side, p = PB.pedal(c, s), a = -c + (s < 0 ? Math.PI : 0), ro = (s > 0 ? stop : 0), fp = -.20 + .20 * Math.cos(a) + .08 * Math.sin(a);
    const pitch = lerp(fp, 0, ro); g.ft.rotation.set(0, -s * lerp(.10, .32, ro), pitch, 'YZX'); t1.set(-.052, .032, 0).applyQuaternion(q1.setFromEuler(g.ft.rotation)); g.foot.copy(p).lerp(t2.set(.06, .001, .30), ro); g.foot.y += .10 * Math.sin(ro * Math.PI); g.foot.add(t1); if (ro > 0) g.foot.y -= .012 * ro;
    toRig(t1.set(.050, .800, s * lerp(.115, .125, ro)), g.knee); t2.copy(g.foot).sub(g.knee); const d = t2.length(), mx = (LT + LS) * .992; if (d > mx) g.knee.addScaledVector(t2, (d - mx) / d);
    bend(g.knee, g.foot, LT, LS, t3.set(-1, .25, s * .10), g.ank); toRig(t4.set(-.02, .885, s * lerp(.105, .055, ro)), t3); t2.copy(g.ank).sub(t3); const l = t2.length(); g.th.position.copy(t3); basis(t2, t1.set(1, .3, 0), g.th.quaternion); g.th.scale.set(l, 1, lerp(1, .74, ro));
    g.sh.position.copy(g.ank); basis(t2.copy(g.foot).sub(g.ank), t1.set(1, .3, 0), g.sh.quaternion); g.ft.position.copy(g.foot); }

  /* pouch: five sprung masses along the bag. They feel the head's jolts, the pedalling, wind and gravity */
  t1.copy(hp).applyQuaternion(rigQ).add(rigP); if (fresh) { headO.copy(t1); headV.set(0, 0, 0); } t2.copy(t1).sub(headO).divideScalar(dt); acc.copy(t2).sub(headV).divideScalar(dt).clampLength(0, 30); headV.copy(t2); headO.copy(t1);
  acc.multiplyScalar(-.6).add(t2.set(0, 1.9 * Math.sin(2 * c + .6) * cad, 2.6 * Math.sin(c) * cad)); acc.applyQuaternion(q1.copy(hq).invert()); t3.set(0, -9.8 * f.g, 0).applyQuaternion(q1); t3.y += 9.8;   // gravity, measured from the hanging rest shape
  const hang = lerp(.07, .32, clamp(f.g)); const airy = f.air * (.4 + .6 * Math.min(1, cad)), zero = 1 - f.g; const sub = 2, h = dt / sub, steps = fresh ? 60 : sub;
  for (let n = 0; n < steps; n++) { const hh = fresh ? 1 / 90 : h; for (let i = 0; i < 5; i++) { const q = nodes[i], l = nodes[Math.max(0, i - 1)].p, m = nodes[Math.min(4, i + 1)].p, gust = n1(f.t * 5 + i * .7) - .5, dr = n1(f.t * .55 + i * .31 + 7) - .5, k1 = lerp(95, 34, zero);
      const fx = acc.x + t3.x * hang - airy * (2.0 + gust * 3), fy = acc.y + t3.y * hang + gust * airy * 2.2 + dr * zero * 2.0 - zero * 1.5, fz = acc.z + t3.z * hang + (n1(f.t * 3.1 + i * .6 + 40) - .5) * airy * 5 + (n1(f.t * .5 + i * .4 + 90) - .5) * zero * 3.4;
      q.v.x += (fx - k1 * q.p.x + 60 * (l.x + m.x - 2 * q.p.x) - 4.2 * q.v.x) * hh; q.v.y += (fy - k1 * q.p.y + 60 * (l.y + m.y - 2 * q.p.y) - 4.2 * q.v.y) * hh; q.v.z += (fz - k1 * q.p.z + 60 * (l.z + m.z - 2 * q.p.z) - 4.2 * q.v.z) * hh; }
    for (const q of nodes) q.p.addScaledVector(q.v, hh); swell.v += ((.20 + .55 * airy + 1.0 * zero + .5 * A.bow - swell.x) * 70 - 9 * swell.v) * hh; swell.x += swell.v * hh; }
  const round = lerp(.55, .85, clamp(f.g)), co = Math.cos(A.open), so = Math.sin(A.open), D = .104 * (1 + .30 * A.bow);
  for (let i = 0; i < pM; i++) { const s = i / (pM - 1), x = lerp(-.085, LJ - .012, s), front = ss(-.075, .055, x), swing = ss(-.085, .30, x), u = clamp((s - .1) / .2, 0, 3.999), a = Math.floor(u), w = ss(0, 1, u - a), P0 = nodes[a].p, P1 = nodes[a + 1].p, en = Math.sin(Math.PI * Math.pow(s, .8)) * .9;
    const gz = gape(x) * (1 + .75 * A.bow * front), jy = -.0085 + droopY(Math.max(0, x) / BL), rx = HINGE.x + lerp(x, x * co + jy * so, front), ry = HINGE.y + lerp(-.018, -x * so + jy * co, front), sac = A.sac > -.9 ? Math.exp(-Math.pow((s - A.sac) / .13, 2)) * .5 : 0;
    const dep = D * bag(s) * (.80 + .34 * swell.x) * (1 + sac), bul = (.10 + .62 * swell.x) * bag(s) * .040 * (1 + sac * 1.6), dx = lerp(P0.x, P1.x, w) * en, dy = lerp(P0.y, P1.y, w) * en, dz = lerp(P0.z, P1.z, w) * en;
    for (let j = 0; j <= pN; j++) { const q = j / pN * Math.PI, sn = Math.sin(q), cs = Math.cos(q), y = -Math.pow(sn, round) * dep, nx = y * so * swing, ny = y * lerp(1, co, swing); pouch.put(i, j, rx + nx + dx * sn, ry + ny + dy * sn, cs * (gz + bul * sn * 1.6) + dz * sn); } }
  pouch.done();

  /* scarf: two turns round the lower neck, and tails that stream, hang or float */
  const n0 = nT + 11.8; for (let i = 0; i < 15; i++) { const u = i / 14, q = n0 + u * 3.3, a = Math.floor(q), w = q - a, fat = .004 + .020 * Math.pow(Math.sin(u * Math.PI), .5); t1.lerpVectors(ax[a], ax[a + 1], w); vU.lerpVectors(frU[a], frU[a + 1], w); vR.lerpVectors(frR[a], frR[a + 1], w); tan.crossVectors(vU, vR).normalize();
    for (let j = 0; j <= 30; j++) { const q = j / 30 * TAU, cs = Math.cos(q), sn = Math.sin(q), y = cs * (lerp(rad[a][cs > 0 ? 0 : 1], rad[a + 1][cs > 0 ? 0 : 1], w) + fat), z = sn * (lerp(rad[a][2], rad[a + 1][2], w) + fat), sl = .042 * cs; wrap.put(i, j, t1.x + vU.x * y + vR.x * z + tan.x * sl, t1.y + vU.y * y + vR.y * z + tan.y * sl, t1.z + vU.z * y + vR.z * z + tan.z * sl); } }
  wrap.done(); const kn = nT + 14; knot.position.copy(ax[kn]).addScaledVector(frU[kn], rad[kn][0] * .80 + .012).addScaledVector(frR[kn], rad[kn][2] * .62 + .012);
  for (const q of tails) { const seg = q.len / (sN - 1), wind = 26 * airy + 6 * f.g * (1 - airy); if (fresh) q.p.forEach((p, i) => { p.copy(knot.position).add(t1.set(-i * seg * .95, -i * seg * (1 - airy) * .3 * f.g, i * seg * .2)); q.o[i].copy(p); });
    for (let n = 0; n < (fresh ? 60 : 1); n++) { const d2 = fresh ? 1 / 3600 : dt * dt, dr = Math.pow(.972, fresh ? 1 : dt * 60), tt = f.t + n / 60 * (fresh ? 1 : 0);
      for (let i = 1; i < sN; i++) { const p = q.p[i], o = q.o[i], u = i / (sN - 1), g1 = Math.sin(tt * 9.5 - i * .85 + q.i * 2) * 13 + Math.sin(tt * 15 - i * 1.2) * 4, g2 = Math.sin(tt * 6.7 - i * .7 + q.i * 3.1) * 12;
        t1.copy(p).sub(o).multiplyScalar(dr); o.copy(p); p.add(t1); p.x += (-wind + g1 * .15 * airy + (n1(f.t * .3 + i * .15 + q.i * 9) - .62) * 1.6 * zero) * d2; p.y += (-9.8 * f.g + wind * .20 + g1 * airy * u + (n1(f.t * .33 + i * .2 + 20 + q.i * 5) - .42) * 2.2 * zero) * d2; p.z += (q.z * 60 * airy + 1.5 * airy + g2 * airy * u + (n1(f.t * .37 + i * .2 + 50 + q.i * 5) - .5) * 1.8 * zero) * d2; }
      q.p[0].copy(knot.position); for (let m = 0; m < 4; m++) for (let i = 1; i < sN; i++) { t1.copy(q.p[i]).sub(q.p[i - 1]); const l = t1.length() || 1e-6, c0 = (l - seg) / l; q.p[i].addScaledVector(t1, i === 1 ? -c0 : -c0 * .5); if (i > 1) q.p[i - 1].addScaledVector(t1, c0 * .5); }
      /* a little stiffness, and the cloth lies on the bird, never in it */
      for (let i = 1; i < sN - 1; i++) q.p[i].addScaledVector(t1.copy(q.p[i - 1]).add(q.p[i + 1]).multiplyScalar(.5).sub(q.p[i]), .14);
      for (let i = 1; i < sN; i++) offBody(q.p[i], q.o[i], sp); }
    for (let i = 0; i < sN; i++) { const u = i / (sN - 1), p = q.p[i]; tan.subVectors(q.p[Math.min(sN - 1, i + 1)], q.p[Math.max(0, i - 1)]).normalize(); const an = .5 + .8 * Math.sin(f.t * 3.1 - u * 4 + q.i * 2) * Math.max(.25, airy) + q.i * .5; t1.set(0, Math.cos(an), Math.sin(an)); t1.addScaledVector(tan, -t1.dot(tan)).normalize(); const w = q.w * lerp(.42, 1, ss(0, .35, u)) * .5; t2.crossVectors(tan, t1);
      for (let j = 0; j <= 4; j++) { const z = j / 2 - 1, cup = (1 - z * z) * .010 * Math.sin(u * 7 + q.i); q.s.put(i, j, p.x + t1.x * z * w + t2.x * cup, p.y + t1.y * z * w + t2.y * cup, p.z + t1.z * z * w + t2.z * cup); } }
    q.s.done(); }

  /* the fish: held crosswise, tossed, caught */
  fish.visible = !!tr && tr.id === 'gulp' && tr.t > .02 && tr.t < .545;
  if (fish.visible) { const t = tr.t, u = clamp((t - .19) / .35); if (u <= 0) { fish.position.copy(TIP).add(t2.set(-.025, -.012, 0)).applyQuaternion(hq).add(hp); fish.rotation.set(.2, 1.35, .1); }
    else { t3.set(.17, -.030, 0).applyQuaternion(hq).add(hp); fish.position.copy(TOSS).multiplyScalar((1 - u) * (1 - u)).addScaledVector(t2.set(1.22, 2.62, 0), 2 * u * (1 - u)).addScaledVector(t3, u * u); fish.rotation.set(.2, 1.35 * (1 - ss(0, .5, u)), lerp(.1, TAU + 3.9, u)); } }
};
return { group, update };
};
})();
