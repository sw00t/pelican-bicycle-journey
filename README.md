# pelican-bicycle-journey

A pelican rides a 27-speed bicycle from a seaside pier to the cosmic event horizon. Each gear goes ten times as far as the one before it.

It is a web page: twelve solid 3D scenes, drawn live and printed like woodblock travel prints, with sound made in code as you ride. There are no image files and no recordings.

## Run it

Any static file server will do, for example:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. The page loads three.js r160 from jsDelivr and its two typefaces from Google Fonts, and needs a browser with WebGL 2.

## Where things are

- `index.html`, `css/page.css`: the page
- `js/app.js`: the ride itself, `js/page.js`: the controls, `js/stations.js`: the words, facts and stamps
- `js/kit.js`, `js/press.js`: scene building tools, and the press that prints color and key line
- `js/pelican.js`, `js/bike.js`: the rider
- `js/worlds/`: the twelve scenes
- `js/voices.js`, `js/audio.js`: the instruments, and the score
- `CONTRACT.md`: the house rules for the code and the look
- `dev/`: tools for looking at single frames, the fact sheet with sources, and two early drafts of the pelican

## Tools

`dev/shot.js` and `dev/page.shot.js` need Playwright and a local copy of three.js, which is not kept here:

```
cd dev && npm pack three@0.160.0 && mkdir -p three && tar xzf three-0.160.0.tgz -C three --strip-components=1 package/build
```
