/* Station 5. The Moon: 384,400 km. No air, so no haze, no wind and no soft edges:
   bone dust, black sky, long shadows, dust that flies in clean parabolas, and home
   hanging over the road, half lit. */
(() => {
const SUN = [-.86, .25, .30], ss = PB.kit.ss;
/* a skip, one great leap with the wings out, a skip: [seconds after arriving, seconds in flight, wings], over again every ROUND.
   At 1.62 m/s2 a hop of T seconds is T * T / 4.94 metres high */
const HOPS = [[3.3, 1.1, 0], [6.3, 2.5, 1], [11.9, 1.2, 0]], ROUND = 14;
/* how far the view has swung round behind her: all the way for the leap, half way back after it */
const swing = p => ss(.10, .34, p) * (1 - .5 * ss(.50, 1.1, p));
const V3 = a => `vec3(${a.map(x => x.toFixed(4)).join()})`;

/* The ground. Craters live one to a cell, at several scales, so each point needs only one
   lookup per scale. dig() adds height, slope and the shadow its rim throws into it */
const GROUND = `uniform float uLs; const vec3 SUN=${V3(SUN)};
void bowl(vec2 d,float R,inout float h,inout vec2 g,inout float sh,inout float q0){
  float q=length(d); if(q>2.)return; vec2 u=d/max(q,1e-3); float rim=.055,dep=.30,p;
  if(q<1.){float f=max(q,.42);p=rim+dep*(f*f-1.);g+=q>.42?2.*dep*q*u:vec2(0.);q0=q;}
  else{float t=max(0.,(1.6-q)/.6);p=rim*t*t;g-=2.*rim*t/.6*u;q0=min(q0,q);}
  h+=p*R; vec2 l=normalize(SUN.xz); float te=SUN.y/length(SUN.xz),bb=dot(d,l),k=1.-(q*q-bb*bb);
  if(k>0.){float r=sqrt(k),t=q<1.?-bb+r:-bb-r; if(t>0.&&rim-p>t*te)sh=1.;}
}
void dig(vec2 w,float c,float s,float keep,inout float h,inout vec2 g,inout float sh,inout float q0){
  float j=floor(w.y/c),o=h11(j*1.7+s)*c,i=floor((w.x+o)/c),a=h21(vec2(i,j)+s); if(a>keep)return;
  float b=h21(vec2(j,i)+s*2.),e=h21(vec2(i+5.,j-3.)+s),R=c*(.08+.15*b*b); vec2 m=vec2((i+.5+(e-.5)*.2)*c-o,(j+.5+(b-.5)*.2)*c);
  if(abs(m.y)-1.6*R>1.05)bowl((w-m)/R,R,h,g,sh,q0);
}
/* the great craters, set by hand, then two sizes of ordinary ones */
void craters(vec2 w,inout float h,inout vec2 g,inout float sh,inout float q){
  vec2 a=w-vec2(17.,-15.5),b=w-vec2(118.,-13.),c=w-vec2(66.,-46.); float da=length(a),db=length(b),dc=length(c);
  if(da<13.)bowl(a/7.4,7.4,h,g,sh,q); else if(db<9.)bowl(b/5.2,5.2,h,g,sh,q); else if(dc<25.)bowl(c/14.,14.,h,g,sh,q);
  else{dig(w,46.,3.,.6,h,g,sh,q);dig(w,17.,11.,.5,h,g,sh,q);}
}
float land(vec2 w){float h=0.,s=0.,q=9.;vec2 g=vec2(0.);craters(w,h,g,s,q);return h;}
`;

PB.world('moon', {
  light: { dir: SUN, tint: '#f8ece1', shade: '#6a6472' }, fog: { color: '#2a2224', near: 7000, far: 9000 }, shadow: '#2a2428', ink: '#15110f', grain: .8,
  /* seen from low down, so that the head and the wings stand white against the black sky.
     For the leap we drop behind her, on the sunlit side of the wings, and rise with her a little */
  shot: p => { const t = ss(0, 1, p), b = swing(p), up = ss(.30, .41, p) * (1 - ss(.41, .52, p)); return { yaw: -8 - 28 * b, pitch: 2.9, size: 4.4 + .5 * t - .3 * b, wide: 2.9 + .5 * b, fov: 30, at: [-.18 + .03 * t, -.24], ty: .9 + .5 * up }; },
  act: (p, f) => {
    const c = f && f.lt != null ? f.lt % ROUND : 0, h = HOPS.find(q => c >= q[0] && c < q[0] + q[1]), x = h ? (c - h[0]) / h[1] : 0, last = 1 - ss(.94, .97, p), up = 4 * x * (1 - x) * last;
    return { rough: up > 0 ? 0 : .3, air: 0, g: .166, lift: h ? up * h[1] * h[1] / 4.94 : 0, tilt: h ? (h[2] ? .2 : .1) * (1 - 2 * x) * Math.min(1, x * 8, (1 - x) * 8) * last : 0, spread: h && h[2] ? ss(0, .28, x) * (1 - ss(.74, 1, x)) * last : 0, look: p > .56 && p < .80 ? [9, 6.5, -7] : null };
  },
  /* the shapes, a few milliseconds of carving at a time */
  * prep(k) {
    const { floor, tube, merge, M4, V, T, n2, fbm, TAU } = k, made = { rock: {} };
    /* the ground we ride on: rows of a fine sheet, close together near the road */
    const P = (made.sheet = floor(136, 1, 272, 84)).attributes.position; yield; for (let i = 0; i < P.count; i++) { const t = P.getZ(i) + .5; P.setZ(i, 8 - 92 * Math.pow(1 - t, 1.7)); } yield;
    const rock = seed => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), s = .72 + .55 * n2(v.x * 1.7 + seed, v.y * 1.7 + v.z * 2.3 + seed); p.setXYZ(i, v.x * s, v.y * s * .82, v.z * s); } g.computeVertexNormals(); return g; };
    for (const seed of [3, 8, 13, 21]) { made.rock[seed] = rock(seed); yield; }
    const massif = function* (w, d, hgt, seed) { const g = new T.PlaneGeometry(w, d, 72, 26); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w * 2, z = p.getZ(i) / d * 2, e = Math.max(0, 1 - Math.pow(Math.abs(x + .12 * (n2(z * 3 + seed, 1) - .5)), 2.4) - z * z); if (i % 700 === 699) yield; p.setY(i, hgt * Math.pow(e, .72) * (.42 + .95 * fbm(x * 2.1 + seed, z * 1.3 + seed, 3)) - 1); } g.computeVertexNormals(); return g; };
    made.high = yield* massif(380, 200, 58, 2.2); yield; made.long = yield* massif(420, 180, 44, 7.7); yield; made.low = yield* massif(170, 110, 20, 4.1); yield;
    const cyl = (r0, r1, h, n = 12) => new T.CylinderGeometry(r0, r1, h, n), box = (x, y, z) => new T.BoxGeometry(x, y, z), rod = (a, b, r = .03, n = 5) => tube([V(...a), V(...b)], r, { rs: n });
    const grey = '#a89f95', pale = '#e9e2d3', dark = '#57505a', foil = '#a88a5c';
    /* a rover: four wire wheels, two seats, a dish turned towards home */
    const RV = [[box(2.9, .12, .95), { color: grey, id: 1, m: M4(0, .62, 0) }], [box(.75, .3, 1.15), { color: foil, id: 2, m: M4(1.15, .78, 0) }], [box(.7, .42, 1.2), { color: pale, id: 3, m: M4(-1.15, .88, 0) }]];
    for (const x of [-1.15, 1.15]) for (const z of [-.92, .92]) { RV.push([new T.TorusGeometry(.35, .085, 6, 18), { color: grey, id: 4, m: M4(x, .42, z) }], [cyl(.12, .12, .16, 10), { color: dark, id: 5, m: M4(x, .42, z, Math.PI / 2) }]); for (let a = 0; a < 6; a++) RV.push([rod([0, 0, 0], [Math.cos(a * TAU / 6) * .33, Math.sin(a * TAU / 6) * .33, 0], .018, 4), { color: grey, id: 5, m: M4(x, .42, z) }]);
      const F = []; for (let i = 0; i <= 8; i++) { const a = .35 + i / 8 * (Math.PI - .7); F.push(V(x + Math.cos(a) * .52, .42 + Math.sin(a) * .52, z)); } RV.push([tube(F, .05, { rs: 5, squash: 2.6 }), { color: '#c98f55', id: 6 }], [rod([x * .8, .62, z * .5], [x, .42, z], .05), { color: dark, id: 5 }]); }
    for (const z of [-.33, .33]) RV.push([box(.5, .08, .5), { color: pale, id: 7, m: M4(-.12, .92, z) }], [box(.08, .62, .5), { color: pale, id: 8, m: M4(-.42, 1.2, z, 0, 0, .25) }]);
    RV.push([box(.12, .5, .4), { color: dark, id: 9, m: M4(.62, .98, 0, 0, 0, -.3) }], [rod([1.3, .9, .35], [1.3, 2.25, .35], .03), { color: grey, id: 10 }], [new T.SphereGeometry(.62, 16, 5, 0, TAU, 0, .95).scale(1, .55, 1), { color: pale, id: 11, m: M4(1.42, 2.3, .33, .55, 0, 2.0).multiply(M4(0, -.3, 0)) }], [rod([1.3, 2.25, .35], [1.72, 2.45, .18], .02), { color: grey, id: 10 }], [box(.22, .18, .18), { color: dark, id: 12, m: M4(1.42, 1.3, -.35) }], [rod([1.42, .9, -.35], [1.42, 1.25, -.35], .025), { color: grey, id: 10 }]);
    yield;
    /* a descent stage: eight sides, four legs, a ladder nobody has used since */
    const DS = [[cyl(2.15, 2.15, 1.45, 8), { color: foil, id: 1, m: M4(0, 2.35, 0, 0, Math.PI / 8) }], [cyl(1.9, 2.15, .18, 8), { color: pale, id: 2, m: M4(0, 3.16, 0, 0, Math.PI / 8) }], [cyl(2.2, 2.2, .14, 8), { color: dark, id: 3, m: M4(0, 2.42, 0, 0, Math.PI / 8) }], [cyl(.32, .78, 1.0, 16), { color: dark, id: 4, m: M4(0, 1.12, 0) }], [box(.9, .8, .3), { color: pale, id: 5, m: M4(-.4, 2.55, 1.98) }], [cyl(.5, .7, .34, 10), { color: grey, id: 6, m: M4(.2, 3.4, -.1) }]];
    for (let i = 0; i < 4; i++) { const m = M4(0, 0, 0, 0, i * Math.PI / 2 + .5); DS.push([rod([1.9, 2.95, 0], [4.35, .22, 0], .10, 7), { color: pale, id: 7, m }], [rod([2.05, 1.7, .75], [3.6, 1.02, 0], .055), { color: grey, id: 8, m }], [rod([2.05, 1.7, -.75], [3.6, 1.02, 0], .055), { color: grey, id: 8, m }], [cyl(.48, .34, .16, 14), { color: grey, id: 9, m: m.clone().multiply(M4(4.4, .1, 0)) }]); if (!i) for (let j = 0; j < 8; j++) DS.push([box(.05, .05, .52), { color: grey, id: 8, m: m.clone().multiply(M4(2.35 + j * .24, 2.72 - j * .268, 0)) }]); }
    yield; made.rover = merge(RV); yield; made.lander = merge(DS); return made;
  },
  build(k, scene, made) {
    const { ink, sky, mesh, merge, scatter, floor, M4, T, n2, rng } = k;
    const U = { uLs: { value: 0 }, uAir: { value: new T.Vector2(1, 0) }, uHop: { value: new T.Vector2(99, 99) }, uP: { value: 0 }, uTurn: { value: 0 } };

    /* ---- sky: warm black, a thin bokashi, the Earth ---- */
    scene.add(sky({ wobble: .02, uniforms: { uP: U.uP, uTurn: U.uTurn }, decl: 'uniform float uP,uTurn;', surf: `
      col=mix(vec3(.46,.37,.33),vec3(.20,.16,.165),smoothstep(-.02,.07,h+wob)); col=mix(col,vec3(.085,.068,.075),smoothstep(.04,.22,h+wob)); col=mix(col,vec3(.055,.044,.052),smoothstep(.2,1.,h));
      /* it rises off the hills as we ride, and drifts a little when the view swings. In a tall print it is smaller and starts higher, clear of the bill */
      float tall=smoothstep(1.6,1.,asp), R=mix(.18,.155,tall); vec2 e=vec2((q.x-mix(.755,.73,tall)+.045*uTurn)*asp,q.y-mix(mix(.44,.70,tall),mix(.79,.82,tall),smoothstep(.0,.42,uP)))/R; float r=length(e);
      if(r<1.03){
        float on=aastep(-1.,-r); vec3 n=vec3(e,sqrt(max(0.,1.-r*r))), s=normalize(vec3(-.90,.22,.10));
        vec3 t=vec3(n.x*.93+n.y*.37,n.y*.93-n.x*.37,n.z); vec2 w=vec2(atan(t.x,t.z)+uT*.006,asin(clamp(t.y,-1.,1.))), c=w; float st=0.;
        for(int i=0;i<4;i++){float f=float(i); vec2 m=f<.5?vec2(-.55,.42):f<1.5?vec2(-.15,-.45):f<2.5?vec2(-1.0,-.12):vec2(.25,.1); float z=f<.5?.42:f<1.5?.36:.26; vec2 v=w-m; float l=length(v)/z, a=.5+.5*cos(2.*atan(v.y,v.x)*1.+(f<.5||f>2.5?4.4:-4.4)*log(l+.12)+f*2.);
          st+=(smoothstep(.2,.85,a)*.60-.24)*smoothstep(1.2,.5,l)*smoothstep(.05,.12,l); c+=v*.4*exp(-l*l);}
        vec2 g=c*vec2(2.1,5.2)+4.; g+=1.1*(vec2(n2(g*.7),n2(g*.7+9.))-.5); float cl=aastep(.548,fbm(g)+st), ld=aastep(.60,fbm(w*1.2+vec2(3.3,14.)));
        float lit=aastep(.0,dot(n,s)+.07*(n2(vec2(w.y*26.,w.x*4.))-.5));
        vec3 d=mix(vec3(.075,.32,.66),vec3(.80,.72,.55),ld*.92); d=mix(d,vec3(.96,.945,.90),cl); d=mix(d,mix(d,vec3(.55,.75,.90),.75),smoothstep(.90,.99,r)*(1.-cl));
        vec3 nt=mix(vec3(.085,.10,.17),vec3(.12,.14,.22),cl); d=mix(nt,d,lit);
        col=mix(col,d,on); id=mix(id,.52+.13*lit+.09*cl*lit,on); line=on*lit*.15;
      }` }));

    /* ---- the regolith. A fine sheet that really dips into the craters, and a plain beyond it ---- */
    const ground = near => ink({ color: '#d9dad3', shade: '#2b2629', line: .5, grain: .75, uniforms: U, vdecl: GROUND, vert: near ? 'shift.x=-mod(uLs,.5); p.y+=land(vec2(p.x+shift.x+uLs,p.z));' : '', decl: GROUND + 'uniform vec2 uAir;', surf: `
      vec2 w=vec2(vW.x+uLs,vW.z); float h=0.,sh=0.,q=9.,far=1./(1.+vD*.02); vec2 g=vec2(0.);
      craters(w,h,g,sh,q); if(vD<60.)dig(w,6.1,23.,.40-vD*.004,h,g,sh,q); if(vD<26.)dig(w,2.3,31.,.36-vD*.008,h,g,sh,q);
      /* tone: broad flat shapes of older and younger dust, paler and quieter far away */
      float t=n2(w*vec2(.045,.13))*.65+n2(w*vec2(.22,.6)+5.)*.35; S.col=mix(S.col,vec3(.735,.735,.715),aastep(.54,t)); S.col=mix(S.col,vec3(.915,.925,.905),aastep(.68,n2(w*vec2(.09,.32)+31.)));
      
      /* and darker in broad steps away from the road: she is the palest thing here */
      float dz=-w.y+5.*(n2(vec2(w.x*.05,w.y*.3))-.5)+1.2*(n2(vec2(w.x*.3,w.y*.7+4.))-.5), dim=1.-.20*aastep(3.4,dz)-.20*aastep(8.5,dz)-.17*aastep(21.,dz)-.08*smoothstep(40.,400.,vD); S.col*=mix(vec3(.88,.84,.85),vec3(1.),dim)*dim;
      S.id=.41; if(q<1.){S.id=.58;} S.line=.6*sat(1.3-vD*.013)*step(.75,q)*step(q,1.35);
      /* pebbles and pin-prick pits */
      if(vD<30.){vec2 c=w*vec2(3.2,3.2),i=floor(c),f=fract(c)-.5-(vec2(h21(i+3.),h21(i+8.))-.5)*.6;float a=h21(i);if(a<.20){float l=length(f)/(.05+.10*h21(i+1.));if(l<1.){S.col=vec3(.42,.37,.36);if(f.x<-.01)S.col=vec3(.95,.92,.85);}}}
      /* a rover went this way, over there and back. She crosses its track in the middle of her leap */
      float rx=.63*(w.x-(50.5-1.23*w.y+5.*sin(w.y*.07))), tr=min(abs(rx-.95),abs(rx+.95)); if(tr<.15&&vD<90.){S.id=.66;S.line=.35*sat(1.4-vD*.03);float ch=abs(fract((w.y+tr*1.2)*3.2)-.5);S.col=ch<.2?vec3(.44,.39,.38):vec3(.70,.65,.58);sh*=0.;g*=0.;}
      /* and someone on foot */
      float zi=floor(w.y/.62),sd=mod(zi,2.)*2.-1.,zc=(zi+.5)*.62; vec2 b=vec2(w.x-(74.+.22*(-zc)+2.4*sin(zc*.16))-sd*.15,w.y-zc); float bt=length(b/vec2(.085,.20)); if(bt<1.&&vD<60.&&abs(w.y)<40.){S.id=.73;S.line=.4*sat(1.3-vD*.03);S.col=abs(fract(b.y*13.)-.5)<.22?vec3(.36,.32,.33):vec3(.60,.55,.50);}
      /* our own single track, pressed in behind the back wheel, missing where she was off the ground. Seen too flat for its tread it is one mid grey */
      float az=abs(w.y+.012*sin(w.x*.9)), air=step(uAir.x,w.x)*step(w.x,uAir.y); if(vW.x<-.46&&az<.062&&air<.5){float c=abs(fract(w.x*7.5+az*13.)-.5);float low=smoothstep(.012,.03,fwidth(w.y));S.id=.80;S.line=.85*sat(1.3-vD*.02)*(1.-low);S.col=mix(az>.044?vec3(.95,.92,.84):(c<.24?vec3(.27,.235,.25):vec3(.50,.45,.43)),vec3(.60,.56,.53),low);sh=0.;}
      N=normalize(vec3(-g.x,1.,-g.y)); nl=dot(N,L); if(sh>.5)nl=-1.; S.th=.035; if(nl>L.y+.10)S.col=vec3(.985,.975,.94)*mix(1.,dim,.75);` });
    scene.add(mesh(made.sheet, ground(1)), mesh(merge([[floor(9000, 6000), { m: M4(0, 0, -3083.9) }], [floor(3000, 92), { m: M4(1567.5, 0, -38) }], [floor(3000, 92), { m: M4(-1567.5, 0, -38) }], [floor(9000, 3000), { m: M4(0, 0, 1508) }]]), ground(0)));

    /* everything standing on the ground scrolls with the metres ridden since we landed */
    const land = new T.Group(); scene.add(land);
    /* a thing and the hard shadow it throws: the same shape, laid flat along the light */
    const flat = `float t=max(0.,w.y-land(vec2(org.x+shift.x+uLs,org.z)))/SUN.y; w.xz-=SUN.xz*t; w.y=land(vec2(w.x+uLs,w.z))+.03+.0006*length(w.xz);`;
    const shade = (g, n, place, seed, wrap, far) => land.add(scatter(g, ink({ color: '#2b2629', emit: 1, line: 0, id: .413, ids: 1, grain: .4, wrap, side: T.DoubleSide, uniforms: { uLs: U.uLs }, vdecl: GROUND, vert: far ? '' : 'shift.y=land(vec2(org.x+shift.x+uLs,org.z));', vertw: far ? 'float t=max(0.,w.y)/SUN.y; w.xz-=SUN.xz*t; w.y=.4;' : flat }), n, place, seed));
    const stand = o => ({ uniforms: { uLs: U.uLs }, vdecl: GROUND, vert: 'shift.y=land(vec2(org.x+shift.x+uLs,org.z));', ...o });

    /* ---- boulders, chipped flat ---- */
    const stones = (seed, n, wrap, z0, z1, big) => { const g = made.rock[seed], c = rng(seed + 50), at = Array.from({ length: Math.ceil(n / 7) }, () => [(c() - .5) * wrap, z0 + (z1 - z0) * Math.pow(c(), 1.4)]), place = (i, r) => {      /* one big stone with its chips round it */
        const q = at[i / 7 | 0], lead = i % 7 === 0, s = big * (lead ? .45 + .55 * r() * r() : .07 + .2 * Math.pow(r(), 2)), z = q[1] + (lead ? 0 : (r() - .5) * big * 3), zz = z0 < 0 ? Math.min(z, -1.5 - s * 1.2) : Math.max(z, 1.7 + s * 1.5); return M4(q[0] + (lead ? 0 : (r() - .5) * big * 8), s * .32, zz, r() * 6, r() * 6, r() * 6, [s * (1 + r() * .5), s, s]); };
      land.add(scatter(g, ink(stand({ color: '#cac8bd', shade: '#2b2629', line: .75, wrap, cut: .25, cutF: 5, surf: 'S.line*=sat(1.3-vD*.008);if(nl>.72)S.col=vec3(.955,.935,.885);' })), n, place, seed)); shade(g, n, place, seed, wrap); };
    stones(3, 35, 130, -6, -34, 1.3); stones(8, 42, 130, -2, -9, .38); stones(13, 21, 130, 1.8, 4.2, .20); stones(21, 28, 420, -45, -150, 2.0);

    /* ---- mountains: old, round, bare, dark as the seas of the Moon are, with the sun along their crests ---- */
    const range = (g, list, wrap, line) => { const place = i => { const [x, z, s = 1, ry = 0] = list[i]; return M4(x, 0, z, 0, ry, 0, [s, s * .28, s]); };
      land.add(scatter(g, ink({ color: '#7b736e', shade: '#1d191c', line, th: .20, cut: .26, cutF: .8, wrap, surf: `if(nl>.66+.12*(n2(vP.xz*.10)-.5))S.col=vec3(.66,.62,.58);else if(nl<.30+.10*(n2(vP.xz*.08+vP.y*.2)-.5))S.col=vec3(.34,.31,.30);` }), list.length, place)); shade(g, list.length, place, 1, wrap, 1); };
    range(made.high, [[-250, -560, 1], [420, -620, .9, .3]], 1500, .5); range(made.long, [[70, -760, 1.1], [-560, -700, 1.2]], 1500, .4); range(made.low, [[190, -330, 1, .2], [-60, -300, .7, 1], [-390, -380, 1.1]], 1500, .5);

    /* ---- left behind by earlier visitors. The rover stands at the end of its track, clear of her until she is down again ---- */
    const kit = (g, x, z, ry, s) => { const place = () => M4(x, 0, z, 0, ry, 0, s); land.add(scatter(g, ink(stand({ aid: 1, vcol: 1, line: .7, wrap: 420, cut: .2, cutF: 12, surf: 'S.line*=sat(1.4-vD*.008);if(S.hasShade<.5){S.shade=S.col*vec3(.24,.21,.25);S.hasShade=1.;}' })), 1, place)); shade(g, 1, place, 1, 420); };
    kit(made.rover, 69, -17, 2.5, 1.15); kit(made.lander, 162, -62, .35, 1.2);

    /* ---- dust off the back wheel: nested parabolas, no billow ---- */
    const grit = (o, low) => scatter(new T.PlaneGeometry(1, 1), ink({ emit: 1, line: 0, grain: .2, uniforms: { uLs: U.uLs, uHop: U.uHop }, vdecl: `uniform float uLs; uniform vec2 uHop; const vec3 SUN=${V3(SUN)};`, vary: 'float vS', vert: `
      float j=mod(inst,9.), row=floor(j/3.), side=mod(j,3.)-1., a=h11(inst*1.3+.7), e=h11(inst*2.9+3.), vy=.80+.55*row+.05*e, T=2.*vy/1.62, t=fract(uLs/5.53/T+a)*T; vS=e;
      vec3 o=vec3(-.52-(1.0+.45*row+.05*a)*t*1.25,.03+vy*t-.81*t*t,(side*.22+(e-.5)*.03)*t); float s=(.018+.026*e*e+.012*(1.-t/T)); if(t<uHop.x&&t>uHop.y)s=0.;      /* thrown only while the wheel was down */
      vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); p=(R*position.x+Y*position.y)*s;
      ${low ? 'o.xz-=SUN.xz*o.y/SUN.y; o.y=.012; p=vec3(position.x,0.,-position.y)*s*1.1;' : ''} shift=o-org;`, surf: 'vec2 a=vUv-.5; if(length(a)>.34+.16*n2(a*6.+vS*50.))discard;', ...o }), 720, () => M4());
    scene.add(grit({ color: '#fbf6ea' }), grit({ color: '#6b625e' }, 1));

    let air = false, up = -99, down = -99;
    return { update(f, p) {
      U.uLs.value = f.ls; U.uP.value = p; U.uTurn.value = swing(p); land.position.x = f.s - f.ls;
      /* remember when and where the wheel left the ground, and came back: no dust and no track in between */
      const x = f.ls - .46; if (f.lift > .01) { if (!air) { U.uAir.value.x = x; up = f.t; } air = true; U.uAir.value.y = x; down = f.t; } else air = false;
      if (x < U.uAir.value.x) U.uAir.value.set(1, 0); if (f.t < up) up = down = -99; U.uHop.value.set(f.t - up, f.t - down);
    } };
  }
});
})();
