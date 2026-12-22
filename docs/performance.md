# Timing the map renderer

Run these commands from the repository root. Install dependencies and the Chromium build once.

```sh
npm ci
npx playwright install chromium
node scripts/bench-render.mjs
```

The script starts a temporary Vite server on the loopback interface and launches headless Chromium. Each case gets a new browser context. The harness imports the game modules directly. It does not open a saved game or collect player data.

Use `node scripts/bench-render.mjs 600` for a longer run. The default is 180 measured calls per case after 30 warmup calls. For a comparison, keep the machine, browser build, power mode and sample count the same. Run each revision three times and compare the median p95 for each case. Record the revision, browser version, CPU model and viewport with the results.

## Workloads

| Case | Viewport | Scene |
| --- | --- | --- |
| Desktop | 1440 × 900 | Pell Junction at the opening zoom |
| Phone | 390 × 844 | Same campus with a mobile viewport and touch enabled |
| Dense endgame | 1440 × 900 | Free play with a grid of power lines, upgraded halls, cooling, substations and supporting buildings |
| Overview | 1440 × 900 | Same dense campus at minimum zoom |

All cases use seed 10 for the simulation. The harness calls the construction and upgrade functions before timing starts. The structure count includes power poles and offscreen buildings. The canvas column shows the internal rendering resolution before CSS scaling. The phone case runs on the host CPU and GPU.

## Reading the numbers

Each animation callback calls `Scene.paint` once. The clock sent to the game advances in fixed steps of 1/60 second, so each run covers the same animations. The script measures elapsed time around the call with `performance.now()`.

- **Mean** is the average duration. **p95** is the first sorted duration that covers at least 95% of the samples.
- **>16.67 ms** counts calls that exceeded one 60 Hz frame budget. **>41 ms** counts calls longer than the game's minimum interval for routine animated redraws. User actions can request earlier redraws.
- **rAF gaps >25 ms** counts consecutive animation callbacks spaced more than 1.5 nominal 60 Hz frames apart. A slow callback can come from browser scheduling or machine load. The count cannot identify how many frames reached a display.

These measurements include JavaScript and synchronous canvas work. The browser can defer rasterization and compositing. The harness excludes initial terrain generation, monthly settlement, the HUD and user input. For interaction checks, use `scripts/smoke.mjs`. For the electrical network, see [the network benchmark](network.md).

## Example run

One 180-sample run of revision `dd8d409` used an Apple M4, Node 26.7.0 and headless Chromium 161.0.8219.4. The dense cases had 118 structures and 15,000 online GPUs.

| Case | Mean (ms) | p95 (ms) | Calls over 16.67 ms | Calls over 41 ms | Callback gaps over 25 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop | 0.81 | 1.4 | 0 | 0 | 0 |
| Phone | 0.83 | 1.6 | 0 | 0 | 0 |
| Dense endgame | 0.68 | 1.5 | 0 | 0 | 0 |
| Overview | 1.03 | 1.4 | 0 | 0 | 0 |
