/* The bicycle. A French randonneuse built for a pelican: lugged steel, slack
   angles, hammered mudguards, 48/36/24 rings on nine cogs, which makes 27 gears.
   Every contact point comes from PB.MOUNT. One ink prints the whole machine:
   each part carries its own colour, id, line weight, pattern and size, so a
   moving group costs a single draw call. */
(() => {
const PB = window.PB;

/* the colour blocks */
const RED = '#cf3a2b', CREAM = '#f0e4c8', NAVY = '#23283a', STEEL = '#ccd0cb', GREY = '#8d95a3', IRON = '#4d5568', BRASS = '#d9a441', LEATHER = '#a9592f', CORK = '#d9ae7c', WICKER = '#d3a05c', FISH = '#6aa9b4', FIN = '#e7bb4e';
/* patterns cut inside a part, chosen per part */
const PLAIN = 0, WEAVE = 1, HAMMER = 2, SCALE = 3, HIDE = 4, LENS = 5, TYRE = 6, FLECK = 7, RIB = 8, TAIL = 9, FLAG = 10, PANEL = 11, LID = 12, RIM = 13, SPOKE = 14, BAND = 15;
/* a line weight below zero rubs out the lines behind a hair-thin part, so spokes stay fine strokes of plain colour.
   A wire is thinner still and is left out of the block when it would only be a speck */
const HAIR = -1, WIRE = -2;
/* the id shared by the main tubes; from afar the lugs and panels melt into it, so the frame prints as one line */
const ONE = .37;
/* and the tyres' id: on bare paper the rim borrows it, so a wheel is drawn with two circles and not four */
const RUBBER = .71;

PB.bike = k => {
  const { T, V, TAU, ink, mesh, tube, loft, merge, clamp, lerp, ss } = k, M = PB.MOUNT, group = new T.Group();
  const uLamp = { value: 0 };

  /* ---- the ink ------------------------------------------------------ */
  /* aMk = line weight, pattern, thickness in metres, least width in the print (in design pixels; for a spoke: how soon it is left out).
     Any least width also means: keep this part in the line drawing on bare paper. Parts too thin to carry a key line at this distance lose it */
  const press = o => ink({
    vcol: 1, aid: 1, line: .5, th: -.06, grain: .35, uniforms: { uLamp }, ...o,
    vdecl: 'in vec4 aMk;', vary: 'vec4 vMk;float vPm', decl: 'uniform float uLamp;',
    /* a wire keeps a least width, and never less than one screen pixel: finer than that it would print as a row of dots.
       Spokes a little more while a gutter is passing, where they are bare lines */
    vert: `vMk=aMk; vPm=projectionMatrix[1][1]*uRes.y*.5/uPx;
      float fat=aMk.y>13.5?uMid<1e5?1.3:1.:aMk.w; if(fat>0.)p+=n*.5*max(0.,max(fat,1.05/uPx)*-(viewMatrix*M*vec4(p,1.)).z/vPm-aMk.z);`,
    surf: `
      float ppm=vPm/vD, wide=vMk.z*ppm, near=smoothstep(420.,900.,ppm); int m=int(vMk.y+.5);
      if(vMk.x<-1.5&&wide<.9)discard;
      /* a key line is printed whole or not at all: a half-weight line comes off the press as dots. Below zero it also keeps the ground's own line off this edge */
      float key=vMk.x*smoothstep(2.,11.,wide); S.line=vMk.x<0.?mix(-2.,0.,smoothstep(1.5,3.,wide))+.35*smoothstep(6.,9.,wide):mix(-3.,max(key,.24),smoothstep(.10,.14,key));
      /* on bare paper (the gutter between two prints, or past the edge) there is no colour block, so the lines carry it all */
      vec2 off=abs(gl_FragCoord.xy-uRect.xy-uRect.zw*.5)-uRect.zw*.5; bool bare=max(off.x,off.y)>0.||abs(gl_FragCoord.x-uMid)<.5*max(34.,min(uRect.z,uRect.w*1.6)*.16);
      /* there a part is drawn whole or left out: thin ones that matter as one stroke, the small fittings, and the stays of the far side, only when there is room */
      if(bare){ if(ppm<330.&&(vMk.w<=0.&&wide<3.4||abs(vMk.w-1.3)<.25&&vP.z<-.02))discard; S.line=vMk.w>0.?.4:max(vMk.x,.45); if(m==2)S.id=uId+${RUBBER}; if(ppm<330.&&(m==1||m==12||m==15))S.id=uId+.11; }
      /* the smaller the wheel, the fewer its spokes */
      if(m==14&&(ppm<mix(60.,bare?700.:260.,vMk.w)||bare&&length(vP.xy)<.08))discard;
      if(m==1||m==12){ /* woven willow: over one stake, under the next */
        vec2 g=m==1?vec2(vUv.x*26.,vP.y*88.):vec2(vP.x*36.,vP.z*88.); float r=floor(g.y); g.x+=mod(r,2.)*.5; vec2 c=abs(fract(g)-.5)*2.;
        float rod=pow(c.x,2.6)+pow(c.y,2.2), gap=aastep(.92,rod);
        S.col*=.90+.17*h21(vec2(r,floor(g.x))); S.col=mix(S.col,vec3(.40,.22,.16),gap*mix(.30,1.,near)); nl+=.30*(fract(g.y)-.5)*near; }
      else if(m==2){ /* hammer marks: they break the edge of the shadow */
        vec2 g=vec2(vUv.y*84.,vUv.x*30.); g.x+=mod(floor(g.y),2.)*.5; vec2 c=fract(g)-.5; float d=length(c+(h21(floor(g))-.5)*.25);
        nl+=(.32-d)*1.1*near; S.col*=1.-.085*near*aastep(.36,d); }
      else if(m==3){ /* fish scales */
        vec2 g=vec2(vUv.y*9.,vUv.x*14.); g.y+=mod(floor(g.x),2.)*.5; vec2 c=fract(g)-vec2(0.,.5); S.col=mix(S.col*.72,S.col,1.-near*aastep(.0,abs(length(c)-.62)*-1.+.10));
        S.col=mix(S.col,vec3(.93,.92,.84),aastep(.0,-cos(vUv.x*TAU)-.25)); }
      else if(m==4){ /* leather, tooled with a dashed line inside the skirt */
        float e=min(vUv.x,abs(.706-vUv.x)); S.col*=1.-.30*near*aastep(-.0045,-abs(e-.050))*step(.35,fract(vUv.y*46.)); }
      else if(m==5){
        S.emit=uLamp;
        S.col=mix(S.col,vec3(1.,.95,.66),uLamp);
        float r=length(vP.yz-vec2(${M.lamp.y.toFixed(3)},0.));
        S.col*=1.-(1.-uLamp)*.14*step(.5,fract(vP.z*120.))*step(r,.03)*near;
      }
      else if(m==6||m==13){ /* the wheel is drawn in rings of plain colour, each at least a pixel wide, so it stays whole at any size. Up close the key line joins in */
        float r=length(vP.xy), px=1./ppm, close=smoothstep(300.,420.,ppm); vec3 dark=vec3(.137,.157,.227);
        if(m==6){ /* tan wall below, tread above, with a file pattern */
          float a=abs(vUv.x*13./12.-.5)*4.36, t=aastep(-mix(1.8,1.66,close),-a), file=aastep(.62,fract(vUv.y*260.))*step(.62,a)*step(a,1.12)*near;
          S.col=mix(S.col,mix(dark,vec3(.31,.34,.44),file),t); }
        else { float e=aastep(-.282-clamp(1.15*px,.0024,.0080),-r); S.col=mix(S.col,dark,max(e,close*aastep(.3028-.0016,r))); }
        S.line=mix(-3.,vMk.x,close); if(bare){S.line=.8;S.id=uId+${RUBBER};} }
      else if(m==7){ S.col*=1.-.30*near*step(.70,n2(vP.xy*420.+vP.z*300.)); }
      else if(m==8){ S.col=mix(S.col,S.col*1.4+.04,step(.62,fract(vP.z*95.))*near); }
      else if(m==9){ /* fin rays */ S.col*=1.-.26*near*aastep(.62,fract(atan(vUv.y,.02-vUv.x)*7.+.3)); }
      else if(m==11){ if(near<.5)S.id=uId+${ONE}; S.line=mix(S.line,vMk.x*.62,near); }
      else if(m==10){ S.col=mix(S.col,vec3(.81,.23,.17),step(vUv.x,.34)); }`
  });
  const body = press(), linked = press({ ids: 2 });

  /* a tray collects the parts that move together, then becomes one mesh */
  let seq = 0; const newId = () => (++seq * .6180339 % 1) / .0731;
  const tray = () => {
    const parts = [], t = (geo, color, o = {}) => { parts.push([geo, { color, id: o.id ?? newId(), m: o.m, mk: [o.line ?? .5, o.kind ?? PLAIN, o.w ?? .02, o.least ?? 0] }]); return t; };
    t.geo = () => {
      const g = merge(parts), a = [];
      for (const [p, o] of parts) for (let i = p.attributes.position.count; i--;) a.push(...o.mk);
      g.setAttribute('aMk', new T.Float32BufferAttribute(a, 4));
      return g;
    };
    t.mesh = (parent = group, at) => { const m = mesh(t.geo(), body); if (at) m.position.copy(at); parent.add(m); return m; };
    return t;
  };

  /* ---- shop tools ---------------------------------------------------- */
  const P = (x, y, z = 0) => V(x, y, z), mid = (a, b, t) => a.clone().lerp(b, t), both = fn => { fn(1); fn(-1); };
  const pipe = (a, b, r, rs = 14) => tube([a, b], typeof r === 'number' ? r : t => lerp(r[0], r[1], t), { rs, seg: 1 });
  const wire = (pts, r = .0024, seg, rs = 6) => tube(pts, r, { rs, seg: seg ?? pts.length * 5 });
  const axle = (c, z0, z1, r, rs = 16) => pipe(P(c.x, c.y, z0), P(c.x, c.y, z1), r, rs);
  /* turned on a lathe: profile [[along, radius]...] from o along d */
  const turned = (prof, o, d, n = 20) => {
    d = d.clone().normalize();
    const u = (Math.abs(d.z) < .9 ? V(0, 0, 1) : V(1, 0, 0)).cross(d).normalize(), v = d.clone().cross(u);
    return loft(prof.map(([s, r]) => Array.from({ length: n }, (_, j) => o.clone().addScaledVector(d, s).addScaledVector(u, Math.cos(j / n * TAU) * r).addScaledVector(v, Math.sin(j / n * TAU) * r))), { caps: 1 });
  };
  /* a flat plate cut from sheet, centred on z */
  const plate = (pts, z, depth = .003, holes) => {
    const s = new T.Shape(pts.map(p => new T.Vector2(...p)));
    (holes || []).forEach(h => s.holes.push(new T.Path(h.map(p => new T.Vector2(...p)))));
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, z - depth / 2);
    return g;
  };
  const circle = (r, n = 40, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);
  /* a long-point lug: a sleeve whose edge is filed to a point on each side of the tube */
  const lug = (o, to, R, len) => {
    const d = to.clone().sub(o).normalize(), u = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), v = d.clone().cross(u), n = 28, ring = (f, r) => Array.from({ length: n }, (_, j) => {
      const a = j / n * TAU, c = Math.abs(Math.cos(a));
      return o.clone().addScaledVector(d, len * f * (.55 + .45 * Math.pow(c, 5) - .10 * Math.pow(1 - c, 2))).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r);
    });
    return loft([ring(0, R), ring(.96, R), ring(1, R - .0032)], { caps: 1 });
  };

  /* ---- fixed points of the frame ------------------------------------- */
  const axis = M.headTop.clone().sub(M.headBot).normalize(), ax = y => M.headBot.clone().addScaledVector(axis, (y - M.headBot.y) / axis.y);
  const seatDir = M.saddle.clone().sub(M.bb).normalize(), st = y => M.bb.clone().addScaledVector(seatDir, (y - M.bb.y) / seatDir.y);
  const seat = st(.618), topJ = ax(.784), lowJ = ax(.733), crown = ax(.682), polar = (c, r, deg, z = 0) => P(c.x + Math.cos(deg * TAU / 360) * r, c.y + Math.sin(deg * TAU / 360) * r, z);
  const DROP = .077, CHAIN_Z = .048;

  /* ==== the frame ====================================================== */
  const F = tray(), tubeInk = { id: ONE / .0731, line: .55, w: .036 }, partInk = { kind: PANEL, line: .55, w: .036 };
  /* main triangle, all one id so that it reads as one red line */
  F(pipe(M.bb, st(.462), .0174), RED, tubeInk)(pipe(st(.556), seat, .0174), RED, tubeInk)(pipe(seat, topJ, .0170), RED, tubeInk)(pipe(M.bb, lowJ, .0184), RED, tubeInk);
  /* head tube: red ends, cream panel */
  F(pipe(ax(.698), ax(.752), .0200, 18), RED, tubeInk)
    (pipe(ax(.752), ax(.768), .0201, 18), CREAM, partInk)
    (pipe(ax(.768), ax(.800), .0200, 18), RED, tubeInk)
    (pipe(ax(.800), ax(.826), .0201, 18), CREAM, partInk)
    (pipe(ax(.826), ax(.836), .0212, 18), RED, tubeInk);
  /* seat tube panel, edged in brass */
  F(pipe(st(.466), st(.552), .0184), CREAM, partInk); for (const y of [.460, .550]) F(pipe(st(y), st(y + .008), .0190), BRASS, { line: .3, w: .008 });
  /* lugs */
  F(lug(topJ, seat, .0200, .085), RED, partInk)
    (lug(lowJ, M.bb, .0214, .090), RED, partInk)
    (lug(seat, topJ, .0200, .075), RED, partInk)
    (lug(seat, M.bb, .0204, .070), RED, partInk)
    (lug(M.bb, seat, .0204, .075), RED, partInk)
    (lug(M.bb, lowJ, .0214, .085), RED, partInk);
  F(turned([[-.034, .019], [-.032, .0225], [.032, .0225], [.034, .019]], M.bb, V(0, 0, 1), 22), RED, partInk)(axle(M.bb, -.038, .038, .015), STEEL, { line: .3, w: .012 });
  /* rear triangle: stays wrap over the seat lug and spread to the ends */
  both(z => {
    const id = newId(), r = M.rear;
    F(tube([P(-.012, .285, z * .021), P(-.12, .296, z * .031), P(-.25, .309, z * .056), P(-.37, .321, z * .076), P(r.x + .018, r.y - .002, z * DROP)], t => lerp(.0122, .0082, t), { rs: 10, seg: 16 }), RED, { id, line: .5, w: .026 });
    F(tube([seat.clone().add(P(.010, .008, z * .019)), seat.clone().add(P(-.012, -.010, z * .0255)), mid(seat, r, .5).setZ(z * .052), P(r.x + .012, r.y + .016, z * DROP)], t => lerp(.0098, .0072, t), { rs: 10, seg: 14 }), RED, { id, line: .5, w: .024 });
    F(plate([[r.x + .026, r.y + .004], [r.x + .012, r.y + .026], [r.x - .010, r.y + .018], [r.x - .014, r.y - .010], ...(z > 0 ? [[r.x - .012, r.y - .040], [r.x + .006, r.y - .042]] : []), [r.x + .010, r.y - .014], [r.x + .026, r.y - .010]], z * DROP, .005), STEEL, { line: .4, w: .018 });
  });
  F(pipe(P(-.108, .294, -.03), P(-.108, .294, .03), .006, 8), RED, { line: .3, w: .01 });
  /* head badge */
  F(turned([[0, .010], [.0016, .010], [.0024, .006]], ax(.812).addScaledVector(V(-axis.y, axis.x, 0), -.0196), V(axis.y, -axis.x, 0), 14), BRASS, { line: .3, w: .012 });
  /* headset, seat bolt and seatpost */
  F(turned([[0, .021], [.004, .0235], [.010, .0235], [.012, .019]], ax(.688), axis), STEEL, { line: .45, w: .02 })
    (turned([[0, .0215], [.004, .0235], [.010, .0215], [.017, .017], [.022, .0165]], ax(.836), axis), STEEL, { line: .45, w: .024 });
  F(pipe(seat.clone().addScaledVector(seatDir, .004), st(.652), .0125, 12), STEEL, { line: .4, w: .02 })(axle(seat.clone().add(P(-.021, .004)), -.013, .013, .0045, 8), STEEL, { line: .3, w: .009 });

  /* ---- mudguards ------------------------------------------------------ */
  const guard = (c, a0, a1) => {
    const n = 48, rings = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = lerp(a0, a1, t) * TAU / 360, e = Math.sqrt(clamp(Math.min(t, 1 - t) * 18 + .05)), sec = [];
      for (const inner of [0, 1]) for (let j = 0; j <= 9; j++) {
        const b = (inner ? 1 - j / 4.5 : j / 4.5 - 1) * 1.5, r = .349 - inner * .0028 - (1 - Math.cos(b)) * .024 * e;
        sec.push(P(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, Math.sin(b) * (.0275 - inner * .002) * (.55 + .45 * e)));
      } rings.push(sec);
    }
    return loft(rings, { caps: 1 });
  };
  const stayInk = { line: HAIR, w: .005, least: 1.1 };
  F(guard(M.rear, -9, 203), STEEL, { kind: HAMMER, line: .5, w: .027 });
  both(z => { for (const a of [150, 190]) F(wire([P(M.rear.x - .008, M.rear.y + .008, z * DROP), polar(M.rear, .30, a, z * .037), polar(M.rear, .3285, a, z * .0272)], .0024, 6), STEEL, stayInk); });
  /* tail lamp on the guard */
  F(turned([[0, .008], [.006, .012], [.014, .012]], polar(M.rear, .350, 158), polar(V(), 1, 158), 14), STEEL, { line: .4, w: .02 })
    (turned([[.014, .0115], [.020, .009], [.024, .003]], polar(M.rear, .350, 158), polar(V(), 1, 158), 14), '#b3202a', { line: .4, w: .02 });

  /* ---- saddle: a leather hammock on wire and two springs ---------------- */
  const S = M.saddle, prof = [[-.128, .050, .003, .020], [-.120, .070, .010, .036], [-.100, .083, .012, .046], [-.070, .086, .009, .050], [-.035, .073, .004, .046], [0, .052, 0, .040], [.035, .033, -.001, .036], [.070, .023, .001, .033], [.100, .0195, .004, .031], [.122, .0165, .006, .028], [.134, .009, .005, .020]];
  /* a point on the hide: station x, angle a from the right skirt (0) over the ridge to the left (PI) */
  const hide = ([x, w, y, d], a) => P(S.x + x, S.y + y - d * Math.pow(1 - Math.sin(a), 1.35), Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), .8) * w);
  F(loft(prof.map(q => {
    const [x, w, y, d] = q, r = [];
    for (let j = 0; j <= 12; j++) r.push(hide(q, j / 12 * Math.PI));
    for (let j = 1; j < 5; j++) r.push(P(S.x + x, S.y + y - d * .62, lerp(-w, w, j / 5) * .9));
    return r;
  }), { caps: 1 }), LEATHER, { kind: HIDE, line: .7, w: .05 });
  /* copper rivets round the cantle and on the nose */
  for (const [q, a] of [...[.62, 1.0, Math.PI / 2, Math.PI - 1.0, Math.PI - .62].map(a => [prof[1], a]), [prof[9], 1.15], [prof[9], Math.PI - 1.15]]) {
    const o = hide(q, a);
    F(turned([[-.002, .0058], [.0014, .0050], [.0030, .0018]], o, V(q[0] < 0 ? -.45 : .1, Math.sin(a), Math.cos(a)), 9), BRASS, { line: .3, w: .010 });
  }
  both(z => {
    const spring = [], x = -.272, h0 = .643, h1 = .688; for (let i = 0; i <= 44; i++) {
      const a = i / 44 * 4 * TAU;
      spring.push(P(x + Math.cos(a) * .0145, lerp(h0, h1, i / 44), z * .050 + Math.sin(a) * .0145));
    }
    F(wire(spring, .0034, 88, 6), STEEL, { line: .4, w: .010 });
    F(wire([P(-.072, .672, z * .004), P(-.110, .662, z * .016), P(-.165, .651, z * .020), P(-.225, .646, z * .034), P(x, h0 - .003, z * .050)], .0036, 20), STEEL, { line: .4, w: .008 });
    F(axle(P(-.165, .651), z * .014, z * .027, .010, 10), STEEL, { line: .35, w: .012 });
  });
  F(axle(st(.651), -.022, .022, .0085, 10), STEEL, { line: .3, w: .012 });

  /* ---- rack, creel and the catch ---------------------------------------- */
  const R = M.rack, rackInk = { line: .28, w: .010, least: 1.5 };
  F(tube([P(R.x + .13, R.y, .045), P(R.x + .13, R.y, -.045), P(R.x + .11, R.y, -.062), P(R.x - .13, R.y, -.062), P(R.x - .15, R.y, -.045), P(R.x - .15, R.y, .045), P(R.x - .13, R.y, .062), P(R.x + .11, R.y, .062)], .0050, { closed: 1, seg: 48, rs: 8, tension: .2 }), STEEL, rackInk);
  for (const x of [-.09, -.01, .07]) F(pipe(P(R.x + x, R.y, -.062), P(R.x + x, R.y, .062), .0036, 6), STEEL, rackInk);
  both(z => { F(pipe(P(M.rear.x - .004, M.rear.y + .022, z * (DROP + .004)), P(R.x - .045, R.y - .004, z * .062), .0050, 8), STEEL, rackInk)
    (pipe(P(R.x + .125, R.y, z * .045), mid(seat, M.rear, .22).setZ(z * .036), .0040, 6), STEEL, rackInk); });
  /* the creel: willow, wider at the shoulder, lid ajar */
  const C0 = P(R.x - .012, R.y + .006), oval = (y, a, b, c = C0) => Array.from({ length: 40 }, (_, j) => {
    const t = j / 40 * TAU, e = .62;
    return P(c.x + Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), e) * a, y, Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), e) * b);
  });
  const b0 = C0.y, top = b0 + .112;
  const creel = newId();      /* its foot is marked by colour alone: too low for a line of its own */
  F(loft([oval(b0, .106, .078), oval(b0 + .010, .114, .085), oval(b0 + .05, .123, .093), oval(top, .127, .097)], { caps: 1 }), WICKER, { id: creel, kind: WEAVE, line: .7, w: .06 });
  F(loft([oval(b0 - .002, .109, .081), oval(b0 + .003, .117, .088), oval(b0 + .010, .117, .088)], { caps: 1 }), '#b07b3f', { id: creel, line: .4, w: .012 })
    (loft([oval(top - .002, .118, .088), oval(top + .0008, .118, .088)], { caps: 1 }), '#4b2a26', { kind: BAND, line: .3, w: .03 });
  const lidY = top + .002, hinge = P(C0.x + .125, lidY), lid = new T.Matrix4().makeTranslation(hinge.x, hinge.y, 0).multiply(new T.Matrix4().makeRotationZ(-.17)).multiply(new T.Matrix4().makeTranslation(-hinge.x, -hinge.y, 0));
  F(loft([oval(lidY, .126, .096), oval(lidY + .004, .133, .102), oval(lidY + .014, .133, .102), oval(lidY + .018, .126, .096)], { caps: 1 }), '#b9843f', { kind: BAND, line: .6, w: .03, m: lid })
    (loft([oval(lidY + .016, .122, .092), oval(lidY + .028, .104, .076), oval(lidY + .034, .060, .044), oval(lidY + .036, .012, .010)], { caps: 1 }), WICKER, { kind: LID, line: .5, w: .03, m: lid });
  /* leather straps round it, with brass buckles */
  for (const x of [-.066, .060]) {
    const over = [[0, .0385], [.044, .0365], [.078, .0300], [.095, .0190], [.1050, .0140], [.1050, .0010]].map(([z, y]) => [z, y + (.125 - x) * .169]), half = [...over, [.1015, -.030], [.0980, -.062], [.0925, -.104], [.080, -.1175], [0, -.1175]];
    const loop = [...half, ...half.slice(1, -1).reverse().map(([z, y]) => [-z, y])], ring = (dx, g) => loop.map(([z, y]) => P(C0.x + x + dx, lidY + y + (y > .02 ? g : y < -.11 ? -g : 0), z + Math.sign(z) * (Math.abs(z) > .09 ? g : 0)));
    F(loft([ring(-.010, -.002), ring(-.010, .0024), ring(.010, .0024), ring(.010, -.002), ring(-.010, -.002)]), LEATHER, { line: .5, w: .020 });
    F(plate([[-.013, -.010], [.013, -.010], [.013, .010], [-.013, .010]], 0, .003, [[[-.007, -.005], [.007, -.005], [.007, .005], [-.007, .005]]]), BRASS, { line: .35, w: .012, m: new T.Matrix4().makeTranslation(C0.x + x, b0 + .070, .1035) });
  }
  /* one fish did not fit */
  const fin = new T.Matrix4().makeTranslation(C0.x - .150, top + .060, .012).multiply(new T.Matrix4().makeRotationY(.35)).multiply(new T.Matrix4().makeRotationZ(-.72));
  F(tube([P(C0.x - .02, top - .03, .010), P(C0.x - .085, top + .008, .012), P(C0.x - .130, top + .042, .012), P(C0.x - .156, top + .066, .012)], t => lerp(.030, .0085, Math.pow(t, .8)), { rs: 14, seg: 14, squash: .62 }), FISH, { kind: SCALE, line: .6, w: .04 });
  F(plate([[.012, -.007], [-.010, -.016], [-.040, -.040], [-.066, -.050], [-.056, -.026], [-.040, 0], [-.056, .028], [-.068, .054], [-.040, .042], [-.010, .016], [.012, .007]], 0, .004), FIN, { kind: TAIL, line: .5, w: .04, m: fin });

  /* ---- number plate: blue enamel, a cream rim, nothing on it --------------- */
  { const c = mid(seat, topJ, .60), t = topJ.clone().sub(seat).normalize(), m = new T.Matrix4().makeTranslation(c.x + t.y * .046, c.y - t.x * .046, 0).multiply(new T.Matrix4().makeRotationZ(Math.atan2(t.y, t.x))), box = (a, b, r) => { const q = []; for (const [sx, sy, o] of [[1, -1, -.25], [1, 1, 0], [-1, 1, .25], [-1, -1, .5]]) for (let i = 0; i <= 4; i++) { const g = (o + i / 16) * TAU; q.push([sx * (a - r) + Math.cos(g) * r, sy * (b - r) + Math.sin(g) * r]); } return q; };
    F(plate(box(.040, .027, .008), 0, .004), CREAM, { line: .45, w: .04, m })
      (plate(box(.0345, .0215, .005), 0, .0062), '#2d5f80', { line: .35, w: .03, m }); for (const x of [-.026, .026]) F(plate(circle(.0028, 8, x, .0145), 0, .009), BRASS, { line: .3, w: .006, m }); }

  /* ---- brakes: centre-pull arms round guard and tyre ------------------------ */
  const caliper = (t, c, up, fore) => both(z => {
    const q = (r, w, s) => c.clone().addScaledVector(up, r).addScaledVector(fore, w).setZ(z * s);
    t(wire([q(.400, .027, .020), q(.374, .028, .034), q(.342, .029, .039), q(.312, .029, .037), q(.290, .027, .031)], t => lerp(.0042, .0060, ss(0, .4, t)), 14, 8), STEEL, { line: .35, w: .012 });
    t(pipe(q(.292, .010, .017), q(.292, .044, .017), .0062, 8), NAVY, { line: .2, w: .010 })(pipe(q(.292, .026, .018), q(.292, .026, .036), .0038, 6), STEEL, { line: 0, w: .006 });
    t(wire([q(.400, .027, .020), q(.409, .025, .010), q(.414, .023, 0)], .0013, 6, 4), IRON, { line: WIRE, w: .003 });
  });
  const upR = seat.clone().sub(M.rear).setZ(0).normalize(); caliper(F, M.rear, upR, V(-upR.y, upR.x, 0));
  F(pipe(mid(seat, M.rear, .115).setZ(-.034), mid(seat, M.rear, .115).setZ(.034), .0058, 8), RED, { line: .3, w: .01 });

  /* ---- gears: shifters, wires, mechs ---------------------------------------- */
  const down = lowJ.clone().sub(M.bb).normalize(), dt = s => M.bb.clone().addScaledVector(down, s), under = V(down.y, -down.x, 0);
  both(z => { const c = dt(.455); F(turned([[0, .010], [.008, .010], [.010, .007]], c.clone().setZ(z * .016), V(0, 0, z), 12), STEEL, { line: .35, w: .014 })
    (tube([c.clone().setZ(z * .026), c.clone().add(P(.018, .020, z * .029)), c.clone().add(P(.040, .036, z * .033))], t => .0042 + .002 * t, { rs: 8, seg: 6 }), STEEL, { line: .35, w: .011 });
    F(wire([c.clone().add(P(0, 0, z * .020)), dt(.10).addScaledVector(under, .018).setZ(z * .010), P(.004, .260, z * .010)], .0011, 6, 4), IRON, { line: WIRE, w: .003 }); });
  /* rear brake wire along the top tube */
  { const a = mid(topJ, seat, .09), b = mid(topJ, seat, .88), n = V(-(topJ.y - seat.y), topJ.x - seat.x, 0).normalize(); for (const t of [.09, .48, .87]) F(axle(mid(topJ, seat, t).addScaledVector(n, .017), -.004, .004, .0045, 6), STEEL, { line: .2, w: .006 });
    F(wire([a.addScaledVector(n, .019), b.clone().addScaledVector(n, .019)], .0012, 1, 4), IRON, { line: WIRE, w: .003 })
      (wire([b.addScaledVector(n, .019), seat.clone().add(P(-.004, .034, .024)), seat.clone().add(P(-.050, .022, .012)), M.rear.clone().addScaledVector(upR, .414).add(P(-upR.y * .023, upR.x * .023, 0))], .0024, 16), NAVY, { line: HAIR, w: .005 }); }

  /* ==== chain line ======================================================= */
  /* pitch radii come from one chain pitch, so teeth, rollers and gear ratio all agree */
  const PITCH = .0114, rad = n => n * PITCH / TAU, ringR = rad(48), cogs = [28, 24, 21, 18, 16, 15, 14, 13, 12], cogR = rad(18), jockR = rad(11);
  const upJ = P(M.rear.x + .010, M.rear.y - .078, CHAIN_Z), cage = .074;
  /* belt round circles [centre, radius, turn] with turn 1 = clockwise: straight, arc, straight, arc... */
  const belt = w => {
    const runs = [], n = w.length, tan = w.map(([a, ra, ta], i) => {
      const [b, rb, tb] = w[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), ph = Math.atan2(dy, dx), g = Math.asin((ra * ta - rb * tb) / d), dir = ph - g;
      return { x0: a.x - Math.sin(dir) * ra * ta, y0: a.y + Math.cos(dir) * ra * ta, x1: b.x - Math.sin(dir) * rb * tb, y1: b.y + Math.cos(dir) * rb * tb };
    });
    let s = 0; tan.forEach((t, i) => {
      const len = Math.hypot(t.x1 - t.x0, t.y1 - t.y0), j = (i + 1) % n, [c, r, turn] = w[j], a0 = Math.atan2(t.y1 - c.y, t.x1 - c.x), a1 = Math.atan2(tan[j].y0 - c.y, tan[j].x0 - c.x);
      let sw = (a0 - a1) * turn;
      sw = ((sw % TAU) + TAU) % TAU;
      runs.push({ s, len, ...t });
      s += len;
      runs.push({ s, len: sw * r, c, r, turn, a0 });
      s += sw * r;
    });
    return { runs, len: s };
  };
  /* the mech's cage swings until it has taken up the slack: a whole, even number of links */
  const route = a => belt([[M.rear, cogR, 1], [M.bb, ringR, 1], [P(upJ.x + Math.cos(a) * cage, upJ.y + Math.sin(a) * cage), jockR, 1], [upJ, jockR, -1]]);
  let lo = -2.2, hi = -.6; const LINKS = Math.round(route(-1.15).len / PITCH / 2) * 2; for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    route(m).len / PITCH > LINKS === route(lo).len > route(hi).len ? lo = m : hi = m;
  }
  const swing = (lo + hi) / 2, loop = route(swing), lowJk = P(upJ.x + Math.cos(swing) * cage, upJ.y + Math.sin(swing) * cage, CHAIN_Z);

  /* toothed wheels. phase puts a tooth midway between two rollers of the resting chain */
  const phase = i => { const r = loop.runs[i * 2 + 1]; return r.a0 - r.turn * (PITCH / 2 - r.s) / r.r; };
  const teeth = (n, off = 0) => {
    const r = rad(n), out = [];
    for (let i = 0; i < n; i++) for (const [t, h] of [[-.42, -.0036], [-.17, .0030], [.17, .0030], [.42, -.0036]]) {
      const a = off + (i + t) / n * TAU;
      out.push([Math.cos(a) * (r + h), Math.sin(a) * (r + h)]);
    }
    return out;
  };

  /* the chain itself: one link, stamped all the way round. Every other one is squeezed narrower to sit inside its neighbours */
  const linkG = (() => { const t = tray(), h = PITCH / 2, side = []; for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + i / 4 * Math.PI; side.push([h + Math.cos(a) * .0045, Math.sin(a) * .0045]); } side.push([0, .0031]); for (let i = 0; i <= 4; i++) { const a = Math.PI / 2 + i / 4 * Math.PI; side.push([-h + Math.cos(a) * .0045, Math.sin(a) * .0045]); } side.push([0, -.0031]);
    both(z => {
      const g = plate(side, z * .0034, .0012), a = g.attributes.position.array, keep = [];
      for (let i = 0; i < a.length; i += 9) if (![2, 5, 8].every(j => Math.abs(a[i + j]) < .0034)) keep.push(...a.slice(i, i + 9));
      t(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(keep, 3)), '#7f8797', { id: 0, line: .3, w: .0085, least: 1.4 });
    }); t(axle(P(-h, 0), -.0058, .0058, .0026, 6), STEEL, { id: 1, line: WIRE, w: .004 }); return t.geo(); })();
  const chain = new T.InstancedMesh(linkG, linked, LINKS); chain.frustumCulled = false; chain.instanceMatrix.setUsage(T.DynamicDrawUsage); group.add(chain);
  const pins = new Float32Array(LINKS * 2 + 2), mat = chain.instanceMatrix.array;
  const runChain = move => {
    let j = 0; const { runs, len } = loop, s0 = ((move % PITCH) + PITCH) % PITCH, turn = Math.floor(move / PITCH) & 1;
    for (let i = 0; i <= LINKS; i++) {
      let s = s0 + i * PITCH;
      if (s >= len) { s -= len; if (j > 1) j = 0; } while (j < runs.length - 1 && s > runs[j].s + runs[j].len) j++;
      const r = runs[j], d = s - r.s;
      if (r.c) {
        const a = r.a0 - r.turn * d / r.r;
        pins[i * 2] = r.c.x + Math.cos(a) * r.r;
        pins[i * 2 + 1] = r.c.y + Math.sin(a) * r.r;
      } else { const t = d / r.len; pins[i * 2] = r.x0 + (r.x1 - r.x0) * t; pins[i * 2 + 1] = r.y0 + (r.y1 - r.y0) * t; }
    }
    for (let i = 0; i < LINKS; i++) { const x = pins[i * 2], y = pins[i * 2 + 1], X = pins[i * 2 + 2] - x, Y = pins[i * 2 + 3] - y, l = Math.hypot(X, Y) || 1, c = X / l, s = Y / l, w = (i + turn) & 1 ? 1 : .72, o = i * 16;
      mat[o] = c; mat[o + 1] = s; mat[o + 4] = -s; mat[o + 5] = c; mat[o + 10] = w; mat[o + 12] = x + X / 2; mat[o + 13] = y + Y / 2; mat[o + 14] = CHAIN_Z; mat[o + 15] = 1; }
    chain.instanceMatrix.needsUpdate = true;
  };

  /* rear mech: knuckle, parallelogram, cage */
  { const h = P(M.rear.x - .003, M.rear.y - .036), dir = V(Math.cos(swing), Math.sin(swing), 0), nor = V(-dir.y, dir.x, 0), cagePl = w => { const q = []; for (let i = 0; i <= 8; i++) { const a = swing + Math.PI / 2 + i / 8 * Math.PI; q.push([upJ.x + Math.cos(a) * w, upJ.y + Math.sin(a) * w]); } for (let i = 0; i <= 8; i++) { const a = swing - Math.PI / 2 + i / 8 * Math.PI; q.push([lowJk.x + Math.cos(a) * w, lowJk.y + Math.sin(a) * w]); } return q; };
    F(axle(h, DROP - .004, DROP + .012, .0095, 14), STEEL, { line: .4, w: .018 })
      (tube([P(h.x - .002, h.y - .004, DROP + .003), P(h.x - .010, h.y - .022, DROP + .002), P(upJ.x - .008, upJ.y + .006, .067), P(upJ.x, upJ.y, .062)], .0088, { rs: 8, seg: 10, squash: .7 }), IRON, { line: .4, w: .018 });
    const hole = [mid(upJ, lowJk, .30), mid(upJ, lowJk, .72)].map((c, i) => circle([.006, .008][i], 12, c.x, c.y));
    F(plate(cagePl(.0125), CHAIN_Z + .0082, .002, hole), STEEL, { line: .4, w: .022 })
      (plate(cagePl(.0125), CHAIN_Z - .0082, .002, hole), GREY, { line: .3, w: .022 });
      for (const c of [upJ, lowJk]) F(axle(c, CHAIN_Z - .010, CHAIN_Z + .012, .0042, 8), BRASS, { line: .3, w: .008 });
    F(wire([P(.004, .260, .010), P(-.12, .282, .034), P(-.330, .305, .074)], .0011, 8, 4), IRON, { line: WIRE, w: .003 })
      (wire([P(-.330, .306, .075), P(-.410, .299, .086), P(-.488, .292, .094), P(-.522, .270, .094), P(-.512, .248, .088), P(-.484, .244, .076), P(-.464, .254, .068)], .0024, 40), NAVY, { line: HAIR, w: .005 }); }
  /* front mech: a cage hung over the big ring */
  { const arc = (r0, r1, a0, a1) => { const q = []; for (let i = 0; i <= 8; i++) q.push([M.bb.x + Math.cos(lerp(a0, a1, i / 8)) * r1, M.bb.y + Math.sin(lerp(a0, a1, i / 8)) * r1]); for (let i = 8; i >= 0; i--) q.push([M.bb.x + Math.cos(lerp(a0, a1, i / 8)) * r0, M.bb.y + Math.sin(lerp(a0, a1, i / 8)) * r0]); return q; };
    for (const z of [.0080, -.0080]) F(plate(arc(ringR + .001, ringR + .0145, 1.56, 2.20), CHAIN_Z + z, .002), STEEL, { line: .4, w: .018 });
    const c = st(.392);
    F(pipe(st(.384), st(.402), .0188, 14), STEEL, { line: .4, w: .016 })
      (pipe(c.clone().setZ(.014), P(c.x + .002, c.y + .004, CHAIN_Z - .008), .007, 8), STEEL, { line: .3, w: .013 }); }
  F.mesh();

  /* ---- chainset ---------------------------------------------------------- */
  const K = tray(), chainset = new T.Group(); chainset.position.copy(M.bb); group.add(chainset);
  const arm = z => {
    const sec = (x, w, d, y0) => [[w, d], [w * .6, d + .0012], [-w * .6, d + .0012], [-w, d], [-w, -d], [w, -d]].map(([a, b]) => P(x * z, a, (y0 + b) * z));
    K(loft([sec(-.018, .008, .004, .064), sec(-.012, .0145, .007, .064), sec(.010, .0155, .0075, .065), sec(.030, .0095, .0062, .066), sec(M.crank - .020, .0078, .0052, .067), sec(M.crank - .008, .0105, .0055, .067), sec(M.crank + .008, .0100, .0055, .067), sec(M.crank + .014, .005, .0045, .067)], { caps: 1 }), STEEL, { line: .5, w: .020, least: .1 })
      (axle(P(0, 0), .070 * z, .0745 * z, .0095, 14), GREY, { line: .35, w: .016 })
      (axle(P(M.crank * z, 0), .060 * z, .078 * z, .0065, 10), GREY, { line: .3, w: .012 });
  };
  arm(1); arm(-1);
  const ring = (n, inner, z, c, o) => K(plate(teeth(n, o), z, .003, [circle(inner, 48)]), c, { line: .4, w: rad(n) - inner, least: n > 40 ? .1 : 0 });
  ring(48, rad(48) - .0165, CHAIN_Z, STEEL, phase(0)); ring(36, rad(36) - .009, CHAIN_Z - .0058, GREY, 0); ring(24, rad(24) - .007, CHAIN_Z - .0116, GREY, 0);
  {
    const spider = [];
    for (let i = 0; i < 5; i++) for (const [a, r] of [[-.36, .0205], [-.075, .064], [-.065, .0755], [.065, .0755], [.075, .064], [.36, .0205]]) {
      const t = (i + .5) / 5 * TAU + a;
      spider.push([Math.cos(t) * r, Math.sin(t) * r]);
    }
    K(plate(spider, CHAIN_Z + .0038, .0042), STEEL, { line: .4, w: .014 });
    for (let i = 0; i < 5; i++) { const t = (i + .5) / 5 * TAU; K(axle(P(Math.cos(t) * .0705, Math.sin(t) * .0705), CHAIN_Z, CHAIN_Z + .008, .0036, 8), BRASS, { line: .25, w: .008 }); }
  }
  K(axle(P(0, 0), .034, .062, .013, 14), GREY, { line: .3, w: .014 });
  K.mesh(chainset);
  /* platform pedals, broad enough for webs */
  const Q = tray(); Q(pipe(P(0, 0, -.050), P(0, 0, .042), .0068, 10), STEEL, { line: .3, w: .012 });
  both(s => {
    Q(new T.BoxGeometry(.028, .020, .080), '#2a3046', { kind: RIB, line: .5, w: .020, m: new T.Matrix4().makeTranslation(s * .036, 0, 0) });
    Q(plate([[-.053, -.007], [-.045, -.011], [.045, -.011], [.053, -.007], [.053, .007], [.045, .011], [-.045, .011], [-.053, .007]], s * .0415, .003, [[[-.044, -.005], [-.024, -.005], [-.024, .005], [-.044, .005]], [[.024, -.005], [.044, -.005], [.044, .005], [.024, .005]]]), BRASS, { line: .4, w: .02 });
  });
  const pedG = Q.geo(), pedals = [1, -1].map(() => { const m = mesh(pedG, body); group.add(m); return m; });

  /* ---- cassette and jockey wheels ------------------------------------------ */
  const Kc = tray(); cogs.forEach((n, i) => {
    const r = rad(n);
    Kc(plate(teeth(n, i === 3 ? phase(3) : i), CHAIN_Z + (i - 3) * .0040, .0022, n > 18 ? [circle(r - .011, 24)] : null), i % 2 ? GREY : STEEL, { line: .3, w: .008 });
  }); Kc(axle(P(0, 0), .030, .0705, .0165, 16), GREY, { line: .3, w: .012 });
  const cassette = Kc.mesh(group, M.rear);
  const jock = upper => {
    const t = tray(), n = 11, off = phase(upper ? 2 : 1);
    t(plate(teeth(n, off), 0, .0036, [circle(.0085, 14)]), '#39415a', { line: .35, w: .014 })(axle(P(0, 0), -.003, .003, .0092, 12), GREY, { line: .2, w: .008 });
    return t.mesh(group, upper ? upJ : lowJk);
  };
  const jockeys = [jock(true), jock(false)];

  /* ==== wheels ============================================================ */
  const wheel = (hubW, flangeR) => {
    const t = tray(), n = 96, R = M.wheelR, a = .018, turnRing = (sec, seg = n) => loft(Array.from({ length: seg + 1 }, (_, i) => {
      const g = i / seg * TAU;
      return sec.map(([r, z]) => P(Math.cos(g) * r, Math.sin(g) * r, z));
    }));
    t(turnRing(Array.from({ length: 13 }, (_, j) => { const g = (j / 12 - .5) * 4.36; return [R - a + Math.cos(g) * a, Math.sin(g) * a]; })), CREAM, { id: RUBBER / .0731, kind: TYRE, line: .6, w: .030, least: .1 });
    t(turnRing([[.3028, .0162], [.3028, -.0162], [.292, -.0148], [.284, -.008], [.282, 0], [.284, .008], [.292, .0148]]), STEEL, { kind: RIM, line: .42, w: .018, least: .1 });
    /* three-cross lacing: 16 spokes a side, half of them pulling, half trailing. The eight that stay to the last are evenly spaced */
    [1, -1].forEach((z, f) => {
      const fz = hubW[f];
      for (let j = 0; j < 16; j++) {
        const h = (j + f * .5) / 16 * TAU, r = h + (j % 2 ? -1 : 1) * 3 / 16 * TAU, w = z * (fz + (j % 2 ? .0018 : -.0018)), p0 = P(Math.cos(h) * flangeR, Math.sin(h) * flangeR, w), p1 = P(Math.cos(r) * .2835, Math.sin(r) * .2835, z * .004);
        const late = [.05, .5, .75, 1][f * 2 + j % 2];
        t(tube([p0, p1], .00135, { rs: 5, seg: 1, caps: false }), '#dfe2dc', { line: HAIR, kind: SPOKE, w: .0027, least: late });
        t(tube([mid(p1, p0, .05), p1], .0026, { rs: 6, seg: 1, caps: false }), BRASS, { line: HAIR, kind: SPOKE, w: .005, least: 1 });
      }
    });
    return t;
  };
  /* large flange hub, bright flanges on a darker barrel */
  const hub = (t, l, r, fl, bore) => {
    t(turned([[0, bore], [(l + r) * .3, bore * .8], [(l + r) * .7, bore * .8], [l + r, bore]], P(0, 0, -l), V(0, 0, 1), 18), GREY, { line: .4, w: .016 });
    for (const z of [-l, r]) t(turned([[-.0026, fl + .002], [-.0018, fl + .0045], [.0018, fl + .0045], [.0026, fl + .002]], P(0, 0, z), V(0, 0, 1), 28), STEEL, { line: .42, w: .016 })
      (turned([[-.0046, bore + .003], [.0046, bore + .003]], P(0, 0, z), V(0, 0, 1), 18), GREY, { line: .35, w: .012 });
  };
  /* a wing nut on each side holds the wheel */
  const wing = (t, c, z0, z) => {
    t(axle(c, z * z0, z * (z0 + .010), .0085, 10), BRASS, { line: .4, w: .016 });
    both(s => t(plate([[0, -.005], [s * .010, -.006], [s * .024, .001], [s * .026, .009], [s * .019, .011], [s * .008, .006], [0, .005]], z * (z0 + .008), .003), BRASS, { line: .4, w: .014, m: new T.Matrix4().makeTranslation(c.x, c.y, 0) }));
  };
  const stem0 = t => { t(pipe(P(.286, 0, 0), P(.246, 0, 0), .0030, 8), BRASS, { line: .3, w: .007 }); t(pipe(P(.252, 0, 0), P(.240, 0, 0), .0044, 8), NAVY, { line: 0, w: .008 }); };
  const rearT = wheel([.028, .036], .030); hub(rearT, .036, .028, .029, .015); stem0(rearT); rearT(axle(P(0, 0), -.078, .078, .006, 10), GREY, { line: .3, w: .01 });
  const rearW = rearT.mesh(group, M.rear);
  const E = tray(); both(z => wing(E, M.rear, DROP + .004, z)); E.mesh();

  /* ==== everything that turns with the handlebar ============================ */
  const front = new T.Group(), held = new T.Group(); front.position.copy(M.headTop); held.position.copy(M.headTop).negate(); front.add(held); group.add(front);
  const N = tray(), fwd = V(axis.y, -axis.x, 0), A = M.front, forkInk = { id: newId(), line: .5, w: .028, least: .1 };
  /* fork: flat crown, blades that hold the steering line then sweep forward to the axle */
  const foot = ax(A.y), reach = A.clone().sub(foot).dot(fwd), legs = crown.clone().sub(A).dot(axis);
  both(z => { const pts = []; for (let i = 0; i <= 9; i++) { const t = i / 9, y = t * legs, bow = -.010 * Math.sin(Math.PI * clamp(t / .78)) + (reach) * ss(.42, 1.06, t) / ss(.42, 1.06, 1); pts.push(crown.clone().addScaledVector(axis, -y).addScaledVector(fwd, bow).setZ(z * lerp(.0350, .0520, Math.pow(t, 1.3)))); }
    N(tube(pts, t => lerp(.0136, .0074, Math.pow(t, 1.15)), { rs: 12, seg: 22 }), RED, forkInk);
    N(plate([[A.x + .012, A.y - .004], [A.x + .010, A.y + .012], [A.x - .010, A.y + .022], [A.x - .016, A.y + .016], [A.x - .010, A.y - .010], [A.x + .004, A.y - .012]], z * .053, .005), STEEL, { line: .4, w: .016 });
    wing(N, A, .056, z);
    /* chrome socks */ N(tube(pts.slice(-3).map(p => p.clone()), t => lerp(.0100, .0080, t), { rs: 10, seg: 6 }), STEEL, { line: .3, w: .013 }); });
  N(loft([-.0525, -.047, -.022, .022, .047, .0525].map((z, i) => {
    const w = [.012, .0178, .0205, .0205, .0178, .012][i], h = [.008, .0120, .0138, .0138, .0120, .008][i];
    return Array.from({ length: 14 }, (_, j) => { const a = j / 14 * TAU; return crown.clone().addScaledVector(fwd, Math.cos(a) * w).addScaledVector(axis, Math.sin(a) * h).setZ(z); });
  }), { caps: 1 }), RED, { line: .5, w: .026 });
  /* front guard, its stays, and a leather flap for the feet behind */
  N(guard(A, 52, 206), STEEL, { kind: HAMMER, line: .5, w: .027 });
  both(z => { for (const a of [172, 196]) N(wire([P(A.x - .006, A.y + .006, z * .050), polar(A, .30, a, z * .036), polar(A, .3285, a, z * .0272)], .0024, 6), STEEL, stayInk); });
  {
    const e = polar(A, .3515, 203), m = new T.Matrix4().makeTranslation(e.x, e.y, 0).multiply(new T.Matrix4().makeRotationZ(.36)).multiply(new T.Matrix4().makeRotationY(Math.PI / 2));
    N(plate([[-.021, .012], [.021, .012], [.026, -.044], [.018, -.052], [-.018, -.052], [-.026, -.044]], 0, .0035), LEATHER, { kind: HIDE, line: .5, w: .03, m });
  }
  const upF = crown.clone().sub(A).setZ(0).normalize(); caliper(N, A, upF, fwd);

  /* stem and bar: north road, swept back to the wings */
  const quill = ax(.886), clampP = quill.clone().add(P(.040, .010));
  N(pipe(ax(.846), quill.clone().addScaledVector(axis, .006), .0112, 14), STEEL, { line: .45, w: .02 })
    (turned([[0, .0125], [.004, .0125], [.007, .007]], quill.clone().addScaledVector(axis, .005), axis, 14), STEEL, { line: .4, w: .018 })
    (tube([quill.clone().addScaledVector(axis, -.006), quill.clone().add(P(.018, .003)), clampP], .0105, { rs: 12, seg: 6 }), STEEL, { line: .45, w: .02 })
    (axle(clampP, -.019, .019, .0158, 14), STEEL, { line: .45, w: .02 });
  both(z => {
    const G = M.grip, bar = [clampP.clone(), clampP.clone().add(P(.002, .001, z * .040)), P(.418, .899, z * .094), P(.384, .902, z * .146), P(.338, .906, z * .206), P(G.x, G.y, z * G.z), P(.240, .909, z * .275), P(.206, .906, z * .286)];
    N(tube(bar, .0098, { rs: 12, seg: 40 }), STEEL, { line: .5, w: .020, least: 2.2 });
    const grip = [P(.329, .9068, z * .2165), P(G.x, G.y, z * G.z), P(.240, .909, z * .275), P(.204, .906, z * .2866)];
    N(tube(grip, t => .0150 + .0016 * Math.sin(t * Math.PI) - .002 * ss(.0, .08, .08 - t), { rs: 14, seg: 16 }), CORK, { kind: FLECK, line: .55, w: .030 });
    N(turned([[-.0015, .0170], [.004, .0170], [.0065, .012]], P(.204, .906, z * .2866), V(-.036, -.003, z * .0116), 14), BRASS, { line: .4, w: .018 });
    /* brake lever and its housing, looping up and over */
    N(turned([[-.009, .0135], [.009, .0135]], P(.352, .9048, z * .188), V(-.046, .004, z * .060), 12), STEEL, { line: .4, w: .018 })
      (tube([P(.360, .888, z * .186), P(.340, .882, z * .206), P(.300, .876, z * .240), P(.255, .872, z * .264), P(.232, .878, z * .274)], t => lerp(.0060, .0046, t), { rs: 8, seg: 16 }), STEEL, { line: .42, w: .013 })
      (pipe(P(.353, .902, z * .187), P(.360, .886, z * .186), .0055, 8), STEEL, { line: .3, w: .011 });
    const end = z > 0 ? mid(topJ, seat, .085).add(P(.002, .019, .002)) : A.clone().addScaledVector(upF, .414).addScaledVector(fwd, .022), loopy = z > 0 ? [P(.364, .892, .184), P(.420, .905, .176), P(.462, .905, .118), P(.462, .866, .056), P(.424, .812, .034), P(.398, .797, .026), end] : [P(.364, .892, -.184), P(.424, .900, -.176), P(.480, .886, -.112), P(.494, .824, -.042), P(.476, .756, -.006), end];
    N(wire(loopy, .0025, 40), NAVY, { line: HAIR, w: .005 });
  });
  /* lamp on its bracket, brass rim, ribbed glass */
  const L = M.lamp; N(wire([crown.clone().add(P(.014, .004)), P(.498, .700), P(.548, .706), P(L.x - .012, L.y - .040)], .0046, 14, 8), STEEL, { line: .4, w: .010 })
    (pipe(P(L.x - .012, L.y - .042), P(L.x - .012, L.y - .030), .008, 10), STEEL, { line: .35, w: .014 });
  N(turned([[-.052, .004], [-.049, .014], [-.036, .026], [-.016, .0345], [.006, .0365]], L, V(1, 0, 0), 24), STEEL, { line: .55, w: .05 })
    (turned([[.004, .0375], [.007, .0395], [.013, .0395], [.016, .0365]], L, V(1, 0, 0), 24), BRASS, { line: .4, w: .014 })
    (turned([[.014, .0355], [.020, .031], [.025, .019], [.027, .004]], L, V(1, 0, 0), 24), '#efe2a6', { kind: LENS, line: .4, w: .05 });
  /* bottle dynamo: its roller leans on the tyre wall just ahead of the fork */
  { const c = polar(A, .309, 99.5, .031), d = polar(V(), 1, 99.5).negate().add(V(0, 0, .10)); N(turned([[-.010, .0055], [-.008, .0090], [.004, .0090], [.006, .0045], [.012, .0045], [.014, .012], [.020, .0155], [.058, .0155], [.066, .012], [.071, .005]], c, d, 16), STEEL, { line: .5, w: .028 })
    (turned([[.026, .0160], [.034, .0160]], c, d, 16), BRASS, { line: .3, w: .008 })
    (pipe(c.clone().addScaledVector(d, .040), ax(.598).addScaledVector(fwd, -.004).setZ(.040), .0050, 8), STEEL, { line: .3, w: .010 });
    N(wire([c.clone().addScaledVector(d, .070), polar(A, .225, 104, .044), polar(A, .290, 113, .054), P(.470, .700, .024), P(L.x - .046, L.y - .012, .004)], .0018, 24, 5), NAVY, { line: HAIR, w: .004 }); }
  N.mesh(held);
  const frontT = wheel([.030, .030], .024); hub(frontT, .030, .030, .024, .010); stem0(frontT); frontT(axle(P(0, 0), -.052, .052, .005, 10), GREY, { line: .3, w: .01 });
  const frontW = frontT.mesh(held, A);
  /* the bell hangs from its own little pivot so it can jump */
  const bell = new T.Group(), base = P(M.bell.x + .012, M.bell.y - .019, M.bell.z), B = tray(); bell.position.copy(base); held.add(bell);
  {
    const o = M.bell.clone().sub(base), up = V(-.10, 1, .12);
    B(turned([[-.012, .0255], [-.0095, .0268], [-.004, .0255], [.004, .0205], [.010, .0120], [.0125, .004]], o, up, 24), BRASS, { line: .55, w: .034 })
      (turned([[.011, .005], [.0145, .0052], [.017, .003]], o, up, 10), BRASS, { line: .4, w: .009 })
      (pipe(P(0, -.004), o.clone().addScaledVector(up, -.010), .0055, 8), STEEL, { line: .3, w: .011 })
      (tube([o.clone().add(P(-.004, -.013, .020)), o.clone().add(P(-.016, -.015, .034)), o.clone().add(P(-.030, -.014, .040))], t => .0028 + .0022 * t, { rs: 8, seg: 6 }), STEEL, { line: .3, w: .009 });
  }
  B.mesh(bell);

  /* ==== the pennant ======================================================== */
  /* whip and flag are bent on the CPU, so the shadow bends with them. It is raked back, clear of the bird's tail */
  const foot0 = P(R.x - .152, R.y - .010, 0), WHIP = .620, nW = 9, nF = 10, W = tray();
  W(tube(Array.from({ length: nW + 1 }, (_, i) => P(0, i / nW * WHIP, 0)), t => lerp(.0062, .0040, t), { straight: 1, seg: nW, rs: 6 }), '#6d4a3a', { line: .5, w: .010, least: 1.9 });
  const flag = new T.PlaneGeometry(1, 1, nF, 2); flag.translate(.5, 0, 0); W(flag, CREAM, { kind: FLAG, line: .5, w: .050 });
  const flagM = mesh(W.geo(), press({ side: T.DoubleSide })); flagM.position.copy(foot0); group.add(flagM);
  const pos = flagM.geometry.attributes.position, nor = flagM.geometry.attributes.normal, rest = pos.array.slice(), first = pos.count - flag.attributes.position.count;
  pos.setUsage(T.DynamicDrawUsage);
  nor.setUsage(T.DynamicDrawUsage);
  const flutter = f => {
    const g = clamp(f.g), t = f.t, sag = .74 * Math.atan2(g * (1 - .82 * ss(.05, .5, wind)), .10 + wind * 1.5), cs = Math.cos(sag), sn = Math.sin(sag), amp = .008 + .016 * wind;
    const bend = h => -.150 * h - (.030 + .085 * wind) * h * h + Math.sin(t * 5.3 + f.s * .4) * .010 * h * h * (.3 + f.rough + wind), lean = h => Math.sin(t * 3.7) * .008 * h * h;
    for (let i = 0; i < pos.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
      if (i < first) { const h = y / WHIP; pos.setXYZ(i, x + bend(h), y - .02 * h * wind, z + lean(h)); continue; }
      const q = y * (1 - x * .96), h = 1 - (.5 - q) * .086 / WHIP, a = x * 7.5 - flap, w = Math.sin(a) * amp * x * 1.5, up = Math.sin(a * .7 + 1) * amp * x * (.5 + 1.2 * (1 - g)), len = x * .168;
      pos.setXYZ(i, bend(h) - len * cs + sn * w * .6, WHIP * h - .02 * wind - len * sn + up, lean(h) + w); const s = Math.cos(a) * .55 * x; nor.setXYZ(i, -s * cs, -s * sn, -1); }   /* the flag is laid out backwards, so its normals are too */
    pos.needsUpdate = nor.needsUpdate = true;
  };

  /* ---- riding -------------------------------------------------------------- */
  let wind = 0, flap = 0, halt = 0, last = -9;
  const update = f => {
    /* wind and brakes are felt a moment later. After a jump in time there is nothing to wait for */
    const jump = Math.abs(f.t - last) > .25, k = jump ? 1 : 1 - Math.exp(-(f.dt || 0) * 7); last = f.t;
    wind = lerp(wind, clamp(f.air) * (.35 + .65 * Math.min(1, f.cad)), k); flap = jump ? f.t * 12 : flap + (f.dt || 0) * (3 + 15 * wind);
    /* halted, it leans on the rider's planted foot. The bird leans with it */
    f.halt = halt = lerp(halt, f.stop || 0, k); f.lean = group.rotation.x = .13 * ss(.25, 1, halt);
    chainset.rotation.z = -f.crank; rearW.rotation.z = frontW.rotation.z = -f.wheel;
    const roll = f.crank * 48; cassette.rotation.z = -roll / 18; jockeys[0].rotation.z = roll / 11; jockeys[1].rotation.z = -roll / 11; runChain(f.crank * ringR);
    pedals.forEach((p, i) => { p.position.copy(PB.pedal(f.crank, i ? -1 : 1)); p.rotation.z = -.10 * Math.sin(f.crank + i * Math.PI + .6); });
    front.quaternion.setFromAxisAngle(axis, f.steer);
    const r = f.ring || 0, a = (1 - r) * 30; bell.position.y = base.y + Math.abs(Math.sin(a * .5)) * r * r * .030; bell.rotation.set(Math.sin(a) * r * .55, 0, Math.cos(a * .8) * r * .35);
    uLamp.value = clamp(f.lamp || 0); flutter(f);
  };
  return { group, update };
};
})();
