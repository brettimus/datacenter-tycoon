# Playtest procedure

## Repeat a release check

Install dependencies with `npm ci`. Install the test browser once with `npx playwright install chromium --only-shell`. Run `npm run dev` in a separate terminal for local browser tests.

| Command | What it checks |
| --- | --- |
| `npm run check` | Tests, TypeScript and the production build |
| `npm run test:browser` | A year of play at localhost port 5328, first with a mouse and then with emulated touch |
| `SMOKE_SCREENSHOTS=/tmp/dct-shots node scripts/smoke.mjs https://dctycoon.boots.lol` | The public game and a set of visual checkpoints |
| `npm run test:balance` | Two bidding strategies on each of three maps, 128 seeds per combination |
| `npm run bench:grid` | [Assembly versus JavaScript](network.md) |
| `npm run bench:render` | [Canvas timing](performance.md) on opening and developed maps |

The browser test uses a new profile and advances the browser clock. It clicks the same controls as the player. It checks the first frame, income, construction, undo, contracts, bank limits, a public vote, research, restoring a save and the year-end ledger. On desktop it also cuts and repairs a live power line. The test stops on a failed assertion, page exception or HTTP error. It does not collect data from players.

Review the screenshots side by side. A desktop player should be able to compare three new offers in one view. On a 390 by 844 phone, every tool should have a visible label. On each device, the plus sign must sit on an unoccupied plot. Test one night shift and one placement behind a large hall. Use a real touch device for release testing when available. Device emulation cannot measure touch accuracy or mobile rendering speed.

## Compare campaign changes

The cautious builder signs orders that fit and avoids the highest default risk. The speculative builder takes higher rates first and can sell up to 150% of online capacity. Both use the same expansion plan. Run `node scripts/campaign.mjs 128` before and after each economy change. Keep the seeds constant. Check the first failure, median victory month and mean penalties. A flat victory curve or a strategy with no downside merits another playtest.

| County | Cautious wins | Median month for cautious wins | Speculative wins |
| --- | ---: | ---: | ---: |
| Pell Junction | 128 / 128 | 24 | 62 / 128 |
| Dry Fork | 128 / 128 | 24 | 7 / 128 |
| Ironwood | 128 / 128 | 36 | 0 / 128 |

These results describe the two scripts on the release maps. A player can choose different plans, research projects and policies. In the first balance pass all three maps usually ended at or before the first vote. The release requires a January charter vote and more completed orders. Defaults now cost an invoice and a month of rack time.

Replay a particular result with a zero-based county number, random seed and bidding mode. For example, inspect the first speculative failure in Pell Junction.

```sh
node --input-type=module -e "import {runCampaign} from './scripts/campaign.mjs'; const s = runCampaign(0, 0, true); console.log(s.lost, s.log); console.table(s.history)"
```

For human playtests, ask a new player to double capacity, connect a generator, sign an order, and explain what limits the next expansion. Record the first point of confusion and the time to the first successful delivery. After the vote, ask which decision they would change. Convert each reproducible fault into a test before changing the rules.

## Publish manually

Run `npm run deploy` in an authenticated Cloudflare shell. The command checks the project and uploads the static build with Wrangler. The route and hostname are in `wrangler.jsonc`. Keep credentials outside the repository. Repeat the browser test on the public URL and compare its asset names with `dist/index.html`. The branch contains no CI or deployment workflow.
