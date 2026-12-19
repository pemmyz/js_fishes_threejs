# js_fishes_threejs

# Abyssal Benchmark Aquarium

A browser-based **Three.js 3D aquarium and fish-simulation performance stress test**. Watch schools of procedurally modelled fish swim through a detailed underwater environment, adjust the simulation and rendering workload, and measure how your browser handles increasing fish counts.

## Play it now: https://pemmyz.github.io/js_fishes_threejs/

The project has two rendering profiles:

- **Realistic** — higher-detail fish, distance-based LOD, obstacle avoidance and fuller 3D flocking behaviour.
- **Extreme GPU** — lower-detail instanced fish with GPU vertex-shader swimming deformation, intended for much larger populations.

> **Important:** Extreme mode is GPU-friendly rendering, not a fully GPU-computed simulation. Fish positions and steering are still updated on the CPU. The GPU handles instanced rendering and vertex deformation.

## Features

### Aquarium environment

- Deep underwater atmosphere, fog and a procedural ocean floor.
- Rocks, a sunken stone arch, coral and animated kelp.
- Underwater light rays, caustics, floating particles and rising bubbles.
- Optional aquarium glass walls.
- Dynamic lighting presets and optional bloom post-processing.

### Fish and simulation

Six procedural fish species are included:

- Tropical Clownfish
- Blue Tang Reef Fish
- Apex Reef Shark
- Silver Anchovy Schooler
- Emerald Ribbon Eel
- Abyssal Biolume Dragon

Fish have distinct body profiles, colours, proportions, swimming speeds and tail animation parameters. Movement includes boundary avoidance, organic wandering, obstacle avoidance in Realistic mode, and Boids-style separation, alignment and cohesion between nearby fish of the same species.

### Performance and rendering

- `THREE.InstancedMesh` for repeated fish geometry.
- Shared geometry and materials per species and detail tier.
- Typed arrays for simulation state.
- A spatial hash grid for local neighbour queries.
- Frustum culling and distance-based level of detail in Realistic mode.
- Vertex-shader swimming deformation using shared time uniforms.
- Adjustable render resolution and graphics features.
- Live FPS, average/minimum/maximum FPS, frame time, simulation update time, fish visibility, draw calls, triangle count and renderer memory/program information.

### Interactive controls

- Fish-count presets from 100 to 50,000, plus a custom count.
- Pause/resume, reset population and randomize fish colours.
- Species enable/disable and swimming-speed adjustment.
- Toggle shadows, particles, bubbles, plants, glass, bloom and LOD.
- Adjust lighting quality, render scale, flocking weights, obstacle avoidance and aquarium bounds.
- Five camera presets, OrbitControls, spectator mode and selected-fish inspection/follow.
- Automated benchmark with CSV export.

## Requirements

- A modern desktop or mobile browser with WebGL support.
- Internet access when running the project, because Three.js and its addons are imported from jsDelivr.
- Hardware acceleration is recommended. High fish counts can be demanding and may cause low frame rates, high power use or browser instability on weaker devices.

The page uses ES modules and an import map. No npm install, bundler or build step is required.

## Project files

Place the following files together in the project root:

```text
aquarium-benchmark/
├── index.html
├── style.css
├── script.js
└── README.md
```

- `index.html` — page structure, HUD, controls and Three.js import map.
- `style.css` — visual styling and responsive layout for the interface.
- `script.js` — aquarium environment, fish geometry, simulation, rendering, telemetry and benchmark logic.
- `README.md` — project documentation.

The HTML imports `style.css` and `script.js` using those exact filenames. Make sure both files exist beside `index.html`.

## Run locally

Because the project uses JavaScript ES modules, serve the folder over HTTP rather than opening `index.html` directly with a `file://` URL.

### Python 3

From the project directory:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

To access it from another device on the same local network, use the host computer's LAN IP address:

```text
http://YOUR-COMPUTER-IP:8000
```

Stop the server with `Ctrl+C`.

### Other local servers

Any simple static HTTP server will work. For example, use the Live Server extension in an editor, or configure your preferred web server to serve the project directory.

## Using the aquarium

### Choose a rendering mode

Open the **Fish** tab in the Aquarium Lab panel.

**Realistic**
- Uses high- and medium-detail fish geometry.
- Uses distance-based LOD when enabled.
- Includes obstacle avoidance and the more complete neighbour search.
- Best for observing the fish models and behaviour at modest-to-medium counts.

**Extreme GPU**
- Uses streamlined, lower-detail fish geometry.
- Uses GPU instancing and vertex-shader body/tail deformation.
- Reduces the neighbour search workload and omits obstacle avoidance.
- Intended for testing larger populations. It automatically raises the population to at least 5,000 when selected.

Extreme mode still performs fish movement and steering on the CPU. Actual performance depends on both CPU simulation cost and GPU rendering cost.

### Change the fish count

Use a preset or enter a custom value. The supported range is **1–50,000 fish**.

| Preset | Fish |
|---|---:|
| Low | 100 |
| Medium | 500 |
| High | 1,000 |
| Extreme | 2,500 |
| Insane | 5,000 |
| Maximum | 10,000 |
| Ultra GPU | 25,000 |
| Overdrive | 50,000 |

The 25,000 and 50,000 options are manual stress-test presets. The automated benchmark sequence currently measures the six levels from 100 through 10,000 fish.

### Camera

