# Playtest procedure

## Repeat a release check

Install dependencies with `npm ci`. Install the test browser once with `npx playwright install chromium --only-shell`. Run `npm run dev` in a separate terminal for local browser tests.

| Command | What it checks |
| --- | --- |
| `npm run check` | Tests, TypeScript and the production build |
| `npm run test:browser` | A year of play, rush jobs, wiring, refits, county projects and nine screen sizes at localhost port 5328 |
| `SMOKE_SCREENSHOTS=/tmp/dct-shots node scripts/smoke.mjs https://dctycoon.boots.lol` | The public game and a set of visual checkpoints |
| `node scripts/dispatch.mjs https://dctycoon.boots.lol` | Automatic wiring, undo, a rush rescue, a missed call and a hall refit on the public game |
| `node scripts/onboarding.mjs https://dctycoon.boots.lol` | Guide buttons from the first hall through the first lab project at nine viewport sizes |
| `node scripts/projects.mjs https://dctycoon.boots.lol` | Paving, construction, launch, financing, undo, saving and completing the station on desktop and phone layouts |
| `npm run test:rush` | Seven dispatch strategies, three counties and 128 starting seeds |
| `npm run test:balance` | Two bidding strategies on each of three maps, 128 seeds per combination |
| `npm run bench:grid` | [Assembly versus JavaScript](network.md) |
| `npm run bench:render` | [Canvas timing](performance.md) on opening and developed maps |

The browser test uses a new profile and advances the browser clock. It clicks the same controls as the player. It checks the first frame, income, construction, undo, contracts, bank limits, a public vote, research, restoring a save and the year-end ledger. On desktop it also cuts and repairs a live power line. The test stops on a failed assertion, page exception or HTTP error. It does not collect data from players.

Review the screenshots side by side. A desktop player should be able to compare three new offers in one view. On a 390 by 844 phone, every tool should have a visible label. On each device, the plus sign must sit on an unoccupied plot. Test one night shift and one placement behind a large hall. Use a real touch device for release testing when available. Device emulation cannot measure touch accuracy or mobile rendering speed.

## Compare campaign changes

The cautious builder signs orders that fit and avoids the highest default risk. The speculative builder takes higher rates first and can sell up to 150% of online capacity. Both use the same expansion plan. Run `node scripts/campaign.mjs 128` before and after each economy change. Keep the seeds constant. Check the first failure, median victory month and mean penalties. A flat victory curve or a strategy with no downside merits another playtest.

| County | Cautious wins | Median month for cautious wins | Speculative wins |
| --- | ---: | ---: | ---: |
| Pell Junction | 128 / 128 | 24 | 58 / 128 |
| Dry Fork | 128 / 128 | 24 | 7 / 128 |
| Ironwood | 128 / 128 | 36 | 0 / 128 |

These results describe the two scripts on the release maps. A player can choose different plans, research projects and policies. In the first balance pass all three maps usually ended at or before the first vote. The release requires a January charter vote and more completed orders. Defaults now cost an invoice and a month of rack time.

Replay a particular result with a zero-based county number, random seed and bidding mode. For example, inspect the first speculative failure in Pell Junction.

```sh
node --input-type=module -e "import {runCampaign} from './scripts/campaign.mjs'; const s = runCampaign(0, 0, true); console.log(s.lost, s.log); console.table(s.history)"
```

For human playtests, ask a new player to double capacity, connect a generator, sign an order, and explain what limits the next expansion. Record the first point of confusion and the time to the first successful delivery. After the vote, ask which decision they would change. Convert each reproducible fault into a test before changing the rules.

## Rush playtests

The January caller should offer a standard batch for 625 GPUs on an untouched campus. The double needs 1,250 GPUs. The opening site has 1,000. Try overdrive and verify the receipt. Repeat with a 500-GPU contract. Overdrive alone now falls short. The job card should offer a working expansion. Check the receipt after a reload and the ledger after the next call.

`node scripts/rush-balance.mjs 128` compares seven strategies. For each accepted batch, the script also closes a copy of that month without the batch. It checks payment, lab and regular order priority, stamp counts and completion credit. The table shows results for starting seeds 0 through 127. Times are median months to win. The last column counts wins when the player promises double regardless of spare capacity.

| County | Ignore calls | Boost only when profitable | Unconditional double wins |
| --- | ---: | ---: | ---: |
| Pell Junction | 24 | 12 | 115 / 128 |
| Dry Fork | 24 | 24 | 125 / 128 |
| Ironwood | 36 | 24 | 89 / 128 |

The builder won all 128 seeds in each county under both timed strategies. This builder follows a fixed plan. It does not negotiate or buy hall kits. Compare results with a person playing without instructions. Ask which caller they remember, when they felt rushed and what made them turn down an offer.

The outage test removes and replaces the same feeder around each quote. It previously tripled the number of credits in Ironwood. The quote now considers installed equipment at disconnected sites and the previous month’s output. With the current rules, 128 Ironwood runs earned 23 credits with the cut and 29 without it. Investigate if deliberately disconnecting the site becomes profitable.

## County projects

In Pell Junction, ask a player to put a data center in orbit without giving directions. Check if they find the rocket tool, the playground itself or the link in Politics. Ask what the first flight costs with and without new swings. In Dry Fork, the extra $60,000 for the swings puts the first launch $38,000 over budget. Check that the player sees the shortfall before buying the pad.

After launch, cut a feeder. Mission control should offer a repair. Each module should still supply 1,500 GPUs when ground equipment goes offline. Check that a second flight is possible after two month ends. Try again with reduced motion. The orbit view should open directly.

Pave Plot 14. Check that the monthly forecast gains $4,000. Put a pole on one space, check the $3,000 meter total, then undo. Build a hall on the lot and reload. The hall should stay in place and the meter total should stay at zero. Switch to night view and watch the roof. In a campaign, keep the hall connected until month end to earn the Graveyard shift ribbon.

## Publish manually

Run `npm run deploy` in an authenticated Cloudflare shell. The command checks the project and uploads the static build with Wrangler. The route and hostname are in `wrangler.jsonc`. Keep credentials outside the repository. Repeat the browser test on the public URL and compare its asset names with `dist/index.html`. The branch contains no CI or deployment workflow.
