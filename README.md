# Navaneeth K. | Cybersecurity portfolio

Clone this repository and open `index.html` in a browser. The website works locally and has no build step. For static hosting, upload the folder contents with `index.html` at the root.

## Three-dimensional portfolio

The home page features an original rain-soaked sentry inspired by [ThreeUI’s Exuvia](https://threeui.com/exuvia). Move your pointer to guide the helmet or drag the figure to turn it. After about four seconds on the cover, two beams reveal a second helmet. Drag the scan panel to rotate it, or focus the helmet and use the arrow keys. Home resets the viewing angle. Open the weather menu at the bottom left to switch lighting, toggle rain, replay the optical scan or pause motion. Scroll or use the navigation to see projects, experience and contact information. Each security lab uses simulated data.

The geometry and materials are in `watch-model.js`. The controls, rain and scroll animation are in `watch.js`, with styling in `watch.css`. Three.js is included locally under its MIT license in `assets/Three-LICENSE.txt`. Without WebGL, the cover uses a still render of the model and the scan rotates through 36 pre-rendered views. Devices with reduced motion start paused.

## Particle portfolio and Kin replica

Open `particles.html` for the particle portfolio, `kin/index.html` for the separate Kin replica or `classic.html` for the earlier globe layout. The grid menu links to the other versions. Keep the subfolders intact when deploying.

Sweep the pointer over the figure or either close-up to curl particles around it. Faster strokes carry the particles farther. Stop or leave the figure and the particles settle back onto the surface. Drag the opening portrait to turn it or click it to send a pulse. With keyboard focus on the figure, use the left and right arrows to turn it, Enter to pulse and Home to recenter. Scroll in either direction or jump via the menu. The menu includes a pause option. Reduced motion starts paused.

Choose **Play recorded motion** in the portfolio grid menu to preview a single complete pass from the supplied recording. The same sequence is available at `particles.html#play-motion` when reduced motion is off. Wheel, touch, click or keyboard input returns control to you. Playback uses the live portrait, project cards and camera. The opening follows cursor samples measured from the recording, with interpolation through motion blur. Moving your pointer onto the figure takes over the brush. The site contains no copy of the original video.

The camera timeline maps scroll distance to seconds 6.04–10.77 in the capture. The portrait uses 30 Hz contour, light and optical flow samples from the opening. Both close-ups use the same 28,982 surface samples. The camera turns the head as it moves across the page. Curved rows of round particles follow the brow, cheeks, mouth and jaw.

The portfolio uses `particles.js` to draw the 3D point cloud and `portrait-stage.js` to control the camera, cursor physics, and scroll sequence. `assets/scan.js` stores the MakeHuman surface positions, normals and ambient shading, plus pose, lighting and flow samples from the recording. The Kin replica uses `cloud.js` and `assets/bust.js`. Both share `stage.css` and `stage.js`. The portfolio's project labs use `interactive.js` and `interactive.css`. Edit the text and links in the corresponding HTML files. Replace `Navaneeth-K-Resume.pdf` to change the résumé.

Ctrl+K or Command+K focuses the workspace input. It matches keywords locally. Kin's sample replies, sign-in, waitlist and data displays are demonstrations. No actual account, microphone, upload, scheduling or mailing service is connected. The People and Places thumbnails come from the supplied Kin recording. The animation adapts [Hover Particle Dissolve](https://github.com/MengTo/Skills/tree/main/agent-skills/3d/hover-particle-dissolve) and [Scroll-Scrubbed Object Handoff](https://github.com/MengTo/Skills/tree/main/agent-skills/web-design/scroll-scrubbed-object-handoff).

## Classic portfolio

- `classic.html` contains the earlier biography, navigation, project descriptions, and external links.
- `style.css` controls typography, layout, and motion preferences.
- `motion.css` and `motion.js` control the hero, typewriter effect, project graphics, and scroll entrances. The pause setting applies to the site and is stored on the device. The page respects reduced motion.
- `portrait.js` projects and lights 3D points from `assets/figure.js`. Scroll between the portrait and globe or use the view switch. Drag or press arrow keys to turn them and press Home to recenter.
- `main.js` controls the navigation, project dialogs, and Windows sign-in timeline.
- `globe.js` draws the Earth and illustrative network routes. Select a city or cycle through the markers. These routes do not represent monitored traffic.
- `interactive.js` and `interactive.css` add the email copy action and three project demos. The triage decisions and simulated model scores stay in the browser. The case replay uses the event order from the Windows lab and compresses the timing.
- `assets/earth.js` contains compact geographic coordinates derived from [Natural Earth](https://www.naturalearthdata.com/) via [world-atlas](https://github.com/topojson/world-atlas).

## Sources

The abstract figure is a point cloud sampled from the head and shoulders of the [MakeHuman HM08 base mesh](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj), released as [CC0](https://www.makehumancommunity.org/about/license.html). It depicts a generic digital figure. The motion draws inspiration from [Particle Self](https://motionsites.ai/design/particle-self). All interactions and effects use native browser APIs.

The profile and project descriptions use [GitHub](https://github.com/atreus693) and [LinkedIn](https://www.linkedin.com/in/navaneeth693/). The project image shows the [SentinelAI dashboard](https://github.com/atreus693/SentinelAI/blob/main/docs/screenshots/soc-overview.png) with synthetic data. The replay follows the [Windows SOC lab investigation](https://github.com/atreus693/windows-soc-lab/blob/main/investigation.md). The network flow chart is an illustration of the [ML intrusion detection project](https://github.com/atreus693/ml-nids).

The bundled Manrope and IBM Plex Mono web fonts are provided under the SIL Open Font License. See the license files in `assets/`.
