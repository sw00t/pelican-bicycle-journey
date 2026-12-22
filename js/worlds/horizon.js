/* Station 12. The cosmic event horizon, 16.7 billion light years. Nothing that leaves Earth today will ever get past it.
   A pier again, and this one ends. */
(() => {
const PB = window.PB, WATER = -1.05, SPEED = 5.53;
const stop = p => PB.kit.ss(.72, .9, p);
/* metres still to roll before the bicycle stands still, given where we are in the station and how fast the pedals turn */
const toGo = (p, cad) => { const secs = PB.span.horizon[2]; let d = 0; for (let i = 0; i < 400 && (p < 1 || cad > .02); i++) { p = Math.min(1, p + .05 / secs); cad += (1 - stop(p) - cad) * .11; d += cad * SPEED * .05; } return d; };

/* black overhead, sinking to one deep red band on the water. e is the height above the horizon in radians */
const DUSK = `vec3 dusk(float e){vec3 c=mix(vec3(.62,.135,.095),vec3(.38,.075,.08),smoothstep(.0,.030,e)); c=mix(c,vec3(.17,.045,.072),smoothstep(.018,.080,e)); c=mix(c,vec3(.070,.034,.062),smoothstep(.06,.17,e)); return mix(c,vec3(.030,.026,.048),smoothstep(.14,.32,e));}`;

/* the last galaxies. [azimuth, elevation, radius (degrees), tilt, flatness]; low ones are red and dim. The NEAR first are
   spirals like the one we left, each wound its own way; the others are ovals of N cuts, and each has M dashes of reflection */
const LAST = [[-44, 8.7, 3.1, .42, .40], [-17, 14.8, 1.25, -.5, .34], [-60, 5.4, 1.0, -.25, .42], [-29.5, 6.2, .9, .7, .24], [-7, 8.8, .85, .2, .55], [-36, 3.0, .66, -.35, .42], [-52, 2.4, .55, .3, .34], [-71, 3.4, .6, .15, .6], [-13, 2.1, .5, -.6, .4], [-3, 4.6, .6, .5, .34], [-66, 9.5, .8, .6, .34], [-41, 1.35, .36, .2, .4], [-28, 1.5, .34, -.2, .5], [-57, 1.1, .3, .4, .4], [-9, .95, .28, 0, .4], [-33, .75, .24, .2, .5], [7, 6.8, .75, -.3, .38], [13, 2.4, .55, .4, .4], [22, 11, 1.0, .3, .34], [30, 4, .65, -.3, .4], [2, 1.3, .34, .2, .4], [-48.5, .62, .2, -.1, .5], [-19, .7, .2, .3, .5], [-38.5, .5, .17, 0, .5], [-54.5, .42, .16, .2, .5], [-25.5, .45, .16, -.2, .5], [-45.5, 1.9, .3, -.5, .3], [-61.5, .8, .22, 0, .4],
  [-78, 6.6, .9, .5, .3], [-84, 1.6, .4, -.3, .45], [-93, 11.5, 1.1, -.4, .36], [-101, 3.6, .6, .2, .5], [-112, 1.2, .3, 0, .4], [44, 7.6, .9, .4, .36], [52, 2, .45, -.2, .4]], NEAR = 5, N = 200, M = 60;
const D = 3000, RAD = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), at = (az, el) => V(-Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD)).multiplyScalar(D);
const near = i => ({ R: Math.tan(LAST[i][2] * RAD) * D, wind: [3.6, 2.6, 4.4, 3, 2.2][i], bar: [.20, .3, .16, .24, .3][i], barA: i * 1.3 + .5, minor: i % 2 ? .25 : .6, bulge: [.022, .03, .05, .03, .04][i], gain: 1.05 - .12 * i, n: i ? 800 : 3600, neb: i ? 0 : 90, seed: 9 + i, rose: '#e0563f', inks: ['#fdf0cf', '#f0bf6a', i ? '#dc9a66' : '#efcf9e', '#c97a55'], tones: ['#241420', '#53262e', '#94493a', '#dd9a52', '#fbe6b4'] });
/* the lantern, from the end of the pier */
const lamp = V(-.52, 1.98, -1.44);