- Select **Overview**, **Close-Up**, **School Track**, **Cinematic** or **Wide Bench** in the bottom camera bar.
- Drag to orbit and use the mouse wheel to zoom when OrbitControls is active.
- Click a fish to open its inspector, then choose **Follow Fish** to track it.
- Select **Spectator** for first-person movement.

Spectator controls:

| Input | Action |
|---|---|
| Mouse drag | Look around |
| `W` / `A` / `S` / `D` | Move |
| Arrow keys | Move |
| `Space` | Move up |
| `Shift` | Move down |
| `Esc` | Exit spectator mode |

Keyboard shortcuts:

| Key | Action |
|---|---|
| `1`–`5` | Select camera preset |
| `R` | Reset camera to Overview |
| `Space` | Pause/resume (outside spectator mode) |
| `Esc` | Exit spectator mode |

A connected gamepad's first two axes can adjust the OrbitControls target. Full gamepad camera and UI navigation is not implemented.

## Automated benchmark

Open the **Benchmark** tab and configure:

- **Warm-up (s)** — time allowed for the current fish count to settle before sampling.
- **Sample (s)** — measurement duration for each level.
- **Min FPS Cutoff** — if a level's average FPS is below this value, the run stops after recording that level.

Click **Run Benchmark** to test these levels in order:

1. 100 fish
2. 500 fish
3. 1,000 fish
4. 2,500 fish
5. 5,000 fish
6. 10,000 fish

The benchmark warms up and samples each level, then records average FPS, minimum sampled FPS and average frame time. It stops when the average FPS falls below the configured threshold or all levels have completed. Use **Stop** to cancel a run. Available results can be exported as a CSV file.

For more comparable results:

- Close other GPU- or CPU-intensive applications and browser tabs.
- Keep the browser window at the same size for each run.
- Use the same rendering mode, render scale and graphics settings when comparing machines.
- Allow the device to reach a stable temperature before testing.
- Run the benchmark more than once and compare results.
- Record browser, operating system, GPU, driver and power mode alongside exported CSV files.

The benchmark is a browser workload test, not a standardized hardware benchmark. Results vary with browser version, GPU drivers, power limits, thermals, background tasks, screen resolution and graphics settings.

## Technical overview

### Dependencies

Three.js and addons are loaded from jsDelivr using the import map in `index.html`:

- `three` — Three.js core (`0.187.0`)
- `three/addons/controls/OrbitControls.js`
- `three/addons/utils/BufferGeometryUtils.js`
- `three/addons/postprocessing/EffectComposer.js`
- `three/addons/postprocessing/RenderPass.js`
- `three/addons/postprocessing/UnrealBloomPass.js`
- `three/addons/postprocessing/OutputPass.js`

### Main code sections

`script.js` is organized into these main parts:

1. Configuration and fish species definitions.
2. Procedural fish geometry generation.
3. GPU vertex-shader swimming material.
4. Procedural underwater environment and obstacles.
5. Fish simulation and instanced renderer.
6. Automated benchmark controller.
7. Main application controller, camera and telemetry HUD.

### Simulation and rendering notes

- Fish state is stored in typed arrays rather than allocating a separate Three.js object for every fish.
- The spatial hash grid narrows neighbour searches when flocking is enabled.
- Fish are grouped into instanced meshes by species and detail tier to reduce draw-call overhead.
- The vertex shader animates the body and tail using per-instance animation attributes and a shared time uniform.
- Realistic mode selects high- or medium-detail geometry based on camera distance when LOD is enabled.
- Extreme mode uses the lowest-detail fish tier and a reduced neighbour-search workload.
- The simulation uses frame delta time for movement and caps the simulation delta to avoid large jumps after a delayed frame.
- When the browser tab is hidden, the animation loop skips rendering work until the tab becomes visible again.

## Troubleshooting

### The page is blank or reports that WebGL is unavailable

- Use a current browser with WebGL enabled.
- Enable hardware acceleration in browser settings.
- Update GPU drivers where possible.
- Check whether the browser or device has disabled WebGL.
- Try another browser to help isolate the issue.

### Fish count causes very low FPS

- Reduce the fish count.
- Switch to Extreme GPU mode.
- Lower the render resolution scale.
- Disable shadows, bloom and other optional visual features.
- Reduce lighting quality.
- Close other demanding applications and tabs.

A high fish count can stress the CPU as well as the GPU. Instancing reduces draw calls, but it does not make simulation and rendering free.

### The page does not load when opened directly

Run a local HTTP server as described above. ES module imports and browser security rules can prevent the project from working correctly from a local `file://` URL.

### Styling or script files are missing

Check that `index.html`, `style.css` and `script.js` are in the same directory and that the filenames match the references in the HTML.

## Known scope and limitations

- The project uses procedural fish geometry; it does not load external fish models or textures.
- The swimming animation is shader-based, but fish positions and steering are CPU-simulated.
- The Extreme profile is a reduced-cost mode, not a GPU compute/transform-feedback simulation.
- The benchmark's automatic sequence ends at 10,000 fish, even though manual presets support up to 50,000.
- The gamepad implementation is limited to basic camera-target adjustment through the first connected controller's axes.
- Performance figures are specific to the current browser session and hardware configuration.

## License

No license has been specified in the supplied project files. Add a `LICENSE` file before distributing the project if you want to grant others explicit reuse, modification or redistribution rights.
