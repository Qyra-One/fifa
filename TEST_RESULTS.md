# Test results (25 December 2026)
Run in a cloud container: 4 CPU cores, **no graphics chip**, Chromium with software drawing.

| Check | Command | Result |
|---|---|---|
| Types and build | `npm run build` | Passes |
| Squads, kits, match engine, shootouts, phone link | `npm test` | 13 of 13 pass |
| Forty knockout matches | one-off run | 36 went to penalties, all finished with one winner |
| Two phones through the QR code | `npm run e2e` | 41 of 41 pass (one earlier run missed a direct link; the host now offers it again) |

## Computer v computer, 8 matches (`npm run soak`)
14.5 shots, 6.6 on target, 1.25 goals, 1.25 expected goals, 155 passes (66% complete), 1.1 fouls per match of three-minute halves. One match simulates about 300 times faster than real time.

## Two-phone test
The test reads the QR code from a screenshot of the main screen and opens that address in emulated iPhone 13 and Pixel 7 browsers, using a private relay on the same machine. It covers: seat order, a refused third phone, a refused copy of Player One, team and formation picks, ready and start, three fingers at once, release, moving a footballer, a phone vanishing (pause in 2.5 s, no stuck input, seat recovered), relay loss, phone pause and substitution, half-time, full-time, rematch without scanning, and closing the room.

Link round trip, both ends on this one machine: median 1.1 to 1.2 ms, p95 1.6 to 2.0 ms with drawing paused. With software drawing running, the median was about 160 ms because the processor was saturated. Neither number says anything about real Wi-Fi.

## Latest run, 25 December 2026
Type check clean, unit tests 13 of 13, browser suite 41 of 41, production build passes. For eight of the fitted players, the head was rendered at the picture's angle and measured with the same detector: mean landmark difference 1.6 to 2.7 mm, most proportions within about 5%, with the lips and chin less accurate. The cost of strand hair on a real GPU has not been measured.

## Bugs found by testing and fixed
- The final whistle could sound during a shootout and restart it.
- A draw crashed the full-time scene.
- A phone could be thrown out by somebody else failing to take its seat.
- Very bright pixels turned red after colour grading.

## Needs real hardware
Frame rate and heat; two real phones over Wi-Fi and mobile data; vibration and full screen on iOS and Android; Safari and Firefox; the public relays; sound balance by ear. Press F2 in a match to see frame rate, frame time, p95 and controller latency.
