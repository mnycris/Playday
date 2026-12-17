# PLAYDAY! roadmap

Order reflects priority. Move work into the game only when it is playable and tested. Keep unimplemented modes out of the menus.

## Milestone 01 · The First Serve

**Playable foundation in development.** Sunbeam Court supports assisted singles, three opponents, configurable game targets, shot selection, scoring, pause, results and rematches. The player editor, settings and local records support repeat sessions. Automated competitors are available for simulation tests.

### Remaining release checks

1. Validate the production build at the repository URL, including a cached reload and a subsequent version update. Confirm that an iPhone-only tester can launch it without a development machine.
2. Test Safari and Home Screen play on an iPhone 11 Pro Max. Record frame times through repeated matches and rematches, memory pressure, heat, audio recovery, rotation, interrupted touches and safe areas. Confirm the 60 fps target and 30 fps fallback separately.
3. Playtest the first serve without coaching. Measure missed inputs, unforced errors, rally lengths and perceived fairness across all rivals. Compare player feedback against same-seed simulation results before changing ratings.
4. Review the latest Blender exports in the production renderer. Check racket alignment, hair and outfit intersections, foot planting, reaction timing and ball visibility at both graphics extremes. Address visible defects before adding content.

The changelog records shipped changes and the technical guide describes reproducible checks. These release checks remain open until evidence is recorded.

## Next tennis work

- Refine shot feedback and optional advanced positioning based on observed touch errors. Investigate approach play and volleys only with clear net coverage and fair reaction windows.
- Deepen competitor preferences and pressure behavior. Compare paired simulations with exchanged sides, review upset rates and audit unusual contact events.
- Expand face and outfit choices while preserving saves. Add persistent competitor histories with explicit migration tests.

## Longer horizon

1. Build CPU spectator controls and accelerated simulation on the same rules as live play. Verify matching results for equivalent input and seed at every playback speed.
2. Add a competitor editor, rankings, statistics and rivalries. Use those records to support custom championships, career and survival competitions.
3. Grow Quick Play one polished sport at a time. Candidate trials include bowling, golf, volleyball, table tennis, racing, obstacle courses and original party games. Each needs its own touch vocabulary, readable arena, credible CPU behavior, animation set and phone performance review.

These are directions for exploration. No additional sport or tournament mode is scheduled for this milestone.
