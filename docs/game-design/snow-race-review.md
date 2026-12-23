# The Great Snow Race: game review

23 December 2026. Second version. Reviews [the draft](snow-race.md) and the playable prototype in [`games/snow-race/`](../../games/snow-race/README.md).

**Verdict.** The first version broke the one promise every Uppah game makes: press, and up you go. Pressing did nothing you could see. The second version is built around that press. It now works in simulation and in pictures. No child has played it and it has not run on a real phone, so whether it is *fun* is still open.

## What was wrong, and what changed

| Playing the first version | Cause | Now |
| --- | --- | --- |
| Pressing seems to do nothing | Holding made Ansel tuck. From open snow a press lifted him 0.00 m and changed his speed by 0.04 m/s | A press is an uppah, from anywhere on the snow: 0.5 m up after a tenth of a second, 1.0 m after a quarter |
| No difference between tap and hold | The hold was the rule, and it was invisible | A tap flies about 0.6 s, a hold about 0.9 s, and letting go drops you. A hold clears the striped bars. A tap clears them only if you press late. A finger left down hops again, smaller, on nearly every rise, and hits them |
| It doesn't feel like the other games | No shout, no bubble, no jump | The runner's "Uppah!" voice and bubble, arms thrown up, a burst of snow |
| Ansel flattens | The tuck was the glide drawing squashed | Riders are posed by joints. Nothing is ever squashed |
| Arms look wrong | One flat drawing has no far arm or shoulder to turn | Both arms are redrawn with shoulder, elbow and mitten |
| It judders after the finish | Rider and camera were each rounded to whole pixels, so he flickered between two columns. Riders also braked to a stop at different moments | Placed against the camera's true position. Nobody stops: they slide on in finishing order, in a loop, until you choose |
| Striped bars punish the natural move | The rule was "hold to duck", the opposite of every other obstacle | The bar is knee high and stands just past the top of a rise. Hop and hang on, and you sail over it |

## The rule now

**Press: up. Hold: stay up. Let go: come down.** Leave the finger down and he hops again by himself on nearly every rise, only smaller.

Timing is the game. Hop on the way up a rise, clear the top, land along the far side, and you gain speed. Pressing again in mid-air flaps his arms. Held, it lets him hang a little longer, but it never lifts him again and that hop earns no speed, so drumming on the screen is fun but not fast.

| Always pressing at this share of the way up | 5% | 20% | 35% | 50% | 65% | 80% | 95% | Never |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Backyard Hill, seconds | 25.1 | 23.1 | **22.0** | 23.0 | 23.4 | 24.0 | 25.9 | 33.3 |
| Frozen Brook, seconds | 27.7 | 27.5 | **25.2** | 25.4 | 26.0 | 27.4 | 30.2 | 33.7 |

Press anywhere on the way up and let go in time, and you beat not pressing by a lot. A press near the top that is held all the way down gains little, and on Frozen Brook nothing. The best spot is about a third of the way up, *before* the top. There is no cliff to fall off.

Four more rules came out of the review:

- **Rivals wait, but you have to hop to get past them.** Before this, a child who did nothing was handed the lead and then lost it near the end, every race.
- **A belly flop needs a big flight.** Ordinary tapping used to end in up to six of them.
- **Landing on the bridge always gets the stars.** It is the jump that hill is built around, and it used to count for nothing.
- **The finish line is on the last big slope,** so a race ends with a big jump and a short slide to the line.

## What two more rounds of testing found

AI testers played, looked at and tried to break the second version, then the fixed one. The ones that mattered, all fixed:

- **A press could still do nothing.** On Frozen Brook, pressing on the climb out of the brook shouted "Uppah!" and left Ansel flat, because the bridge above caught him on the way up. There is now a check that presses at every quarter metre of both hills, slow and fast, tap and hold: 11,730 presses, none ignored.
- **You could lose track of who you are.** The yellow arrow hung over the rival behind Ansel. He now has a gold ring on the snow, and the arrow thins out when it is over someone else's face.
- **Winning looked like losing.** The winner now cheers for ten seconds with stars overhead. Second place gets one cheer.
- **Landing too early gave no reason.** He now ploughs into the next rise and gets a faceful of snow.
- **The last taps of a race could skip the finish.** AGAIN and NEXT now come up once the tapping stops, after 4 seconds at the latest. My first fix hid the buttons but let them swallow presses for a second, so the press did nothing again. Until they appear, a press there is now a hop like anywhere else.
- **AGAIN swapped the family rival.** The draft says it keeps the opponents, so now it is a rematch. The next hill brings the other one.
- **Two waiting rivals sat in one heap,** then shot off. They now wait apart and get going gradually.

