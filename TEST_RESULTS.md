# Test results (25 December 2026)
Run in a cloud container: 4 CPU cores, **no graphics chip**, Chromium with software drawing.

| Check | Command | Result |
|---|---|---|
| Types and build | `npm run build` | Passes |
| Squads, kits, match engine, shootouts, phone link, commentary | `npm test` | 21 of 21 pass |
| Forty knockout matches | one-off run | 36 went to penalties, all finished with one winner |
| Two phones through the QR code | `npm run e2e` | 41 of 41 pass (one earlier run missed a direct link; the host now offers it again) |
| One phone against the computer | `npm run e2e` (second half) | 23 of 23 pass |

## Computer v computer, 8 matches (`npm run soak`)
14.5 shots, 6.6 on target, 1.25 goals, 1.25 expected goals, 155 passes (66% complete), 1.1 fouls per match of three-minute halves. One match simulates about 300 times faster than real time.

## Two-phone test
The test reads the QR code from a screenshot of the main screen and opens that address in emulated iPhone 13 and Pixel 7 browsers, using a private relay on the same machine. It covers: seat order, a refused third phone, a refused copy of Player One, team and formation picks, ready and start, three fingers at once, release, moving a footballer, a phone vanishing (pause in 2.5 s, no stuck input, seat recovered), relay loss, phone pause and substitution, half-time, full-time, rematch without scanning, and closing the room.

Link round trip, both ends on this one machine: median 1.1 to 1.2 ms, p95 1.6 to 2.0 ms with drawing paused. With software drawing running, the median was about 160 ms because the processor was saturated. Neither number says anything about real Wi-Fi.

## Latest run, 25 December 2026
Type check clean, unit tests 14 of 14, browser suite 41 of 41, production build passes. For eight of the fitted players, the head was rendered at the picture's angle and measured with the same detector: mean landmark difference 1.6 to 2.7 mm, most proportions within about 5%, with the lips and chin less accurate. The cost of strand hair on a real GPU has not been measured.

## Speed pass, 25 December 2026
Measured in software rendering, so only the before/after comparison means anything; none of this is a frame rate. The old build ran on High, the new one on Balanced, the presets *Automatic* would start on for a 1440 x 810 window.

| | Before | After |
|---|---|---|
| Page blocked at kick-off | 2.9 s | about 0.1 s, then a loading curtain |
| Triangles, anthem close-up | 5.46 million | 1.39 million |
| Triangles, tunnel walk-out | 4.35 million | 1.09 million |
| Meshes, textures or shaders first loaded in 45 s of intro and play | not measured | none in 60 sampled frames |

Motion checked at a steady 60 and at uneven 45 and 30 frames a second: no player jumps.

## Bugs found by testing and fixed
- Hair let the crowd show through it in close-ups.
- Opponents never challenged a player who stood still on the ball in his own half.
- The final whistle could sound during a shootout and restart it.
- A draw crashed the full-time scene.
- A phone could be thrown out by somebody else failing to take its seat.
- Very bright pixels turned red after colour grading.

## Needs real hardware
Frame rate and heat; two real phones over Wi-Fi and mobile data; vibration and full screen on iOS and Android; Safari and Firefox; the public relays; sound balance by ear. Press F2 in a match to see frame rate, frame time, p95 and controller latency.

## Commentary, 25 December 2026
All 3,891 lines recorded (97 minutes, 30 MB, 219 packs); none missing or silent. Median pitch of the lead voice, sampled over about 60 lines per style:

| | Before | After |
|---|---|---|
| Calm | 134 Hz | 132 Hz |
| Excited | 137 Hz | 175 Hz |
| Goals and big saves | 141 Hz | 232 Hz |

An offline speech recogniser got 13% of words wrong on calm lines both before and after the pitch work, 27% then 33% on excited ones, and 31% then 39% on shouts (16 clips, from an earlier take). Whole simulated matches confirm that shot calls name a player from the right team, scores are right and no longer line is said more than three times in a match. Nobody has judged the voices by ear yet.

## Touchpad and close control, 25 December 2026
A person's player sharply turning in open space, 60 tries each for three players (simulation, no opponents near):

| Turn | Lost the ball, before | After |
|---|---|---|
| Jogging, 90 degrees | 20 to 33% | 0% |
| Jogging, 180 degrees | 100% | 0% |
| Sprinting, 90 degrees | 80 to 98% | 0% |
| Sprinting, 180 degrees | 100% | 0% |

