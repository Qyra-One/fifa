# Architecture
```
index.html → src/main.ts → ui/app.ts (menus, rooms, tournament) ── game/game.ts (one match)
                                                                     ├ sim/     rules, physics, AI, keepers (60 Hz, deterministic)
                                                                     ├ game/stage.ts  sim state → animated athletes
                                                                     ├ cine/    broadcast camera, cutscenes, replays
                                                                     ├ render/  stadium, crowd, pitch, athletes, heads, post
                                                                     └ audio/   crowd, effects, two-man commentary (what to say: game/booth.ts)
pad.html   → src/controller/pad.ts → net/client.ts ⇄ net/link.ts ⇄ net/host.ts
```
## Match
`Match.step()` advances 1/60 s. The ball has gravity, drag, Magnus curve, bounce, rolling friction, posts and net; it is only moved by touches and strikes. Players are limited by acceleration, turn rate and stamina from their own attributes. Each team has a tactical profile (`TeamDef.tac`), and difficulty changes reaction, error and pressing. `src/ui/cup.ts` plays computer-only cup ties with the same engine.

## Picture
Athletes are skinned meshes in one bone texture, with foot planting by IK. Near the camera a sculpted head, layered hair, a pore-level skin map, subsurface wrap, and a sweat layer with beads and running drops are switched in. Post: ambient occlusion, bloom, depth of field, AgX tone mapping. *Automatic* starts on Balanced; during play it only changes resolution, and it changes preset in menus and pauses, because a preset change can recompile shaders.

Frame budget (`src/render/world.ts`, `lod`): every preset caps picture width, the number of sculpted heads and the hair triangles per frame. Strands are stored in shuffled order, so drawing the first part of the list thins hair evenly while each strand gets wider. Hair is grown in workers (`src/render/hair.ts`). Shadows use simple stand-in bodies except for the nearest faces. `Game.hold` keeps a curtain up until hair is ready and `World.warm()` has drawn every material once, so nothing is compiled or uploaded in play.

## Rooms
1. The main screen makes a seven-character code. PBKDF2 turns it into a relay topic and an AES-GCM key, so relays see neither the code nor the messages.
2. The QR code is `pad.html#CODE`. The code sits after `#`, so it is never sent to the web host.
3. First phone in gets seat one, second gets seat two, others are refused. Each phone claims its seat with a random secret; the same secret is needed to return to it.
4. The main screen offers WebRTC. Inputs then travel on an unordered, no-retry channel (six bytes, state repeated every 45 ms, so a lost packet cannot leave a button stuck). If WebRTC is not possible, input stays on the relay. Taps and swipes are one-off events: each is numbered, sent on every route, and counted once by the host (`Client.gesture`, `Host.message`). `Match.gesture` turns them into kicks and tackles; `Match.swipeKind` decides shoot, cross or long ball from the position, and the phone shows its answer.
5. Silence for 1.8 s (about 3 s on the relay) clears that pad, pauses the match and shows the QR code. The same phone reclaims its seat.
6. Rooms expire after 45 idle minutes.

**Limits.** The code is the key: anyone who has it can read that room's traffic. Three public relays are used at once (EMQX, HiveMQ, Mosquitto test); they are free and have no uptime promise. `?broker=` points the game at another one. There is no TURN server, so phones on a strict network stay on the relay, which is slower.

## Likeness
`tools/likeness` measures a reference picture (478 landmarks, hair outline, colour ratios), solves for blend, sculpt and control-point weights on the base head, and writes `public/assets/looks.bin` and `looks.webp` (scalp density, brow and beard density, hair length). `cl.py` renders the fitted head, measures it with the same detector and feeds the difference back into the fit. Reference pictures never enter the repository. `src/render/strands.ts` grows hair, beards and brows as ribbons from those maps; `folds.webp` holds shared crease lines weighted by age. `sculpt.py` makes the same data without a picture: it bends the average measured head to the millimetre targets, hairline, brows and beard in `sculpt.json` (it needs `full.pkl` from `full.py`). Players without either share one generic map shaped by their scouting code.

## Commentary
`src/game/booth.ts` listens to match events and keeps running totals (shots, saves, dribbles, possession changes). It offers a line only when it is true, with a priority and a time after which it is stale. `src/audio/commentary.ts` picks the least recently used recording (remembered between matches in local storage), lets a word finish before interrupting, and plays it. The booth has no rendering code, so `tests/booth.test.ts` runs whole matches and checks names, scores and repetition.

Recordings are made offline in three steps, all in `tools/commentary`:
1. `lines.mjs` holds the script and `ipa.mjs` how each surname is said. `squads.ts` refreshes `names.json` when squads change.
2. `synth.mjs` reads the lines with Kokoro; `voice.py` performs them (calm about 130 Hz, excited 175 Hz, goals 230 Hz, with more effort and level).
3. `manifest.mjs` joins the lines into packs (`public/assets/vo/*.bin`, one per player, team and purpose) and writes `src/audio/lines.json`. A match fetches only the packs it needs.

## Kicks, saves and the ball
- `src/anim/swing.ts` places both feet for a kick or a trap from where the ball will be at contact; the clip only moves hips, trunk and arms. `Locomotion` takes the feet back when it ends.
- A standing tackle uses the same foot placement (`poke`). `slide` and `hurdle` are clips; in `Match.nick` the slider sweeps the ball away from the side the man is on.
- `Match.planSave` decides a save once (`Save`: point, time, body roll). `keeper()` waits until the dive will meet the ball; `stage.ts` puts the gloves on that point.
- `Ball` gives a touched ball rolling spin; a proper kick (`launch`) sets its own. `netHit` reports how far the net is pushed, which `goalnet.ts` draws.
- An opponent can only take the ball from its owner by `tackle()`, or once it is 1.75 m away from him.
- `cutOff()` in `ai.ts` finds the first point where a defender can get in front of the runner. Lower levels do without it and run slower against a person.
