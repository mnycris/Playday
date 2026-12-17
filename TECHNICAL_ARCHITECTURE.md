# Technical architecture

## Authority and time

The Vite application targets Safari 16+ and WebGL 2. `src/main.ts` controls menu state, lifecycle, audio and input. `gesture.ts` turns a pointer release into normalized aim, power and spin. The court owns a single captured pointer. UI buttons use normal click activation. Orientation and page visibility changes pause a live match.

`Match` in `tennis.ts` implements `MatchState` from `contract.ts`. Use metres, seconds, positive Y up and positive Z toward the near player. Serves, tosses, rallies, point breaks and completion are explicit phases. A 120 Hz accumulator steps seeded decisions and physics independently of presentation. A single foreground frame advances at most 80 ms. Long stalls therefore slow play. The renderer drains typed events after each advance. No shader, pose, timer in the UI or sound cue decides a point.

`ballistics.ts` analytically advances a projectile with spin-dependent gravity and bounce. Exact floor and net crossing times reduce tunneling. A court margin includes ball radius. This small, deterministic collision set is why Rapier is omitted. Spin curves and rebound are tuned approximations. `scoring.ts` tracks game points, games and cumulative points separately. Faults and lets bypass the point award path until a double fault.

The two controllers in `competitors.ts` share acceleration and fatigue rules. Opponent IDs are persistent keys. Observations are delayed, noisy estimates of flight. Predicted landing and movement targets update as more samples arrive. The decision policy combines the opponent's position and motion, historical shot bias, stamina, style and risk. Only the near human can queue manual shots. For headless use, construct `new Match(cpuIndex, gamesToWin, seed, nearProfile)` with a competitor profile or `true` for Kai. Step, consume events and clear the event array until the over phase. No DOM or Three.js is needed.

## Player assets

`art/Players.blend` contains the editable Blender 4.3 library. Collections group the head, hair options, ears, kit, limbs and equipment at their local pivots. Unhide individual groups to edit them. Most parts intentionally overlap if shown together. The game places the joints, animates them and paints the expression texture. The Blender file alone does not display a posed athlete.

From the project root, regenerate from the Blender Python sources with the following command. This replaces both the blend file and the runtime library. Preserve hand edits before regenerating.

```sh
blender -b -t 2 -P art/players.py
```

To bake an edited library without regenerating the meshes, run `blender -b art/Players.blend -t 2 -P art/export.py` from the root. This also saves the organized blend file. Keep each object's custom `part` property, pivot and material names. The exporter evaluates subdivision modifiers and triangulates. It converts Blender Z-up to game Y-up. Palette slots include skin, ear, kit, hair, deep, light, glint and literal hex colors.

`public/players.bin` is checked in so CI and the phone need no Blender installation. Its little-endian uint32 header length precedes a UTF-8 JSON directory. Each entry holds a payload-relative byte offset, vertex count, index count and ordered material slots. Ten bytes per vertex encode xyz in signed 16-bit units of 1/16000 m, three signed normal components scaled by 127 and one unsigned palette index. Indices are unsigned 16-bit. This narrow format keeps recoloring and batching in one mesh per joint without a general animation importer. The model reader in `model.ts` and `tests/library.test.ts` must change together if the format changes.

`athlete.ts` drives the articulated rig from velocity, shot contact, anticipation and reaction time. `portrait.ts` projects a 512px face texture on the cheek mesh and redraws only when expressions change. `appearance.ts` owns the stable customization lists. Replacing a rig disposes all of its geometry, materials and portrait texture.

## Rendering and storage

- `world.ts` owns the WebGL renderer, two reusable athletes, camera, contact shadows and frame budget. Auto starts at up to 1.65× pixel ratio. Sustained samples below 46 fps over three seconds lower it to 1.2× and then Eco. Crisp caps at 2× and Eco at 1× with approximately 30 fps presentation. All modes cap the buffer near 2.3 million pixels. Dropped resolution persists until the quality changes or page reloads.
- `court.ts` batches the line work and boards. `island/` builds the environment in batches. The crowd, boats, gulls and glints move by rigid transforms. `effects.ts` reuses a short trail, impact and landing rings, ball shadow and a pool of 48 instanced particles. There are no dynamic shadow maps.
- `audio.ts` initializes on a gesture, caches synthesized instruments and disconnects ended voices. `profile.ts` validates IndexedDB profile data, with a localStorage fallback where available. Settings, appearance, match format and per-opponent completed match totals are stored. No network account or mid-match restore exists.
- Vite uses relative paths. `vite.config.ts` hashes the complete output and prefixes `offline.js` with its manifest. Each installed service worker precaches its version, waits for old clients to close, then deletes obsolete caches for its own scope. Test updates with multiple open tabs. Cached content and saves can be evicted by the OS.

## Verification

Run the following on Node 24. Chromium can be installed with `npx playwright install chromium` or supplied using the `CHROMIUM` environment variable. The browser test also recognizes `/usr/bin/chromium`.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:browser
```

The seeded suite checks reach, speed, scores and outcomes in 108 matches. The browser script serves `dist` under `/Playday/`, fixes the seed and uses real Chromium touch events. Review the captures in `test-results/`. GitHub Actions runs the Node suite and production build on PRs and publishes the artifact only on main. Browser checks run separately. Follow the [phone checklist](README.md) to verify device performance and Pages after deployment.
