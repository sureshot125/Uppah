# Uppah! · The Great Snow Race

Working title · Design review draft · 22 December 2026

**Ansel can make himself small to go fast, then let go and fly.** A family member should be able to hand him a phone, show him one gesture and race again before anyone needs to explain a menu. An experienced player should spot a faster line over the same hill.

[Gameplay decisions](#what-does-letting-go-do) · [Course sketches](#course-sketches) · [Camera](#camera-and-art) · [Engineering](#engineering-plan) · [Playtesting](#how-to-balance-it) · [Research and experiment template](README.md#reading-shelf)

## Where the design stands

| Status | Scope |
| --- | --- |
| Keep | Browser first, landscape phone, one touch anywhere. Hold to duck and reduce drag. Release to rise and soar. No steering, directional keys, separate jump button or required reading. Short races, familiar family rivals, a yellow player arrow, successive hills that teach skills. |
| Start by testing | Ansel in the middle with Papa and Gigi on either side. Three parallel paths on one slope. An elevated side view, occasional camera changes, 25–45 seconds per race, every rider reaches the finish. |
| Open for discussion | What initiates flight, how holding in the air works, rhythm versus terrain reading, consequences for mistakes, opponent count, course length and order, unlocking, camera movement, human multiplayer format. |
| Later possibilities | Other relatives and sleds, an original snowman rival, championship, TV play with phones, more winter events. Keep these out of the first race. |

The earlier runner and Pumpkin Patch supply the family identity, expressive reactions and immediate touch feedback. Avoid the wait between actions that fetching and setup can introduce. The Leaf Piles example in the research guide illustrates an experiment. This document is the current sledding proposal.

## What does letting go do?

**The first design decision is whether the hill launches Ansel or the player does.** Build the same short stretch twice. Keep art, approach speed, rivals and camera identical.

| | A · Ride the hill | B · Pop off the lip |
| --- | --- | --- |
| Hold | Tuck into the slope, keep speed and follow gentle crests | Tuck and build speed. Ansel visibly compresses as he reaches a ramp |
| Release | Sit up. At a convex crest the sled can leave the snow along the slope. Speed and shape determine the arc | Release in the marked takeoff zone adds one upward impulse. Its size depends on approach speed and timing |
| Early release | Drag costs speed but the sled can still sail | Give a modest automatic hop at the lip. Try a short early-release buffer |
| Never release | Fast low route, but deep powder beyond some crests slows the sled | Small natural hop. A missed launch lands in powder |
| What to learn | Can players predict which hills carry them far? | Can players tell why one release produced a bigger jump? |

Try A first for continuous rhythm. Try B if players keep asking why a release did nothing. Neither version allows flight from tapping on flat snow. Start with a forgiving automatic landing and no extra airborne input. If players want more control, separately test holding to descend sooner. Keep the winning version understandable through Ansel's posture alone.

### Why change posture?

- **Duck.** A low striped beam crosses all lanes. The scarf trails flat, wind rises and snow fans out behind the runners. Holding early is safe. A late tuck brushes powder off the beam and costs a little speed.
- **Soar.** A curved lip and paired orange flags frame a soft drift. Clearing the drift keeps speed. Plowing through it makes a funny white puff and the sled keeps going.
- **Stay low by choice.** A small crest before a useful downslope rewards a short flight. A long jump can skip the acceleration or a later launch. Reserve this choice for a later hill.
- **Recover.** A mistake consumes time, never a life. Make the next cue reachable from a slow approach. If the first miss forces a second one, move the obstacle or soften the penalty.

Always-hold should get a child to the finish. Good releases should create visible passes. Keep fastest time and biggest air separate so a long jump can be delightful even when it costs the lead.

### Rhythm and competition

Try a repeated phrase of duck, clear, soar, settle. Let the terrain establish the beat. Sound can reinforce a good landing. A muted phone must reveal the same timing. With varying speeds, use landmarks for cues and trigger accents on contact. Avoid tying obstacles to a global song clock.

Start with parallel, noncolliding lanes. Seeing Papa tuck can teach the next action, and watching Gigi sail past after a bad release makes the cost obvious. Test whether this is enough interaction before introducing drafting or bumps. A rival should never hide the lip that Ansel needs to see.

## Course sketches

These are alternatives to discuss. The names, lengths, obstacles and number of shipped courses are provisional.

### One possible 30-second race

Times describe one reference run. Place objects by course distance so every racer meets the same hill. The starting portrait and results sit outside race time.

| Approximate time | What happens | What the player can discover |
| --- | --- | --- |
| 0–4 s | Open descent. Papa tucks first. A scarf snaps back when Ansel ducks | Holding closes the gap |
| 4–8 s | One low snow-covered beam with a clear runout | Staying small clears the beam |
| 8–13 s | Long, bright ramp over a shallow drift. Gigi demonstrates the release | Letting go can be useful |
| 13–18 s | Repeat the same ramp, without a new rule | Try again and compare distance |
| 18–24 s | Beam, clear snow, then a flagged lip | Switch posture after clearing the beam |
| 24–30 s | Final broad jump and an uninterrupted sprint across the line | A good landing can decide a close race |

**A useful counterexample.** Replace both beams with rolling hills and race the same opponents. If players still choose to tuck and release, the terrain has its own appeal. If the game becomes constant holding, tune the hills or lean into obstacle rhythm.

### Three ways to shape a hill

| Sketch | Repeated decision | Risk to test |
| --- | --- | --- |
| Rhythm run | A predictable series of low branches and jumps, then a variation | Does it feel like simply following prompts? |
| Rolling hills | Pump through dips and decide how long to float | Can a new player see why a landing worked? |
| Sprint with a passing opportunity | Use an early jump to carry speed toward a decisive second crest | Does a bad first jump make the outcome feel predetermined? |

### Candidate progression

| Hill | New idea | Evidence worth keeping it |
| --- | --- | --- |
| Backyard Hill | Feel drag and try a small free bounce | A player repeats the acceleration deliberately |
| Christmas Tree Farm | Duck under a low branch | The silhouette prompts a tuck without text |
| Bunny Hill | Launch from a forgiving ramp | The player tries to repeat a good release |
| Frozen Creek | Judge a longer jump | A short landing on snowy ice costs speed without stopping play |
| Grandpa's Woods | Combine a branch and a ramp | Even a slow rider has time to change posture |
| Toboggan Run | Choose between low and high flight | Different choices win on different crests |
| Snowman's Summit | Race an original snowman using familiar cues | The opponent supplies the challenge without surprise rules |

Start by comparing two short hills. Combine any that teach the same thing. Leave a simple path to the next hill after a finish. Try optional wins for cosmetic unlocks. Keep the base family available. No currencies, upgrades or required grinding.

## Family and race format

**First matchup** — Ansel in red with a yellow triangle, Papa in blue with a white moustache, Gigi in purple. Ansel keeps the middle lane even in last place. The player can race the same pair again. Shuffle opponents between races, keeping opponents fixed during each run.

| Mode | Reason to try it | Cost |
| --- | --- | --- |
| One random opponent | Clearest personal rivalry, larger characters | Less overtaking |
| Three fixed racers | Two comparisons and room to see the next obstacle | Close packs may overlap |
| Larger field with nearest rivals visible | More relatives participate | Continuity becomes harder. If tested, keep every competitor racing and show genuine passes |

Rank by distance along the course, never screen position, height or lane. Use the sled nose crossing a shared line and interpolate crossing time within the tick. Celebrate a tie if indistinguishable. Try a small place number and an edge portrait for distant rivals only if players lose track.

Rotate in Mama, Dada, DomDom and Mario. Distinguish them with hat, scarf, sled silhouette, reaction and optional family voice. Example AI tendencies to try include Papa taking consistent low lines and Gigi carrying speed out of landings. Let the family decide personalities. Give everyone the same capabilities. Additional relatives and a one-on-one snowman finale are optional.

**Race flow** — Open Quick Race, meet the pair, slide immediately, see a finish photo, then choose Again or Next Hill using large pictorial controls. Again retains the hill and opponents. Keep the finish celebration skippable. No mandatory podium wait.

**Human play** — First try handing the phone to the next player to race a recorded family ghost. This is asynchronous. For a live race, try two independent keyboard inputs on a shared screen with the third lane AI. Test a shared view against two views when the pack spreads. Later, a TV host could accept one hold/release stream per phone via a local room. Account for latency, lost releases, disconnects and rejoining before promising competitive online racing.

## Camera and art

The six storyboard shots show one possible broadcast of a race. Compare them in motion against a stable elevated side view. A child should be able to keep a finger down through a transition and still know when to let go.

| Shot | Camera intent | Constraint |
| --- | --- | --- |
| 1 · Meet the family | Close frontal lineup, faces and sleds visible | Move into play view before the first required decision |
| 2 · Descent | Elevated three-quarter side view, travel right | Keep Ansel near the first third of the screen with all three tracks legible |
| 3 · Duck | Lower toward profile to show clearance | Settle while there is still open snow before the beam |
| 4 · Ramp | Widen toward a rear quarter view | Preserve rightward travel. If the lip or landing disappears, stay side-on |
| 5 · Soar | Low broadside shot of the three arcs | Use only during committed flight. Leave headroom for the arrow and reveal the landing |
| 6 · Finish | Track a close pass, then hold a finish photo | Wait until the last control decision has passed before reframing |

**Continuity correction** — The illustrated finish swaps the apparent lane order of Papa and Ansel. Keep their physical lanes fixed. Show the overtake through forward distance. For the transition between the beam and ramp, test a gentle pullback first. Save a large camera swing for a long neutral stretch.

Draw a yellow downward triangle with a dark navy outline in screen space above Ansel's hat. Keep its size independent of zoom and its tip clear of the pompom. Reserve safe margins and check at the apex, under the beam and against the flags. The arrow stays visible above scenery. Fade an obstructing post or change framing if necessary.

Use chunky pixel characters, warm cabin lights, peach sky, cool blue snow shadows, deep fir silhouettes and sparse snow spray. Give tuck and upright poses radically different outlines. Distinguish hazards by shape as well as color. Use sound sparingly, keep mute available and offer a stable reduced-motion view.

## Engineering plan

### Choose the smallest renderer that passes the camera test

Prototype one track with a simple projected side view in TypeScript and Canvas or Phaser. Render the same recorded inputs in the fixed and moving views. Try a 3D terrain strip with directional sprites in Three.js or Babylon.js only if the desired rotations expose flat scenery or hide the landing. Choose one production renderer after comparing readability, art effort, download size and phone performance. Existing games can stay on their current implementations.

### Simulation and inputs

- Use TypeScript with a fixed 60 Hz starting tick and interpolated rendering. Increase tick frequency only if timing or collision tests show a need. Keep pace independent of the display refresh rate. Pause on backgrounding and clear held input on cancellation, lost focus or interrupted touches.
- Represent each rider by course distance, height, velocity, posture, contact and recovery state. Give each lane the same longitudinal elevation profile. A visual offset creates separation. The camera never changes an outcome.
- On snow, integrate gravity along the tangent, rolling resistance and speed-squared drag with a smaller drag coefficient when tucked. Separate contact from free flight. For natural takeoff check when maintaining contact would require the ground to pull downward. If tuck increases contact, model the extra force explicitly as an arcade assist. Lower drag alone does not keep a fast sled grounded.
- In flight, integrate gravity and drag. Sweep contacts between ticks to catch fast crossings. Project velocity along the landing slope and tune energy loss from normal impact. Limit launch assistance to once per crest. No infinite speed from repeated taps.
- Accept press and release edges from touch, keyboard, replay or AI via the same command stream. The first racing touch owns the gesture until it ends. Ignore secondary fingers. Keep restart and mute interactions out of the racing input stream.
- Store the seed, course revision, tuning revision, simulation version and ordered inputs by tick. Verify repeatability for each build. Save ghost positions as well if a future physics change would invalidate old input replays.

### Project layout and tools

Proposed location under `games/snow-race/`. Keep `sim/`, `courses/`, `controllers/`, `view/` and `tests/` local to this game until another installment uses them. Add a static entry point to the family launcher after acceptance. No need to replace the existing runner, Pumpkin Patch or planned games.

Use Vite for the browser build, Vitest for simulation tests and Playwright for browser flows. Start with typed tuning data and a development overlay for pause, step, replay, velocity, drag, contact, launch window and projected landing. Add property tests or Python parameter sweeps only for questions the simpler tests cannot resolve.

A course records its elevation samples or curves, physical distances, surface zones, obstacle dimensions, recoverable landing areas and optional camera cues. Check approach visibility at the fastest expected speed and recovery at the slowest. Author short courses by hand. If more variety is needed, compose verified pieces and check the entry speeds of each new join.

## How to balance it

**Separate competitive AI from predictions about people.** Rivals exist to create a good race. Simulated playtests answer narrow questions. Neither needs to imitate Ansel to find a broken hill.

1. Run coast-only, always-tuck, rhythmic tapping, cue-following and lookahead controllers over identical terrain. Compare finish time, missed clearances, landing speed, passes and recovery. A search controller can expose exploits. It cannot certify that a cue is clear.
2. Sweep release ticks at several arrival speeds. Plot which releases clear the drift and which reach the next action in control. Check that holding wins some stretches and releasing wins others. Save a replay of every failure that matters.
3. Give opponents limited visible lookahead, reaction delay, timing variation and different willingness to launch. Use the same physics and inputs as the player. Tune for recognizable differences. Avoid hidden changes to player speed or teleporting rivals.
4. Observe unprompted play, then demonstrate the gesture once. Separate a child who enjoys spraying snow from someone trying to win. Record omissions, held durations, release relative to visible cues, repeated attempts, device timing and outcomes. Keep optional raw recordings local and out of Git.
5. Compare variants in opposite orders across sessions. Hold out fresh hills or later sessions. A model earns a role in selecting designs only if it predicts meaningful differences better than a simple baseline. Report counts and uncertainty. One child's results describe that child. See the [validation protocol](README.md#decide-whether-to-trust-it).

### First playable checks

| Question | Evidence to collect |
| --- | --- |
| Does the gesture make sense? | After one demonstration, can players deliberately repeat a tuck and a launch? Watch without coaching first |
| Does skill matter? | Compare practiced times with constant holding. Inspect which terrain produced the gap and whether the same tactic always wins |
| Is losing still fun? | Watch whether a trailing player still tries a jump, enjoys a crash or requests a rematch. Ask what happened where appropriate |
| Does camera movement help? | Replay matched runs, then compare live attempts. Count lost-player moments, late tucks, obscured cues, false impressions of rank and missed releases |
| Does it work on phones? | Test a physical iPhone and a lower-powered Android in landscape. Check safe areas, accidental scroll, multitouch, muted audio, suspension, repeated retries and sustained frame timing |
| Is it responsive? | Provisional goals of 60 fps, p95 frame work below 12 ms, touch-to-visible response below 80 ms, first playable transfer below 5 MB compressed and retry below 0.5 s. Record device and network conditions before revising |

## Build order and decision points

| Step | Deliverable | Decide before expanding |
| --- | --- | --- |
| Design discussion | Pick two flight rules and the first terrain phrase | What should Ansel discover on his first run? |
| Mechanics sketch | One slope, beam, lip and drift. One rider, stable camera, identical replayable approaches | Which release feels intentional? Does the game need airborne control? |
| Family race | Add Papa and Gigi, persistent arrow and a finish. Compare one rival and two | Can players read position and feel a pass? |
| Camera test | Same simulation, fixed versus moving camera, reduced-motion fallback | Keep only shots that preserve timing and visibility |
| Small playable release candidate | Two contrasting hills, family art and sound, rematch and a human ghost | What makes the second hill worth learning? |
| Expansion | More rivals, hills and live play as justified by testing | Choose between a small polished race collection and a broader winter tournament |

**Next discussion.** On a tiny unmarked rise, should releasing send Ansel into the air? Should a great jump be the fastest play, the funniest play, or sometimes a costly indulgence? Which would be more satisfying to beat Papa with — one perfect leap or a series of small, better-timed moves?

Update this draft as those answers emerge. Keep rejected alternatives with the reason and link any measurements to the [experiment record](README.md#decision-record-for-each-experiment).
