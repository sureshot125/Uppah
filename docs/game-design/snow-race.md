# Uppah! · The Great Snow Race

Working title · Design review draft · 23 December 2026

**Belly-whopping down a snowy hill.** Everyone slides headfirst on their belly, arms out, boots trailing. The snowman races alongside Ansel from the start. Hold to flatten out under branches. Let go on a rise to soar and gain ground.

[Gameplay decisions](#what-does-letting-go-do) · [Course sketches](#course-sketches) · [Hybrid fork](#hybrid-fork) · [Sunset](#sunset-cycle) · [Art production](#art-direction-and-production) · [Camera](#camera-and-art) · [Engineering](#engineering-plan) · [Playtesting](#how-to-balance-it) · [Research and experiment template](README.md#reading-shelf)

## Where the design stands

| Status | Scope |
| --- | --- |
| Keep | Browser first, landscape phone, one touch anywhere. Hold to duck and reduce drag. Release to rise and soar. No steering, directional keys, separate jump button or required reading. Short races, familiar family rivals, a yellow player arrow, successive hills that teach skills. |
| Start by testing | Ansel between an original snowman and a rotating relative. Same terrain in three lanes. A clean flight beats sliding over ordinary snow. A timed launch can take a higher path. |
| Open for discussion | How generous the release window feels, how often to offer two routes, whether a choice reads at speed, number of opponents, camera movement, progression and human multiplayer. |
| Later possibilities | More relatives, championship, TV play with phones and other winter events. |

The earlier runner and Pumpkin Patch supply the family identity, expressive reactions and immediate touch feedback. Avoid the wait between actions that fetching and setup can introduce. The Leaf Piles example in the research guide illustrates an experiment. This document is the current belly-whopping proposal.

## What does letting go do?

**Hold low. Release to fly.** Try a forgiving release window across the upslope of each obvious snow curl. The terrain supplies the jump. Timing determines whether Ansel takes it.

| Situation | Hold | Release |
| --- | --- | --- |
| Ordinary snow | Chin down, arms streamlined, less drag | Head up, more drag, no jump on flat snow |
| Low pine bough | Slip underneath | Brush off a puff of snow and lose a little speed |
| Snow curl | Follow the snow into the lower path | Lift off into a fast shallow arc |
| Flight | Prepare to tuck on landing | Coast through the same arc |

Land automatically. A press during flight prepares the next tuck. No steering, dive command, power gauge, double jump or midair correction. An early release near the lip gets a small grace window. Holding through every jump should still finish the race.

**Why ever stay low?** The air is faster across an open stretch. A branch in the flight path can make the low route faster over the whole section. Show the consequence before the player commits.

### One fork to try

A snow curl sits beside a stand of pines. Letting go sails over a drift onto a raised snow shelf. Holding slips beneath the shelf along a frozen brook. Both routes rejoin in view before the next obstacle. The same choice exists in each racer's lane. There is no sideways switch.

- First encounter — clear sky above, ordinary snow below. A clean jump clearly pulls ahead.
- Second encounter — the same curl, with a low pine limb across the upper arc and a clear ribbon of ice below. A player who reads ahead can stay tucked and pass a rival who jumps.
- Optional later variation — the upper shelf offers another launch. The brook gives a reliable slide under a branch. Test whether both routes attract repeat attempts.

Start with just a jump over a dip and a glide through it. Add the physical shelf only if players can distinguish the routes at phone size. Keep soft branches forgiving. Never hide the decisive branch behind scenery, spring it after takeoff or ask for an impossible midair correction. If the snowman chooses differently, aim to keep both racers visible through the merge. Test the [hybrid fork](#hybrid-fork) after the basic high and low paths read clearly.

### Rhythm and competition

Try a repeated phrase of duck, clear, soar, settle. Let the terrain establish the beat. Sound can reinforce a good landing. A muted phone must reveal the same timing. With varying speeds, use landmarks for cues and trigger accents on contact. Avoid tying obstacles to a global song clock.

Start with parallel, noncolliding lanes. Let the snowman demonstrate a tuck or soar, then give Ansel a chance to pass him. Keep rivals clear of the upcoming cue.

## Course sketches

These are alternatives to discuss. The names, lengths, obstacles and number of shipped courses are provisional.

### One possible 30-second race

Times describe one reference run. Place objects by course distance so every racer meets the same hill. The starting portrait and results sit outside race time.

| Approximate time | What happens | What the player can discover |
| --- | --- | --- |
| 0–4 s | Open descent. The snowman flattens out first | Holding closes the gap |
| 4–8 s | One snow-laden pine bough | Staying small clears the branch |
| 8–13 s | Long, bright ramp over a shallow drift. The snowman launches | Flight is faster |
| 13–18 s | Repeat the same ramp, without a new rule | Try again and compare distance |
| 18–24 s | Branch, clear snow, then a flagged lip | Switch posture after clearing the branch |
| 24–30 s | Final broad jump and an uninterrupted sprint across the line | A good landing can decide a close race |

Save the first high/low choice for a second hill. Compare a simple dip with a visible two-level fork before building a full course around it.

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
| Snowman's Summit | Rematch the snowman using familiar cues | The opponent supplies the challenge without surprise rules |

Start by comparing two short hills. Combine any that teach the same thing. Leave a simple path to the next hill after a finish. Try optional wins for cosmetic unlocks. Keep the base family available. No currencies, upgrades or required grinding.

## Family and race format

**First matchup** — Ansel in red under a yellow arrow, an original snowman with a teal wool cap and striped scarf, and Papa in blue or Gigi in purple. Everyone belly-slides, including the snowman. Give him a visible squash when he ducks. Ansel keeps the middle lane even in last place. Rotate the family slot between races. The earlier seated race storyboard remains a camera study only.

| Mode | Reason to try it | Cost |
| --- | --- | --- |
| One random opponent | Clearest personal rivalry, larger characters | Less overtaking |
| Three fixed racers | Two comparisons and room to see the next obstacle | Close packs may overlap |
| Larger field with nearest rivals visible | More relatives participate | Continuity becomes harder. If tested, keep every competitor racing and show genuine passes |

Rank by distance along a shared downhill axis, excluding extra vertical travel. Use the same leading contact reference for every competitor across a shared finish plane. Interpolate crossing time within the tick. Celebrate a tie if indistinguishable.

Rotate in Mama, Dada, DomDom and Mario. Distinguish them with hat, scarf, silhouette, reaction and optional family voice. Example AI tendencies to try include Papa taking consistent low lines and Gigi carrying speed out of landings. Let the family decide personalities. Give everyone the same capabilities. Additional relatives and a one-on-one snowman finale are optional.

**Race flow** — Open Quick Race, meet the pair, slide immediately, see a finish photo, then choose Again or Next Hill using large pictorial controls. Again retains the hill and opponents. Keep the finish celebration skippable. No mandatory podium wait.

**Human play** — First try handing the phone to the next player to race a recorded family ghost. This is asynchronous. For a live race, try two independent keyboard inputs on a shared screen with the third lane AI. Test a shared view against two views when the pack spreads. Later, a TV host could accept one hold/release stream per phone via a local room. Account for latency, lost releases, disconnects and rejoining before promising competitive online racing.

## Camera and art

The six storyboard shots show one possible broadcast of a race. Compare them in motion against a stable elevated side view. A child should be able to keep a finger down through a transition and still know when to let go.

| Shot | Camera intent | Constraint |
| --- | --- | --- |
| 1 · Meet the family | Close frontal lineup, faces and outstretched mittens visible | Move into play view before the first required decision |
| 2 · Descent | Elevated three-quarter side view, travel right | Keep Ansel near the first third of the screen with all three tracks legible |
| 3 · Duck | Lower toward profile to show clearance | Settle while there is still open snow before the branch |
| 4 · Ramp | Widen toward a rear quarter view | Preserve rightward travel. If the lip or landing disappears, stay side-on |
| 5 · Soar | Low broadside shot of the three arcs | Use only during committed flight. Leave headroom for the arrow and reveal the landing |
| 6 · Finish | Track a close pass, then hold a finish photo | Wait until the last control decision has passed before reframing |

**Continuity correction** — The illustrated finish swaps the apparent lane order of Papa and Ansel. Keep their physical lanes fixed. Show the overtake through forward distance. For the transition between the branch and ramp, test a gentle pullback first. Save a large camera swing for a long neutral stretch.

Draw a yellow downward triangle with a dark navy outline in screen space above Ansel's hat. Keep its size independent of zoom and its tip clear of the pompom. Reserve safe margins and check at the apex, under the branch and against the flags. The arrow stays visible above scenery. Fade an obstructing post or change framing if necessary.

Use chunky pixel characters, warm cabin lights, peach sky, cool blue snow shadows, deep fir silhouettes and sparse snow spray. Give tuck and upright poses radically different outlines. Distinguish hazards by shape as well as color. Use sound sparingly, keep mute available and offer a stable reduced-motion view.

### Hybrid fork

**Frozen Brook** is the first proposed hybrid section. The player makes a vertical choice at a flagged lip. The camera then reveals where the two trails go. There is no steering prompt, second input or lateral choice.

Picture Ansel releasing just as Papa stays low. Ansel clears the timber edge while Papa skims the ice underneath. As the snowman follows Ansel into the air, the camera rises just enough to reveal the raised trail bending behind a small island of pines. Papa's brook curves along the near side. Through gaps in the trees we see him gaining. The shelf eases downhill, both trails straighten and the three racers burst into the same clearing. Their noses passing a single line of blue shadow tell us who gained ground.

This sequence replaces shots 4 and 5 on a fork. Keep the original low flight shot for an open jump. Try one fork in a 30-second race. The following times describe a six-second reference passage at cruising speed. Trigger poses by Ansel's progress, including when he takes the brook.

| Reference time | Course and player action | Continuous camera movement |
| --- | --- | --- |
| −1.5 to 0 s · Read | Show the orange lip, white landing shelf and uninterrupted blue ice below in the same frame. Hold for ice, release for the shelf. | Ease out before the choice. Settle near profile, about 15° above horizontal. Keep Ansel near 35% of screen width. Lock rotation and scale throughout the release window. |
| 0–0.7 s · Commit | From the lip, show the actual arc or the slide under the timber edge. Both entries stay open to view. | Track right in profile. Leave room overhead for the yellow triangle. Keep the ice visible below the jump. Wait for clearance of the bridge edge before raising the camera. |
| 0.7–1.7 s · Reveal | The shelf bends away as the brook bends toward the viewer. Snow tracks and ice reflections connect each entrance to its exit. | Rise smoothly toward 35–40° elevation and widen about 15%. Start with no yaw. Try up to 10° toward the rear only if the bend needs it. Maintain rightward travel and keep the arrow steady laterally. |
| 1.7–3.1 s · Separate | The paths skirt opposite sides of a short pine island. The snowman can take either path. | Hold the wide oblique view. The far trail stays above the near one on screen. Show both racers' trails ahead of the trees. Leave this stretch free of required timing inputs. |
| 3.1–4.0 s · Converge | Let the player see both exits pointing into the same clearing before the trails touch. The high trail descends gently to meet the ice. | Center the view slightly ahead toward the reunion. Ease yaw back to zero first. Retain width until both exit lanes are distinguishable. Avoid a cut, a whip pan or a snap to the leader. |
| 4.0–4.5 s · Compare | The brook becomes packed snow. Racers return to their own parallel tracks and cross a common shadow. | Ease down to the usual 25° view and restore normal scale. Give the pass a clear beat. Hold a stable view for at least one familiar reaction window before another branch or ramp. |

#### Rules for the fork

- **Low route.** Follow the same camera beats with vertical framing biased toward Ansel. Keep the brook open in cutaway until he emerges. Fade only foreground timber and decorative boughs obscuring him. Never fade a playable branch. Avoid any roof that hides his arrow or body.
- **Race position.** Follow Ansel even if Papa is first. With a tight pack, keep all three visible. If everyone picks one path, use less pullback. If a rival falls outside a readable frame, show a small edge portrait rather than shrinking Ansel. Never delay the return to normal framing for a straggler.
- **Fairness.** Each route has a physical length and a smooth ground profile. Advance by actual distance traveled along it, then map to common downhill progress for ranking and camera cues. Preserve entry speed, lane identity and forward motion at the join. Test simultaneous arrivals without collisions or lane swaps. Show a shared shadow only where the tracks are parallel.
- **One-finger clarity.** On the introductory fork, give the clean jump a small lead over ordinary sliding. On a later hill, reveal an upper bough or a long fast ice patch before the lip. Check whether a player can predict the better route before committing. No surprise penalties behind the pines.
- **Motion control.** Author pitch, yaw, framing and scale at course landmarks. Ease between them with smooth starts and stops. Follow a filtered ground reference rather than chasing every bounce. Reduce camera travel when the fastest approach leaves too little time. The stable-camera option uses a fixed oblique view, open-sided shelf and sparse island throughout.
- **Acceptance test.** Replay all eight high/low combinations for the three racers, then a close pass, slow recovery and a runaway leader. Review the smallest landscape viewport. Check for clipping, false overtakes, hidden entrances and lost arrows. In fresh playtests, ask which way a release will go and watch for attempted swipes. Compare with a fixed-camera vertical fork. If the bend implies steering, simplify the bend first.

### Sunset cycle

**One descent from late afternoon to blue hour.** This is a proposed visual rhythm for a short race. The sun marks the journey and never ends the run. Everyone reaches the village, including a slow player. Compare it with a constant afternoon replay before committing to the pace.

| Course progress | Sky and distance | Snow and foreground |
| --- | --- | --- |
| 0–25% · Late afternoon | Pale apricot horizon, clear blue overhead, sun above a ridge | Cool white snow, short blue shadows. Show the color of each surface clearly |
| 25–55% · Golden hour | Sun moves toward the ridge, peaks turn peach, distant valley softens | Warm light on snow lips, longer periwinkle shadows, cool ice remains distinct |
| 55–80% · Sunset | Rose band behind violet mountains, sun slips behind the ridge | First amber windows appear. Thin warm edges on hats, a cool outline on the snowman |
| 80–100% · Blue hour | Indigo sky and the first stars above the village | Lanterns along the finish, blue snow with bright highlights, warm faces in the finish photo |

- Sample a smooth palette curve using Ansel's shared downhill progress. Both routes reach identical light at the merge. Pause with the race. Freeze the finish palette through results, reset behind the next lineup and use the same progression for replay. Do not connect lighting to speed, drag or AI.
- Place the sunset behind the far ridge on an open stretch. Keep the sun away from the arrow, flags and takeoff silhouette. Flatten the lighting curve through the fork and ducking windows, spreading changes across open snow. Avoid sudden exposure changes when camera elevation changes.
- Keep gameplay colors stable. Snow stays the brightest broad surface, ice has long cyan streaks, powder has scalloped mounds, branches have a heavy underside and takeoffs have a distinct lip plus orange flags. Keep the yellow arrow and navy border outside all lighting passes. Give the white snowman a deep teal contour and a contact shadow. Protect faces and red/blue/teal identity colors.
- If the full cycle feels rushed, test one lighting period per successive hill with only a gentle shift in each run. Keep a fixed-light option for comparison.

### Art direction and production

**Start with a small playable art sample.** Use the belly-whopping bridge mockup for posture and side readability, the pine-island mockup for route separation, and the earlier family storyboard for expressions and camera staging. Retire the seated sled poses. Aim for a moving winter picture book with chunky, clean pixel silhouettes. Use the family references to check likeness before drawing the rest of the roster.

1. **Prove one phone frame.** Block out a common playable area around 480 × 240 art pixels, allowing extra scenery for different phone shapes. Try a prone rider about 48 pixels long. At the widest fork view, check the faces, arrow, flag, pine limb and ice at actual phone size. Adjust the art grid before expanding production.
2. **Draw the riders by hand.** Use layered pixel source files with shared contact and arrow anchors. Start with profile, front three-quarter and rear three-quarter poses for Ansel, Papa and the snowman. Animate glide, chin-down tuck, spring, flight, landing squash, powder surprise and finish. Make tuck legible from silhouette alone. Use scarf lift, trailing boots and a compressing snowball to communicate speed. Swap directional frames at tested angles and avoid flipping a rider during a pass.
3. **Build reusable scenery.** Paint a sky gradient, mountain ridges, cabin groups, distant woods, playable surfaces and sparse foreground on separate layers. Reuse modular timber, pine, snow-cap and ice tiles. Keep the skyline quiet behind the action. Trail marks and grounded shadows should show the gap between a flying racer and the snow.
4. **Reuse the existing workflow selectively.** [Pumpkin Patch artwork](../../games/pumpkin-patch/make_art.py) uses a low-resolution grid, selective outline, stepped shading and nearest-neighbor scaling. Use that approach for reproducible terrain variations and atlas export. Keep editable sources, palette names, pivot data and a fixed decoration seed. Pack native-resolution frames with padded edges. Avoid storing enlarged copies for every light state.
5. **Light by layer.** [Pumpkin Patch dusk](../../games/pumpkin-patch/game.js) warms and dims the world beneath the interface. For this race, interpolate sky stops and a few named color ramps for distance, trees, snow and accents separately. Try inexpensive layer tints or cached palette variants before custom shaders. Use painted shadows, window sprites and sparse snow puffs. Avoid full-scene blur, dynamic shadow maps and expensive lighting until profiling justifies them.
6. **Keep pixels stable during movement.** Compare a projected 2D camera with a simple 3D terrain strip if the overlap fails. Keep characters as authored directional sprites. Use nearest sampling, stable sprite anchors, conservative zoom and a separate screen-space arrow. Check slow pans for shimmering outlines, sliding shadows and sprite pops. Reduce particles and distant detail before shrinking racers or losing input responsiveness.

**Art review before expanding the roster.** Capture approach, split and merge at all four light states on the same replay. Compare the 12 frames at phone size, in grayscale and with the sound off. Then play through at full speed. Can someone find Ansel, identify the launch and duck cues, distinguish ice from powder and call the leader after the merge? If a cue is lost, change its shape or contrast before adding UI.

## Engineering plan

### Choose the smallest renderer that passes the camera test

Prototype one track with a simple projected side view in TypeScript and Canvas or Phaser. Render the same recorded inputs in the fixed and moving views. Try a 3D terrain strip with directional sprites in Three.js or Babylon.js only if the desired rotations expose flat scenery or hide the landing. Choose one production renderer after comparing readability, art effort, download size and phone performance. Existing games can stay on their current implementations.

### Simulation and inputs

- Use TypeScript with a fixed 60 Hz starting tick and interpolated rendering. Increase tick frequency only if timing or collision tests show a need. Keep pace independent of the display refresh rate. Pause on backgrounding and clear held input on cancellation, lost focus or interrupted touches.
- Represent each rider by course distance, height, velocity, posture, contact and recovery state. Give each lane access to the same route profiles. A visual offset creates separation. The camera never changes an outcome.
- On snow, integrate gravity along the tangent, sliding resistance and speed-squared drag with a smaller drag coefficient when tucked. At a curl, use a forgiving release to launch. Keep a held racer on the lower contour as an explicit arcade rule.
- Preserve forward speed on launch and add modest upward velocity. Remove snow resistance while airborne. Verify a clean jump reaches the merge sooner than a tucked slide from identical entry speed across ordinary snow. If necessary tune horizontal speed explicitly. Sweep contacts, limit launch to once per crest and test repeated tapping.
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
| Design discussion | Compare a dip with a two-level fork | Can the player tell which route is clear before deciding? |
| Mechanics sketch | One belly slide, branch, curl and drift, stable camera | Does a release feel intentional and earn a visible lead? |
| Family race | Snowman, rotating relative, persistent arrow and finish | Can players read position and feel a pass? |
| Camera test | Same simulation, fixed versus moving camera, reduced-motion fallback | Keep only shots that preserve timing and visibility |
| Fork and sunset review | Frozen Brook, three racers, four palette keys, fixed-view comparison | Can players identify the routes, follow Ansel and see the pass at dusk? |
| Small playable release candidate | Two contrasting hills, family art and sound, rematch and a human ghost | What makes the second hill worth learning? |
| Expansion | More rivals, hills and live play as justified by testing | Choose between a small polished race collection and a broader winter tournament |

**Next discussion.** Is deciding whether to take the air interesting enough with a simple dip, or does seeing another racer disappear underneath and emerge ahead make a two-level course worth building?

Update this draft as those answers emerge. Keep rejected alternatives with the reason and link any measurements to the [experiment record](README.md#decision-record-for-each-experiment).
