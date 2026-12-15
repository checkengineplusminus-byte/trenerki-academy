# Driving Academy — local careers and workshop accounting

Implemented 14 December 2026. `public/academy/driving-careers.js` exports `drivingCareers` in a browser and through CommonJS. This module is local game simulation. It cannot issue real course credits, write the reward wallet, certify legal driving entitlements or prove an unmodified client. Server-authoritative economic settlement remains a separate requirement for shared multiplayer ownership.

## Integration

Load the module after the engine and before the game script. The engine supplies `hasDrivingLicence(game, category)` from the in-game practical examination. All career data lives inside `game.career`, so the existing account checkpoint includes it. In the account restore path call `drivingCareers.restore(E, g, savedGame.career)` **after restoring the player's position and time**. No existing wallet, score, mission, fine or fuel fields are changed.

| API | Result / purpose |
| --- | --- |
| `state(g)` | Initialise or return the local ledger: virtual `balance`, `active`, `history`, `vehicles`. |
| `role(E,g)` | Role name and cargo appropriate to the current category. |
| `available(E,g)` | Empty string when eligible; otherwise a Polish reason. |
| `offers(E,g)` | Up to four reachable two-stop offers. Call when opening work UI, not every frame. Each has `id`, `title`, `pay`, `meters`, `pickup` and `delivery` GPS targets. |
| `accept(E,g,id)` | Require stationary eligible vehicle and rederive the offer; returns `{ok, job}` or `{ok:false, reason}`. |
| `target(E,g)` | Current pickup or delivery target. Pass to the existing GPS routing helper without replacing a training mission. |
| `tick(E,g,dt)` | Call once after each actual fixed simulation step, with `0 < dt <= .25`. Physical movement and odometer increments must agree. Returns `{changed, phase, target, ready, reason}` as applicable. Save on `changed`. |
| `settle(E,g)` | Settle a completed delivery exactly once at the receiver while stopped with handbrake. Adds only virtual money; returns `{ok, receipt, balance}`. |
| `cancel(E,g)` | Cancels without payment, preserves a history row. |
| `captureVehicle(E,g)` | Record current exact vehicle body and tyre condition before changing vehicle and before checkpointing. |
| `restoreVehicle(E,g)` | Restore damage of the selected exact vehicle after switching. Call capture on the previous vehicle **before** the engine changes `g.index`. |
| `quoteRepair(E,g)` | Inspect the current owned vehicle while stopped in the actual Owidz workshop. Returns `{ok,id,vehicleId,workshopId,amount,affordable,damage}`. |
| `repair(E,g,quoteId)` | Require a current quote, enough virtual money and no active work; clear only this vehicle's body/tyre damage, debit once and save a receipt. |
| `restore(E,g,raw)` | Rebuild bounded state from a checkpoint; GPS goals are reconstructed from known site IDs. |

Pickup and delivery require two seconds of actual simulation while stopped at the correct road target with the handbrake. Delivery additionally requires sampled physical movement for at least 70% of the planned loaded trip, with a minimum of 75 m. Arbitrary odometer changes and position jumps do not count. These are game rules, not legal or professional transport standards.

Offers use existing accessible directed road routes and real service-site destinations, preserving road and site identifiers. They do not teleport the player or take over the learning-mission object. A vehicle change or licence revocation pauses progress until the correct eligible vehicle is available again. History is capped at 48 receipts; restored vehicle records are capped at 80. Malformed ledger entries, duplicated IDs, invalid values and unknown targets are discarded.

The isolated Node regression uses the real world graph, drives its directed legs in bounded metre-sized position samples, and checks pickup, delivery, settlement, reload, cancellation, licence loss, attempted position/odometer jumps, stale repair quotes and separation from fuel/training points. This is a simulation test; browser/UI and actual device review belong to the integrated release.
