# Nearby real-player presence

Implementation candidate, 14 December 2026. This is real authenticated player
presence; it does not implement authoritative shared NPC physics or money.

## Iframe integration

After the account restore has completed, send the pose at most twice a second:

```js
window.parent.postMessage({
 type:'trenerki-driving-online-pose',mode:'journey',
 pose:{world:'3-8',x:g.x,y:g.y,a:g.a,v:g.v,vehicle:g.index,onFoot:false}
},location.origin);
```

`world` must identify the current map/geometry revision. Send the walking
avatar's position, heading and speed with `onFoot:true` when outside the car.
Do not send account IDs, names, tokens, reward balances or real geolocation.
Stop poses in an isolated practical exam. The heartbeat uses only the latest
pose every two seconds; rendering never produces per-frame database writes.

The host sends `trenerki-driving-online-peers` with `mode:'journey'`, `state`,
`serverTime`, `selfId` and `peers`. Verify both `event.origin===location.origin`
and `event.source===window.parent` before accepting it. Each peer contains
`id,name,x,y,a,v,vehicle,onFoot,seenAt`. Only `state:'online'` has peers; clear
the list for every other state. Render players separately from NPCs and label
them with the supplied `Kierowca-XXXXXX` pseudonym. Treat them as noncolliding
until a server owns the collision result. Extrapolate for at most two seconds,
then hold the last pose; remove the list six seconds after the last message.
The host also removes individual peers whose server `seenAt` is over six
seconds old, even if the server-side ownership lease has not yet expired.
This prevents a dropped connection from leaving phantom drivers on screen.

`serverTime` is the database clock in Unix seconds. It can align environmental
time using a smooth offset. It must not overwrite journey duration, mission
progress, rescue timers or an ongoing exam. NPC state remains local in this
candidate, so identical server time does not imply shared NPC decisions.

## Backend

Apply `database/patches/20261214_drive_nearby_sessions.sql` only after schema
inspection and the rollback security test. The patch creates a separate
ephemeral table, RLS enabled and no browser table privileges, plus two RPCs.
`auth.uid()` owns a single 15-second lease, serialised across tabs. The client
cannot request another user's identity or choose its public display name.
Peer queries return at most 32 sessions from the same world within 1000 m.
Only session IDs and synthetic pseudonyms leave the server; account IDs and
emails remain private. World coordinates are game coordinates in metres.

The server rejects invalid, out-of-order, overfrequent and implausibly large
updates. Those checks protect presence quality; they are not a full driving
anti-cheat system. Presence cannot award points, settle a job, alter another
player's vehicle or modify saved progress. Rewards keep their existing server
authority. An explicit leave deletes only the caller's own ephemeral session.
Hidden pages stop sharing, network failures fall back to independent driving,
and absent RPCs back off for a minute. A second tab waits for the first lease
to end. The account dialog lets the player turn sharing off.

## Validation and remaining scope

`node scripts/test-driving-online.mjs` exercises transport boundaries and
connection lifecycle with synthetic RPC clients. That test is not a live
two-account multiplayer test. `scripts/test-driving-online-db.mjs` verifies
authentication, privileges, proximity, world isolation and lease ownership in
an isolated PostgreSQL/WASM instance. It uses 42 synthetic accounts and has no
network or production credentials. A live two-account journey and actual device performance are
still required before calling the complete shared-world feature released.
Authoritative shared traffic, player collisions, server-owned NPC schedules,
shared jobs and moderation remain separate work.
