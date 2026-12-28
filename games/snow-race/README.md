# Ansel & Frosty's Bellywhopping

A one-finger belly-slide race for a phone held sideways: six hills, eight people and two dogs to be, and a snowman. Built from [the design draft](../../docs/game-design/snow-race.md). What an early version taught is in [the review](../../docs/game-design/snow-race-review.md); it was written when there were two hills and other rules.

Open `index.html`. There is no build step.

It comes in three helpings, so that nobody looks at an empty page for long: the page itself, then the riders, and with them the first page can be touched, and last the hills. Whoever touches it before the hills are in waits that moment: a race never begins while its scenery is still on the way. The letters come from Google Fonts and hold nothing up.

## How to play

Pick one, two or three snowflakes (easy, normal, hard) and a character. Then there is one button, and it is the whole screen (or Space, Up, W or Enter).

- **Tap**: Uppah! A small hop, over a short heap of snow.
- **Hold**: a big one, over a long heap or a creek. **Let go** to come down.
- **Follow the bells.** They always hang on the right answer: low means stay down, a small arch means tap, a big arch means hold.
- **Keep the bells.** You carry up to twenty, and each one makes you slide a little faster. A crash shakes five out: a heap, the water, a big snowball, a snowman. The number is at the top of the picture. Under it stand the orange arrows that mean fast: one at four bells, two at twelve, and three at twenty, when it all turns to gold.
- Miss, and you plough through the heap or get wet. It costs a second or two, never the race.
- Never touching the screen still gets you to the finish.

You are the one with the gold ring and the yellow arrow. Somebody who is out of the picture shows as a face at the edge, with how many metres ahead or behind.

The finish shows how many bells you rang on that hill, out of how many you could, with a star for your best. Each character has a best of their own on each hill.

After the line everyone slides on in the order they finished until you pick AGAIN (or press Enter), the next hill or another character. You can still hop. The buttons come up once you stop tapping, after 4 seconds at the latest. M mutes. The house takes you back to all the Uppah games. The gear opens **Try it**: camera, light, music, the coaching hand, half speed, letting the AI drive, the older games, and *Replay last run*, which reruns your exact inputs.

**Pause**: the button in the top right corner while you race (or P, or Escape). The menu has RESUME, RESTART LEVEL and MAIN MENU, which is the page with the characters. A tap beside the menu resumes too, and so do Space and Enter; the arrow keys go up and down it. The race comes back slowly for the first moment, until your finger is ready. It also pauses by itself when the page goes out of sight.

**Dan mode**: the pink button on the first page leads to another game, in the App Store. The address stands in `DAN` in `game.js`.

**Best times**: the cup in the top left corner of the first page, the finish and the pause menu. There is one page for each hill, with the best time of each player, the character they rode as, and the most bells they rang there. Easy has pages of its own. A run counts if you rode it yourself at full speed.

**Players** are names, not accounts: up to ten letters, typed in once or picked from those used before. The tag below the cup says who is playing. At the finish it is about the race just ridden, so a phone can go round. Whoever gives no name is on the board as NAME?, once for each character, and so are the times from before there were names. Touch any line to say whose it is; if that player was quicker already, the quicker time stays. The board has two sides. THIS DEVICE is kept in the browser's own storage and goes nowhere.

