# Ansel & Frosty's Bellywhopping (prototype)

A one-finger belly-slide race for a phone held sideways. Built from [the design draft](../../docs/game-design/snow-race.md). What was learned is in [the review](../../docs/game-design/snow-race-review.md).

Open `index.html`. There is no build step. It isn't on the home page yet.

## How to play

- **Tap** anywhere (or Space, Up, W or Enter): Uppah! Up you go, from anywhere on the snow.
- **Keep holding** to stay in the air longer. **Let go** to drop. A finger left down hops again on nearly every rise, only smaller.
- Hop on the way up a rise, sail over the top and land on the far side: that gives you speed.
- Hang on to clear the striped bars. At the orange flags, hop to reach the bridge or slide down to the icy brook.
- Never touching the screen still gets you to the finish.

You are the one with the gold ring and the yellow arrow.

After the line everyone slides on in the order they finished until you pick AGAIN (or press Enter) or the next hill. You can still hop. The buttons come up once you stop tapping, after 4 seconds at the latest. AGAIN is a rematch with the same rivals. P or Escape pauses, M mutes. The gear opens **Try it**: camera, light, waiting rivals, the coaching hand, half speed, letting the AI drive, and *Replay last run*, which reruns your exact inputs.

## Two games on trial

Nobody could tell what today's button was *for*. So there are two other answers, on the same snow with the same riders. Switch in **Try it**, or open `index.html?game=a` or `?game=b`. On the finish card the second button swaps to the other one.

- **Game A, heaps.** Press and you go up, over the snow heap in your way. Tap for a short one, hang on for a long one. Miss, and you plough through it.
- **Game B, wings.** Hold and you are heavy, and shoot down the hill. Let go on the way up: Uppah! This is the Tiny Wings idea.

Neither has bars, a bridge, belly flops, a speed bonus for landing, or rivals who wait. At the first rise the snowman shows how it's done and the other rival shows how it isn't. Rivals miss more when they lead and less when they trail, set so a beginner wins about as often in A as in B.

`versus` in `sim.js` asks all three the same questions. 200 races for each kind of player:

| | Today | A | B |
| --- | --- | --- | --- |
| Right move or none: metres apart after 1 s | 0.5 | 3.2 | 2.5 |
| The same after 2 s | 2.4 | 9.5 | 6.5 |
| Moments with the finger down when letting go shows within half a second | 41% | 41% | 96% |
| The same, on the snow only | 11% | 0% | 100% |
| A beginner wins | 31% | 29% | 29% |
| Someone practised wins | 63% | 98% | 97% |
| Tapping four times a second without looking wins | 1% | 1% | 17% |
| The luckiest blind rhythm against a beginner | 1.3 s quicker | 1.9 s slower | 2.5 s quicker |

Bots can say which rule shows and which rewards skill. They can't say which one is fun, or which one a child gets without being told. B's numbers were searched for; A's were mostly set by hand.

## The poses

| When | What you see |
| --- | --- |
| Sliding | a small smile; a grin once moving |
| Really fast | chin down, arms back |
| Uppah, hanging on, coming down | arms up, arms wide, nose first |
| Landing, belly flop, stuck in a heap | eyes shut, face in the snow, pulling along by the arms |
| Somebody is catching up | Ansel looks back worried; the grown-ups look back and tease |
| A rival waits for you, or passes you | looks back, waves with two drawings, points, grins |
| Winning | up on the knees, arms in the air |

The look-back poses are drawings of their own, with the head really turned round.

## Files

- `rules.js`: the whole race. Fixed 60 Hz, seeded, no drawing. Hills, physics, rivals and every tuning number (`TUNE`, `HILLS`).
- `game.js`: drawing, sound, input. It can't change a result.
- `art/riders/`: Ansel, Papa and Gigi as sprites, one file for each pose, one picture pixel for each game pixel. Open one in any pixel editor.
- `pack_riders.py`: packs those files into `riders.js`. Run it after changing one.
- `sprites.js`: picks the sprite for what a rider is doing and tips it to the slope. Nothing is bent, stretched or squashed.
- `make_sprites.py`: turns a sheet of big pose drawings into sprite files, for the next rider.
- `rig.js`: the older way, now only for the snowman. His mockup drawing is taken apart into body, head, scarf and pom-pom, gets two twig arms, and is posed by springs.
- `sim.js`: players that race on `rules.js` and a score for how the hill plays. Run `node games/snow-race/sim.js`, or open `lab.html` if you don't have Node.
- `film.js`: film strips for looking at motion. Open `index.html?film` and run `SnowFilm.strip(0, 46)` in the console.
- `make_art.py`: cuts the first drawings of the riders and the cabin out of the mockups in `art/source/` and writes `art/sheet.png` and `art.js`. Only the snowman and cabin are still used. Standard library only. It takes under a minute. Snow, trees, mountains and sky are painted in code.

## The self-play loop

1. **Play.** Eleven players race: a planner, sharp, practised, learner, beginner, and people who tap, hold or do nothing.
2. **Score.** `card` in `sim.js` turns "does this play well?" into 28 numbers, each with a range it should fall in. The first one is *does a press do anything you can see?*
3. **Change.** `search` tries new tuning numbers and keeps what scores better.
4. **Look.** Film strips, because a number can't find a silly face.
5. **Check.** `checks` in the lab has to pass: same seed gives the same race, a press lifts you from every quarter metre of snow, ice and bridge, both ways through each fork can be reached, never touching still finishes.

## Tuning

| | Value |
| --- | --- |
| Hill length | 203 m and 213 m: about 23 and 26 s ridden well, 33 s never touching |
| Height after a press | 0.5 m at a tenth of a second, 1.0 m at a quarter |
| Time in the air | about 0.6 s for a tap, 0.9 s for a hold |
| Best moment to press | about a third of the way up a rise. Anywhere on the way up helps if you let go in time |
| A press just before landing that still counts | 0.12 s |
| Hitting a bar | keep 80% of your speed |
| Finger left down | a hop 60% as strong, 30% of the way up each rise |
| Rivals wait | when more than 7 m ahead (the far one, 11 m), until you nearly catch up, but not in the last 60 m. You have to hop to get past |

## Not built

A recorded ghost to race against, two players, Mama, Dada, DomDom and Mario, more than two hills, a proper finish photo, and family voices.

Not yet tried on a physical phone, or by a child.
