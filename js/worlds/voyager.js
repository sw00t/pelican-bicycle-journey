/* Station 7. Voyager 1, one light-day from home.
   The first of the prints made in open space, so the tools they share live here in PB.space. */
(() => {
const { T, V, C, clamp, lerp, ss, rng, n2, TAU, ink, mesh, tube } = PB.kit;

/* ---- tools for open space ------------------------------------------- */
/* a smooth curve through [p, value] keys: camera moves and long passes */
const keys = (p, k) => {
  const n = k.length - 1; if (p <= k[0][0]) return k[0][1]; if (p >= k[n][0]) return k[n][1];
  let i = 0; while (p > k[i + 1][0]) i++;
  const slope = j => j < 1 || j >= n ? 0 : (k[j + 1][1] - k[j - 1][1]) / (k[j + 1][0] - k[j - 1][0]);
  const [a, y0] = k[i], [b, y1] = k[i + 1], w = b - a, t = (p - a) / w, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * slope(i) * w + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * slope(i + 1) * w;
};
/* unit vector from azimuth (0 = straight away from the camera, + = ahead) and elevation, in degrees */
const dir = (az, el) => { az *= TAU / 360; el *= TAU / 360; return V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); };
const FAR = 3000, DEG = FAR * TAU / 360;                                  // metres that cover one degree out there
/* matrix that sets a flat shape on the far sphere, facing the rider. size in degrees */
const M = new T.Matrix4(), O = V(), UP = V(0, 1, 0);
const onSky = (d, size, turn = 0) => new T.Matrix4().makeTranslation(d.x * FAR, d.y * FAR, d.z * FAR).multiply(M.lookAt(O, d, UP)).multiply(new T.Matrix4().makeRotationZ(turn)).scale(V(size * DEG, size * DEG, 1));
/* one stroke of the gouge: a thin blade from radius a to radius b */
const blade = (P, ang, a, b, w) => { const c = Math.cos(ang), s = Math.sin(ang), at = (r, o) => [c * r - s * o, s * r + c * o, 0]; const m = lerp(a, b, .3); P.push(...at(a, 0), ...at(m, -w), ...at(b, 0), ...at(a, 0), ...at(b, 0), ...at(m, w)); };
const flat = P => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); return g; };
/* a chip: one push of the gouge lifts an uneven five-sided flake (radius 1) */
const chip = () => { const P = [], r = [1, .78, .95, .7, .9]; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = (i + 1) / 5 * TAU, q = r[(i + 1) % 5]; P.push(0, 0, 0, Math.cos(a) * r[i], Math.sin(a) * r[i], 0, Math.cos(b) * q, Math.sin(b) * q, 0); } return flat(P); };
/* a bright star: a round chip with cut rays standing a little clear of it */
const rayed = (n = 8, long = 4.2) => { const P = []; for (let i = 0; i < 12; i++) P.push(0, 0, 0, Math.cos(i / 12 * TAU), Math.sin(i / 12 * TAU), 0, Math.cos((i + 1) / 12 * TAU), Math.sin((i + 1) / 12 * TAU), 0); for (let i = 0; i < n; i++) blade(P, (i + .25) / n * TAU, 1.55, i % 2 ? long * .56 : long, .24); return flat(P); };
/* stars cut out of the block. dens(d) 0..1 says where they crowd; every bright one keeps its distance. starry pauses now and then, for use in prep; stars does it all at once */
const starry = function* (o = {}) {
  const r = rng(o.seed || 1), group = new T.Group(), small = [], big = [], tint = o.tint || ['#f3ecdb', '#f3ecdb', '#f3ecdb', '#f0d9a6', '#c9d3e8'], n = o.n || 4000, nb = o.bright ?? 40;
  const mat = ink({ color: '#fff', emit: 1, line: 0, fog: 0, grain: .1, side: T.DoubleSide, ...o.mat });
  const pick = () => dir(r() * 360, Math.asin(lerp(-.75, .85, r())) * 360 / TAU);
  for (let i = 0, g = 0; big.length < nb && g < 4000; g++) { const d = pick(); if (big.every(b => b.d.dot(d) < .986) && !(o.keep && o.keep(d))) big.push({ d, s: (o.size || 1) * lerp(.10, .22, Math.pow(r(), 2.2)), t: r() * .5 }); }
  for (let g = 0; small.length < n && g < n * 12; g++) { if (g % 3000 === 2999) yield; const d = pick(); if (r() > (o.dens ? o.dens(d) : 1)) continue; if (o.keep && o.keep(d)) continue; small.push({ d, s: (o.size || 1) * lerp(.042, .15, Math.pow(r(), 4)), t: r() * TAU }); }
  const col = C('#fff');
  for (const [list, geo] of [[small, chip()], [big, rayed()]]) { if (!list.length) continue; const m = new T.InstancedMesh(geo, mat, list.length); m.frustumCulled = false; list.forEach((q, i) => { m.setMatrixAt(i, onSky(q.d, q.s, q.t)); m.setColorAt(i, col.set(tint[Math.floor(r() * tint.length)])); }); group.add(m); }
  return group;
};
const stars = o => { const g = starry(o); let q; do q = g.next(); while (!q.done); return q.value; };
/* the inside of a great ball: a sky that knows directions. surf reads D, the unit direction */
const dome = (color, surf) => mesh(new T.SphereGeometry(FAR * 1.2, 32, 20), ink({ color, emit: 1, line: 0, fog: 0, grain: .5, side: T.BackSide, surf: 'vec3 D=normalize(vP);' + surf }));
/* GLSL: 1 close round a point of the rider, 0 further off. There the ground is kept quiet, so that she stands clear of it.
   pos is a place in clip space, r the metres from `at` where the quiet begins to give way and where it ends */
