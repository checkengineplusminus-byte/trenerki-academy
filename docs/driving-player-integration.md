# Player outside the vehicle

`public/academy/driving-player.js` adds collision checked movement in metres to the existing world. It does not replace the driving simulation, alter missions, award points or write to the account directly.

Load the module after the engine and create one controller:

```js
const Player = TrenerkiDrivingPlayer.create(E);
```

| Call | Result and integration |
| --- | --- |
| `Player.exit(g)` | Returns `{ok, code, reason}`. Requires a stopped vehicle and no active exam, quiz, accident or police hold. Chooses a clear door position, including a short check of approaching traffic. Sets `g.playerAvatar`, stops the car and applies its handbrake. |
| `Player.enter(g)` | Returns `{ok, code, reason}`. Requires the same parked vehicle and a collision free path of at most 1.8 m to one of its doors. Clears pedestrian state and releases the handbrake. |
| `Player.active(g)` | Whether the player is walking. Disable vehicle selection, garages, exams and vehicle controls while outside. |
| `Player.step(g, input, dt)` | Mutates only pedestrian pose. Accepts `gas`/`forward`, `reverse`/`backward`, `left`, `right`, `brake`, `handbrake`. Left/right turn at 2.3 rad/s; movement is 1.5 m/s, with normalised world direction available through `{moveX,moveY}`. `dt` is capped at 0.1 s. |
| `Player.notice(g)` | Returns an explicit explanation when the player reaches the 120 m walking limit, otherwise an empty string. Show a new nonempty message in the existing status area. Walking back clears it. `Player.walkRadius` exposes the distance in metres. |
| `Player.pose(g)` | Returns the walking render/camera pose, or `g` while inside. Avatar ID is stable, gait uses travelled distance, and height is 1.76 m. The parked car remains at `g.x/y/a` with its original trailer. |
| `Player.serialize(g)` | Plain JSON pedestrian snapshot or `null`. Save as `game.playerAvatar` in the existing account checkpoint. |
| `Player.restore(g, saved.playerAvatar)` | Call after restoring the car, traffic, trailer, mission and quiz. Validates the snapshot and the parked vehicle. An occupied position may move at most 3.15 m to nearby clear ground; unsafe/mismatched data leaves the player in the original car. |

While outside, the host must skip `E.step` for the car and instead call `E.advanceWorld(g, dt)` followed by `Player.step`. Do not overwrite `g.x/y/a` with the camera pose. NPC traffic and its collision queries should continue using the parked car. The renderer can centre the camera on `Player.pose(g)` while drawing the original car once at its parked pose and the walking player once with the existing citizen renderer. Show the avatar from behind; do not add facial detail. The module does not claim multiplayer synchronisation.

Walking uses the engine's shared pedestrian body index and clearance helpers, so buildings, cars, trailers, trams, recovery equipment and fixtures share their collision geometry with NPC pedestrians. Segments are sampled at most 10 cm apart and also checked by `propertySegmentClear`. Water, world boundary, restricted airport ground and railway corridors are blocked. No teleport to roof/platform surfaces is introduced.

The engine's normal road-traffic loop also queries the actual walking player. It brakes only when the avatar occupies that vehicle's lane, using its current lateral position and width; standing on a pavement does not stop the entire road. Travel per tick is capped at the pedestrian stop distance, including a long idle tick. This helper does not add a duplicate avatar to the rendered NPC stream. A separate 0.68 m physical avatar body participates in `localActors`, so turning, parking, support manoeuvres and freight/school service paths see the same obstacle. The precise turn sweep also caps progress before the avatar. Background cars, scheduled buses, freight/school vehicles and emergency vehicles defer spawning when their body would overlap the avatar.

Walking currently stays within 120 m of the parked car, preserving the neighbourhood covered by the existing traffic stream. The player remains in place at that boundary and receives a message to continue farther by car. This is a visible gameplay limit, not a claim that distant traffic streams around a walking player. The parked vehicle, fuel, position, mission and balances remain untouched.

Run `node scripts/test-driving-player.mjs`. The test covers malformed snapshots, journey preservation, walk/return/reload, all 16 vehicle categories, articulated vehicle geometry, normalised diagonal motion, bounded time steps, thin obstacles, blocked doors, approaching traffic and the explained walking limit. Actual NPC simulation verifies lane-specific stopping/release, both turn directions, a customer parking departure and scheduled freight stopping/release. This module test does not replace the host's actual PC and phone browser acceptance.