Tests: 29 unit and simulation, 44 two-phone browser, 32 one-phone browser, all passing. How the touchpad feels on a real phone is not tested here.

A simple scripted player using only the touchpad (one decision every 0.3 s) averaged 4.3 to 0.7 on the easiest setting and 4.0 to 2.0 on the hardest over six matches each, so the hardest setting may now be too easy.

## Broadcast view pass, 25 December 2026
Reference values were fitted from pitch markings in stills of a screen recording; the recording and stills are not in the repository.

| | Reference | Ours |
|---|---|---|
| Camera height / distance to the play | 17 to 18 m / about 43 to 46 m | 17.5 m / 45 m |
| Pitch visible across the middle | 36 to 37 m | 36.5 m, wider at speed |
| Median grass colour (RGB) | 103, 137, 58 | 99, 139, 53 |
| Average crowd colour | 46, 44, 49 | 40, 39, 48 (still more saturated: 156 against 79 of 255) |

Two of the three reference stills fit within 2 pixels; the third is off by about 10. The table's colours are from night matches.

Checks: types and build pass, unit tests 29 of 29, two-phone suite 44 of 44, solo suite 32 of 32 twice in a row. The solo suite had failed once before that: its fast-forward ran through a goal without letting the replay wipe's timer fire, so the match never restarted. The test now waits for it. Six forced goals each played the whole sequence and returned to play in 35 to 36 seconds. No frame rate was measured: there is no graphics chip here.

## Passing, crowd and running, 25 December 2026
| | Before | After |
|---|---|---|
| Passes that go to the player pointed at (951 aims with a teammate within 25 degrees) | 80% | 100% |
| Passes sent more than 25 degrees off the aim | 10.5% | 0.2% |
| Crowd colour saturation, of 255 (reference 79) | 156 | 104 |

Running: the legs froze when a player was moved to a new spot while already at speed. It was found with a test script that does exactly that. Across three normal matches (about 355,000 running frames) it happened in none, before or after the fix. A unit test covers it.

Difficulty is too low: a crude scripted player averages 6.5-0.5 on the easiest level and 4.5-1.3 on the hardest (six short matches each). Many of the goals come from runners who are clean through on the keeper. Faster keeper reactions were tried, made no clear difference and were taken out.

Checks: types and build pass, unit tests 32 of 32, two-phone suite 44 of 44, solo suite 32 of 32. No frame rate was measured: there is no graphics chip here.

## Tackles, turns and broadcast view, 25 December 2026
Unit tests 39 of 39, two-phone browser suite 44 of 44, one-phone suite 32 of 32, type check and build clean.

| Computer v computer, 40 matches each | Before | After |
|---|---|---|
| Crosses per match (reaching a team-mate) | 2.4 (0.4) | 3.8 (1.0) |
| Goals per match | 0.9 | 1.2 |
| Hip height in a slide tackle | 0.41 m | 0.18 m |

Scripted passing player, six short matches per level: 2.3-0.0 on the easiest, 2.0-0.7 on the middle, 0.3-1.3 on the hardest. Keeper, 20 staged shots: hand to ball median 0.15 m, touching 70% (unchanged within noise).

## On-pitch rebuild, 25 December 2026
Unit tests 39 of 39 (seven new ones in `tests/physics.test.ts`), two-phone browser suite 44 of 44, one-phone suite 32 of 32, type check and build clean.

| | Before | After |
|---|---|---|
| Attacks that end with the ball changing side without a tackle, a kick or a shot (computer v computer, per match) | 12.2 | 1.3 |
| Ball after a goal | rolled back out past the penalty spot | stays in the net |
| Scripted player who runs straight at goal, hardest level | 4.5-1.3 | 0.5-1.2 |

A second scripted player that also passes to open team-mates: about 1.3-0.5 on the easiest level, 1.0-0.5, 1.5-0.5, 0.2-0.7, and 0.0-1.2 on the hardest (six short matches each, so expect noise). Neither script plays like a person.

Keeper, 40 staged shots drawn in the browser: 32 saved, hand to centre of ball at the save median 0.13 m, p90 0.31 m, touching (under 0.22 m) 72%.

Unhindered shots, 90 from each spot: 88% scored from 8 m, 47% from 16 m, 7% from 22 m, 3% from 27 m. Computer v computer: 12.3 shots, 5.7 on target, 1.3 goals, 168 passes (65% complete) per match of three-minute halves.
