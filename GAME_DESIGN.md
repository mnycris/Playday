# PLAYDAY! game design

## The First Serve

At Sunbeam Court a new player can start with one finger. The first challenge is reading the bounce. Next comes moving the opponent away from center, choosing when to hit into space and deciding whether to risk the line or buy recovery time. The score and the players' reactions should make every point understandable.

### From the island to a match

- **Play Tennis** opens opponent selection, a first-to target and a short control guide. A match introduction shows the pair and venue. The local player stays on the near side.
- **Player** previews skin, face, hair shape, hair color and outfit on the same athlete used in play. Appearance has no effect on athletic ability.
- **Settings** controls sound, shot tips and graphics. Auto scales the image during play. Crisp favors resolution. Eco lowers resolution and caps presentation at 30 fps.
- **Pause** offers resume, controls, sound and leaving the match. Results show games, total points and the longest rally including the serve. A rematch keeps the matchup and length, resets the score and draws a fresh seed.
- Preferences, appearance and completed head-to-head counts are local to the browser's storage. A reload starts at the menu. A match left before results does not add a completed match.

### Playing a point

Movement is assisted. Start a gesture anywhere on the play surface away from controls. The release submits the shot. During an incoming flight the player can revise a buffered return until contact. A queued return still depends on where the athlete and ball meet.

| Input | Effect | Decision |
| --- | --- | --- |
| Tap | Medium-power serve or centered drive | Establish a rally and watch the bounce |
| Swipe across | Aim left or right, with power increasing over distance | Move a rival or attack exposed court |
| Swipe up | Topspin return with faster dip and high kick | Send the ball deep into a corner |
| Swipe down | Slice return with a lower skid and shorter target | Draw a deep opponent forward |
| Hold for at least 0.38 seconds and release | High, slower lob on a return | Recover after a wide chase |

Horizontal direction combines with spin. Serves are flat and aimed relative to the correct diagonal service box. The most precise return comes from releasing close to the bounce. Early input is forgiving but less precise. Running out of reach, fatigue and hard swings add risk. The drag indicator previews intent, the queued shot label acknowledges input and a brief sweet-spot cue rewards quality contact.

### Match rules

- First to one, two or three **games** wins. Each game uses 0, 15, 30 and 40, followed by deuce and advantage as needed. From deuce a player needs two consecutive points. There is no separate set or tiebreak.
- The local player serves the opening game. Service changes after each game and alternates boxes after scored points. A first fault grants another attempt. A second fault loses the point. A serve grazing the tape and landing in the right box replays the same attempt.
- The singles lines are in. The wider alleys are out. A first landing outside the legal area or a shot stopped by the net loses the point. A valid ball that bounces twice or reaches the perimeter after one bounce wins for the hitter.
- This format focuses on baseline exchanges. A return requires one bounce. Volleys, free movement and doubles remain outside the current rules. Ball flight and bounce use sport-specific parameters tuned for readable rallies.

### Rivals

| Rival | Style | What to watch |
| --- | --- | --- |
| Pippa · Easy | Patient | Longer reaction delay and wider errors. Mixes lobs, drives and topspin. |
| Kai · Normal | Attacker | Uses pace and frequent topspin. Test recovery by changing direction. |
| Sol · Hard | Tactician | Reads lateral momentum, uses more slice against deep positioning and takes bigger angles. |

Each rival predicts an intercept from delayed, imperfect observations and corrects while moving. Recent landing directions bias recovery. Movement and stamina limit what the rival can reach. Execution varies under pressure. The simulation also accepts two automated competitors for tests. Spectator controls and tournaments are future work.
