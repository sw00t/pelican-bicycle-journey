/* The print shop. Shared uniforms, the ink material, geometry helpers.
   Everything on the page is drawn with PB.kit.ink() so that every surface
   lands in the same two buffers: colour, and (region id, depth, line weight).
   The press (press.js) turns those into a woodblock print. */
(() => {
const T = THREE, PB = window.PB = window.PB || {};
T.ColorManagement.enabled = false;               // print colours are plain sRGB, no conversions

const C = c => c instanceof T.Color ? c : new T.Color(c);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2;

/* seeded random, so every visit prints the same edition */
const rng = (seed = 1) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* smooth 1D/2D value noise on the CPU, range 0..1 */
const h1 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const n1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u); };
const n2 = (x, y) => { const i = Math.floor(y), f = y - i, u = f * f * (3 - 2 * f); return lerp(n1(x + i * 57.31), n1(x + (i + 1) * 57.31), u); };
const fbm = (x, y = 0, o = 4) => { let a = .5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); t += a; x *= 2.03; y *= 2.03; a *= .5; } return s / t; };

/* shared uniforms. Arrays of two: [print on the left, print on the right] */
const noiseTex = (() => {
  const r = rng(7), d = new Uint8Array(256 * 256 * 4); for (let i = 0; i < d.length; i++) d[i] = r() * 256;
  const t = new T.DataTexture(d, 256, 256, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
})();
const two = f => ({ value: [f(), f()] });
const G = {
  uT: { value: 0 }, uS: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uRect: { value: new T.Vector4(0, 0, 1, 1) },
  uMid: { value: 1e6 }, uPx: { value: 1 }, uDrag: { value: new T.Vector2() }, uHor: { value: .4 },
  uL: two(() => V(.4, .8, .45).normalize()), uTint: two(() => C('#fff')), uShd: two(() => C('#8a90b0')),
  uFogC: two(() => C('#fff')), uFogR: two(() => new T.Vector2(20, 200)), uShC: two(() => C('#556')),
  uNoise: { value: noiseTex }
};

const GLSL = `
precision highp sampler2D;
uniform float uT,uS,uMid,uPx,uHor; uniform vec2 uRes,uDrag; uniform vec4 uRect; uniform sampler2D uNoise;
uniform vec3 uL[2],uTint[2],uShd[2],uFogC[2],uShC[2]; uniform vec2 uFogR[2];
#define TAU 6.2831853
#define sat(x) clamp(x,0.,1.)
float h11(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(uNoise,(i+f+.5)/256.).x;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+17.3;a*=.5;}return s/.9375;}
float n3(vec3 p){float i=floor(p.z),f=p.z-i;f=f*f*(3.-2.*f);return mix(n2(p.xy+i*vec2(37.,17.)),n2(p.xy+(i+1.)*vec2(37.,17.)),f);}
`;
const FR = GLSL + 'float aastep(float e,float x){float w=fwidth(x)*.7+1e-6;return smoothstep(e-w,e+w,x);}\n';

/* region ids, each far from the last. Every print counts its own, and so does the rider, so a print has the same lines whatever was built before it.
   counted(name, fn) runs fn with the count of that print */
const counts = {}; let count = { n: 0 };
const counted = (name, fn) => { const last = count; count = counts[name] ??= { n: 0 }; try { return fn(); } finally { count = last; } };
const nextId = () => ((++count.n * .6180339) % 1) * .94 + .03;

/* ---- the ink material ------------------------------------------------
   color, shade      lit colour and (optional) explicit shadow colour
   line  0..1        weight of the key line around it (0 = no line; below 0 it also rubs out the lines behind it)
   self  0..1        draw lines where it overlaps itself in depth
   th    -1..1       where light turns to shadow (n.l threshold)
   cut, cutF         gouge marks along the terminator: strength, frequency
   emit  0..1        1 = flat colour, ignores the light
   fog   0..1        how much distance fades it
   grain 0..1        how strongly wood grain shows in it
   wrap, par         repeat along the ride every `wrap` metres, scrolling at `par` x road speed
   vert, surf        GLSL hooks (see CONTRACT.md)
   vcol, aid         use geometry `color` / `aId` attributes
   ids               number of distinct ids across instances (default all)            */
const ink = (o = {}) => {
  const id = o.id ?? nextId(), un = {};
  for (const k in G) un[k] = G[k];
  Object.assign(un, { uCol: { value: C(o.color ?? '#fff') }, uSh: { value: o.shade ? C(o.shade) : C('#000') }, uHasSh: { value: o.shade ? 1 : 0 },
    uA: { value: new T.Vector4(o.line ?? .5, o.self ?? 0, o.th ?? 0, o.cut ?? 0) }, uB: { value: new T.Vector4(o.cutF ?? 30, o.emit ?? 0, o.fog ?? (PB.heroMode ? 0 : 1), o.grain ?? .5) },
    uId: { value: id }, uWrap: { value: o.wrap ?? 0 }, uPar: { value: o.par ?? 1 } }, o.uniforms || {});
  const m = new T.ShaderMaterial({
    glslVersion: T.GLSL3, uniforms: un, side: o.side ?? T.FrontSide, vertexColors: !!o.vcol,
    depthWrite: o.depthWrite ?? true, depthTest: o.depthTest ?? true,
    vertexShader: GLSL + `
      uniform float uWrap,uPar,uId; ${o.aid ? 'in float aId;' : ''} ${o.vdecl || ''}
      out vec3 vN,vP,vW,vC; out vec2 vUv; out float vD; flat out float vId; flat out float vInst; ${o.vary ? o.vary.split(';').filter(s => s.trim()).map(s => 'out ' + s.trim() + ';').join('') : ''}
      void main(){
        vec3 p=position,n=normal; float inst=0.; mat4 M=modelMatrix;
        #ifdef USE_INSTANCING
          M=modelMatrix*instanceMatrix; inst=float(gl_InstanceID);
        #endif
        vC=vec3(1.);
        #ifdef USE_COLOR
          vC=color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vC*=instanceColor;
        #endif
        vUv=uv; vP=p; vInst=inst;
        vId=uId; ${o.aid ? 'vId+=aId*.0731;' : ''} vId+=${o.ids ? `mod(inst,${(+o.ids).toFixed(1)})` : 'inst'}*.38196;
        vec3 org=(M*vec4(0.,0.,0.,1.)).xyz, shift=vec3(0.);
        if(uWrap>0.){float x=org.x-uS*uPar;shift.x=mod(x+uWrap*.5,uWrap)-uWrap*.5-org.x;}
        vec4 w; { ${o.vert || ''} } /* may edit p, n, shift (object space / world shift) */
        w=M*vec4(p,1.); w.xyz+=shift; ${o.vertw || ''}
        vN=normalize(transpose(inverse(mat3(M)))*n); vW=w.xyz;
        vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      layout(location=0) out vec4 oC; layout(location=1) out vec4 oD;
      ${FR}
      uniform vec3 uCol,uSh; uniform float uHasSh,uId; uniform vec4 uA,uB;
      in vec3 vN,vP,vW,vC; in vec2 vUv; in float vD; flat in float vId; flat in float vInst; ${o.vary ? o.vary.split(';').filter(s => s.trim()).map(s => 'in ' + s.trim() + ';').join('') : ''}
      struct Surf{vec3 col,shade;float hasShade,id,line,self,th,cut,cutF,emit,fog,grain;};
      ${o.decl || ''}
      void main(){
        int k=gl_FragCoord.x<uMid?0:1;
        vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N;
        Surf S=Surf(uCol*vC,uSh,uHasSh,vId,uA.x,uA.y,uA.z,uA.w,uB.x,uB.y,uB.z,uB.w);
        vec3 L=uL[k]; float nl=dot(N,L);
        { ${o.surf || ''}
        }
        float g=0.; if(S.cut>0.){float r=n2(vP.xy*S.cutF*.35+vP.z*9.);g=(abs(fract((vP.x*.8+vP.y*1.9+vP.z*1.1)*S.cutF*.25+r*.35)-.5)*2.-.5)*S.cut;}
        float w=fwidth(nl)*.8+.004, lit=smoothstep(-w,w,nl-S.th+g);
        vec3 sh=S.hasShade>.5?S.shade*mix(vec3(1.),uTint[k],.5):S.col*uShd[k];
        vec3 c=mix(mix(sh,S.col*uTint[k],lit),S.col,S.emit);
        float f=smoothstep(uFogR[k].x,uFogR[k].y,vD)*S.fog;
        c=mix(c,uFogC[k],f);
        /* the press blends samples along an edge, and a very large negative number shows even where it is a small part of the blend.
           The surface rubs out lines behind it (z), or is of a kind that has none, or has lost it in the haze (w); all of the last two count as one ground */
        float id=(fract(S.id)*.98+.01)*${PB.heroMode ? PB.idScale.rider : PB.idScale.print},ln=S.line*(S.line<0.?600.:1.-f*.85),sf=S.self;
        #ifdef OPAQUE
        if(max(ln,sf)<.05&&(uA.x==0.||f>.5)){id=0.;sf=-600.;}
        #endif
        oC=vec4(c,${PB.heroMode?'.5+.5*':'.49*'}S.grain); oD=vec4(id,log2(1.+max(vD,0.))/14.,ln,sf);
      }`
  });
  m.userData.id = id; return m;
};

/* full-sheet sky, drawn first. `surf` gets:
   uv   0..1 across the print, q = uv but drifting with the camera when the viewer looks round
   h    0 at the horizon, 1 at the top of the print, negative below; asp = print width / height
   px   size of one pixel in uv.y units. Set col; set id and line to get key lines round shapes */
const sky = (o = {}) => {
  const un = {}; for (const k in G) un[k] = G[k];
  const st = o.stops || [[0, '#fff'], [1, '#88a']];
  Object.assign(un, { uSt: { value: st.map(s => s[0]) }, uSc: { value: st.map(s => C(s[1])) } }, o.uniforms || {});
  const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: un, depthWrite: false, depthTest: false,
    vertexShader: `void main(){gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `layout(location=0) out vec4 oC; layout(location=1) out vec4 oD; ${FR}
      uniform float uSt[${st.length}]; uniform vec3 uSc[${st.length}];
      vec3 ramp(float x){vec3 c=uSc[0];for(int i=1;i<${st.length};i++)c=mix(c,uSc[i],smoothstep(uSt[i-1],uSt[i],x));return c;}
      ${o.decl || ''}
      void main(){
        vec2 uv=(gl_FragCoord.xy-uRect.xy)/uRect.zw; float asp=uRect.z/uRect.w, px=1./uRect.w;
        vec2 q=uv+uDrag; float h=(q.y-uHor)/max(.08,1.-uHor);
        float wob=(n2(vec2(uv.x*asp*3.,uv.y*40.))-.5)*${(o.wobble ?? .03).toFixed(3)};
        vec3 col=ramp(h+wob); float id=.005,line=0.,grain=${(o.grain ?? .8).toFixed(2)};
        { ${o.surf || ''}
        }
        oC=vec4(col,grain*.49); oD=vec4(id*${PB.idScale.print},1.,line,0.);
      }` });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = -1000; return q;
};

/* ---- geometry ------------------------------------------------------- */
/* skin a stack of rings: rings[i][j] = Vector3, same count in each. caps closes the ends */
const loft = (rings, o = {}) => {
  const n = rings[0].length, m = rings.length, pos = [], uv = [], ix = [];
  rings.forEach((r, i) => { for (let j = 0; j <= n; j++) { const p = r[j % n]; pos.push(p.x, p.y, p.z); uv.push(j / n, i / (m - 1)); } });
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  if (o.caps) for (const [i, flip] of [[0, 1], [m - 1, 0]]) { const c = pos.length / 3, q = rings[i].reduce((s, p) => s.add(p), V()).multiplyScalar(1 / n); pos.push(q.x, q.y, q.z); uv.push(.5, i ? 1 : 0); for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; flip ? ix.push(c, a + 1, a) : ix.push(c, a, a + 1); } }
  /* make sure the skin faces outwards whichever way the rings were wound */
  let vol = 0; for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3; vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) + pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
  if (vol < 0 && !o.keep || o.flip) for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  /* weld the seam normals */
  const N = g.attributes.normal; for (let i = 0; i < m; i++) { const a = i * (n + 1), b = a + n, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; for (const k of [a, b]) N.setXYZ(k, x / l, y / l, z / l); }
  return g;
};
/* round tube through points, radius number or function(t) */
const tube = (pts, r = .01, o = {}) => {
  const cu = pts.length > 2 && !o.straight ? new T.CatmullRomCurve3(pts, !!o.closed, 'catmullrom', o.tension ?? .5) : null, seg = o.seg ?? (cu ? pts.length * 6 : 1), rs = o.rs ?? 10;
  const at = t => { if (cu) return cu.getPointAt(t); const k = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)); return pts[i].clone().lerp(pts[i + 1], k - i); };
  const P = []; for (let i = 0; i <= seg; i++) P.push(at(i / seg));
  let nrm = null; const rings = P.map((p, i) => {
    const tan = P[Math.min(seg, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
    if (!nrm) { nrm = Math.abs(tan.y) < .9 ? V(0, 1, 0) : V(1, 0, 0); } nrm = nrm.clone().addScaledVector(tan, -nrm.dot(tan)).normalize();
    const bin = tan.clone().cross(nrm), rad = typeof r === 'function' ? r(i / seg) : r, sq = o.squash ?? 1;
    return Array.from({ length: rs }, (_, j) => { const a = -j / rs * TAU; return p.clone().addScaledVector(nrm, Math.cos(a) * rad).addScaledVector(bin, Math.sin(a) * rad * sq); });
  });
  return loft(rings, { caps: o.caps ?? true });
};
/* merge geometries into one draw call. parts: [geo, {color, id, m:Matrix4}] */
const merge = parts => {
  const pos = [], nor = [], uv = [], col = [], ids = [], ix = []; let base = 0;
  for (const [g0, o = {}] of parts) {
    const g = g0.clone(); if (o.m) g.applyMatrix4(o.m); const n = g.attributes.position.count, c = C(o.color ?? '#fff');
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); g.attributes.uv ? uv.push(...g.attributes.uv.array) : uv.push(...new Float32Array(n * 2));
    for (let i = 0; i < n; i++) { g.attributes.color ? col.push(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)) : col.push(c.r, c.g, c.b); ids.push(o.id ?? (g.attributes.aId ? g.attributes.aId.getX(i) : 0)); }
    if (g.index) for (const i of g.index.array) ix.push(i + base); else for (let i = 0; i < n; i++) ix.push(i + base); base += n;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('aId', new T.Float32BufferAttribute(ids, 1)); g.setIndex(ix); return g;
};
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s));
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.frustumCulled = false; return o; };
/* instanced copies: place(i, rnd) returns a Matrix4 (or {m, color}) */
const scatter = (g, m, n, place, seed = 1) => { const r = rng(seed), o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; for (let i = 0; i < n; i++) { const q = place(i, r), M = q.isMatrix4 ? q : q.m; o.setMatrixAt(i, M); if (q.color) o.setColorAt(i, C(q.color)); } return o; };
/* a flat cut-out standing in the XY plane, from [x,y] points, smoothed if curve is set */
const card = (pts, o = {}) => { const v = pts.map(p => new T.Vector2(p[0], p[1])), s = new T.Shape(o.curve ? new T.SplineCurve([...v, v[0]]).getPoints(pts.length * (o.curve === true ? 6 : o.curve)) : v); return o.depth ? new T.ExtrudeGeometry(s, { depth: o.depth, bevelEnabled: false }) : new T.ShapeGeometry(s); };
/* a ridge line: a wide card whose top edge is y(x). Good for hills, coasts, tree lines */
const ridge = (w, seg, y, base = -5) => { const pos = [], ix = [], uv = []; for (let i = 0; i <= seg; i++) { const x = (i / seg - .5) * w; pos.push(x, base, 0, x, y(x), 0); uv.push(i / seg, 0, i / seg, 1); if (i < seg) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
/* flat ground quad at y, finely split along x if needed */
const floor = (w, d, sx = 1, sz = 1) => { const g = new T.PlaneGeometry(w, d, sx, sz); g.rotateX(-Math.PI / 2); return g; };

/* bare paper road: the strip where no block was cut. Carries the ride through space, ruled along its near
   edge like the scale it is: a tick every half metre, a longer one every five. Far off, ticks fade out whole.
   path(x) -> [y, z] bends it away from the rider (keep it at 0,0 for |x| < 6) */
const paperRoad = (o = {}) => {
  const len = o.len ?? 2400, w = o.w ?? 2.3, seg = o.seg ?? 160, path = o.path || (() => [0, 0]), pos = [], uv = [], ix = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg * 2 - 1, x = Math.sign(t) * Math.pow(Math.abs(t), 1.8) * len / 2, [y, z] = path(x); pos.push(x, y, z - w / 2, x, y, z + w / 2, x, y - .05, z + w / 2); uv.push(x, 0, x, 1, x, 1.05); if (i < seg) { const a = i * 3; ix.push(a, a + 1, a + 4, a, a + 4, a + 3, a + 1, a + 2, a + 5, a + 1, a + 5, a + 4); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return mesh(g, ink(Object.assign({ color: '#f1ede1', emit: 1, grain: .12, line: .8, fog: 0, side: T.DoubleSide, surf: `
    float x=vUv.x+uS, z=vUv.y, w=fwidth(x)*.7, hw=max(.016,w*.7), a=abs(fract(x*2.+.5)-.5)*.5, b=abs(fract(x*.2+.5)-.5)*5.;
    float tick=max((1.-smoothstep(hw-w,hw+w,a))*aastep(.89,z)*smoothstep(.07,.035,w),(1.-smoothstep(hw-w,hw+w,b))*aastep(.80,z)*smoothstep(.7,.35,w));
    S.col=mix(S.col,S.col*.50+vec3(.02,.04,.10),tick*step(z,1.)); if(z>1.001)S.col*=.72; ${o.surf || ''}` }, o.mat || {})));
};

/* ---- the bicycle's fixed points, in rig space: x forward, y up, z to the rider's right (towards the default camera) */
const MOUNT = PB.MOUNT = { wheelR: .33, rear: V(-.46, .33, 0), front: V(.56, .33, 0), bb: V(0, .285, 0), crank: .115, pedalZ: .12, saddle: V(-.19, .70, 0), headTop: V(.415, .80, 0), headBot: V(.465, .62, 0), grip: V(.29, .91, .25), bell: V(.36, .925, .14), lamp: V(.60, .74, 0), rack: V(-.52, .72, 0) };
/* centre of a pedal: side +1 right, -1 left */
PB.pedal = (crank, side = 1) => { const a = -crank + (side < 0 ? Math.PI : 0); return V(MOUNT.bb.x + Math.cos(a) * MOUNT.crank, MOUNT.bb.y + Math.sin(a) * MOUNT.crank, MOUNT.pedalZ * side); };
/* turn a rig space point with the handlebar: steer in radians about the steering axis */
PB.steer = (v, steer) => { const ax = MOUNT.headTop.clone().sub(MOUNT.headBot).normalize(); return v.clone().sub(MOUNT.headTop).applyAxisAngle(ax, steer).add(MOUNT.headTop); };

/* ---- registry -------------------------------------------------------- */
PB.worlds = {}; PB.world = (id, def) => { def.id = id; PB.worlds[id] = def; };
PB.kit = { T, C, V, clamp, lerp, ss, TAU, rng, n1, n2, fbm, h1, G, GLSL, ink, sky, loft, tube, merge, M4, mesh, scatter, card, ridge, floor, paperRoad, counted };
})();
