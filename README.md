# Lotus Court

[Open the interactive garden](https://wilsonwu-ai.github.io/lotus-court/)

A glass conservatory with twin pools, a fountain and six viewpoints. Explore the same space from eye level, as a sectional model, or on a scale drawing.

[![Sunlight in the glass-domed garden](preview.jpg)](https://wilsonwu-ai.github.io/lotus-court/)

## Explore

- **Walk** with WASD, arrow keys or the touch joystick. Drag to look around, or tap a clear path to approach it. Select a place from the Lotus Court menu to jump directly there.
- **3D model** lets you drag to orbit and pinch or scroll to zoom. Raise the cut height to see the entire dome. Open settings to hide individual layers, step from the shell to the finished garden, and change the light.
- **Plan** shows dimensions, planting, paths and the current viewpoint. Select one of the six labels to enter the garden there. Download the drawing as an SVG.
- **Play** starts a guided tour. Press Escape or drag to resume free exploration. In Walk mode you can toggle evening light, enable synthesized ambience or save a PNG of the scene.

## Run locally

Serve the repository root over HTTP with `python3 -m http.server 8136`. Open [localhost](http://127.0.0.1:8136/) in a WebGL 2 browser. Low quality reduces rendering resolution and disables the extra reflection pass.

The site ships as static HTML, CSS and JavaScript. No build step, server application or API key is needed. GitHub Pages publishes the root of the main branch.

## How it works

The garden is an original, procedural scene built with [Three.js r169](https://threejs.org/), vendored under its [MIT license](vendor/three.LICENSE.txt). The 3D geometry, botanical textures, floor plan, sky, water and sound are generated locally. The construction stages represent visibility presets for the modeled layers. The viewer does not process camera footage or reconstruct real buildings.

The garden setting draws inspiration from [Sangam · The Lotus Court](https://sangam-lotus-court.pages.dev/). The walkthrough, model, plan and lighting controls draw on the [BuildPass viewer demonstration shared by @tokufxug](https://x.com/tokufxug/status/2133743099126206868). This is an independent project.

## Browser test

With Chrome and Playwright available, run `node test/viewer.cjs` against the local server, or pass the published URL as the first argument. The test exercises desktop and phone layouts, movement, tour controls, the model, layers, lighting, every plan destination and desktop downloads. Set `SNAPSHOT_DIR` to an existing directory to capture the views.
