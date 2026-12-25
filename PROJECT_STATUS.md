# Status
**Playable build is in `docs/`.** All six menu modes run from start to finish in a browser.

## Working and tested in Chromium
Matches with full rules, computer opponents, substitutions, formations, extra time and shootouts; pre-match, goal, card, substitution, half-time, full-time and trophy scenes; replays; commentary with captions, led by player names and driven by what is happening in the match; tournament with saved progress; QR rooms with one phone (against the computer) or two.

## Not yet confirmed
- **Real iPhone and Android phones.** Tested with emulated phones only.
- **Speed on a real graphics chip.** The build machine has none, so there is no frame-rate figure to report. The 60 fps goal on an M4 MacBook Air is untested. The owner reported the first public build as very laggy and glitchy on their own machine; the 25 December speed pass (see TEST_RESULTS.md) answers that but still needs their confirmation.
- **Joining through the public relays.** Tested against a private relay; the public ones cannot be reached from the build machine.
- **Safari and Firefox.** Not run.
- **Controller latency over Wi-Fi.** Only measured on one machine (see `TEST_RESULTS.md`).

## Known limits
- Ten players (Messi, Vinícius, Kane, Yamal, Dembélé, Mbappé, Olise, Wirtz, Bruno Fernandes, Vitinha) have heads fitted to measurements from reference pictures. Ronaldo, Bellingham, Neymar and Musiala have heads sculpted by hand to written millimetre targets (`tools/likeness/sculpt.json`), not measured from pictures. The other 194 are built from written descriptions (`BEARDS`, `SHAPES`, `PORTRAIT` in `src/data/scouting.ts`): hair type, temples, facial hair by area, brows and face shape. They suggest the player rather than match them, and lesser-known players are partly generic. Wikimedia refused automated downloads on 25 December 2026, so no further pictures were measured. None are face scans.
- Detailed skin and sweat appear in close-ups on Ultra, High and Balanced.
- One phone works in *Play with your phone* only; Tournament and Training Ground use the keyboard or a gamepad.
- The commentators are synthetic voices (Kokoro) with added performance. Pitch, pace and loudness are measured; nobody has judged them by ear on the build machine.
- No TURN server: on strict networks, controllers use the slower relay path.