**EVERYBODY** is the same on every phone: the ten best on each hill, and your own place if it is further down. Your name, character, time and bells go there through the [relay](relay/README.md#what-it-can-see), and everybody who plays can see them, so best use a nickname. A name typed in from now on goes there by itself, and the question says so. A name from before goes only after a touch on the gold button. TAKE ... OFF takes it away again, there too. Names that look like an address or a number, or are rude in the languages the list knows, are not taken. Times nobody can ride are not taken either, but somebody with a program could still make one up. Without the relay, or without a line, there is only THIS DEVICE, and what is missing up there is sent the next time.

In a race together your name is sent to the others in it as well, and nobody keeps that.

## Easy, normal, hard

The three snowflake buttons above the characters. The choice is remembered, and `index.html?skill=easy` (or `normal`, `hard`) sets it for one visit.

- **Easy** is for small children. A second press in the air lifts you again, up to three times in one flight, so pressing away for the fun of it gets you somewhere. You fly a little longer. The rivals ride worse, line up behind you and stop to wave sooner. The coaching hand stays on. Never touching the screen, or leaving a finger down, still comes last.
- **Normal** is the game as it was built.
- **Hard** changes nothing about you. The rivals line up further ahead and make half as many mistakes.

The course, the treats and the speed limits are the same on all three. Best times on Easy are kept apart, because of the help in the air.

## Play together

Two or three people, each on their own phone, race the same hill at the same moment. They hear each other through a small relay at Cloudflare (see [relay/](relay/README.md)); its address stands in `RELAY` at the top of `net.js`. The button PLAY TOGETHER only shows on the game's own page, https://sureshot125.github.io/Uppah/games/snow-race/, for the relay lets no other one in. With `RELAY = ''` there is no button, and the game is as it always was, for one.

One presses PLAY TOGETHER and holds up the square code; the others scan it with the camera and tap TAP TO JOIN. TEXT A LINK does the same for somebody who isn't there: it opens the phone's own list of what it can send with, and the message says who wants to race. (On a computer the button says SHARE LINK or COPY LINK.) Whoever sends it may be away from the page while writing; both have to be there for GO! Whoever hasn't got a name yet is asked for one: the first one as the room opens, the others before they are in it, so that nobody presses GO! while they are still typing. It can be left out, and then you are called what your character is called; touch your own place in the waiting room to change it. In the waiting room everybody picks a character and their own difficulty, somebody picks the hill, and anybody presses GO! With two people Frosty rides as the third; with three he has the day off.

The title of the hill stands over the 3, 2, 1. In the race everybody has their name over their head, yours in gold over the arrow, and whoever is out of the picture has it under the face at the edge. At the finish it says who has won.

**How many races:** the button beside GO! goes through 1, 3, 5, 7 and 10; it begins with 3. Every win is a small gold cup beside the name, AGAIN and the next hill go on counting, and after the last race it says who wins the cup, or that it is a tie. Then as many begin again. Frosty can win too. Whoever sits a race out, or leaves and is somebody else when they come back, begins at nought. While the races are on, the button says which one comes next, and a touch begins them anew.

- Your own rider is worked out on your own phone, so a press answers at once, however slow the line is.
- What is thrown at you is decided on your phone, with your own difficulty: a child on Easy keeps the help and the longer peace of Easy while somebody else rides on Hard.
- There is no pausing the others. The button in the corner has RESUME and LEAVE, and the race goes on behind it. A phone that loses its line or goes to sleep comes back into its own place.
- The place at the finish shows as dots until it is certain. Times count for the board as always.
- No accounts, no chat, and nobody to meet by chance: who hasn't got the code can't come in. What the relay gets to see stands in [its own page](relay/README.md#what-it-can-see).

To try it on your own computer, without Cloudflare: `node relay/local.mjs`, and open `http://localhost:8787/?relay=8787` in two windows.

## Six hills

The first four bring something new; the last two put it together.

| | Length | What is new | Practised | Beginner | Never touching |
| --- | --- | --- | --- | --- | --- |
| 1 Back Yard | 587 m | heaps, bells, a present, a jump off the shed roof | 49 s | 59 s | 69 s |
| 2 Peppermint Pig Farm | 625 m | creeks, stepping stones, big rolling snowballs | 55 s | 70 s | 79 s |
| 3 Wrong Hat | 625 m | the two hats, branches full of snow | 53 s | 63 s | 71 s |
| 4 Moose Lake | 591 m | a fork: the bridge or the ice | 51 s | 64 s | 74 s |
| 5 Nap Time | 659 m | an avalanche, one snowball at a time | 55 s | 68 s | 77 s |
| 6 Going Home | 671 m | one tune three times, each time quicker | 57 s | 73 s | 85 s |

What helps, and what doesn't:

- **Bells** are like the coins in a kart game: they help all the way down, not in one push. There are 80 to 140 on a hill, and somebody who rides well has twenty about a third of the way down. Then the wind rushes by, and you leave golden tracks in the snow. Branches cost none, and what has fallen out stays in the snow. The rivals carry bells by the same rule.
- **Egg nog** pushes you along for 2 seconds, on top of the speed you have. The further behind you are, the harder it pushes. Orange arrows show which mug is yours, and stream out behind whoever is being pushed for as long as it lasts. Whoever drinks yells EGG NOG! It lies in the snow or comes in a present.
- **Presents** hang from balloons. Hop to open one. They hold egg nog, a hat, bells or something to throw, and are kindest to whoever is behind.
- **Things to throw** go to whoever leads, as in a kart game, and that is often you. They throw by themselves: yours too. The rivals also scoop them out of the snow, and you see them wind up. A red ring closes around you, each thing has its own sound, and there is always more than a second to answer. Nothing is aimed at you while you are last, and whatever is on its way when you drop to last passes you by:
  - **The snowball** flies in from behind or in front. Hop as it arrives.
  - **The glass ball** off the tree rolls down after the first one. Hop, and it rolls through under you.
  - **The string of lights** is what the leader leaves on the snow for whoever is right behind. Hop over it. If you are in it, tap to get out sooner.
  - **The little snow cloud** comes from whoever is last, sits over the first one for two and a half seconds and slows him down. Tap to shoo it away.
- **The top hat** is the magic one: 3 seconds of Jack Frost at your back, straight through any heap.
- **The straw hat** packs you into a snowman for a second and a half. Tap to shake it off sooner.
- **Every push sounds.** A swoosh up when it starts, a whirr for as long as you are being pushed, and a slide down when it is over: egg nog, polished ice, a whole trail of bells and the wind of the magic hat, each with a colour of its own.
- **Polished ice** is quick if you stay down. **Branches** drop their snow on anyone who hops under them.

## Who is who

| | | |
| --- | --- | --- |
| Ansel | POPS OUT OF SNOW | springs straight out of a heap |
| Papa | SHORT, QUICK HOPS | low hops, down again at once |
| Gigi | FAST LANDINGS | speeds up out of every good landing |
| Mama | LONGER EGG NOG BOOST | egg nog pushes along for longer |
| Dada | SHAKES OFF SNOW | soonest out of any snow |
| DomDom | HIGHEST JUMPS | the highest hops on the hill |
| Mario | FASTEST START | quickest away from the start |
| Stella | REACHES MORE BELLS | a bell only has to be near |
| Charlie | FASTEST ON FLAT SNOW | runs on where the others slow down |
| Coco | FLOATS ON LONG EARS | a held jump lasts longer |

Over all six hills they come out within about 1% of each other. You race Ansel and Frosty, or, if you are Ansel, Frosty and somebody else. Papa's and Gigi's traits come from the draft; the others are proposals.

**How the rivals keep pace** (`rivals.js`). It is Mario Kart's idea. One stays a little in front and one a little behind, and they change jobs now and then, so there is somebody to catch and somebody to look out for. They do it by riding better or worse, like you would. One who is well ahead sits up and waves, right up to the line. They also get a push or a drag, too small to see while they are in the picture and none over the last stretch. The director never touches you, either way. What egg nog and bells win you is not taken for skill, and you keep about a third of a mug's metres: otherwise the other two only rode harder to win them back, and a mug could cost you the race. Dozing until the end and then riding well costs you places: both of them are further ahead by then, and further still once you wake up. Whatever is thrown at you comes one thing at a time, with 6 or 7 seconds of peace after it (13 on Easy, 5 or 6 on Hard), never while you are last, not in the first seconds or over the last stretch, and only when there is a fair way out. What hits you brings the others a few metres nearer, less so if you are still learning.

How often each kind of player comes first, 450 races on each hill, on Normal:

| | Best and worst hill |
| --- | --- |
| Beginner | 24 to 32% |
| Learner | 43 to 53% |
| Practised | 66 to 72% |
| Sharp | 74 to 84% |
| A small child pressing at random | 1 to 3% |
| Never touching, holding all day or drumming | 0 to 2% |

These are bots, not people.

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

- `rules.js`: the whole race. Fixed 60 Hz, seeded, no drawing. Hills, physics and every tuning number (`TUNE`, `HILLS`, and `SIX` and `LEVELS` for the six).
- `rivals.js`: who the ten are, how they ride, and the race director that keeps them near you. Loaded after `rules.js`; without it the rivals ride as they used to.
- `game.js`: drawing, sound, input. It can't change a result.
- `art/riders/`: the family as sprites, one file for each pose, one picture pixel for each game pixel. Open one in any pixel editor. `art/props/` has the hats, mugs, presents and splashes.
- `pack_riders.py`: packs those files into `riders.js`. Run it after changing one.
- `music.js`: plays the music in `music/` and changes it with the screen and the hill. Without it the game runs on, silent but for its own sounds. `make_music.py` cuts the pieces out of longer recordings, sets them to one loudness and finds where each one loops.
- `voices.js`: "egg nog!" in eleven voices, one for each of them, reckoned out and not recorded. How high, how fast, along which tune and with how much gravel stands in `WHO`. Without it there is only the bubble.
- `places.js`: what stands along each hill and looks up as you come by, one at a time: the blue dog, the nutcrackers, the farm (every animal that lives there is peppermint, every building gingerbread), the moose, the sleeping giant, the four Christmas trees beside his bed, whose lights climb up as you come by, the candy pig with her little hammer, the two houses with lights (one with garlands and a violet door, one with a long porch lit in red and green) and six more on the same street, where the windows and a string of bulbs go on as you come by; before two of these stand the people who live there. Out of five of the front doors on that street somebody pops, on the way and again after the finish; who that is stands at the top of `places_people.js` (`out`). The glass pickles on some of the firs only hang there and glint. Looks and sounds only. Two hills each in `places_12.js`, `places_34.js` and `places_56.js`, the gingerbread houses in `places_ginger.js`; the elves who sit on top of it all are in `places_elves.js`, the two dogs who wait beside every track and at every finish in `places_dogs.js` (one who races is not there as well); the pictures are in `art/places/`, packed into `places_art.js` by `pack_places.py`. All of these are fetched by `places.js` itself: a new file goes into its list `FILES`, not into `index.html`. The people who cheer are in `places_people.js`: a small table at its top says who is there, for whom each of them cheers, who lives where, and who belongs together: they are never parted, either all of them stand there or none.
- `card.png`: the picture that a message shows for a link to the game. It is the first page without its buttons.
- `net.js`: PLAY TOGETHER, the messages between the phones and nothing you can see. `qr.js` draws the square code. `net.test.mjs` tries the first against the relay: `node net.test.mjs`.
- `relay/`: the small server that passes the messages on, how to put it up, what it costs and what it can see. `node relay/test.mjs` tries it.
- `sprites.js`: picks the sprite for what a rider is doing and tips it to the slope. Nothing is bent, stretched or squashed.
- `make_sprites.py`: turns a sheet of big pose drawings into sprite files, for the next rider.
- `rig.js`: the older way, now only for the snowman. His mockup drawing is taken apart into body, head, scarf and pom-pom, gets two twig arms, and is posed by springs.
- `sim.js`: players that race on `rules.js` and a score for how the hill plays. Run `node games/snow-race/sim.js`, or open `lab.html` if you don't have Node. One part at a time: `node sim.js checks promises levels`. All of it takes 20 to 30 minutes; a check that fails is listed at the end. How hard the rivals are on easy and hard is `SKILL` in `rivals.js`; the help in the air on easy is `HELP` in `rules.js`.
- `film.js`: film strips for looking at motion. Open `index.html?film` and run `SnowFilm.strip(0, 46)` in the console.
- `make_art.py`: cuts the first drawings of the riders and the cabin out of the mockups in `art/source/` and writes `art/sheet.png` and `art.js`. Only the snowman and cabin are still used, so only they are in `art.js`, each in its old place. Standard library only. It takes under a minute. Snow, trees, mountains and sky are painted in code.

## The self-play loop

1. **Play.** Eleven players race: a planner, sharp, practised, learner, beginner, and people who tap, hold or do nothing.
2. **Score.** `card` in `sim.js` turns "does this play well?" into 28 numbers, each with a range it should fall in. The first one is *does a press do anything you can see?*
3. **Change.** `search` tries new tuning numbers and keeps what scores better.
4. **Look.** Film strips, because a number can't find a silly face.
5. **Check.** `checks` in the lab has to pass: same seed gives the same race, a press lifts you from every quarter metre of snow, ice and bridge, both ways through each fork can be reached, never touching still finishes.

## Tuning

These are the first two hills. The six have their own numbers: `SIX` and each level's `pace` in `rules.js`, and `PACE` in `rivals.js`.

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

A recorded ghost to race against, a proper finish photo, and family voices.

Not yet tried on a physical phone, or by a child; playing together has only been tried between windows on one computer; and the newest sounds and the cuts in the music have been measured but not listened to.
