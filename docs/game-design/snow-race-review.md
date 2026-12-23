# The Great Snow Race: review of the draft

23 December 2026. Reviews [snow-race.md](snow-race.md) against a playable prototype in [`games/snow-race/`](../../games/snow-race/README.md).

**Verdict.** The core is right: one finger, belly slides, no steering, family rivals, sunset as distance. The draft's rules don't yet deliver its main promise, though. As written, a child who presses once and never lets go wins every family race. That is fixable by changing what is in the dips. The prototype does it, and you can switch back to the draft's version in the "Try it" panel to feel the difference.

**What this evidence is.** Bots racing on the game's own rules, plus screenshots at phone sizes. It can find dead choices and exploits. It can't say whether a cue is clear to a small child or whether the race is fun. Nobody has playtested it, and it has not run on a physical phone.

## What the numbers say

60 family races per row, same seeds, two rivals with human-like timing error.

| Player | Backyard Hill wins, draft rules | Backyard Hill wins, prototype | Frozen Brook wins, draft rules | Frozen Brook wins, prototype |
| --- | --- | --- | --- | --- |
| Holds the whole way | **100%** | 0% | **100%** | 5% |
| Learner (250 ms timing error) | 60% | 15% | 22% | 15% |
| Practised (90 ms) | 42% | 92% | 63% | 88% |
| Sharp (40 ms) | 33% | 95% | 93% | 100% |
| Never touches | 0% | 0% | 0% | 0% |

"Draft rules" means modest spring, no snow friction in the air, plain snow in the dips and no hidden speed push. On Backyard Hill they punish skill: the better you time your releases, the more often you lose to someone who just holds.

## The critiques that change the design

### 1. "The air is faster" is not true yet, and it can't be left to tuning

Entering at 8 m/s, flying a dip loses 1.5 body lengths to sliding through it, and flying the clear fork loses 3.4. Lifting your head costs speed, going up costs speed, and the tuck is already the fastest thing in the game.

The draft's fallback is to "tune horizontal speed explicitly". A 20% invisible push does make the dip pay (+0.6), but the fork still loses (−0.5), and the player can't see why they won.

**Do this instead: put the reason in the dip, where it can be seen.** Deep soft drift is slow, so fly over it. Blue ice is fast, so stay down.

| Same entry speed, gain from flying | Draft | Prototype |
| --- | --- | --- |
| Dip | −1.5 lengths | **+1.6** over a drift |
| Fork, clear sky | −3.4 | **+3.0** over a drift |
| Fork, ice below | −4.3 | **−3.2** |

One rule covers every lip: *white and lumpy, fly. Blue and shiny, stay down.* The best line becomes fly, fly, fly, fly on hill one and fly, stay, stay, fly on hill two.

### 2. That also answers your "Next discussion"

**A simple dip is enough for the decision. The two-level fork earns its place as spectacle.** The choice comes from the surface, not from the shelf. What the fork adds is watching Papa vanish underneath and come out ahead, which is worth having once per hill.

The fork becomes a richer decision only when speed matters. In the prototype the shelf pays above about 6.5 m/s and costs 5.5 lengths at 5.5 m/s. So arriving slowly, after a brush and a late tuck, changes the right answer. Without that, a flagged fork is only sign reading.

### 3. The release window needs to fail softly

The draft launches only if you let go on the ramp. Let go 0.8 s early and nothing happens: Ansel slides through with no hint why. Let go 0.6 s early and he flies. To a small child that is a button that sometimes doesn't work.

**Use a spring.** Tucking up the ramp loads it, and any release hops. Good timing makes the hop longer.

| Let go | Draft window | Spring |
| --- | --- | --- |
| 1.2 s early | slides | small hop, −1.4 lengths |
| 0.6 s early | flies, +1.0 | hop, −0.6 |
| 0.2 s early | flies, +1.3 | flies, +1.3 |
| 0.1 s late | flies, +2.1 | flies, +2.1 |

Late is best because you keep the tuck longest. That gives practised players something to chase right up to the edge.

### 4. Low branches don't test anything

Holding is already the fast state, so a holding child never hits a branch. In the simulations "always hold" brushed zero. A branch only catches someone who has just landed or who never holds. The Backyard sketch has two branches that teach nothing after the first.

The prototype adds small powder patches where a lifted head skims and a tucked chin ploughs. This gives a reason to let go on flat snow, which makes the next branch real. **It is also a third surface to learn, and the change I am least sure of.** Turn it off first if a child looks confused.

