# Datacenter Tycoon

**[Play in your browser](https://dctycoon.boots.lol/)** · [Night shift](docs/night.png) · [Playtest notes](docs/playtesting.md)

Pell Junction was promised forty jobs. The building needs eleven people, and one of them only does the fence.

It’s 1998. You bought the old telephone exchange. Connect data halls to the regional grid, keep the racks cool, and decide how much of a billionaire’s order you believe. Each January, the county votes on your power allocation and your charter.

[![The Pell Junction campus with two data halls, a wind turbine, a solar farm and an office](public/campus.png)](https://dctycoon.boots.lol/)

## Your first month

1. Select **Data hall** and build on the plus sign beside the substation. In Dry Fork, upgrade the cooling tower first.
2. Open **Contracts**. Compare the monthly profit change and the chance of default. Unbooked GPUs sell automatically. A default costs an invoice and leaves the affected racks idle for a month.
3. Check **Power**. A new substation raises the distribution limit. The county controls your grid allocation. Local generators reduce your utility bill.
4. Open **Politics** before the January vote. Keep approval at 55% to gain 4 MW and at 60% to qualify for the charter. The objective panel lists all four charter tests.

| County | Online GPUs | Completed orders | Deadline |
| --- | ---: | ---: | ---: |
| Pell Junction | 8,000 | 5 | 48 months |
| Dry Fork | 8,000 | 6 | 36 months |
| Ironwood | 14,000 | 9 | 36 months |
| Free play | Open | Open | None |

All three campaigns require a profitable December. Deliver every GPU for at least four months, including the final month, to earn credit for an order. The research lab takes spare capacity after contracts. The menu keeps track of your fastest charters and eight county fair ribbons.

## Controls

| Action | Input |
| --- | --- |
| Inspect or upgrade a site | Select the building |
| Connect power | Select Power line and drag across plots |
| Pan | Drag the map, use WASD or the arrow keys |
| Zoom | Wheel, pinch or + and − |
| Pause or resume | Space or the clock controls |
| Pick a building | 1 through 9 |
| Cancel a tool | Esc or right-click |
| Undo a site change | Undo button, Command-Z or Ctrl-Z before the next transaction or month end |
| Power and plot overlays | G |
| Recenter | H |
| Night view | N or the moon button |
| Review the ledger | Select the date |

The game saves in this browser on this site. Use **Game menu → Save a snapshot** before starting another county. A snapshot occupies a separate slot. Clearing site data removes saves and records. Sound effects and the original score are optional.

## Run locally

Use Node.js 24 or later and npm. The release was tested with Node 26.7.

```sh
npm ci
npm run dev
```

Open [localhost:5328](http://localhost:5328). Run `npm run check` to test the simulation, validate the assembler and build the static site. See [the playtest procedure](docs/playtesting.md) for browser tests, campaign replays, timings and release checks. These commands run manually.

## Inside the game

- [Simulation](src/sim.ts) handles monthly accounts, electricity, orders and politics. [County stories](src/press.ts) supply the hearings and client pitches.
- [Scene](src/scene.ts) draws the isometric world with a pixel grid, cached sprites and a separate [night pass](src/night.ts). [Web Audio](src/audio.ts) synthesizes the score and effects.
- A [small assembler](scripts/grid-assembler.mjs) turns the [hand-written grid search](src/grid.wat) into WebAssembly. A JavaScript implementation provides a fallback and a reference for tests. See [the memory layout and instruction subset](docs/network.md).
- The game runs in the browser. Cloudflare serves only the files in `dist`. No game account or server-side save service is necessary.

The pixel art, characters and music were made for this game. The bundled fonts are Jersey 10, IBM Plex Sans and IBM Plex Mono. See the [font licenses](public/licenses).
