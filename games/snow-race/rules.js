// Ansel & Frosty's Bellywhopping: rules, hills, riders and bots. No drawing and no DOM in here, so the
// game (game.js) and the self-play loop (sim.js) run exactly the same race.
//
// One rule everywhere: PRESS AND YOU GO UP. A press on the snow is an uppah: you hop that very
// tick, wherever you are. Keep the finger down and you hang in the air; let go and you come down.
// Leave it down and he hops again by himself on every rise, only smaller. The hills do the rest: hop
// on the way up a rise and the slope throws you further, come down on the far side and you gain speed.
// On Easy a press in the air lifts you a little as well.
//
// Units are metres and seconds. x is distance down the hill (the shared axis everyone is ranked
// on), y is height. A rider is 2.4 m long. One tick is 1/60 s.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SnowRules = api;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const BODY = 2.4;           // a rider's length, the unit for "how far ahead"
    const DT = 1 / 60;
    const STEP = 0.1;           // terrain sample spacing
    const RUNOUT = 45;          // flat snow after the finish line
    const PEAK = 0.36;          // where the top is, as a share of a rise's length: short up, long down to land on

    const TUNE = {
        slope: 0.088,           // the hill's average grade
        relief: 1.05,           // how tall the rises are, times the heights below
        g: 9.4,                 // gravity along the snow, whatever the finger does
        uppah: 6,               // the hop, in m/s straight up, on top of whatever the slope is giving you
        rise: 15.5, glide: 7.2,   // gravity in the air with the finger down: going up, coming down
        drop: 20,               // and with the finger up
        pull: 0.45,             // how much of the hill's pull you keep while you are in the air
        again: 0.6, againAt: 0.3, // a finger still down this far up the next rise gets a smaller hop, this share of a real one
        early: 0.12,            // a press this long before landing still counts
        mu: 0.036, muIce: 0.006, // sliding friction
        k: 0.012, kAir: 0.0188, // speed-squared drag on snow and in the air
        start: 7, vMin: 5,      // push-off speed; below vMin they paddle with their mittens
        soft: 0.4,              // small hops land softly: this share of what a clumsy landing would cost is forgiven
        settle: 0.45,           // seconds in the air before a landing counts for anything
        // landings go by how square you meet the snow: 0 is right along the slope, 1 is flat on your belly
        climb: 0.02,            // a hop has to start on a slope this steep to earn speed; pressing again in mid-air earns none either
        clean: 0.75, swoosh: 0.9, // land this much in line with the far side: this much more speed
        flop: 0.8, flopAir: 0.8, flopKeep: 0.85, // this square, after this long in the air, is a belly flop and keeps this share
        bar: 0.45, barAt: 0.25, // the striped bars are knee high, this far down the far side: a tap comes down on one, a hold sails over
        brush: 0.8, puff: 0.6,  // speed kept after hitting one; seconds of snowy face
        // rivals well ahead sit up and wave until you have caught up; sitting up is slow
        wait: true, waitLead: 7, waitGap: 4, waitEnd: 0, waitStop: 60, waitDrag: 3, waitMin: 3.4,     // waitGap: the far one stops sooner, so two never wait in a heap
        waitIdle: 3, waitNear: 3.4, waitRamp: 15, // but passing takes an uppah: this long without one and they speed up, this many m/s each second, to slide along just in front
        // only the trials below use these; at these values they change nothing
        fly: 0, ease: 5,        // no hop is slower than this through the air; how quickly he gets there
        sail: 1.2,              // above that only the wind slows him, so a hop for joy costs next to nothing. The hill's pull while he hangs on (pull: once he lets go)
        rush: 1,                // how much harder a downhill pulls
        breath: 0.02, vain: 4, tired: 99, // hop, hop, hop, each this soon after the last and none of them over anything: after so many in a row he is out of breath, and they start
                                // no quicker than this. One that goes over something, or a moment on the snow, and he has it back. Whoever looks where he is going never notices
        heavy: 1, toil: 1,      // game B: how much harder a slope pulls with the finger down, going down and going up
        short: [1.8, 0], long: [2.9, 3.7], // a heap: from this far before the top of a rise to this far past it. A long one needs a real hold
        heapV: 2.5, heapK: 8, heapUp: 4.5, // ploughing through one: the speed you sink to, how fast, and the hop that gets you out
        // power-ups, one to each lane. Over the top of a rise: off the snow by `reach` takes the high one, lower takes the low one
        reach: 0.55, push: 3.5,                 // and how quickly a boost takes hold
        before: 3, after: 1.5,                  // a good thing up there is yours if you are off the snow anywhere from this far before it to this far past it
        nogT: 2, nogV: 10.5,                    // egg nog: this many seconds of being pushed up to this speed at least,
        nogUp: [1, 3.5], nogFar: 12, nogTop: 15, // and to so much more than he has: in front, and this many metres behind the first; and never above that
        windT: 3, windV: 12,                    // the magic hat: Jack Frost blows you along, and straight through any heap
        packT: 1.5, shake: 0.25, packV: 8,      // the straw hat: packed into a snowman; each tap shakes off this much; the speed you pop out at
        slip: 0.3, slipAhead: 5, slipBehind: 5, slipMore: 0.75, // how often a rival muffs one; this far ahead, more often; this far behind, never
        // the race director (rivals.js) leans on a rival a little, up (1) or down (-1), so that he keeps you company. Never on the player
        aidA: 2.5, aidFly: 0.2,                 // on the snow, m/s each second; in the air, this share of his speed
        // bells: how near one you have to pass, up or down (on the snow, in the air along an arch), and how high it hangs over your path; metres between them along the snow and
        // along an arch; the push each gives, up to a top speed; and the whoosh for a whole trail: seconds, and more for every bell in it, and speed (for a trail
        // you have to hang on for: more). deck: the same for the bells on a bridge. There is no ice up there, so they push harder, and both roads are worth taking
        ring: [0.45, 1.1], bellH: 0.4, lowGap: 4.4, arcGap: 2.4, bellV: 0.24, bellTop: 11, deckV: 1.2, deckTop: 13, tuneT: [0.4, 0.2], tuneV: [11.5, 12],
        // and you carry them: up to so many, and so many fall out at every mishap. The more, the faster, all the time. Each of them: on the snow, m/s each second; in the air, this share of his speed;
        // and this share more for the big throw off a ramp, or with a full bag the snow would be just as quick. There are 80 to 140 on a hill, and somebody who looks has his bag full a third of the way down it: with twice as many
        // of them, and room for ten, that took a few seconds, and from then on they were worth nothing and a mishap cost nothing
        bag: 20, spill: 5, bagA: 0.0275, bagFly: 0.00105, bagRamp: 0.006,
        // creek: how wide; or [the first floe, the others], and the gap before each: the first is a big one, for nobody comes at it at the same
        // speed. A belly this far over the near edge is not in yet, and this close to the far one is out already
        water: 7, floe: [4.8, 3.2], gap: [2.2, 1.8], edge: 0.35, brink: 0.5,
        swimV: 4.2, swimK: 9, wetUp: 4.4, wetFly: 6,            // bobbing across; and a press in the water, a leap like a fish
        climbT: 0.5, climbV: 4,  wetT: 1.6,                    // climbing out: seconds and speed; and how long he drips
        backT: 0.4, backV: 7.5,                                 // whatever stopped him, he shakes himself and is off again: a push, seconds and speed
        floeV: 7.5, floeK: 12,                                  // a floe rocks and slows you to this, so the beat is the same for everybody
        bank: 8, bankV: 9, bankK: 4,                            // and in the soft snow this far before the first one nobody goes faster than this, or he would fly right over it
        most: 99,                                               // nobody goes faster than this, whatever he has picked up: he has to see what is coming
        // ramp: from how far before the lip a press is the big one (and how long after it); the wedge's height; the throw with an uppah and
        // without one; the least speed through the air for each; and the seconds of whoosh for coming down from a really long one
        lip: 2.6, lipLate: 0.15, kick: 0.5, rampUp: 6.6, rampSelf: 3, rampV: 11, rampFly: 9, rampT: 0.6,
        stripL: 6, stripT: 1.1, stripV: 13.8,                     // strip of ice: metres; the push, seconds and speed
        boughL: 1.6, boughAt: 0.5, boughTop: 3.4, dumpT: 0.7, dumpV: 3.6, // bough: metres of track, from how high to how high; seconds under its snow, and the speed
        // roller: its speed, and how near you are when it sets off. [half its length, how high is high enough, how tall]. Between those two heights he bounces off the top
        rollV: 3, rollSee: 20, small: [0.7, 0.35, 1.3], big: [1.2, 0.7, 2], boing: 3.2,
        rollT: 0.9, rollIn: 4.2, wriggle: 0.1, spitV: 7.5, spitUp: 3.6, // rolled up in it: seconds, speed, what a press saves; and how he comes out
        behind: 9, burstT: 1.2, burstV: 11.5,                   // gifts: this many metres after the leader is well behind; what a burst of bells gives
        // snowballs: winding up; how long he waits for a fair moment; speed, and the least and most time in the air; how far anyone throws; the least seconds of peace for the player after anything (ITEMS has more)
        windup: 0.35, patience: 4, ballV: 14, ballMin: 1.3, ballMax: 1.6, ballFar: 28, peace: 5.5,
        duck: 0.35, splatV: 0.6, splatMin: 4.5,                 // this high it goes under you; the speed you keep, but never less than this
        // the big glass ball that comes rolling down after the first one: seconds on its way; it is right behind him, in the picture, this many metres, after this share of them, and then creeps up; how high is high enough; and seconds of being bowled over
        bauT: 2.1, bauNear: 2.9, bauSoon: 0.25, bauHigh: 0.45, bumpT: 1.1,
        // the string of lights, thrown down in front of somebody who is behind: seconds until he is there, and in the air; being tangled up in it: seconds, speed, and what a press shakes off
        wireT: 1.9, wireAir: 0.75, tangleT: 1, tangleV: 3.8, untangle: 0.25,
        // the little snow cloud: seconds on its way, and over somebody; the speed it slows him to, and how fast; and what a press shoos off
        cloudIn: 1.5, cloudT: 2.4, cloudV: 6.2, cloudK: 1.1, shoo: 0.55,
        // a press in the air. At 0 he only flaps, and that is how it is for everybody but the player on Easy (HELP). Above it, a second little hop off nothing at all: this share
        // of a real one, so many in one flight, each this share of the one before, and none to carry him much higher over the snow than liftTop; but always liftLow, or you would not see it
        lift: 0, lifts: 3, lessen: 0.8, liftTop: 2.4, liftLow: 1.8,
        sag: 7,                                                 // after each he hangs on this much worse (glide), so that he does come down
        hush: 4,                                                // and none this close before a bough: it would lift him right into it
    };
    // ── easy, normal, hard ───────────────────────────────────────────────────────────────────
    // Normal is the game as it is. Hard changes what the race director wants of the two rivals (SKILL in rivals.js) and nothing else, and so does Easy;
    // but on Easy the player's own rider gets these too. Never a rival, and never race.T: the hill, the bells and a very good run's time stay the same on all three.
    // A child who taps away is in the air most of the time, and there a press did nothing. Now it lifts him again (lifted). In the air he was slow as well, so more of it would only
    // have put him further back: no hop of his is as slow as before (fly). And hop, hop, hop never puts him out of breath (tired). Whoever never presses has nothing from any of it.
    // His bells push him less in the air than elsewhere (bagFly): on top of all that, a child who drums would be home before a beginner who looks
    const SKILLS = ['easy', 'normal', 'hard'];
    const HELP = { body: { lift: 0.7, tired: 99, bagFly: 0.0005 }, times: { fly: 1.25 } };

    // ── who gets what, and when ──────────────────────────────────────────────────────────────
    // As on a kart track: whoever leads is the one the others go for, and the further back somebody is, the stronger is what he gets. The rivals don't need a present for it: they scoop something up
    // out of the snow, and one sees them wind up. One thing at a time on the whole hill, and never at the player while he is last.
    //   peace   seconds the player is left alone after each       first, till   the first seconds of the race and its last stretch (share of the course) are quiet
    //   every   [least, most] seconds until one of the rivals finds the next thing; among: the same after one that was meant for the other rival
    //   mine    how often it is meant for the player, when he is the one to go for or right behind the leader
    //   last, second   what each of them throws at the first one, as shares; front: what the leader has against whoever is right behind him
    const ITEMS = {
        easy: { peace: 13, first: 11, till: 0.8, every: [4, 8], among: [6, 10], mine: 0.6, last: { snowball: 0.4, bauble: 0.25, cloud: 0.35 }, second: { snowball: 0.7, bauble: 0.3 } },
        normal: { peace: 6.5, first: 7, till: 0.87, every: [1.5, 3.5], among: [4, 7], mine: 1, last: { snowball: 0.15, bauble: 0.45, cloud: 0.4 }, second: { snowball: 0.5, bauble: 0.5 } },
        hard: { peace: 5.5, first: 6, till: 0.88, every: [1, 2.5], among: [4, 7], mine: 1, last: { bauble: 0.55, cloud: 0.45 }, second: { snowball: 0.4, bauble: 0.6 } },
    };

    // ── hills ────────────────────────────────────────────────────────────────────────────────
    // A course is a string of rises. hill: up and over, L long and A high. bar: a striped bar across
    // the far side, just past the top, so for this one you have to hang on. fork: over the top a bridge carries on and an icy brook
    // runs underneath; they meet again. flat: a breather. peak: where the top is, if not PEAK.
    const HILLS = [
        {
            id: 'backyard', name: 'BACKYARD HILL', items: [
                { type: 'flat', L: 12 },                                    // free hops: find out what the button does
                { L: 21, A: 1.5 }, { L: 21, A: 1.6 },                       // the same rise twice
                { L: 19, A: 1.2, bar: true },
                { L: 24, A: 2 }, { L: 18, A: 1.4 }, { L: 18, A: 1.4 },      // a wide one, then two quick ones
                { L: 20, A: 1.3, bar: true }, { L: 24, A: 2 },
                { L: 40, A: 3.2, peak: 0.3 },                               // the big one, and the line is where he lands
            ], tail: -14,
        },
        {
            id: 'brook', name: 'FROZEN BROOK', keen: 0.4, items: [            // keen: how much of their daydreaming the rivals do here
                { type: 'flat', L: 10 },
                { L: 21, A: 1.5 }, { L: 19, A: 1.2, bar: true },
                { type: 'fork', L: 23, A: 1.7, len: 30 },
                { L: 20, A: 1.5 }, { L: 18, A: 1.4 },
                { type: 'fork', L: 23, A: 1.7, len: 32 },
                { L: 20, A: 1.3, bar: true }, { L: 40, A: 3.1, peak: 0.3 },
            ], tail: -14,
        },
    ];

    // ── two trials ───────────────────────────────────────────────────────────────────────────
    // The same riders on the same snow, with two answers to "what is the button for?"
    //   A, heaps:  press and you go up, over the heap in your way; hang on for a long one.
    //   B, wings:  hold and you are heavy, and shoot down the hill; let go on the way up and you fly.
    // No bars, bridges, belly flops, speed for a clean landing or rivals who wait.
    const PLAIN = { again: 0, flop: 9, swoosh: 0, wait: false, waitIdle: 1e9, waitRamp: 8 };
    const TRIALS = {
        a: {
            id: 'heaps', name: 'GAME A', play: 'heaps', start: [7, 0, 3.6], // the rivals set off just ahead, so they meet each heap first
            tune: Object.assign({}, PLAIN, { fly: 6.4, k: 0.013, kAir: 0.016, sail: 1.4, glide: 5.3, rush: 1.7, vMin: 6, heapV: 4, most: 16, slip: 0.4, slipAhead: 2.5 }),
            items: [
                { type: 'flat', L: 12 },
                { L: 21, A: 1.5, heap: 'short' }, { L: 21, A: 1.5, heap: 'short' },
                { L: 24, A: 1.8, heap: 'long' }, { L: 24, A: 1.8, heap: 'long' },
                { L: 18, A: 1.4, heap: 'short' }, { L: 18, A: 1.4, heap: 'short' },
                { L: 24, A: 1.8, heap: 'long' },
                { L: 40, A: 3.2, peak: 0.3, heap: 'long' },
            ], tail: -14,
        },
        b: {
            id: 'wings', name: 'GAME B', play: 'wings', start: [7, 0, 3.6],
            tune: Object.assign({}, PLAIN, { heavy: 1.75, toil: 3.5, uppah: 5, rise: 9.3, glide: 7.6, drop: 31.6, k: 0.015, kAir: 0.02, vMin: 4.8, slip: 0.55, slipAhead: 2, slipMore: 0.8 }), // slips set so a beginner wins about a third of races in both games
            items: [
                { type: 'drop', L: 15, A: 2 },              // first of all, a hill to hold on down
                { L: 26, A: 2.2, peak: 0.42 }, { L: 26, A: 2.2, peak: 0.42 },
                { L: 26, A: 2.4, peak: 0.42 }, { L: 30, A: 3, peak: 0.42 },
                { L: 22, A: 1.8, peak: 0.42 }, { L: 22, A: 1.8, peak: 0.42 },
                { L: 30, A: 3, peak: 0.42 },
                { L: 40, A: 3.4, peak: 0.32 },
            ], tail: -14,
        },
    };
    // ── six levels ───────────────────────────────────────────────
    // Game A's rules: Ansel, the snowman, and somebody different every time.
    //   nog: a mug of egg nog, hanging in the 'air' over the top or lying on the 'snow'.
    //   hats: [the one in the air, the one on the snow]. The magic one is a wind at your back; the straw one makes a snowman of you.
    // Each new thing asks the one button a different question. All but the creek and the fork are put on a rise or a flat with a key:
    //   bells: 'low' stay down, 'hop' a tap, 'fly' a hold. They hang where a good rider really goes, whatever else is there.
    //   strip: true. Polished ice: slide over it.          bough: true. A branch full of snow: stay under it.
    //   ramp: true. A wedge at the top of a rise: uppah at the lip.     roller: 'small' (a tap) or 'big' (a hold). It sets off when you get near.
    //   gift: true. Under a balloon over the top: hop for it.           creek: 6. That much water just past the top of a rise (8 past a ramp).
    //   { type: 'creek', L: 22 } has a bank to jump from; floes: 1 to 3 makes stepping stones of it (L: 22, 27, 32).
    //   { type: 'fork', high: 'bells' or 'gift' (bells and a gift), low: 'strip' (and bells) or 'bells' }: a treat on each road.
    //   { type: 'drop', L: 20, A: 2 }: a longer way down, anywhere.
    // Their own numbers. On these hills, full of bells and ice, Game A's made everybody so quick that a tap flew over everything and nothing was
    // in sight for long. So: a gentler pull and more air to push through, a shorter tap, a longer hang, a longer long heap, and quicker egg nog. And whoever
    // only hops and hops gets out of breath (tired), or he would be home before a beginner who looks.
    const SIX = Object.assign({}, TRIALS.a.tune, { rush: 1.6, k: 0.0135, kAir: 0.0185, drop: 22, glide: 4.8, long: [2.9, 5.2], nogV: 11.5, tired: 8 });
    const LEVELS = [
        // 1. The very first race. Tap for a small bump, hold for a big one, and the bells show you which. Clap it: tap . tap . | tap tap HOOOLD
        {
            name: 'BACK YARD', rival: 'papa', scene: { light: [0.2, 0], snow: 0.25 }, pace: { each: 0.0023, loose: 2.65, ace: [-7.6, -4.2], chaser: [-6, -6], knack: [0.014, 0.045], soft: 0.5, gentle: 2, great: [0.08, 8]}, easy: { gentle: 5 },
            parts: [
                { from: 0, name: 'THE YARD', landmark: 'The washing line, with long johns frozen stiff on it. At every uppah near it the long johns kick both legs.' },
                { from: 0.259, name: 'THE VEGETABLE PATCH', landmark: 'The doghouse, snow up to its door. At every uppah the dog pops his head out, snow on his nose, and says woof.' },
                { from: 0.559, name: 'THE SHED ROOF', landmark: 'The shed you jump off, and past it the kitchen window. At every uppah somebody inside lifts a mug to you. By the finish line sits the dog, and he is wearing the long johns.' },
            ],
            items: [
                // the yard: tap
                { type: 'flat', L: 22, bells: 'hop' },                      // the touch that starts the race is the first uppah, and it rings: you cannot do it wrong
                { L: 22, A: 1.5, heap: 'short', bells: 'hop' },             // the first bump, with the bells going over it: do that again, here
                { type: 'flat', L: 16, bells: 'low' },                      // bells along the snow: sliding is good too
                { L: 19, A: 1.2, heap: 'short' },                           // a bump without bells, and a little one: now you know it yourself
                { type: 'flat', L: 16, strip: true, bells: 'low' },         // the puddle by the pump has frozen, with bells along it: stay down and WHOOSH
                { L: 20, A: 1.4, peak: 0.45, heap: 'short' },               // tap, on the beat
                { L: 23, A: 1.7, peak: 0.5, heap: 'short' },                // and tap, over a bigger one: the first little tune of your own
                { type: 'flat', L: 14, bells: 'low' },                      // a breath before something new
                // the vegetable patch: hold
                { type: 'flat', L: 22, bells: 'fly' },                      // bells in a long high arch and nothing under them: try holding, a mistake costs nothing
                { L: 26, A: 1.7, peak: 0.7, heap: 'long', bells: 'fly' },   // the first long bump, the same arch over it. A slow climb, so there is time to see it
                { L: 22, A: 1.2, peak: 0.4, nog: 'snow', bells: 'low' },    // the one mug, set down in the snow with bells up to it: the treat for having held, and all it takes is to stay down
                { L: 24, A: 1.8, heap: 'long', bells: 'fly' },              // a long bump with the mug's help: feel how far you fly now
                { L: 20, A: 1.4, gift: true, bells: 'hop' },                // the first present, on a balloon over the doghouse, with bells up to it: jump at it and see. Nothing is in the way
                { type: 'flat', L: 16, bells: 'low' },                      // slide, and laugh at the dog
                { L: 21, A: 1.5, heap: 'short' },                           // tap ...
                { L: 25, A: 2, peak: 0.45, heap: 'long', bells: 'fly' },    // ... then hold: the first time you have to tell them apart
                // the shed roof: tap tap HOLD
                { type: 'flat', L: 14, bells: 'low' },                      // a breath, and the shed comes into the picture
                { L: 18, A: 1.3, peak: 0.4, heap: 'short' },                // tap
                { L: 20, A: 1.4, peak: 0.45, heap: 'short' },               // tap
                { L: 30, A: 2.2, peak: 0.4, ramp: true, bells: 'fly' },     // HOOOLD: the big moment, off the shed roof and over the doghouse
                { type: 'drop', L: 22, A: 2.2 },                            // the snow falls away under you, so the flight goes on
                { type: 'flat', L: 16, bells: 'low' },                      // down, and nothing to do but shout
                { L: 28, A: 2.1, peak: 0.55, heap: 'long', bells: 'fly' },  // hold, once more, now that you know what it is for
                { L: 20, A: 1.2, bells: 'low' },                            // the second hump to slide over, and no mug on it this time: not everything that goes up wants a hop
                { L: 17, A: 1.2, peak: 0.5, heap: 'short' },                // one bump: the race home starts
                { type: 'flat', L: 14, bells: 'low' },                      // slide: here the ones who only drum fall behind
                { L: 22, A: 1.5, peak: 0.55, heap: 'short' },               // the last small bump, wide and kind, without bells: you have to see it
                { type: 'flat', L: 10, bells: 'low' },                      // slide, and take a deep breath
                { L: 42, A: 3.6, peak: 0.5, heap: 'long', bells: 'fly' },  // the biggest hill of the morning: a long climb to see it coming, the heap on top, and a hold flies you to the line
            ],
        },
        // 2. Everything comes in threes, like the cows: three bumps, three hops over the creek, and a snowball that says it too. Clap it: moo moo moo . | moo
        // moo MOOOO
        {
            name: 'PEPPERMINT PIG FARM', rival: 'gigi', scene: { light: [0.25, 0.6], snow: 0.25, mist: 0.3, moon: true }, pace: { each: 0.002, loose: 2.95, ace: [-4.4, -3.2], chaser: [-6, -6], great: [0.15, 10], gentle: 1, soft: 0.65 }, easy: { gentle: 11, ace: [-5, -6] },
            parts: [
                { from: 0, name: 'THE COW FIELD', landmark: 'Five cows along the fence, all looking at you. At every uppah near them they hop too, all four feet at once, and look surprised.' },
                { from: 0.275, name: 'THE MILL CREEK', landmark: 'The old water mill. At every uppah its wheel gives a turn, tips out a bucketful and a duck comes down it.' },
                { from: 0.55, name: 'THE BARN HILL', landmark: 'The red barn, and the moon behind the last hill. At every uppah the barn doors bang open and the farmer waves his lantern. On the last hill one cow sits and watches you jump over the moon.' },
            ],
            items: [
                // the cow field: bumps you know, and a mug
                { type: 'flat', L: 6 },                                   // room for the start, no more: the first bump is already in the picture
                { L: 21, A: 1.5, heap: 'short', bells: 'hop' },           // a bump you know, with bells: hello again
                { L: 20, A: 1.1, nog: 'snow', bells: 'low' },             // slide past the first cow: the farmer has set his mug down in the snow
                { L: 22, A: 1.6, peak: 0.6, heap: 'short' },              // one more you know, with a slow climb
                { type: 'flat', L: 18, strip: true, bells: 'low' },       // the cows' pond has frozen: stay down and WHOOSH, past all of them
                { type: 'flat', L: 16, bells: 'low' },                    // they all look round. Get your breath back
                { L: 16, A: 1.1, heap: 'short' },                         // moo, says the calf
                { L: 18, A: 1.4, heap: 'short' },                         // moo, says the cow
                { L: 21, A: 1.7, heap: 'short' },                         // moo, says the bull: the hops for the creek, tried out on dry snow
                { type: 'flat', L: 14, bells: 'low' },                    // a breath, and there is water ahead
                // the mill creek: tap tap tap
                { type: 'creek', L: 22, floes: 1, bells: 'hop' },         // the first creek: one floe in the middle, two hops, and the bells hop first
                { L: 27, A: 2, peak: 0.5, heap: 'long', bells: 'fly' },   // up the bank with one long jump, so it is not all taps
                { type: 'drop', L: 18, A: 1.5 },                          // and down to the water again, all by itself
                { type: 'creek', L: 27, floes: 2, bells: 'hop' },         // two floes: tap tap tap, the tune from the field
                { L: 22, A: 1.4, peak: 0.5, gift: true, bells: 'hop' },   // a gift for getting over, and good for whoever got wet
                { L: 30, A: 2.2, ramp: true, creek: 7, bells: 'fly' },    // the first big moment: off the mill's ramp and over the stream in one
                { type: 'flat', L: 26, bells: 'low' },                    // land anywhere here. Nothing to do but shout
                // the barn hill: the snowballs, and home
                { L: 24, A: 1.5, roller: 'small' },                       // the first snowball, a small one, seen a long way off and coming slowly: hop it. No bells: low ones would say stay down
                { L: 20, A: 1.4, peak: 0.45, heap: 'short' },             // a bump you know, to settle down
                { L: 24, A: 1.8, heap: 'long', bells: 'fly' },            // and a long one
                { type: 'flat', L: 14, bells: 'low' },                    // what is that noise?
                { L: 26, A: 1.5, roller: 'big' },                         // the joke: a very big snowball, and it goes MOOOO. Hold for this one
                { L: 21, A: 1.7, heap: 'short' },                         // moo: the tune once more, and now the bull comes first
                { L: 18, A: 1.4, heap: 'short' },                         // moo
                { L: 16, A: 1.1, heap: 'short' },                         // moo, and the calf is last. Then the race home starts
                { L: 22, A: 1.2, bells: 'low' },                          // slide: no drumming here
                { L: 26, A: 1.6, peak: 0.6, heap: 'long' },               // a long one without bells: the one that sorts them out
                { L: 18, A: 1.3, peak: 0.5, heap: 'short' },              // and a small one right after: long, short, can you tell them apart?
                { type: 'flat', L: 14, bells: 'low' },                    // slide, and the moon fills the end of the lane
                { L: 52, A: 3.4, peak: 0.34, ramp: true, bells: 'fly' },  // the last hill is a ramp: over the moon, and you come down past the line
            ],
        },
        // 3. The door of the hat shop blew open and the hats are out. Hush under the boughs, slide with the wind, and choose your hat. Clap it: hush . hush .
        // HOP
        {
            name: 'WRONG HAT', rival: 'dada', scene: { light: [0, 0.08], snow: 0.35, wind: 1.6 }, pace: { each: 0.0018, loose: 2.3, ace: [-7.5, 4.5], chaser: [-6, -6], gentle: 8, soft: 1.9 }, easy: { gentle: 13 },
            parts: [
                { from: 0, name: 'THE WINDY LANE', landmark: 'The scarecrow. At every uppah his hat goes straight up, turns over once and comes down on his head again. Near the end of the lane it comes down on the crow.' },
                { from: 0.258, name: 'THE PINE WOOD', landmark: 'The great pine, all its boughs loaded. At every uppah one bough lets go and springs up, and the owl on it pulls down his nightcap.' },
                { from: 0.539, name: 'THE HAT SHOP', landmark: 'The little shop on the hill with its door blown open. At every uppah one more hat sails out of the door, and the hatter runs after it.' },
            ],
            items: [
                // the windy lane: ice, and the first hats
                { type: 'flat', L: 6 },                                     // room for the start
                { L: 21, A: 1.5, heap: 'short', bells: 'hop' },             // a bump you know
                { type: 'flat', L: 14, strip: true, bells: 'low' },         // ice, with bells along it: stay down and WHOOSH. Somebody who does nothing gets it too
                { L: 26, A: 1.9, peak: 0.45, heap: 'long', bells: 'fly' },  // what the speed is for: a very long jump
                { L: 22, A: 1.5, heap: 'short', bells: 'hop' },             // a small bump under bells that hang just as high as the hats will: the hop you need next
                { L: 20, A: 1.2, hats: ['magic', 'straw'] },                // the first pair: the top hat hangs high, the straw one low. Hop for the good one
                { type: 'flat', L: 14, bells: 'low' },                      // look what it does. Whatever you got, nothing is in the way
                { L: 18, A: 1.4, heap: 'short' },                           // go straight through it in a top hat, or hop it in a straw one
                { L: 20, A: 1.4, bells: 'hop' },                            // and a clear one, under bells: a hop for joy
                // the pine wood: hush
                { L: 25, A: 1.6, peak: 0.6, heap: 'long', bells: 'fly' },   // in under the trees with a long jump
                { type: 'flat', L: 14, bells: 'low' },                      // hush: low bells lead in under the bough
                { L: 20, A: 1.2, bough: true, bells: 'low' },               // the first bough: doing nothing is right. Hop and you wear it
                { L: 19, A: 1.3, peak: 0.5, heap: 'short' },                // now a hop is right again
                { L: 26, A: 1.5, creek: 8, bells: 'fly' },                  // the brook in the wood: hold, all the way over
                { type: 'flat', L: 18, strip: 9, bells: 'low' },            // the wind picks you up, on the longest ice so far ...
                { L: 30, A: 2.2, peak: 0.4, ramp: true, bells: 'fly' },     // ... and throws you out of the wood: the longest flight so far
                { type: 'flat', L: 24, bells: 'low' },                      // room to land, and to shout
                // the hat shop: everything together
                { L: 24, A: 1.6, gift: true, bells: 'hop' },                // a gift from the shop door
                { type: 'flat', L: 12, bells: 'low' },                      // look up: more hats
                { L: 20, A: 1.2, hats: ['straw', 'magic'] },                // the joke: this time the good one hangs low. Hush, and it is yours
                { L: 24, A: 1.8, heap: 'long' },                            // at once, so the hat has something to do: BOOF, a hole in it your shape. In the straw one you hold. No bells, because it depends
                { type: 'flat', L: 16, bells: 'low' },                      // slide, and shake the snow out of your ears
                { L: 20, A: 1.4, peak: 0.45, heap: 'short' },               // a small one, back in your own hat
                { L: 18, A: 1, bells: 'low' },                              // hush
                { L: 28, A: 2, peak: 0.6, heap: 'long', bells: 'fly' },     // HOP: a long one, in under the trees behind the shop
                { L: 20, A: 1.3, bells: 'low' },                            // hush: up and over without a hop
                { L: 27, A: 1.7, creek: 9, bells: 'fly' },                  // HOP: over the brook, and it is wider here
                { L: 17, A: 1.2, peak: 0.5, heap: 'short' },                // hop: a little one without bells, so whoever holds at everything sails too far
                { type: 'flat', L: 12, bells: 'low' },                      // hush
                { L: 20, A: 1.2, bough: true, bells: 'low' },               // hush: the last bough, and then nothing stands between you and the shop
                { L: 44, A: 3.6, peak: 0.4, heap: 'long', bells: 'fly' },  // HOP: a long climb over the shop's roof, then hold, and you land just before the line, hats and all
            ],
        },
        // 4. Long glides against quick steps. A lake is the one place where the fastest thing you can do is nothing, and the next moment you have to be quick on
        // your feet. Clap it: gliiiide - step, step (long, short, short)
        {
            name: 'MOOSE LAKE', rival: 'mama', scene: { light: [0.94, 1], aurora: true, moon: true, snow: 0.08, wind: 0.15 }, pace: { each: 0.0013, loose: 2.5, ace: [-4.8, 1.8], chaser: [-6, -6], great: [0.29, 11], knack: [0.014, 0.026], gentle: 0, soft: 0.4, up: 0.5, leg: 60, stay: 35, ahead: [8.5, 12.5], behind: [-7, -6] }, easy: { gentle: 0 },
            parts: [
                { from: 0, name: 'THE SHORE', landmark: 'A row of penguins with their skates on, waiting politely for the lake to open. At every uppah of yours the whole row hops, one after the other, and the last one is always late and sits down.' },
                { from: 0.289, name: 'THE ICE', landmark: 'The moose, on skates, for the first time in his life. He slides along beside you with a leg going each way. At every uppah of yours he tries to jump too, and sits down. At the ramp he looks at the skates, takes them off, and lies on his belly.' },
                { from: 0.672, name: 'THE FAR SHORE', landmark: 'The moose on his belly, going like a rocket, just behind the riders and under the northern lights. Now he goes up with every uppah, and the lights ripple each time. He comes over the last hill with you and slides across the line on his chin, delighted.' },
            ],
            items: [
                // THE SHORE: learn the tune. Glide, step, step
                { type: 'flat', L: 14, bells: 'low' },                                  // a quiet start: look at the moon, ring a few bells, do nothing
                { L: 18, A: 1.4, heap: 'short' },                                       // step: a tap, as on every hill so far
                { L: 18, A: 1.4, heap: 'short', bells: 'hop' },                         // step: the same again, and the bells say yes, that was it
                { type: 'flat', L: 14, strip: true, bells: 'low' },                     // gliiide: ice. It is faster if you leave it alone
                { L: 20, A: 1.6, peak: 0.5, heap: 'short' },                            // step, up a slower one
                { L: 17, A: 1.3, heap: 'short', bells: 'hop' },                         // step. Now you can clap it
                { type: 'creek', L: 22, bells: 'fly' },                                 // the lake peeps through: a narrow one, so a tap at speed will do, and it is only wet
                { L: 22, A: 1, peak: 0.5, bells: 'low' },                               // breathe out
                { L: 26, A: 2.1, peak: 0.55, heap: 'long', bells: 'fly' },              // the big one between you and the lake: hold, and there it all is
                // THE ICE: everything the lake can do
                { type: 'fork', L: 23, A: 1.7, len: 32, high: 'gift', low: 'strip' },   // NEW, and nothing can go wrong: a parcel up on the bridge, quick ice under it
                { type: 'flat', L: 14, bells: 'low' },                                  // the two roads come together: see who chose better
                { type: 'creek', L: 22, floes: 1, bells: 'hop' },                       // one floe: hop, hop
                { L: 20, A: 1.3, strip: true },                                         // a glide over a hump, with your stomach left behind. No bells: enjoy it
                { L: 26, A: 1.5, creek: 8, bells: 'fly' },                              // too wide for a tap: the first water that has to be held over
                { L: 17, A: 1.1, peak: 0.45, heap: 'short', bells: 'hop' },             // a tap again at once, to set your feet for the floes
                { type: 'creek', L: 27, floes: 2, bells: 'hop' },                       // two floes: hop, hop, hop. Quick steps against the long glides
                { type: 'flat', L: 18, gift: true },                                    // well done: a parcel on a balloon, and it is kindest to whoever is behind
                { type: 'flat', L: 12, bells: 'low' },                                  // run up. The ramp is already in sight
                { L: 30, A: 2.2, ramp: true, creek: 8, bells: 'fly' },                  // the big moment: off the end of the ice, over open water, under the northern lights
                // THE FAR SHORE: all of it at once, under the firs
                { type: 'flat', L: 14, bells: 'low' },                                  // somewhere clear to land, and a breather
                { type: 'fork', L: 24, A: 1.9, len: 36, high: 'gift', low: 'strip' },   // the fork once more, for real: a longer bridge with another parcel up there, or speed down here
                { L: 16, A: 1.2, heap: 'short' },                                       // step, and quicker than on the other shore
                { L: 16, A: 1, heap: 'short', bells: 'hop' },                           // step
                { type: 'creek', L: 24, W: 9, bells: 'fly' },                           // the last arm of the lake is wide: hold
                { type: 'flat', L: 16, strip: true, bough: true, bells: 'low' },        // gliiide, now under a fir. Whoever drums on the button gets it down his neck
                { L: 19, A: 1.6, peak: 0.4, heap: 'short', bells: 'hop' },              // step, one last time
                { L: 20, A: 1.2, bough: true, bells: 'low' },                           // one more duck, to get your breath for the last one
                { L: 38, A: 3.2, peak: 0.4, heap: 'long', bells: 'fly' },               // the last hill: hold, and come down on the line
            ],
        },
        // 5. The hill is asleep. First you breathe with it, then you creep past it, and then, whatever you did, it sneezes. Clap it: innnnn - ouuuut (hold, two,
        // three - rest, two, three), then tip-toe, tap, tap, tip-toe, then a - a - CHOO, bump, bump, BUMP
        {
            name: 'NAP TIME', rival: 'domdom', scene: { light: [1, 0.74], mist: 0.15, snow: 0.35, wind: 0.2 }, pace: { each: 0.0019, loose: 3.3, ace: [-6.2, -5.6], chaser: [-8, -7.5], great: [0.16, 10], knack: [0.003, 0.05], gentle: 6, leg: 40, stay: 25, ahead: [7.5, 11.5], behind: [-7, -6] }, easy: { gentle: 3, ace: [-5, -6] },
            parts: [
                { from: 0, name: 'THE BLANKET', landmark: 'What you thought was a hill is a belly under a patchwork blanket, going up and down in time with the swells. At an uppah he smacks his lips, or gives one hiccup, and the whole belly wobbles.' },
                { from: 0.267, name: 'THE BEARD', landmark: 'His beard is the wood you creep through, and an owl sits in his ear with a nightcap on. At every uppah the owl puts a wing to its beak, shh, and the ear twitches. The more you hop, the more his nose wrinkles.' },
                { from: 0.501, name: 'ACHOO', landmark: 'The nose. It wrinkles at the parcel, takes a breath at the little snowball, and sneezes as you reach the ice: hat, owl and snow all fly. After that, at every uppah, one eye opens, finds you, and shuts again. At the line he turns over, and the hills behind you turn over with him.' },
            ],
            items: [
                // THE BLANKET: breathe with him. In is a hold, out is staying down
                { type: 'flat', L: 12, bells: 'low' },                       // out... he is asleep, and the hill goes up and down
                { L: 26, A: 1.9, bells: 'fly' },                             // in: the first big swell with nothing on it. Miss it and nothing happens
                { type: 'flat', L: 16, nog: 'snow', bells: 'low' },          // out: his bedtime mug still stands on the blanket. Stay down and it is yours
                { L: 28, A: 2.2, heap: 'long', bells: 'fly' },               // in: the same swell, now with a fold of blanket on it
                { L: 22, A: 1.2, peak: 0.5, bells: 'low' },                  // out, a long one
                { L: 26, A: 1.8, creek: 8, bells: 'fly' },                   // in: over the puddle where he dribbles. The joke, and too wide for a tap
                { type: 'flat', L: 14, bells: 'low' },                       // out
                { L: 32, A: 2.5, peak: 0.45, heap: 'long', bells: 'fly' },   // in: the biggest breath, on top of his belly
                // THE BEARD: shh. Not one hop too many
                { type: 'flat', L: 12, bells: 'low' },                       // out, and it goes quiet
                { type: 'flat', L: 16, bough: true, bells: 'low' },          // tiptoe under the first bough: you have held and held, and now you must not
                { L: 16, A: 1.2, heap: 'short', bells: 'hop' },              // one small hop
                { L: 16, A: 1, heap: 'short', bells: 'hop' },                // and another, even smaller. Very quietly
                { type: 'flat', L: 18, bough: true },                        // tiptoe, in the dark this time: no bells, you know it by now
                { L: 20, A: 1.2, hats: ['straw', 'magic'] },                 // still on tiptoe? Then the top hat is yours. The one who jumps gets the straw one
                { type: 'flat', L: 16, bells: 'low' },                       // the wind at your back, for 34 m, and nothing in your way to spoil it
                { L: 26, A: 2, peak: 0.5, heap: 'long', bells: 'fly' },      // in: it sets you down 4 m in front of a big one, so be ready. (Any nearer, and it would blow the one who never hops through as well: he would be quicker than the one who taps away)
                { type: 'flat', L: 14, bells: 'low' },                       // hold your breath: this is the bridge of his nose
                // ACHOO
                { L: 20, A: 1.4, gift: true },                               // a... the ribbon of the parcel tickles his nose
                { type: 'flat', L: 5, roller: 'small' },                     // a... one snowball rolls down and falls to bits. That is what is coming
                { type: 'flat', L: 14, strip: true, bells: 'low' },          // CHOO! The sneeze is behind you: hold on to your hat
                { L: 29, A: 2.1, ramp: true, bells: 'fly' },                 // off the end of his nose, the big moment
                { type: 'drop', L: 22, A: 2.2 },                             // and down, and down
                { type: 'flat', L: 10, bells: 'low' },                       // a moment to look round and see what you have done
                { L: 24, A: 1.5, roller: 'small' },                          // bump: the first ball of the avalanche. A tap goes over it, and landing on it is even better
                { L: 23, A: 1.6, peak: 0.4, heap: 'long', bells: 'fly' },    // a hold in the middle, so that it is not just ball after ball
                { L: 22, A: 1.2, peak: 0.45, roller: 'small' },              // bump
                { L: 24, A: 1.1, bells: 'low' },                             // and a long breath: whoever was rolled up in that one gets the snow out of his ears before the next
                { L: 26, A: 1.6, roller: 'big' },                            // BUMP: one with half a snowman in it
                { type: 'flat', L: 16, bough: true, bells: 'low' },          // and he is asleep again already. Tiptoe!
                { type: 'creek', L: 24, W: 9, bells: 'fly' },                // in: he is dribbling again too
                { L: 24, A: 1.8, heap: 'long', bells: 'fly' },               // in, before you have quite breathed out
                { L: 20, A: 1.2, bough: true, bells: 'low' },                // out, the very last tiptoe, past his ear. Drumming on the button wakes nobody, but it does fetch the snow down
                { L: 40, A: 3.4, peak: 0.4, heap: 'long', bells: 'fly' },    // in: the longest breath of all, and out on the line
            ],
        },
        // 6. Everything you have learnt, on the way home to supper. One tune, tap, tap, HOLD, three times, each time quicker, and your hops switch the lights
        // on. Clap it: tap, tap, HOOOLD (short, short, long), three times, each time quicker
        {
            name: 'GOING HOME', rival: 'mario', scene: { light: [0.62, 1], moon: true, snow: 0.3, wind: 0.25 }, pace: { each: 0.0014, loose: 2.45, ace: [-4, 4], chaser: [-5.5, -7], great: [0.29, 10], gentle: 6, leg: 40, stay: 35, ahead: [8.5, 12.5], behind: [-6, -5] }, easy: { gentle: 8, ace: [-4.8, -6] },
            parts: [
                { from: 0, name: 'LAST LIGHT', landmark: 'The village, small and dark, down in the valley. At every uppah of yours one more window lights up, with a tiny pling. Somebody down there has heard you.' },
                { from: 0.256, name: 'THE WOODS', landmark: 'Lanterns on strings between the trees, and a fox who carries one in his teeth. At every uppah the next lantern goes on ahead of you, and the fox hops. Over the brook the lanterns hang on the bridge.' },
                { from: 0.618, name: 'THE VILLAGE', landmark: 'The street, all windows. At every uppah a door opens and somebody waves a spoon. Your own house is at the end of it, dark, with smoke from the chimney. You fly over the roof, every window in it goes on at once, and you come down at the front door.' },
            ],
            items: [
                // LAST LIGHT: tap, tap, HOLD, at a walk
                { type: 'flat', L: 12, bells: 'low' },                                  // supper is ready. You can see the village from up here
                { type: 'flat', L: 18, nog: 'snow', bells: 'low' },                     // something for the journey: a mug in the snow by the garden gate. Stay down and it is yours
                { L: 22, A: 1.4, peak: 0.5, heap: 'short' },                            // tap
                { L: 22, A: 1.6, peak: 0.5, heap: 'short', bells: 'hop' },              // tap
                { L: 28, A: 2.2, peak: 0.45, heap: 'long', bells: 'fly' },              // HOLD. This is the tune of the level; it comes back twice, quicker
                { type: 'flat', L: 14, bough: true, bells: 'low' },                     // come down under the first tree: duck, and stay down for the ice
                { type: 'flat', L: 14, strip: true, bells: 'low' },                     // hello again from level four: leave it alone and fly along
                { type: 'creek', L: 24, W: 9, bells: 'fly' },                           // straight off the ice into a hold
                { L: 18, A: 1.4, heap: 'short', bells: 'hop' },                         // and a tap to come down on
                // THE WOODS: tap, tap, HOLD, at a trot
                { L: 20, A: 1.2, bough: true, bells: 'low' },                           // in under the trees: duck
                { L: 19, A: 1.3, peak: 0.45, heap: 'short' },                           // tap
                { L: 19, A: 1.5, peak: 0.45, heap: 'short', bells: 'hop' },             // tap
                { L: 25, A: 1.9, heap: 'long', bells: 'fly' },                          // HOLD
                { type: 'fork', L: 22, A: 1.6, len: 30, high: 'gift', low: 'strip' },   // the bridge with the lanterns, or the ice underneath it
                { type: 'flat', L: 12, bells: 'low' },                                  // together again: look up, two hats are coming
                { L: 20, A: 1.2, hats: ['magic', 'straw'] },                            // the last two hats, and this time the good one hangs high. Look before you creep
                { type: 'flat', L: 14, bells: 'low' },                                  // room to enjoy it, or to get the straw one off
                { L: 24, A: 1.5, roller: 'big' },                                       // something big is rolling: PEPPERMINT PIG FARM's big one again. Hold for it
                { L: 20, A: 1.4, bells: 'hop' },                                        // one plain hop, to find the beat for the floes
                { type: 'creek', L: 32, floes: 3, bells: 'hop' },                       // the big moment of the woods: three floes, hop, hop, hop, hop, and you are in the village
                // THE VILLAGE: tap, tap, HOLD, at a gallop
                { type: 'fork', L: 25, A: 2, len: 34, high: 'gift', low: 'strip' },     // over the roofs, where somebody has left a parcel, or down the street. The last time you choose
                { L: 32, A: 2.4, ramp: true, creek: 9, bells: 'fly' },                  // off the mill and over the mill stream
                { type: 'flat', L: 14, bells: 'low' },                                  // somewhere clear to land: breathe now, there is no time later
                { L: 16, A: 1.2, heap: 'short' },                                       // tap: somebody has swept his doorstep into the road
                { L: 16, A: 1.4, heap: 'short', bells: 'hop' },                         // tap: so has the neighbour
                { L: 22, A: 1.7, heap: 'long', bells: 'fly' },                          // HOLD
                { type: 'creek', L: 25, W: 10, bells: 'fly' },                          // HOLD again, over the duck pond, the widest water there is. That was not in the tune!
                { L: 20, A: 1.2, bough: true, bells: 'low' },                           // duck under the big tree in the square: the only rest from here to the door
                { L: 17, A: 1.3, heap: 'short' },                                       // tap. You know what comes now
                { L: 17, A: 1.5, heap: 'short', bells: 'hop' },                         // tap, a little taller
                { L: 48, A: 3.2, peak: 0.25, ramp: true, bells: 'fly' },                // HOOOLD: the biggest jump in the game, over your own house and down on the line
            ],
        },
    ];
    LEVELS.forEach((l, i) => { l.id = 'level' + (i + 1); l.level = i + 1; l.play = 'heaps'; l.start = [7, 0, 3.6]; l.tail = -14; l.tune = SIX; });
    const CAST = {}, FAMILY = ['papa', 'gigi', 'mama', 'dada', 'domdom', 'mario', 'stella', 'charlie', 'coco'];         // everybody Ansel can meet
    const tuned = (def, over) => Object.assign({}, TUNE, def.tune || {}, over || {});

    // one of the family's own body: `body` gives numbers of his own, `times` makes some of the usual ones so many times as big (rush: 0.95)
    const bodied = (T, who) => { const t = Object.assign({}, T, who.body); for (const k in who.times || {}) t[k] = T[k] * who.times[k]; return t; };

    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const lerp = (a, b, t) => a + (b - a) * t;
    const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    const wave = t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));   // 0 to 1, level at both ends

    function rng(seed) { // mulberry32, as in the Pumpkin Patch sim
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());

    // Turns a hill's list into sampled ground, crests, bars, ice and bridges, and everything that lies on it or hangs over it.
    function makeCourse(def, tune) {
        const T = tune || tuned(def);
        let length = def.tail || 16;
        for (const it of def.items) length += it.type === 'fork' ? it.L * (it.peak || PEAK) + it.len : it.L;
        const n = Math.ceil((length + RUNOUT) / STEP) + 2;
        const low = new Float64Array(n), high = new Float64Array(n).fill(NaN), ice = new Uint8Array(n), base = new Float64Array(n);
        const put = (arr, a, b, f) => { for (let i = Math.max(0, Math.ceil(a / STEP)); i <= Math.min(n - 1, b / STEP); i++) arr[i] = f(i * STEP); };
        const c = { id: def.id, name: def.name, keen: def.keen === undefined ? 1 : def.keen, length, n, low, high, ice, base, crests: [], bars: [], forks: [], heaps: [], picks: [], play: def.play || '', start: def.start || [0, 0, 0],
            bells: [], trails: [], creeks: [], ramps: [], strips: [], boughs: [], rollers: [], gifts: [], things: [] };
        const spots = [], drop0 = def.items[0] && def.items[0].type === 'drop' ? def.items[0].A * T.relief : 0;
        let x = 0, lvl = drop0;                             // lvl: how far a drop has taken the hill off its usual line
        // A creek: down a bank to level water, a little bank on the far side, and then the longer way down.
        const bed = (lip, H, w0, W, D0, end, floes) => {
            const w1 = w0 + W, D1 = D0 + T.slope * W, out = w1 + 1.4, gaps = [], list = [];
            put(low, lip, w0, u => lvl + H + (D0 - H) * wave((u - lip) / (w0 - lip)));
            put(low, w0, w1, u => lvl + D0 + T.slope * (u - w0));
            put(low, w1, out, u => lvl + D1 + 0.3 * wave((u - w1) / 1.4));
            put(low, out, end, u => lvl + (D1 + 0.3) * (1 - wave((u - out) / (end - out))));
            for (let k = 0, g = w0; k <= floes; k++) {
                const b = floes ? g + T.gap[k ? 1 : 0] : w1, f = T.floe[k ? 1 : 0];
                gaps.push({ a: g, b, k, wet: g + T.edge, dry: b - T.brink });
                if (k < floes) list.push({ i: c.creeks.length, a: b, b: b + f, k });
                g = b + f;
            }
            c.creeks.push({ i: c.creeks.length, a: w0, b: w1, lip, out, floes: list, gaps });
        };
        for (const it of def.items) {
            const a = x, A = (it.A || 0) * T.relief;
            if (it.type === 'flat') { x += it.L; spots.push({ it, a, b: x, top: a + it.L / 2, flat: true }); continue; }
            if (it.type === 'drop') {                       // a longer way down, and the rest of the hill lies that much lower
                const from = lvl; x += it.L; lvl -= A;
                put(low, a, x, u => from - A * wave((u - a) / it.L));
                if (a > 0) { put(base, a, x, u => from - A * wave((u - a) / it.L)); put(base, x, n * STEP, () => lvl); }
                put(low, x, n * STEP, () => lvl);
                continue;
            }
            if (it.type === 'creek') {
                const W = it.floes ? T.gap[0] + T.floe[0] + T.gap[1] + (it.floes - 1) * (T.floe[1] + T.gap[1]) : it.W || T.water, lip = a + clamp(it.L - W - 7.5, 3, 5.5), H = (it.A === undefined ? (it.floes ? 0.5 : 1) : it.A) * T.relief;
                x += it.L;
                put(low, a, lip, u => lvl + H * wave((u - a) / (lip - a)));
                bed(lip, H, lip + 1.5, W, it.floes ? -0.5 : -0.4, x, it.floes || 0);
                c.crests.push({ x: lip, a, end: x, A: H, creek: c.creeks.length - 1 });
                spots.push({ it, a, b: x, top: lip, creek: c.creeks[c.creeks.length - 1] });
                continue;
            }
            const top = a + it.L * (it.peak || PEAK);
            put(low, a, top, u => lvl + A * wave((u - a) / (top - a)));
            if (it.type === 'fork') {
                const end = top + it.len, D = 2, foot = top + 10, up = end - 9;
                put(low, top, foot, u => lvl + A - (A + D) * wave((u - top) / 10));
                const n2 = Math.max(1, Math.round((up - foot) / 11)), bump = 0.55 * T.relief; // the brook has frozen in swells
                put(low, foot, up, u => lvl - D + bump * (0.5 - 0.5 * Math.cos(2 * Math.PI * n2 * (u - foot) / (up - foot))));
                put(low, up, end, u => lvl - D * (1 - wave((u - up) / 9)));
                const deck = top + 4, n3 = Math.max(1, Math.round((end - deck) / 14)); // and the bridge sways in as many
                put(high, deck - 2 * STEP, end + 2 * STEP, u => { const t = (u - deck) / (end - deck); return lvl + (A - 0.5) * (1 - smooth((t - 0.25) / 0.75)) + 0.8 * T.relief * Math.sin(Math.PI * n3 * t) ** 2; });
                for (let i = Math.ceil((foot - 2) / STEP); i <= (up + 2) / STEP; i++) ice[i] = 1;
                const fork = { x0: top, deck, foot, up, end };
                c.forks.push(fork);
                c.crests.push({ x: top, a, end, A, fork });
                x = end;
                spots.push({ it, a, b: end, top, fork });
            } else {
                x = a + it.L;
                if (it.creek) bed(top, A, top + (it.ramp ? 4 : 1.5), it.creek, A - (it.ramp ? 1.2 : 1), x, 0);
                else put(low, top, x, u => lvl + A * (1 - wave((u - top) / (x - top))));
                if (it.ramp) for (let i = Math.ceil((top - T.lip) / STEP); i <= (top + 0.6) / STEP; i++) { const u = i * STEP; low[i] += T.kick * Math.max(0, u <= top ? Math.max(0, (u - top) / T.lip + 1) ** 1.5 : 1 - (u - top) / 0.6); }
                c.crests.push({ x: top, a, end: x, A, bar: !!it.bar });
                spots.push({ it, a, b: x, top, creek: it.creek ? c.creeks[c.creeks.length - 1] : null });
            }
        }
        for (let i = 0; i < n; i++) { const b = -T.slope * Math.min(i * STEP, length + 6); low[i] += b; high[i] += b; base[i] += b; }
        for (const cr of c.crests) if (cr.bar) { const at = cr.x + T.barAt * (cr.end - cr.x), y = sample(low, n, at); c.bars.push({ x: at, y, hi: y + T.bar, crest: cr }); }
        c.rises = { low: rises(low, 0, length + 6), high: [] };
        for (const f of c.forks) c.rises.high.push(...rises(high, f.deck, f.end));
        const trails = [];
        for (const s of spots) furnish(c, T, s, trails);
        plot(c, T);
        if (trails.length) hang(c, T, trails, def);
        return c;
    }
    // Puts on a rise or a flat what its keys say. trails: where bells are wanted; they are hung last, when everything else is there.
    function furnish(c, T, s, trails) {
        const { it, a, b, top, flat, fork } = s, y = sample(c.low, c.n, top), add = (list, e) => { e.i = list.length; list.push(e); return e; };
        const strip = (mid, len) => add(c.strips, { a: mid - len / 2, b: mid + len / 2, y: sample(c.low, c.n, mid) });
        if (s.creek) s.creek.y = sample(c.low, c.n, s.creek.a + 0.2);
        if (fork) {
            if (it.low === 'strip') strip((fork.foot + fork.up) / 2, T.stripL);
            if (it.high === 'gift') { const at = lerp(fork.deck, fork.end, 0.3); add(c.gifts, { x: at, y: sample(c.high, c.n, at), route: 'high' }); }   // soon after the climb, so what is in it can still be used up there
            if (it.high) trails.push({ kind: 'low', route: 'high', a: fork.deck + 4, b: fork.end - 3 });
            if (it.low) trails.push({ kind: 'low', route: 'low', a: fork.foot, b: fork.up + 3 });
            return;
        }
        if (it.heap) add(c.heaps, { a: top - T[it.heap][0], b: top + T[it.heap][1], long: it.heap === 'long' });
        if (it.nog || it.hats) add(c.picks, { x: top, high: it.hats ? it.hats[0] : it.nog === 'air' ? 'nog' : '', low: it.hats ? it.hats[1] : it.nog === 'snow' ? 'nog' : '' });
        if (it.strip) strip(flat ? top : top + 0.8, it.strip === true ? T.stripL : it.strip);
        if (it.bough) add(c.boughs, { x: top, a: top - T.boughL / 2, b: top + T.boughL / 2, y });
        if (it.ramp) add(c.ramps, { x: top, a: top - T.lip, y: y, fly: it.bells === 'fly' });
        // it sets off from the top of a rise, so he meets it on the way down, where a hop carries: never on the way up, where the snow comes up after him
        if (it.roller) { const [w, clear, tall] = T[it.roller === 'big' ? 'big' : 'small']; add(c.rollers, { a: flat ? a : top - 2, b, w, clear, tall, big: it.roller === 'big' }); }
        if (it.gift) add(c.gifts, { x: top, y, route: 'low' });
        if (!it.bells) return;
        const kind = it.roller ? 'low' : it.bells;          // a roller is never in the same place twice, so its bells stay on the snow
        const own = it.heap || s.creek || it.ramp;          // these say themselves when to press
        if (kind !== 'low' && !own) s.at = top - (flat ? kind === 'fly' ? 5 : 3 : 2.7);
        if (s.at) c.things.push({ kind: 'arch', a: s.at, b: s.at + 2, long: kind === 'fly' });
        trails.push({ kind, route: 'low', a: kind === 'low' ? a + 1.6 : a - 1, b: kind === 'low' ? b - 1.4 : b, at: s.at || top - 2.7, many: !!(s.creek && s.creek.floes.length) });
    }
    // Everything that asks for a decision, in the order he comes to it. The bots read this. k (and no, on the heap, water or roller itself): its number, which is what they draw lots for.
    function plot(c, T) {
        const t = c.things;
        for (const h of c.heaps) t.push({ kind: 'over', a: h.a, b: h.b, lead: 1.1, tail: 0.4, ref: h });
        for (const w of c.creeks) for (const g of w.gaps) t.push({ kind: 'over', a: g.a, b: g.b, lead: g.k ? 1.7 : g.a - w.lip + 0.7, tail: 0.7, wet: true, ref: g });
        for (const m of c.ramps) t.push({ kind: 'ramp', a: m.x - T.lip * 0.6, b: m.x, ref: m });
        for (const p of c.picks) t.push({ kind: 'pick', a: p.x - 2.8, b: p.x - 0.4, ref: p });
        for (const g of c.gifts) if (g.route === 'low') t.push({ kind: 'gift', a: g.x - 2.8, b: g.x - 0.4, ref: g });
        for (const s of c.strips) t.push({ kind: 'down', a: s.a, b: s.b, ref: s });
        for (const b of c.boughs) t.push({ kind: 'down', a: b.a, b: b.b, bough: true, ref: b });
        for (const f of c.forks) t.push({ kind: 'fork', a: f.x0 - 1.8, b: f.x0 + 0.6, ref: f });
        for (const b of c.rollers) t.push({ kind: 'roller', a: b.a, b: b.b, ref: b });
        t.sort((p, q) => p.a - q.a || p.b - q.b);
        t.forEach((p, k) => { p.k = k; if (p.ref) p.ref.no = k; });
        c.next = new Int16Array(Math.ceil(c.length / 4) + 1);       // the first one still ahead, every 4 m: so nobody has to look through them all
        for (let i = 0, k = 0; i < c.next.length; i++) { while (k < t.length && t[k].b <= i * 4 && t[k].kind !== 'roller') k++; c.next[i] = k; }
    }
    // The bells hang where a good rider really goes: one goes down first, and they are strung along his path. That way they are right
    // for the speed he has there, whatever came before. The same hill is asked for again and again, so the answer is kept.
    const HUNG = new Map();
    function hang(c, T, trails, def) {
        const key = JSON.stringify([def.items, def.tail, def.play, T]);
        let done = HUNG.get(key);
        if (!done) {
            const hops = trails.some(t => t.kind !== 'low') ? guide(c, T, trails) : [], bells = [], list = [];
            for (const t of trails) {
                const at = [], arr = c[t.route];
                if (t.kind === 'low') { const m = Math.max(1, Math.round((t.b - t.a) / T.lowGap)); for (let k = 0; k <= m; k++) { const x = lerp(t.a, t.b, k / m); at.push([x, sample(arr, c.n, x)]); } }
                else {
                    let mine = hops.filter(h => h[0][0] >= t.a && h[0][0] < t.b); if (!mine.length) mine = [flight(c, T, t.at, t.kind === 'fly')];
                    for (const h of t.many ? mine : mine.slice(0, 1)) {
                        const x1 = h[0][0], len = h[h.length - 1][0] - x1, from = x1 + Math.min(1, len * 0.22), to = x1 + len * 0.84, m = t.many ? 2 : Math.max(2, Math.round((to - from) / T.arcGap));
                        for (let k = 0; k <= m; k++) { const x = lerp(from, to, k / m), j = h.findIndex(p => p[0] >= x); at.push([x, h[Math.max(0, j)][1]]); }
                    }
                }
                const trail = { i: list.length, kind: t.kind, route: t.route, n: at.length, a: at[0][0], b: at[at.length - 1][0] };
                list.push(trail);
                at.forEach(([x, y], k) => bells.push({ x, y: y + T.bellH, trail: trail.i, k, n: at.length, kind: t.kind, route: t.route }));
            }
            bells.sort((p, q) => p.x - q.x); bells.forEach((b, i) => { b.i = i; });
            done = { bells, trails: list };
            if (HUNG.size > 300) HUNG.clear();
            HUNG.set(key, done);
        }
        c.bells = done.bells; c.trails = done.trails;
    }
    // every hop of somebody who does it all right: lists of [x, y], from take-off to landing. He carries what he would have by then, about four bells for every trail behind him
    function guide(c, T, trails) {
        const r = Object.assign(makeRider('guide', c, T, 0), { events: null }), hops = [], plan = {}; let held = false, hop = null;
        while (!r.done && r.tick < 9000) {
            if (r.tick % 2 === 0) held = wants(r, c, T, plan);
            const was = r.air, x = r.x, y = r.y;
            r.bag = Math.min(T.bag, 4 * trails.filter(t => t.b < x).length);
            stepRider(r, held, c, T);
            if (r.air && !was) { hop = [[x, y]]; hops.push(hop); }
            if (hop) hop.push([r.x, r.y]);
            if (!r.air) hop = null;
        }
        return hops;
    }
    function flight(c, T, x, long) { // one hop from x at an everyday speed, for a place where the guide didn't make one
        const r = Object.assign(makeRider('guide', c, T, x), { events: null, v: 8.5 }), hop = [[r.x, r.y]];
        do { stepRider(r, long || r.tick < 5, c, T); hop.push([r.x, r.y]); } while (r.air && r.tick < 240);
        return hop;
    }
    // every stretch that goes up, from its foot (a) to its top (x)
    function rises(arr, from, to) {
        const out = [];
        for (let i = Math.ceil(from / STEP), end = Math.floor(to / STEP) - 1, a = -1; i < end; i++) {
            if (arr[i + 1] > arr[i]) { if (a < 0) a = i; }
            else if (a >= 0) { if (arr[i] - arr[a] > 0.15) out.push({ a: a * STEP, x: i * STEP }); a = -1; }
        }
        return out;
    }
    function sample(arr, n, x) {
        const f = clamp(x / STEP, 0, n - 1.001), i = f | 0;
        return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
    }
    const onDeck = (c, x) => { for (let i = 0; i < c.forks.length; i++) if (x >= c.forks[i].deck && x <= c.forks[i].end) return true; return false; };
    const groundY = (c, route, x) => {
        if (route === 'high' && onDeck(c, x)) {
            const y = sample(c.high, c.n, x);
            if (y === y) return y;
        }
        return sample(c.low, c.n, x);
    };
    const slopeAt = (c, route, x) => {                      // both samples from one surface: at a bridge's lip the brook is far below
        const arr = route === 'high' && onDeck(c, x) ? c.high : c.low;
        return (sample(arr, c.n, x + 0.1) - sample(arr, c.n, x - 0.1)) / 0.2;
    };
    const grade = (c, x) => sample(c.base, c.base.length, x);   // the hill's own line, under all the rises, wherever a drop has taken it
    const waterAt = (c, x) => { for (const w of c.creeks) if (x >= w.a && x < w.b) { for (const g of w.gaps) if (x >= g.wet && x < g.dry) return g; return null; } return null; };       // the open water he is in; on a floe, and right at either edge, he is dry
    const floeAt = (c, x) => { for (const w of c.creeks) if (x >= w.a && x < w.b) { for (const f of w.floes) if (x >= f.a - 0.5 && x < f.b + 0.35) return f; return null; } return null; };
    const bankAt = (c, x, T) => { for (const w of c.creeks) if (w.floes.length && x >= w.a - T.bank && x < w.a) return true; return false; };
    // where somebody's own snowball i is rolling just now, or null before it sets off and once it has gone. For the pictures
    const rollerX = (c, T, r, i) => { const s = r.rolls[i]; return !s || s.gone ? null : c.rollers[i].a + T.rollV * (r.tick - s.from) * DT; };
    const heapAt = (c, x) => { for (const h of c.heaps) if (x >= h.a && x < h.b) return h; return null; };
    const onIce = (c, route, x) => !(route === 'high' && onDeck(c, x)) && c.ice[clamp(Math.round(x / STEP), 0, c.n - 1)] === 1;

    // ── one rider ────────────────────────────────────────────────────────────────────────────
    const passed = (list, x, at) => { let i = 0; while (i < list.length && list[i][at] <= x) i++; return i; };
    function makeRider(id, c, T, x0) {
        const x = x0 || 0;
        return { id, x, y: groundY(c, 'low', x), v: T.start, vx: T.start, vy: 0, air: false, route: 'low', ice: false,
            held: false, tick: 0, asked: -99, hopAt: 0, hopX: 0, flapAt: 0, lifts: 0, pace: 0, low: T.vMin, over: false, vain: 0, puffT: 0, landT: 99, airT: 0, streak: 0, best: 0, slow: false,
            aid: 0, nog: 0, wind: 0, pack: 0, hat: '', took: [], // seconds left of each power-up; the hat he has on; what he picked up
            deep: false, sunk: 0, slip: -1, // in a heap; one bit for every heap he has ploughed; how often he muffs one just now
            // which bell, treat, ramp... comes next for him, and the last place he was clearly off the snow. Plain numbers, so a look ahead costs little
            bellI: passed(c.bells, x, 'x'), pickI: passed(c.picks, x, 'x'), giftI: passed(c.gifts, x, 'x'), rampI: passed(c.ramps, x, 'x'), stripI: passed(c.strips, x, 'b'), boughI: passed(c.boughs, x, 'b'), rollI: passed(c.rollers, x, 'b'), upX: -99,
            fly: T.fly, zip: 0, zipV: 0,    // the least speed of this flight; a short push: seconds left, and to what speed
            trail: -1, rung: 0,             // the trail of bells he is in, and how many of it he has rung
            swim: false, wetK: -1, climb: 0, wet: 0, // in the water, and which water; seconds of climbing out; of dripping
            zoomI: -1, big: false, lipT: 0, leapt: false,       // on the biggest flight; a moment after the lip when a press still makes it one; a roller went by under him
            snowed: 0, rollFrom: -1, roll: 0, rolls: {}, // seconds under a bough's snow; when his roller set off; seconds of being rolled up in it; all his rollers, for the pictures
            due: 'nog', lagging: 0, nogTo: 0, nogOff: 0, armed: false, coming: 0, comingId: 0, splatT: 0,   // what a gift would hold for him now; something to throw; seconds until something gets to him, and which; of a face full of snow
            wireX: 0, tangle: 0, cloud: 0,  // where a string of lights lies in his way; seconds of being tangled up in it; of the little snow cloud over him
            muffs: 0, hits: 0,              // how often something went wrong for him: a heap, a swim, a branch, a roller, a snowball; and how many of those somebody threw at him
            bells: 0, bag: 0, tunes: 0, dips: 0, flights: 0, zooms: 0, dumps: 0, spins: 0, gifts: 0, splats: 0,
            flops: 0, brushes: 0, uppahs: 0, swooshes: 0, done: 0, events: [] };
    }
    const say = (r, e) => { if (r.events) r.events.push(e); };
    const less = (r, k) => { if (r[k] > 0) r[k] = Math.max(0, r[k] - DT); };
    // How his speed through the air changes. No hop is slower than its least speed; above that only the wind slows him, as it does on the snow
    function through(v, held, to, r, T) {
        const up = T.aidFly * r.aid + T.bagFly * r.bag, least = Math.max(r.fly * (1 + up), to);
        return v < least ? (least - v) * T.ease : (held ? T.sail : T.pull) * T.g * T.slope - T.kAir * v * v + up * v;
    }

    // coming down with the finger down. After a lift (Easy) he cannot hang on so well, or he would never come down
    const glide = (r, T) => r.lifts ? Math.min(T.drop, T.glide + T.sag * r.lifts) : T.glide;

    function stepRider(r, held, c, T) {
        held = !!held;
        const x0 = r.x, y0 = r.y;
        const wings = c.play === 'wings', fresh = wings ? !held && r.held : held && !r.held;
        if (fresh) r.asked = r.tick;                        // the press is what counts; in game B, letting go
        r.held = held; r.tick++;
        r.puffT = Math.max(0, r.puffT - DT);
        r.landT += DT;
        less(r, 'zip'); less(r, 'wet'); less(r, 'snowed'); less(r, 'coming'); less(r, 'splatT'); less(r, 'lipT');
        if (r.cloud > 0 || r.tangle > 0) bothered(r, fresh, T);
        if (r.pack > 0) { packed(r, fresh, c, T); atLine(r, x0, c); return; }
        if (r.roll > 0) { rolled(r, fresh, c, T); atLine(r, x0, c); return; }
        if (!r.air && (r.tick - 1 - r.asked) * DT <= T.early) { const m = c.ramps[r.rampI]; if (m && r.x >= m.a && r.x < m.x && !(r.snowed > 0)) launch(r, m, true, c, T); else uppah(r, c, T, 1); }      // after the finish line too
        else if (held && !r.air && !r.done && T.again && climbing(r, c, T)) uppah(r, c, T, T.again);
        else if (fresh && r.air && !wings) {
            if (r.lipT > 0) launch(r, c.ramps[r.rampI - 1], true, c, T);                                // a moment late at the lip is still in time
            else if (!lifted(r, c, T)) { r.flapAt = r.flapAt || r.tick; say(r, { type: 'flap' }); }                           // nothing to push off from: he only flaps
        }

        if (r.air) {
            r.airT += DT;
            const sp = Math.hypot(r.vx, r.vy);
            r.vx += (T.fly ? through(r.vx, held, pushed(r, T), r, T) : T.pull * T.g * T.slope - T.kAir * sp * r.vx) * DT;
            r.vy -= (held === wings ? T.drop : r.vy > 0 ? T.rise : glide(r, T)) * DT;
            if (r.cloud > 0 && r.vx > T.cloudV) r.vx += (T.cloudV - r.vx) * T.cloudK * DT;
            r.vx = Math.min(r.vx, T.most);
            r.x += r.vx * DT; r.y += r.vy * DT;
            duck(r, x0, y0, c);
            touch(r, x0, y0, held, c, T);
        } else {
            const s = slopeAt(c, r.route, r.x), cos = 1 / Math.sqrt(1 + s * s);
            const water = c.creeks.length && !r.done ? waterAt(c, r.x) : null, floe = c.creeks.length && !water ? floeAt(c, r.x) : null;
            r.ice = !!floe || onIce(c, r.route, r.x);
            let heap = heapAt(c, r.x); const pull = wings ? (!held ? 1 : s < 0 ? T.heavy : T.toil) : s < 0 ? T.rush : 1;
            // the snow holds on to you: nothing but an uppah takes you off it
            r.v += (-T.g * s * cos * pull - (r.ice ? T.muIce : T.mu) * T.g * cos - T.k * r.v * r.v) * DT;
            if (r.done) r.v = Math.max(0, r.v - 5 * DT);
            if (r.wave) r.v -= T.waitDrag * DT;
            if (r.aid && !r.done) r.v += T.aidA * r.aid * DT;
            if (r.bag && !r.done) r.v += T.bagA * r.bag * DT;
            r.slow = !r.done && !r.wave && r.v < T.vMin + 0.3;
            r.low = Math.min(r.wave ? Math.max(T.waitMin, r.pace) : T.vMin, r.low + T.waitRamp * DT); // after a wait he gets going again, he doesn't leap
            const push = pushed(r, T), bank = c.creeks.length > 0 && !(r.wind > 0) && bankAt(c, r.x, T);
            if (push > r.v && !(bank && push > T.bankV)) r.v += (push - r.v) * Math.min(1, T.push * DT);
            if (heap && r.wind > 0) { if (!(r.sunk >> heap.i & 1)) { r.sunk |= 1 << heap.i; say(r, { type: 'burst', what: 'heap', i: heap.i }); } heap = null; }      // the wind takes him straight through
            if (heap && !r.done) {                          // whump: he sinks in, and ploughs out the other side by himself
                if (!(r.sunk >> heap.i & 1)) { r.sunk |= 1 << heap.i; r.brushes++; r.muffs++; r.streak = 0; say(r, { type: 'heap', long: heap.long, hit: r.v }); spill(r, T); }
                r.v += (T.heapV - r.v) * Math.min(1, T.heapK * DT); r.low = T.heapV; r.puffT = 0.35;
            }
            if (r.deep && !heap) zip(r, T.backT, T.backV);
            r.deep = !!heap && !r.done;
            if (floe && !(r.wind > 0)) r.v += (T.floeV - r.v) * Math.min(1, T.floeK * DT);
            else if (bank && r.v > T.bankV) r.v += (T.bankV - r.v) * Math.min(1, T.bankK * DT);
            wade(r, water, T);
            if (r.snowed > 0) { r.v += (T.dumpV - r.v) * Math.min(1, T.heapK * DT); r.low = T.dumpV; r.puffT = 0.35; if (r.snowed <= DT) zip(r, T.backT, T.backV); }
            if (r.tangle > 0) { r.v += (T.tangleV - r.v) * Math.min(1, T.heapK * DT); r.low = Math.min(r.low, T.tangleV); }
            if (r.cloud > 0 && r.v > T.cloudV) r.v += (T.cloudV - r.v) * T.cloudK * DT;
            if (!r.done) r.v = clamp(r.v, r.low, T.most);
            r.x += r.v * cos * DT;
            if (r.route === 'high' && !onDeck(c, r.x)) r.route = 'low';
            r.y = groundY(c, r.route, r.x);
        }

        if (!r.done) {
            if (r.wireX) wire(r, c, T);
            treats(r, x0, c, T);
            if (c.things.length || c.bells.length) meet(r, x0, c, T);
        }
        if (r.nog > 0 || r.wind > 0) { r.nog = Math.max(0, r.nog - DT); r.wind = Math.max(0, r.wind - DT); if (!r.wind && r.hat === 'magic') { r.hat = ''; say(r, { type: 'calm' }); } }
        for (const b of c.bars) if (x0 < b.x && r.x >= b.x && r.y < b.hi) {
            r.brushes++; r.puffT = T.puff; r.streak = 0;
            if (r.air) r.vx *= T.brush; else r.v = Math.max(Math.min(r.low, T.vMin), r.v * T.brush);
            say(r, { type: 'brush' });
        }
        atLine(r, x0, c);
    }
    function atLine(r, x0, c) {
        if (r.done || r.x < c.length) return;               // cross the line part-way through a tick
        r.done = (r.tick - 1 + (c.length - x0) / Math.max(1e-9, r.x - x0)) * DT;
        say(r, { type: 'finish' });
    }
    // the speed a power-up is pushing him towards, or 0
    const pushed = (r, T) => r.done ? 0 : Math.max(r.wind > 0 ? T.windV : 0, r.nog > 0 ? Math.max(T.nogV, r.nogTo) : 0, r.zip > 0 ? r.zipV : 0);
    const zip = (r, secs, v) => { if (r.zip > 0 && r.zipV > v) return; r.zip = Math.max(secs, r.zipV === v ? r.zip : 0); r.zipV = v; };     // a weaker push never spoils a stronger one
    function take(r, what, p, T) {
        if (!what) return;
        if (r.events) r.took.push(what);                    // not for a look ahead (ghost)
        gain(r, what, T);
        say(r, { type: what, i: p.i }); if (what === 'straw') spill(r, T);
    }
    function gain(r, what, T) {
        if (what === 'nog') { // on top of the speed he has, so that it is felt by whoever is quick already: less for the first of the three, more for one who is behind
            const v = r.air ? r.vx : r.v; r.nog = T.nogT; r.nogTo = clamp(v + lerp(T.nogUp[0], T.nogUp[1], clamp(r.lagging / T.nogFar, 0, 1)), T.nogV, T.nogTop); r.nogOff = 1 - Math.max(v, T.nogV) / Math.max(v, r.nogTo);
        }
        else if (what === 'magic') { r.wind = T.windT; r.hat = 'magic'; }
        else if (what === 'straw') { r.pack = T.packT; r.hat = 'straw'; r.nog = r.wind = r.zip = r.snowed = 0; r.deep = r.slow = r.swim = false; r.streak = 0; }
        else if (what === 'bells') zip(r, T.burstT, T.burstV);
        else if (what === 'snowball') r.armed = true;       // the race throws it for him
        else if (what === 'bauble' || what === 'lights' || what === 'cloud') r.armed = what;
    }
    // Mugs, hats and gifts. A good one that hangs high is his if he was clearly off the snow anywhere near it. The straw hat has to be
    // jumped into, right where it hangs.
    function treats(r, x0, c, T) {
        const p = c.picks[r.pickI], g = c.gifts[r.giftI];
        if (!(p && r.x > p.x - T.before) && !(g && r.x > g.x - T.before)) return;
        const up = r.y - groundY(c, 'low', r.x) > T.reach; if (up) r.upX = r.x;
        if (p && r.x >= p.x) {
            const good = p.high && p.high !== 'straw', mine = good ? r.upX >= p.x - T.before : up;
            if (mine || !good || r.x >= p.x + T.after) { r.pickI++; if (r.x < p.x + T.after + 1) take(r, mine ? p.high : p.low, p, T); }
        }
        if (g && r.x >= g.x) {
            const mine = g.route === 'high' ? r.y > g.y - 0.6 : r.upX >= g.x - T.before;       // on a bridge it hangs right in his way
            if (mine || g.route === 'high' || r.x >= g.x + T.after) { r.giftI++; if (mine && r.x < g.x + T.after + 1) open(r, g, T); }
        }
    }
    function open(r, g, T) {
        if (!r.due) return;
        r.gifts++; if (r.events && (r.due === 'nog' || r.due === 'magic')) r.took.push(r.due);
        say(r, { type: 'gift', i: g.i, what: r.due });
        gain(r, r.due, T);
    }
    // Everything else he may come to in this tick. Each of the lists is in order, so only the next one of each can matter.
    function meet(r, x0, c, T) {
        const bells = c.bells;
        while (r.bellI < bells.length && bells[r.bellI].x <= r.x) { const b = bells[r.bellI++]; if (b.x > x0) ring(r, b, c, T); }
        const m = c.ramps[r.rampI];
        if (m && r.x >= m.x) { r.rampI++; if (!r.air && x0 < m.x) launch(r, m, false, c, T); }
        const s = c.strips[r.stripI];
        if (s && r.x >= s.a) {
            if (r.x >= s.b) r.stripI++;
            else if (!r.air && r.route === 'low') {         // the longer he is on it, the longer the push: coming down on its last metre is not worth much
                if (r.zoomI !== s.i) { r.zoomI = s.i; r.zooms++; say(r, { type: 'zoom', i: s.i }); }
                zip(r, Math.min(T.stripT, (r.zipV === T.stripV ? r.zip : 0) + DT * (1 + T.stripT * 9 / (s.b - s.a))), T.stripV);
            }
        }
        const b = c.boughs[r.boughI];
        if (b && r.x >= b.a) {
            const h = r.air ? r.y - groundY(c, 'low', r.x) : 0;
            if (r.x >= b.b) { r.boughI++; if (h < T.boughAt) say(r, { type: 'under', i: b.i }); }
            else if (h > T.boughAt && h < T.boughTop) { r.boughI++; dump(r, b, T); }
        }
        if (c.rollers.length) tumble(r, c, T);
    }
    // Ding. Each one is a tiny push and goes into his bag, and all of a trail is a small whoosh.
    function ring(r, b, c, T) {
        const over = onDeck(c, r.x) && (r.route === 'high' || r.air && r.y > sample(c.high, c.n, r.x) - 0.35);
        if (Math.abs(r.y + T.bellH - b.y) > T.ring[b.kind !== 'low' && r.air ? 1 : 0] || (b.route === 'high') !== over && onDeck(c, b.x)) return;
        if (r.trail !== b.trail) { r.trail = b.trail; r.rung = 0; }
        r.rung++; r.bells++; const more = r.bag < T.bag; if (more) r.bag++;
        const high = b.route === 'high', push = high ? T.deckV : T.bellV, top = high ? T.deckTop : T.bellTop;
        if (r.air) r.vx = Math.max(r.vx, Math.min(top, r.vx + push)); else r.v = Math.max(r.v, Math.min(top, r.v + push));
        say(r, { type: 'bell', i: b.i, trail: b.trail, k: b.k, n: b.n, bag: r.bag }); if (more && r.bag === T.bag) say(r, { type: 'full' });
        if (b.k === b.n - 1 && r.rung >= b.n * (b.kind === 'low' ? 1 : 0.8)) {     // one missed in a long arch is forgiven
            r.tunes++; zip(r, T.tuneT[0] + T.tuneT[1] * b.n, T.tuneV[b.kind === 'fly' || high ? 1 : 0]); say(r, { type: 'tune', trail: b.trail, n: b.n });
        }
    }
    // A heap, a swim, a roller, a straw hat, a snowball: some of the bells he carries fall out into the snow. A branch takes none
    function spill(r, T) { const n = Math.min(T.spill, r.bag); if (n) { r.bag -= n; say(r, { type: 'spill', n }); } }
    // In the water he bobs along on his belly. A press is a leap like a fish. On the far side he climbs out slowly, dripping.
    function wade(r, water, T) {
        if (water && r.wind > 0) { if (r.wetK !== water.no) { r.wetK = water.no; say(r, { type: 'skim', x: r.x }); } return; }     // the wind takes him over it like a skipping stone
        if (water) {
            if (!r.swim) { r.swim = true; r.streak = 0; const again = r.wetK === water.no; if (!again) { r.dips++; r.muffs++; } say(r, { type: 'splash', hit: r.v, again }); if (!again) spill(r, T); r.wetK = water.no; }
            r.v += (T.swimV - r.v) * Math.min(1, T.swimK * DT); r.low = T.swimV; r.climb = T.climbT; r.wet = T.wetT;
        } else if (r.swim) { r.swim = false; say(r, { type: 'climb' }); }
        if (!water && r.climb > 0) { r.climb = Math.max(0, r.climb - DT); r.v = Math.min(r.v, T.climbV); r.low = Math.min(r.low, T.climbV); if (!r.climb) zip(r, T.backT, T.backV); }
    }
    // Whump: the branch lets go of all its snow, on him.
    function dump(r, b, T) {
        if (r.wind > 0) { say(r, { type: 'burst', what: 'bough', i: b.i }); return; }
        r.dumps++; r.muffs++; r.streak = 0; r.snowed = T.dumpT + 0.15;     // the first moment is the way down
        r.vx *= 0.5; r.fly = Math.min(r.fly, 4.5); r.vy = Math.min(r.vy, -4); r.big = false;
        say(r, { type: 'dump', i: b.i });
    }
    // His own giant snowball. It sets off when he gets near, so where he catches it up depends on how fast he comes.
    function tumble(r, c, T) {
        const b = c.rollers[r.rollI]; if (!b) return;
        if (r.rollFrom < 0) {
            if (r.x < b.a - T.rollSee) return;
            r.rollFrom = r.tick; if (r.events) r.rolls[b.i] = { from: r.tick, gone: 0 };
            say(r, { type: 'rumble', i: b.i });
        }
        const x = b.a + T.rollV * (r.tick - r.rollFrom) * DT, gap = x - r.x;
        const next = gone => { r.rollI++; r.rollFrom = -1; if (gone && r.events && r.rolls[b.i]) r.rolls[b.i].gone = r.tick; };     // one he has hopped over goes on rolling behind him
        if (x > b.b) { next(true); say(r, { type: 'poof', i: b.i, x }); return; }       // it got away, and fell to pieces
        if (gap > b.w) return;
        if (gap < -b.w) { next(false); if (r.air) r.leapt = true; return; }
        const h = r.air ? r.y - groundY(c, 'low', r.x) : 0;
        if (r.wind > 0 && h < b.tall) { next(true); say(r, { type: 'burst', what: 'roller', i: b.i }); return; }
        if (h > b.clear) { if (r.vy < 1 && h < b.tall) { r.vy = T.boing; r.leapt = true; say(r, { type: 'boing', i: b.i }); } return; }
        next(true); r.spins++; r.muffs++; r.streak = 0; r.roll = T.rollT; bowled(r, T);
        say(r, { type: 'rolled', i: b.i }); spill(r, T);
    }
    function bowled(r, T) { r.air = r.swim = r.deep = r.slow = r.big = false; r.route = 'low'; r.v = T.rollIn; r.snowed = r.zip = 0; }
    // Rolled up in it: round he goes, once, and out he comes, still going the right way. A press is a wriggle.
    function rolled(r, fresh, c, T) {
        r.roll -= DT; r.asked = -99;
        if (fresh) { r.roll -= T.wriggle; say(r, { type: 'wriggle' }); }
        r.v = T.rollIn; r.x += r.v * DT; r.y = groundY(c, 'low', r.x);
        if (r.roll > 0) return;
        r.roll = 0; r.air = true; r.airT = 0; r.vx = r.fly = T.spitV; r.vy = T.spitUp; r.hopAt = r.tick; r.hopX = r.x; r.over = r.leapt = false; r.lifts = 0; r.low = T.vMin;
        say(r, { type: 'spat' });
    }
    // What somebody else's things do to him. The big glass ball: head over heels, once, as in a snowball that rolls.
    function bumped(r, T) { r.muffs++; r.hits++; r.streak = 0; r.roll = T.bumpT; bowled(r, T); }
    // The string of lights lies across his way at wireX. Over it, or into it: then it trails along behind him until it comes off
    function wire(r, c, T) {
        if (r.x < r.wireX) { r.coming = (r.wireX - r.x) / Math.max(3, r.air ? r.vx : r.v); return; }
        const how = r.wind > 0 ? 'wind' : r.pack > 0 || r.roll > 0 || r.swim ? 'busy' : r.air && r.y - groundY(c, r.route, r.x) > T.duck ? 'air' : '';
        r.wireX = r.coming = 0;
        if (how) { say(r, { type: 'dodge', id: r.comingId, how, what: 'lights' }); return; }
        r.muffs++; r.hits++; r.streak = 0; r.tangle = T.tangleT; say(r, { type: 'tangled', id: r.comingId }); spill(r, T);
    }
    // Tangled up, or snowed on by a cloud of his own: both pass by themselves, and each press shakes some of it off. The wind of the magic hat blows the cloud away
    function bothered(r, fresh, T) {
        if (r.tangle > 0) { r.tangle = Math.max(0, r.tangle - DT - (fresh ? T.untangle : 0)); if (fresh) say(r, { type: 'jingle' }); if (!r.tangle) { zip(r, T.backT, T.backV); say(r, { type: 'loose' }); } }
        if (r.cloud > 0) { r.cloud = r.wind > 0 || r.done ? 0 : Math.max(0, r.cloud - DT - (fresh ? T.shoo : 0)); if (fresh) say(r, { type: 'shoo' }); if (!r.cloud) say(r, { type: 'clears' }); }
    }
    // A snowball in the face: some speed gone, and he goes on.
    function splat(r, T) {
        r.splats++; r.muffs++; r.hits++; r.streak = 0; r.splatT = 0.7; r.puffT = T.puff;
        if (r.air) r.vx = Math.max(T.splatMin, r.vx * T.splatV); else { r.v = Math.max(Math.min(r.v, T.splatMin), r.v * T.splatV); r.low = Math.min(r.low, T.splatMin); }
        r.fly = Math.min(r.fly, T.fly);
    }
    // Packed into three snowballs under a straw hat. He drops to the snow, slides to a stop and stands
    // there. It passes by itself; every tap shakes some of it off.
    function packed(r, fresh, c, T) {
        r.pack -= DT; r.asked = -99;
        if (fresh) { r.pack -= T.shake; say(r, { type: 'shake' }); }
        if (r.air) {
            r.vx *= 0.88; r.vy = Math.min(r.vy, 1) - T.drop * DT; r.x += r.vx * DT; r.y += r.vy * DT;
            const g = groundY(c, 'low', r.x);
            if (r.y <= g) { r.y = g; r.air = false; r.route = 'low'; r.v = 0; r.landT = 0; say(r, { type: 'plop' }); }
        } else { r.v *= 0.86; r.x += r.v * DT; r.y = groundY(c, 'low', r.x); }
        if (r.pack <= 0) {
            r.pack = r.air ? DT : 0;                        // not before he is down
            if (!r.pack) { r.hat = ''; r.v = r.low = T.packV; say(r, { type: 'free' }); }
        }
    }
    // Uppah! Straight up, on top of what the slope gives: from a rise that is a big one.
    function uppah(r, c, T, size) {
        let s = 0;
        if (!r.air) { s = slopeAt(c, r.route, r.x); const cos = 1 / Math.sqrt(1 + s * s); r.vx = r.v * cos; r.vy = r.v * s * cos; }
        const from = r.swim ? 'water' : r.deep ? 'heap' : r.snowed > 0 ? 'snow' : r.tangle > 0 ? 'lights' : '';
        r.vy = Math.max(r.vy, -1) + (r.swim ? T.wetUp : from ? T.heapUp : T.uppah) * size;         // the same hop on the way down a slope as on the flat
        if (r.air === false && r.x > 0 && c.creeks.length && floeAt(c, r.x)) r.vx = Math.min(r.vx, T.floeV);   // tap, tap, tap: always as far
        if (r.landT > T.breath) r.vain = 0; else if (r.vain >= T.vain) r.vx = Math.min(r.vx, T.tired);     // drumming away without looking
        r.fly = r.swim ? T.wetFly : r.snowed > 0 || r.tangle > 0 ? 4.5 : T.fly;
        r.deep = r.swim = r.big = r.leapt = false; r.lipT = 0;
        r.air = true; r.airT = 0; r.asked = -99; r.hopAt = r.tick; r.hopX = r.x; r.flapAt = r.lifts = 0; r.uppahs++; r.over = size === 1 && s > T.climb;
        say(r, { type: 'uppah', up: clamp(s / 0.3, 0, 1), size, from });
    }
    // The player's help on Easy: a press in the air is a little hop as well. It ends where any flight ends, so what it carries him over counts.
    // Not under a branch's snow, or right before a branch; and not when he is all but down: that press is an early one, and gets him a real hop
    function lifted(r, c, T) {
        if (!T.lift || r.lifts >= T.lifts || r.snowed > 0 || r.done) return false;
        const b = c.boughs[r.boughI]; if (b && b.a - r.x < T.hush) return false;
        const under = x => { const y = onDeck(c, x) ? sample(c.high, c.n, x) : NaN; return r.y > y - 0.35 ? y : sample(c.low, c.n, x); };
        if (r.vy < 0 && r.y + r.vy * T.early <= under(r.x + r.vx * T.early)) return false;
        const up = Math.max(T.liftLow, Math.min(T.uppah * T.lift * T.lessen ** r.lifts, Math.sqrt(2 * T.rise * Math.max(0, T.liftTop - r.y + under(r.x)))));
        if (r.vy >= up) return false;                       // he is on his way up quicker than that already
        r.vy = up; r.lifts++; r.asked = -99;
        say(r, { type: 'flap', lift: true, n: r.lifts });
        return true;
    }
    // Off the lip of a ramp: a throw of its own, or with an uppah right there the biggest flight there is.
    function launch(r, m, big, c, T) {
        const late = r.air;                                 // he is up already: the press only just came
        if (!late) { const s = slopeAt(c, 'low', Math.min(r.x, m.x - 0.2)), cos = 1 / Math.sqrt(1 + s * s); r.vx = r.v * cos; r.vy = Math.max(0, r.v * s * cos); r.y = Math.max(r.y, groundY(c, 'low', Math.min(r.x, m.x))); r.hopX = Math.min(r.x, m.x); r.airT = 0; r.leapt = false; }
        r.vy += (big ? T.rampUp : T.rampSelf) - (late ? T.rampSelf : 0);
        r.fly = big ? T.rampV * (1 + T.bagRamp * r.bag) : T.rampFly; r.big = big; r.lipT = big ? 0 : T.lipLate + DT;
        r.air = true; r.asked = -99; r.hopAt = r.tick; r.flapAt = r.lifts = 0; r.over = big; r.deep = r.swim = false;
        if (big) { r.uppahs++; r.flights++; say(r, { type: 'uppah', up: 1, size: 1, from: 'ramp' }); }
        say(r, { type: 'launch', i: m.i, big });
    }
    // what this hop has carried him over from one side to the other: the word for it, or nothing
    function cleared(r, c, T) {
        if (r.big) return 'ramp';
        for (const w of c.creeks) if (r.x >= w.a && r.hopX < w.b) for (const g of w.gaps) if (r.hopX < g.wet && r.x >= g.dry && r.x < w.b + 25) return 'creek';
        for (const h of c.heaps) if (r.hopX < h.a && r.x >= h.b) return 'heap';
        return r.leapt ? 'roller' : '';
    }
    // Is he just passing the spot, on this rise, where a finger left down hops him again?
    function climbing(r, c, T) {
        const list = r.route === 'high' && onDeck(c, r.x) ? c.rises.high : c.rises.low, next = r.x + r.v * DT;
        for (const k of list) { const at = k.a + T.againAt * (k.x - k.a); if (r.x < at && next >= at) return true; if (k.a > r.x) return false; }
        return false;
    }

    // Going up under the bridge: its planks stop you, and that is all they do. Where the deck comes
    // down to meet the snow there is no room underneath, so there you may pass.
    function duck(r, x0, y0, c) {
        if (!onDeck(c, r.x)) return;
        const d = sample(c.high, c.n, r.x), was = onDeck(c, x0) ? sample(c.high, c.n, x0) : d;
        if (y0 >= was - 0.35 || d - sample(c.low, c.n, r.x) < 1.6 || r.y <= d - 1.2) return;
        r.vy = Math.min(r.vy, 0);
        r.y = Math.max(d - 1.2, Math.min(r.y, y0 - 6 * DT)); // eased, for a hat that comes in a little high
    }

    // coming down: the deck catches you only from above, and never on your way up past it
    function touch(r, x0, y0, held, c, T) {
        let land = null;
        if (onDeck(c, r.x)) {
            const d = sample(c.high, c.n, r.x), was = onDeck(c, x0) ? sample(c.high, c.n, x0) : d;
            if (r.y <= d && y0 >= was - 0.35 && r.vy <= r.vx * slopeAt(c, 'high', r.x)) land = 'high';
        }
        if (!land && r.y <= sample(c.low, c.n, r.x)) land = 'low';
        if (!land) return;
        const s = slopeAt(c, land, r.x), cos = 1 / Math.sqrt(1 + s * s);
        const along = (r.vx + r.vy * s) * cos, hit = Math.max(0, (r.vx * s - r.vy) * cos), flown = r.airT;
        r.v = clamp(flown < 0.75 && along < r.vx ? lerp(along, r.vx, T.soft) : along, Math.min(r.low, T.vMin), T.most);
        r.air = false; r.route = land; r.y = groundY(c, land, r.x); r.landT = 0;
        // how square you meet the snow: 0 is right along the slope, 1 is flat on your belly
        const square = hit / Math.max(1, Math.hypot(r.vx, r.vy));
        let how = 'land';
        if (r.big && flown > 1.2) zip(r, T.rampT, T.stripV);
        const over = c.play === 'heaps' && cleared(r, c, T);        // what he has just sailed over, whole
        if (c.play === 'heaps') { if (over) { how = 'swoosh'; r.v += T.swoosh; r.swooshes++; r.streak++; r.best = Math.max(r.best, r.streak); } }    // stars for something cleared whole, and for nothing else
        else if (land === 'high' && c.forks.some(f => r.hopX <= f.deck + 0.5 && r.x >= f.deck && r.x <= f.end)) { how = 'swoosh'; r.streak++; r.best = Math.max(r.best, r.streak); }  // over the gap and onto the bridge: always worth a cheer, never a flop
        else if (square > T.flop && flown > T.flopAir && land !== 'high') { how = 'flop'; r.v = Math.max(T.vMin, along * T.flopKeep); r.flops++; r.puffT = T.puff; r.streak = 0; }
        else if (flown > T.settle && square < T.clean && s < -0.1 && r.over && !(r.flapAt && (r.tick - r.flapAt) * DT > T.early)) { how = 'swoosh'; r.v += T.swoosh; r.swooshes++; r.streak++; r.best = Math.max(r.best, r.streak); }
        else if (flown > T.settle) r.streak = 0;
        r.vain = over ? 0 : r.vain + 1;                              // how many in a row went over nothing
        say(r, { type: how, hit, square, flown, held, route: land, streak: r.streak, over: over || '' });
        const floe = c.creeks.length && land === 'low' ? floeAt(c, r.x) : null; if (floe) say(r, { type: 'floe', i: floe.i, k: floe.k });
    }

    // ── bots ─────────────────────────────────────────────────────────────────────────────────
    const ghost = r => Object.assign({}, r, { events: null });
    // where you are between a foot (0), a top (1) and the next foot (2)
    function beat(c, route, x) {
        const list = route === 'high' && onDeck(c, x) ? c.rises.high : c.rises.low;
        let top = 0;
        for (const k of list) {
            if (x < k.a) return 1 + (x - top) / (k.a - top);
            if (x < k.x) return (x - k.a) / (k.x - k.a);
            top = k.x;
        }
        return 1;
    }
    // where you come down if the finger stays as it is, and whether that is on the bridge
    function fall(r, held, c, T) {
        let x = r.x, y = r.y, vx = r.vx, vy = r.vy, deck = onDeck(c, x), over = deck && y > sample(c.high, c.n, x) - 0.35;
        const h = 2 * DT, wings = c.play === 'wings', to = pushed(r, T);
        for (let i = 0; i < 110; i++) {
            if (T.fly) vx += through(vx, held, to, r, T) * h;
            vy -= (held === wings ? T.drop : vy > 0 ? T.rise : glide(r, T)) * h; x += vx * h; y += vy * h;
            const on = onDeck(c, x), d = on ? sample(c.high, c.n, x) : 0;
            if (on && !deck) over = y > d - 0.35;
            deck = on;
            if (on && over && y <= d) return { x, high: true };
            if (y <= sample(c.low, c.n, x)) return { x, high: false };
        }
        return { x, high: false };
    }
    // What a rider who understands the rule wants to do right now. On the snow: press once they are
    // `at` this share of the way up a rise. In the air: hang on until letting go would bring them
    // down `far` this share of the way down the other side. low(crest): stay down for this one.
    function wants(r, c, T, o) {
        if (c.play) return (c.play === 'heaps' ? wantsOver : wantsWings)(r, c, T, o);
        const at = o.at === undefined ? 0.45 : o.at, far = o.far === undefined ? 0.3 : o.far;
        if (!r.air) {
            if (r.held) return false;                       // a finger left down has to come up first
            for (const k of c.crests) if (r.x >= k.a && r.x < k.x && o.low && o.low(k)) return false;
            if (c.bars.some(b => b.x > r.x + 0.8 && b.x < r.x + 2.6)) return true;      // still on the snow, and a bar right there
            const b = beat(c, r.route, r.x), lip = c.forks.some(f => r.x < f.x0 && r.x > f.x0 - 9);
            return b >= (lip ? 0.8 : at) && b < (lip ? 1.12 : Math.max(0.97, at + 0.15));     // for a bridge, right at the flag
        }
        if (!r.held) return false;
        const to = fall(r, false, c, T);
        if (c.bars.some(b => b.x > r.x && b.x < r.x + 14 && to.x < b.x + 0.8)) return true;         // hang on until he is over the bar
        for (const f of c.forks) if (r.x > f.x0 - 14 && r.x < f.deck + 3 && !(o.low && o.low(c.crests.find(k => k.fork === f)))) return !to.high;
        let k = c.crests.find(q => r.x < q.x); const was = c.crests.filter(q => q.x <= r.x).pop();
        if (was && r.x < was.end && (!k || to.x < k.a + 0.3 * (k.x - k.a))) k = was;     // already over the top
        return !k || to.x < k.x + far * (k.end - k.x);
    }
    // The heaps rules. On the snow: does something right ahead ask for a press? In the air: hang on until letting go would bring him
    // down past it. o.skip(k): he muffs thing number k; o.itch(k): he hops where he should stay down.
    function wantsOver(r, c, T, o) {
        if (r.pack > 0 || r.roll > 0) return !r.held && r.tick % 14 === 0;       // tap, tap, tap: shake it off
        if (!r.air) return !r.held && pressNow(r, c, T, o);
        return r.held && hangOn(r, c, T, o);
    }
    const firstAt = (c, x) => c.next[clamp(Math.floor(x / 4), 0, c.next.length - 1)];
    const rollerAhead = (r, c, T) => { const b = c.rollers[r.rollI]; return b && r.rollFrom >= 0 ? b.a + T.rollV * (r.tick - r.rollFrom) * DT - r.x : 1e9; };
    function pressNow(r, c, T, o) {
        const x = r.x, skip = k => !!o.skip && o.skip(k, r);
        if (r.swim) return !skip(r.wetK);                   // out of the water like a fish
        if (r.coming > 0.08 && r.coming < 0.32 && !(o.duck && !o.duck(r.comingId))) return true;       // a snowball: be in the air when it lands
        const gap = rollerAhead(r, c, T);
        if (gap < 9) { const b = c.rollers[r.rollI], t = (gap - b.w) / Math.max(0.5, r.v - T.rollV); if (t < (b.big ? 0.3 : 0.2) && t > -0.1 && !skip(b.no)) return true; }
        for (let i = firstAt(c, x); i < c.things.length; i++) {
            const t = c.things[i];
            if (t.a > x + 4) break;
            if (x >= t.b) continue;
            if (t.kind === 'over') {
                if (r.wind * T.windV > t.b - x) continue;   // the wind will take him through it, or over it
                const lead = !t.wet && o.lead || t.lead;    // the quicker he comes, the sooner he presses
                if ((r.deep && x >= t.a || x > t.a - lead * clamp(0.14 * r.v, 0.8, 2) && x < t.a + (t.wet ? 0.25 : 0)) && !skip(t.k)) return true;
            } else if (t.kind === 'down') { if (o.itch && x > t.a - 2.4 && x < t.a - 0.8 && o.itch(t.k, r)) return true; }
            else if (x < t.a) continue;
            else if (t.kind === 'pick') { if (o.high ? o.high(t.ref, r) : t.ref.high && t.ref.high !== 'straw') return true; }        // hop for the high one, or stay down for the low one
            else if (t.kind === 'gift') { if (!o.gift || o.gift(t.k)) return true; }
            else if (t.kind === 'arch') { if (!skip(t.k) && (!o.bells || o.bells(t.k))) return true; }
            else if (t.kind === 'ramp') { if (!skip(t.k)) return true; }
            else if (t.kind === 'fork') { if (!stayLow(c, t.ref, o)) return true; }
        }
        return (r.cloud > 0 || r.tangle > 0) && !(o.duck && !o.duck(r.comingId)) && !awkward(c, x + r.v * 0.62);      // shoo! But not into the next heap
    }
    const stayLow = (c, f, o) => !!o.low && !!o.low(c.crests.find(k => k.fork === f));
    function hangOn(r, c, T, o) {
        const from = r.hopX, gap = rollerAhead(r, c, T), on = () => !awkward(c, fall(r, true, c, T).x) || awkward(c, fall(r, false, c, T).x);
        if (gap < 5 && c.rollers[r.rollI].big) return true;
        for (let i = firstAt(c, from); i < c.things.length; i++) {
            const t = c.things[i];
            if (t.a > from + 5) break;
            if (t.kind === 'over') { if (t.a > from - (t.wet ? 0.4 : 0)) return fall(r, false, c, T).x < t.b + t.tail; }
            else if (t.kind === 'ramp') { if (r.big && from >= t.a - 1) return on(); }
            else if (from < t.a || from >= t.b) continue;
            else if (t.kind === 'arch') return t.long && on();
            else if (t.kind === 'fork') return !stayLow(c, t.ref, o) && !fall(r, false, c, T).high;
        }
        return false;
    }
    // would coming down at x mean a swim, a heap, or a branch in the face, or no time to hop the next one?
    function awkward(c, x) {
        for (let i = firstAt(c, x - 2); i < c.things.length; i++) { const t = c.things[i]; if (t.a > x + 4) return false; if ((t.kind === 'over' || t.bough) && x > t.a - (t.bough ? 1.5 : 4) && x < t.b + (t.bough ? 2 : 0)) return true; }
        return false;
    }
    // Game B: heavy all the way down, let go a little way up the next rise, and fold up again as soon
    // as that brings you down on the far side.
    function wantsWings(r, c, T, o) {
        const here = c.crests.findIndex(q => r.x + 2 < q.end);
        if (o.skip && here >= 0 && r.x + 2 > c.crests[here].a && o.skip(here, r)) return false; // muffed: lets go before the rise has begun and forgets to tuck again
        if (r.air) { const x = fall(r, true, c, T).x, k = c.crests.find(q => x < q.end); return !k || x > k.x + (o.dive || 0.06) * (k.end - k.x); }
        const k = c.crests.find(q => r.x < q.end);
        if (!k || r.x < k.a || r.x >= k.x) return true;
        return (r.x - k.a) / (k.x - k.a) < (o.lift || 0.4);
    }
    //   sigma: timing error in seconds; bias: habitually late (+) or early (-); miss: chance of not
    //   noticing a rise at all; rest: chance of just enjoying the ride for a while.
    function makeBot(o, c, seed) {
        const R = rng(seed), lead = 0.13, queue = [], picks = c.crests.map(k => o.high !== undefined && k.fork ? R() < o.high : true);
        const plan = { at: o.at, far: o.far, low: k => k.fork && !picks[c.crests.indexOf(k)] };
        if (c.play) { // slip: how often he muffs a thing altogether; first: what he does at the very first one
            const many = Math.max(c.crests.length, c.things.length), lots = Array.from({ length: many }, () => R()), more = Array.from({ length: many }, () => R());
            plan.lead = o.lead; plan.lift = o.lift; plan.dive = o.dive;
            const hats = c.picks.map(() => R());            // and which hat he goes for: mostly the right one, less often when he is well ahead
            plan.high = (p, r) => {
                if (p.high === 'nog') return hats[p.i] < (o.thirst === undefined ? 0.8 : o.thirst);
                if (!p.high || !p.low) return false;
                const fooled = r.slip > 0.6 ? Math.max(r.slip, o.fooled || 0) : r.slip === 0 ? 0 : o.fooled === undefined ? 0.3 : o.fooled, right = p.high !== 'straw';
                return hats[p.i] < fooled ? !right : right;
            };
            plan.skip = (k, r) => k === 0 && o.first !== undefined ? o.first : lots[k] < (r.slip < 0 ? o.slip || 0 : r.slip);
            plan.itch = (k, r) => k === 0 && o.first !== undefined ? o.first : lots[k] < (r.slip < 0 ? o.itch || 0 : r.slip * 0.3);        // a bough or a strip is much easier to get right: do nothing
            plan.gift = k => more[k] < (o.thirst === undefined ? 0.8 : o.thirst);
            plan.bells = k => more[k] < (o.bells === undefined ? 0.8 : o.bells);
            plan.duck = id => more[id % many] < (o.duck === undefined ? 0.6 : o.duck);
        }
        const rests = [];
        for (let x = 14; x < c.length - 6; x += 12) if (R() < (o.rest || 0)) rests.push([x, x + 5 + 5 * R()]);
        let want = false, now = false, skip = false;
        return (r, T) => {
            if (r.wave) { queue.length = 0; want = now = false; return false; }  // looking back and waving
            let w = want;
            if (r.tick % 3 === 0) {                         // they look ahead a moment, 20 times a second
                const g = ghost(r), n = Math.round(lead / DT);
                for (let i = 0; i < n && !g.done; i++) stepRider(g, now, c, T);
                w = (g.air || !rests.some(q => r.x >= q[0] && r.x < q[1])) && wants(g, c, T, plan);
            }
            if (w !== want) {
                want = w;
                if (w) skip = R() < (o.miss || 0);
                if (!skip) queue.push([r.tick + Math.max(0, Math.round((lead + (o.bias || 0) + (o.sigma || 0) * gauss(R)) / DT)), w]);
            }
            while (queue.length && queue[0][0] <= r.tick) now = queue.shift()[1];
            return now;
        };
    }

    // The family. Same body, same physics; only habits differ.
    const RIVALS = {
        snowman: { sigma: 0.10, at: 0.35, far: 0.45, rest: 0.18, high: 0.95 }, // loves the air, hangs on
        papa: { sigma: 0.08, at: 0.5, far: 0.2, rest: 0.2, high: 0.15 },       // short tidy hops, takes the brook
        gigi: { sigma: 0.10, at: 0.65, far: 0.3, rest: 0.18, high: 0.6 },      // leaves it late
    };

    // In the trials they show you the first one: the snowman does it right, the other one doesn't.
    const TRIAL_RIVALS = {
        ansel: { sigma: 0.09, first: false },
        snowman: { sigma: 0.09, first: false },
        papa: { sigma: 0.09, first: true },
        gigi: { sigma: 0.11, first: true },
    };

    // ── riders from elsewhere ────────────────────────────────────────────────────────────────
    // In a race on several phones everybody is worked out on exactly one of them. The others hear from there ten times a second how he is (report, hear) and in between ride him on
    // by the same rules. Whatever comes in was written on another phone: it is looked at before it is used, and thrown away whole if anything about it is odd.
    const BLANK = makeRider('', { low: new Float64Array(9), n: 9, forks: [], bells: [], picks: [], gifts: [], ramps: [], strips: [], boughs: [], rollers: [] }, TUNE, 0);
    const SENT = Object.keys(BLANK).filter(k => !['id', 'tick', 'held', 'events'].includes(k)), MORE = 3;       // what a rider is, in this order; and after it: does he wave, has he the help of Easy, and how often he has changed phones
    const WORDS = { route: ['low', 'high'], hat: ['', 'magic', 'straw'], due: ['', 'nog', 'magic', 'snowball', 'bauble', 'lights', 'cloud', 'bells'], armed: [false, true, 'bauble', 'lights', 'cloud'] };
    const INDEX = { bellI: 'bells', pickI: 'picks', giftI: 'gifts', rampI: 'ramps', stripI: 'strips', boughI: 'boughs', rollI: 'rollers' }, FINE = { v: 1, vx: 1, vy: 1 };
    const WITHIN = { vy: [-80, 40], slip: [-1, 1], aid: [-4, 4], hopX: [-99, 1e4], upX: [-99, 1e4], asked: [-99, 1e6], rollFrom: [-1, 1e6], trail: [-1, 999], wetK: [-1, 999], zoomI: [-1, 999], sunk: [-2147483648, 2147483647], nogOff: [0, 1] };
    for (const k of ['v', 'vx', 'low', 'pace', 'fly', 'zipV', 'nogTo']) WITHIN[k] = [0, 40];
    for (const k of ['puffT', 'zip', 'nog', 'wind', 'pack', 'climb', 'wet', 'lipT', 'snowed', 'roll', 'coming', 'splatT', 'tangle', 'cloud']) WITHIN[k] = [0, 20];
    const KINDS = ['snowball', 'bauble', 'lights', 'cloud'], ENDS = ['hit', 'keep', 'air', 'wind', 'busy', 'last', 'home', 'gone'];
    // What can happen to him, and what goes with it. n: a number, few: a small one, b: yes or no, w: a word, or the list of the course it is a number in. Not in here: his bells, which nobody sees but himself, and the
    // line, which is in what he is (done). Whom a thrown thing is from and to is not sent either: that is known by its id
    const NEWS = {
        burst: { what: 'w', i: 'n' }, heap: { long: 'b', hit: 'n' }, flap: { lift: 'b', n: 'few' }, uppah: { up: 'n', size: 'n', from: 'w' }, launch: { i: 'ramps', big: 'b' }, floe: { i: 'creeks', k: 'few' }, gift: { i: 'gifts', what: 'w' },
        zoom: { i: 'strips' }, under: { i: 'boughs' }, dump: { i: 'boughs' }, tune: { trail: 'n', n: 'n' }, spill: { n: 'few' }, skim: { x: 'n' }, splash: { hit: 'n', again: 'b' }, poof: { i: 'rollers', x: 'n' },
        dodge: { id: 'n', how: 'w', what: 'w' }, throw: { id: 'n', what: 'w', found: 'b' }, hit: { id: 'n', what: 'w' }, incoming: { id: 'n', secs: 'n', what: 'w' },
    };
    for (const k of ['land', 'swoosh', 'flop']) NEWS[k] = { hit: 'n', square: 'n', flown: 'n', held: 'b', route: 'w', streak: 'n', over: 'w' };
    for (const k of ['rumble', 'boing', 'rolled']) NEWS[k] = { i: 'rollers' };
    for (const k of ['nog', 'magic', 'straw']) NEWS[k] = { i: 'picks' };
    for (const k of ['tangled', 'keep', 'snowedon', 'bumped', 'splat']) NEWS[k] = { id: 'n' };
    for (const k of ['brush', 'calm', 'full', 'climb', 'wriggle', 'spat', 'jingle', 'loose', 'shoo', 'clears', 'shake', 'plop', 'free']) NEWS[k] = {};
    const SAID = ['', 'heap', 'bough', 'roller', 'water', 'snow', 'ramp', 'creek', 'low', 'high', 'nog', 'magic', 'straw', 'bells', ...KINDS, ...ENDS], has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, short = (v, fine) => Number.isInteger(v) ? v : fine ? Math.round(v * 1e4) / 1e4 : Math.round(v * 1e3) / 1e3;
    function pack(r, easy, turn) {
        const out = SENT.map(k => {
            const v = r[k];
            if (k === 'done') return v;                     // to the last digit: every phone has to have the same times
            if (WORDS[k]) return Math.max(0, WORDS[k].indexOf(v));
            if (k === 'took') return v.slice(-30).map(w => WORDS.due.indexOf(w === 'straw' ? '' : w)).join('');       // the straw hat is the one that is no gift
            if (k === 'rolls') return Object.keys(v).flatMap(i => [+i, v[i].from, v[i].gone]);
            return typeof v === 'boolean' ? +v : short(v, FINE[k]);
        });
        out.push(+!!r.wave, +!!easy, turn);
        return out;
    }
    // one thing that happened, as it is sent: { t: tick, e: which, ... } without whatever is 0 or empty. off: where an uppah was from, for from is a rider everywhere else
    function told(e, t) {
        const how = NEWS[e.type], o = { t, e: e.type };
        for (const k in how) if (e[k]) o[k === 'from' ? 'off' : k] = typeof e[k] === 'number' ? short(e[k]) : e[k] === true ? 1 : e[k];
        return o;
    }
    function untold(o, last, c) {
        if (!o || typeof o !== 'object' || !whole(o.t, 0, last) || typeof o.e !== 'string' || !has(NEWS, o.e)) return null;
        const how = NEWS[o.e], e = { type: o.e };
        for (const k in how) {
            const v = o[k === 'from' ? 'off' : k], is = how[k];
            if (is === 'w') { if (v !== undefined && !SAID.includes(v)) return null; e[k] = v || ''; continue; }
            if (v !== undefined && !Number.isFinite(v) && typeof v !== 'boolean') return null;
            const n = +(v || 0);
            if (is === 'b') e[k] = !!n; else if (is === 'n') e[k] = clamp(n, -1e4, 1e4); else if (is === 'few') e[k] = clamp(n, 0, 20); else { if (!whole(n, 0, c[is].length - 1)) return null; e[k] = n; }
        }
        if (o.e === 'floe' && !c.creeks[e.i].floes[e.k]) return null;
        return { t: o.t, e, key: JSON.stringify([o.t, o.e, e]) };
    }
    // A whole report, looked through: { tick, held, r, news, easy, turn }, or null. now: the tick here. A phone may be ahead, but not by more than a minute
    function unpack(m, c, now) {
        if (!Array.isArray(m) || m.length !== 4 || !whole(m[0], 0, now + 3600) || !(m[1] === 0 || m[1] === 1 || typeof m[1] === 'boolean') || !Array.isArray(m[2]) || m[2].length !== SENT.length + MORE || !Array.isArray(m[3]) || m[3].length > 60) return null;
        const r = {}, tick = m[0], list = m[2];
        for (let n = 0; n < SENT.length; n++) {
            const k = SENT[n], v = list[n];
            if (k === 'took') { if (typeof v !== 'string' || !/^[0-7]{0,30}$/.test(v)) return null; r.took = Array.from(v, d => WORDS.due[d] || 'straw'); continue; }
            if (k === 'rolls') {
                if (!Array.isArray(v) || v.length % 3 || v.length > 90) return null; r.rolls = {};
                for (let j = 0; j < v.length; j += 3) { if (!whole(v[j], 0, c.rollers.length - 1) || !whole(v[j + 1], 0, tick) || !whole(v[j + 2], 0, tick)) return null; r.rolls[v[j]] = { from: v[j + 1], gone: v[j + 2] }; }
                continue;
            }
            if (!Number.isFinite(v)) return null;
            if (WORDS[k]) { if (!whole(v, 0, WORDS[k].length - 1)) return null; r[k] = WORDS[k][v]; }
            else if (typeof BLANK[k] === 'boolean') r[k] = !!v;
            else if (INDEX[k]) { if (!whole(v, 0, c[INDEX[k]].length)) return null; r[k] = v; }
            else { const [a, b] = WITHIN[k] || [0, 1e6]; r[k] = k === 'x' || k === 'y' ? v : clamp(v, a, b); }
        }
        const [wave, easy, turn] = list.slice(SENT.length); if (!whole(wave, 0, 1) || !whole(easy, 0, 1) || !whole(turn, 0, 9)) return null;
        if (r.done && !(r.done > c.length / 40 && r.done <= tick * DT + 1e-6 && r.x > c.length - 1)) return null;       // 40 metres a second: nobody can ever be that fast
        const low = sample(c.low, c.n, r.x = clamp(r.x, 0, c.length + 140));
        r.y = r.air ? clamp(r.y, low, low + 30) : groundY(c, r.route, r.x); r.wave = !!wave; r.armed = false; if (r.rampI < 1) r.lipT = 0;
        const news = []; for (const o of m[3]) { const e = untold(o, tick, c); if (!e) return null; news.push(e); }
        return { tick, held: !!m[1], r, news, easy: !!easy, turn };
    }
    // what is sent about a thing that is thrown (Race.item), looked through in the same way
    function unwrap(m, now) {
        if (!m || typeof m !== 'object' || !whole(m.id, 1, 9999) || m.t !== undefined && !whole(m.t, 0, now + 3600)) return null;
        const t = m.t === undefined ? now : m.t;
        if (m.k === 'arm') return whole(m.from, 0, 2) && whole(m.to, 0, 2) && m.from !== m.to && KINDS.includes(m.kind) ? { k: 'arm', t, id: m.id, kind: m.kind, from: m.from, to: m.to, found: !!m.found } : null;
        if (m.k === 'fly') return Number.isFinite(m.secs) && m.secs > 0.1 && m.secs < 6 && (m.at === undefined || m.at === null || Number.isFinite(m.at)) ? { k: 'fly', t, id: m.id, secs: m.secs, at: m.at || 0 } : null;
        return m.k === 'end' && ENDS.includes(m.how) ? { k: 'end', t, id: m.id, how: m.how } : null;
    }
    // AFTER: ticks without news until his finger counts as up, and until he counts as gone. AHEAD: so many ticks he is ridden on at most when news of him comes in. EASE: the seconds in which what one sees runs after what is so;
    // JUMP: metres too many for that; BACK: up to so many he never slides backwards for it, he only goes slowly. WAIT: seconds more than it can take until something thrown is over, whatever has become of it
    const FINGER = 20, SILENT = 180, AHEAD = 45, EASE = Math.exp(-DT / 0.12), JUMP = 6, BACK = 1.5, WAIT = 2;

    // ── a race ───────────────────────────────────────────────────────────────────────────────
    // riders[1] is always the player, in the middle lane, whoever they are (me). Anybody but Ansel races
    // Ansel and the snowman; Ansel races the snowman and whoever turns up (near).
    // director: { make(race) } gives { step(race) }, called once a tick before anybody moves. It may set slip,
    // aid and wave on the rivals and nothing else. rivals.js sets it; without one the old rule below holds.
    // here: [yes or no, true, yes or no], for a race on several phones: which of them are worked out on this one. ids: who they all are, mark: the number of this phone (0 to 2). Without here nothing of all that is there.
    const plug = { director: null };
    class Race {
        constructor(o) {
            this.T = tuned(o.hill, o.tune);
            this.hill = o.hill;    // the director reads the level's own pace, if it has one
            this.seed = o.seed >>> 0;
            this.me = o.me || 'ansel';
            this.ids = o.ids ? o.ids.slice(0, 3) : [o.far || 'snowman', this.me, this.me !== 'ansel' ? 'ansel' : o.near || o.hill.rival || 'papa'];
            this.net = !!o.here; this.here = [0, 1, 2].map(i => i === 1 || !o.here || !!o.here[i]); this.mark = [0, 1, 2].includes(o.mark) ? o.mark : 0;
            const cast = o.hill.level ? CAST : {};          // in the six levels everybody is a little different
            this.Ts = this.ids.map(id => cast[id] ? bodied(this.T, cast[id]) : this.T);
            this.c = makeCourse(o.hill, this.Ts[1]);       // laid out for the player: the bells hang where his own hops go, high ones or low ones
            this.skill = SKILLS.includes(o.skill) && LEVELS.some(l => l.id === o.hill.id) ? o.skill : 'normal';        // easy, normal or hard. Only the six levels have the other two
            this.body = this.Ts[1];                        // the player's own body without help, which is what the course and the director go by
            if (this.skill === 'easy') this.Ts[1] = bodied(this.body, HELP);
            this.own = this.Ts.slice(); this.eased = [];    // the body of each, and the same with the help of Easy, for somebody who rides on Easy elsewhere
            this.cs = this.ids.map((id, i) => this.here[i] ? this.c : this.hung(o.hill, i));
            this.tempers = this.ids.map(id => cast[id] && cast[id].slips || [this.T.slipMore, this.T.slip, 0]);
            this.riders = this.ids.map((id, i) => makeRider(id, this.cs[i], this.Ts[i], this.c.start[this.here[i] ? i : this.line(i)]));
            this.bot = i => { const id = this.ids[i]; return makeBot((o.habits && o.habits[id]) || cast[id] && cast[id].habits || this.c.play && (TRIAL_RIVALS[id] || TRIAL_RIVALS.papa) || Object.assign({}, RIVALS[id] || RIVALS.gigi, { rest: (RIVALS[id] || RIVALS.gigi).rest * this.c.keen }), this.cs[i], this.seed * 31 + i * 977 + 5); };
            this.bots = this.ids.map((id, i) => i === 1 || !this.here[i] ? null : this.bot(i));
            this.tick = 0;
            this.edges = [];        // the player's presses and releases, [tick, held]
            this.last = false;
            this.director = o.hill.level && plug.director ? plug.director.make(this) : null;
            // everything thrown, and about to be: { id, kind, from, to, t, secs, x, y }, secs 0 while still in his hand. kind: 'snowball', 'bauble', 'lights' or 'cloud'. found: scooped up, not out of a present;
            // past: it is over, and only rolls on or lies there to be looked at; laid: the lights lie in the snow
            this.balls = [];
            this.thrown = 0; this.quiet = -1e9;     // how many so far; until when (tick) nobody may start anything at the player
            this.rule = ITEMS[this.skill]; this.finds = o.hill.level ? rng(this.seed * 6007 + 29) : null; this.nextAt = this.rule.first / DT;       // only on the six levels do the rivals find things by themselves
            // post: what the others have to be told about things thrown, and mail: what they have told; known: everything that was ever thrown, by its id; calm: like quiet, for the two others, as far as one can tell from here;
            // turns: how often somebody has gone over to another phone; unsure: this phone was away until a moment ago, and the others may have the computer's rider by now without anybody here knowing it yet (net.js)
            this.post = []; this.mail = []; this.known = new Map(); this.calm = [-1e9, -1e9, -1e9]; this.turns = [0, 0, 0]; this.unsure = false; this.log = [[], [], []];
            if (this.net) this.riders.forEach(r => { r.gone = false; });
            this.far = this.riders.map((r, i) => this.here[i] ? null : this.puppet(i));
        }
        // The hill as somebody from elsewhere has it: the same snow, only the bells hang where his own hops go. The computer's rider has those of whoever works him out, and that is the other one of the two
        hung(hill, i) { const k = this.ids[i] === 'snowman' ? 2 - i : i, own = this.here[k] ? this.c : makeCourse(hill, this.Ts[k]); return Object.assign(Object.create(this.c), { bells: own.bells, trails: own.trails }); }
        // and where he starts: in the middle, as everybody does at home, and the computer's rider where he stands on the phone that has him. The seats say which of the two places that is
        line(i) { if (this.ids[i] !== 'snowman') return 1; const seats = [0, 1, 2].filter(s => s !== this.mark); return seats[i ? 1 : 0] < this.mark ? 0 : 2; }
        get player() { return this.riders[1]; }
        step(held) {
            held = !!held;
            if (held !== this.last) { this.edges.push([this.tick, held ? 1 : 0]); this.last = held; }
            const p = this.player, T = this.T, c = this.c;
            this.riders.forEach((r, i) => {
                r.events.length = 0;
                if (i === 1 || this.director || !this.here[i]) return;
                const lead = r.x - p.x;
                const [more, even, less] = this.tempers[i], last = this.Ts[i] !== T && r.x > c.length - 45;     // no perfect riding from behind over the last stretch
                r.slip = lead > T.slipAhead ? more : lead < -T.slipBehind && !last ? less : even;
                // no waiting over the last stretch: a race to the line is a race
                r.wave = T.wait && !r.done && r.x < c.length - T.waitStop && lead > (r.wave ? T.waitEnd + (i ? 0 : T.waitGap / 2) : T.waitLead + (i ? 0 : T.waitGap));
                r.pace = lead < T.waitNear + (i ? 0 : T.waitGap) && (p.tick - p.hopAt) * DT > T.waitIdle ? (p.air ? p.vx : p.v) + 0.3 : 0;
            });
            if (this.director) this.director.step(this);
            this.riders.forEach((r, i) => { const g = this.here[i] && c.gifts[r.giftI]; if (g && g.x - r.x < 6) r.due = this.wrap(i, g.i); });
            const front = Math.max(...this.riders.map(r => r.gone ? -1e9 : r.x)); this.riders.forEach((r, i) => { if (this.here[i]) r.lagging = front - r.x; });       // metres behind the first
            this.riders.forEach((r, i) => { if (this.here[i]) stepRider(r, i === 1 ? held : r.done ? false : this.bots[i](r, this.Ts[i]), this.cs[i], this.Ts[i]); else this.pull(i); });
            if (this.mail.length) this.read();
            this.riders.forEach((r, i) => { if (r.armed) { const what = r.armed === true ? 'snowball' : r.armed; r.armed = false; this.arm(i, what); } });
            if (this.finds && this.tick >= this.nextAt) { if (this.here[0] && this.here[2]) this.find(); else this.seek(); }
            if (this.balls.length) this.throws();
            if (this.net) this.note();
            this.tick++;
        }
        // What a gift holds goes by your place, as on a kart track: well behind, mostly the top hat, or a cloud for the first one; in the middle, egg nog or something to throw; in front, something to fend them off or
        // a burst of bells.
        wrap(i, g) {
            const r = this.riders[i], T = this.T, ahead = this.riders.filter(o => !o.gone && o.x > r.x).length, gap = Math.max(...this.riders.map(o => o.gone ? -1e9 : o.x)) - r.x;
            const luck = rng(this.seed * 7919 + i * 101 + g * 13 + 1)(), can = kind => this.target(i, kind) >= 0;
            if (ahead === 2 && gap > T.behind || gap > T.behind * 1.6) return luck < 0.65 ? 'magic' : luck < 0.85 || !can('cloud') ? 'nog' : 'cloud';
            if (ahead) return luck < 0.2 && can('snowball') ? 'snowball' : luck < 0.5 && can('bauble') ? 'bauble' : 'nog';
            return luck < 0.45 && can('lights') ? 'lights' : luck < 0.6 && can('snowball') ? 'snowball' : 'bells';
        }
        // Whom it is for. A snowball: the nearest one ahead, or from the front the nearest behind. The glass ball and the cloud: always the first of all. The lights: whoever is right behind. Not too often at the player, never when he is last,
        // and not in the first seconds or over the last stretch. For somebody on another phone that is all one can tell here; whether it is a fair moment for him is found out there
        target(i, kind) {
            const T = this.T, me = this.riders[i], from = kind === 'lights' ? -1 : 1, fair = (o, k) => k !== i && !o.done && !o.gone && Math.abs(o.x - me.x) < (kind === 'cloud' ? 99 : T.ballFar) && !this.balls.some(b => b.to === k && !b.past) && (k !== 1 && this.here[k] || this.mayAim(k));
            let best = -1, near = 1e9;
            if (kind === 'bauble' || kind === 'cloud') { this.riders.forEach((o, k) => { if (!o.done && !o.gone && (best < 0 || o.x > this.riders[best].x)) best = k; }); return best >= 0 && best !== i && fair(this.riders[best], best) ? best : -1; }
            this.riders.forEach((o, k) => { const d = (o.x - me.x) * from, far = d > 0 ? d : kind === 'lights' ? 1e9 : 1000 - d; if (fair(o, k) && far < near) { near = far; best = k; } });
            return best;
        }
        mayAim(k) { const p = this.riders[k], u = p.x / this.c.length; return this.tick >= (k === 1 ? this.quiet : this.calm[k]) && this.riders.some(q => q !== p && !q.gone && q.x < p.x) && (!this.finds || this.tick * DT >= this.ruleOf(k).first && u < this.ruleOf(k).till); }
        // How often, how soon and what: that goes by whoever it is meant for. Somebody on another phone may ride on Easy while it is Hard here
        ruleOf(k) { return this.eased[k] && this.Ts[k] === this.eased[k] ? ITEMS.easy : this.rule; }
        // One of the rivals finds something in the snow. The one in front is who they go for; and if that is a rival, he has something for whoever is right behind him
        find() {
            const R = this.finds, rule = this.rule, wait = ([a, b]) => { this.nextAt = this.tick + (a + (b - a) * R()) / DT; };
            if (this.balls.some(b => !b.past) || this.riders.some(r => r.cloud > 0 || r.tangle > 0)) return;
            const by = [0, 1, 2].filter(i => !this.riders[i].done).sort((a, b) => this.riders[b].x - this.riders[a].x), dice = [R(), R(), R()];
            wait(rule.every);
            if (by.length < 3 || this.riders[by[0]].x > rule.till * this.c.length) return;
            const at = by.indexOf(1);
            let i, what;
            if (at === 0 ? dice[0] >= rule.mine : false) return;
            if (at === 1 && dice[0] < rule.mine * 0.5) { i = by[0]; what = 'lights'; }           // he fends you off
            else { i = at === 0 && dice[1] < 0.5 || at === 2 ? by[1] : by[2]; what = this.one(i === by[2] ? rule.last : rule.second, dice[2]); }        // the other two go for the first one, whoever that is
            const r = this.riders[i]; if (r.air || r.deep || r.swim || r.pack > 0 || r.roll > 0 || r.snowed > 0 || this.target(i, what) < 0) { this.nextAt = this.tick + 20; return; }
            if (this.target(i, what) !== 1) wait(rule.among);
            this.arm(i, what, true);
        }
        arm(i, kind, found) {
            const to = this.target(i, kind), r = this.riders[i];
            if (to < 0) { if (!found) gain(r, 'bells', this.T); return; }    // nobody to throw it at after all
            const id = this.mark * 1000 + ++this.thrown;    // no two phones ever give the same
            this.balls.push({ id, kind, found: !!found, from: i, to, t: found ? -0.8 : -this.T.windup, secs: 0, x: r.x + 0.9, y: r.y + 1.4, x0: 0, y0: 0 });
            say(r, { type: 'throw', to, id, what: kind, found: !!found });
            if (this.net) { this.known.set(id, { from: i, to }); this.tell({ k: 'arm', id, kind, from: i, to, found: !!found }); }
        }
        // Whatever is thrown is settled where the one it is meant for is worked out (mine); on the other phones it is only drawn, until word comes (settle) or it is certain that none will
        throws() {
            const T = this.T, c = this.c;
            for (const b of this.balls) {
                const a = this.riders[b.from], r = this.riders[b.to], mine = this.here[b.to], his = this.here[b.from];
                b.t += DT;
                if (b.past) { if (b.kind === 'bauble') { b.x += b.v * DT; b.y = groundY(c, 'low', b.x); } if (b.t > (b.kind === 'bauble' ? 0.9 : 4)) b.over = true; continue; }
                if (a.gone || r.gone) { this.drop(b); continue; }
                if (!b.secs) {                              // still in his hand: he waits for a fair moment. If none comes, he keeps it, and has a burst of bells instead if it came out of a present
                    b.x = a.x + 0.9; b.y = a.y + 1.4;
                    if (!mine) { if (b.t > T.patience + WAIT) this.settle(b, 'keep'); continue; }
                    if (b.t < 0) continue;
                    if (b.to === 1 && !this.riders.some(q => q !== r && !q.gone && q.x < r.x) || r.done || a.done || b.t > T.patience || b.to === 1 && this.finds && r.x > this.rule.till * c.length || b.kind !== 'snowball' && (b.kind === 'lights') !== (a.x > r.x)) {
                        b.over = true; this.tell({ k: 'end', id: b.id, how: 'keep' }); if (!b.found && his) { gain(a, 'bells', T); say(a, { type: 'keep', id: b.id }); } continue;
                    }
                    if (this.balls.some(q => q.secs && !q.past) || this.riders.some(q => q.cloud > 0) || b.to === 1 && (this.tick < this.quiet || this.net && this.finds && this.tick * DT < this.rule.first) || a.pack > 0 || a.roll > 0) continue;      // one thing at a time. And on another phone the first seconds may be over sooner than here
                    if (!(b.to === 1 && this.tick % 5)) this.launch(b, a, r);
                    continue;
                }
                const u = Math.min(1, b.t / b.secs), ground = groundY(c, r.route, r.x);
                if (b.to === 1 && !b.off && this.riders.every(q => q === r || q.gone || q.x > r.x + 2)) { b.off = true; r.coming = 0; if (b.kind === 'lights') r.wireX = 0; }        // he has fallen back to last while it was on its way: then it does nothing to him any more
                if (b.kind === 'lights') {                  // stepRider does the rest, for a look ahead has to know it too
                    b.x = lerp(b.x0, b.at, u); b.y = lerp(b.y0, groundY(c, 'low', b.at), u) + 5 * u * (1 - u); b.laid = u >= 1;
                    if (!mine) { if (b.t > 4 + WAIT) this.settle(b, ''); continue; }          // he may be slow to get there
                    if (b.off ? u >= 1 : !r.wireX || r.done) { b.past = true; b.t = 0; b.laid = true; b.x = b.at; b.y = groundY(c, 'low', b.at); r.wireX = 0; this.after(b); b.hit = r.tangle > 0; if (b.hit && his) say(a, { type: 'hit', to: b.to, id: b.id, what: b.kind }); this.tell({ k: 'end', id: b.id, how: b.hit ? 'hit' : b.off ? 'last' : r.done ? 'home' : (r.events.find(e => e.type === 'dodge' && e.id === b.id) || { how: 'air' }).how }); }
                    continue;
                }
                if (b.kind === 'bauble') { b.x = r.x - (u < T.bauSoon ? lerp(b.far, T.bauNear, smooth(u / T.bauSoon)) : lerp(T.bauNear, 1.1, ((u - T.bauSoon) / (1 - T.bauSoon)) ** 1.4)); b.y = groundY(c, 'low', b.x); }
                else if (b.kind === 'cloud') { b.x = lerp(b.x0, r.x + 0.3, smooth(u)); b.y = lerp(b.y0, ground + 3.3, smooth(u)); }
                else { b.x = lerp(b.x0, r.x + 0.6, u); b.y = lerp(b.y0, ground + 0.7, u) + 9 * u * (1 - u); }
                if (!mine) { if (b.t > b.secs + WAIT) this.settle(b, ''); continue; }
                if (u < 1) continue;
                r.coming = 0; this.after(b);
                if (b.kind === 'cloud') { b.over = true; const how = r.done ? 'home' : b.off ? 'last' : r.wind > 0 ? 'wind' : ''; this.tell({ k: 'end', id: b.id, how: how || 'hit' }); if (how) say(r, { type: 'dodge', from: b.from, id: b.id, how, what: b.kind }); else { r.cloud = T.cloudT; r.comingId = b.id; r.hits++; r.muffs++; say(r, { type: 'snowedon', from: b.from, id: b.id }); if (his) say(a, { type: 'hit', to: b.to, id: b.id, what: b.kind }); } continue; }
                const how = r.done ? 'home' : b.off ? 'last' : r.wind > 0 ? 'wind' : r.pack > 0 || r.roll > 0 || r.swim ? 'busy' : r.air && r.y - ground > (b.kind === 'bauble' ? T.bauHigh : T.duck) ? 'air' : '';
                this.tell({ k: 'end', id: b.id, how: how || 'hit' });
                if (b.kind === 'bauble' && how) { b.past = true; b.t = 0; b.v = Math.min(15, (r.air ? r.vx : r.v) + 4); } else b.over = true;
                if (how) say(r, { type: 'dodge', from: b.from, id: b.id, how, what: b.kind });
                else { if (b.kind === 'bauble') { bumped(r, T); say(r, { type: 'bumped', from: b.from, id: b.id }); } else { splat(r, T); say(r, { type: 'splat', from: b.from, id: b.id }); } spill(r, T); if (his) say(a, { type: 'hit', to: b.to, id: b.id, what: b.kind }); }
            }
            this.balls = this.balls.filter(b => !b.over);
        }
        after(b) { const till = this.tick + this.ruleOf(b.to).peace / DT; if (b.to === 1) this.quiet = till; else this.calm[b.to] = till; }       // the peace is counted from when it is over
        // Off it goes, if this is a fair moment for whoever it is meant for
        launch(b, a, r) {
            const T = this.T, c = this.c, v = Math.max(5, r.air ? r.vx : r.v), far = Math.abs(r.x - a.x), me = b.to === 1;
            const secs = b.kind === 'cloud' ? T.cloudIn : b.kind === 'lights' ? T.wireT : b.kind === 'bauble' ? T.bauT : clamp(far / T.ballV, T.ballMin, T.ballMax);
            if (b.kind === 'cloud') { if (r.wind > 0 || r.pack > 0 || r.roll > 0 || me && !this.breezy(r, secs)) return; }
            else {
                let at = Math.max(r.x + v * secs, a.x - 1.5); while (b.kind === 'lights' && c.bells.some(q => Math.abs(q.x - at) < 1.3 && q.y - groundY(c, 'low', q.x) < 1.2)) at += 0.4;       // never on top of a bell
                if (b.kind === 'lights') { if (at > r.x + v * 3.2 || at > c.length * 0.95 || !this.fairTo(r, at - r.x) || me && !this.dodges(r, secs, at)) return; b.at = at; r.wireX = at; }
                else if (!this.fairTo(r, v * (b.kind === 'bauble' ? secs : 1.4)) || me && !this.dodges(r, secs)) return;
                r.coming = secs;
            }
            this.off(b, b.kind === 'lights' ? T.wireAir : secs);
            this.tell(b.kind === 'lights' ? { k: 'fly', id: b.id, secs: short(b.secs), at: short(b.at) } : { k: 'fly', id: b.id, secs: short(b.secs) });
            r.comingId = b.id; if (me) this.quiet = this.tick + this.rule.peace / DT;
            say(r, { type: 'incoming', from: b.from, id: b.id, secs, what: b.kind });
        }
        // out of his hand, and on its way for so many seconds
        off(b, secs) {
            const a = this.riders[b.from], r = this.riders[b.to];
            b.secs = secs; b.t = 0; b.x0 = b.kind === 'bauble' || b.kind === 'cloud' ? Math.min(a.x + 0.5, r.x - 5) : b.x; b.y0 = b.y; b.far = r.x - b.x0; if (b.kind === 'cloud') b.y0 = groundY(this.c, 'low', b.x0) + 3.3;
        }
        // Nobody should have to hop a snowball and stay under a bough at once, or be hit as he jumps a creek, or hop it into a heap.
        fairTo(r, ahead) {
            const c = this.c, x = r.x + ahead, near = (a, b) => x > a - 5 && x < b + 4;
            return !(c.boughs.some(b => near(b.a, b.b)) || c.heaps.some(h => x > h.a - 7 && x < h.b + 0.5) || c.creeks.some(w => near(w.lip, w.b)) || c.ramps.some(m => near(m.a, m.x)) || c.rollers.some(b => near(b.a, b.b)) || c.forks.some(f => near(f.x0, f.end)) || r.pack > 0 || r.roll > 0 || r.swim);
        }
        // And for the player it is tried out first: would somebody who rides well be in the air when it gets to him, and in no trouble for a second after that? at: where the lights lie, or nothing for what comes flying or rolling.
        // And would somebody who presses sooner or later than that, for a moment or for longer, come down on clear snow too?
        dodges(r, secs, at) {
            const c = this.c, T = this.Ts[1], n = Math.ceil(secs / DT - 1e-6), high = g => g.air && g.y - groundY(c, g.route, g.x) > T.bauHigh;
            const g = Object.assign(ghost(r), { coming: secs });
            for (let k = 1, h = r.held, end = 0; !g.done && k < 400; k++) {
                if (k % 2) h = wants(g, c, T, {});
                stepRider(g, h, c, T);
                if (g.muffs > r.muffs) return false;
                if (!end && (at ? g.x >= at : k === n)) { if (!high(g)) return false; end = k + 60; }
                if (end && k > end) break;
            }
            for (const [soon, long] of [[0.34, 5], [0.34, 15], [0.16, 5], [0.16, 15]]) {
                const g = Object.assign(ghost(r), { coming: 0, wireX: 0 });
                for (let k = 1, h = r.held, end = 0, up = 0; !g.done && k < 400; k++) {
                    const left = at ? (at - g.x) / Math.max(3, g.air ? g.vx : g.v) : (n - k) * DT;
                    if (!up && left <= soon) { if (g.air) return false; up = k; }
                    if (up && k < up + long + 10) h = k < up + long; else if (k % 2) h = wants(g, c, T, {});
                    stepRider(g, h, c, T);
                    if (g.muffs > r.muffs) return false;
                    if (!end && (at ? g.x >= at : k === n)) { if (!high(g)) return false; end = k + 54; }
                    if (end && k > end) break;
                }
            }
            return true;
        }
        // The cloud: whoever rides well has no trouble under it, and may shoo it off right away
        breezy(r, secs) {
            const c = this.c, T = this.Ts[1], n = Math.ceil(secs / DT);
            for (const press of [0, 0.25, 0.6]) {
                const g = ghost(r); let h = r.held, up = 0;
                for (let k = 1; !g.done && k < n + 60 * (press ? 1.6 : T.cloudT + 0.5); k++) {
                    if (k === n) g.cloud = T.cloudT;
                    if (press && !up && k >= n + press / DT) { if (g.air) return false; up = k; }
                    if (up && k < up + 14) h = k < up + 5; else if (k % 2) h = wants(g, c, T, press && !up ? { duck: () => false } : {});
                    stepRider(g, h, c, T);
                    if (g.muffs > r.muffs) return false;
                }
            }
            return true;
        }

        // ── riders from elsewhere ──
        // Their side of it: { h: how the rules have him by the newest report, off: how far what one sees (the rider himself) is in front of that, up: and above it }
        puppet(i) { const r = this.riders[i]; return { h: Object.assign({}, r, { events: [], took: r.took.slice(), rolls: Object.assign({}, r.rolls) }), off: 0, up: 0, held: false, last: -1, heard: this.tick, box: [], news: [], seen: new Set(), left: false }; }
        // how rider i is, for the others. Everything that has happened to him goes out once
        report(i) {
            if (!this.net || !this.here[i]) return null;
            const r = this.riders[i], news = this.log[i]; this.log[i] = [];
            // behind the line the game puts everybody back by a whole loop now and then. That is nobody else's business, and nobody would believe that he is home if he were seen in front of it
            const his = r.done && r.x < this.c.length ? Object.assign({}, r, { x: this.c.length }) : r;
            return [this.tick, r.held ? 1 : 0, pack(his, i === 1 && this.skill === 'easy', this.turns[i]), news];
        }
        // such a report from elsewhere. It goes into his box, and counts from the next step on that has got as far as it. Gives false if it is thrown away
        hear(i, message) {
            if (!this.net || i !== 0 && i !== 2) return false;
            const m = unpack(message, this.cs[i], this.tick), r = this.riders[i]; if (!m) return false;
            if (this.here[i]) {                             // two phones have him, for this one was away: whoever took him over keeps him
                if (m.turn <= this.turns[i]) return false;
                if (r.done && m.r.done) { r.done = m.r.done; this.turns[i] = m.turn; return true; }
                if (r.done) { r.done = 0; r.x = m.r.x; r.y = m.r.y; }           // here he came home while this phone was away, there he is still on his way: then he is, and no place counts before he is home there
                this.here[i] = false; this.bots[i] = null; this.far[i] = this.puppet(i);
            }
            const q = this.far[i]; if (m.turn < this.turns[i] || q.left && !m.r.done) return false;
            this.turns[i] = m.turn;
            for (const e of m.news) if (!q.seen.has(e.key) && q.seen.size < 4000) { q.seen.add(e.key); q.news.push(e); }
            if (r.done || m.tick <= q.last || q.box.some(b => b.tick === m.tick)) return true;          // late, or for the second time: only what had not been told yet
            q.heard = this.tick; q.box.push(m); q.box.sort((a, b) => a.tick - b.tick); if (q.box.length > 700) q.box.shift();
            return true;
        }
        // this place is empty from now on. Only a finish that is still on its way counts
        leave(i) { if (!this.net || this.here[i]) return; this.far[i].left = true; if (!this.riders[i].done) this.riders[i].gone = true; }
        // from now on he is worked out here: the computer's rider, when the phone that had him is gone. He goes on from where one sees him
        adopt(i) {
            if (!this.net || this.here[i]) return;
            const r = this.riders[i]; this.here[i] = true; this.turns[i] = Math.min(9, this.turns[i] + 1); r.gone = r.wave = false; r.aid = 0; this.log[i] = [];
            if (!r.done) r.x = Math.min(r.x, this.c.length - 0.01);
            this.bots[i] = this.bot(i);
        }
        // One tick of somebody from elsewhere
        pull(i) {
            const q = this.far[i], r = this.riders[i], c = this.cs[i], h = q.h; let m = null;
            while (q.box.length && q.box[0].tick <= this.tick) { const b = q.box.shift(); if (!m || !m.r.done || b.r.done) m = b; }
            if (m && !r.done && m.tick > q.last) {
                q.last = m.tick; q.held = m.held; q.heard = this.tick; r.gone = q.left;
                this.Ts[i] = m.easy ? this.eased[i] || (this.eased[i] = bodied(this.own[i], HELP)) : this.own[i];
                Object.assign(h, m.r); h.tick = m.tick; h.held = m.held;
                for (let n = Math.min(AHEAD, this.tick - m.tick); n > 0; n--) this.ride(i);
                h.tick = this.tick;
                if (m.r.done) this.home(i, m.r.done);
                else {
                    q.off = r.x - h.x; q.up = h.air ? r.y - groundY(c, 'low', r.x) - h.y + groundY(c, 'low', h.x) : 0; q.air = h.air;
                    if (Math.abs(q.off) > JUMP) { q.off = q.up = 0; r.x = h.x; r.y = h.y; }
                }
            }
            if (r.done) { stepRider(r, false, c, this.Ts[i]); r.events.length = 0; r.armed = false; if (h.done) { h.done = 0; r.events.push({ type: 'finish' }); } }      // h.done: he has only just come home
            else {
                if (!q.box.length && this.tick - q.heard >= SILENT) r.gone = true;
                this.ride(i); this.show(i);
            }
            if (!q.news.length) return;
            const due = q.news.filter(e => e.t <= this.tick + 1).sort((a, b) => a.t - b.t); q.news = q.news.filter(e => e.t > this.tick + 1);
            for (const { t, e } of due) { if (r.done && t * DT > r.done + 2 * DT) continue; const b = this.known.get(e.id); if (b) { if (e.type !== 'throw' && e.type !== 'hit') e.from = b.from; else e.to = b.to; } r.events.push(e); }
        }
        // The rules go on with him, the finger as it was last heard of. What happens to him in that is only a guess: it is not told to anybody, nothing is thrown, and he does not finish
        ride(i) {
            const q = this.far[i], h = q.h, c = this.cs[i], end = c.length + 30, done = h.done;
            stepRider(h, !done && q.held && h.tick - q.last < FINGER, c, this.Ts[i]); h.events.length = 0; h.armed = false; h.done = done;
            if (!done && h.x > end) { h.x = end; if (!h.air) h.y = groundY(c, 'low', end); }
        }
        // What one sees of him: how he is by the rules, only a little in front or behind, and that melts away. On the snow he always lies on it; if he is still seen in the air when he has landed, he comes down quickly
        show(i) {
            const q = this.far[i], r = this.riders[i], h = q.h, c = this.cs[i], was = r.x, high = r.y - groundY(c, h.route, was), puff = r.puffT, near = Math.abs(q.off) <= BACK; let x = h.x + q.off * EASE;
            if (near && q.off > 0) x = Math.max(x, was + Math.min(h.x + q.off - was, 0.25 * (h.air ? h.vx : h.v) * DT));
            q.off = x - h.x; q.up = h.air && !q.air ? Math.max(0, high) : q.up * EASE; q.air = h.air;
            for (const k of SENT) r[k] = h[k];
            r.x = x; r.tick = h.tick; r.held = h.held; r.wave = h.wave; r.puffT = Math.max(h.puffT, puff - DT);       // the game may have put some snow in his face
            const low = groundY(c, 'low', x);
            if (h.air) { r.y = Math.max(low, low + h.y - groundY(c, 'low', h.x) + q.up); return; }
            const left = high - 7 * DT; r.y = groundY(c, h.route, x);
            if (left > 0 && left < 2.5 && !(h.deep || h.swim || h.pack > 0 || h.roll > 0)) { r.y += left; r.air = true; r.vx = h.v; r.vy = -5; r.airT = 1; }
        }
        // He is over the line, by his own phone's clock. From here on nothing is put right any more: the game takes everybody along after the line, and has its own idea where
        home(i, done) {
            const q = this.far[i], r = this.riders[i], h = q.h, c = this.cs[i], x = r.x, y = r.y, at = c.length + Math.min(20, Math.max(0, this.tick * DT - done) * 7.5), jump = Math.abs(x - at) > JUMP, up = !jump && (r.air || h.air) ? y - groundY(c, 'low', x) : 0;
            for (const k of SENT) r[k] = h[k];
            r.x = jump ? at : x; r.y = groundY(c, 'low', r.x) + Math.max(0, up); r.route = 'low'; r.air = up > 0.05; if (r.air && !h.air) { r.vx = h.v; r.vy = -5; } if (!r.air && h.air) r.v = h.vx;
            r.done = done; r.tick = this.tick; r.held = r.wave = r.gone = r.deep = r.swim = false; r.wireX = r.coming = 0; q.box = [];
        }
        tell(m) { if (!this.net) return; m.t = this.tick; this.post.push(m); if (this.post.length > 200) this.post.shift(); }
        // a message about something thrown. It is read in the tick it was written in, if this phone is not that far yet
        item(message) { const m = this.net && unwrap(message, this.tick); if (!m || this.mail.length >= 300) return false; this.mail.push(m); return true; }
        read() {
            const now = this.mail.filter(m => m.t <= this.tick).sort((a, b) => a.t - b.t); if (!now.length) return;
            this.mail = this.mail.filter(m => m.t > this.tick);
            for (const m of now) {
                const b = this.balls.find(q => q.id === m.id), old = (this.tick - m.t) * DT;
                if (m.k === 'arm') {
                    if (this.known.has(m.id) || this.here[m.from] || this.balls.length >= 12) continue;      // there are never so many at once: that is somebody who wants to block this phone
                    const a = this.riders[m.from]; this.known.set(m.id, m);
                    this.balls.push({ id: m.id, kind: m.kind, found: m.found, from: m.from, to: m.to, t: (m.found ? -0.8 : -this.T.windup) + old, secs: 0, x: a.x + 0.9, y: a.y + 1.4, x0: 0, y0: 0 });
                } else if (!b || b.past || this.here[b.to]) continue;           // over already, or never heard of; and what is meant for somebody here is settled here
                else if (m.k === 'end') this.settle(b, m.how);
                else if (!b.secs) { if (b.kind === 'lights') b.at = clamp(m.at, 0, this.c.length); this.off(b, m.secs); b.t = old - DT; }
            }
        }
        // what has become of something that is meant for somebody on another phone: how it says so, or nothing if no word came
        settle(b, how) {
            const a = this.riders[b.from], r = this.riders[b.to], mine = this.here[b.from], T = this.T;
            if (!b.secs) { b.over = true; if (how !== 'hit' && mine && !b.found) { gain(a, 'bells', T); say(a, { type: 'keep', id: b.id }); } }
            else if (b.kind === 'lights') { b.past = b.laid = true; b.t = 0; b.x = b.at; b.y = groundY(this.c, 'low', b.at); b.hit = how === 'hit'; }
            else if (b.kind === 'bauble' && how && how !== 'hit') { b.past = true; b.t = 0; b.v = Math.min(15, (r.air ? r.vx : r.v) + 4); }
            else b.over = true;
            if (b.secs) this.after(b);
            if (how === 'hit' && mine) say(a, { type: 'hit', to: b.to, id: b.id, what: b.kind });
        }
        // Somebody is gone, and with him what he had in his hand, and whatever was on its way to him or from him
        drop(b) {
            const r = this.riders[b.to];
            if (b.secs && this.here[b.to]) { r.coming = 0; if (b.kind === 'lights') r.wireX = 0; say(r, { type: 'dodge', from: b.from, id: b.id, how: 'gone', what: b.kind }); }
            if (this.here[b.to]) this.tell({ k: 'end', id: b.id, how: b.secs ? 'gone' : 'keep' });
            const flew = b.secs; this.settle(b, flew ? 'gone' : 'keep'); b.over = true;
        }
        // The only one of the computer's riders in a race with others. He goes for whoever leads, on whatever phone; and if that is himself, he has something for whoever is right behind him
        seek() {
            const i = [0, 2].find(k => this.here[k]); if (i === undefined) return;
            const R = this.finds, wait = ([a, b]) => { this.nextAt = this.tick + (a + (b - a) * R()) / DT; };
            if (this.balls.some(b => !b.past) || this.riders.some(r => r.cloud > 0 || r.tangle > 0)) return;
            const by = [0, 1, 2].filter(k => !this.riders[k].done && !this.riders[k].gone).sort((a, b) => this.riders[b].x - this.riders[a].x), dice = [R(), R()], at = by.indexOf(i), r = this.riders[i];
            const rule = this.ruleOf(by[at ? 0 : 1]); wait(rule.every);
            if (by.length < 2 || at < 0 || this.riders[by[0]].x > rule.till * this.c.length || dice[0] >= rule.mine * (at ? 1 : 0.5)) return;
            const what = at ? this.one(at === by.length - 1 ? rule.last : rule.second, dice[1]) : 'lights', to = this.target(i, what);
            if (to < 0 || r.air || r.deep || r.swim || r.pack > 0 || r.roll > 0 || r.snowed > 0) { this.nextAt = this.tick + 20; return; }
            this.arm(i, what, true);
        }
        one(list, u) { for (const k in list) if ((u -= list[k]) < 0) return k; return 'snowball'; }
        note() { // what the others will want to know, until the next report
            this.riders.forEach((r, i) => {
                const list = this.log[i], t = this.tick + 1; if (!this.here[i]) return;
                for (const e of r.events) if (has(NEWS, e.type) && !(r.done && this.tick * DT > r.done - 1e-6)) list.push(told(e, t));       // nothing any more after the tick he came home in
                while (list.length && (list.length > 24 || list[0].t < t - 90)) list.shift();
            });
        }

        // Somebody who is gone is not waited for
        get over() { return this.riders.every(r => r.done || r.gone); }
        // Finish order; still-racing riders rank by distance, and whoever is gone comes last. Within 1/50 s is a tie.
        order() {
            const list = this.riders.slice().sort((a, b) => (a.done && b.done) ? a.done - b.done : a.done ? -1 : b.done ? 1 : !!a.gone - !!b.gone || b.x - a.x);
            let place = 1;
            return list.map((r, i) => {
                const prev = list[i - 1];
                if (i && !(r.done && prev.done && r.done - prev.done < 0.02)) place = i + 1;
                return { id: r.id, r, place };
            });
        }
    }
    // Plays a recorded input list back, tick for tick.
    function replayer(edges) {
        let i = 0, held = false;
        return tick => { while (i < edges.length && edges[i][0] <= tick) held = !!edges[i++][1]; return held; };
    }

    // A player is a name: at most ten letters, all of them capitals, and nothing in it that can't be seen. The page asks here when somebody types one in, and net.js when one comes from another phone
    const called = s => typeof s === 'string' ? [...s.normalize('NFC').toUpperCase().normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, 10).join('').trim() : '';

    return { called, SKILLS, HELP, ITEMS, grade, rollerX, waterAt, floeAt, BODY, DT, STEP, RUNOUT, TUNE, HILLS, TRIALS, LEVELS, CAST, FAMILY, RIVALS, plug, tuned, bodied, heapAt, fall, clamp, lerp, smooth, rng, gauss, makeCourse, groundY, slopeAt, onDeck, onIce,
        SENT, NEWS, ghost, wants, makeRider, stepRider, makeBot, Race, replayer };
});
