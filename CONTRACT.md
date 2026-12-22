# Contract for everyone in the print shop

A pelican rides a 27-speed bicycle from a pier to the cosmic event horizon. Each gear is ten times the last.
Every stop is a real-time 3D scene printed as a woodblock / linocut travel print. The rider is drawn over the scene and
crosses a gutter of bare paper from one print to the next. It runs in a browser on phones as well as laptops.

## House rules
- Plain browser JavaScript, no build step, no imports. THREE r160 is global. Read `js/kit.js` first (it is short), then `js/worlds/pier.js` as the worked example, then `js/app.js` for how `f` is made and `js/press.js` for how lines and paper are printed.
- Write only the files you own. If you need a change in a shared file (kit, press, app), do not make it: say so in your final report.
- No external assets, no textures from files, no other libraries. All geometry and pattern is made in code.
- Never use the em dash character anywhere, comments included.
- Code is read by people: short, clear, a comment line above each part. No dead code left behind.
- Deterministic: use `k.rng(seed)`, never Math.random.
- Allocate in build, not in update. No per-frame garbage beyond a few vectors.

## The look (this is what matters most)
Shin-hanga landscape print meets modern linocut: Hiroshige's and Hasui's composition and bokashi (graded skies), flat colour planes, a dark carved key line, visible wood grain, gouge marks along the edge of shadow. Bold silhouettes, one light direction, 4 to 6 depth layers, far ones paler. Few colours per print, each deliberate. It must be recognisable at thumbnail size and rich at full size.
- Lines come from REGION IDS. Two neighbouring pixels with different ids get a key line, weighted by the nearer one's `line` (0 none, .5 thin, 1 bold). So: give a surface its own id to outline it, change `S.id` inside `surf` to draw inner lines (planks, panels, feathers), set `line:0` for things that must not be outlined (mist, rain, glints, far haze). `self:1` also draws a line where a shape overlaps itself in depth.
- A material that names no id gets one by itself. Every print counts its own, from the start, so its lines never depend on what other prints hold or on the order they were carved in; the rider has a range apart from all scenery. Ids are 0..1; keep neighbours at least .003 apart.
- Bold lines (.8 to 1) for near and important shapes, .3 to .5 for middle distance, 0 to .25 far. Do not let far detail turn into a black tangle: fade the line with distance.
- Light is two flat tones (lit and shadow) with a hard edge; `cut` adds carved gouge ticks along that edge. No gloss, no gradients on objects, no bloom, no glow blur, no transparency (use `discard` or cut shapes). Gradation belongs to skies, water and mist (bokashi), and to distance.
- Avoid: grey mush, evenly scattered clutter, everything the same size, symmetrical compositions, neon, default blue-purple space gradients.
- Never write text or fake lettering in a scene, unless told to.