/* What she looks at: the water ahead, and as the end comes near the last bright galaxy. Once the bicycle has stood still for a moment
   (some 16 s after she came in) she turns and looks back along the whole of the road, for a good while; then ahead again, and up.
   Whoever stays sees her do it again now and then */
const HOME = [-6, 1.4, -1.5], LAST_LIGHT = [10, 5.6, -2.2], WATER_LINE = [10, 1.2, .6];
const gaze = (p, lt) => { const t = (lt - 16) % 52; return p < .5 ? [10, 1.5, -2.4] : p < .74 ? WATER_LINE : p < .93 || lt < 16 ? LAST_LIGHT : t < 8.5 ? HOME : t < 27 || t > 40 ? LAST_LIGHT : WATER_LINE; };

PB.world('horizon', {
  light: { dir: [.8, .5, .42], tint: '#ffe9c6', shade: '#7a6484', shadowDir: [.75, .62, .1] }, fog: { color: '#3a1420', near: 30, far: 160 }, shadow: '#7d6470', ink: '#140a14', grain: 1,
  /* seen from a little above, so that the water's edge and its red band stay clear over the rider's head */
  shot: (p, asp) => { const s = PB.kit.ss, l = PB.kit.lerp, t = s(.3, 1, p); return { yaw: l(18, -20, t), pitch: l(7.5, 5.4, t), size: l(3.8, l(7, 6, s(.8, 1.7, asp)), t), at: [l(-.12, -.24, t), l(-.2, -.205, t)], ty: l(.86, 1.0, t) }; },
  act: (p, f) => ({ rough: .45 * (1 - stop(p)), air: .35 - .2 * stop(p), stop: stop(p), lamp: 1, look: gaze(p, f.lt || 0) }),
  *prep(k) {
    const { T } = k, spirals = []; for (let i = 0; i < NEAR; i++) spirals.push(yield* PB.spiralCuts(k, near(i)));
    const tone = (e, r) => { const c = new T.Color(e > 8 ? '#f6e2b4' : e > 4.5 ? '#eeb877' : e > 2.6 ? '#ea8a58' : e > 1.2 ? '#e2664a' : '#d6553f'); return '#' + c.lerp(new T.Color(e > 4 ? '#b8764e' : '#8f2a28'), r() * .6).getHexString(); };
    /* a point of a galaxy's own disc, x and y within 1, up on the sky */
    const place = (g, x, y) => { const [az, el, rad, tilt, flat] = g, R = Math.tan(rad * RAD) * D, u = (x * Math.cos(tilt) - y * flat * Math.sin(tilt)) * R, v = (x * Math.sin(tilt) + y * flat * Math.cos(tilt)) * R; return at(az, el).add(V(Math.cos(az * RAD) * u, v, -Math.sin(az * RAD) * u)); };
    /* the ovals: arms, a haze between them, a bright middle */
    const cuts = (i, r) => { const g = LAST[NEAR + Math.floor(i / N)], t = r(), core = t < .25, q = core ? .30 * Math.pow(r(), .8) : Math.sqrt(r()) * .95 + .05, a = core || t < .5 ? r() * k.TAU : (r() < .5 ? 0 : Math.PI) + 2.6 * Math.log(q + .15) + (r() - .5) * 1.1, x = Math.cos(a) * q, y = Math.sin(a) * q, h = .05, p0 = place(g, x, y), p1 = place(g, x - y * h + x * h * .3, y + x * h + y * h * .3), R = g[2] * RAD * D;
      return [p0.x, p0.y, p0.z, p1.x - p0.x, p1.y - p0.y, p1.z - p0.z, R * (.05 + .10 * r()), R * (.022 + .018 * r()), core ? tone(g[1] + 3, r) : tone(g[1], r)]; };
    /* and in the water, pulled long and broken into level dashes */
    const dash = (g, r, near) => { const y = r() * 2 - 1, w = Math.sqrt(1 - y * y) * (.5 + .5 * r()) * (near ? .72 - .18 * y : 1), R = g[2] * RAD * D, p0 = place([g[0], -(g[1] + g[2] * 1.1 * y), g[2], 0, 0], (r() - .5) * 1.7 * w, 0), a = g[0] * RAD; return [p0.x, p0.y, p0.z, Math.cos(a), 0, -Math.sin(a), R * (.07 + .24 * r()), R * (near ? .009 : .018), near && r() < .45 ? '#8a4030' : tone(g[1] * .5, r)]; };
    /* the lantern's light: short cuts flying outwards in the dark, and a broken column in the water */
    const flare = (i, r) => { const a = (i + r()) / 240 * k.TAU, q = .27 + .75 * Math.pow(r(), 1.7), c = Math.cos(a), s = Math.sin(a); return [lamp.x + c * q, lamp.y + s * q * 1.05, lamp.z - .06, c, s, 0, .018 + .035 * r(), .0045 + .003 * r(), q < .42 ? '#f3b257' : q < .62 ? '#b9622f' : '#6e2f22']; };
    const glint = (i, r) => { const q = Math.pow(r(), .8), w = .10 + .22 * q; return [lamp.x + (r() + r() - 1) * w, -.30 - 2.6 * q, lamp.z, 1, 0, 0, .05 + .16 * r() * (1 - .4 * q), .014, q < .35 ? '#ffd98a' : q < .7 ? '#ec9a48' : '#a8482b']; };
    return { spray: yield* PB.cuts(k, 240, flare, 71), column: yield* PB.cuts(k, 130, glint, 72), spirals, ovals: yield* PB.cuts(k, N * (LAST.length - NEAR), cuts, 61), firstDashes: yield* PB.cuts(k, 300, (i, r) => dash(LAST[0], r, 1), 63), dashes: yield* PB.cuts(k, M * (LAST.length - 1), (i, r) => dash(LAST[1 + Math.floor(i / M)], r), 62) };
  },
  build(k, scene, cut) {
    const { sky, ink, mesh, floor, scatter, tube, loft, merge, M4, T, lerp, ss } = k;
    scene.add(sky({ grain: .4, decl: PB.RAY + DUSK, surf: `vec3 d=ray(); float e=asin(d.y), a=atan(d.x,-d.z); col=dusk(max(0.,e+(n2(vec2(a*5.,e*260.))-.5)*.014));
      /* thin bars of cloud, cut dark across the red */
      for(int i=0;i<4;i++){float fi=float(i), y=.017+fi*.019+.004*n2(vec2(a*3.,fi*7.)), w=(.0016+.0008*fi)*smoothstep(.40,.62,n2(vec2(a*2.6+fi*4.7,fi*3.))); col=mix(col,dusk(e+.05+fi*.03),aastep(-w,-abs(e-y))*.85);}` }));
    /* the sea gives the sky back, darker, ruled with a few hairlines */
    const sea = mesh(floor(9000, 9000), ink({ line: 0, emit: 1, fog: 0, grain: .5, decl: DUSK, surf: `
      vec3 d=normalize(vW-cameraPosition); float e=asin(-d.y); vec2 w=vec2(vW.x+uS,-vW.z); S.col=dusk(e*1.7+.012+(n2(vec2(w.x*.02,e*160.))-.5)*.02)*.80;
      float far=1./(1.+vD*.05), row=log(1.+vD)*22.+n2(vec2(w.x*.12*far+3.,vD*.04))*1.6+n2(vec2(w.x*.9*far,4.))*.2, id2=floor(row), cr=fract(row);
      float hair=aastep(.87,cr)*step(.62,n2(vec2(w.x*.55*far+id2*17.,id2*5.+uT*.05))); S.col=mix(S.col,S.col*1.6+vec3(.042,.017,.028),hair);` }), 0, WATER, 0); sea.renderOrder = -100; scene.add(sea);

    const { spirals, ovals, firstDashes, dashes, spray, column } = cut, first = new T.Group(); scene.add(first);
    /* some of them wink out, slowly, each in its own time */
    const wink = (n, from) => `float gal=floor(float(gl_InstanceID)/${n}.)+${from.toFixed(1)}; if(gal>${NEAR + 1}.) wd*=smoothstep(-.9,-.3,sin(uT*(.09+.07*h11(gal))+h11(gal+5.)*6.)+.1);`;
    /* the first and its reflection sit in a group of their own, turned so that a narrow print has it in view as well */
    LAST.slice(0, NEAR).forEach(([az, el, , tilt, flat], i) => { const g = PB.spiral(k, near(i), spirals[i]); g.position.copy(at(az, el)); g.lookAt(0, 0, 0); g.rotateZ(tilt); g.rotateX(Math.asin(flat)); (i ? scene : first).add(g); });
    scene.add(PB.chips(k, ovals, { min: .5, mat: { grain: .4 }, size: wink(N, NEAR) }));
    const wet = { min: .5, max: 1.1, mat: { grain: .4, depthTest: false, depthWrite: false } };
    for (const [to, m] of [[first, PB.chips(k, firstDashes, wet)], [scene, PB.chips(k, dashes, { ...wet, size: wink(M, 1) })]]) { m.renderOrder = -90; to.add(m); }

    /* the pier hangs from its own end: x = 0 is the last plank, everything runs back from there. All of it is bare paper,
       warm by the lantern and dusky away from it (the same GLSL tints every part) */
    const pier = new T.Group(), LEN = 130, BAY = 3, PITCH = BAY / 7, uEnd = { value: 0 }, uFast = { value: 0 }; scene.add(pier);      // broad boards: narrow ones would strobe at speed
    const paper = (o, surf = '') => ink(Object.assign({ color: '#ece0c6', line: .8, fog: .6, decl: 'uniform float uEnd;', uniforms: { uEnd } }, o, { surf: surf + `
      float dl=length(vec3(vW.x-uEnd-(${lamp.x}),(vW.y-1.)*.6,vW.z-(${lamp.z}))); S.col=mix(S.col*vec3(1.05,.97,.80),S.col*vec3(.82,.75,.80),smoothstep(1.5,12.,dl+n2(vW.xz*3.)*1.2)); S.shade=S.col*vec3(.50,.42,.52); S.hasShade=1.; S.line*=smoothstep(60.,14.,vD);` }));
    const r0 = k.rng(8), boards = []; for (let i = 0; i < Math.floor(LEN / PITCH); i++) { const x = -.21 - i * PITCH, worn = Math.exp(x / 3); if (i === 1 || i === 3) continue; boards.push(new T.Matrix4().compose(V(x, -.03, (r0() - .5) * .3 * worn), new T.Quaternion().setFromEuler(new T.Euler(0, (r0() - .5) * .09 * worn, 0)), V(1, 1, 3.1 + (r0() - .5) * (.12 + .7 * worn)))); }
    pier.add(scatter(new T.BoxGeometry(.385, .06, 1), paper({ line: .7, uniforms: { uEnd, uFast }, decl: 'uniform float uEnd,uFast;', vdecl: 'uniform float uFast;', vert: 'p.x*=1.+.085*uFast;' }, `S.line*=(1.-.55*uFast)*smoothstep(.060,.022,fwidth(vW.x))      /* at speed the gaps close to a thin line; they open as she brakes */*(.45+.55*smoothstep(22.,8.,vD)); S.col*=.92+.14*h11(vInst); S.col=mix(S.col,S.col*vec3(.88,.83,.86),smoothstep(.6,.9,n2(vec2(vW.z*1.5+vInst*7.,vP.x*30.)))*.6); nl=N.y>.5?1.:-1.;`), boards.length, i => boards[i]));
    for (const z of [-1.32, 1.32]) pier.add(mesh(new T.BoxGeometry(LEN - .3, .15, .12), paper({ line: .6 }), -LEN / 2 - .2, -.135, z));
    /* posts along the far side, thinner and fewer towards the end; the rope gives up before they do. On the near side only the heads of the last few piles show, so that nothing comes between us and the rider */
    const post = merge([[new T.CylinderGeometry(.065, .075, 1, 10), { m: M4(0, .44, 0) }], [new T.CylinderGeometry(.09, .09, 1.6, 10), { m: M4(0, -.86, 0), id: 1 }], [new T.SphereGeometry(.072, 10, 6), { m: M4(0, .94, 0, 0, 0, 0, [1, .5, 1]), id: 2 }]]), posts = [];
    for (let i = 0; i < 42; i++) for (const s of [-1, 1]) { const x = -.2 - i * 3 - (i === 1 ? 1.1 : 0), thin = .55 + .45 * ss(3, 14, i); if (!i || i === 2 || s > 0 && i > 9) continue; const h = .62 + .38 * ss(2, 12, i + r0()); posts.push(new T.Matrix4().compose(V(x, s > 0 ? .10 - .98 * h : 0, s * 1.6), new T.Quaternion().setFromEuler(new T.Euler((r0() - .5) * .07 * (1.4 - thin), 0, (r0() - .5) * .10 * (1.4 - thin))), V(thin, h, thin))); }
    pier.add(scatter(post, paper({ aid: 1, line: .9, cut: .4, cutF: 26 }), posts.length, i => posts[i]));
    const rope = []; for (let i = 0; i <= 10; i++) rope.push(V(-i / 10 * 3, .80 - Math.sin(i / 10 * Math.PI) * .2, 0)); pier.add(scatter(tube(rope, .018, { rs: 6 }), paper({ line: .6 }), 30, i => M4(-.2 - (i + 9) * 3, 0, -1.6)));

    /* the last post is a bent pole with one lantern on it */
    pier.add(mesh(tube([V(-.16, -1.6, -1.5), V(-.13, .3, -1.5), V(-.17, 1.6, -1.49), V(-.15, 2.28, -1.47), V(-.28, 2.50, -1.45), V(-.45, 2.48, -1.44), V(lamp.x, 2.36, lamp.z)], t => .058 - .028 * t, { rs: 8, seg: 40 }), paper({ line: .5 })));
    const body = [[-.215, .085], [-.19, .125], [-.12, .160], [0, .172], [.12, .160], [.19, .125], [.215, .085]].map(([y, q]) => [y, q * 1.12]).map(([y, r]) => Array.from({ length: 24 }, (_, j) => V(Math.cos(j / 24 * k.TAU) * r, y, Math.sin(j / 24 * k.TAU) * r)));
    const swing = new T.Group(); swing.position.set(lamp.x, 2.36, lamp.z); pier.add(swing);
    swing.add(mesh(loft(body, { caps: 1 }), ink({ color: '#ffdf97', emit: 1, line: .9, fog: 0, grain: .15, surf: `float rib=abs(fract((vP.y+.215)/.072)-.5), side=1.-abs(dot(N,normalize(cameraPosition-vW))); S.col=mix(S.col,vec3(.96,.62,.26),aastep(.62,side+vP.y*-.6)); S.col=mix(S.col,vec3(1.,.96,.80),aastep(-.10,-length(vP.xy*vec2(1.,.75)))); S.col=mix(S.col,vec3(.70,.30,.13),smoothstep(.40,.47,rib)*.75);` }), 0, -.38, 0));
    swing.add(mesh(merge([[new T.CylinderGeometry(.085, .095, .05, 14), { m: M4(0, .235, 0) }], [new T.CylinderGeometry(.095, .08, .05, 14), { m: M4(0, -.235, 0) }], [new T.CylinderGeometry(.006, .006, .16, 5), { m: M4(0, .33, 0) }], [new T.CylinderGeometry(.010, .022, .10, 6), { m: M4(0, -.31, 0) }]]), ink({ color: '#3a1a20', emit: 1, line: .8, fog: 0 }), 0, -.38, 0));
    /* its light: short cuts flying outwards in the dark, and a broken column in the water */
    pier.add(PB.chips(k, spray, { min: .45, mat: { grain: 0 } }));
    const col = PB.chips(k, column, { min: .6, max: 1.4, mat: { grain: .3, depthTest: false, depthWrite: false } }); col.renderOrder = -80; pier.add(col);
    /* the end of the pier lives at a fixed place in the scroll. If our guess of that place changes (another print is still
       crossing, or the reader jumps) it moves by whole bays, which nobody can see, and creeps the last bit */
    let end = null, s0 = 0, p0 = 0;
    return { update(f, p) {
      const want = f.s + 3.1 + toGo(p, f.cad), ds = f.s - s0; if (f.dt > 0) uFast.value += (ss(2, 7, ds / f.dt) - uFast.value) * Math.min(1, f.dt * 4); if (end === null || ds < 0 || ds > 1 || Math.abs(p - p0) > .06) end = want; s0 = f.s; p0 = p;
      end += Math.round((want - end) / BAY) * BAY; end += (want - end) * Math.min(1, f.dt * (.12 + 2 * ss(.55, .95, p)));
      pier.position.x = uEnd.value = end - f.s; swing.rotation.z = Math.sin(f.t * .9) * .035; first.rotation.y = lerp(23, 0, ss(.8, 1.7, f.asp)) * RAD;
    } };
  }
});
})();
