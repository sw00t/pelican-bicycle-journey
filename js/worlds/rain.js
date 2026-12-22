/* Station 3. Sudden Shower. 1,200 km, late afternoon.
   After Hiroshige's bridge in the rain: a long causeway of wet planks over a wide grey river, seen from above.
   Layers: willow and reeds close to; rain; the deck with its puddles; rail and reeds; a heron and a raftsman;
   two flat grey banks of trees going into mist; and a black cloud band with a scalloped edge across the top. */
(() => {
const PB = window.PB, { lerp, ss, V, G } = PB.kit, S0 = PB.shore, RIVER = -3;

PB.world('rain', {
  light: { dir: [.18, .90, .42], tint: '#e6ebe6', shade: '#74839a' }, fog: { color: '#bccac6', near: 16, far: 230 }, shadow: '#5b4c46', ink: '#1a2130', grain: 1,
  shot: p => ({ yaw: lerp(-31, -17, p), pitch: 11, size: lerp(3.9, 3.5, p), at: [-.12, -.13] }),
  /* one wet bird looks at another */
  act: p => ({ wet: 1, air: .5, rough: .3, look: p > .30 && p < .50 ? [9, 2.6, -5] : null }),
  /* all of the carving is done ahead of time, a few milliseconds per frame: every yield is a place to pause */
  *prep(k) {
    const { ink, sky, mesh, scatter, floor, tube, merge, card, ridge, M4, T, rng, fbm } = k, scene = new T.Group();
    const by = new T.Group(); scene.add(by);                                // the things she passes: they count from the metre where she came in
    const speed = { value: 1 }, crank = { value: 0 };                       // how fast the wheels throw water, 1 at a normal pace; how the pedals stand
    /* the causeway is a very shallow arch: everything standing on it follows this */
    const arch = 'float ax=max(0.,abs(org.x+shift.x)-10.); shift.y-=.0016*ax*ax;', archP = 'float ax=max(0.,abs(p.x)-10.); p.y-=.0016*ax*ax;';

    /* an overprint: a last colour block laid on top of everything, which leaves the key lines below it alone */
    const over = (o, strength = 1) => { const m = ink(Object.assign({ emit: 1, line: 0, side: T.DoubleSide, depthWrite: false }, o, { grain: strength / .49 })); return Object.assign(m, { transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); };

    /* sky: mist below, slate above, then the cloud: two flat tones with a scalloped lower edge */
    scene.add(sky({ stops: [[-1, '#bccac6'], [0, '#c6d2cc'], [.45, '#a3b3b3'], [1, '#6d7f88']], wobble: .02,
      decl: `float scal(float x,float n,float s){float c=x*n+s,i=floor(c),f=fract(c)-.5;return sqrt(max(0.,.27-f*f))*(.55+.9*h11(i+s*7.));}
        float band(float x,float n,float s){return max(scal(x,n,s),max(scal(x,n*.73,s+5.3)*1.15,scal(x,n*.41,s+2.7)*1.5));}`, surf: `
      float x=(uv.x+uDrag.x)*asp+uT*.006, y=1.-uv.y-uDrag.y*.35;
      float e1=.022+.125*band(x,7.6,1.3)+.05*(n2(vec2(x*1.3,1.))-.5), e2=-.008+.115*band(x*1.02+uT*.004,9.,8.1)+.05*(n2(vec2(x*1.1,6.))-.5);
      col=mix(col,mix(vec3(.36,.43,.48),vec3(.27,.33,.39),smoothstep(.15,.03,y)),1.-smoothstep(-px,px,y-e1));
      col=mix(col,mix(vec3(.17,.19,.25),vec3(.085,.095,.14),smoothstep(.10,.0,y)),1.-smoothstep(-px,px,y-e2));` }));

    yield;
    /* the river: celadon, with Hiroshige's one dark band of indigo drawn across it */
    scene.add(mesh(S0.water(k), ink({ line: 0, emit: 1, grain: 1, fog: .95, decl: S0.gouge, surf: `
      vec2 w=vec2(vW.x+uS,vW.z); float D=max(vD,1.), row, d2=D+6.*(n2(vec2(w.x*.02,D*.05))-.5);
      S.col=mix(vec3(.40,.53,.54),vec3(.56,.68,.65),smoothstep(18.,60.,D));
      S.col=mix(S.col,vec3(.17,.29,.39),smoothstep(26.,33.,d2)*(1.-smoothstep(36.,66.,d2))*.85);
      S.col=mix(S.col,S.col*vec3(.74,.82,.86),gouge(w*vec2(.5,1.)+30.,D,80.,.8,1.6,.02,row)*.8);
      S.col=mix(S.col,S.col*.35+vec3(.52,.57,.55),gouge(w,D,160.,2.,1.2,-.05,row)*.9);` }), 0, RIVER, 0));

    yield;
    /* the far bank, twice, flat grey, feet in the mist */
    const round = (x, s, g, r0, r1) => { let y = 0; for (let i = -1; i <= 1; i++) { const c = Math.round(x / g + i), cx = (c + .7 * (k.h1(c + s) - .5)) * g, r = r0 + r1 * k.h1(c * 1.7 + s), d = (x - cx) / r; if (Math.abs(d) < 1) y = Math.max(y, Math.sqrt(1 - d * d) * r * (.8 + .7 * k.h1(c * 2.3 + s))); } return y; };
    const crowns = (x, s) => Math.max(round(x, s, 7.5, 3, 3.6), .72 * round(x + 31, s + 2, 5, 2.2, 2.6)) * (.45 + .9 * k.n1(x * .035 + s)) + .35 * round(x, s + 4, 1.7, .9, .8);
    /* a few cryptomerias, tiered, standing out in twos and threes */
    const cedar = (x, s) => { const c = Math.round(x / 7), h = k.h1(c * 3.1 + s); if (h < .35 || k.n1(c * .23 + s) < .66) return 0; const d = Math.abs(x - c * 7) / 3.4; return Math.max(0, 1 - Math.pow(d, .85) - .20 * ((d * 4) % 1)) * (8.5 + 4.5 * h); };
    const bank = (c, s, h, mist) => mesh(ridge(1300, 2200, x => Math.max(crowns(x, s), cedar(x, s)) * h + 3 + 4 * fbm(x * .01, s) - .5 * Math.abs(Math.sin(x * 1.9)), -6), ink({ color: c, emit: 1, line: 0, fog: 0, grain: .9, surf: `S.col=mix(vec3(.745,.80,.78),S.col,smoothstep(0.,${mist}.,vP.y+5.*n2(vec2(vP.x*.03,2.))));` }));
    const b1 = bank('#93a3a5', 3, 1.1, 17); yield; const b2 = bank('#65767c', 9, .8, 12); scene.add(b1, b2);

    yield;
    /* ---- the deck: wet boards, puddles that keep a broken picture of what stands behind them */
    const RY = `/* what a puddle sees: the ray is turned up at the water and followed to the upright plane at depth zp */
      vec2 mirror(float zp){vec3 v=vW-cameraPosition;float t=(zp-vW.z)/v.z;return vec2(vW.x+v.x*t,-v.y*t);}
      float seg(vec2 p,vec2 a,vec2 b){p-=a;b-=a;return length(p-b*sat(dot(p,b)/dot(b,b)));}
      /* the rider in the plane z = 0, in a few flat shapes, back to front: far foot, body, neck, bill, scarf, basket, wheels, frame, near foot */
      void foot(vec2 m,vec2 d,inout vec3 c){ vec2 t=vec2(0.,.285)+d, a=vec2(-.19,.60)+d*.4; if(min(seg(m,a,t+vec2(-.03,.05))-.022,seg(m,t+vec2(-.02,.04),t+vec2(.12,.0))-.022)<0.)c=vec3(.84,.50,.24); }
      void rider(vec2 m,inout vec3 c){ if(abs(m.x-.12)>.95)return; vec2 d=.115*vec2(cos(uCrank),-sin(uCrank)); foot(m,-d,c);
        if(min(seg(m,vec2(-.26,1.04),vec2(.07,1.10))-.21+.22*max(0.,-.20-m.x),min(seg(m,vec2(-.08,.80),vec2(.04,.86))-.09,seg(m,vec2(.17,1.3),vec2(.22,1.74))-.065))<0.)c=vec3(.93,.93,.88);
        if(m.x>.28&&abs(m.y-1.70+.30*(m.x-.28))<.115-.15*(m.x-.28))c=vec3(.88,.52,.22);
        if(min(seg(m,vec2(.16,1.32),vec2(.29,1.29))-.05,seg(m,vec2(.16,1.32),vec2(-.48,1.20))-.05)<0.)c=vec3(.15,.24,.45);
        if(abs(m.x+.53)<.13&&abs(m.y-.82)<.09)c=vec3(.66,.47,.27);
        if(min(abs(length(m-vec2(-.46,.33))-.32),abs(length(m-vec2(.56,.33))-.32))<.024)c=vec3(.17,.20,.27);
        if(min(min(seg(m,vec2(0.,.285),vec2(.455,.66)),seg(m,vec2(-.15,.66),vec2(.42,.78))),min(min(seg(m,vec2(-.46,.33),vec2(0.,.285)),seg(m,vec2(-.46,.33),vec2(-.14,.64))),min(seg(m,vec2(0.,.285),vec2(-.15,.68)),seg(m,vec2(.45,.72),vec2(.56,.33)))))<.021)c=vec3(.72,.20,.16);
        foot(m,d,c); }`;
    scene.add(mesh(floor(180, 3.7, 90, 1), ink({ color: '#b98d5c', shade: '#6d5548', line: .7, uniforms: { uCrank: crank }, decl: 'uniform float uCrank;' + RY, vert: archP, surf: `
      float x=vW.x+uS, z=vW.z, b=x/.27, i=floor(b), f=fract(b), h=h11(i); S.id+=mod(i,7.)*.083; S.line=.65*sat(1.35-fwidth(b)*4.5);
      S.col=mix(vec3(.66,.50,.33),vec3(.52,.38,.28),h); S.col=mix(S.col,S.col*vec3(.74,.74,.80),step(.60,n2(vec2(x*20.+i*3.,z*1.3+i*9.)))*.7);
      /* the sky lying on the wettest boards */ float gl=n2(vec2(i*3.3,z*.9+i*5.)); S.col=mix(S.col,vec3(.70,.70,.62),step(.70,gl)*step(abs(f-.5),.40)*.75);
      float zz=z+.10*(h-.5), pud=n2(vec2(x*.42,zz*.95+3.))+.16*n2(vec2(x*1.9,zz*3.))+.13*smoothstep(1.1,.2,abs(z-.75))-.10*smoothstep(1.35,1.75,abs(z));
      if(pud>.74){ S.id=.913; S.line=.6; S.emit=1.; S.col=mix(vec3(.60,.70,.69),vec3(.76,.81,.77),smoothstep(-1.5,1.6,z));
        /* rings where the drops fall */ vec2 g=vec2(x,z)*1.9, c=floor(g); float ph=uT*1.2+h21(c)*9., n=floor(ph); ph-=n; vec2 o=fract(g)-.5-.42*(vec2(h21(c+n),h21(c+n+31.))-.5); float r=length(o), ring=(step(abs(r-ph*.30),.017)+step(abs(r-ph*.15),.013))*step(.35,h21(c+n+5.));
        /* the rail and the rider upside down, shaken along the ripples */ float sl=z*(9.+z)+x*.7, sh=(abs(fract(sl)-.5)-.25)*.085+.028*sin(uT*4.+sl*3.7)+.03*(n2(vec2(sl*2.3,uT*2.))-.5); vec2 m=mirror(-1.72); m.x+=sh+uS; float px2=abs(mod(m.x+1.2,2.4)-1.2);
        if((px2<.075&&m.y<.92)||abs(m.y-.80)<.06||abs(m.y-.42)<.04) S.col=vec3(.42,.38,.36);
        if(z>.03){ m=mirror(0.); m.x+=sh; rider(m,S.col); }
        S.col=mix(S.col,vec3(.93,.95,.91),min(ring,1.)*sat(1.6-vD*.06)*step(ph,.93)); }
      else { /* drops bursting on the boards */ vec2 g=vec2(x,z)*2.6, c=floor(g); float ph=uT*3.1+h21(c)*7., n=floor(ph); ph-=n; vec2 o=fract(g)-.5-.6*(vec2(h21(c+n+3.),h21(c+n+17.))-.5); float r=length(o*vec2(1.,1.3)); S.col=mix(S.col,vec3(.90,.92,.88),step(abs(r-.05-ph*.05),.012)*step(ph,.5)*step(.45,h21(c+n))*sat(1.5-vD*.07)); }` })));
    /* kerb beams on both sides, square rail and posts on the river side */
    const beam = o => ink(Object.assign({ color: '#8f6a4c', shade: '#4a3c42', line: .85, cut: .5, cutF: 14, vert: archP, surf: 'S.col*=.9+.2*n2(vec2((vW.x+uS)*2.,vW.y*30.)); if(N.y>.7)S.col=mix(S.col,vec3(.72,.72,.65),step(.52,n2(vec2((vW.x+uS)*1.6,3.)))*.8);' }, o));
    const bar = (h, d) => new T.BoxGeometry(180, h, d, 90, 1, 1);
    scene.add(mesh(bar(.17, .22), beam(), 0, .07, 1.76), mesh(bar(.36, .12), beam({ color: '#6f5344', line: .7 }), 0, -.2, 1.84), mesh(bar(.15, .2), beam(), 0, .06, -1.76), mesh(bar(.12, .13), beam(), 0, .80, -1.72), mesh(bar(.08, .08), beam({ line: .7 }), 0, .42, -1.72));
    const post = merge([[new T.BoxGeometry(.15, 1.0, .15), { m: M4(0, .48, 0) }], [new T.CylinderGeometry(.02, .125, .07, 4, 1), { m: M4(0, 1.015, 0, 0, Math.PI / 4, 0), id: 1 }]]);
    scene.add(scatter(post, ink({ color: '#9a7452', shade: '#4a3c42', line: .9, aid: true, cut: .5, cutF: 22, wrap: 96, vert: arch }), 40, i => M4(i * 2.4 - 48, 0, -1.72)));

    yield;
    /* ---- rain. Four curtains at four depths; inside a curtain all lines are parallel and evenly set out, and the curtains lean a little
       differently. Every line keeps the same cut width whatever its distance. The matrix carries x, z, the place in the beat (y) and the length */
    const quad = new T.BufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); quad.setAttribute('uv', new T.Float32BufferAttribute(8, 2)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const fall = (lean, w, top, H, v) => `vec3 d=normalize(vec3(${lean},-1.,0.)), a=vec3(org.x,${top.toFixed(1)},org.z)+d*mod(org.y+uT*${v.toFixed(1)},${H.toFixed(1)});
      vec3 at=a-d*length(M[1].xyz)*position.y, e=normalize(cross(d,cameraPosition-at)); float D=-(viewMatrix*vec4(at,1.)).z; w.xyz=at+e*position.x*${w.toFixed(2)}*uPx*D/(projectionMatrix[1][1]*uRes.y);`;
    const curtain = (m, n, gap, z, dz, len, H, seed) => scene.add(scatter(quad, m, n, (i, r) => M4((i - n / 2 + .35 * (r() - .5)) * gap + H * .12, (i * .618 % 1 + .12 * r()) * H, z + (r() - .5) * dz, 0, 0, 0, [1, len * (.75 + .5 * r()), 1]), seed));
    /* the nearest stands before the rider, so it is cut out hard instead of overprinted */
    curtain(ink({ color: '#2a3542', emit: 1, line: 0, fog: 0, grain: .3, side: T.DoubleSide, surf: 'if(abs(vP.x)>.42)discard;', vertw: fall('-.21', 5, 4.8, 6.8, 9.5) }), 44, .27, 1.95, .3, 2.1, 6.8, 1);
    curtain(over({ color: '#2f3c49', fog: .3, vertw: fall('-.27', 1.9, 6, 9.2, 9.5) }, .92), 92, .235, -2.4, .3, 3.4, 9.2, 2);
    curtain(over({ color: '#3b4a56', fog: .5, vertw: fall('-.20', 1.6, 9, 16, 12) }, .85), 110, .40, -9, 1, 6.2, 16, 3);
    curtain(over({ color: '#4a5b66', fog: .5, vertw: fall('-.25', 1.3, 16, 28, 17) }, .75), 130, .70, -24, 3, 11, 28, 4);

    yield;
    /* rings on the river */
    const ring = new T.RingGeometry(.86, 1, 26); ring.rotateX(-Math.PI / 2);
    scene.add(scatter(ring, over({ color: '#e4ebe5', fog: .9, wrap: 90, vert: `float c=uT*.9+inst*.377, n=floor(c), q=c-n; p.xz*=(.12+.75*q)*(q<.92?1.:0.); shift.x+=3.*(h11(n+inst)-.5); shift.z+=3.*(h11(n+inst*2.1)-.5);` }), 150, (i, r) => M4(r() * 90 - 45, RIVER + .02, -11 - 44 * r() * r()), 5));

    yield;
    /* ---- water flung up by the tyres: short curved cuts that follow the path of each drop */
    const streak = (() => { const pos = [], nor = [], uv = [], ix = [], n = 7; for (let i = 0; i <= n; i++) { const u = i / n; pos.push(u, -1, 0, u, 1, 0); nor.push(0, 0, 1, 0, 0, 1); uv.push(u, 0, u, 1); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; })();
    const spray = over({ color: '#f6f8f2', fog: 0, uniforms: { uV: speed }, vdecl: `uniform float uV;
      vec3 fling(float t,float i,float q){ float front=step(.74,fract(i*.618)), b=fract(i*.381966), a=.75*b+.25*h11(q+i*3.1), c=h11(q*2.1+i*1.9)-.5;
        vec3 o=vec3(front>.5?.42:-.72,.05+.10*a,0.), v=front>.5?vec3(-1.6-1.6*a,.7+.9*b,c*3.4):vec3(-1.5-2.2*a,.7+2.7*sqrt(b),c*1.0); return o+v*uV*t+vec3(0.,-4.9*t*t,0.); }`, vertw: `
      float i=inst, c=uT*(1.7+.5*h11(i))+h11(i*5.)*7., q=floor(c), life=.62, t=(c-q)*life, u=position.x;
      vec3 A=fling(max(t-u*.075,0.),i,q), B=fling(max(t-u*.075,0.)+.01,i,q); vec3 e=normalize(cross(normalize(B-A),cameraPosition-A));
      float wd=(.004+.009*h11(i*9.))*sin(3.1416*(.06+.94*(1.-u)))*step(.0,A.y)*step(.05,uV); w.xyz=A+e*position.y*wd;` });
    scene.add(scatter(streak, spray, 110, () => M4()));

    yield;
    /* ---- a grey heron going home through the rain, a little ahead of her and out over the water. Modelled flying towards +x */
    const wing = card([[0, .16], [.34, .23], [.62, .21], [.97, -.04], [.90, -.13], [.78, -.12], [.70, -.20], [.55, -.19], [.45, -.25], [.2, -.23], [0, -.18]]), lay = side => M4(0, .05, 0, -Math.PI / 2 * side, 0, -Math.PI / 2 * side);
    const heron = merge([[wing, { color: '#71859a', m: lay(1), id: 1 }], [wing, { color: '#71859a', m: lay(-1), id: 1 }], [new T.SphereGeometry(1, 16, 10), { color: '#8fa0b0', m: M4(0, 0, 0, 0, 0, -.05, [.36, .115, .11]), id: 3 }], [new T.ConeGeometry(.09, .3, 6), { color: '#5b6d80', m: M4(-.42, .01, 0, 0, 0, Math.PI / 2, [.5, 1, 1]), id: 4 }],
      [tube([V(.28, .02, 0), V(.42, -.09, 0), V(.50, -.02, 0), V(.47, .08, 0), V(.55, .115, 0)], t => .066 - .026 * t, { rs: 8 }), { color: '#e6e9e2', id: 5 }], [new T.SphereGeometry(.052, 10, 8), { color: '#eef0ea', m: M4(.575, .115, 0, 0, 0, 0, [1.3, .9, .9]), id: 5 }], [tube([V(.62, .135, 0), V(.52, .155, 0), V(.38, .13, 0)], t => .026 * (1 - t) + .004, { rs: 6 }), { color: '#222a38', id: 6 }], [tube([V(.62, .115, 0), V(.92, .08, 0)], t => .022 * (1 - t) + .004, { rs: 6 }), { color: '#d79a3e', id: 7 }],
      ...[-.025, .025].map(z => [tube([V(-.32, -.03, z), V(-.98, -.02, z)], .011, { rs: 5 }), { color: '#4a4636', id: 8 }])]);
    const flier = new T.Group(), body = mesh(heron, ink({ line: .7, vcol: true, aid: true, emit: 1, fog: .5, side: T.DoubleSide, vert: 'float a=abs(p.z), b=uT*7.5; if(a>.13)p.y+=(a-.13)*(.10+.62*sin(b))+max(0.,a-.45)*.75*sin(b-1.1); p.y+=.03*sin(b+3.);', surf: 'if(abs(vP.z)>.13&&(vP.x<-.03||abs(vP.z)>.68))S.col=vec3(.17,.21,.28);' })); body.rotation.y = .55; body.scale.setScalar(1.25); flier.add(body); scene.add(flier);

    yield;
    /* ---- reeds, bowed over by the shower, no taller than the rail. p.y runs up the blade; it bends as the square of its height */
    const blade = (() => { const g = new T.PlaneGeometry(1, 1, 1, 9); g.translate(0, .5, 0); return g; })();
    const bow = `float h=p.y, sw=.10*sin(uT*2.3+org.x*1.3+inst)*h*h, bd=.22+.50*h11(inst), wd=.10*(1.-h*h*.94)*(.45+.55*smoothstep(0.,.35,h))+.006+step(.62,h11(inst*3.7))*.075*smoothstep(.76,.86,h)*smoothstep(1.02,.90,h);
      vec2 along=normalize(vec2(-3.*bd*h*h-.2*bd,1.-1.05*bd*h*h)); p=vec3(-(bd*h*h*h+.2*bd*h+sw),h*(1.-.35*bd*h*h),0.); p.xy+=vec2(along.y,-along.x)*position.x*wd/length(M[0].xyz);`;
    const reedInk = ink({ line: .3, fog: .45, side: T.DoubleSide, emit: 1, vert: bow, wrap: 84, surf: 'if(vP.y>.77&&h11(vInst*3.7)>.62)S.col=vec3(.80,.72,.52);' }), RC = ['#22403c', '#4b6a45', '#7f8d4c', '#2c4f46', '#66793f'];
    const clump = [[14, -4.6], [46, -5.2], [71, -4.2], [75, -5.4]];
    by.add(scatter(blade, reedInk, 128, (i, r) => { const [x, z] = clump[i % 4], s = 2.9 + 1.0 * r(); return { m: M4(x + (r() + r() - 1) * 1.5, RIVER - .1, z + (r() - .5) * 1.2, 0, 0, 0, [s, s, 1]), color: RC[Math.floor(r() * 5)] }; }, 11));

    yield;
    /* ---- willow: strands with narrow leaves, hanging into the top of the print */
    const leaf = card([[0, 0], [.035, -.05], [.03, -.13], [0, -.21], [-.012, -.10]]);
    const strand = (() => { const r = rng(6), P = [[tube([V(0, 0, 0), V(0, -1, 0)], .007, { rs: 4, seg: 10, straight: 1 }), { color: '#4b5a44' }]]; for (let i = 0; i < 17; i++) { const y = -.08 - i * .054; P.push([leaf, { color: ['#6f8c5c', '#8fa86a', '#547456'][i % 3], id: 1 + i % 3, m: M4(0, y, .006 * (i % 3), 0, (r() - .5) * .8, (i % 2 ? 1 : -1) * (.45 + .3 * r()), .8 + .35 * r()) }]); } return merge(P); })();
    by.add(scatter(strand, ink({ line: .6, vcol: true, aid: true, emit: 1, side: T.DoubleSide, wrap: 71, vert: 'float h=-p.y; p.x-=h*h*(.20+.10*sin(uT*1.9+org.x*1.1)+.03*sin(uT*4.+inst)); if(abs(org.x+shift.x)>14.)p*=0.;' }), 42, (i, r) => M4(46 + i * .15 + (r() - .5) * .1, 3.75, 2.2 + (r() - .5) * .7, 0, 0, 0, [1, .70 + .55 * r() * Math.sin((i + .5) / 42 * Math.PI), 1]), 13));

    yield;
    /* the raftsman, under his straw cape */
    const logs = []; for (let i = 0; i < 6; i++) logs.push([new T.CylinderGeometry(.2, .2, 6.5 + (i % 3) * .7, 7), { color: i % 2 ? '#8c6e52' : '#7a5d48', id: i % 3, m: M4((i % 3) * .2, 0, i * .38 - 1, 0, 0, Math.PI / 2) }]);
    const raft = merge([...logs, [new T.ConeGeometry(.62, 1.35, 9), { color: '#c0a066', id: 4, m: M4(-1.7, .95, 0) }], [new T.ConeGeometry(.62, .34, 12), { color: '#d9c48a', id: 5, m: M4(-1.62, 1.86, 0, 0, 0, -.12) }], [tube([V(-1.2, 1.3, .3), V(-3.1, -.3, .6)], .045, { rs: 5 }), { color: '#4a3c42', id: 6 }], [tube([V(-1.2, 1.3, .3), V(-.2, 2.6, .1)], .045, { rs: 5 }), { color: '#4a3c42', id: 6 }]]);
    const rafted = mesh(raft, ink({ line: .55, vcol: true, aid: true, fog: .7, vert: 'p*=1.4; shift.y+=.05*sin(uT*1.2);' }), 123, RIVER + .12, -52); scene.add(rafted);

    return { scene, update(f, p) {
      by.position.x = f.s - f.ls; rafted.position.x = 113 - .8 * f.ls;      /* he never drifts as far as the bird's head */
      /* she catches the heron up, they go along together for a while, and it draws away */
      const slim = Math.max(0, 1.5 - f.asp), X = lerp(1.2, .77 - .02 * slim, ss(.04, .34, p)) + .5 * ss(.46, .70, p);
      S0.put(flier, f, X, 23 + 8 * slim, f.cam.position.y + (.745 + .015 * Math.sin(f.t * .9) + .16 * ss(.44, .62, p) - G.uHor.value) * (11.5 + 4 * slim)); flier.position.x += f.cam.position.x; flier.position.z += f.cam.position.z;
      speed.value = Math.min(1.3, f.v / 5.5); crank.value = f.crank % k.TAU;
      S0.put(b1, f, .60 - .05 * p, 250, RIVER); S0.put(b2, f, .42 - .12 * p, 165, RIVER);
    } };
  },
  build(k, scene, made) { scene.add(made.scene); return made; }
});
})();
