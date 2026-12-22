/* Station 4. The Antipode: 20,004 km, the farthest point on Earth from the pier.
   Dawn there is dusk here, summer there is winter here. A village under snow, and
   then the only way left to go is up: the road peels off the ground as bare paper,
   the village drops away, the clouds go by, and the Earth turns out to be round. */
(() => {
const LEAVE = .40, RIDE = 99.5;                 // p at which the road leaves the ground; metres ridden across the station

/* smooth path through keys [p, a, b, ...], never overshooting */
const track = (K, p) => {
  let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
  const b = K[i], c = K[i + 1], a = K[i - 1], d = K[i + 2], h = c[0] - b[0], t = Math.min(1, Math.max(0, (p - b[0]) / h));
  const slope = (x, y, z, j) => !x || !z || (y[j] - x[j]) * (z[j] - y[j]) <= 0 ? 0 : (z[j] - x[j]) / (z[0] - x[0]);
  return b.slice(1).map((_, n) => { const j = n + 1, m0 = slope(a, b, c, j) * h, m1 = slope(b, c, d, j) * h, t2 = t * t, t3 = t2 * t; return b[j] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + c[j] * (3 * t2 - 2 * t3) + m1 * (t3 - t2); });
};
/* camera. In the village it looks down a little, so that her head stands against the dark river and the lit windows
   pass above it. She lifts off side on; as the village sinks into the blue we come round to the front, close, for the
   wings; then back and away, until she is small above the curve of the Earth.
              p    yaw pitch size fov  at x   at y  ty */
const CAM = [[0, 15, 13, 4.6, 28, -.17, -.28, .86], [.32, 10, 13, 4.9, 28, -.15, -.27, .86], [.43, 13, 15, 5.2, 30, -.12, -.2, .9], [.50, 20, 23, 5.1, 33, -.08, -.10, .95], [.55, 28, 27, 5.0, 36, -.05, -.02, 1], [.655, 43, 22, 3.4, 38, -.07, -.06, 1.12], [.735, 41, 17, 3.6, 38, -.07, -.05, 1.12], [.88, 27, 7, 8.4, 40, -.07, .0, 1], [1, 2, 3, 7.4, 38, -.1, -.03, 1]];
/* the performance:  p  tilt spread */
const ACT = [[0, 0, 0], [.38, 0, 0], [.49, .15, .15], [.63, .2, 1], [.86, .17, 1], [.97, .07, 0], [1, .05, 0]];
/* the ground goes blue; the cloud deck goes by; the haze opens on the Earth */
const BLUE = [.575, .635], DECK = [.70, .80];

/* how far the ground has fallen below the road */
const drop = p => 200 * Math.pow(Math.max(0, p - LEAVE) / .34, 2.9);

const DUSK = { dir: [.78, .42, .42], tint: '#f3f1f4', shade: '#7f8fb4' }, SPACE = { dir: [.8, .22, .5], tint: '#fff4e0', shade: '#56679a' };

const def = {
  light: { dir: DUSK.dir.slice(), tint: DUSK.tint, shade: DUSK.shade }, fog: { color: '#b4c0d0', near: 16, far: 190 }, shadow: '#8598bd', ink: '#17233d', grain: 1,
  shot: (p, asp) => {
    const [yaw, pitch, size, fov, x, y, ty] = track(CAM, p), wing = track(ACT, p)[1] * Math.max(0, 1.3 - asp);      /* a tall print makes room on the left for the wing */
    return { yaw, pitch, size, fov, at: [x, y], tx: .08 - .5 * wing, ty, wide: 2.9 + .9 * wing };
  },
  act: p => {
    const [tilt, spread] = track(ACT, p);
    return { rough: .22 * (1 - spread), air: .35 + .5 * spread, tilt, spread, lamp: Math.min(1, Math.max(0, (.84 - p) * 10)), look: p > .30 && p < .47 ? [5, 7, 1] : p > .49 && p < .59 ? [-5, -4, -3] : null };
  },
  /* first the shapes that take real carving, houses and trees, then the print, a little at a time before it is wanted */
  * prep(k) {
    const { card, loft, merge, tube, M4, V, T, n2, rng, TAU } = k, made = {};
    /* a roof with its load of snow: ridge along z, half span W, half length L, eaves at ye, ridge at ya; n = fineness */
    const roof = (W, L, ye, ya, t, seed, n, turn) => {
      const line = s => [s * W, ya - (ya - ye) * Math.sqrt(s * s + .003)], skin = (len, top, low, snow) => { const R = [];
        for (let i = 0; i <= n; i++) { const a = i / n * 2 - 1, end = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(a), 12))), r = [], th = top * (.55 + .45 * end);
          for (let j = 0; j <= n; j++) { const s = j / n * 2 - 1, [x, y] = line(s), l = snow ? .72 + .6 * n2(i / n * 6.6 + seed, j / n * 7 + seed) : 1, tip = Math.abs(s) > .99; r.push(V(x + Math.sign(s) * th * (Math.abs(s) > .8 ? .38 : .1), y + (tip ? th * .1 : th * l), a * len)); }
          for (let j = n; j >= 0; j--) { const [x, y] = line(j / n * 2 - 1); r.push(V(x * .985, y - low, a * len)); } R.push(r); }
        const cap = (r, f) => { const p = [], ix = []; for (let j = 0; j <= n; j++) { const a = r[j], b = r[2 * n + 1 - j]; p.push(a.x, a.y, a.z, b.x, b.y, b.z); if (j < n) { const c = j * 2; f ? ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2) : ix.push(c, c + 2, c + 1, c + 1, c + 2, c + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
        return [loft(R), cap(R[0], 0), cap(R[n], 1)]; };
      return [...skin(L + .12, t, .02, 1).map(g => [g, { id: turn ? 0 : .25 }]), ...skin(L, 0, .42, 0).map(g => [g, { id: 1 }])];
    };
    /* the light a row of windows throws on the snow */
    const spill = (w, l) => { const g = card([[-w, 0], [w, 0], [w * 1.16, l], [-w * 1.16, l]]); g.rotateX(Math.PI / 2); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); return g; };
    const house = function* (W, L, hw, ya, seed, turn, n = 12) {
      const w = W * .80, l = L * .88, slope = (ya - hw + .5) / W, gy = hw - .2 + slope * w * .96, R = M4(0, 0, 0, 0, turn ? Math.PI / 2 : 0), P = [];
      const gable = card([[-w, 0], [w, 0], [w, hw - .2], [0, gy], [-w, hw - .2]]), side = card([[-l, 0], [l, 0], [l, hw + .2], [-l, hw + .2]]), at = M => R.clone().multiply(M);
      P.push([gable, { id: 2, m: at(M4(0, 0, l)) }], [gable, { id: 2, m: at(M4(0, 0, -l, 0, Math.PI)) }], [side, { id: 3, m: at(M4(w, 0, 0, 0, Math.PI / 2)) }], [side, { id: 3, m: at(M4(-w, 0, 0, 0, -Math.PI / 2)) }]);
      for (const [g, o] of roof(W, L, hw - .5, ya, .55, seed, n, turn)) P.push([g, { ...o, m: R }]); yield;
      /* drift banked against the wall */
      P.push([spill(turn ? l * .92 : 2.2, 2.1), { id: 4, m: M4(0, .03, (turn ? w : l) + .1) }]);
      return merge(P);
    };
    made.steep = yield* house(3.5, 4.3, 2.4, 7.3, 3, 0); yield; made.wide = yield* house(3.1, 5.2, 2.2, 5.6, 8, 1); yield; made.hut = yield* house(2.0, 2.6, 1.9, 4.0, 21, 1); yield;
    made.steepFar = yield* house(3.5, 4.3, 2.4, 7.3, 3, 0, 4); made.wideFar = yield* house(3.1, 5.2, 2.2, 5.6, 8, 1, 4); yield;
    /* seen from high up: a gable, one slope of snow, lit windows and their light on the ground, all in the colours of haze */
    const wall = '#24446a', eave = '#bccfdd', lamp = '#ffd46e', gold = '#eda743', flat = (w, h, x, y, z, ry, color) => [new T.PlaneGeometry(w, h), { m: M4(x, y, z, 0, ry), color }];
    made.afar = merge([[card([[-2.8, 0], [2.8, 0], [2.8, 2.1], [0, 5.6], [-2.8, 2.1]]), { color: wall }], flat(7, 2.2, 2.8, 1.1, -3.5, Math.PI / 2, wall), [new T.PlaneGeometry(6.4, 5), { m: M4(1.6, 3.85, -3.1, 0, Math.PI / 2).multiply(M4(0, 0, 0, -.70)), color: eave }],
      flat(1.5, 1.3, -1.15, 1.3, .06, 0, lamp), flat(1.5, 1.3, 1.15, 1.3, .06, 0, gold), flat(2.2, 1.1, 2.86, 1.3, -2.2, Math.PI / 2, lamp)]);
    /* where they stand: two rows along the river, the rest up seven lanes, none on top of another */
    const plots = made.plots = [], plot = r => {
      const lane = plots.length % 7, t = 14 + 1100 * Math.pow(r(), 1.5), j = Math.floor(r() * 7) - 3, near = (r() - .5) * 720, a = near * TAU / 240;
      return lane < 2 ? [near, -54 + 9 * Math.sin(a) + 4 * Math.sin(a * 3 + 1) + (lane ? -1 : 1) * (10 + 16 * r() * r()), 1 + .3 * r()]
        : [j * 210 + (j % 2 ? .75 : -.5) * t + 60 * Math.sin(t * .012 + j) + (6 + t * .05) * (r() - .5) * (r() < .25 ? 6 : 1), -54 - t, (1 + .3 * r()) * (1 + Math.max(0, t - 60) * .003)];
    };
    for (let r = rng(41), n = 0; n < 1600 && plots.length < 300; n++) { const q = plot(r); if (plots.every(o => Math.hypot(o[0] - q[0], (o[1] - q[1]) * .8) > 9 * (o[2] + q[2]) / 1.4)) plots.push(q); }
    yield;
    /* bare trees, grown branch by branch */
    const bare = function* (seed, H, lv) {
      const r = rng(seed), P = [], grow = function* (p, dir, len, rad, n) {
        const pts = [p]; let d = dir.clone(), q = p; for (let i = 0; i < 4; i++) { d.add(V((r() - .5) * .42, (r() - .3) * .28, (r() - .5) * .42)).normalize(); q = q.clone().addScaledVector(d, len / 4); pts.push(q); }
        P.push([tube(pts, t => rad * (1 - .5 * t), { seg: n > 1 ? 4 : 8, rs: n ? 5 : 9 })]);
        if (n < lv) for (let i = 0, m = n ? 3 : 4; i < m; i++) { const j = n ? 1 + i % 4 : 2 + i % 3, a = i * 2.4 + r() * 1.5, side = V(Math.cos(a), .25 + r() * .5, Math.sin(a) * .8); if (!n) yield; yield* grow(pts[Math.min(4, j)], d.clone().multiplyScalar(.75).add(side.multiplyScalar(.95)).normalize(), len * (.52 + r() * .2), rad * (n ? .5 : .55), n + 1); }
      }; yield* grow(V(0, -.1, 0), V(.08, 1, 0), H * .55, H * .03, 0); return merge(P);
    };
    made.oak = yield* bare(5, 7.5, 3); yield; made.elm = yield* bare(17, 6, 3); yield;
    /* cedars: tiers of dark boughs, each carrying its shelf of snow */
    const cedar = (tiers, m) => { const P = [[new T.CylinderGeometry(.14, .2, 1.4, 5), { m: M4(0, .6, 0) }]], st = 6.7 / tiers;
      for (let i = 0; i < tiers; i++) { const y = 1 + i * st, R = 1.75 * Math.pow(1 - i / (tiers + .6), .85), ring = (rad, yy, jag) => Array.from({ length: m }, (_, j) => { const a = j / m * TAU + i, s = j % 2 ? 1 : 1 - jag; return V(Math.cos(a) * rad * s, yy + (j % 2 ? -.16 : .1) * jag * 2, Math.sin(a) * rad * s); }); P.push([loft([ring(.05, y + st * 1.38, 0), ring(R * .55, y + st * .64, .12), ring(R, y, .26), ring(R * .3, y - .02, 0)])]); } return merge(P); };
    made.cedar = cedar(6, 12); made.cedarFar = cedar(4, 8);
    const { ink, sky, mesh, scatter, floor, ridge, paperRoad, C, G, n1, fbm, ss, lerp } = k, scene = new T.Group();
    const U = { uLs: { value: 0 }, uP: { value: 0 }, uSlope: { value: 0 }, uFall: { value: V() }, uRamp: { value: 0 }, uSnow: { value: 1 }, uUp: { value: 0 }, uBend: { value: 0 }, uSweep: { value: 0 }, uHead: { value: new T.Vector2() } };     // uHead: where her head is in the print
    const HEAD = V(.55, 1.65, 0), KEEP = `vec3 toHead=normalize(vec3(${HEAD.toArray().map(x => x.toFixed(2))})-cameraPosition);`;

    /* ---- sky: dusk with its first stars, then space, the round Earth and the Moon ---- */
    scene.add(sky({ uniforms: { uP: U.uP, uHead: U.uHead }, wobble: .05, decl: `uniform float uP; uniform vec2 uHead;
      float stars(vec2 p,float n,float keep){vec2 g=p*n,i=floor(g);float a=h21(i+.7);if(a>keep*(.25+1.5*n2(p*2.3+n)))return 0.;float b=h21(i+5.3);vec2 f=fract(g)-.5-(vec2(h21(i+2.1),b)-.5)*.6;float r=.03+.13*b*b*b*b;return 1.-smoothstep(r-.02,r+.03,length(f));}`, surf: `
      vec2 Q=vec2(q.x*asp,q.y); float sp=smoothstep(.74,.88,uP), clear=1.-smoothstep(.10,.30,length((uv-uHead)*vec2(asp,1.)));      /* round her head: no stars, no pale cloud */
      float y=mix(sat(h),sat((q.y-.25)/.75),smoothstep(.45,.6,uP));
      float hw=y+wob;
      vec3 dusk=mix(vec3(.80,.70,.70),vec3(.66,.70,.77),smoothstep(.10,.42,hw)); dusk=mix(dusk,vec3(.42,.545,.66),smoothstep(.36,.62,hw)); dusk=mix(dusk,vec3(.185,.305,.455),smoothstep(.58,.90,hw)); dusk=mix(dusk,vec3(.08,.145,.27),smoothstep(.84,1.12,hw));
      vec3 deep=mix(vec3(.17,.31,.50),vec3(.055,.085,.17),smoothstep(.10,1.,hw));
      vec3 haze=mix(vec3(.706,.753,.816),vec3(.278,.435,.576),smoothstep(.48,.62,uP));
      col=mix(dusk,deep,sp); col=mix(haze,col,max(sp,mix(step(0.,h),smoothstep(-.05,.7,h),smoothstep(.5,.6,uP))));
      /* stars: a few at first, then all of them */
      float s=stars(Q,26.,mix(.10*smoothstep(.45,.9,y),.34,sp))+stars(Q+7.,46.,.30*sp); col=mix(col,vec3(.96,.93,.84),sat(s)*step(clear,.6));
      /* the Moon waits up the road */
      vec2 m=Q-vec2(.80*asp,.80+.06*(1.-sp)); float mr=length(m), R=.052, on=aastep(-R,-mr)*step(.74,uP);
      if(on>0.){vec3 n=vec3(m/R,sqrt(max(0.,1.-mr*mr/R/R)));float lit=aastep(.12,dot(n,normalize(vec3(.62,-.1,.62)))+.10*(n2(m*90.)-.5));vec3 mc=mix(vec3(.17,.24,.38),vec3(.95,.91,.80),lit);mc*=1.-.16*lit*step(.56,n2(m*42.+3.));col=mix(col,mc,on*smoothstep(.76,.82,uP));}
      /* the Earth: at first a flat horizon in haze, then a curve with a thin bright limb */
      float e0=smoothstep(.72,1.,uP), Rr=mix(9.,1.55,pow(e0,.45)), top=mix(uHor,.33,smoothstep(.74,.90,uP));
      vec2 e=vec2((uv.x-.42)*asp,uv.y+uDrag.y*.6-top+Rr);   /* it is below her whichever way we look */
      float r=length(e), d=r-Rr;
      if(uP>.74){
        float day=smoothstep(-.35,.95,e.x/asp/.5);                              /* the limb is brightest where the Sun went */
        vec3 glow=mix(vec3(.30,.47,.66),vec3(.95,.74,.62),day*day);
        col=mix(col,glow,step(0.,d)*exp(-d*mix(9.,26.,e0))*mix(.75,.55+.4*day,e0)*smoothstep(.74,.82,uP));
        if(d<0.){
          vec3 n=vec3(e/Rr,0.); n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));
          float yy=.34*n.y-.94*n.z, zz=.94*n.y+.34*n.z; vec2 w=vec2(atan(n.x,zz),asin(clamp(yy,-1.,1.)));
          w.x+=.010*uT-uDrag.x; float st=0.; vec2 c=w;
          for(int i=0;i<3;i++){float fi=float(i); vec2 v=w-(fi<.5?vec2(.27,-.07):fi<1.5?vec2(.60,.10):vec2(-.22,-.12)); float sz=fi<.5?.20:fi<1.5?.13:.14, l=length(v)/sz, th=atan(v.y,v.x);   /* storms: two arms winding into an eye */
            float arm=.5+.5*cos(2.*th+4.6*log(l+.12)+fi); st+=(smoothstep(.15,.85,arm)*.62-.26)*smoothstep(1.2,.5,l)*smoothstep(.07,.13,l); c+=v*.5*exp(-l*l);}
          vec2 z=mat2(.95,.31,-.31,.95)*(c*vec2(6.,14.))+9.; z+=1.5*(vec2(n2(z*.6),n2(z*.6+9.))-.5); float cl=fbm(z)+st-.4*clear;
          float lit=dot(n,normalize(vec3(.80,.16,-.10)))+.05*(n2(w*vec2(60.,14.))-.5); float dayside=aastep(.02,lit);
          vec3 sea=mix(vec3(.10,.20,.36),vec3(.18,.42,.60),dayside), cloud=mix(vec3(.24,.35,.52),vec3(.94,.92,.87),dayside);
          float cv=aastep(.565,cl); vec3 g=mix(sea,cloud,cv);
          g=mix(g,mix(vec3(.17,.28,.45),vec3(.62,.74,.80),dayside),cv*aastep(-.61,-cl)*.8);
          /* towns: the same warm yellow as the windows below */
          float t=stars(w*vec2(1.,1.4),70.,.5)*(1.-dayside)*(1.-cv)*step(.52,n2(w*13.+2.)); g=mix(g,vec3(.98,.77,.36),t);
          /* the haze draws back in one sweep, from the bright edge down, wiped soft like the ink on the block */
          float open=smoothstep(0.,.22,1.5*smoothstep(.766,.86,uP)+d+.05*n2(vec2(Q.x*3.,Q.y*9.)));
          col=mix(haze,g,open); id=.31+cv*.2; line=open*open*.25*smoothstep(-.03,-.10,d);
          col=mix(col,glow,smoothstep(-.05,0.,d)*.55*open);
        }
        float lim=smoothstep(.0052,.0030,abs(d+.002))*smoothstep(.76,.86,uP); col=mix(col,mix(vec3(.62,.79,.90),vec3(1.,.95,.84),sat(day*1.6)),lim); if(lim>.3){id=.77;line=0.;}
      }` }));

    /* everything that stands on the Earth. It falls away as one piece */
    const earth = new T.Group(), land = new T.Group(); scene.add(earth); earth.add(land);

    /* ---- the ground: snow, the ridden road, a black river, paddies under snow ---- */
    yield;
    earth.add(mesh(floor(3600, 3000, 120, 100), ink({ color: '#eceff1', emit: 1, line: .35, grain: .55, uniforms: { uLs: U.uLs, uP: U.uP }, decl: 'uniform float uLs,uP;', surf: `
      vec2 w=vec2(vP.x+uLs,vP.z); float blue=smoothstep(.50,.62,uP); float far=sat(vD*.012);
      float a=TAU*w.x/240., rz=w.y+54.-9.*sin(a)-4.*sin(a*3.+1.), rw=3.4+1.*sin(a*5.);
      /* drifts: one flat blue shape, one paler */
      float dr=n2(w*vec2(.16,.5))*.6+n2(w*vec2(.55,1.7)+7.)*.4;
      S.col=mix(S.col,vec3(.80,.85,.91),aastep(.56,dr)); S.col=mix(S.col,vec3(.70,.77,.86),aastep(.68,dr)); S.id=.41;
      /* the mill stream beside the lane, a black mirror for the windows on the other bank */
      float my=w.y+13.4+1.1*sin(a*7.+1.)+.5*sin(w.x*.31), mill=aastep(-9.6+.5*n2(w*vec2(.5,.9)),-abs(my));
      if(mill>0.){vec3 m=mix(vec3(.085,.145,.255),vec3(.13,.21,.34),step(.60,n2(vec2(w.x*.09,w.y*1.5))));
        float c=floor(w.x/.8), lamp=step(.50,n2(vec2(c*.23,3.)))*step(.45,h11(c)), dash=aastep(.46,n2(vec2(w.x*.9,w.y*6.+c)))*step(abs(fract(w.x/.8)-.5),.20+.24*n2(vec2(c,w.y*7.))); m=mix(m,vec3(.82,.60,.32),lamp*dash*step(-6.5+.9*h11(c+9.),w.y)*step(w.y,-4.8));
        S.col=mix(S.col,m,mill); S.id=mix(S.id,.72,mill); S.line=mix(S.line,.7,mill); }
      /* paddies and hedge lines, seen from above */
      if(w.y<-30.||w.y>12.){vec2 g=w*vec2(.055,.075)+.35*vec2(n2(w*.03),n2(w*.03+4.)),i=floor(g),f=abs(fract(g)-.5);float ed=aastep(.455,max(f.x,f.y));S.col=mix(S.col,mix(vec3(.60,.69,.80),vec3(.74,.80,.88),h21(i)),ed);S.col=mix(S.col,vec3(.85,.89,.93),step(.6,h21(i+3.))*(1.-ed)*.8);}
      /* the river, with snow shelving into it */
      float rv=aastep(-rw+.5*n2(w*.6),-abs(rz)); S.col=mix(S.col,mix(vec3(.10,.17,.29),vec3(.25,.36,.50),step(.60,n2(vec2(w.x*.10,rz*1.7)))),rv); S.id=mix(S.id,.72,rv); S.line=mix(S.line,.7,rv); S.fog=mix(1.,.80,rv*blue);
      /* the road, packed down, and our own wheel mark behind the back wheel */
      float az=abs(w.y); if(az<1.32){float ed=az+.10*n2(vec2(w.x*1.3,2.)); if(ed<1.25){S.id=.55;S.line=.35*step(1.17-vD*.015,ed);S.col=mix(vec3(.83,.87,.92),vec3(.74,.80,.88),step(.52,n2(vec2(w.x*.35,w.y*4.))));
        float rut=min(abs(az-.62),1.); S.col=mix(S.col,vec3(.62,.70,.81),aastep(-.05,-rut)*step(.25,n2(vec2(w.x*1.1,w.y*2.))));
        if(vP.x<-.46){float t=aastep(-.026,-az);S.col=mix(S.col,mix(vec3(.42,.51,.66),vec3(.60,.68,.79),step(.5,fract(w.x*7.+az*9.))),t);}}}
      /* the blue hour, from high up: pale fields, dark woods and the river, going to haze with distance and lost as the clouds close */
      vec3 low=mix(vec3(.12,.255,.43),vec3(.40,.56,.70),smoothstep(.18,.92,dot(S.col,vec3(.333))));
      float wood=aastep(.55,n2(w*.013+3.)*.62+n2(w*.07)*.38)*step(rw+5.,abs(rz)); low=mix(low,mix(vec3(.16,.31,.48),vec3(.20,.36,.53),step(.55,n2(w*.16))),wood);
      low=mix(low,uFogC[k],max(smoothstep(220.,1000.,vD),smoothstep(.742,.766,uP)));
      S.col=mix(S.col,low,blue); S.fog*=1.-blue; S.line*=1.-blue;` })));

    yield;
    /* ---- materials for the village. Parts: 0 snow 1 thatch 2 gable wall 3 side wall 4 window light on the snow 5 stone or wood 6 lamp */
    const built = (o = {}) => ink(Object.assign({ aid: 1, vcol: 1, line: .75, self: .5, cut: .35, cutF: 5, grain: .5, uniforms: { uP: U.uP }, decl: 'uniform float uP;', vary: 'float vA', vert: 'vA=aId;', surf: `float under=smoothstep(.595,.632,uP);      /* the last windows go under */
      if(vA<.5){S.col=vec3(.945,.95,.945);S.shade=vec3(.62,.70,.83);S.hasShade=1.;S.th=.10;S.grain=.3;S.self=0.;S.cut=.16;S.cutF=16.; float q=n2(vec2(vUv.y*2.2+vInst*5.,vUv.x*52.)); S.col=mix(S.col,vec3(.80,.85,.92),aastep(.66+.4*smoothstep(.30,.46,abs(vUv.y-.5)),q)*step(vD,70.)*step(vA,.1));}
      else if(vA<1.5){float t=n2(vec2(vP.x*30.+vP.z*30.,vP.y*3.));S.col=mix(vec3(.36,.29,.28),vec3(.25,.21,.24),step(.5,t));S.cut=0.;S.line=.6;}
      else if(vA<3.5){
        /* timber frame, plaster, sliding paper windows with a light behind them */
        vec2 w=vUv; if(fwidth(w.x)>vD*.02)discard;          /* a wall seen edge on has no depth to trust */
        float side=step(2.5,vA), c=floor(w.x/.92+.5), fx=fract(w.x/.92+.5)-.5, near=sat(1.5-vD*.022);
        S.cut=0.; S.col=mix(vec3(.47,.43,.46),vec3(.52,.48,.50),n2(w*vec2(3.,9.))); if(w.y<.62)S.col=mix(vec3(.30,.26,.30),vec3(.24,.21,.26),step(.5,fract(w.x*3.3)));
        float open=step(.42,h11(c*3.1+vInst*7.7+side*5.)), row=side>.5?1.:step(abs(w.x),2.4), pane=step(.66,w.y)*step(w.y,1.78)*row*step(abs(fx),.43);
        float up=(1.-side)*step(abs(w.x),1.35)*step(2.75,w.y)*step(w.y,3.62), top=(1.-side)*step(abs(w.x),.5)*step(4.5,w.y)*step(w.y,5.05);
        if(up>.5){pane=step(abs(fract(w.x/.9+.5)-.5),.42);open=1.;} if(top>.5){pane=1.;open=step(.5,h11(vInst+3.));}
        if(pane>.5){float lat=max(step(.86,fract(w.x*4.35)),step(.84,fract(w.y*3.6)));vec3 lit=mix(vec3(.985,.80,.40),vec3(.96,.66,.29),step(.55,n2(w*2.+vInst*3.)));S.col=mix(vec3(.20,.25,.37),lit,open);S.col=mix(S.col,mix(vec3(.13,.16,.26),vec3(.55,.30,.16),open),lat*near);S.emit=max(S.emit,open);S.id+=.21;S.fog*=mix(1.,mix(.08,1.,under),open);S.line*=1.-open*smoothstep(uFogR[k].x,uFogR[k].y,vD);}
        else if(step(.40,abs(fx))+step(abs(w.y-2.05),.07)+step(abs(w.y-2.62),.06)*(1.-side)>.5){S.col=vec3(.23,.19,.23);S.id+=.13;S.line=.35;}}
      else if(vA<4.5){vec2 w=vUv;float b=step(.10,abs(fract(w.x/.92+.5)-.5)*2.-.0);if(b<.5||n2(vec2(w.x*3.,w.y*6.))<.22)discard;S.col=mix(vec3(.96,.83,.58),vec3(1.,.82,.40),smoothstep(uFogR[k].x,uFogR[k].y,vD));S.id=.41;S.emit=1.;S.line=0.;S.cut=0.;S.fog=mix(.12,1.,under);}
      else if(vA>5.5&&vA<6.5){S.col=vec3(1.,.81,.38);S.emit=1.;S.cut=0.;S.fog=mix(.4,1.,under);}` }, o));

    const put = L => (g, list, o) => land.add(scatter(g, built({ wrap: L, ...o }), list.length, i => { const [x, z, s = 1, ry = 0] = list[i]; return M4(x, 0, z, 0, ry, 0, s); }));

    /* ---- the village on the far bank: front row, back row, and roofs over the river.
       A clearing widens back through the houses and the wood: there she goes up, with nothing but snow at her head ---- */
    const clear = ([x, z]) => z > 0 || x < 29 + (z + 24) * 1.5 || x > 46 + (z + 24) * .66;
    put(120)(made.steep, [[.5, -30, 1.1, .42], [50, -29.5, 1.12, -.30], [74, -30, 1.1, .4]]);
    put(120)(made.wide, [[-16, -28.5, 1.1, -.05], [13, -30, 1.05, .06], [63, -29, 1.1, .08], [96, -30, 1.1, -.05]]);
    put(120)(made.hut, [[-8, -26.6, 1.1, .2], [19, -26.4, 1.1, -.15], [69, -27, 1.1, .1]]);
    const back = (n, z0, z1, seed, s) => { const r = rng(seed); return Array.from({ length: n }, (_, i) => [(i + .2 + r() * .6) * 240 / n - 120, z0 + (z1 - z0) * r(), s * (.85 + r() * .3), (r() - .5) * .7]).filter(clear); };
    put(240)(made.steepFar, [...back(8, -42, -54, 5, .95), ...back(7, -72, -100, 14, 1), ...back(9, 34, 76, 15, 1)], { line: .5 });
    put(240)(made.wideFar, [...back(8, -40, -56, 9, .95), ...back(10, -70, -110, 13, 1), ...back(10, 32, 80, 16, 1)], { line: .5 });

    /* the stone lantern at the farthest point, snow on its cap */
    const hex = (pts, o) => [new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 6), { color: '#77808f', id: 5, ...o }];
    const lantern = merge([hex([[0, 0], [.34, 0], [.34, .12], [.24, .2], [.13, .26], [.115, .86], [.16, .92], [.29, 1.02], [.29, 1.1], [0, 1.1]]), hex([[0, 1.1], [.2, 1.1], [.2, 1.42], [0, 1.42]]), hex([[0, 1.42], [.44, 1.40], [.42, 1.48], [.17, 1.66], [0, 1.68]]), hex([[0, 1.66], [.07, 1.68], [.09, 1.76], [0, 1.9]]),
      [new T.LatheGeometry([[0, 1.47], [.46, 1.45], [.47, 1.53], [.36, 1.63], [.2, 1.74], [.1, 1.79], [0, 1.80]].map(p => new T.Vector2(...p)), 12), { id: 0 }], [new T.LatheGeometry([[.12, 1.08], [.32, 1.08], [.3, 1.16], [.12, 1.17]].map(p => new T.Vector2(...p)), 10), { id: 0 }],
      ...[0, 1, 2, 3, 4, 5].map(i => [new T.PlaneGeometry(.15, .2), { id: 6, m: M4(0, 0, 0, 0, i * Math.PI / 3 + Math.PI / 6).multiply(M4(0, 1.26, .178)) }])]);
    put(120)(lantern, [[53, -2.5, 1.05, .3]], { line: 1, cutF: 30 });

    /* fence along the lane */
    const F = []; for (let i = 0; i < 5; i++) { const y = .52 + .06 * n1(i * 3.3); F.push([new T.CylinderGeometry(.05, .06, y, 6), { color: '#4b3f49', id: 5, m: M4(i * 1.5, y / 2, 0) }], [new T.SphereGeometry(.1, 8, 6), { id: 0, m: M4(i * 1.5, y + .03, 0, 0, 0, 0, [1, .8, 1]) }]); }
    F.push([tube([V(-.3, .34, 0), V(3, .31, 0), V(6.5, .36, 0)], .03, { rs: 5, seg: 6 }), { color: '#4b3f49', id: 5 }], [tube([V(-.3, .39, 0), V(3, .36, 0), V(6.5, .41, 0)], t => .045 + .02 * Math.sin(t * 40), { rs: 6, seg: 24 }), { id: 0 }]);
    put(120)(merge(F), [[-14, -3.0], [1, -3.1], [20, -3.0], [27.5, -3.0], [55, -3.1], [77, -3.0]], { line: .8, cutF: 24 });

    /* someone out late under an umbrella on the other bank, stopping to look */
    const lathe = (p, n = 12) => new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), n), brolly = M4(.10, 1.36, .08, .10, 0, -.20);
    const walker = merge([[lathe([[0, .06], [.23, .06], [.25, .3], [.20, .75], [.21, 1.05], [.13, 1.22], [0, 1.26]]), { color: '#33425f', id: 5 }], [lathe([[0, 1.18], [.12, 1.2], [.13, 1.36], [0, 1.46]]), { color: '#d8bfa8', id: 7 }], [lathe([[.18, .55], [.235, .56], [.235, .70], [.18, .71]]), { color: '#c9b9a0', id: 8 }],
      ...[-.09, .09].map(z => [new T.BoxGeometry(.2, .07, .09), { color: '#4b3f49', id: 5, m: M4(.04, .035, z) }]), [tube([V(.02, -.62, 0), V(0, .36, 0)], .014, { rs: 5 }), { color: '#4b3f49', id: 9, m: brolly }],
      [lathe([[0, .33], [.62, .02], [.60, 0], [0, .28]], 14), { color: '#b9483a', id: 9, m: brolly }], [lathe([[0, .40], [.09, .40], [.24, .31], [.31, .23], [.30, .18], [0, .32]], 14), { id: 0, m: brolly }]]);
    put(120)(walker, [[5.8, -24.4, 1.25, .5], [-19, -24.4, 1.25, -.4]], { line: 1, cutF: 30 });

    yield;
    /* ---- trees. Snow lies wherever a branch looks up ---- */
    const bark = o => ink({ color: '#4c4452', shade: '#2c2c40', line: .6, self: .25, vert: 'if(n.y>-.05)p.y+=.075;', surf: `if(N.y>-.12+.42*n2(vP.xy*4.+vP.z*3.)){S.col=vec3(.95,.955,.95);S.shade=vec3(.68,.75,.86);S.hasShade=1.;S.id+=.3;}`, ...o });
    const trees = (g, L, list, o) => land.add(scatter(g, bark({ wrap: L, ...o }), list.length, i => M4(list[i][0], 0, list[i][1], 0, list[i][3] || 0, 0, list[i][2])));
    trees(made.oak, 120, [[-4.2, -25.5, 1.05], [66, -26, 1.1, 4], [92, -26, 1.1, 1]]); trees(made.elm, 120, [[-14.5, -26, 1.1], [6.5, -34, 1.3, 1], [57, -36, 1.3, 3], [56, -25.6, 1, 2]]);

    /* cedars */
    const wood = (n, z0, z1, seed, s, L) => { const r = rng(seed); return Array.from({ length: n }, (_, i) => { const x = (i + r()) * L / n - L / 2, z = z0 + (z1 - z0) * r(); return [x, z, s * (.7 + .6 * r()), r() * 6]; }).filter(clear); };
    const fir = o => ink({ color: '#33475c', shade: '#22324a', self: .35, line: .5, surf: `if(N.y>.30&&n2(vP.xz*4.+vP.y*2.)>.25){S.col=vec3(.91,.93,.94);S.shade=vec3(.60,.69,.81);S.hasShade=1.;S.id+=.3;}`, ...o });
    const firs = (g, L, list, o) => land.add(scatter(g, fir({ wrap: L, ...o }), list.length, i => M4(list[i][0], 0, list[i][1], 0, list[i][3], 0, [list[i][2], list[i][2] * 1.25, list[i][2]])));
    firs(made.cedar, 240, wood(44, -35, -44, 31, 1.15, 240)); firs(made.cedarFar, 240, [...wood(50, -62, -72, 32, 1.4, 240), ...wood(64, -112, -150, 33, 1.9, 240), ...wood(26, 30, 80, 34, 1.2, 240)], { line: .35 });

    /* ---- hills: one tile each, repeated ---- */
    const tile = (w, seed, h) => x => { const t = x / w + .5, a = fbm(t * 5 + seed, 1, 5), b = fbm((t - 1) * 5 + seed, 1, 5); return h * lerp(a, b, ss(.6, 1, t)); };
    const far = new T.Group(); land.add(far);
    const hills = (w, z, h, seed, col, dark, line, par) => { const y = tile(w, seed, h); far.add(scatter(ridge(w, 90, y, -8), ink({ color: col, emit: 1, line, ids: 1, wrap: w * 3, par, fog: .35, uniforms: { uP: U.uP }, decl: 'uniform float uP;', surf: `S.fog=mix(.35,1.,smoothstep(.56,.63,uP));
      float t=n2(vec2(vP.x*.10,vP.y*.22)+${seed.toFixed(1)}), st=n2(vec2(vP.x*1.1,vP.y*.35)); S.col=mix(S.col,${dark},aastep(.50,t*.7+st*.45)*step(.05,vUv.y));` }), 3, i => M4((i - 1) * w, 0, z))); };
    hills(420, -190, 40, 3.3, '#cfd8e2', 'vec3(.45,.55,.67)', .4, .9); hills(700, -330, 100, 8.1, '#b6c3d2', 'vec3(.52,.62,.73)', .25, .6);

    yield;
    /* ---- the rest of the valley: houses strung along the river and up the side lanes, no more than a roof in the
       blue and its lit windows. They stand up when the snow has gone blue and the near village has sunk into it ---- */
    earth.add(scatter(made.afar, ink({ vcol: 1, emit: 1, line: 0, fog: 0, grain: .2, wrap: 2400, uniforms: { uP: U.uP }, vdecl: 'uniform float uP;', vert: KEEP + 'p.y*=smoothstep(.622,.662,uP);p*=step(.622,uP)*smoothstep(.09,.15,length(cross(toHead,normalize(org+shift-cameraPosition))));', decl: 'uniform float uP;', surf: 'S.col=mix(uFogC[k],S.col,smoothstep(.622,.665,uP)*smoothstep(.766,.742,uP)*smoothstep(1100.,640.,vD));' }), made.plots.length, (i, r) => { const [x, z, s] = made.plots[i]; return M4(x, 0, z, 0, (r() - .5) * .8, 0, s); }, 41));

    /* ---- the road of bare paper. It starts at uRamp, peels off the snow and climbs away ---- */
    const road = paperRoad({ len: 460, seg: 260, w: 1.8, surf: 'if(vP.x<uRamp+.25*n2(vec2(vUv.y*9.,1.)))discard;', mat: { uniforms: { uSlope: U.uSlope, uFall: U.uFall, uRamp: U.uRamp, uBend: U.uBend, uSweep: U.uSweep }, decl: 'uniform float uRamp;', vdecl: 'uniform float uSlope,uRamp,uBend,uSweep;uniform vec3 uFall;',
      vert: `float x=p.x; if(x>0.){float a=max(0.,x-max(0.,uRamp)); p.y+=uSlope*x+(.0085+.018*uBend)*a*a; p.z-=.0105*a*a+uBend*4.*(sqrt(1.+a*a/16.)-1.);}
        else{float g=max(1.,-uRamp), v=min(1.,-x/g), e=v*v*v*(v*(v*6.-15.)+10.); p.y+=mix(uSlope*x,-uFall.y,e); p.z-=uFall.z*e; p.x-=uSweep*e;} p.y+=.012;` } });
    scene.add(road);

    yield;
    /* ---- one deck of clouds, long and flat with round ends. We go up through it all at once, by a deep blue shaft
       that stays open round her head: each puff keeps to its own side of it ---- */
    const cloud = ink({ color: '#eef0ee', emit: 1, line: .45, fog: 0, grain: .5, uniforms: { uUp: U.uUp, uLs: U.uLs }, vdecl: 'uniform float uUp,uLs;', vary: 'vec2 vL',
      vert: `vec3 o=vec3(mod(org.x-uLs*.5+260.,520.)-260.,org.y-uUp,org.z), R=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); ${KEEP}
        float away=distance(o.xz,cameraPosition.xz), side=mod(inst,2.)*2.-1., off=dot(o-cameraPosition-toHead*away,R)*side; o+=R*side*max(0.,length(M[0].xyz)*.5+away*(.15+.22*h11(inst*1.9))*min(1.,.2+.4*uRect.z/uRect.w)-off); vL=vec2(length(M[0].xyz),length(M[1].xyz))*smoothstep(260.,235.,abs(o.x)); shift=o-org+R*p.x*vL.x+vec3(0.,p.y*vL.y,0.); p=vec3(0.);`,
      surf: `vec2 a=(vUv-.5)*vL*2.; float w=vL.x,h=vL.y, d=1e3; for(int i=0;i<5;i++){float f=float(i), y=(f/4.-.5)*1.6*h, hw=w*(.28+.40*h11(vInst*7.+f)), cx=(h11(vInst*3.+f*3.+50.)-.5)*.5*w, r=h*.23; vec2 q=vec2(max(0.,abs(a.x-cx)-hw+r),a.y-y); d=min(d,length(q)-r);}
        if(d>0.)discard; float t=vUv.y; S.col=mix(vec3(.47,.61,.76),vec3(.85,.89,.92),smoothstep(.1,.75,t+.12*(n2(a*.8)-.5)));` });
    const puffs = scatter(new T.PlaneGeometry(1, 1), cloud, 110, (i, r) => { const z = -24 - 170 * r(), s = (20 - z) * .05; return M4((i + r()) / 110 * 520 - 260, 30 * r(), z, 0, 0, 0, [s * (7 + 6 * r()), s * (1.3 + r()), 1]); }, 77);
    scene.add(puffs);

    /* ---- geese on their way south. She climbs past them, so they give the height ---- */
    /* long neck, small head, and a wing in two joints: up to the wrist, then away */
    const plume = s => loft([[0, .24, -.30], [.5, .27, -.24], [.95, .22, -.16], [1.5, .04, -.20], [2.0, -.22, -.30]].map(([z, a, b]) => [V(a, .05, z * s), V((a + b) / 2, .09, z * s), V(b, .05, z * s), V((a + b) / 2, .04, z * s)]));
    const goose = merge([[tube([V(-.95, .04, 0), V(-.5, .02, 0), V(-.1, 0, 0), V(.35, .03, 0), V(.7, .10, 0), V(1.15, .16, 0), V(1.5, .20, 0)], t => t < .5 ? .05 + .16 * Math.sin(Math.PI * Math.min(1, t * 1.7)) : .062, { rs: 8, seg: 24 })], [new T.SphereGeometry(.105, 8, 6), { m: M4(1.55, .21, 0, 0, 0, 0, [1.3, 1, 1]) }], [new T.ConeGeometry(.05, .24, 5), { m: M4(1.76, .19, 0, 0, 0, -Math.PI / 2 - .1) }], [plume(1)], [plume(-1)]]);
    const geese = new T.Group(); geese.add(scatter(goose, ink({ color: '#182848', emit: 1, line: 0, fog: 0, side: T.DoubleSide, vert: 'float fl=uT*4.2-inst*.8, z=abs(p.z), a=max(0.,z-.95); p.y+=(z-a)*(.50+.42*sin(fl))+a*(-.42+.62*sin(fl-.9)); p.y+=.10*sin(fl+1.2);' }), 7, i => { const a = Math.ceil(i / 2), s = i % 2 ? 1 : -1; return M4(-a * 3.1, a * s * 1.35 + .3 * n1(i * 3.7), -a * s, 0, .75, .08, 1.15); })); scene.add(geese);

    /* ---- snow, falling at every depth, but never across her face ---- */
    const flakes = scatter(new T.PlaneGeometry(1, 1), ink({ color: '#fbfbf7', emit: 1, line: 0, fog: .25, grain: .1, uniforms: { uFall: U.uFall, uLs: U.uLs, uSnow: U.uSnow }, vdecl: 'uniform float uLs,uSnow;uniform vec3 uFall;', vary: 'float vS',
      vert: `float a=h11(inst+.31),b=h11(inst*1.7+4.),c=h11(inst*2.3+9.),e=h11(inst*3.1+2.); vS=e; vec3 B=vec3(44.,24.,46.);
        vec3 o=vec3(a,b,c)*B; o.z=6.5-B.z*c*c*.35-B.z*c*.65; o.x+=-uLs-uT*.5+.5*sin(uT*.8+e*30.); o.y-=uT*(.7+.6*e)+uFall.y*.6; o.x=mod(o.x,B.x)-B.x*.5; o.y=mod(o.y,B.y)-8.;
        shift=o-org; ${KEEP} float s=(.05+.085*e*e)*(1.+max(0.,-o.z)*.05)*step(h11(inst*5.3),uSnow)*smoothstep(1.5,7.,distance(cameraPosition,o))*smoothstep(.05,.075,length(cross(toHead,normalize(o-cameraPosition))));
        vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); p=(R*position.x+Y*position.y)*s;`,
      surf: `vec2 a=vUv-.5; if(length(a)>.36+.13*n2(a*7.+vS*40.))discard;` }), 1500, () => M4(), 1); scene.add(flakes);

    const at = V(), mixC = (a, b, t) => '#' + C(a).lerp(C(b), t).getHexString();
    return { scene, update(f, p) {
      const H = drop(p), back = .95 * H, sp = ss(.55, .85, p), gone = ss(LEAVE, LEAVE + .07, p);
      U.uLs.value = f.ls; U.uP.value = p; U.uSlope.value = Math.tan(f.tilt || 0); U.uFall.value.set(0, H, back); U.uRamp.value = (LEAVE - p) * RIDE; U.uBend.value = 1.2 * (ss(.5, .66, p) - ss(.76, .94, p));
      earth.position.set(0, -H, -back); land.position.x = f.s - f.ls; land.position.y = -20 * ss(.565, .645, p); land.visible = p < .645; earth.visible = p < .766; far.position.y = -110 * ss(.58, .66, p);
      const up = (p - DECK[0]) / (DECK[1] - DECK[0]); U.uUp.value = -50 + 125 * up + 40 * Math.pow(Math.max(0, up - 1), 3); puffs.visible = up > -.2 && p < .95; U.uSnow.value = 1 - ss(.46, .74, p); flakes.visible = p < .75; road.visible = p > .18;
      U.uSweep.value = back * 4 * ss(.485, .55, p) * (1 - ss(.70, .75, p));
      const r = G.uRect.value, R = G.uRes.value; at.copy(HEAD).project(f.cam); U.uHead.value.set(((at.x + 1) / 2 * R.x - r.x) / r.z, ((at.y + 1) / 2 * R.y - r.y) / r.w);
      geese.visible = p > .62 && p < .82;
      at.set((r.x + .5 * r.z) / R.x * 2 - 1, (r.y + (lerp(1.08, .28, (p - .635) / .16) - G.uDrag.value.y) * r.w) / R.y * 2 - 1, .5).unproject(f.cam).sub(f.cam.position);
      const slim = ss(1.5, .9, f.asp);      /* a narrow print keeps them small and ahead of the bill */
      PB.shore.put(geese, f, Math.max(.84, 1.10 - .14 * f.asp) + .03 * slim, 46, f.cam.position.y + 46 * at.y / Math.hypot(at.x, at.z)); geese.scale.multiplyScalar(lerp(1, .78, slim)); geese.position.x += f.cam.position.x; geese.position.z += f.cam.position.z;
      /* dusk deepens to blue below us, and the windows stay lit */
      const fg = def.fog, shut = ss(BLUE[0], BLUE[1], p); fg.near = lerp(16 + H * 1.1, 10, shut); fg.far = lerp(190 + H * 2.2, 60, shut); fg.color = mixC('#b4c0d0', '#476f93', ss(.48, .62, p));
      /* the light turns from dusk to clear sun as she climbs out of the Earth's shadow */
      for (let i = 0; i < 3; i++) def.light.dir[i] = lerp(DUSK.dir[i], SPACE.dir[i], sp);
      def.light.tint = mixC(DUSK.tint, SPACE.tint, sp); def.light.shade = mixC(DUSK.shade, SPACE.shade, sp); def.shadow = gone > .98 ? null : mixC('#8598bd', '#e4e2da', gone);
    } };
  },
  build(k, scene, made) { scene.add(made.scene); return made; }
};
PB.world('antipode', def);
})();
