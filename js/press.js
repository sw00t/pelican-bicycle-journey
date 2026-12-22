/* The press. Renders one or two worlds side by side into a colour block and a
   key block, lays the rider over both, then prints them on paper. Where the
   rider crosses bare paper only the key lines are printed. */
(() => {
const PB = window.PB, { T, C, V, G, GLSL, lerp } = PB.kit;

const POST = `
precision highp float; ${GLSL}
uniform sampler2D tC,tD; uniform vec4 uGap; /* gap x0,x1, gap on?, title */
uniform vec3 uPage,uPageInk,uSheet,uInk[2]; uniform float uBoil,uGrain[2],uLineW; out vec4 o;
vec3 n2v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(uNoise,(i+f+.5)/256.).xyz;}
const vec2 AX[4]=vec2[4](vec2(1.,0.),vec2(0.,1.),vec2(1.,1.),vec2(1.,-1.));
vec4 key(vec2 q){return textureLod(tD,q/uRes,0.);}
vec4 own(vec4 v){return min(v.z,v.w)<0.?vec4(v.xy,-1.,0.):v;}
/* a part too thin to carry a line (spokes, wires, a tyre: z below 0) is looked past, on the ground even where that comes a little nearer than
   the tyre on it. So is a surface with no line of its own (rain, snow: w below 0) in front. y: the depths down to which each is looked past */
vec4 past(vec2 q,vec4 last,vec2 y){vec4 v=key(q);return v.z<0.&&v.y<y.x||v.w<0.&&v.y<y.y?last:own(v);}
/* how far sample v has crossed from region a towards region b. Edges are antialiased, so a pixel on one
   holds a blend of the two ids, and the blend tells where inside the pixel the edge runs */
float over(float v,float a,float b){float x=v-a,m=b-a;return abs(x)<.0022?0.:x*m<=x*x?1.:x/m;}
float jump(float y){return smoothstep(.0011,.0022,abs(y));}
bool rider;
/* the line d pixels from here, on the edge between surfaces P and O (p, o: the next samples further in): its ink, and how far we are inside it.
   The nearer surface sets the weight. Level with each other the lighter one does, so that a mark on the ground has no line unless both have;
   on the rider (not through its spokes) and in the sky the heavier */
vec2 inked(vec4 P,vec4 O,vec4 p,vec4 o,float d,float R){
  float y=O.y-P.y,lo=min(P.z,O.z),w=abs(y)<.0003?(rider&&lo>=0.||P.y>.99?max(P.z,O.z):lo):y<0.?O.z:P.z;
  if(w<.03&&abs(y)<.0005&&abs(p.x-P.x)+abs(o.x-O.x)<.0022)w=min(p.z,o.z);  /* a weight taken from a derivative drops out on the edge itself */
  return vec2(smoothstep(.05,.22,w),max(.62,R*mix(.42,.92,smoothstep(.5,.95,w)))-d);
}
/* the nearest edge from E towards A, B, C, samples st apart; a lies the other way */
const vec2 NONE=vec2(0.,-9.);
float lay(vec2 l){return l.x*sat(l.y+.5);}
vec2 side(vec4 E,vec4 A,vec4 B,vec4 C,vec4 a,float st,float R){
  float p1=over(A.x,E.x,B.x),p2=max(p1,over(B.x,E.x,C.x)),p3=max(p2,step(.0022,abs(C.x-E.x))); if(p3<=0.)return NONE;
  vec4 O=p1>.5?A:p2>.5?B:C,Q=p1>.5?B:C; if(Q.y<O.y)O=Q;
  float d=(3.5-p1-p2-p3)*st,m=(E.x-a.x)/(A.x-a.x+1e-5);
  if(p1>.5&&abs(E.x-a.x)>.0022&&m>0.&&m<1.){d=abs(m-.5)*1.5;E=a;}
  return inked(E,O,a,Q,d,R);
}
/* a surface that overlaps itself: one id, but the depth jumps off the slope it was on */
float fold(vec4 E,vec4 A,vec4 B,vec4 C,vec4 a,vec4 b,float st,float R){
  float k=min(E.w,C.w),g=a.y-b.y,h=C.y-B.y; if(k<=0.||abs(A.x-E.x)>.0022||abs(B.x-E.x)>.0022)return 0.; if(abs(h)<abs(g))g=h;
  float j1=jump(A.y-E.y-g),j2=max(j1,jump(B.y-E.y-2.*g)),j3=max(j2,jump(C.y-E.y-3.*g));
  return j3>0.?smoothstep(0.,.85,k)*sat(max(.62,R*.42)-(3.5-j1-j2-j3)*st+.5):0.;
}
/* the key line seen along one axis through E */
float cut(vec4 E,vec4 A,vec4 B,vec4 C,vec4 a,vec4 b,vec4 c,float st,float R){
  float s=C.x-c.x; vec2 v=abs(b.xy-c.xy)+abs(a.xy-b.xy)+abs(E.xy-a.xy)+abs(A.xy-E.xy)+abs(B.xy-A.xy)+abs(C.xy-B.xy);
  if(v.x<.0022&&E.w<=0.)return 0.;
  if(abs(s)>.0022&&v.x<abs(s)*1.02){                       /* one edge only: all seven samples together place it exactly */
    vec3 m=(vec3(b.x,a.x,E.x)-c.x)/s; vec2 n=(vec2(A.x,B.x)-c.x)/s;
    if(dot(m,1.-m)+dot(n,1.-n)<.45){
      float X=2.5-(m.x+m.y+m.z+n.x+n.y); vec4 P=c,p=c,O=C,o=C;
      if(m.z<.1){P=E;p=a;}else if(m.y<.1){P=a;p=b;}else if(m.x<.1)P=b;
      if(m.z>.9){O=E;o=A;}else if(n.x>.9){O=A;o=B;}else if(n.y>.9)O=B;
      P.z=max(P.z,p.z); O.z=max(O.z,o.z); return lay(inked(P,O,p,o,abs(X)*st,R));
    }
  }
  /* else the nearest on either side. Where edges crowd closer than a line is wide, print none */
  vec2 hi=max(max(max(A.xy,B.xy),max(a.xy,b.xy)),max(E.xy,max(C.xy,c.xy))),lo=min(min(min(A.xy,B.xy),min(a.xy,b.xy)),min(E.xy,min(C.xy,c.xy)));
  v=1.-smoothstep(2.2,3.1,v/max(hi-lo,.0011));
  /* ink closes a gap between two lines that is finer than a pixel or so */
  vec2 l=side(E,A,B,C,a,st,R),r=side(E,a,b,c,A,st,R); float ink=max(max(lay(l),lay(r)),min(l.x,r.x)*smoothstep(1.5,.7,-l.y-r.y));
  return max(ink*v.x,max(fold(E,A,B,C,a,b,st,R),fold(E,a,b,c,A,B,st,R))*v.y);
}
float boxd(vec2 p,vec4 r){vec2 a=p-r.xy,b=r.xy+r.zw-p;return min(min(a.x,a.y),min(b.x,b.y));}
void main(){
  vec2 px=gl_FragCoord.xy; float u=uPx; vec2 p=px/(u*720.);           /* p: print units, 1 = 720 design px */
  /* which print are we in */
  float wob=(n2(p*34.)-.5)*2.6*u+(n2(p*9.)-.5)*2.5*u;
  vec4 A=uRect,B=uRect; float dA=boxd(px,A),dB=-1e5;
  if(uGap.z>.5){A.z=max(uGap.x-uRect.x,-9e3);B.x=max(uRect.x,uGap.y);B.z=uRect.x+uRect.z-B.x;dA=boxd(px,A);dB=boxd(px,B);if(A.z<6.*u)dA=-1e5;if(B.z<6.*u)dB=-1e5;}
  int k=px.x<uMid?0:1; float d=max(dA,dB); float inP=smoothstep(-.7*u,.7*u,d+wob);

  /* page paper: a soft tooth and, where no block has printed, long mulberry fibres. No grain here or below is finer than the pixels can show */
  float tooth=n2(px/max(1.16*u,1.6))-.5, pg=1.+tooth*.028+(fbm(p*3.)-.5)*.03; vec3 col=uPage*pg;
  if(inP<1.){
    float fib=0.; for(int i=0;i<3;i++){float a=float(i)*1.1+.4;mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 f=R*p*vec2(26.,520.);f.y+=n2(R*p*9.)*60.;fib+=smoothstep(.86,.98,n2(f));}
    col+=(uPageInk-uPage)*fib*.035;
  }

  /* colour blocks, a hair out of register */
  vec2 uv=px/uRes,reg=vec2(1.1,-.7)*u; vec4 C0=texture(tC,uv),cs=d<4.*u?C0:texture(tC,uv+reg/uRes);
  if(inP>0.){
    float gr=(cs.a>.495?(cs.a-.5)*2.:cs.a/.49)*uGrain[k]; vec3 c=cs.rgb;
    float wv=fbm(vec2(p.x*2.2+3.,p.y*26.)), ring=abs(fract(wv*8.+p.y*3.)-.5)*2.;
    float wood=(smoothstep(.0,.55,ring)-.8)*.5+(n2(vec2(p.x*14.,px.y/max(1.16*u,1.6)))-.5)*.5;
    c*=1.+wood*.13*gr;
    /* baren marks: soft patches of thinner ink, and in them a scatter of sesame dots */
    vec2 f=vec2(fbm(p*7.+20.),n2(mat2(.83,.56,-.56,.83)*px/max(2.18*u,2.2)));
    c*=1.+(f.x-.5)*.12*gr;
    c=mix(c,vec3(1.),smoothstep(.72,.90,f.y)*smoothstep(.45,.75,f.x)*.22*gr);
    col=mix(col,c*uSheet*pg,inP);
  }

  /* key block. The hand that cuts it swells and wanders a little, slowly */
  vec3 hand=n2v(p*19.+uBoil*3.1); float R=uLineW*u*(.80+.42*hand.z),st=max(1.,(R*.92+.5)/2.5),L=0.,near=0.;
  vec2 q=px+(hand.xy-.5)*1.3*u; vec4 E=key(q); float w=E.z;
  /* most of a print is nowhere near a line: feel for one all round first */
  for(int i=0;i<(st>1.15?8:4);i++){
    vec2 e=AX[i&3]*st*(i<4?1.5:.75); vec4 A=key(q+e),a=key(q-e);
    vec2 v=max(abs(A.xy-E.xy),abs(a.xy-E.xy));
    near=max(near,E.w>0.?max(v.x,v.y*2.):v.x); w=max(w,max(A.z,a.z));
  }
  if(near>.0022&&max(w,E.w)>.05){
    rider=texture(tC,q/uRes).a>.495;
    vec2 y=vec2(E.y+(rider?.0002:.008),E.w<0.?-1.:E.y-.0008); if(E.z<0.&&!rider)E.y-=.008; E=own(E);
    vec2 ring=vec2(9.,-9.); float wide=0.,run=1.;          /* least and greatest id three samples out, and what differs from them inside */
    for(int i=0;i<4;i++){
      vec2 e=AX[i]*st; vec4 A=past(q+e,E,y),B=past(q+e*2.,A,y),C=past(q+e*3.,B,y),a=past(q-e,E,y),b=past(q-e*2.,a,y),c=past(q-e*3.,b,y);
      L=max(L,cut(E,A,B,C,a,b,c,length(e),R));
      vec4 n=step(.0022,abs(vec4(b.x,a.x,A.x,B.x)-c.x)); ring=vec2(min(ring.x,min(c.x,C.x)),max(ring.y,max(c.x,C.x)));
      wide=max(wide,dot(n,vec4(1.))+step(.0022,abs(E.x-c.x))); if(i>1)run*=max(n.x,n.w);
    }
    if(ring.y-ring.x<.0022&&wide>0.&&wide<2.+st&&run<.5)L=0.; /* a speck, with one surface all round it: too small for an outline */
  }
  /* key line round each print, tucked behind the rider */
  float fr=smoothstep(1.7*u,.7*u,abs(d+wob*.35-1.2*u))*step(C0.a,.495)*.8;
  vec3 ink=mix(uPageInk,uInk[k],inP);
  col=mix(col,mix(col*ink,ink,.86),max(L*.96,fr));
  o=vec4(col,1.);
}`;
PB.press = canvas => {
  const R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__dev });
  if (!R.capabilities.isWebGL2) throw Error('WebGL 2 needed');
  const pv = R.getContext().getExtension('WEBGL_provoking_vertex'); pv?.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL);   // flat ids are the same at all three corners; this order is fast on Apple GPUs
  R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false; R.info.autoReset = false;
  const SAMPLES = 4, rt = new T.WebGLMultipleRenderTargets(4, 4, 2, { samples: SAMPLES, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
  const deep = ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some(x => R.getContext().getExtension(x));
  /* a deep buffer has room to spread the region ids of a print over 0..4, and to keep the rider's below zero, where no scenery can meet them */
  PB.idScale = deep ? { print: '4.', rider: '-1.' } : { print: '1.', rider: '1.' };
  rt.texture[0].type = T.UnsignedByteType; rt.texture[1].type = deep ? T.HalfFloatType : T.UnsignedByteType; rt.texture[0].colorSpace = rt.texture[1].colorSpace = T.NoColorSpace;
  const cam = new T.PerspectiveCamera(28, 1, .3, 9000);
  const U = { tC: { value: rt.texture[0] }, tD: { value: rt.texture[1] }, uGap: { value: new T.Vector4() }, uPage: { value: C('#efece4') }, uPageInk: { value: C('#1c2436') }, uSheet: { value: C('#f6f3ea') },
    uInk: { value: [C('#1a2233'), C('#1a2233')] }, uBoil: { value: 0 }, uGrain: { value: [1, 1] }, uLineW: { value: 2.0 } };
  for (const k in G) U[k] = G[k];
  const post = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: POST }));
  post.frustumCulled = false; const ps = new T.Scene(); ps.add(post); const oc = new T.OrthographicCamera();

  /* the rider's shadow is the rider, flattened onto y = 0 along the light. It prints colour only:
     the key block underneath (planks, stones) shows through because its buffer is switched off */
  const sh = [0, 1].map(k => new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uDir: { value: V() }, uSc: { value: C('#000') }, uMid: G.uMid, uK: { value: k } }, side: T.DoubleSide,
    vertexShader: `uniform vec3 uDir;out float vD;void main(){mat4 M=modelMatrix;
      #ifdef USE_INSTANCING
      M=M*instanceMatrix;
      #endif
      vec4 w=M*vec4(position,1.);float t=max(w.y,0.)/uDir.y;w.xz-=uDir.xz*t;w.y=.006;vec4 v=viewMatrix*w;vD=-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `layout(location=0) out vec4 oC;layout(location=1) out vec4 oD;uniform vec3 uSc;uniform float uMid,uK;in float vD;void main(){if((gl_FragCoord.x<uMid?0.:1.)!=uK)discard;oC=vec4(uSc,.3);oD=vec4(0.);}` }));

  const FAR = [0, 1, 0, 0];      // bare paper lies behind everything
  const S = { R, cam, G, U, rt, w: 0, h: 0, dpr: 1, rect: { x: 0, y: 0, w: 1, h: 1 },
    /* css sizes; rect is the print area, y from the top */
    size(w, h, dpr, rect) {
      S.w = w; S.h = h; S.dpr = dpr; S.rect = rect; R.setPixelRatio(1); R.setSize(Math.round(w * dpr), Math.round(h * dpr), false); const W = canvas.width, H = canvas.height;
      rt.setSize(W, H); G.uRes.value.set(W, H); G.uRect.value.set(rect.x * dpr, H - (rect.y + rect.h) * dpr, rect.w * dpr, rect.h * dpr); G.uPx.value = Math.max(.75, Math.min(rect.h, rect.w * 1.25) / 720) * dpr; },
    /* shot: yaw,pitch (deg), fov, size (metres of height framed at the rider), wide (least metres of width), at [x,y] rider position in the print, -.5...5 */
    aim(q, drag) {
      const r = S.rect, asp = r.w / r.h, fov = q.fov * Math.PI / 180, fit = q.wide / asp, need = (q.size + fit + Math.hypot(q.size - fit, .5)) / 2,  /* a soft maximum: a hard one jerks the camera */
        dist = need / 2 / Math.tan(fov / 2), narrow = Math.min(1, asp / 1.5);
      const yaw = (q.yaw) * Math.PI / 180 + drag.x, pit = Math.max(-.02, Math.min(1.45, q.pitch * Math.PI / 180 + drag.y)), t = V(q.tx || 0, q.ty ?? .86, 0), ax = q.at[0] * narrow, ay = q.at[1];
      cam.fov = q.fov; cam.aspect = asp; cam.near = Math.max(.1, dist * .06); cam.far = 9000;
      cam.position.set(t.x + dist * Math.sin(yaw) * Math.cos(pit), t.y + dist * Math.sin(pit), t.z + dist * Math.cos(yaw) * Math.cos(pit)); cam.up.set(Math.sin((q.roll || 0) * Math.PI / 180), Math.cos((q.roll || 0) * Math.PI / 180), 0); cam.lookAt(t);
      cam.setViewOffset(r.w, r.h, -r.x - ax * r.w, -r.y + ay * r.h, S.w, S.h); cam.updateMatrixWorld();
      G.uHor.value = .5 + .5 * Math.tan(q.pitch * Math.PI / 180) / Math.tan(fov / 2) + ay;
      G.uDrag.value.set(drag.x / fov * .95 / asp, drag.y / fov * .95); S.dist = dist; U.uLineW.value = 2 * Math.min(1, Math.max(.68, 1.16 - need * .06)); },
    /* css x of a world point */
    px(v) { const p = v.clone().project(cam); return (p.x * .5 + .5) * S.w; },
    set(k, w) { const L = w.light || {}; G.uL.value[k].set(...(L.dir || [.4, .8, .45])).normalize(); G.uTint.value[k].set(L.tint || '#ffffff'); G.uShd.value[k].set(L.shade || '#8a90b0'); G.uFogC.value[k].set((w.fog || {}).color || '#ffffff'); G.uFogR.value[k].set((w.fog || {}).near ?? 30, (w.fog || {}).far ?? 400);
      sh[k].uniforms.uSc.value.set(w.shadow || '#556'); sh[k].uniforms.uDir.value.set(...(L.shadowDir || L.dir || [.4, .8, .45])).normalize(); U.uInk.value[k].set(w.ink || '#1a2233'); U.uGrain.value[k] = w.grain ?? 1; },
    /* a, b: the left and the right print {scene, s, t}, gap {x0,x1} css px or null, now {s, t} for the rider. Each print has a scroll (uS) and a clock (uT) of its own */
    draw(a, b, gap, hero, shadows, now) {
      const W = canvas.width, H = canvas.height, r = G.uRect.value, d = S.dpr; R.info.reset();
      const g0 = gap ? gap.x0 * d : 1e6, g1 = gap ? gap.x1 * d : 1e6; U.uGap.value.set(g0, g1, gap ? 1 : 0, 0); G.uMid.value = gap ? (g0 + g1) / 2 : 1e6;
      R.setRenderTarget(rt); rt.scissorTest = false; rt.viewport.set(0, 0, W, H); R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(true, true, true); R.getContext().clearBufferfv(6144, 1, FAR);
      /* three.js resolves the antialiased target after every render call: hold that back until the last one */
      const pass = (scene, at, last) => { G.uS.value = at.s; G.uT.value = at.t; rt.samples = SAMPLES; R.setRenderTarget(rt); rt.samples = last ? SAMPLES : 0; R.render(scene, cam); rt.samples = SAMPLES; }, gl = R.getContext();
      const part = (w, x0, x1, k) => { x0 = Math.max(r.x, x0); x1 = Math.min(r.x + r.z, x1); if (!w || x1 - x0 < 6 * G.uPx.value) return; rt.scissorTest = true; rt.scissor.set(Math.floor(x0), Math.floor(r.y), Math.ceil(x1 - x0), Math.ceil(r.w)); pass(w.scene, w);
        if (shadows[k] && hero) { hero.overrideMaterial = sh[k]; R.setRenderTarget(rt); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); pass(hero, now); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); hero.overrideMaterial = null; } };
      part(a, r.x, gap ? g0 : 1e9, 0); if (gap) part(b, g1, 1e9, 1);
      rt.scissorTest = false; pass(hero, now, true);
      R.setRenderTarget(null); R.setViewport(0, 0, W, H); R.render(ps, oc); }
  };
  return S;
};
})();
