# Endless river

A calm, realistic 3D river boating experience that runs in the browser. Take a mahogany launch down a river that is generated as you travel, choose your way at the forks, or let the autopilot carry on downstream.

## Run it

There is nothing to build. Serve the folder with any web server and open it:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000. Opening `index.html` straight from disk won't work, because browsers block JavaScript modules there. It needs WebGL 2 and an internet connection, for three.js (from jsDelivr) and the Jost font (from Google Fonts).

## Controls

| Key | Action |
|---|---|
| W, S or up, down | Throttle |
| A, D or left, right | Steer |
| Space | Autopilot |
| Q, E | Choose the left or right branch at a fork |
| C, or 1 to 4 | Change view |
| L | Bow light |
| M | Sound |
| F | Full screen |
| H | Driving controls only, then nothing, then everything |

On a touch screen, drag the wheel and the throttle lever, and drag the scene to look around.

## How it fits together

| File | What it does |
|---|---|
| `js/world.js` | Generates the river, forks, land, trees and places. Also runs in a background worker |
| `js/gfx.js` | Lighting, atmosphere, clouds, generated textures and final image processing |
| `js/land.js` | Ground, distant land, water, the wake and spray |
| `js/flora.js` | Trees, grass, reeds and rocks |
| `js/props.js` | The launch, its driver and compass, buildings and wildlife |
| `js/hands.js` | The driver's hands |
| `js/sound.js` | Engine, water, wind and wildlife sounds, all synthesised |
| `js/main.js` | Boat handling, autopilot, cameras, quality settings and the controls |

## The wake

The wake uses linear deep-water ship-wave theory, so its angle depends on speed: about 19 degrees each side when slow, narrowing to about 10 degrees at full throttle.

- M. Rabaud and F. Moisy, [Ship wakes: Kelvin or Mach angle?](https://arxiv.org/abs/1304.2653) (2013)
- A. Darmon, M. Benzaquen and E. Raphaël, [Kelvin wake pattern at large Froude numbers](https://arxiv.org/abs/1309.6751) (2014)
