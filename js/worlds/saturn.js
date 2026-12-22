/* Station 6. Saturn: 1.4 billion km. She rides the ring plane itself, a road of ice in the
   middle of thousands of lanes, each keeping its own speed round the planet. The rings are
   real circles about the globe; far from the rider the sheet lifts a little, so that the
   whole ring can be seen going up and away round the back. */
(() => {
const { ss, lerp } = PB.kit, D = 420, R = 101, LIFT = 27, BOWL = .00036;       // distance to the planet's axis, its radius, how far its centre stands above the sheet
const SUN = [-.80, .40, .46];

/* lanes: lane 0 is the road; they widen with distance from it, negative ones lie outside */
const LANES = `uniform float uLs; const float D=${D}.;
float laneOf(float rr){float a=abs(rr)-1.35; return a<0.?0.:sign(rr)*(1.+floor(log2(1.+a/1.7)*2.4));}
float speed(float l){return clamp(1.-.045*l,.22,1.5);}
/* one broad gap, from 7 to 96 metres behind the road: she is always seen against its dark */
bool gapLane(float l){return l==3.||(l>5.5&&l<14.5)||l==16.||l==-4.;}
float bowl(vec2 p){float d=max(0.,length(p)-9.);return ${BOWL.toFixed(6)}*d*d;}
`;

PB.world('saturn', {
  light: { dir: SUN, tint: '#fff2dc', shade: '#8a6d8c' }, fog: { color: '#c79a8a', near: 120, far: 1500 }, shadow: '#7d6079', ink: '#24142c', grain: 1,
  /* she comes in under a globe too big for the print; then we swing round to the front and the lens opens until all of it is there.
     The yaw is worked out from where the globe should stand across the print, so that it holds on any shape of paper */
  shot: (p, asp) => {
    const t = ss(0, 1, p), fov = lerp(34, 55, t), x = lerp(-.24, -.22, t), wide = 2 * Math.tan(fov * Math.PI / 360) * asp, globe = lerp(.51, .57, t) - .5 - x * Math.min(1, asp / 1.5);
    return { yaw: Math.atan(globe * wide) * 180 / Math.PI, pitch: lerp(9.8, 14.4, t), size: lerp(3.7, 4.9, t), fov, at: [x, lerp(-.25, -.30, t)], ty: .9 };
  },
  act: p => ({ rough: .28, air: .1, g: .1, look: p > .15 && p < .75 ? [6, 3, -8] : null }),
  build(k, scene) {
    const { ink, sky, mesh, scatter, V, T, M4, n2, h1 } = k, U = { uLs: { value: 0 } };

    /* ---- plum sky, dusty rose towards the ice ---- */
    scene.add(sky({ stops: [[-1, '#24122f'], [0, '#3a1e44'], [.07, '#8d5669'], [.13, '#8a5169'], [.30, '#5d3659'], [.62, '#351f45'], [1, '#1d1231']], wobble: .05, grain: .5, decl: `
      float stars(vec2 p,float n,float keep){vec2 g=p*n,i=floor(g);float a=h21(i+.7);if(a>keep*(.2+1.6*n2(p*2.1+n)))return 0.;float b=h21(i+5.3);vec2 f=fract(g)-.5-(vec2(h21(i+2.1),b)-.5)*.6;float r=.03+.13*b*b*b*b;return 1.-smoothstep(r-.02,r+.03,length(f));}`, surf: `
      vec2 Q=vec2(q.x*asp,q.y); float s=stars(Q,24.,.22)+stars(Q+7.,44.,.2); col=mix(col,vec3(.98,.90,.78),sat(s)*smoothstep(.06,.4,h));` }));

    /* ---- the planet ---- */
    const tilt = Math.atan(2 * BOWL * D), Ll = V(...SUN).normalize().applyAxisAngle(V(1, 0, 0), -tilt);
    const ball = mesh(new T.SphereGeometry(1, 80, 48), ink({ color: '#e9cf9c', line: 1, fog: 0, grain: 1, cut: .10, cutF: 150, th: .02, uniforms: { uSunL: { value: Ll } },
      /* a wide lens draws a globe near the edge as an egg: squeeze it back, a globe is printed round */
      vertw: 'vec3 a=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]),d=normalize(org-cameraPosition),e=a-d*dot(a,d); e/=max(length(e),1e-4); w.xyz+=e*dot(w.xyz-org,e)*(dot(a,d)-1.);', decl: 'uniform vec3 uSunL;', surf: `
      vec3 P=vP*vec3(1.,.9,1.); float lat=asin(clamp(vP.y,-1.,1.)), lon=atan(vP.x,vP.z)+uT*.012;
      float y=lat+.010*(n2(vec2(lon*9.,lat*14.))-.5)+.016*(n2(vec2(lon*3.+5.,lat*5.))-.5);
      /* belts and zones, each one flat colour with its own edge */
      float e[11]=float[11](-1.05,-.72,-.50,-.33,-.17,.07,.21,.38,.55,.78,1.08); float b=0.; for(int i=0;i<11;i++)b+=step(e[i],y);
      vec3 c=b<1.?vec3(.62,.44,.47):b<2.?vec3(.78,.55,.50):b<3.?vec3(.90,.73,.54):b<4.?vec3(.82,.58,.50):b<5.?vec3(.93,.80,.61):b<6.?vec3(.975,.91,.76):b<7.?vec3(.88,.68,.45):b<8.?vec3(.95,.84,.65):b<9.?vec3(.82,.59,.52):b<10.?vec3(.91,.75,.59):b<11.?vec3(.75,.54,.53):vec3(.56,.43,.52);
      /* finer threads inside each belt, and a few festoons */
      float th=n2(vec2(lon*1.6+b*7.,y*64.)); c=mix(c,c*vec3(.90,.84,.82),aastep(.60,th)); c=mix(c,mix(c,vec3(1.,.96,.84),.55),aastep(.72,n2(vec2(lon*2.4+b*3.,y*46.+20.))));
      S.col=c; S.id+=b*.041; S.line=.30; if(vW.y<30.)discard;      /* never seen through the gaps in front */
      /* the shadow of the rings: thin dark lines curving over the globe */
      vec3 sq=P-uSunL*(P.y/uSunL.y); float r=length(sq.xz), w=fwidth(r)*.7+1e-5; if(P.y<0.){ float a=smoothstep(1.24-w,1.24+w,r)*smoothstep(2.27+w,2.27-w,r); 
        float f=fract(r*7.5+.3), g=r<1.52?.72:r<1.95?.34:r<2.03?1.:.55;            /* thin C ring, dense B, the Cassini gap, A */
          if(a>.5&&(f>g||w>.030)){S.col=c*vec3(.42,.29,.40);S.id+=.013;}}
      S.shade=mix(c*vec3(.30,.20,.33),vec3(.17,.10,.21),.45); S.hasShade=1.;` }), 0, 0, -D);
    ball.rotation.x = tilt; scene.add(ball);

    /* ---- the sheet of the rings: circles about the planet, one mesh, lanes drawn in the shader ---- */
    const rows = [], N = 150, pos = [], ix = []; for (let i = 0; i <= 20; i++) rows.push(-52 * Math.pow(1 - i / 20, 2.2)); for (let i = 1; i <= 40; i++) rows.push(284 * Math.pow(i / 40, 2.4));
    rows.forEach((rr, i) => { for (let j = 0; j <= N; j++) { const s = j / N * 2 - 1, a = Math.sign(s) * Math.pow(Math.abs(s), 2.6) * Math.PI, r = D - rr, x = Math.sin(a) * r, z = Math.cos(a) * r - D, d = Math.max(0, Math.hypot(x, z) - 9); pos.push(x, BOWL * d * d, z); if (i < rows.length - 1 && j < N) { const q = i * (N + 1) + j; ix.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
    scene.add(mesh(g, ink({ color: '#ead7b8', emit: 1, line: .4, grain: .9, side: T.DoubleSide, uniforms: U, decl: LANES, surf: `
      vec2 p=vW.xz-vec2(0.,-D); float r=length(p), rr=D-r, l=vD>150.&&abs(rr)<12.?6.:laneOf(rr), ar=atan(p.x,p.y)*D+uLs*speed(l), near=sat(1.25-vD*.022), h=h11(l+4.);
      vec3 c=l==0.?vec3(.945,.92,.87):l==2.||l==12.||l==-3.?vec3(.955,.895,.79):l==5.?vec3(.86,.67,.60):l==4.||l==10.?vec3(.84,.65,.47):h<.28?vec3(.94,.86,.72):h<.5?vec3(.87,.70,.52):h<.70?vec3(.83,.65,.60):h<.88?vec3(.91,.79,.67):vec3(.74,.57,.59);
      c=mix(c,c*vec3(.88,.80,.82),aastep(.56,n2(vec2(ar*.035+l*5.,rr*(5./(1.+abs(rr)*.10))+l*3.)))); S.id=.30+fract(l*.137)*.5; S.line=.55*sat(1.4-vD*.004); float fw=fwidth(rr); S.line*=1.-smoothstep(.5,1.8,fw);
      bool gap=gapLane(l);
      /* close to, the ice breaks up into pebbles and grit */
      if(vD<22.){float edge=n2(vec2(ar*.8,l*7.)); for(int i=0;i<2;i++){float f=i==0?1.3:3.4; vec2 q=vec2(ar,rr)*f, a=floor(q+l*3.), b=fract(q+l*3.)-.5-(vec2(h21(a+3.),h21(a+9.))-.5)*.55; float s=h21(a+.5), rad=(.08+.26*s*s)*(l==0.?.5:1.), d=length(b*vec2(.8,1.)+.05*(n2(q*4.)-.5));
          if(s>(l==0.?.95:.93)&&!gap&&d<rad&&float(i)*vD<18.){c=b.x+b.y*.7>rad*.30?vec3(.60,.45,.53):mix(vec3(.98,.95,.88),vec3(.94,.83,.70),step(.6,h21(a+1.))); S.id=.03+fract(s*7.)*.2; S.line=(i==0?.5:.15)*sat(1.5-vD*.06); break;}}}
      if(l==0.&&S.id>.25)S.line*=step(1.29,abs(rr));      /* keep the road clean under her shadow */
      if(gap)discard;
      if(l==0.){float az=abs(rr); if(az<.034&&vW.x<-.46){c=vec3(.70,.62,.68);S.line=0.;}}
      /* the planet's own shadow lies across the rings behind it: the violet of the sky, the lanes running on faintly through it, no line round it */
      vec3 s=normalize(vec3(${SUN.join()})); vec2 u=normalize(s.xz); float al=dot(p,u), ac=abs(p.x*u.y-p.y*u.x); bool dark=al<0.&&ac<${R}.; if(dark){c=mix(vec3(.225,.125,.265),c*vec3(.36,.25,.40),.55);S.id=.91;S.line=S.fog=0.;}
      /* the inner ring is thin, more gap than ice */
      if(r<196.){float o=.30+.42*smoothstep(196.,135.,r), w=fw*.10+.01, a=abs(fract(r*.082)-.5)*2.; c=mix(c,dark?vec3(.18,.10,.22):vec3(.27,.15,.32),mix(1.-smoothstep(o-w,o+w,a),o,smoothstep(.25,.7,w))); S.line=0.;}
      S.col=c;` })));

    /* ---- boulders of ice, thousands, each in its lane ---- */
    const rock = (seed, n) => { const g = new T.IcosahedronGeometry(1, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), s = .68 + .62 * n2(v.x * 1.6 + seed, v.y * 1.8 + v.z * 2.1 + seed); p.setXYZ(i, v.x * s, v.y * s, v.z * s); } g.computeVertexNormals(); return g; };
    const ICE = ['#f6eedd', '#f1dfc2', '#e9c9a0', '#dfb3a0', '#f6eedd', '#efe6da'];
    const lane = l => { const e = n => 1.7 * (Math.pow(2, n / 2.4) - 1), a = Math.abs(l); return [1.35 + e(a - 1), e(a) - e(a - 1)]; };        /* inner edge and width, same sum as laneOf() */
    const FLOW = L => `float rr=-org.z, l=laneOf(rr), a=mod(org.x-uLs*speed(l)+${(L / 2).toFixed(1)},${L.toFixed(1)})-${(L / 2).toFixed(1)}, r=D-rr, w=a/D; vec2 o=vec2(sin(w)*r,cos(w)*r-D); shift=vec3(o.x,org.y+bowl(o),o.y)-org;
      float q=uT*(.12+.3*h11(inst))+inst, cs=cos(q), sn=sin(q); p.xz=mat2(cs,sn,-sn,cs)*p.xz; n.xz=mat2(cs,sn,-sn,cs)*n.xz; p*=smoothstep(${(L / 2).toFixed(1)},${(L / 2 - 14).toFixed(1)},abs(a));`;
    /* they keep company: a big one with its splinters round it, then a long rest. Per lane: groups, stones in each, and the size
       of the biggest in metres. The large ones lay a shadow on the ice */
    const stream = (seed, detail, L, plan) => {
      const list = plan.flatMap(([l, n, m, big]) => Array.from({ length: n * m }, (_, i) => [l, big, ((i / m | 0) + .7 * h1(seed + l * 7 + (i / m | 0))) / n, i % m])), g = rock(seed, detail), [sx, sy, sz] = V(...SUN).normalize().toArray(), place = (i, r) => {
        const [l, big, at, nth] = list[i], [a, w] = lane(l), s = Math.min(w * .42, big * (nth ? .10 + .34 * r() * r() : .45 + .55 * h1(at * 37 + l))), e = Math.min(.5, s * 1.1 / w), mid = .5 + .5 * (h1(at * 91 + l) - .5) * (1 - 2 * e), t = nth ? Math.min(1 - e, Math.max(e, mid + (r() - .5) * 4 * big / w)) : mid;
        return { m: M4((at - .5) * L + (nth ? (r() - .5) * big * 7 : 0), s * .35, -Math.sign(l) * (a + w * t), r() * 6, 0, r() * 6, [s * (1 + .5 * r()), s, s]), color: ICE[Math.floor(r() * 6)] }; };
      scene.add(scatter(g, ink({ color: '#fff', shade: '#7f5d7c', line: .8, cut: .2, cutF: 4, grain: .5, uniforms: { uLs: U.uLs }, vdecl: LANES, vert: FLOW(L), vertw: 'w.y=max(w.y,bowl(w.xz)-.01);', surf: 'S.line*=sat(1.2-vD*.006); if(nl>.74)S.col=mix(S.col,vec3(.99,.965,.90),.75);' }), list.length, place, seed));
      if (detail) scene.add(scatter(g, ink({ color: '#7b5a72', emit: 1, line: 0, id: .29, ids: 1, grain: .6, side: T.DoubleSide, uniforms: { uLs: U.uLs }, vdecl: LANES, vert: FLOW(L), vertw: `float h=max(0.,w.y-bowl(w.xz)); w.xz-=vec2(${(sx / sy).toFixed(4)},${(sz / sy).toFixed(4)})*h; w.y=bowl(w.xz)+.02+.0006*length(w.xz);` }), list.length, place, seed));
    };
    const adrift = (seed, x, y, z, s) => scene.add(scatter(rock(seed, 1), ink({ color: '#f1dfc2', shade: '#7f5d7c', line: .8, cut: .2, cutF: 4, grain: .5, uniforms: { uLs: U.uLs }, vdecl: LANES, vert: FLOW(300), surf: 'if(nl>.74)S.col=vec3(.98,.95,.87);else if(nl<.42)S.col=vec3(.86,.70,.62);' }), 5, (i, r) => i ? M4(x + (r() - .3) * s * 5, y + (r() - .5) * s, z + (r() - .5) * 3, r() * 6, 0, r() * 6, s * (.08 + .16 * r())) : M4(x, y, z, .3, 0, .2, [s * 1.35, s, s]), seed));
    stream(3, 0, 120, [[1, 6, 5, .16], [-1, 6, 5, .16], [-2, 4, 5, .24], [4, 4, 6, .22], [5, 3, 6, .20]]);
    stream(14, 1, 300, [[-3, 8, 4, .42], [15, 8, 6, 4.2], [17, 5, 5, 5]]);
    /* and one great one adrift in the gap ahead. It keeps almost her pace, so it never comes as far as the head */
    adrift(5, 52, -5.8, -82, 4.2);

    /* ---- two moons, lit from the same side ---- */
    const moon = (x, y, z, r, col, sh) => scene.add(mesh(new T.SphereGeometry(r, 40, 28), ink({ color: col, shade: sh, line: .7, fog: 0, cut: .25, cutF: 9 / r * 3, surf: `float c=n2(vP.xy*${(5 / r).toFixed(4)}+3.); S.col=mix(S.col,S.col*vec3(.86,.80,.80),aastep(.60,c));` }), x, y, z));
    moon(-545, 250, -900, 29, '#f0dcb6', '#3a2147'); moon(-318, 268, -1000, 9, '#f4ece0', '#3a2147');

    /* as the lens opens the globe draws in a little, or its crown would never clear the edge of the print */
    return { update(f, p) { const t = ss(0, 1, p), r = R - 21 * t; U.uLs.value = f.ls; ball.scale.set(r, r * .9, r); ball.position.y = BOWL * D * D + LIFT - 6 * t; } };
  }
});
})();
