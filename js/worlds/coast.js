/* Station 2. The Corniche, high summer, noon. 50 km out.
   Layers: a great pine sweeping past close to; the ochre road and its parapet; low pines creeping along the brink;
   rocks and white surf far below; sails; a headland with its lighthouse; one big cumulus. */
(() => {
const PB = window.PB, { lerp, ss, V } = PB.kit, S0 = PB.shore, SEA = -18, SUN = V(-.34, 0, .42).normalize(), close = p => ss(.32, .54, p) * (1 - ss(.74, .96, p));

PB.world('coast', {
  light: { dir: [-.34, .86, .42], tint: '#fffaf0', shade: '#8793bd' }, fog: { color: '#e9e6cf', near: 170, far: 2600 }, shadow: '#a87b52', ink: '#14233f', grain: .9,
  /* the eye starts high: the head stands against deep water, well under the horizon. In the middle of the station it comes down
     to the road and close up, a little ahead of the rider, for a look at its face */
  shot: p => { const c = close(p); return { yaw: lerp(-5, -23, p) + 32 * c, pitch: lerp(9.8, 2.4, c), size: lerp(3.6, 2.45, c), wide: lerp(2.9, 2.3, c), at: [lerp(-.12, -.14, c), lerp(-.17, -.13, c)] }; },
  act: () => ({ rough: .3, air: 1 }),
  /* all of the carving is done ahead of time, a few milliseconds per frame: every yield is a place to pause */
  *prep(k) {
    const { ink, sky, mesh, scatter, floor, tube, loft, merge, card, M4, T, rng, TAU } = k, scene = new T.Group();

    /* sky: Prussian bokashi above, cream at the sea's edge, and the cumulus built from overlapping discs.
       Each disc is shaded as a ball with one hard edge; the ones in front cover the ones behind */
    const puffs = [[-.30, .30, .11], [-.17, .40, .13], [.02, .47, .14], [.17, .40, .12], [-.42, .19, .10], [.31, .27, .12], [-.05, .34, .15], [.13, .26, .15], [-.24, .20, .13], [.44, .15, .10], [-.56, .10, .09], [.02, .20, .14], [.27, .13, .13], [-.38, .085, .11], [-.12, .10, .14], [.15, .075, .12], [.55, .07, .08], [.40, .055, .09], [-.70, .05, .065], [-.52, .03, .08], [.68, .035, .06], [-.25, .02, .09], [.02, .01, .09], [.28, .01, .08]];
    scene.add(sky({ stops: [[-1, '#e9e6cf'], [0, '#f4ead0'], [.18, '#dfe6d2'], [.42, '#8dbac4'], [.70, '#3a7ba3'], [1, '#123763']], uniforms: { uPuff: { value: puffs.map(([x, y, r]) => V(x * .86, y * .56, r * .73)) }, uCl: { value: 0 }, uEnd: { value: -9 } },
      decl: `uniform vec3 uPuff[${puffs.length}]; uniform float uCl,uEnd;`, surf: `
      vec2 m=vec2((q.x-.46-uCl)*asp,q.y-uHor), w=m; w+=vec2(n2(m*26.),n2(m*26.+7.))*.022-.011; w+=vec2(n2(m*70.),n2(m*70.+3.))*.008-.004;
      vec3 best=vec3(0.); float hit=0.,num=0.;
      for(int i=0;i<${puffs.length};i++){vec3 b=uPuff[i];vec2 d=(w-b.xy)/b.z;float l=dot(d,d);if(l<1.&&b.x>uEnd){best=vec3(d,sqrt(1.-l));hit=1.;num=float(i);}}
      if(hit>.5&&m.y>-.01){float nl=dot(best,normalize(vec3(-.52,.70,.42)))-.10*smoothstep(.22,.0,m.y); float a=smoothstep(-.03,.03,nl-.20), b=smoothstep(-.03,.03,nl+.22);
        vec3 lo=vec3(.49,.66,.75), mid=vec3(.76,.83,.82), hi=vec3(.99,.965,.88); col=mix(mix(lo,mid,b),hi,a); col=mix(col,vec3(.955,.92,.82),smoothstep(.13,.0,m.y)*.75); id=.31; line=.22*smoothstep(.0,.12,m.y); grain=.55;}` }));
    const { uCl, uEnd } = scene.children[0].material.uniforms;

    yield;
    /* the sea: darkest at the horizon, greener under the cliffs */
    scene.add(mesh(S0.water(k), ink({ line: 0, emit: 1, grain: 1, fog: .25, decl: S0.gouge, surf: `
      vec2 w=vec2(vW.x+uS,vW.z)/6.; float D=max(vD,1.)/6., row, far=smoothstep(90.,900.,vD);
      S.col=mix(vec3(.16,.50,.62),vec3(.07,.24,.45),far); S.col=mix(S.col,vec3(.05,.19,.38),smoothstep(700.,3500.,vD));
      float cat=(n2(vec2(w.x*.04,w.y*.05+uT*.02))-.5)*.4;
      S.col=mix(S.col,S.col*vec3(.66,.80,.88),gouge(w*vec2(.6,1.)+40.,D,75.,.9,1.7,.05,row)*.9);
      S.col=mix(S.col,vec3(.93,.95,.90),gouge(w,D,170.,2.4,1.4,cat-.12,row)*(1.-far*.45));` }), 0, SEA, 0));

    /* ---- rock: a ring of buttresses, every second column standing forward, so that light and shadow fall in upright planes.
       rs: how far each level stands out, ys: its height. The last two levels are the grassy crown */
    const lump = (seed, w, d, h, o = {}) => {
      const r = rng(seed), n = o.n ?? 26, ys = o.ys || [0, .20, .46, .72, .84, 1], rs = o.rs || [1.06, .97, .92, .87, .70, .26], cut = o.cut ?? .13;
      const out = Array.from({ length: n }, (_, i) => .84 + .30 * r() + (i % 2 ? cut : -cut) * (.6 + .8 * r())), top = Array.from({ length: n }, () => .88 + .22 * r());
      const rings = ys.map((y, j) => Array.from({ length: n }, (_, i) => { const a = (i + (r() - .5) * .35) / n * TAU, crown = j > ys.length - 3, q = rs[j] * lerp(1, out[i], crown ? .5 : 1) * (1 + (r() - .5) * .07); return V(Math.cos(a) * w * q + (o.lean || 0) * y * w, h * y * (j ? lerp(1, top[i], crown ? .4 : 1) : 1), Math.sin(a) * d * q); }));
      const g = loft(rings, { caps: true }).toNonIndexed(); g.computeVertexNormals(); if (!o.planes) return g;
      /* a headland is lit by the buttress: each side of one is all light or all shade, from the foot to the brink. uv = (light, wall) */
      const N = g.attributes.normal, uv = g.attributes.uv, wall = i => { const l = []; for (let j = 0; j < ys.length - 2; j++) if (j > ys.length - 4 || N.getY((j * n + i) * 6) < .7) for (let q = 0; q < 6; q++) l.push((j * n + i) * 6 + q); return l; };
      uv.array.fill(0); for (let i = 0; i < n; i++) { const w = wall(i), s = V(); for (const q of w) s.add(V(N.getX(q), 0, N.getZ(q))); const lit = s.normalize().dot(SUN) > o.planes ? 1 : 0; for (const q of w) uv.setXY(q, lit, 1); }
      return g;
    };
    /* beds of rock as fine level gouges, a few upright clefts, and grass hanging ragged over the brink (above uTop) */
    const rockSurf = `float r0=vP.y*uStr*1.9+n2(vP.xz*uStr*.25)*1.4+vP.x*uStr*.10, i=floor(r0), th=(n2(vec2((vP.x+vP.z)*uStr*.8+i*5.,i*3.7))-.60)*1.1; S.col=mix(S.col,S.col*vec3(.78,.68,.66),step(abs(fract(r0)-.5),th)); S.th=.50+.10*(n2(vP.xz*uStr*.6)-.5);
      float cl=(vP.x*.8+vP.z)*uStr*.75+n2(vP.xy*uStr*.5)*.9; if(abs(fract(cl)-.5)<(n2(vec2(floor(cl)*7.,vP.y*uStr*.7))-.60)*.45)S.col*=vec3(.72,.60,.62);
      if(vW.y<${SEA}.+1.5+1.3*n2(vec2(vP.x*uStr*3.,1.)))S.col*=vec3(.60,.56,.62); /* wet to the tide line */
      float hang=vP.y+uTop*(.10*n2(vP.xz*uStr*.9)+.03*abs(fract((vP.x-vP.z)*uStr*2.)-.5)); if(hang>uTop&&N.y>.18){S.col=mix(vec3(.56,.64,.33),vec3(.45,.56,.31),step(.6,n2(vP.xz*uStr*vec2(.5,2.))));S.hasShade=1.;S.shade=vec3(.24,.42,.34);S.th=.60;S.cut=0.;S.id+=.11;}`;
    const planes = 'if(vUv.y>.5&&S.th<.6){nl=vUv.x*2.-1.;S.id+=.02*(1.-vUv.x);}', rock = (o = {}, str = .45, top = 1e3) => ink(Object.assign({ color: '#e8c48a', shade: '#8c84a4', line: .55, self: .4, cut: .10, cutF: 2, decl: 'uniform float uStr,uTop;', uniforms: { uStr: { value: str }, uTop: { value: top } }, surf: rockSurf }, o));
    /* surf round a rock: a ring on the water whose white edge breathes in and out in scallops */
    const ringG = (() => { const g = new T.RingGeometry(.80, 1.75, 72, 1); g.rotateX(-Math.PI / 2); return g; })();
    const foam = (o = {}) => ink(Object.assign({ color: '#f8f6ea', emit: 1, line: .35, fog: .5, side: T.DoubleSide, surf: `
      float r=length(vP.xz), a=atan(vP.z,vP.x), br=.5+.5*sin(uT*1.1+vInst*1.9+sin(a*2.+vInst)*.9), sc=abs(sin(a*8.+n2(vec2(a*3.,vInst))*5.))*.09;
      float e=1.05+.20*br+sc+n2(vec2(a*6.+vInst*3.,uT*.25))*.18; if(r>e){ float e2=e+.10+.10*br; if(r>e2+.05||r<e2||n2(vec2(a*9.,vInst+floor(uT*.6)))<.42) { if(r>1.62-sc) discard; S.col=vec3(.27,.62,.68); S.line=0.; S.id+=.3; } }` }, o));
    /* what goes by at the true speed of the road counts from the metre where we came in, so it always passes in the same order,
       and all of it is low enough to go under the bill */
    const going = new T.Group(), L = 460, reef = [[-14, -126, 4, 5.5], [44, -112, 3, 3.6], [150, -120, 5, 6]]; scene.add(going);
    const spire = (seed, x, z, w, h, lean) => [lump(seed, w, w * .8, h, { ys: [0, .22, .5, .78, .94, 1], rs: [1.15, .84, .70, .60, .46, .22], n: 9, lean, cut: .16 }), { m: M4(x, 0, z) }];
    const stackG = merge([spire(4, -.12, 0, .62, 1, .16), spire(9, .42, .12, .42, .62, .1), spire(3, -.66, .16, .30, .34, -.2), spire(6, .86, .2, .2, .22, .2)]);
    const stackInk = o => rock({ color: '#c99a6b', shade: '#6b6384', ...o }, 3.2); going.add(scatter(stackG, stackInk({ wrap: L }), reef.length, i => { const [x, z, r, h] = reef[i]; return M4(x, SEA - .5, z, 0, i * 2.1, 0, [r, h, r]); }));
    yield;
    going.add(scatter(ringG, foam({ wrap: L }), reef.length, i => { const [x, z, r] = reef[i]; return M4(x, SEA + .15, z, 0, i, 0, [r * 1.02, 1, r]); }));

    /* two headlands. The near one carries the corniche on round the corner, the far one the lighthouse */
    const near = new T.Group(), farH = new T.Group(); scene.add(near, farH);
    near.add(mesh(lump(12, 62, 40, 38, { n: 46, cut: .10, planes: .6, ys: [0, .14, .30, .45, .475, .70, .84, 1], rs: [1.10, 1.0, .96, .93, .86, .80, .62, .2] }), rock({ cutF: 1, surf: rockSurf + planes + 'if(vP.y>16.9&&vP.y<19.6){S.id=vP.y<18.3?.77:.71;S.col=vP.y<18.3?vec3(.97,.88,.68):vec3(.74,.55,.38);S.cut=0.;}' }, .42, 28)));
    yield;
    near.add(mesh(ringG, foam(), 0, .2, 0)); near.children[1].scale.set(64, 1, 42);
    /* the tall sea stack belongs to the headland and keeps its place off the point */
    const stack = mesh(stackG, stackInk(), -84, -.5, 8), surf = mesh(ringG, foam(), -84, .2, 8); stack.scale.set(10, 21, 10); surf.scale.set(10.5, 1, 9.5); near.add(stack, surf);
    yield;
    farH.add(mesh(lump(23, 88, 40, 30, { n: 48, cut: .10, planes: .6 }), rock({ line: .4, cutF: .6, surf: rockSurf + planes }, .36, 25)), mesh(ringG, foam({ line: .2 }), 0, .2, 0)); farH.children[1].scale.set(92, 1, 42);
    yield;
    /* height of the ground on a headland, for standing things on it */
    const ray = new T.Raycaster(), crown = (g, x, z) => { ray.set(V(x, 200, z), V(0, -1, 0)); return ray.intersectObject(g.children[0])[0].point.y - .4; };
    const tower = merge([[new T.CylinderGeometry(1.9, 2.9, 19, 14), { color: '#fbf6e6', m: M4(0, 9.5, 0) }], [new T.CylinderGeometry(2.6, 2.3, .8, 14), { color: '#fbf6e6', m: M4(0, 19.3, 0), id: 1 }], [new T.CylinderGeometry(1.5, 1.5, 2.6, 10), { color: '#22406a', m: M4(0, 21, 0), id: 2 }], [new T.ConeGeometry(2.3, 2.6, 14), { color: '#d43d2a', m: M4(0, 23.6, 0), id: 3 }],
      [new T.BoxGeometry(9, 4.4, 6), { color: '#fbf6e6', m: M4(8.5, 2.2, 0), id: 4 }], [card([[-5.4, 4.2], [5.4, 4.2], [4.2, 7], [-4.2, 7]], { depth: 7 }), { color: '#d43d2a', m: M4(8.5, 0, -3.5), id: 5 }]]);
    farH.add(mesh(tower, ink({ line: .6, vcol: true, aid: true, cut: .3, cutF: 1.5 }), -34, crown(farH, -34, 6), 6));

    yield;
    /* white sails */
    const yacht = merge([[card([[-3, .1], [-2.6, -.6], [2.8, -.6], [4, .5]], { depth: 1.6 }), { color: '#fbf7ea', m: M4(0, .6, -.8) }], [card([[.35, 1.6], [.35, 11.5], [4.0, 1.9]]), { color: '#fdfaf0', id: 1 }], [card([[.05, 1.5], [.05, 12.4], [-3.6, 1.7]]), { color: '#fdfaf0', id: 2 }]]);
    const fleet = scatter(yacht, ink({ line: .5, vcol: true, aid: true, emit: 1, fog: .5, side: T.DoubleSide, vert: 'float a=.05*sin(uT*.8+inst*2.)+.10; p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy;' }), 3, i => M4([-13, 13, -40][i], 0, [0, -60, -260][i], 0, 0, 0, 1.15)); scene.add(fleet);

    yield;
    /* ---- the road, its verge, the parapet */
    scene.add(mesh(floor(260, 14, 1, 1), ink({ color: '#ecc183', shade: '#a87b52', line: .5, grain: .8, decl: 'uniform vec3 uPad[7];', uniforms: { uPad: { value: [[1.5, 0, .62], [3.3, .25, .6], [3.8, -.1, .7], [5.1, .05, .8], [6.4, 0, .55], [-2.2, 0, .8], [-1.1, -.12, .55]].map(q => V(...q)) } }, surf: `
      float x=vW.x+uS, z=vW.z; float rut=abs(abs(z)-.62)-.10+.05*(n2(vec2(x*.4,3.))-.5); S.col=mix(S.col,vec3(.96,.82,.58),aastep(-.04,-rut)*.75);
      /* short gouges in the dust, and pebbles */ float r0=z*11.+n2(vec2(x*.6,z*3.))*1.6, i=floor(r0); float th=(n2(vec2(x*1.3+i*7.,i*3.1))-.70)*1.5, aw=fwidth(r0)*.8; S.col=mix(S.col,vec3(.79,.56,.34),smoothstep(-aw,aw,th-abs(fract(r0)-.5))*step(.001,th)*sat(1.6-vD*.05));
      vec2 pc=vec2(x,z)*3.2, pi=floor(pc); float pr=length(fract(pc)-.5-.3*(vec2(h21(pi),h21(pi+9.))-.5)); S.col=mix(S.col,vec3(.70,.50,.36),step(pr,.10*step(.86,h21(pi+4.))));
      /* the shade of the great pine: its bough and seven pads */ float bx=mod(x-43.+37.,74.)-37.; if(abs(bx)<9.){float sz=z-1.42+.10*sin(bx*1.1),d=max(abs(sz)-.05,abs(bx-2.)-4.4); for(int i=0;i<7;i++){vec3 q=uPad[i];vec2 e=vec2(bx-q.x,sz-q.y);d=min(d,length(e*vec2(1.,2.6))-q.z*(1.+.22*(abs(fract(atan(e.y*2.6,e.x)*4.)-.5)*2.-.5)));} if(d<0.)S.col=S.shade;}
      /* grass creeping in from the wall and the bank */ float g=min(z+1.36,2.9-z)+.16*(n2(vec2(x*2.2,z*2.))-.5)+.05*abs(fract(x*7.)-.5); if(g<0.){S.col=vec3(.53,.60,.33);S.id+=.2;}` }), 0, 0, 5.3));
    /* beyond the wall: a shelf of rough grass and the brink */
    scene.add(mesh(floor(260, 6, 1, 1), ink({ color: '#7f9150', shade: '#3f6a55', line: .7, surf: `float x=vW.x+uS; if(vW.z<-5.2-1.6*n2(vec2(x*.35,1.))-.5*n2(vec2(x*1.4,5.)))discard; float r0=vW.z*6.+x*.8+n2(vec2(x,vW.z)*1.5)*3.; S.col=mix(S.col,vec3(.40,.52,.30),step(.72,fract(r0))*step(.45,n2(vec2(x*2.,floor(r0)))));` }), 0, -.05, -4.6));
    const stones = `float x=vW.x+uS, y=vP.y+.23, row=floor(y/.155), b=(x+row*.21+n2(vec2(x*.6,row*9.))*.22)/.44, i=floor(b); S.id+=mod(i*3.+row*5.,11.)*.043; S.col*=.88+.2*h21(vec2(i,row)); S.line=.55*sat(1.4-fwidth(b)*4.);`;
    scene.add(mesh(new T.BoxGeometry(260, .46, .34), ink({ color: '#d9c6a4', shade: '#8e8494', line: .7, surf: stones }), 0, .21, -1.78));
    scene.add(mesh(new T.BoxGeometry(260, .09, .44), ink({ color: '#efe1c2', shade: '#a2949c', line: .8, surf: 'float x=vW.x+uS, b=x/.92, i=floor(b); S.id+=mod(i,5.)*.07; S.col*=.94+.1*h11(i); S.line=.8*sat(1.4-fwidth(b)*4.);' }), 0, .475, -1.78));
    /* milestones: white, red capped */
    const mile = card([[-.15, 0], [-.15, .42], [-.11, .53], [0, .58], [.11, .53], [.15, .42], [.15, 0]], { depth: .16 });
    scene.add(scatter(mile, ink({ color: '#faf4e2', shade: '#a8a4b8', line: .9, wrap: 88, surf: 'if(vP.y>.38){S.col=vec3(.84,.24,.17);S.shade=vec3(.55,.16,.20);S.id+=.2;}' }), 2, i => M4(i * 44 - 38, 0, -1.50)));

    yield;
    /* ---- pines. Foliage is built of cut fans of needles, laid like roof tiles into flat pads */
    const fan = (() => { const pts = [[0, -.10]], n = 17; for (let i = 0; i <= n; i++) { const a = Math.PI * (-.10 + 1.20 * i / n), b = a + Math.PI * .60 / n, l = (.88 + .12 * Math.sin(i * 2.4)) * (.62 + .38 * Math.sin(Math.PI * (i + .5) / (n + 1))); pts.push([Math.cos(a) * l, Math.sin(a) * l * .92]); if (i < n) pts.push([Math.cos(b) * l * .55, Math.sin(b) * l * .52]); } return card(pts); })();
    const GREEN = ['#1d4a44', '#2b6350', '#38704e', '#568a50'];
    const pad = (out, r, x, y, z, w, s, tip = 0) => { const rows = 3; for (let j = 0; j < rows; j++) { const m = Math.max(2, Math.round((w / s) * (1.45 - j * .40))); for (let i = 0; i < m; i++) { const u = m > 1 ? i / (m - 1) * 2 - 1 : 0, ww = w * (1 - j * .27); out.push([fan, { color: GREEN[Math.min(3, (j === 0 ? 0 : j) + (r() > .72 ? 1 : 0))], id: 2 + ((i + j * 2) % 4), m: M4(x + u * ww + (r() - .5) * s * .4, y + (rows - 1 - j) * 0 + j * s * .52 - Math.abs(u) * s * .5 + u * tip, z - j * .05 + (i % 2) * .02 + (j === 0 ? .12 : 0), 0, 0, -u * .8 + (r() - .5) * .25, s * (.92 + r() * .3)) }]); } } };
    const barkSurf = `if(vC.g<vC.r*.9){float b=vP.y*5.+n2(vP.xy*4.)*2.6;S.col=mix(S.col,S.col*.62,step(.72,fract(b))*step(.4,n2(vP.xy*vec2(9.,3.))));}else{S.emit=1.;float a=atan(vUv.y+.12,vUv.x)*5.2;S.col=mix(S.col,S.col*1.22+vec3(.02,.03,.0),step(.5,fract(a))*step(.22,length(vUv)));}`;
    const pineInk = o => ink(Object.assign({ line: .55, vcol: true, aid: true, side: T.DoubleSide, cut: .5, cutF: 9, surf: barkSurf }, o));
    /* wind-bent trees, leaning away from the sea wind */
    const bent = seed => { const r = rng(seed), P = [], tr = [V(.6, -1.2, 0), V(.35, .3, 0), V(-.25, 1.5, .05), V(-.2, 2.6, 0), V(-1.0, 3.6, 0), V(-2.3, 4.2, 0)], c = { color: '#8a5a47' };
      P.push([tube(tr, t => .19 * (1 - t) + .035, { rs: 8 }), c], [tube([V(-.24, 1.9, 0), V(.7, 2.5, .1), V(1.5, 2.55, .1)], t => .075 - .05 * t, { rs: 6 }), c], [tube([V(-.2, 2.5, 0), V(-1.3, 2.6, .1), V(-2.0, 2.5, .15)], t => .07 - .045 * t, { rs: 6 }), c], [tube([V(-.6, 3.2, 0), V(.2, 3.75, .05), V(.55, 3.8, .05)], t => .06 - .035 * t, { rs: 6 }), c]);
      pad(P, r, 1.35, 2.55, .12, .8, .27); pad(P, r, -1.9, 2.5, .2, .9, .28); pad(P, r, .35, 3.8, .1, .8, .28); pad(P, r, -1.0, 4.0, 0, .95, .30, -.1); pad(P, r, -2.4, 4.2, .1, .85, .28, -.12); return merge(P); };
    yield;
    /* on the brink itself the wind lets nothing stand taller than the wall: old pines that have crept along the ground.
       They pass behind the bicycle, never behind the head */
    const creeper = (() => { const r = rng(5), P = [], c = { color: '#8a5a47' };
      P.push([tube([V(1.3, -.3, 0), V(.8, .22, 0), V(.1, .18, .05), V(-.7, .46, 0), V(-1.7, .52, 0)], t => .13 * (1 - t) + .03, { rs: 8 }), c], [tube([V(.5, .2, 0), V(.9, .5, .05), V(1.35, .58, .05)], t => .06 - .035 * t, { rs: 6 }), c]);
      pad(P, r, 1.3, .60, .1, .62, .2); pad(P, r, .15, .52, .12, .55, .19); pad(P, r, -.75, .68, .05, .75, .21, -.04); pad(P, r, -1.8, .60, .1, .6, .2, -.08); return merge(P); })();
    going.add(scatter(creeper, pineInk({ wrap: 130 }), 5, i => M4([-4, 31, 52, 74, 104][i], -.05, [-3.4, -4.4, -3.2, -4.8, -3.6][i], 0, [0, .2, -.1, .1, .2][i], 0, [.75, .8, .75, 1.2, 1][i])));
    yield;
    near.add(scatter(bent(7), pineInk({ line: .3, cut: 0 }), 5, i => { const x = [-46, -37, -33, -14, -8][i], z = [4, 12, 2, 20, 10][i]; return M4(x, crown(near, x, z), z, 0, [0, .3, -.2, .2, 0][i], 0, [1.5, 1.9, 1.3, 1.7, 1.4][i]); }));
    yield;
    /* the great pine, close to the eye */
    const big = (() => { const r = rng(8), P = [], c = { color: '#6d4238' };
      P.push([tube([V(.35, -.6, 0), V(.12, .6, 0), V(.16, 1.7, 0), V(-.12, 2.9, 0), V(-.3, 4.2, 0)], t => .24 - .06 * t, { rs: 14, seg: 30 }), c]);
      P.push([tube([V(0, 2.0, .05), V(1.1, 2.55, .1), V(2.3, 2.42, .15), V(3.6, 2.72, .1), V(5.0, 2.55, .1), V(6.3, 2.68, .1)], t => .13 - .10 * t, { rs: 8, seg: 36 }), c], [tube([V(2.3, 2.42, .15), V(2.9, 2.2, .2), V(3.35, 2.18, .2)], t => .05 - .03 * t, { rs: 6 }), c], [tube([V(-.1, 2.4, 0), V(-1.2, 2.75, .1), V(-2.4, 2.6, .1)], t => .10 - .07 * t, { rs: 8 }), c]);
      pad(P, r, 1.45, 2.50, .16, .55, .165); pad(P, r, 3.35, 2.13, .24, .55, .16); pad(P, r, 3.9, 2.68, .14, .6, .17); pad(P, r, 5.2, 2.47, .18, .8, .17, .05); pad(P, r, 6.5, 2.60, .18, .5, .165); pad(P, r, -2.2, 2.52, .18, .85, .17); pad(P, r, -1.0, 2.72, .14, .45, .16); return merge(P); })();
    yield;
    /* its bark in plates, each with its own key line */
    const plates = barkSurf.replace(/\{float b=.*?;\}/, `{vec2 c=vec2(vUv.x*8.,vP.y*3.1+vP.x*2.2+n2(vec2(vUv.x*8.,vP.y*2.+vP.x))*.7);c.x+=.5*mod(floor(c.y),2.)+n2(c*.9)*.5;vec2 i=floor(c);S.id+=.5+mod(i.x*3.+i.y*5.,11.)*.031;S.col*=.84+.32*h21(i);S.line=.62;}`);
    scene.add(mesh(big, pineInk({ line: 1, wrap: 74, cutF: 16, surf: plates }), 42, 0, 2.7));

    yield;
    /* gulls riding the updraught, seen from above */
    const half = [[0, .06], [.16, .12], [.42, .27], [.78, .24], [1.30, -.04], [.76, .10], [.42, .10], [.15, -.07]], gull = merge([[card([...half, [0, -.16], ...half.slice(1).reverse().map(([x, y]) => [-x, y])]), { color: '#fdfaf0' }]]);
    const gulls = scatter(gull, ink({ color: '#fdfaf0', line: .6, emit: 1, side: T.DoubleSide, wrap: 90, par: .75, vert: 'float a=abs(p.x);p.y+=a*a*.16*sin(uT*2.1+inst*2.)*step(-.1,sin(uT*.5+inst)); shift.y+=.6*sin(uT*.5+inst*2.1);', surf: 'if(abs(vP.x)>1.){S.col=vec3(.16,.20,.32);}' }), 4, i => M4([43, 48, 2, 81][i], [-2.4, -3.2, -2.8, -2.2][i], [-24, -27, -30, -22][i], 0, 0, [.22, -.12, .18, -.2][i], [1.15, .95, 1.1, 1][i])); scene.add(gulls);

    return { scene, update(f, p) {
      going.position.x = f.s - f.ls; gulls.position.x = .75 * going.position.x;
      /* near the road the cloud stands ahead of the bill and leaves the head against blue. A tall print goes without the low heaps at its end, which would peep over the bill */
      const c = close(p), slim = Math.max(0, 1.6 - f.asp); uCl.value = lerp(.02, -.03, p) + (.37 + .75 * slim) * ss(0, .3, c); uEnd.value = slim > 0 ? -.4 : -9;
      /* the points of the headlands stay clear of the bill: further over in a tall print, and while the eye is high */
      const over = (1 - c * c) * (slim * (.28 + .22 * p) + .17 * p);
      S0.put(farH, f, lerp(.98, .74, p) + slim * .42 + over, 330, SEA); S0.put(near, f, lerp(1.42, 1.08, p) + slim * .70 + over, 165, SEA);
      /* three yachts, always clear of the tail and the flag */
      S0.put(fleet, f, .075 - .02 * p - .5 * slim * c, 310, SEA);
    } };
  },
  build(k, scene, made) { scene.add(made.scene); return made; }
});
})();