## What the bots say

120 family races each, two rivals with human-like timing error. To get the same table, run `SnowSim.SECTIONS.family(120)` in the lab. Another set of races can differ by several points.

| Player | Backyard Hill: 1st / 2nd / 3rd | Frozen Brook: 1st / 2nd / 3rd |
| --- | --- | --- |
| Never touches | 0 / 0 / 100% | 0 / 0 / 100% |
| Leaves the finger down | 1 / 22 / 78% | 26 / 49 / 25% |
| Taps once a second, not looking | 0 / 23 / 78% | 0 / 11 / 89% |
| Drums, 3 taps a second | 1 / 13 / 86% | 0 / 2 / 98% |
| Drums, 6 taps a second | 0 / 8 / 92% | 16 / 52 / 33% |
| Beginner | 30 / 33 / 38% | 37 / 33 / 30% |
| Learner | 37 / 46 / 18% | 38 / 54 / 8% |
| Practised | 59 / 39 / 2% | 66 / 33 / 2% |
| Sharp | 71 / 28 / 1% | 73 / 27 / 0% |

**The rule can be discovered.** Five bots that were never told it had only slopes, bars, their height and how fast they were falling to go on. After 12 races all five beat "never touching" on both hills. After about 90 their best runs were, on average, within 0.2 s of a planner that searches ahead.

**What this can't show.** Bots find dead choices and exploits. They can't tell whether a cue is clear to a small child or whether anyone laughs.

## What is still weak

In the order I would fix them:

1. **There is nothing to want in the middle of a race.** An arc of ballballs over the lower half of each rise would show where to press and give a reason to hold. Collected, never spent.
2. **Losing isn't funny yet.** Last place should get the best joke: a face-plant into a snowbank, or the snowman's head rolling off. He has to pop back out, because everyone keeps sliding.
3. **Frozen Brook rewards the wrong things for the youngest players.** Tapping once a second gains only 0.6 s there over doing nothing (about 2 s on Backyard Hill), while just leaving the finger down wins about one race in four and drumming six times a second about one in six.
4. **Rivals don't adapt.** A practised player wins about two races in three, and more as they get better. Rivals could pay more attention as you improve.
5. **There are about 3 seconds with nothing to do** while crossing each bridge or brook. The first ballballs should go there.

## Better animation: one recommendation

**Redraw each pose as a whole picture, from one approved master picture per rider and a pose guide. Then the game swaps pictures.** It is the method I found most often from people with this problem. They stopped bending one flat drawing, because the hidden arm was never drawn.

- **Tool to try first:** Google's Nano Banana 3 through the paid API. About $0.034 a picture, usually with $5 paid up front ([prices](https://aistudio.google.com/docs/pricing), seen 23 December 2026). All four riders would come to roughly $10 with retries. The same page says paid API content isn't used to improve Google's products. The free Gemini app may use what you upload, so don't use it for these.
- **The guide already exists.** `rig.js` can pose any rider with both arms in the right place, so it can print the guides.
- **Test before committing:** one rider, two hard poses (arms thrown up, arms swept back). I found no published test with characters lying on their bellies, and arms are the known weak spot.
- **If that fails:** build four simple 3D figures in Blender and photograph them small. [Dead Cells did this](https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-) with characters about 50 pixels tall. It is free, nothing leaves the computer and the arms can't be wrong, but it may look less like the mockups.
- **Vizcom isn't the tool.** It turns product sketches into renders and 3D models. Its gaming page mentions no sprites or poses.

The jointed riders in the prototype are good enough to playtest with. New art can wait until the game is worth it.

## Conflicts with the draft

The draft has not been edited. If you agree with this version, these are the main lines that need to change:

1. **"Hold to duck… Release to rise and soar"**, in the Keep table, is now the opposite. So is "Hold for ice, release for the shelf".
2. **Ansel in the middle lane.** He is in the front lane, so nobody can cover him.
3. **Low branches and bars to duck.** They are hurdles.
4. **"The first racing touch owns the gesture."** The newest finger counts, so a thumb resting on the glass never blocks a press.

Still true to the draft: browser first, landscape phone, one touch anywhere, no steering, short races, family rivals, the yellow arrow, hills that teach one after another, and a finish for a child who never lets go or never touches.

## First playtest

Hand over the phone and say nothing. Three questions, in this order:

1. Does the first press get a reaction?
2. After two races, does the player press on the way up a rise on purpose?
3. Do they ask for another race after coming third?

If the first is no, stop: nothing else matters. If the second is no, add the ballballs before touching the physics. If the third is no, work on losing.