const CALM = `float calm(vec2 pos,mat4 P,vec3 at,vec2 r){vec4 c=P*viewMatrix*vec4(at,1.);return smoothstep(r.y,r.x,length((pos-c.xy/c.w)*c.w/vec2(P[0][0],P[1][1])));}`;
PB.space = { FOV: 2 * Math.tan(14 * Math.PI / 180), keys, dir, onSky, stars, starry, dome, blade, flat, rayed, FAR, CALM };

/* ---- the spacecraft --------------------------------------------------
   Built in metres from the commonly published sizes, small parts by eye; the record is drawn about 1.4 times too large so that it reads. Local +y is the axis of the big dish, which looks back at Earth. */
const craft = function* (k) {
  const { merge, M4 } = k, g = new T.Group(), parts = [], fine = [], bone = '#f1ead8', gold = '#d8a23c', dark = '#2c3157', steel = '#aeb0bd', bronze = '#a5793f'; let id = 0;
  const add = (geo, color, m, same) => parts.push([geo, { color, m, id: same ?? ++id }]);
  const bar = (a, b, r, color, list = parts, same) => list.push([tube([a, b], r, { rs: 6, caps: false }), { color, id: same ?? ++id }]);
  const cyl = (r0, r1, h, n = 18) => new T.CylinderGeometry(r0, r1, h, n);
  /* turn a part that stands along +y until it lies along d, centred on c */
  const along = (c, d) => new T.Matrix4().compose(c, new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), V(1, 1, 1));

  /* high-gain antenna: 3.66 m across, a paraboloid 0.68 m deep, white inside and out */
  const R = 1.83, H = .68, para = (n, r0, dy) => Array.from({ length: n + 1 }, (_, i) => { const r = lerp(r0, R, i / n); return new T.Vector2(r, H * r * r / R / R + dy); });
  const dish = new T.LatheGeometry([...para(14, .02, 0), new T.Vector2(R + .035, H + .01), new T.Vector2(R + .03, H - .05), ...para(12, .3, -.055).reverse()], 72);
  g.add(mesh(dish, ink({ color: bone, line: .9, self: .5, side: T.DoubleSide, fog: 0, cut: .28, cutF: 16, th: .06, grain: .35, surf: `
    float r=length(vP.xz), a=atan(vP.z,vP.x); /* the join between the solid middle and the outer ring, and the ribs behind */
    float in_=step(r*r*.2031-.03,vP.y); S.id+=in_*.11; if(in_>.5){ S.id+=step(.62,r)*.07; S.line=mix(.32,.9,step(1.76,r)); S.col=mix(S.col,S.col*vec3(.93,.92,.95),step(r,.62)); S.th=.70; S.cut=.10; }
    else { float rib=step(.93,fract(a/TAU*12.)); S.col=mix(S.col,S.col*vec3(.80,.80,.88),rib*step(.5,r)); }` })));
  yield;
  /* feed horn, tripod and the sub-reflector it holds at the focus. The legs are cut stout enough to carry a key line of their own */
  add(cyl(.17, .11, .34), steel, M4(0, .19, 0)); add(cyl(.12, .17, .10), bone, M4(0, .41, 0));
  add(cyl(.30, .20, .09, 24), bone, M4(0, 1.24, 0)); add(cyl(.17, .24, .12, 20), gold, M4(0, 1.35, 0)); add(cyl(.05, .09, .22, 12), bone, M4(0, 1.50, 0));
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5, c = Math.cos(a), s = Math.sin(a), r = 1.12; bar(V(c * r, H * r * r / R / R, s * r), V(c * .22, 1.27, s * .22), .062, steel, parts, 90); }

  yield;
  /* the ten-sided bus: 1.78 m across, 0.47 m high; blankets, louvres and shear plates */
  const bus = V(0, -.62, 0), face = i => (i + .5) / 10 * TAU, rad = .885, fw = 2 * rad * Math.tan(Math.PI / 10);
  add(cyl(.93, .93, .44, 10), dark, M4(0, bus.y, 0));
  for (let i = 0; i < 10; i++) {
    const a = face(i), white = i % 3 === 1; const at = (y, out = 0) => new T.Matrix4().makeRotationY(-a + Math.PI / 2).multiply(M4(0, y, rad + out));
    add(new T.BoxGeometry(fw * .92, .40, .05), white ? bone : i % 2 || i === 6 ? '#3a4070' : gold, at(bus.y));
    if (white) for (let j = 0; j < 4; j++) add(new T.BoxGeometry(fw * .72, .035, .03), '#8b8fae', at(bus.y - .13 + j * .087, .03), 91);      // louvres
  }
  add(cyl(.96, .96, .035, 10), bone, M4(0, bus.y + .24, 0)); add(cyl(.96, .96, .035, 10), bone, M4(0, bus.y - .24, 0));
  add(new T.SphereGeometry(.36, 20, 14), steel, M4(0, bus.y - .22, 0));                                                                       // hydrazine tank
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = a + (i % 2 ? .5 : -.5); bar(V(Math.cos(a) * .82, bus.y + .25, Math.sin(a) * .82), V(Math.cos(b) * .95, H * .27 - .09, Math.sin(b) * .95), .024, bone, parts, 92); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; bar(V(Math.cos(a) * .8, bus.y - .25, Math.sin(a) * .8), V(Math.cos(a) * .62, bus.y - .62, Math.sin(a) * .62), .02, steel, parts, 93); }

  yield;
  /* science boom, 2.3 m, a square truss; the scan platform with the cameras at its end */
  const S0 = V(.86, bus.y, 0), S1 = V(3.05, bus.y - .1, 0);
  for (const y of [-.13, .13]) for (const z of [-.12, .12]) bar(S0.clone().add(V(0, y, z)), S1.clone().add(V(0, y * .7, z * .7)), .015, bone, fine);
  for (let i = 0; i < 7; i++) { const q = t => S0.clone().lerp(S1, t), s = i % 2 ? 1 : -1; for (const z of [-.11, .11]) bar(q(i / 7).add(V(0, .12 * s, z)), q((i + 1) / 7).add(V(0, -.12 * s, z)), .011, bone, fine); }
  add(new T.BoxGeometry(.34, .26, .30), gold, M4(1.55, bus.y + .26, .02)); add(cyl(.10, .17, .22, 6), steel, M4(1.95, bus.y - .27, 0)); add(new T.BoxGeometry(.24, .20, .24), bone, M4(2.32, bus.y + .22, -.02));
  add(new T.BoxGeometry(.30, .62, .46), dark, M4(3.18, bus.y - .1, 0));
  const look = V(.25, -.18, .95); const cam = (r, l, x, y, z, c, r2 = r) => { const q = V(x, bus.y + y, z); add(cyl(r2, r, l, 20), c, along(q.clone().addScaledVector(look.clone().normalize(), l * .5 - .2), look)); };
  cam(.125, .98, 3.38, .14, 0, bone); cam(.10, .56, 3.36, -.16, .0, steel); cam(.255, .42, 3.12, -.46, 0, gold, .27); cam(.07, .5, 2.98, .27, 0, steel);  // narrow and wide cameras, infrared telescope, ultraviolet

  yield;
  /* RTG boom: three generators in line, each with six fins */
  const G0 = V(-.86, bus.y - .05, 0), gd = V(-.93, -.36, 0).normalize(), gq = t => G0.clone().addScaledVector(gd, t);
  for (const z of [-.13, .13]) { bar(G0.clone().add(V(0, .12, z)), gq(1.0).add(V(0, .04, z * .5)), .018, bone, fine); bar(G0.clone().add(V(0, -.14, z)), gq(1.0).add(V(0, -.04, z * .5)), .018, bone, fine); }
  for (let j = 0; j < 3; j++) { const c = gq(1.28 + j * .60), m = along(c, gd); add(cyl(.145, .145, .50), bronze, m); for (let i = 0; i < 6; i++) add(new T.BoxGeometry(.012, .46, .10), '#c9a063', m.clone().multiply(new T.Matrix4().makeRotationY(i / 6 * TAU)).multiply(M4(0, 0, .18)), 94 + j); for (const s of [-1, 1]) add(cyl(.17, .17, .03), bone, m.clone().multiply(M4(0, s * .26, 0))); }

  yield;
  /* magnetometer boom: a 13 m three-sided lattice let out of a can, two sensors on it */
  const B0 = V(.12, bus.y - .08, .84), bd = V(.10, -.22, .97).normalize(), e1 = V(1, 0, 0).cross(bd).normalize(), e2 = bd.clone().cross(e1), L = 13, bays = 46, br = .125;
  const lat = (t, i) => B0.clone().addScaledVector(bd, t).addScaledVector(e1, Math.cos(i / 3 * TAU) * br).addScaledVector(e2, Math.sin(i / 3 * TAU) * br);
  add(cyl(.17, .17, .55), steel, along(B0.clone().addScaledVector(bd, .22), bd));
  for (let i = 0; i < 3; i++) bar(lat(.4, i), lat(L, i), .013, bone, fine, 100);
  for (let j = 0; j < bays; j++) for (let i = 0; i < 3; i++) { const t0 = lerp(.5, L, j / bays), t1 = lerp(.5, L, (j + 1) / bays); bar(lat(t0, i), lat(t0, i + 1), .008, gold, fine, 100); bar(lat(t0, i), lat(t1, i + 1), .006, bone, fine, 100); }
  for (const t of [L * .56, L + .1]) add(cyl(.11, .11, .24, 12), gold, along(B0.clone().addScaledVector(bd, t), bd));

  yield;
  /* the two whip antennas, 10 m each, at right angles to one another */
  const W0 = V(-.62, bus.y - .2, .62); for (const d of [V(-.86, -.30, .42), V(.28, -.42, .86)]) bar(W0, W0.clone().addScaledVector(d.normalize(), 10), .013, gold, fine, 101);

  g.add(mesh(merge(parts), ink({ vcol: 1, aid: 1, line: .62, fog: 0, grain: .25, side: T.DoubleSide })), mesh(merge(fine), ink({ vcol: 1, line: 0, emit: .35, fog: 0, grain: .1 })));

  yield;
  /* the golden record, on the side of the bus that we ride past */
  const rec = mesh(cyl(.21, .21, .03, 40), ink({ color: '#f2c14b', shade: '#a86f22', line: .8, fog: 0, th: -.3, surf: `
    float r=length(vP.xz); S.id+=step(r,.165)*.07+step(r,.045)*.1; S.line=mix(.8,.3,step(r,.19)); float a=atan(vP.z-.03,vP.x+.04);
    S.col*=1.-.22*step(.5,fract(a/TAU*14.))*step(r,.165)*step(.06,r);` }));
  g.add(rec); rec.matrixAutoUpdate = false; rec.matrix.makeRotationY(-face(6) + Math.PI / 2).multiply(M4(0, bus.y, rad + .045, Math.PI / 2));
  return g;
};

