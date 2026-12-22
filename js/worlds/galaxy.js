/* Station 10. The Milky Way from 100,000 light years out; later Andromeda passes. */
(() => {
const PB = window.PB;

/* Gouge marks: n little tapered cuts, each with a place, a direction and a colour, always turned to face the viewer.
   PB.cuts places them: put(i, rnd) returns [x,y,z, dx,dy,dz, half length, half width, colour]. It yields as it goes, for use in prep.
   PB.chips makes the mesh. o.min and o.max bound the half width in design pixels; o.size is a GLSL hook that may change the half width wd. The horizon uses these too */
PB.cuts = function* (k, n, put, seed) {
  const r = k.rng(seed), P = new Float32Array(n * 3), D = new Float32Array(n * 4), Q = new Float32Array(n * 4), inks = {};
  for (let i = 0; i < n; i++) { const a = put(i, r), c = inks[a[8]] = inks[a[8]] || k.C(a[8]); for (let e = 0; e < 3; e++) P[i * 3 + e] = a[e]; for (let e = 0; e < 4; e++) D[i * 4 + e] = a[3 + e]; Q[i * 4] = c.r; Q[i * 4 + 1] = c.g; Q[i * 4 + 2] = c.b; Q[i * 4 + 3] = a[7]; if (i % 150 === 149) yield; }
  return { n, P, D, Q };
};
PB.chips = (k, { n, P, D, Q }, o = {}) => {
  const { T } = k, g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, -.25, -1, 0, 1, 0, 0, -.25, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iP', new T.InstancedBufferAttribute(P, 3)); g.setAttribute('iD', new T.InstancedBufferAttribute(D, 4)); g.setAttribute('iC', new T.InstancedBufferAttribute(Q, 4)); g.instanceCount = n;
  return k.mesh(g, k.ink(Object.assign({ line: 0, emit: 1, fog: 0, grain: .3, side: T.DoubleSide }, o.mat, {
    vdecl: 'in vec3 iP; in vec4 iD,iC;' + PB.space.CALM, vert: `
      float sc=length(M[0].xyz); vec3 c=(M*vec4(iP,1.)).xyz, d=mat3(M)*iD.xyz;
      vec3 e=cameraPosition-c; float far=length(e), px1=far*2.*uPx/(projectionMatrix[1][1]*uRes.y); e/=far; d=normalize(d); vec3 sd=cross(d,e); sd/=max(length(sd),1e-4); vec3 ax=cross(e,sd);
      float wd=clamp(iC.a*sc,px1*${(o.min ?? .6).toFixed(2)},px1*${(o.max ?? 99).toFixed(2)});
      vC=iC.rgb; inst=float(gl_InstanceID); ${o.size || ''}
      shift=c+d*iD.w*sc*p.x+(ax*p.x+sd*p.y)*wd-org; p=vec3(0.);` })));
};
/* sky helper: the world direction seen through this pixel, so that far things stay put when the camera turns */
PB.RAY = `uniform mat4 projectionMatrix; vec3 ray(){vec2 e=gl_FragCoord.xy/uRes*2.-1.;return normalize(transpose(mat3(viewMatrix))*vec3((e+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.));}`;

/* the road's curve, shared by every paper road out here: straight for 6 m, then it bends towards uBack or uFore (metres from the bend), lifting on the way */
PB.CURVE = `uniform vec3 uBack,uFore; vec3 road(float x){float a=abs(x)-6.; if(a<0.) return vec3(x,0.,0.); vec3 g=x<0.?uBack:uFore; float l=length(g); a=min(a,l); return vec3(sign(x)*6.,0.,0.)+mix(vec3(sign(x),0.,0.),g/l,1.-exp(-a/16.))*a+(x<0.?vec3(-.06,.07,0.):vec3(.0,.012,0.))*a*(1.-a/l)/(1.+a/300.);}
  vec3 roadDir(float x){return normalize(road(x+.5)-road(x-.5)+vec3(1e-4,0.,0.));} vec3 roadSide(float x){return normalize(cross(roadDir(x),vec3(0.,1.,0.)));}`;

/* One spiral galaxy, seen from above with radius 1. The same recipe is written twice: here for placing cuts, below in GLSL for the flat blocks.
   q: { wind: 1/tan(pitch angle), bar: half length of the bar, barA: its angle, minor: strength of the two lesser arms, bulge: size of the core, gain: overall weight } */
const arms = (q, x, y) => {
  const r = Math.hypot(x, y) + 1e-5, a = Math.atan2(y, x), s = (a - q.barA - q.wind * Math.log(r / q.bar)) / (Math.PI / 2), i = Math.round(s), off = -(s - i) * Math.PI / 2 * r / Math.hypot(1, q.wind);   // off: distance from the arm's spine, + is outwards
  const w = .022 + .035 * r, c = Math.cos(q.barA), n = Math.sin(q.barA), bx = Math.abs(x * c + y * n), by = Math.abs(y * c - x * n);
  const arm = Math.exp(-off * off / w / w) * (i % 2 ? q.minor : 1) * PB.kit.ss(q.bar * .75, q.bar * 1.08, r), bar = Math.exp(-Math.pow(bx / q.bar, 4) - by * by / .0042), bulge = Math.exp(-r * r / q.bulge);
  return { r, a, off, w, arm, bar, bulge, dir: [-Math.sin(a) + Math.cos(a) / q.wind, Math.cos(a) + Math.sin(a) / q.wind], dust: Math.exp(-Math.pow((off + w * .85) / (w * .33), 2)) };
};
const HEAD = 'vec3(.40,1.30,0.),vec2(.35,.95)';                             // a calm place in the disc, for the bird's head and neck
const spiral = PB.spiral = (k, q, cut) => {
  const { T, ink, mesh, floor } = k, g = new T.Group(), R = q.R;
  /* flat blocks of colour, their edges torn into streaks that follow the arms */
  const disc = mesh(floor(R * 2.3, R * 2.3), ink({ line: 0, emit: 1, fog: 0, grain: .55, side: T.DoubleSide, uniforms: { uQ: { value: new T.Vector4(q.wind, q.bar, q.barA, q.minor) }, uK: { value: new T.Vector2(q.bulge, q.gain) }, uTone: { value: q.tones.map(k.C) } }, decl: 'uniform mat4 projectionMatrix; uniform vec4 uQ; uniform vec2 uK; uniform vec3 uTone[5];' + PB.space.CALM, surf: `
    vec2 v=vec2(vP.x,-vP.z)/${R.toFixed(1)}; float r=length(v)+1e-5, a=atan(v.y,v.x), sp=a-uQ.z-uQ.x*log(r/uQ.y), s=sp/1.5707963, i=floor(s+.5);
    float w=.022+.035*r, off=-(s-i)*1.5707963*r/sqrt(1.+uQ.x*uQ.x);
    vec2 sc=vec2(log(r)*9.+sp*.15,sp*1.27324); /* along the arm, across the arm */
    float fine=n2(vec2(sc.x*3.,sc.y*17.+n2(v*9.)*2.))-.5, big=fbm(v*7.+3.)-.5; off+=big*w*1.3;
    vec2 b=mat2(cos(uQ.z),-sin(uQ.z),sin(uQ.z),cos(uQ.z))*v;
    float arm=exp(-off*off/w/w)*(mod(i,2.)>.5?uQ.w:1.)*smoothstep(uQ.y*.75,uQ.y*1.08,r), bar=exp(-pow(abs(b.x)/uQ.y,4.)-b.y*b.y/.0042), bulge=exp(-r*r/uK.x);
    float env=exp(-r*1.5)*smoothstep(1.02,.72,r+big*.25), D=env*(.30+1.25*arm)*uK.y+bar*.92+bulge*.85+fine*.20*smoothstep(.0,.25,r)*smoothstep(1.04,.80,r);
    float dust=exp(-pow((off+w*.85)/(w*.36),2.))*smoothstep(uQ.y*.6,uQ.y*1.2,r)*smoothstep(.95,.5,r)+exp(-pow((-b.y*sign(b.x)-.020-.02*sin(abs(b.x)/uQ.y*3.))/.010,2.))*smoothstep(.10,.4,abs(b.x)/uQ.y)*smoothstep(1.15,.8,abs(b.x)/uQ.y)*(.45+fine); D-=dust*(.45+fine*.5);${q.calm ? `D=mix(D,.12,.8*calm(gl_FragCoord.xy/uRes*2.-1.,projectionMatrix,${HEAD}));` : ''}
    if(D<.075) discard; S.col=uTone[0]; S.col=mix(S.col,uTone[1],aastep(.21,D)); S.col=mix(S.col,uTone[2],aastep(.44,D)); S.col=mix(S.col,uTone[3],aastep(.80,D)); S.col=mix(S.col,uTone[4],aastep(1.22,D));` })); disc.renderOrder = -20; g.add(disc);
  const size = q.calm ? `vec4 cl=projectionMatrix*viewMatrix*vec4(c,1.); wd*=1.-smoothstep(.15,.95,calm(cl.xy/cl.w,projectionMatrix,${HEAD})+.35*h11(inst)-.2);` : '';
  g.add(PB.chips(k, cut.stars, { min: .42, size })); if (cut.neb) g.add(PB.chips(k, cut.neb, { min: .9, size }));
  return g;
};

/* the cuts of a spiral, for prep: stars in thousands along the arms, few in the dust, more and warmer towards the core */
PB.spiralCuts = function* (k, q) {
  const { fbm, ss } = k, R = q.R, put = (i, rnd) => { for (; ;) {
    const x = rnd() * 2.1 - 1.05, y = rnd() * 2.1 - 1.05; if (x * x + y * y > 1.1) continue; const m = arms(q, x, y);
    const env = Math.exp(-m.r * 1.35) * ss(1.06, .7, m.r), D = env * (.10 + 1.15 * m.arm) * (1 - .92 * m.dust) + m.bar * .5 + m.bulge * .6, luck = rnd(); if (luck > D * 1.45 || luck > D * (.45 + fbm(x * 9 + 5, y * 9 + 5, 3))) continue;
    const warm = m.bar + m.bulge + .18 / (m.r + .1) - .3 + rnd() * .5, big = Math.pow(rnd(), 5), col = m.bulge > .45 && rnd() < .6 ? q.tones[3] : q.inks[warm > .95 ? 0 : warm > .55 ? 1 : rnd() < .16 ? 3 : 2];
    return [x * R, (rnd() - .5) * R * (.012 + .10 * m.bulge), -y * R, m.dir[0], 0, -m.dir[1], R * (.0030 + .0075 * rnd() + .009 * big) * (1.15 - .75 * (m.bar + m.bulge)), R * (.0007 + .0013 * big), col];
  } };
  /* pink nebulae strung on the arms, each a little clutch of five cuts */
  let u = 0, v = 0, m; const neb = (i, rnd) => { if (i % 5 === 0) do { u = rnd() * 2 - 1; v = rnd() * 2 - 1; m = arms(q, u, v); } while (m.r > .92 || m.r < q.bar || m.arm < .72 || Math.abs(m.off) > m.w * .5); const w = .012, z = .0016 + .0022 * rnd() * rnd(); return [(u + (rnd() - .5) * w) * R, R * .004, -(v + (rnd() - .5) * w) * R, m.dir[0], 0, -m.dir[1], R * z * 1.3, R * z, q.rose]; };
  return { stars: yield* PB.cuts(k, q.n, put, q.seed), neb: q.neb ? yield* PB.cuts(k, q.neb, neb, q.seed + 5) : null };
};

/* home: a barred spiral, two strong arms and two lesser ones, pitch 12.5 degrees. Then Andromeda: larger, a heavy golden core, wound tighter */
const INKS = ['#fdf0cf', '#f0bf6a', '#efe6d2', '#9fb0cf'];
const HOME = { R: 520, wind: 4.5, bar: .30, barA: 2.05, minor: .6, bulge: .0085, gain: 1, n: 26000, neb: 700, calm: 1, seed: 3, rose: '#e2708a', inks: INKS, tones: ['#1b2547', '#37406a', '#7c5f74', '#d79a52', '#fbe6b4'] };
const M31 = { R: 700, wind: 6.2, bar: .13, barA: .6, minor: .8, bulge: .020, gain: .82, n: 20000, neb: 260, calm: 1, seed: 11, rose: '#d8697f', inks: ['#fdf0cf', '#f0bf6a', '#e6e3dc', '#8fa6cc'], tones: ['#1a2447', '#33436f', '#6d6a86', '#cf9450', '#fbe6b4'] };

const shot = (p, asp) => { const s = PB.kit.ss, l = PB.kit.lerp, t = s(.42, .80, p); return { yaw: l(l(30, 24, s(0, .5, p)), -26, t), pitch: l(l(24, 19, s(0, .4, p)), 13, t), size: l(l(3.7, 4.4, s(0, .5, p)), 4.0, t), at: [l(.17, -.2, t), -.24], ty: .9 }; };
/* Where the two galaxies stand, as places in the print so that they are well set in any format: [p, x, y, metres off], x and y from the lower left.
   One set of keys for a wide print, one for a tall one. While home slips away on the left the other already rises on the right */
const track = rows => [1, 2, 3].map(i => rows.map(r => [r[0], i > 2 ? Math.log(r[i]) : r[i]])), PATH = {
  home: [[[0, .49, .50, 700], [.20, .48, .54, 820], [.42, .46, .56, 1000], [.56, .27, .54, 1080], [.65, .08, .48, 1250], [.80, -.45, .34, 1900], [1, -1.2, .2, 3000]],
    [[0, .38, .57, 720], [.20, .37, .60, 780], [.42, .36, .62, 900], [.56, .16, .60, 1000], [.65, -.12, .52, 1200], [.80, -.9, .34, 1900], [1, -2, .2, 3000]]].map(track),
  m31: [[[.40, 1.25, .90, 6000], [.50, .96, .84, 4400], [.57, .86, .80, 3300], [.65, .74, .77, 2200], [.77, .62, .76, 1200], [.88, .52, .78, 1150], [1, .24, .77, 1300]],
    [[.40, 1.30, .92, 6000], [.50, .98, .88, 4700], [.57, .84, .86, 3700], [.65, .70, .83, 2500], [.77, .57, .79, 1200], [.88, .50, .80, 1150], [1, .26, .80, 1300]]].map(track)
};

PB.world('galaxy', {
  light: { dir: [-.35, .55, .65], tint: '#fff4de', shade: '#8d8fb4', shadowDir: [-.25, .95, .22] }, fog: { color: '#141b38', near: 60, far: 500 }, shadow: '#b7b1bd', ink: '#0d1228', grain: .9,
  shot,
  /* she looks out over home, then up at what is coming; each time so that the camera has her in profile */
  act: p => ({ rough: .05, air: .25, g: .1, look: p < .46 ? [6, 1.9, -3.4] : [6, 5, -.6] }),
  *prep(k) {
    const R = HOME.R, clump = function* (n, seed, put) { return yield* PB.cuts(k, n, (i, r) => put(r, r() * k.TAU), seed); };
    /* the Magellanic Clouds: two ragged smudges beyond the rim, each with a bar. And Andromeda's two small companions */
    const cloud = (n, x, y, z, s, seed) => clump(n, seed, (r, a) => { const q = Math.pow(r(), .8) * s, b = r() < .35; return [x + Math.cos(a) * q * (b ? 1.2 : 1), y + (r() - .5) * s * .4, z + Math.sin(a) * q * (b ? .22 : .8), 1, 0, .5 - r(), 1.2 + 2.6 * r(), .45 + .5 * r(), r() < .05 ? '#e2708a' : INKS[r() < .3 ? 3 : 2]]; });
    const moon = (n, x, z, s, seed) => clump(n, seed, (r, a) => { const q = s * Math.pow(r(), 1.3); return [x + Math.cos(a) * q * 1.3, 60 + (r() - .5) * q * 1.6, z + Math.sin(a) * q, .8, .2, -.6, 1.5 + 3 * r(), .6 + .8 * r(), r() < .4 ? '#f0bf6a' : '#fdf0cf']; });
    return { home: yield* PB.spiralCuts(k, HOME), m31: yield* PB.spiralCuts(k, M31),
      clouds: [yield* cloud(520, -R * .47, R * .1, -R * 1.21, 42, 21), yield* cloud(240, -R * .13, R * .06, -R * 1.35, 24, 22)], moons: [yield* moon(260, 250, 190, 26, 31), yield* moon(420, -330, -330, 44, 32)] };
  },
  build(k, scene, cut) {
    const { sky, V, T, lerp, ss } = k;
    /* midnight, with a few far galaxies as specks */
    scene.add(sky({ stops: [[0, '#0e1430'], [1, '#0e1430']], grain: .8, decl: PB.RAY, surf: `
      vec3 d=ray(); float el=d.y; col=mix(vec3(.13,.19,.36),vec3(.045,.062,.145),smoothstep(-.42,.10,el+(n2(uv*vec2(4.,40.))-.5)*.06));
      vec2 g=vec2(atan(d.x,-d.z),el)*22., c=floor(g), f=fract(g)-.5; float a=h21(c+3.)*3.1, z=.018+.05*pow(h21(c+7.),4.); f-=(vec2(h21(c),h21(c+1.7))-.5)*.7; f=vec2(f.x*cos(a)+f.y*sin(a),(f.y*cos(a)-f.x*sin(a))*2.6);
      col=mix(col,mix(vec3(.95,.86,.68),vec3(.86,.55,.48),step(.8,h21(c+4.))),aastep(-z,-length(f))*step(.45,h21(c+9.)));` }));
    /* the road: behind, it curls round and dives as a thread to the place the ride began; ahead, it runs out into the dark */
    const uBack = { value: V(-1, 0, -1) }, uFore = { value: V(2300, 60, -1900) };
    scene.add(k.paperRoad({ w: 1.5, len: 5000, seg: 1100, mat: { line: .7, uniforms: { uBack, uFore }, vdecl: PB.CURVE, vert: `
      vec3 c=road(uv.x), sd=roadSide(uv.x); float far=distance(cameraPosition,c), hw=max(.75/(1.+max(uv.x-24.,0.)*.03),far*2.*uPx/(projectionMatrix[1][1]*uRes.y)*.55);
      p=c+sd*hw*(min(uv.y,1.)*2.-1.)-vec3(0.,uv.y>1.?.05:0.,0.); n=vec3(0.,1.,0.);` }, surf: 'S.line*=sat(1.6-vD*.012);' }));

    const { R, barA } = HOME, home = spiral(k, HOME, cut.home), m31 = spiral(k, M31, cut.m31); for (const c of cut.clouds) home.add(PB.chips(k, c, { min: .45 })); for (const c of cut.moons) m31.add(PB.chips(k, c, { min: .5 })); scene.add(home, m31);
    /* almost every star the naked eye can pick out: 3,000 light years round the Sun, which is 26,700 from the centre. The disc is 50,000 in radius */
    const sun = barA + .49, at = V(Math.cos(sun) * R * .534, R * .012, -Math.sin(sun) * R * .534), ring = [], ix = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * k.TAU; ring.push(Math.cos(a), -1, -Math.sin(a), Math.cos(a), 1, -Math.sin(a)); if (i < 48) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(ring, 3)); rg.setIndex(ix); rg.computeVertexNormals();
    home.add(k.mesh(rg, k.ink({ color: '#ff5a3c', line: 0, emit: 1, fog: 0, grain: 0, side: T.DoubleSide, surf: 'S.col=mix(S.col,vec3(.05,.07,.16),step(.62,abs(vP.y)));', vert: `float far=distance(cameraPosition,org), t=far*2.*uPx/(projectionMatrix[1][1]*uRes.y); p=vec3(p.x,0.,p.z)*(${(R * .06).toFixed(2)}+p.y*t*2.9);` }), at.x, at.y, at.z));

    /* put o where the shot has it at that place in the print; whoever drags the camera then sees it stand still */
    const put = (o, path, p, asp, slim) => {
      const at = i => lerp(PB.space.keys(p, path[0][i]), PB.space.keys(p, path[1][i]), slim), c = shot(p, asp), { FOV } = PB.space;
      o.position.set((at(0) - .5 - c.at[0] * Math.min(1, asp / 1.5)) * asp * FOV, (at(1) - .5 - c.at[1]) * FOV, -1).applyAxisAngle(X, -c.pitch * Math.PI / 180).applyAxisAngle(Y, c.yaw * Math.PI / 180).setLength(Math.exp(at(2)));
    };
    const tip = (o, x, y, z) => o.quaternion.setFromEuler(new T.Euler(x, y, z, 'YXZ'));
    const six = V(6, 0, 0), X = V(1, 0, 0), Y = V(0, 1, 0);
    return { update(f, p) {
      /* home sinks behind, turned so that its bar points away from the rider and the Sun's place is in view */
      const slim = 1 - ss(.8, 1.7, f.asp); put(home, PATH.home, p, f.asp, slim); tip(home, .42, .5, -.12); home.rotateY(-.9 - .3 * slim);
      home.updateMatrix(); uBack.value.copy(at).applyMatrix4(home.matrix).add(six);
      m31.visible = p > .4; put(m31, PATH.m31, p, f.asp, slim); tip(m31, .30 + .34 * slim * (1 - ss(.6, .85, p)), -.2, .62);   // high up in a tall print it would be seen edge on
    } };
  }
});
})();