### 5. The mockups are framed more than twice as tight as the game can be

In the mockups each rider fills roughly 20% of the width. At 8 m/s that shows a branch 0.7 s ahead, and a lip together with the limb behind it only 0.3 s ahead. That is roughly how long an adult takes to react to a simple choice, and a child needs longer.

Your own art spec (480 px wide, 48 px riders) is about right. The prototype gives 1.7–1.9 s for a branch and about 1.3–1.5 s for lip and limb on phones. **Treat the mockups as the poster and the 48 px spec as the game.**

### 6. The fork doesn't need the camera move

I expected the rising camera to be what makes the fork readable. Compared at the same instant of the same run, the fixed 25° view reads almost as well. The rise to 34° adds about 20% more gap between lanes. What makes the fork readable is the layout: the shelf set back, the brook pulled forward, and nothing covering either trail.

**Build the fixed camera first and treat the move as polish.** Your fork table has six timed camera beats, and most of them aren't needed.

- **Don't drop to 15° at the lip.** Lanes shrink to about 60% of their 25° spacing, less than a rider's height, so the three racers stack up at the moment of choice. The prototype stops at 19°.
- **Skip the 10° yaw and most of the six-shot storyboard.** They add new drawing angles and chances to lose the player, for a child who is holding a finger down.
- **Three lanes times two routes is six paths.** That is what really limits rider size. If the fork feels crowded, two racers fix it faster than a cleverer camera.

### 7. The arrow points at the wrong racer

With Ansel in the middle lane, the space above his hat is where the far-lane rider's face goes. I moved the arrow over his back, which helps. **Try Ansel in the near lane.** He would be largest, never covered, and the arrow would have clear air. The cost is that the middle rider is sometimes partly behind him.

## Smaller points

- **Losing badly.** A child who never holds finishes about 30–38 lengths behind, alone. In the prototype rivals who get far ahead sit up and wave until you are close. They use the same body and physics, so it isn't hidden catch-up. It cuts the gap to about 15–23 lengths and barely changes who wins.
- **One mistake is recoverable.** A brush costs 0.1 s straight away and grows to 0.65 s, about three body lengths. One well-timed flight over a drifted fork wins that back.
- **The "sprint" sketch doesn't work.** A speed difference is mostly gone within about 70 m, so an early jump can't carry speed to a distant second crest.
- **The striped bar beats the pine bough.** Your mockup's bar says "duck" instantly. A natural bough reads as scenery. I used the bar for ducking and a snowy limb only for the fork.
- **The right thumb covers the lower right,** which is where lips and branches appear. Keep cues tall and hints on the left.
- **Sunset in 30 seconds** looks good in stills, and tying it to distance is the best small idea in the draft. Whether it feels rushed is something to judge in motion. The panel has fixed afternoon and blue hour for comparison.
- **TypeScript, Vite, Vitest and Playwright** contradict the repo's own pattern (plain JavaScript, no build step, a `sim.js` beside each game). The prototype follows the repo and is under 150 KB. I'd cut that section.
- **Too much process for one child.** Holdout sessions and predictive baselines won't yield signal from a single player. Two hills, two variants, and "did Ansel ask for another go?" will.
- **The draft hedges where it should commit.** It has no speeds, window lengths or penalties, so nobody could say whether it was right. The prototype's numbers are in [`rules.js`](../../games/snow-race/rules.js). Argue with those.

## What I'd change in the draft

1. Replace "the air is faster" with "drifts are slow, ice is fast".
2. Replace the release window with the spring.
3. Merge the seven hills into three: Backyard (drifts), Frozen Brook (ice and one fork), Snowman's Summit (everything, faster).
4. Start with the fixed camera. Add one gentle rise at the fork only if a playtest asks for it.
5. Cut the toolchain and most of the validation section.
6. Commission two poses first: a real tuck and a Gigi belly slide. The tuck is the one drawing the whole game depends on. The prototype fakes it by squashing the glide pose, and Gigi is her storyboard head on Ansel's recoloured body.

## What to watch in the first playtest

Hand over the phone and say nothing. Three questions are worth answering, in this order:

1. After two races, does the player let go at lips on purpose?
2. On Frozen Brook, do they ever stay down for the ice?
3. Do they ask for another race after coming third?

If the first is no, the lip isn't readable enough. If the second is no after five races, keep the ice as decoration and drop the fork. If the third is no, make the rivals easier before touching anything else.
