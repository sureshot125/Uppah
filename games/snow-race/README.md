# The Great Snow Race (prototype)

A one-finger belly-slide race for a phone held sideways. Built from [the design draft](../../docs/game-design/snow-race.md) to find out which of its ideas hold up. The findings are in [the review](../../docs/game-design/snow-race-review.md).

Open `index.html`. There is no build step. It isn't on the home page yet.

## How to play

- **Hold** anywhere (or Space / Down) to tuck. Less drag, and you fit under the striped bar.
- **Let go** at an orange-flagged lip to fly.
- Lumpy white in the dip is deep snow: fly over it. Blue is ice: stay down.
- Small powder patches on open snow are quicker with your head up.

P or Escape pauses, M mutes. The gear opens **Try it**, which switches between the draft's ideas and this build's while you play: camera, light, launch rule, plain or drifted dips, waiting rivals, half speed, and *Replay last run*, which reruns your exact inputs under a different camera or light.

## Files

- `rules.js`: the whole race. Fixed 60 Hz, seeded, no drawing. Hills, physics, rivals and every tuning number (`TUNE`, `HILLS`).
- `game.js`: drawing, sound, input. It can't change a result.
- `sim.js`: bots that race on `rules.js` to find dead choices. Run `node games/snow-race/sim.js`, or open `lab.html` if you don't have Node.
- `make_art.py`: cuts the riders and cabin out of the mockups in `art/source/` and writes `art/sheet.png` and `art.js`. Standard library only. It takes several minutes. Snow, trees, mountains and sky are painted in code.

## Tuning

| | Value |
| --- | --- |
| Hill length | 226 m and 240 m, about 30 s ridden well |
| Speed | 4–10 m/s. Rivals and Ansel have the same body |
| Late release that still counts | 0.15 s after the lip |
| Brushing a bar | keep 86% of your speed |
| Rivals wait | when more than 7 m ahead, until under 4.5 m |
| How often rivals rest (`ease`) | 0.55 on Backyard Hill, 0.2 on Frozen Brook |

After changing any of these, check two things in the lab: "always holds" should almost never win, and "learner" should win some races.

## Not built

A recorded ghost to race against, two players, Mama, Dada, DomDom and Mario, more than two hills, a proper finish photo, and family voices. The tuck pose is the glide pose squashed. Gigi is her storyboard head on Ansel's recoloured body.

Not yet tried on a physical phone.
