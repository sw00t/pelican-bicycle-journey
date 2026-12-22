/* Station 11. The cosmic web, a billion light years wide. Every dot is a galaxy. */
(() => {
const PB = window.PB, L = 180, TOP = 34, LOW = -28, FAR = -74, NEAR = 10, ROOM = 15.5;   // the block of foam: L long and periodic along the ride; ROOM is the least distance between the middles of two voids

/* where the great clusters stand: [x, y, z, mass]. x is metres of riding since this station began, and 3 more */
const GREAT = [[33, 6.4, -20, 1], [74, 6, -23, .85], [104, 6.6, -19, 1], [150, 4, -30, .8]];
const HALF = 46;   // the road: metres of it in view each way

const hyp = Math.hypot, wrap = x => x - Math.round(x / L) * L;

/* The web is a foam. Scatter the middles of the voids; every place that is equally far from three of them lies on a
   filament, equally far from four is a cluster. Yields now and then, so that a phone can do it between frames.
   Returns the filaments: two ends { p, id } each named after its four voids, and the three voids it runs between */
const foam = function* (k) {
  const r = k.rng(12), S = [], E = [];
  /* the ride goes through the middle of its own row of rooms */
  for (let i = 0; i < 9; i++) S.push([(i + .3 * r()) * L / 9, 3 + 3 * r(), -2 - 3 * r()]);
  for (let i = 0; i < 4000; i++) { const x = r() * L, y = k.lerp(LOW - 8, TOP + 8, r()), z = k.lerp(FAR - 8, NEAR + 8, r()); if (S.every(q => wrap(x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2 > ROOM * ROOM)) S.push([x, y, z]); if (i % 300 === 0) yield; }
  for (let i = 0; i < S.length; i++) {
    /* the neighbours of void i, as offsets from it, nearest first */
    const c = S[i], N = []; S.forEach((q, j) => { const x = wrap(q[0] - c[0]), y = q[1] - c[1], z = q[2] - c[2], d = x * x + y * y + z * z; if (j !== i && d < 1500) N.push([x, y, z, d / 2, j]); }); N.sort((a, b) => a[3] - b[3]); N.length = Math.min(N.length, 30);
    for (const A of N) if (A[4] > i) for (const B of N) if (B[4] > A[4]) {
      /* the line o + t n that is equally far from i, A and B, cut short wherever another void comes nearer */
      const x = A[1] * B[2] - A[2] * B[1], y = A[2] * B[0] - A[0] * B[2], z = A[0] * B[1] - A[1] * B[0], m = x * x + y * y + z * z; if (m < 1) continue;
      const ux = A[3] * B[0] - B[3] * A[0], uy = A[3] * B[1] - B[3] * A[1], uz = A[3] * B[2] - B[3] * A[2], ox = (uy * z - uz * y) / m, oy = (uz * x - ux * z) / m, oz = (ux * y - uy * x) / m; let t0 = -9, t1 = 9, a = -1, b = -1;
      for (const M of N) if (M !== A && M !== B) { const s = x * M[0] + y * M[1] + z * M[2], t = (M[3] - ox * M[0] - oy * M[1] - oz * M[2]) / s; if (s > 0) { if (t < t1) { t1 = t; b = M[4]; } } else if (t > t0) { t0 = t; a = M[4]; } if (t0 >= t1) break; }
      if (t0 >= t1 || a < 0 || b < 0) continue;
      const end = (t, e) => ({ p: [c[0] + ox + t * x, c[1] + oy + t * y, c[2] + oz + t * z], id: [i, A[4], B[4], e].sort((p, q) => p - q).join() }), P = end(t0, a), Q = end(t1, b), out = ({ p }) => p[1] < LOW || p[1] > TOP || p[2] < FAR || p[2] > NEAR;
      /* on the viewer's side only what runs below the road stays: the rest would cross the rider */
      if ((!out(P) || !out(Q)) && !(P.p[2] + Q.p[2] > 2 && Math.max(P.p[1], Q.p[1]) > 1.4)) E.push([P, Q, [i, A[4], B[4]]]);
    }
    if (i % 5 === 0) yield;
  }
  return E;
};

/* nothing hangs straight: a slow swell that repeats every L metres */
const W1 = Math.PI * 2 / L, bend = ([x, y, z]) => { const a = x * W1 * 5, b = x * W1 * 12; return [x + 1.6 * Math.sin(y * .21 + z * .13) + .5 * Math.sin(b + z * .5), y + 1.7 * Math.sin(a + z * .17 + 1) + .5 * Math.sin(b + y * .45 + 2), z + 1.6 * Math.sin(a + y * .19 + 4)]; };
/* and nothing comes within 3 m of the line of the ride, nor between it and the eye: there it goes over or under */
const part = ([x, y, z]) => { let v = y - 1.4; const s = Math.pow((v * v + z * z) ** 2 + 81, .25) / (hyp(v, z) + 1e-6), n = PB.kit.ss(-.5, 2.5, z * s); v *= s; z *= s; v = PB.kit.lerp(v, (v < 0 ? -1 : 1) * Math.pow(v ** 4 + 180, .25), n); return [x, 1.4 + v, z]; };

/* Draws a filament as a band that always faces the viewer. The band is only a place to print: the surf below fills it
   with strokes that run along it. curve(t) gives its points, width(t) its half width. A rail does not scroll by: it follows
   the road's bends, and only its strokes run */
const loom = k => {
  const pos = [], T = [], Q = [], R = [], ix = [], r = k.rng(77);
  const cord = (curve, seg, width, rail = 0) => {
    const P = [], seed = Math.floor(r() * 997), at = pos.length / 3; let u = 0; for (let i = 0; i <= seg; i++) P.push(curve(i / seg));
    for (let i = 0; i <= seg; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(seg, i + 1)], p = P[i], l = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + 1e-6; if (i) u += hyp(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]);
      for (const e of [-1, 1]) { pos.push(...p); T.push((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l, width(i / seg)); Q.push(e, u, seed, P[0][0]); R.push(rail); }
      if (i < seg) { const q = at + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  };
  return { cord, done: () => ({ pos: new Float32Array(pos), T: new Float32Array(T), Q: new Float32Array(Q), R: new Float32Array(R), ix: new Uint32Array(ix) }) };
};

/* strokes in lanes. y counts lanes, u metres along; lw is a lane's width, len a stroke's length, d how full it is. Returns the ink cover, and leaves a number for the stroke in hs */
const STROKES = `uniform mat4 projectionMatrix; float hs;
  const vec3 PAPER=vec3(.985,.955,.90);
  float strokes(float y,float u,float lw,float len,float d,float seed,float px){
    float j=floor(y), fy=y-j-.5, x=u/len+h11(j+seed)*17., i=floor(x), fx=x-i-.5, h=h21(vec2(i+seed*3.1,j)), a=mix(.10,.62,smoothstep(.3,.85,fract(h*7.3)+d*.5)), b=.5*clamp((d-h*.72)*1.7,0.,1.16); hs=fract(h*31.7);
    if(b<.10) return 0.; float q=.5*px/lw; b=max(b,min(.5,q*2.));      /* never thinner than two pixels: a finer line would only flicker */
     return smoothstep(-q,q,b*(1.-pow(abs(fx/a),3.))-abs(fy)); }
  /* the finest lane this distance can hold, in steps of two so that nothing crawls */
  float finest(float px){return .03*exp2(max(0.,ceil(log2(px*4./.03))));}
  /* indigo close by, paler with every room between */
  vec3 depth(float z){vec3 c=mix(vec3(.085,.105,.27),vec3(.23,.29,.50),smoothstep(12.,36.,z)); c=mix(c,vec3(.53,.58,.73),smoothstep(30.,58.,z)); return mix(c,vec3(.80,.81,.88),smoothstep(54.,92.,z));}
  /* 1 close round the rider, where the paper is left almost bare */
  float spare(){vec4 r=projectionMatrix*viewMatrix*vec4(.02,1.04,0.,1.); vec2 a=(gl_FragCoord.xy/uRes*2.-1.-r.xy/r.w)*r.w/vec2(projectionMatrix[0][0],projectionMatrix[1][1]); return smoothstep(1.85,.92,length(a*vec2(.86,.92)));}`;

PB.world('web', {
  light: { dir: [.25, .55, -.8], tint: '#ffffff', shade: '#7f86b4', shadowDir: [-.2, .95, .2] }, fog: { color: '#d3d1dd', near: 10, far: 74 }, shadow: '#d3cbd2', ink: '#1f2547', grain: .8,
  shot: (p, asp) => { const s = PB.kit.ss, l = PB.kit.lerp; return { yaw: l(-26, 22, s(0, 1, p)), pitch: l(4, 12, s(.1, .9, p)), size: l(3.7, 4.9, s(.05, .75, p)), at: [l(-.2, .12, s(0, 1, p)), l(-.14, -.2, s(0, .6, p))] }; },
  /* she keeps her head in profile as the camera comes round, and lifts it when the greatest of the clusters goes over */
  act: p => { const { lerp, ss } = PB.kit; return { rough: .04, air: .15, g: 0, look: [6, lerp(1.7, 4.4, ss(.45, .72, p)), lerp(.8, -2.4, ss(0, 1, p))] }; },

  *prep(k) {
    const { lerp, ss } = k, E = yield* foam(k), r = k.rng(31), nodes = new Map(), weave = loom(k);
    /* every cluster gets a mass: most are small, and those near a great one are drawn up with it */
    for (const [P, Q] of E) for (const n of [P, Q]) if (!nodes.has(n.id)) nodes.set(n.id, { p: n.p, m: .55 * r() ** 3 });
    const all = [...nodes.values()], far = (a, b) => hyp(wrap(a[0] - b[0]), a[1] - b[1], a[2] - b[2]);
    for (const [x, y, z, m] of GREAT) { const n = all.reduce((a, b) => far(a.p, [x, y, z]) < far(b.p, [x, y, z]) ? a : b); n.p = [x, y, z]; n.great = 1; for (const q of all) q.m = Math.max(q.m, m * .62 * Math.exp(-((far(q.p, n.p) / 13) ** 2))); n.m = m; } yield;
    /* the filaments: thin in the middle, flaring into the clusters at both ends */
    const near = (a, q) => [a[0] + wrap(q[0] - a[0]), q[1], q[2]], line = (a, b) => t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const flare = (len, a, b, mid) => t => { const g = (m, d) => (.03 + .55 * m * m) * Math.exp(-d * len / (.7 + 2.4 * m)); return mid + g(a, t) + g(b, 1 - t); };
    const edges = E.map(([P, Q, v]) => { const a = nodes.get(P.id), b = nodes.get(Q.id), p = near(P.p, a.p), q = near(p, b.p); return { a, b, v, f: line(p, q), len: hyp(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }; });
    yield; let i = 0; const steps = (len, z) => Math.max(3, Math.min(24, Math.round(len / (z > -36 ? .9 : 1.8))));
    for (const { a, b, f, len } of edges) { weave.cord(t => part(bend(f(t))), steps(len, a.p[2]), flare(len, a.m, b.m, .045 + .16 * Math.sqrt(a.m * b.m) + .09 * r() ** 3)); if (++i % 30 === 0) yield; }
    /* lace: across most of the walls between two rooms, fine threads slung from one side to another */
    const walls = new Map(); for (const e of edges) for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) { const n = e.v[a] + ',' + e.v[b]; walls.has(n) ? walls.get(n).push(e) : walls.set(n, [e]); } yield;
    for (const w of walls.values()) if (w.length > 3 && r() < .6) for (let j = 0; j < w.length; j++) {
      const a = w[j], b = w[(j + 2) % w.length], p = a.f(.2 + .6 * r()), q = near(p, b.f(.2 + .6 * r())), len = hyp(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (len > 16 || len < 4 || p[2] > -9 || q[2] > -9) continue;
      const m = near(p, w[(j + 1) % w.length].f(.5)), g = -(.2 + .35 * r()) * Math.min(1, len / hyp(m[0] - p[0], m[1] - p[1], m[2] - p[2]));
      weave.cord(t => { const c = 4 * t * (1 - t) * g; return part(bend([lerp(p[0], q[0], t) + c * (m[0] - p[0]), lerp(p[1], q[1], t) + c * (m[1] - p[1]), lerp(p[2], q[2], t) + c * (m[2] - p[2])])); }, steps(len, p[2]), t => .022 + .07 * Math.exp(-t * len / .8) + .07 * Math.exp((t - 1) * len / .8));
      if (++i % 30 === 0) yield; }
    /* two cords carry the road */
    for (const e of [-1, 1]) weave.cord(t => [(t * 2 - 1) * HALF, -.17, e * .80], 120, t => .05 + .07 * ss(HALF, 16, Math.abs(t * 2 - 1) * HALF), 1);
    /* stars: a burst at every cluster worth the name */
    const star = all.filter(n => n.m > .10).map(n => [...part(bend(n.p)), n.m, n.great ? 1 : 0]);
    return { web: weave.done(), star };
  },

  build(k, scene, { web, star }) {
    const { sky, V, T, ink, mesh } = k;
    /* bare paper, and beyond the last strands more rooms, each with a tint of its own, too pale to touch */
    scene.add(sky({ grain: .35, stops: [[-1, '#fdf8ee'], [0, '#fcf5e8'], [.55, '#f8eedd'], [1, '#e9e3e2']], decl: PB.RAY + `
      /* x: ink of a net of cells, thin in the middle of each thread and thick at the joints; y: a number for the cell */
      vec2 lace(vec2 p){p+=vec2(n2(p*1.3),n2(p*1.3+9.))*.7;vec2 i=floor(p),f=p-i;float a=9.,b=9.,c3=9.,id=0.;for(int j=0;j<9;j++){vec2 g=vec2(float(j%3)-1.,float(j/3)-1.),c=g+vec2(h21(i+g),h21(i+g+31.7))-f;float d=length(c);if(d<a){c3=b;b=a;a=d;id=h21(i+g+5.);}else if(d<b){c3=b;b=d;}else if(d<c3)c3=d;}return vec2(b-a-.07*smoothstep(.30,.0,c3-a),id);}`, surf: `
      vec3 d=ray(); vec2 g=vec2(atan(d.x,-d.z),d.y), n=lace(g*9.), m=lace(g*21.+4.); float t=n2(g*430.)-.5;
      col*=mix(vec3(1.),n.y<.33?vec3(.965,.962,.985):n.y<.6?vec3(1.,.972,.955):vec3(1.),.9);
      col=mix(col,vec3(.905,.895,.92),aastep(-.030,-m.x+t*.10)); col=mix(col,vec3(.845,.845,.905),aastep(-.028,-n.x+t*.09));` }));

    const uBack = { value: V(-60, -6, -34) }, uFore = { value: V(70, 6, -60) }, foam = new T.Group(); scene.add(foam);
    const geo = (o, ix) => { const g = new T.BufferGeometry(); for (const n in o) g.setAttribute(n, new T.BufferAttribute(...o[n])); g.setIndex(ix); return g; };
    foam.add(mesh(geo({ position: [web.pos, 3], aT: [web.T, 4], aQ: [web.Q, 4], aR: [web.R, 1] }, new T.BufferAttribute(web.ix, 1)), ink({ line: 0, emit: 1, fog: 0, grain: .5, side: T.DoubleSide, uniforms: { uBack, uFore }, vary: 'vec4 vQ; float vR', decl: STROKES,
      vdecl: 'in vec4 aT,aQ; in float aR;' + PB.CURVE, vert: `
      vec3 c=(M*vec4(p,1.)).xyz, d=aT.xyz; float x0=aQ.w+M[3].x-uS, rail=aR; c.x+=mod(x0+${L / 2}.,${L}.)-${L / 2}.-x0-uS;
      if(rail>.5){c=road(p.x)+roadSide(p.x)*p.z*smoothstep(${HALF - 2}.,14.,abs(p.x))+vec3(0.,p.y,0.); d=roadDir(p.x);}
      vec3 e=cameraPosition-c; float far=length(e), px=far*2.*uPx/(projectionMatrix[1][1]*uRes.y), hw=max(aT.w*smoothstep(${L / 2}.,${L / 2 - 8}.,abs(c.x)),px*.55); vec3 sd=normalize(cross(d,e)+1e-5);
      float W=hw*2.6+.32*(1.-rail); vQ=vec4(aQ.x*W/hw,aQ.y+uS*rail,aQ.z,hw); vR=rail; shift=c+sd*aQ.x*W-org; p=vec3(0.);`, surf: `
      float hw=vQ.w, y=vQ.x, u=vQ.y, seed=vQ.z, px=vD*2.*uPx/(projectionMatrix[1][1]*uRes.y), g=finest(px); y+=.4*(n2(vec2(u*.55,seed*3.7))-.5)*2.; float open=spare(), bare=.96*open*(1.-vR); bare=sat(bare+(n2(vec2(y*7.+seed,u*.35))-.5)*1.1*min(1.,bare*4.)); float a=abs(y)*(1.+2.5*bare);   /* towards the rider a cord thins out and frays */
     
      float d=a<1.?mix(1.16,.72,a*a):.70*exp(-(a-1.)*1.25); d+=(n2(vec2(u*.8,seed+y*.7))-.5)*.5; d*=1.-bare; if(vR>.5) d+=(n2(vec2(u*.35,y*.5+3.))-.5)*.5-max(0.,y-.45)*1.4;
      float N=exp2(floor(max(0.,log2(hw/g))+.5)), c=strokes(y*N,u,hw/N,g*9.,d,seed,px); if(vR>.5){float qc=.5*px/hw,s=smoothstep(-qc,qc,.62-abs(y)); hs=mix(hs,.4,s); c=max(c,s);}      /* the road's own cords have a solid core, loose strokes only along the edge */
      /* and loose dots round about, one galaxy each */
      float G=g*1.8, q=.5*px/G; vec2 s=vec2(y*hw,u)/G; s.x+=n2(vec2(s.y*.4,seed))*2.; s.y+=h11(floor(s.x))*7.; vec2 i=floor(s); float h=h21(i+seed*1.7), n=(.5-.42*smoothstep(12.,40.,vD))*(1.-smoothstep(0.,.3,open))*exp(-max(0.,a-1.)*hw/(.09+.5*hw))*(1.-bare);
      float mote=0.; if(h<n&&a>.8) mote=smoothstep(-q,q,.26+.18*fract(h*41.)-length(s-i-.5-(vec2(fract(h*57.),fract(h*91.))-.5)*.45));
      float cov=max(c,mote); if(cov<.1) discard; S.col=mix(depth(vD)*(.9+.25*hs),vec3(.80,.20,.14),step(c,.5)*step(.95,fract(h*17.3))*smoothstep(44.,26.,vD)); S.col=mix(PAPER,S.col,cov);` })));
    /* the clusters: bursts of strokes flying outwards, the great ones red at heart */
    const quad = [], c = [], q = []; star.forEach(([x, y, z, m, g], i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { quad.push(x, y, z); c.push(a, b, m, g); } q.push(...[0, 1, 2, 0, 2, 3].map(e => e + i * 4)); });
    const bursts = geo({ position: [new Float32Array(quad), 3], aS: [new Float32Array(c), 4] }, q), burst = (keep, o) => mesh(bursts, ink({ line: 0, emit: 1, fog: 0, grain: .5, side: T.DoubleSide, vary: 'vec3 vS; vec2 vR', decl: STROKES, vdecl: 'in vec4 aS;', vert: `
      vec3 c=(M*vec4(p,1.)).xyz; c.x+=mod(c.x-uS+${L / 2}.,${L}.)-${L / 2}.-c.x; vec3 e=normalize(cameraPosition-c), sd=normalize(cross(vec3(0.,1.,0.),e)), up=cross(e,sd);
      float R=(.8+3.4*aS.z+2.2*aS.w*aS.z)*smoothstep(${L / 2}.,${L / 2 - 8}.,abs(c.x)); vS=vec3(aS.xy*R,aS.w); vR=vec2(R,position.x); shift=c+(sd*aS.x+up*aS.y)*R+e*(.3+aS.z*(1.+4.*aS.w))-org; p=vec3(0.);`, surf: `
      float r=length(vS.xy)+1e-4, a=atan(vS.y,vS.x)/TAU+.5, R=vR.x, seed=floor(fract(vR.y*.137)*997.), px=vD*2.*uPx/(projectionMatrix[1][1]*uRes.y), g=finest(px*.75);
      float ray=n2(vec2(a*22.+seed,seed))*.6+n2(vec2(a*64.+seed,r*.6))*.4, core=R*.20*(.5+ray), d=r<core?1.3:1.05*exp(-(r-core)/(R*(.07+.34*ray*ray)))-.08; d*=1.-.85*spare()*(1.-.85*vS.z);
      float N=exp2(floor(max(0.,log2(TAU*r/g))+.5)), cv=strokes(a*N,pow(r,.8)*1.2,TAU*r/N,g*7.,d,seed,px); if(cv<.1) discard;
      float red=step(r,core*(.25+.75*hs))*vS.z; S.col=mix(depth(vD)*(.9+.25*hs),mix(vec3(.80,.17,.12),vec3(.93,.34,.20),step(.7,hs)),red); S.col=mix(PAPER,S.col,cv); ${keep}`, ...o }));
    foam.add(burst('', {}));
    /* the red hearts are printed once more on top, so that no nearer cord can cross them */
    const hearts = burst('if(red<.5) discard;', { depthTest: false, depthWrite: false }); hearts.renderOrder = .5; foam.add(hearts);

    /* the road is a filament too: bare paper between two cords, closing to a single thread far off */
    const path = k.paperRoad({ w: 1.5, len: HALF * 2, seg: 160, mat: { color: '#fdf8ee', line: .55, uniforms: { uBack, uFore }, vdecl: PB.CURVE, vert: `float o=.76*smoothstep(${HALF - 2}.,14.,abs(uv.x)); p=road(uv.x)+roadSide(uv.x)*(min(uv.y,1.)*2.-1.)*o-vec3(0.,uv.y>1.?.05:0.,0.); n=vec3(0.,1.,0.);`, surf: 'S.col=uCol; S.line*=smoothstep(40.,12.,vD);' } });
    /* the foam never cuts through the road: whatever meets it passes behind */
    path.material.depthFunc = T.AlwaysDepth; path.renderOrder = 1; scene.add(path);

    /* the foam starts from the same place every time, so that the great clusters come past on cue */
    return { update(f) { foam.position.x = f.s - f.ls - 3; } };
  }
});
})();
