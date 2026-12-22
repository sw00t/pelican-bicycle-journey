/* Station 8. The dark. A light-year and more of nothing, then a small red star. */
(() => {
const { V, C, lerp, clamp, ss, ink, sky } = PB.kit, { keys, FOV } = PB.space;
const DAWN = .56, PROXIMA = .80;                                           // where the red star first shows; where we reach it (4.25 light-years)

/* the lamp's light is held to a cone; the road answers it in flat steps */
const LAMP = PB.MOUNT.lamp;
/* what falls on the rider: [p, direction, lit, shaded, key line]. The key block is printed pale here, a white-line cut. The last row is
   for the rider in front of the star, dark against it: it comes with the star and not with p */
const mood = [[DAWN + .04, [.80, .34, -.30], '#ffe7b8', '#3f548c', '#8294c6'], [PROXIMA, [.84, .36, -.16], '#ff8a54', '#5e3566', '#c4604a'], [.91, [.70, .42, -.34], '#ff8a54', '#5a3260', '#f0a878']], against = [[.42, .50, -.72], '#ff8450', '#472843', '#1a0a14'];
const light = { dir: [...mood[0][1]], tint: mood[0][2], shade: mood[0][3] }, c = C('#fff'), c2 = C('#fff'), blend = (a, b, t) => '#' + c.set(a).lerp(c2.set(b), t).getHexString();

/* the star's place in the print: x, y from the lower left in print units, and its radius as a share of the height. It keeps clear of the
   head until it is large, higher up in a tall print, and then moves in behind it quickly */
const star = (p, asp) => { const tall = ss(1.7, 1, asp), l = (a, b) => lerp(a, b, tall); return {
  x: keys(p, [[DAWN, .80], [PROXIMA, l(.76, .56 + .2 * asp)], [.89, l(.72, .53 + .21 * asp)], [.955, l(.54, .53)], [1, .49]]),
  y: keys(p, [[DAWN, l(.37, .45)], [PROXIMA, l(.49, .70)], [.89, l(.49, .72)], [.955, l(.475, .54)], [1, l(.475, .5)]]),
  r: keys(p, [[DAWN, .0], [.64, .012], [.72, .06], [PROXIMA, .20], [.90, .32], [1, .40]]) * Math.min(1, asp * .8) }; };
const turn = p => keys(p, [[0, 20], [.45, -8], [.75, -14], [1, -6]]), place = (p, asp) => [keys(p, [[0, -.14], [.5, -.24], [.8, -.2], [1, -.03]]) * (asp < 1 ? 1.5 : 1), keys(p, [[0, -.16], [1, -.22]])];

PB.world('dark', {
  light, fog: { color: '#070b18', near: 300, far: 6000 }, shadow: null, ink: '#8294c6', grain: 1,
  shot: (p, asp) => ({ yaw: turn(p), pitch: keys(p, [[0, 9], [.5, 4], [1, 1.6]]), size: keys(p, [[0, 4.4], [.36, 5.5], [.62, 4.5], [.80, 4.4], [1, 3.8]]), at: place(p, asp) }),
  act: p => ({ rough: .05, air: 0, g: 0, lamp: 1, look: p > DAWN + .06 ? [30, 5 + p * 4, -16] : null }),
  build(k, scene) {
    const U = { uStar: { value: k.V(.8, .4, 0) }, uPlanet: { value: k.V(0, 0, 0) }, uHead: { value: new k.T.Vector4(9, 9, 9, 9) }, uClear: { value: 0 } };
    scene.add(sky({ stops: [[-1, '#0c1226'], [.1, '#090e1e'], [1, '#05070f']], grain: .4, uniforms: U, decl: `uniform vec3 uStar,uPlanet; uniform vec4 uHead; uniform float uClear;
      /* how far, in the star's radii, it is from a place in the corona to the line from the bird's head to the tip of its bill */
      float clear(vec2 c){ vec2 b=uHead.zw-uHead.xy; return length(c-uHead.xy-b*sat(dot(c-uHead.xy,b)/dot(b,b))); }
      /* one ring of n gouge strokes between radii r0 and r1; skip 0..1 leaves some out, and so does the bird's head */
      float stroke(float a,float x,float n,float r0,float r1,float skip,float seed){ float k=a/TAU*n+seed, i=mod(floor(k),n), f=abs(fract(k)-.5), h=h11(i+seed), l=max(r1-r0,.01)*(.35+.65*h), m=(x-r0-.05*h11(i*3.+seed))/l, am=(floor(k)+.5-seed)/n*TAU; vec2 e=vec2(cos(am),sin(am));
        float w=.54*smoothstep(uClear,uClear*1.7,min(clear(e*(r0+l*.25)),clear(e*(r0+l*.85)))); return aastep(0.,w*pow(max(m,0.),.4)*(1.-m)-f)*step(0.,m)*step(m,1.)*step(.1,w)*step(skip,h11(i*7.3+seed)); }`, surf: `
      /* black is still printed from wood: long pale grain, cut round a few knots */
      float g=fbm(vec2(uv.x*asp*1.1+2.,uv.y*7.)), ln=abs(fract(g*17.+uv.y*5.)-.5)*2.;
      col*=1.+.42*smoothstep(.72,.98,ln)*(.4+.6*n2(vec2(uv.x*asp*6.,uv.y*60.)));
      /* the red sun: c from its centre, x in radii, e a unit vector for noise that joins up all the way round */
      vec2 c=vec2((q.x-uStar.x)*asp,q.y-uStar.y); float R=uStar.z;
      if(R>.0005){
        float r=length(c), x=r/R, a=atan(c.y,c.x), big=smoothstep(.02,.08,R); vec2 e=c/max(r,1e-4);
        col=mix(col,vec3(.135,.028,.060),big*pow(sat(1.-(x-1.)/2.6),2.2)*.9);
        float tongue=n2(e*2.6+vec2(40.,uT*.10)), lick=n2(e*9.+vec2(uT*.25,60.)), edge=1.+(.05*(lick-.5)+.03*(tongue-.5))*big;
        float rays=stroke(a,x,132.,1.06,1.20+.16*tongue,.10,3.)+stroke(a,x,88.,1.24+.10*tongue,1.52+.40*tongue,.34,17.)+stroke(a,x,52.,1.62,1.95+.9*tongue,.62,31.);
        col=mix(col,mix(vec3(.80,.19,.12),vec3(.42,.07,.09),smoothstep(1.05,2.2,x)),sat(rays)*big);
        /* a loop of fire standing on the edge */
        float loop=abs(length((c/R-vec2(-.82,.57))*vec2(1.,1.12))-.20-.05*(lick-.5)); col=mix(col,vec3(.86,.25,.14),aastep(-.020,-loop)*big);
        /* the face: flat reds, darker towards the limb, a few cool spots, cut in long level strokes */
        float s=aastep(-edge,-x); vec2 b=c/R; float bend=1./sqrt(max(.10,1.-dot(b,b)*.90)); vec2 m=b*bend;
        float v=fbm(vec2(m.x*1.5,m.y*3.4)+4.), limb=sqrt(max(0.,1.-dot(b,b)));
        vec3 red=mix(vec3(.66,.105,.10),vec3(.83,.19,.115),aastep(.42+.30*(v-.5),limb)); red=mix(red,vec3(.92,.33,.17),aastep(.80+.55*(v-.5),limb));
        float cut=abs(fract(m.y*15.+v*5.)-.5)*2.; red=mix(red,red*.80,aastep(.80+.35*(1.-smoothstep(.45,.62,v)),cut));
        float spot=aastep(-.30,-fbm(vec2(m.x*1.5+29.,m.y*2.7)+51.)); red=mix(red,vec3(.40,.06,.085),spot);
        red=mix(vec3(.86,.20,.12),red,big); col=mix(col,red,s); if(s>.5) grain=1.;
        /* the planet, a hole in the light */
        float pl=aastep(-uPlanet.z,-length(c-uPlanet.xy)); col=mix(col,vec3(.028,.032,.07),pl*step(1e-5,uPlanet.z)); }
      ` }));
    scene.add(PB.space.stars({ seed: 21, n: 420, bright: 5, size: .8, tint: ['#8d97b8', '#6f7a9c', '#b9b7b4', '#59648a'],
      /* none shows through the red star */
      mat: { uniforms: U, decl: 'uniform vec3 uStar;', surf: 'vec2 c=(gl_FragCoord.xy-uRect.xy)/uRect.zw+uDrag-uStar.xy; c.x*=uRect.z/uRect.w; if(length(c)<uStar.z*1.05)discard;' } }));

    /* the paper road, all but lost; lit by the lamp ahead, later by the star from its far end */
    const R = { uLamp: { value: LAMP.clone() }, uBeam: { value: 1 }, uRed: { value: 400 }, uNear: { value: 400 }, uRedOn: { value: 0 } };
    scene.add(k.paperRoad({ len: 2400, seg: 240, mat: { uniforms: R, decl: 'uniform vec3 uLamp; uniform float uBeam,uRed,uNear,uRedOn;', grain: .5, line: .0 }, surf: `
      vec3 paper=S.col, d=vW-uLamp, A=normalize(vec3(1.,-.30,0.)); float ax=dot(d,A), off=length(d-A*ax), wob=(n2(vec2(vW.x*2.+uS*2.,vW.z*5.))-.5)*.035;
      vec3 dim=vec3(.072,.098,.185)*(paper.r+.1); float fall=1.-smoothstep(0.,1.,vD*.004);
      S.col=dim*fall;
      /* the pool of the lamp, which draws back to the wheel as the beam does */
      float c1=aastep(0.,ax*(.54+wob)-off), c2=aastep(0.,ax*(.42+wob)-off), reach=uBeam*uBeam, far1=aastep(-(15.+wob*30.)*reach,-ax), far2=aastep(-(26.+wob*60.)*reach,-ax);
      S.col=mix(S.col,paper*vec3(.40,.38,.42),c1*far2); S.col=mix(S.col,paper*vec3(.80,.71,.55),c1*far1); S.col=mix(S.col,paper*vec3(1.,.93,.74),c2*far1);
      /* then the star's own red, a tone brighter towards it, with long level cuts where the two meet */
      float cuts=(n2(vec2((vW.x+uS)*.5,vW.z*3.))-.5)*7., red=aastep(uRed+cuts,vW.x)*uRedOn, warm=aastep(uNear+cuts*.8+1.6*vW.z,vW.x);
      S.col=mix(S.col,mix(vec3(.62,.17,.13),vec3(.79,.255,.155),warm)*paper.r,red);
      if(vUv.y>1.001)S.col*=.5;` }));

    /* the beam: long slivers cut outwards from the lamp until they meet the road, in three flat steps of brightness.
       It draws back into the lamp as the red star takes over */
    const cuts = [], r = k.rng(5); for (let i = 0; i < 15; i++) { const a = lerp(.09, -.74, (i + .6 * r()) / 15), reach = Math.min(4.6 * (.6 + .4 * r()), .72 / Math.max(.01, Math.sin(-a))); PB.space.blade(cuts, a, .10 + .30 * (i % 3) + .2 * r(), reach, .009 + .007 * r()); }
    const beam = k.mesh(PB.space.flat(cuts), ink({ color: '#f3dfa6', emit: 1, line: 0, fog: 0, grain: .4, side: k.T.DoubleSide, surf: 'float d=length(vP.xy)+.3*n2(vP.xy*4.); S.col=d<.85?S.col:d<1.9?vec3(.62,.55,.40):vec3(.29,.28,.30);' }), LAMP.x + .05, LAMP.y, 0); scene.add(beam);

    /* where a point of the rider is, from the middle of the star, in the star's radii (v); the star stays behind when the viewer looks round */
    const v = V(0, 0, 0), from = (f, p, s, x, y) => { const a = place(p, f.asp), c = f.cam.position, drag = (Math.atan2(c.x, c.z) - turn(p) * Math.PI / 180) * .95 / (28 * Math.PI / 180); v.set(x, y, 0).applyMatrix4(f.cam.matrixWorldInverse); return v.set((.5 + a[0] * Math.min(1, f.asp / 1.5) - s.x) * f.asp + drag - v.x / v.z / FOV, .5 + a[1] - s.y - v.y / v.z / FOV, 0).divideScalar(s.r); };

    return { update(f, p) {
      const s = star(p, f.asp); U.uStar.value.set(s.x, s.y, p < DAWN ? 0 : s.r + (p < .72 ? .004 : 0));
      const t = clamp((p - .76) / .24); U.uPlanet.value.set(lerp(-1.25, 1.25, t) * s.r, (.30 - .16 * t) * s.r, s.r * .085);
      R.uRed.value = keys(p, [[DAWN + .04, 210], [.72, 60], [PROXIMA, 8], [.86, -16], [.95, -60]]); R.uRedOn.value = p > DAWN + .04 ? 1 : 0; R.uNear.value = keys(p, [[.72, 90], [PROXIMA, 26], [.92, 7], [1, 3.2]]);
      const b = R.uBeam.value = 1 - ss(.70, PROXIMA, p); beam.visible = b > 0; beam.scale.setScalar(b || 1);
      /* the corona keeps clear of the head. The light on her fades as the disc comes in behind the body, and the pale key line goes only when it has reached the basket */
      let fill = 0, line = 0; if (p < DAWN) U.uClear.value = 0; else { from(f, p, s, .40, 1.66); U.uHead.value.set(v.x, v.y, 0, 0); from(f, p, s, .98, 1.60); U.uHead.value.z = v.x; U.uHead.value.w = v.y; U.uClear.value = .075 / s.r; }
      if (p > PROXIMA) { const end = ss(.965, 1, p); fill = Math.max(ss(1.75, .75, from(f, p, s, .1, 1.15).length()), end); line = Math.max(ss(1.26, .92, from(f, p, s, -.4, 1.1).length()), end); }
      const i = p < PROXIMA ? 0 : 1, A = mood[i], B = mood[i + 1], m = ss(A[0], B[0], p); for (let j = 0; j < 3; j++) light.dir[j] = lerp(lerp(A[1][j], B[1][j], m), against[0][j], fill);
      light.tint = blend(blend(A[2], B[2], m), against[1], fill); light.shade = blend(blend(A[3], B[3], m), against[2], fill); PB.worlds.dark.ink = blend(blend(A[4], B[4], m), against[3], line);
    } };
  }
});
})();
