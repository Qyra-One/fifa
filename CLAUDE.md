# Floodlight XI: working notes
Browser 3D football. TypeScript, three.js (WebGL2), Vite. No server of our own; phones join over public MQTT relays, then WebRTC.

- `npm run dev` (127.0.0.1:5173), `npm run build` (writes `docs/`, which GitHub Pages serves), `npm run typecheck`, `npm test`, `npm run soak`, `npm run e2e` (build first), `npm run serve -- --broker`.
- Rebuild and commit `docs/` whenever `src/`, `public/` or the HTML pages change.
- Pitch: X is length (half 52.5), Z width (half 34), Y up. Yaw 0 faces +Z. The TV camera sits at +Z.
- `src/sim` never touches rendering or the DOM and must stay deterministic: use `m.rng`, never `Math.random`.
- Real player names and likenesses are used at the owner's request. Attributes come from `src/data/ratings.ts` and `scouting.ts`; never import ratings from commercial games.
- A localhost QR code must never be presented as working on phones. The lobby warns about it; keep that.
- No paid services, no secrets in the repository.
- Faces: `looks.bin`, `looks.webp`, `folds.webp` come from `tools/likeness`. Never commit or ship reference photos.
- Dev pages: `viewer.html`, `faces.html?ids=FRA-10&d=1`, `portraits.html` (driven by `tools/portraits.mjs`).
- URL switches: `?q=Ultra|High|Balanced|Performance`, `?half=30`, `?seed=5`, `?nointro`, `?dev`, `?broker=ws://…`, `?pad=https://…/pad.html`. F2 or the backquote key opens the developer dashboard.
- Commentary: what to say is in `src/game/booth.ts` (only true statements; tested in `tests/booth.test.ts`), the script in `tools/commentary`. After changing lines or squads, re-record (steps in ARCHITECTURE.md).