/* ---- the print -------------------------------------------------------- */
const HOME = dir(0, 5);                                                    // where the Sun has shrunk to a star
/* the view leans a little until the craft is past, so that the road climbs through the print and shows a wedge of night below it.
   A tall print has no room for that: there the road runs off the lower edge */
const cam = (p, asp) => ({ roll: keys(p, [[0, 3.2], [.6, 3], [.86, 0]]) * ss(.9, 1.05, asp), yaw: keys(p, [[0, 4], [.40, -7], [.62, 0], [1, 34]]), pitch: keys(p, [[0, 5], [.5, 2.2], [1, 3.2]]), size: keys(p, [[0, 4.6], [.5, 4.3], [1, 4.8]]), at: [keys(p, [[0, -.2], [.55, -.2], [.86, .15], [1, .18]]), keys(p, [[.62, -.24], [.82, -.21], [1, -.225]]) - .045 * ss(1.05, .9, asp)] });
/* Voyager's place, given as a place across the print so that it is well set in any format, then turned into metres.
   In a tall print it keeps further off and higher, over the rider's head */
const tall = asp => ss(1.5, .8, asp);
const where = (p, asp) => {
  const c = cam(p, asp), t = Math.tan(14 * TAU / 360), y = c.yaw * TAU / 360, D = Math.max(c.size, 2.9 / asp) / 2 / t, z = keys(p, [[0, -9.5], [.40, -6.1], [.52, -5.9], [.68, -8.2], [1, -7.6]]) - 3.8 * tall(asp);
  const across = keys(p, [[0, .30], [.34, .21], [.52, .14], [.84, -.155], [1, -.20]]) * Math.min(1, asp / 1.2), a = -y + Math.atan((across - c.at[0] * Math.min(1, asp / 1.5)) * asp * 2 * t);
  return V(D * Math.sin(y) + Math.tan(a) * (D * Math.cos(y) - z), keys(p, [[0, 3.2], [.46, 2.95], [.68, 4.15], [1, 3.5]]) + 1.55 * tall(asp), z);
};
PB.world('voyager', {
  light: { dir: [-.72, .48, .5], tint: '#fff4dc', shade: '#6673ab' }, fog: { color: '#1a2350', near: 400, far: 9000 }, shadow: null, ink: '#090d24', grain: 1,
  shot: cam,
  act: (p, f) => { const v = where(p, (f && f.asp) || 2); return { rough: .04, air: .05, g: 0, look: [v.x, v.y, v.z] }; },
  /* all of the carving is done ahead of time, a few milliseconds per frame: every yield is a place to pause */
  *prep(k) {
    const scene = new T.Group(); scene.add(k.sky({ stops: [[-1, '#1a2352'], [1, '#10173c']] }));
    /* the Milky Way as three flat blues with cut edges, and a dark lane down the middle */
    const pole = dir(-62, -14).cross(dir(48, 27)).normalize();
    scene.add(dome('#151c47', `
      float b=dot(D,vec3(${pole.x.toFixed(3)},${pole.y.toFixed(3)},${pole.z.toFixed(3)})), al=atan(D.z,D.x);
      float w=fbm(vec2(al*3.2+9.,b*7.)), v=n2(vec2(al*11.,b*26.+w*4.)), e=abs(b+.02+(w-.5)*.16);
      float s1=aastep(-.21-.10*(v-.5),-e), s2=aastep(-.105-.09*(v-.5),-e), lane=aastep(-.026-.05*(w-.35),-abs(b+.03+(v-.5)*.05));
      S.col=mix(vec3(.050,.066,.180),vec3(.090,.118,.290),smoothstep(-.45,.30,-D.y+.12*w));
      S.col=mix(S.col,S.col*1.22+vec3(.006,.012,.016),s1); S.col=mix(S.col,S.col*1.20+vec3(.006,.014,.018),s2); S.col=mix(S.col,S.col*.70,lane*s2);`));
    scene.add(yield* starry({ seed: 5, n: 5200, bright: 60, dens: d => { const b = d.dot(pole); return .07 + .95 * Math.exp(-b * b * 22) * clamp(n2(Math.atan2(d.z, d.x) * 9 + 40, b * 14 + 40) * 1.7 - .35) + .12 * n2(d.x * 9 + 70, d.y * 9 + d.z * 7 + 70); } }));
    yield;
    /* the Sun, only the brightest star; the pale blue dot a third of a degree beside it */
    const P = []; for (let i = 0; i < 24; i++) blade(P, (i + .5) / 24 * TAU, .30, i % 2 ? .62 : i % 4 ? 1.0 : 1.75, i % 2 ? .022 : .035);
    const chipMat = (color, o) => ink({ color, emit: 1, line: 0, fog: 0, grain: .1, side: T.DoubleSide, ...o }), sun = [mesh(new T.CircleGeometry(.20, 28), chipMat('#fffaf0')), mesh(flat(P), chipMat('#f6cf7a')), mesh(new T.CircleGeometry(.045, 12), chipMat('#8fd0f2'))], home = new T.Group();
    sun.forEach((m, i) => { m.matrixAutoUpdate = false; m.matrix.copy(onSky(i === 2 ? dir(.31, 5 - .12) : HOME, 1)); m.renderOrder = 2; home.add(m); }); scene.add(home);
    yield;
    scene.add(k.paperRoad({ len: 2400, seg: 200 }));
    const ship = yield* craft(k); scene.add(ship);
    const axis = V(), X = V(), Z = V(), B = new T.Matrix4();
    return { scene, update(f, p) {
      home.rotation.y = 34 * TAU / 360 + Math.atan((.37 + .17 * Math.min(1, f.asp / 1.5)) * f.asp * PB.space.FOV);   // it stands near the left edge of the last view in any format
      ship.position.copy(where(p, f.asp)); ship.position.y += Math.sin(f.t * .35) * .05;
      /* the dish keeps looking home; the booms are rolled round that axis to read clearly and to stay off the rider.
         In a wide print it stands further to the side, and turns a little more to show us the record */
      const turn = 7 * ss(1.5, 2.6, f.asp); axis.copy(dir(keys(p, [[0, -118], [.28, -112], [.46, -91 + turn], [.66, -90 + turn], [1, -84]]), 9 + Math.sin(f.t * .22)));
      const roll = lerp(keys(p, [[0, 30], [.46, 35], [.66, 70], [1, 60]]), 78, tall(f.asp)) * TAU / 360; Z.crossVectors(axis, UP).normalize(); X.crossVectors(Z, axis).multiplyScalar(-Math.cos(roll)).addScaledVector(Z, Math.sin(roll)); Z.crossVectors(X, axis);
      B.makeBasis(X, axis, Z); ship.quaternion.setFromRotationMatrix(B);
    } };
  },
  build(k, scene, made) { scene.add(made.scene); return made; }
});
})();
