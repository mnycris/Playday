# PLAYDAY! development standards

These instructions apply throughout the repository. PLAYDAY! is a working title. The owner develops and playtests from an iPhone 11 Pro Max. Keep the entire path from a branch to playing a build practical from that phone.

## Protect the game

- Build a welcoming island sports festival with an enduring competitive simulation. Make a first return easy to understand and give practiced players real decisions about timing, placement and risk.
- Finish a small, rewarding experience before widening the roster or adding modes. Fix the most consequential flaw in the current loop first. A working control or a passing test alone does not establish polish.
- Keep the player's attention on the sport, the competitors and their personalities. Use short prompts, clear outcomes and reversible choices. Every visible button must work. Keep experiments, temporary models and debug controls out of production.
- Create original characters, venues, lettering, sound and effects. References can inform proportions, rhythm and readability. Never trace, extract or pass off another game's assets. Record the provenance and license of any third-party resources.
- Read [GAME_DESIGN.md](GAME_DESIGN.md), [ART_DIRECTION.md](ART_DIRECTION.md), [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md) and [ROADMAP.md](ROADMAP.md) before significant changes. Update the affected documents and [CHANGELOG.md](CHANGELOG.md) with the implementation. Distinguish current behavior, verified results, targets and future work.

## Gameplay and fairness

- Keep rules, movement, ball physics and decisions in deterministic, headless TypeScript. Preserve fixed simulation steps, seeded randomness and a test path with two simulated competitors. Presentation randomness must never advance the match seed.
- Give both sides the same legal court, contact, acceleration, bounce and scoring rules. Aids may move the local player and buffer intent. A human return still requires an input and a reachable ball. Allow bad shots to miss.
- CPU competitors have stable identities. Separate general attributes from sport-specific skill and preferences. Base decisions on fallible observations, reaction time, recent play, positioning, fatigue and risk. Never read a player's pending input, choose a winner, teleport a competitor or change ratings to close a score gap.
- Keep the simulation authoritative for hit times and outcomes. Drive camera, body movement, equipment, audio, particles and UI from match state and events. Animation must preserve control responsiveness and cannot prolong a point or award contact.
- Preserve the distinction between intentional assistance and bugs. When tuning, compare the same seeds before and after the change. Review point causes, matchup spreads and rally distributions alongside actual touch play.

## Art and sound

- Use Blender for editable 3D model work. Retain the source or a reproducible Blender generation path with the project. Document regeneration and export steps. A web build must have everything needed to play without an interactive Blender session.
- Review pivots, scale, normals, transforms, material assignments, silhouette and animation range after export in the game's actual cameras. Protect modular appearance slots, expressive faces, hand placement and future sport equipment attachment points.
- Favor rounded, carefully shaped forms, warm matte shading, readable poses and a lively but restrained resort. Reject generic stand-ins, harsh outlines, excessive post-processing and effects that mask a ball or boundary.
- Unlock Web Audio from a user gesture. Respect mute, interruption and resume. Give hits, bounces and point endings distinct sounds with controlled peaks. Make critical cues understandable with sound off.

## Engineering for the phone

- Prefer strict TypeScript, Three.js, Vite, Web Audio and IndexedDB. Separate simulation, rendering, UI, input, sound and persistence. Explain significant stack changes. Justify a physics engine or large dependency with a specific need, size impact and measurements.
- Design for landscape Safari and the Home Screen web app. Respect both notch orientations, the home indicator, changing browser chrome and short screens. Use thumb-friendly semantic buttons and labeled icons. Keep selections and score readable without relying solely on color.
- Handle pointer capture and cancellation, extra touches, rotation, backgrounding and graphics context loss. Freeze competition during interruptions. Resume without advancing through hidden time or replaying stale input.
- Aim for 60 fps on the iPhone 11 Pro Max with a stable 30 fps option. Budget about 16.7 ms or 33.3 ms per frame respectively. Scale resolution and presentation cost while preserving match speed and input rules. Cap device pixel ratio.
- Batch static geometry, share materials and textures, pool transient effects and avoid per-frame allocations and layout work. Prefer inexpensive contact and projected shadows. Profile draw calls, triangles, startup, sustained frame times and memory growth through repeated matches. Dispose replaced resources safely.
- Validate stored values and preserve existing saves through schema changes. Keep IDs stable and migrate index-based selections when reordering choices. Allow ephemeral play if storage fails. Keep assets local and paths relative to the deployed base. Verify offline caching and upgrades in a production build.

## Verify and deliver

1. Inspect the checkout and preserve unrelated edits. Use a scoped development branch and review the diff before committing. Keep generated build folders, browser output and local credentials out of Git.
2. Use Node 24 and the lockfile. Run `npm ci`, `npm run typecheck`, `npm test` and `npm run build` on a clean checkout. Add regression tests for changed rules, malformed saves and edge cases as appropriate.
3. Run `npm run test:browser` after the build with Chromium available. Inspect real rendered captures at mobile sizes including 896 × 414 and a shorter landscape viewport. Exercise touch, scoring, rematch, settings, reload, rotation and offline launch. Test a win and a loss when changing results.
4. For a release, check Safari and standalone behavior on the target phone. Record device, OS, graphics mode, duration and evidence for performance claims. Cloud Chromium or a simulated viewport cannot verify iPhone speed, sound, thermal stability or WebKit behavior. Identify untested cases explicitly.
5. Keep GitHub Actions and repository subpath deployment working. Report the tested revision, actual checks and failures, screenshots, known gaps, deployment status and precise phone-only actions. Verify the served build before claiming a live URL. Never mark unfinished work complete or hide blockers.