## Space and motion
Units are metres. The rig stands at the origin on the road plane y = 0 and rides towards +x. The world scrolls past. +z is towards the default camera (rider's right), y is up.
`uS` / `f.s` is the scroll in metres (about 5.5 m/s). For anything on the ground: give the material `wrap: L` and it repeats every L metres (origin of each object or instance is wrapped into -L/2..L/2 after scrolling; keep things clear of popping: L/2 must be beyond the view or hidden). `par: .3` scrolls slower, for far layers. In shaders use `vW.x + uS*uPar` for patterns that move with the ground.
The road must be flat and clear at |z| < 1.0 for all x near the rider, and y = 0 there. Things may stand between camera and rider (z from 1.4 to 3) only if thin or low, and only now and then; a foreground shape sweeping past now and then is welcome, a rider hidden for long is not.

### Registering a world
```js
PB.world('moon', {
  light:  { dir:[x,y,z], tint:'#hex', shade:'#hex', shadowDir:[..]? },  // dir points TOWARDS the light. tint multiplies lit tones, shade multiplies shadow tones (rider included!)
  fog:    { color, near, far },     // metres
  shadow: '#hex' or null,           // flat colour of the rider's cast shadow on y=0; null = no shadow
  ink:    '#hex',                   // key line colour, always dark enough to read
  grain:  1,                        // wood grain strength in this print
  shot: (p, asp) => ({ yaw, pitch, fov, size, wide, at:[x,y], tx, ty, roll }),  // camera, p = 0..1 progress through this station, asp = print width/height
  act:  (p) => ({ rough, air, g, spread, tilt, lift, stop, lamp, look, wet, roll }),       // what the rider does here
  build(k, scene) { ...add meshes to scene...; return { update(f, p) { } }; }
});
```
shot: degrees; yaw 0 is square side-on, + moves the camera to the front of the bicycle, - behind it; `size` metres of height framed at the rider (3.2 default; bigger = smaller rider), `wide` least metres of width framed (2.9 default; matters on phones), `at` rider's place in the print from the centre as a fraction (e.g. [-.18,-.2] = low left), automatically pulled to the middle on phones. Animate slowly with p. Vary the shot between stations: a low heroic one, a high one, a far one where the rider is small.
act: rough 0..1 road buzz, air 0..1 wind on feathers, g gravity 0..1 (moon .166, space 0), spread 0..1 wings open, tilt radians nose up, lift metres, stop 0..1 halted, lamp 0..1 headlamp, look [x,y,z] a point in rig space the bird looks at (or null), wet 0..1.
`f` also has: t, dt, s, ls (scroll since this station began), lt (seconds since), u, cad, v, crank, wheel, cam, asp.

### Kit
`k.ink({...})` material (options documented in kit.js), `k.sky({stops, surf})` always add one, `k.mesh, loft, tube, merge, M4, scatter, card, ridge, floor, paperRoad`, noise `n1 n2 fbm rng`, and in GLSL: `n2(vec2) fbm(vec2) n3(vec3) h11 h21 aastep(edge,x) sat TAU`.
`surf` GLSL runs in its own braces with: `S` (col, shade, hasShade, id, line, self, th, cut, cutF, emit, fog, grain), `N` world normal, `vP` object position, `vW` world position, `vUv`, `vD` view depth, `vInst` instance number, `vC` vertex/instance colour (already multiplied into S.col), `k` 0/1 which print, `L`, `nl`, `uT` time, `uS` scroll. `discard` is allowed. Names already taken there: k N S L nl.
`vert` GLSL may edit `p`, `n` (object space) and `shift` (world offset); has `inst`, `org`, `uv`, `uT`, `uS`.
Sky `surf`: `uv` 0..1 in the print, `q` same but drifting when the viewer looks round (place celestial things with q), `h` 0 at the horizon .. 1 at the top, `asp`, `px`; write `col`, `id`, `line`, `grain`. Set id and line inside a disc to outline it.
From space onward the road is BARE PAPER: `scene.add(k.paperRoad({ path: x => [y, z] }))`, the strip where no block was cut. On the moon and the rings the bird rides the surface itself.

### Sound
`js/voices.js` holds the instruments: recipes only, which make samples from nothing and need no AudioContext. It is loaded after `js/kit.js` and before `js/audio.js`, which mixes and plays them. The table at its head lists every voice, its rate, notes, length and cost.

### Moving about in the ride
`ride.go(u)`, `ride.shift(n)` and `ride.home()` may be called at any moment. A print that is sliding in when she is called back from it keeps its picture until it has arrived, and the way back begins there.
`ride.still({...})` prints one repeatable frame, the one the plain ride shows at `u`. All else is optional: `s`, `t` metres and seconds since she entered this station (not since the pier), `crank` radians, `cad` 0..1, `yaw`, `pitch` degrees the viewer has looked round, `gap` 0..1 how far the crossing into the next print has got, `trick` with `tt` 0..1 how far through it, `ring` 0..1 the bell, `act`, `shot` values laid over the station's own, `blank` an empty print, `settle` how many frames the feathers and scarf get to come to rest (40).
`ride.arrive(id, u)` returns `{ s, t }`: where and when, on the ride's present scroll and clock, she would have entered station `id` for the picture at `u` to be that of the plain ride. The ride uses it so that a station looks the same however one gets there.

### Budgets (phones)
Per world: at most 45 draw calls, 150k triangles, sky and big-surface shaders at most about 8 fbm/12 n2 calls per pixel, no loops over 8 with noise inside. Prefer instancing.

## Looking at your work
Run from the project folder. A frame takes about a second.
```
node dev/shot.js /path/out.png --u 8.6 --w 1280 --h 640
node dev/shot.js out.png --u 8.6 --gap .5                       # crossing into the next print
node dev/shot.js out.png --w 640 --h 400 --cols 3 --sheet '[{"u":8.2},{"u":8.6,"t":9,"s":90},{"u":9.8,"yaw":40},{"u":9,"pitch":15}]'
node dev/shot.js out.png --u 8.6 --w 390 --h 480                # phone
node dev/shot.js out.png --blank 1 --shot '{"size":1.1,"tx":.3,"ty":1.5,"yaw":0}' --crank 2.0 --act '{"spread":1}'
```
It prints shader errors with line text. "clean" means none. Then open the PNG and really look at it: at full size, as a thumbnail, on the phone shape, at the start, middle and end of the station, with the viewer dragging the camera (yaw about -45..45, pitch up to 25), and scrolled to several values of s for popping or gaps. Put scratch images outside the project.
Iterate at least five or six times. Judge it as an art director at a print studio would: would this hang on a wall? Fix the weakest thing each time.

## Stations
u is log10 of metres from the pier. p runs 0..1 across the range.
pier 0-3.2 | coast 3.2-5.3 | rain 5.3-6.9 | antipode 6.9-8 | moon 8-10.2 | saturn 10.2-12.9 | voyager 12.9-14.2 | dark 14.2-17.2 | pillars 17.2-20.2 | galaxy 20.2-22.9 | web 22.9-25.6 | horizon 25.6-26.198
Each lasts 14 to 18 seconds of riding.
