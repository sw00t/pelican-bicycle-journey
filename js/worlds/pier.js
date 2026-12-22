/* Station 1. The Pier, dawn.
   Layers, near to far: deck and piles, rope rail with its birds, open water, two or three sails,
   a headland in mist, the sun. The shore slides in from the right as the ride goes on. */
(() => {
const PB = window.PB, { V, lerp, ss, clamp, G } = PB.kit, RAD = Math.PI / 180;

/* ---- things the three seaside prints share ---------------------------- */
const tmp = V();
PB.shore = {
  /* where something that repeats every L metres is now, given its unwrapped place */
  lap: (x, L) => ((x + L / 2) % L + L) % L - L / 2,
  /* stand a far object at a place in the print (X: 0 left edge, 1 right edge) and D metres off, whatever the print's shape.
     It holds that place while the shot turns, and drifts properly when the viewer drags the camera round.
     On narrow prints it shrinks a little so that it does not crowd the rider */
  put(o, f, X, D, y = 0) {
    const r = G.uRect.value, R = G.uRes.value, drag = G.uDrag.value.x * f.asp * f.cam.fov * RAD / .95;
    tmp.set((r.x + X * r.z) / R.x * 2 - 1, (r.y + G.uHor.value * r.w) / R.y * 2 - 1, .5).unproject(f.cam).sub(f.cam.position);
    const b = Math.atan2(tmp.x, -tmp.z) + drag; o.position.set(Math.sin(b) * D, y, -Math.cos(b) * D); o.rotation.y = -b; o.scale.setScalar(clamp(.45 + f.asp * .4, .7, 1));
  },
  /* a flat sheet of water, fine where the swell is near and coarse out to the horizon */
  water({ T }, near = 14) {
    const cut = (a, n, far) => { const v = []; for (let i = -n; i <= n; i++) v.push(i / n * a); return [-far, -far * .2, ...v, far * .2, far]; };
    const xs = cut(34, 40, 4000), zs = [near]; for (let i = 1; i <= 34; i++) zs.push(near - i * 1.1); zs.push(-60, -400, -5000);
    const pos = [], ix = [], n = xs.length; for (const z of zs) for (const x of xs) pos.push(x, 0, z);
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  },
  /* a fishing boat under one tall square sail, 7 m to the yard, afloat at y = 0, bow towards +x */
  boat({ T, merge, loft, tube, M4, V }, sail = '#f4ead6', hull = '#5b3a3c') {
    const ring = (x, w, y0, y1) => [[-w, y1], [-w * .72, y0 + .15], [0, y0], [w * .72, y0 + .15], [w, y1], [w * .8, y1 - .1], [-w * .8, y1 - .1]].map(q => V(x, q[1], q[0]));
    const body = loft([ring(-3.3, .55, .1, 1.25), ring(-2.4, .85, -.3, .95), ring(-.6, 1, -.4, .72), ring(1.4, .8, -.35, .85), ring(2.9, .3, .0, 1.35), ring(3.7, .05, .9, 1.95)], { caps: true });
    /* the sheet bellies forward and has a curved foot */
    const s = new T.PlaneGeometry(4.3, 5.2, 14, 8), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 2.15, v = p.getY(i) / 2.6; p.setXYZ(i, p.getX(i) * (1 - .05 * (1 - v)), p.getY(i) + 4.5 + (v < -.9 ? .35 * (1 - u * u) : 0), .35 + (1 - u * u) * .5 * (1 - v * v * .7)); } s.computeVertexNormals();
    return merge([[body, { color: hull, id: 0 }], [s, { color: sail, id: 3 }], [tube([V(0, .2, .1), V(0, 7.5, .1)], .09, { rs: 6 }), { color: hull, id: 1 }], [tube([V(-2.3, 7.05, .28), V(2.3, 7.05, .28)], .08, { rs: 6 }), { color: hull, id: 2 }],
      /* the helmsman and his oar */
      [new T.ConeGeometry(.34, 1.15, 7), { color: '#3c4a66', id: 5, m: M4(-2.35, 1.45, .1) }], [new T.SphereGeometry(.2, 8, 6), { color: '#e9c9a0', id: 6, m: M4(-2.3, 2.12, .1) }], [tube([V(-2.1, 1.7, .4), V(-4.3, -.1, .9)], .05, { rs: 5 }), { color: hull, id: 1 }]]);
  },
  /* seams down a sail; drop into `surf` of a boat's ink */
  sailSurf: `if(vP.y>1.75&&abs(vP.x)<2.2&&vP.z>.3){float q=(vP.x+2.15)/.86;S.id+=mod(floor(q),2.)*.05;S.line*=.6;}`,
  /* carved water. rows of lens shaped gouges, long and low, that shrink with distance so the far sea stays calm.
     w: ground xz including scroll, D: metres from the eye, len: how short the strokes are, bias: more (+) or fewer (-) of them.
     returns the cut (0..1); row gets the row number */
  gouge: `float gouge(vec2 w,float D,float dens,float len,float wide,float bias,out float row){
    float r=dens*inversesqrt(D)+.55*(n2(vec2(w.x*.9,1.)/pow(D,.7)*2.2)-.5)+.10*sin(uT*.8+w.x*.25),i=floor(r),c=abs(fract(r)-.5); row=i;
    float X=w.x/pow(D,.62)*len+i*7.31+sin(uT*.35+i*2.4)*.25, th=min(.47,(n2(vec2(X,i*3.7))-.55+bias)*wide), aw=fwidth(r)*.75+1e-4;
    return smoothstep(-aw,aw,th-c)*step(.001,th);}`
};
const S0 = PB.shore, yaw = p => lerp(24, 7, p), PEL = 25.5;               // PEL: metres down the pier to the brown pelican's pile

PB.world('pier', {
  light: { dir: [.75, .42, .5], shadowDir: [1.25, 1, -.68], tint: '#fff3e2', shade: '#8f7fa6' }, fog: { color: '#f3b79b', near: 24, far: 520 }, shadow: '#7a5a5e', ink: '#1b2440', grain: 1,
  shot: p => ({ yaw: yaw(p), pitch: 1.6, size: lerp(3.1, 3.5, p), at: [-.14, -.115] }),
  /* a glance for the brown pelican as they pass */
  act: (p, f) => { const x = S0.lap(PEL - (f.s || 0), 96); return { rough: .55, air: .6, look: x > -1.2 && x < 5 ? [x, 1.6, -3.2] : null }; },
  build(k, scene) {
    const { ink, sky, mesh, scatter, floor, tube, ridge, merge, M4, T, fbm } = k;
    const sun = { value: V(.64, .1, .135) }, out = { value: 0 };           // the sun in the print: x, height above the horizon, radius; how far the right hand mist is pushed out

    /* sky: bokashi, the red disc, and flat bands of mist with rounded ends */
    scene.add(sky({ stops: [[-1, '#f3b79b'], [0, '#f6bfa0'], [.22, '#f6d3b4'], [.5, '#c9d6c2'], [.74, '#79adb0'], [1, '#245f7c']], uniforms: { uSun: sun, uOut: out },
      decl: `uniform vec3 uSun; uniform float uOut; float cap(vec2 p,float x,float y,float l,float r){p-=vec2(x,y);p.x=max(abs(p.x)-l,0.);return length(p)-r;}`, surf: `
      vec2 c=vec2((q.x-uSun.x)*asp,q.y-uHor-uSun.y); float r=length(c)/uSun.z; float s=1.-smoothstep(-px,px,(r-1.)*uSun.z); col=mix(col,mix(vec3(.96,.40,.27),vec3(.86,.22,.20),smoothstep(-.9,.95,c.y/uSun.z)),s); grain=mix(grain,1.,s);
      vec2 m=vec2((q.x-uSun.x)*asp+uT*.002,q.y-uHor);
      float a=min(cap(m,.16,.082,.30,.011),cap(m,-.02,.063,.16,.010)); a=min(a,cap(m,.34,.061,.13,.008));
      float b=min(cap(m,-1.30,.292,.26,.014),cap(m,-1.12,.266,.15,.012));
      float e=min(cap(m,.56+uOut,.345,.26,.013),cap(m,.38+uOut,.320,.14,.010));
      col=mix(col,vec3(.985,.84,.72),1.-smoothstep(-px,px,a)); col=mix(col,vec3(.97,.82,.71),1.-smoothstep(-px,px,b)); col=mix(col,vec3(.93,.88,.78),1.-smoothstep(-px,px,e));` }));

    /* the sea */
    const sea = mesh(S0.water(k), ink({ color: '#3f8b92', line: 0, emit: 1, grain: 1, fog: .55, uniforms: { uSun: sun }, decl: 'uniform vec3 uSun;' + S0.gouge,
      vert: `float X=p.x+uS, a=smoothstep(40.,16.,length(p.xz)); p.y+=a*(.085*sin(X*.55+uT*1.1+p.z*.35)+.05*sin(X*1.25-uT*1.5+p.z*.8));`, surf: `
      vec2 w=vec2(vW.x+uS,vW.z); float D=max(vD,1.), row, far=smoothstep(12.,160.,D);
      S.col=mix(vec3(.13,.36,.45),vec3(.33,.62,.64),far);
      float cat=(n2(vec2(w.x*.035,w.y*.05+uT*.03))-.5)*.34;                    /* ruffled and quiet patches */
      float deep=gouge(w*vec2(.6,1.)+40.,D,70.,.9,1.7,.04,row); S.col=mix(S.col,S.col*vec3(.70,.82,.89),deep*.9);
      float cr=gouge(w,D,150.,1.7,1.5,cat-.03,row); S.col=mix(S.col,mix(vec3(.74,.86,.82),vec3(.98,.86,.76),far),cr*(1.-far*.35));
      /* the sun's road, broken into strokes that taper at both ends */
      float sx=(gl_FragCoord.x-uRect.x)/uRect.z+uDrag.x-uSun.x, wd=(.03+.075*h11(floor(170.*inversesqrt(D))))*min(1.,uRect.w/uRect.z*2.);
      float g2=gouge(w*vec2(1.3,1.)+90.,D,170.,1.2,1.9,.24-.62*smoothstep(wd*.35,wd*1.25,abs(sx)),row); S.col=mix(S.col,vec3(.96,.47,.34),g2);
      /* foam where the piles stand in it */
      vec2 q=vec2(mod(w.x+1.5,3.)-1.5,abs(vW.z)-1.55); float pr=length(q*vec2(.8,1.))+.05*sin(atan(q.y,q.x)*3.+uT*1.7+floor((w.x+1.5)/3.)*2.); S.col=mix(S.col,vec3(.93,.92,.86),step(abs(pr-.24),.045)+step(abs(pr-.42),.02));` }), 0, -1.25, 0); scene.add(sea);

    /* far headland, two flat greys of it, feet in the mist */
    const far = [['#a98ba3', 900, .22, 5], ['#8b7f9f', 620, .02, 9]].map(([c, D, X, seed]) => { const h = mesh(ridge(520, 90, x => { const t = clamp(1 - Math.abs(x) / 260); return Math.pow(ss(0, 1, t), .8) * (26 + 34 * fbm(x * .012 + seed, seed, 4)) - 2; }, -8), ink({ color: c, emit: 1, fog: .35, line: 0, grain: .8, surf: `S.col=mix(vec3(.95,.74,.63),S.col,smoothstep(-2.,26.,vP.y+n2(vec2(vP.x*.02,3.))*8.));` })); h.userData = { D, X }; scene.add(h); return h; });

    /* fishing boats, each at its own distance */
    const bm = ink({ line: .5, vcol: true, aid: true, side: T.DoubleSide, cut: .25, cutF: 6, fog: .8, surf: S0.sailSurf + 'if(vD>100.&&vP.y>1.9&&vC.x<.6){S.line=S.cut=0.;S.emit=1.;}' /* a far mast is thinner than its line: one flat colour */ }), boatG = S0.boat(k);
    const wake = merge([[0, .5, 2.6], [.5, 1.3, 1.9], [-.4, 2.5, 2.2], [.2, 4.2, 1.6], [-.2, 6.6, 1.1], [.3, 9.6, .7]].map(([x, z, w]) => [new T.CircleGeometry(1, 18), { m: M4(x, .02, z, -Math.PI / 2, 0, 0, [w, .16 + z * .05, 1]) }]));
    const wm = ink({ color: '#f7e6d0', emit: 1, line: 0, fog: .6 });
    const boats = [[58, .94, -.08, 1], [130, .10, -.05, -1], [230, .555, 0, 1]].map(([D, X, dx, dir], i) => { const g = new T.Group(), b = mesh(boatG, bm); b.scale.set(dir, 1, 1); g.add(b, mesh(wake, wm)); g.userData = { D, X, dx, b, i }; scene.add(g); return g; });

    /* the deck: one strip, drawn in the shader so every board has its own grain */
    scene.add(mesh(floor(160, 3.1, 1, 1), ink({ color: '#d3a987', shade: '#7a5a5e', line: .7, surf: `
      float x=vW.x+uS, b=x/.24, i=floor(b), f=fract(b); S.id+=mod(i,7.)*.083; S.line=.7*sat(1.35-fwidth(b)*4.5);
      S.col*=.90+.2*h11(i); S.col=mix(S.col,S.col*vec3(.86,.80,.84),smoothstep(.55,.9,n2(vec2(x*22.+i*3.,vW.z*1.6+i*9.)))*.8);
      float nail=min(length(vec2((f-.5)*.24,abs(vW.z)-1.30)),1.); S.col*=1.-.55*aastep(-.013,-nail);` })));

    /* piles. On the sea side they rise to carry the rope, on the near side they are cut off at the deck */
    const wood = { color: '#a8745f', shade: '#5f4152', line: .9, cut: .5, cutF: 26, wrap: 120 };
    const pile = h => merge([[new T.CylinderGeometry(.072, .085, h + .1, 10), { m: M4(0, h / 2, 0) }], [new T.CylinderGeometry(.115, .125, 3.4, 10), { m: M4(0, -1.72, 0), id: 1 }], [new T.SphereGeometry(.08, 10, 6), { m: M4(0, h + .05, 0, 0, 0, 0, [1, .5, 1]), id: 2 }], [new T.CylinderGeometry(.092, .092, .035, 10), { m: M4(0, h - .10, 0), id: 3 }]]);
    const wm2 = ink({ ...wood, aid: 1, surf: 'if(vP.y<-1.)S.col*=vec3(.62,.72,.74);' });
    scene.add(scatter(pile(.92), wm2, 40, i => M4(i * 3 - 60, 0, -1.55)), scatter(pile(.07), wm2, 40, i => M4(i * 3 - 60, 0, 1.60)));
    /* braces under the deck, and its two long beams */
    const brace = merge([[tube([V(-1.5, -.25, 0), V(1.5, -1.5, 0)], .05, { rs: 6 })], [tube([V(1.5, -.25, .1), V(-1.5, -1.5, .1)], .05, { rs: 6 }), { id: 1 }]]); scene.add(scatter(brace, ink({ ...wood, color: '#8a5d52', line: .6, aid: 1 }), 20, i => M4(i * 6 - 58.5, 0, -1.55)));
    for (const z of [-1.55, 1.52]) scene.add(mesh(new T.BoxGeometry(160, .2, .16), ink({ color: '#94634f', shade: '#543a4a', line: .8, cut: .6, cutF: 14 }), 0, -.11, z));
    const rope = []; for (let i = 0; i <= 10; i++) rope.push(V(i / 10 * 3, .78 - Math.sin(i / 10 * Math.PI) * .17, 0)); scene.add(scatter(tube(rope, .021, { rs: 6 }), ink({ color: '#e6d2a8', shade: '#8c6a63', line: .6, wrap: 120 }), 40, i => M4(i * 3 - 60, 0, -1.55)));

    /* creels, a fish box and a glass float, stacked on the sea side of the deck */
    const arch = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return [Math.cos(a) * .2, Math.sin(a) * .24]; });
    const creel = k.card([[-.2, 0], ...arch.slice().reverse(), [.2, 0]].slice(1), { depth: .62 }), side = (x, y, z, r = 0) => M4(x, y, z, 0, Math.PI / 2 + r, 0);
    const stack = merge([[creel, { color: '#b98d5c', m: side(-.75, 0, -1.22), id: 1 }], [creel, { color: '#c79a64', m: side(-.05, 0, -1.24, .08), id: 2 }], [creel, { color: '#a97f55', m: side(-.42, .245, -1.23, -.05), id: 4 }], [new T.BoxGeometry(.56, .24, .36), { color: '#d8b98c', m: M4(1.02, .12, -1.24, 0, .1, 0), id: 5 }], [new T.SphereGeometry(.13, 16, 12), { color: '#3f8b92', m: M4(1.5, .13, -1.14), id: 6 }]]);
    const cm = ink({ line: .8, vcol: true, aid: true, shade: null, wrap: 66, cut: .4, cutF: 30, surf: `if(abs(vP.x+.4)<1.&&vP.z<-.95){ /* net */ vec2 g=vec2(vP.x+vP.y,vP.x-vP.y)*13.;float n=max(aastep(.42,abs(fract(g.x)-.5)),aastep(.42,abs(fract(g.y)-.5)));S.col=mix(S.col*.48,S.col*1.12,n);}` }); cm.uniforms.uHasSh.value = 0;
    scene.add(mesh(stack, cm, 47, 0, 0));

    /* a lantern on a post now and then, not yet put out; low, so that it passes under her bill */
    const lamp = merge([[new T.CylinderGeometry(.075, .095, .05, 6), { m: M4(0, .025, 0), id: 1 }], [new T.CylinderGeometry(.115, .075, .23, 6), { color: '#ffd98a', m: M4(0, .165, 0), id: 2 }], [new T.ConeGeometry(.165, .11, 6), { m: M4(0, .335, 0), id: 3 }], [new T.SphereGeometry(.024, 8, 6), { m: M4(0, .40, 0), id: 3 }]].map(([g, o]) => [g, Object.assign({ color: '#2f4356' }, o)]));
    scene.add(mesh(lamp, ink({ line: .8, vcol: true, aid: true, wrap: 96, surf: 'if(vC.x>.8)S.emit=1.;' }), 60, .985, -1.55));

    /* birds on the posts. Their heads follow the rider past */
    const turn = `if(aId>4.5){float bx=org.x+shift.x,a=clamp(atan(1.6,.45-bx)-1.5708,-1.25,1.25),c=cos(a),s=sin(a);p.xz=mat2(c,s,-s,c)*p.xz;n.xz=mat2(c,s,-s,c)*n.xz;}`;
    const eye = [new T.SphereGeometry(.014, 8, 6)], birdInk = w => ink({ line: .8, vcol: true, aid: true, self: 1, cut: .35, cutF: 34, wrap: w, vert: turn });
    /* a brown pelican with its bill laid on its breast, on an old pile out in the water; modelled looking towards +z */
    const pel = merge([[new T.CylinderGeometry(.10, .125, 3, 10), { color: '#a8745f', m: M4(0, -1.5, 0), id: 4 }], [new T.SphereGeometry(.19, 20, 14), { color: '#8a7468', m: M4(0, .30, -.05, .55, 0, 0, [.92, 1.25, 1]), id: 0 }], [new T.SphereGeometry(.15, 14, 10), { color: '#6b574f', m: M4(-.12, .27, -.09, .55, 0, .1, [.5, 1.4, .95]), id: 1 }], [new T.SphereGeometry(.15, 14, 10), { color: '#6b574f', m: M4(.12, .27, -.09, .55, 0, -.1, [.5, 1.4, .95]), id: 2 }],
      [tube([V(-.05, .1, 0), V(-.05, 0, .01), V(-.06, 0, .10)], .014, { rs: 6 }), { color: '#3b3440', id: 3 }], [tube([V(.05, .1, 0), V(.05, 0, .01), V(.06, 0, .10)], .014, { rs: 6 }), { color: '#3b3440', id: 3 }],
      [tube([V(0, .42, .06), V(0, .55, .10), V(0, .64, .02), V(0, .74, .015)], t => .062 - .012 * t, { rs: 10 }), { color: '#f1e2c4', id: 5 }], [new T.SphereGeometry(.072, 14, 10), { color: '#f1e2c4', m: M4(0, .775, .035, 0, 0, 0, [.9, .9, 1.2]), id: 5 }],
      [tube([V(0, .765, .10), V(0, .66, .24), V(0, .53, .36)], t => .036 - .024 * t, { rs: 8 }), { color: '#55606b', id: 6 }], [tube([V(0, .735, .08), V(0, .62, .20), V(0, .52, .34)], t => .05 * Math.sin(Math.PI * (.12 + .8 * t)) + .006, { rs: 8 }), { color: '#8b6a58', id: 7 }],
      ...[-.062, .062].map(x => [eye[0], { color: '#1b2440', m: M4(x, .79, .075), id: 8 }])]);
    scene.add(mesh(pel, birdInk(96), PEL, .64, -3.2));
    /* gulls on lower piles, wholly under the rope and against the water */
    const gull = merge([[new T.CylinderGeometry(.09, .115, 3, 10), { color: '#a8745f', m: M4(0, -1.5, 0), id: 4 }], [new T.SphereGeometry(.10, 16, 12), { color: '#f4eee2', m: M4(0, .17, 0, -.25, 0, 0, [.85, .85, 1.45]), id: 0 }], [new T.SphereGeometry(.10, 14, 10), { color: '#8f9db0', m: M4(0, .195, -.05, -.18, 0, 0, [.95, .72, 1.6]), id: 1 }], [new T.ConeGeometry(.035, .16, 6), { color: '#2b3248', m: M4(0, .19, -.24, -1.75, 0, 0), id: 2 }],
      [tube([V(-.03, .1, 0), V(-.03, 0, 0)], .007, { rs: 5 }), { color: '#d9694a', id: 3 }], [tube([V(.03, .1, 0), V(.03, 0, 0)], .007, { rs: 5 }), { color: '#d9694a', id: 3 }],
      [new T.SphereGeometry(.062, 12, 10), { color: '#f4eee2', m: M4(0, .29, .10), id: 5 }], [new T.ConeGeometry(.018, .085, 6), { color: '#e9a23c', m: M4(0, .28, .185, Math.PI / 2 + .15, 0, 0), id: 6 }], ...[-.05, .05].map(x => [new T.SphereGeometry(.011, 6, 5), { color: '#1b2440', m: M4(x, .305, .13), id: 7 }])]);
    scene.add(scatter(gull, birdInk(96), 2, i => M4([37, 82][i], .10, -2.9)));

    /* a file of brown pelicans setting out the same morning, high over her: they fly it */
    const wing = k.card([[0, .22], [.55, .30], [1.75, .02], [.6, -.10], [0, -.16]]), fly = merge([[new T.SphereGeometry(.2, 10, 8), { m: M4(0, 0, 0, 0, 0, 0, [2.4, .8, .8]) }], [new T.ConeGeometry(.09, 1, 6), { m: M4(-.85, .10, 0, 0, 0, Math.PI / 2) }], [wing, { m: M4(0, .08, 0, -Math.PI / 2, 0, -Math.PI / 2) }], [wing, { m: M4(0, .08, 0, Math.PI / 2, 0, Math.PI / 2) }]]);
    const skein = new T.Group(); skein.add(scatter(fly, ink({ color: '#4a4560', emit: 1, line: 0, fog: .4, side: T.DoubleSide, vert: 'float fl=uT*3.6-inst*.7; p.y+=abs(p.z)*(.12+.42*sin(fl)*step(-.2,sin(uT*.45-inst*.12))); p.y+=.12*sin(fl+1.2);' }), 6, i => M4(-i * 4.2, -i * .4 + .25 * (i % 2), i * .4, 0, Math.PI, 0, 1.6))); scene.add(skein);

    /* the shore the pier is making for: a pine bluff, a beach, a few roofs, a hauled up boat */
    const land = new T.Group(), prof = (x, a, b, h, s) => h * ss(a, b, x) * (.75 + .5 * fbm(x * .07 + s, s, 3));
    const lm = (c, o = {}) => ink({ color: c, emit: 1, fog: .7, line: .3, grain: .9, ...o });
    land.add(mesh(ridge(150, 120, x => prof(x, -52, 10, 15, 3) + 1.2 * ss(-50, -30, x) * Math.abs(Math.sin(x * .9 + fbm(x * .3) * 5)) - .6, -2), lm('#7d7f92', { surf: 'S.col=mix(vec3(.90,.68,.60),S.col,smoothstep(-1.,9.,vP.y));' }), 20, 0, -26));
    land.add(mesh(ridge(150, 110, x => ss(-30, -22, x) * 1.5 + prof(x, -26, 26, 7, 8) - .5, -2), lm('#5c7a72', { surf: 'S.col=mix(vec3(.80,.68,.60),S.col,smoothstep(.2,3.2,vP.y+n2(vP.xy*.6)));' }), 14, 0, -8));
    land.add(mesh(ridge(150, 80, x => 1.5 * ss(-52, -30, x) - .5, -2), lm('#ecc6a0'), 10, 0, 0));
    /* huts */
    const hut = merge([[new T.BoxGeometry(3.4, 1.7, 2.4), { color: '#b98d74', m: M4(0, .85, 0) }], [k.card([[-2.3, 1.5], [2.3, 1.5], [1.5, 3.3], [-1.5, 3.3]], { depth: 2.8 }), { color: '#6d5a63', m: M4(0, 0, -1.4), id: 1 }], [new T.BoxGeometry(.8, 1.1, .1), { color: '#4b4257', m: M4(-.5, .6, 1.22), id: 2 }]]);
    const hm = ink({ line: .5, vcol: true, aid: true, fog: .4 }); land.add(scatter(hut, hm, 4, i => M4([-9, -2.5, 6, 14][i], [.7, .7, .7, .7][i], [-3, -5, -4, -6][i], 0, [.2, -.15, .1, 0][i], 0, [.9, 1.15, 1, 1.2][i])));
    /* leaning pines, each a stroke of trunk and three flat pads */
    const pad = (x, y, w) => [new T.SphereGeometry(1, 12, 8), { color: '#3f6a62', m: M4(x, y, .2, 0, 0, 0, [w, w * .34, w * .6]), id: 1 }];
    const pine = merge([[tube([V(0, -.5, 0), V(-.3, 1.6, 0), V(.2, 3.2, 0), V(-.7, 5.2, 0)], t => .2 - .12 * t, { rs: 6 }), { color: '#6a4a4a' }], pad(-.9, 5.4, 1.7), pad(.9, 3.9, 1.35), pad(-1.5, 3.1, 1.2)]);
    land.add(scatter(pine, ink({ line: .5, vcol: true, aid: true, self: 1, fog: .45, cut: .4, cutF: 4 }), 7, i => M4([-15, -10.5, -6, 1, 8, 16, 21][i], [.7, .9, .9, 1.2, 1.4, 2, 2][i], [-3, -6, -7, -7, -8, -7, -6][i], 0, [0, 3, .4, 2.8, .2, 3, 0][i], 0, [.9, 1.2, .8, 1.25, 1, 1.35, 1.1][i])));
    scene.add(land);

    return { update(f, p) {
      /* as the print narrows the sun climbs, so that there is always clear sky between it and the bill */
      const tall = ss(1.5, .9, f.asp), high = ss(1.75, 1.3, f.asp); sun.value.set(lerp(.65, .67, p) + .06 * high, lerp(.085, .18, p) + .25 * high, .135 - .03 * high); out.value = .3 * high;
      for (const h of far) S0.put(h, f, h.userData.X - .03 * p, h.userData.D, -1.25);
      for (const g of boats) { const { D, X, dx, b, i } = g.userData; S0.put(g, f, X + dx * p + [.03, -.07, .05][i] * tall, D, -1.2 + .10 * Math.sin(f.t * .9 + i * 2)); b.rotation.z = .035 * Math.sin(f.t * .8 + i * 1.7); }
      /* the file crosses the open sky above the head and the sun; in a tall print, where the sun stands high, it stays to the left of it */
      S0.put(skein, f, lerp(.2 + .16 * tall, lerp(.95, .43, high), p), 105, f.cam.position.y + (lerp(.80, .86, p) - G.uHor.value) * 52);
      S0.put(land, f, lerp(1.4, .94, ss(.2, 1, p)) + .5 * tall, lerp(130, 82, p), -1.25);
    } };
  }
});
})();
