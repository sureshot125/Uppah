// The Great Snow Race: rules, hills, riders and bots. No drawing and no DOM in here, so the
// game (game.js) and the self-play loop (sim.js) run exactly the same race.
//
// One rule everywhere: PRESS AND YOU GO UP. A press on the snow is an uppah: you hop that very
// tick, wherever you are. Keep the finger down and you hang in the air; let go and you come down.
// Leave it down and he hops again by himself on every rise, only smaller. The hills do the rest: hop
// on the way up a rise and the slope throws you further, come down on the far side and you gain speed.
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
        fly: 0, ease: 5,        // every hop settles to this speed, so the same press always carries as far; how quickly
        rush: 1,                // how much harder a downhill pulls
        heavy: 1, toil: 1,      // game B: how much harder a slope pulls with the finger down, going down and going up
        short: [1.8, 0], long: [3, 2], // a heap: from this far before the top of a rise to this far past it
        heapV: 2.5, heapK: 8, heapUp: 4.5, // ploughing through one: the speed you sink to, how fast, and the hop that gets you out
        // power-ups, one to each lane. Over the top of a rise: off the snow by `reach` takes the high one, lower takes the low one
        reach: 0.55, push: 3.5,                 // and how quickly a boost takes hold
        nogT: 2, nogV: 10.5,                    // egg nog: this many seconds of being pushed up to this speed
        windT: 3, windV: 12,                    // the magic hat: Jack Frost blows you along, and straight through any heap
        packT: 1.5, shake: 0.25, packV: 6,      // the straw hat: packed into a snowman; each tap shakes off this much; the speed you pop out at
        slip: 0.3, slipAhead: 5, slipBehind: 5, slipMore: 0.75, // how often a rival muffs one; this far ahead, more often; this far behind, never
        // the race director (rivals.js) leans on a rival a little, up (1) or down (-1), so that he keeps you company. Never on the player
        aidA: 2.5, aidFly: 0.2,                 // on the snow, m/s each second; in the air, this share of his speed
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
            tune: Object.assign({}, PLAIN, { fly: 6.5, glide: 4.2, rush: 2.2, slip: 0.4, slipAhead: 2.5 }),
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
    // ── six levels, one for each of the family ───────────────────────────────────────────────
    // Game A's rules: Ansel, the snowman, and somebody different every time.
    //   nog: a mug of egg nog, hanging in the 'air' over the top or lying on the 'snow'.
    //   hats: [the one in the air, the one on the snow]. The magic one is a wind at your back; the straw one makes a snowman of you.
    const SIX = Object.assign({}, TRIALS.a.tune, {});
    const LEVELS = [
        { rival: 'papa', name: 'FIRST SNOW', scene: { light: [0, 0.35], snow: 0.5, mist: 0.6 }, items: [{ type: 'flat', L: 12 }, { L: 21, A: 1.5, heap: 'short' }, { L: 21, A: 1.5, heap: 'short' }, { L: 20, A: 1.4, nog: 'air' }, { L: 21, A: 1.5, heap: 'short' }, { L: 24, A: 1.8, heap: 'long' }, { L: 18, A: 1.4, heap: 'short' }, { L: 40, A: 3.2, peak: 0.3, heap: 'long' }] },
        { rival: 'gigi', name: 'TWO HATS', scene: { light: [0.8, 1], aurora: true, lamps: true, moon: true, snow: 0.25 }, items: [{ type: 'flat', L: 12 }, { L: 21, A: 1.5, heap: 'short' }, { L: 24, A: 1.8, heap: 'long' }, { L: 18, A: 1.4, heap: 'short' }, { L: 20, A: 1.2, hats: ['magic', 'straw'] }, { L: 28, A: 2 }, { L: 24, A: 1.8, heap: 'long' }, { L: 40, A: 3.2, peak: 0.3, heap: 'long' }] },
    ];
    LEVELS.forEach((l, i) => { l.id = 'level' + (i + 1); l.level = i + 1; l.play = 'heaps'; l.start = [7, 0, 3.6]; l.tail = -14; l.tune = SIX; });
    const CAST = {}, FAMILY = ['papa', 'gigi', 'mama', 'dada', 'domdom', 'mario'];         // everybody Ansel can meet
    const tuned = (def, over) => Object.assign({}, TUNE, def.tune || {}, over || {});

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

    // Turns a hill's list into sampled ground, crests, bars, ice and bridges.
    function makeCourse(def, tune) {
        const T = tune || tuned(def);
        let length = def.tail || 16;
        for (const it of def.items) length += it.type === 'fork' ? it.L * (it.peak || PEAK) + it.len : it.L;
        const n = Math.ceil((length + RUNOUT) / STEP) + 2;
        const low = new Float64Array(n), high = new Float64Array(n).fill(NaN), ice = new Uint8Array(n);
        const base = x => -T.slope * Math.min(x, length + 6);
        const put = (arr, a, b, f) => { for (let i = Math.max(0, Math.ceil(a / STEP)); i <= Math.min(n - 1, b / STEP); i++) arr[i] = f(i * STEP); };
        put(low, 0, n * STEP, () => 0);
        const c = { id: def.id, name: def.name, keen: def.keen === undefined ? 1 : def.keen, length, n, low, high, ice, crests: [], bars: [], forks: [], heaps: [], picks: [], play: def.play || '', start: def.start || [0, 0, 0] };
        let x = 0;
        for (const it of def.items) {
            const a = x, A = (it.A || 0) * T.relief;
            if (it.type === 'flat') { x += it.L; continue; }
            if (it.type === 'drop') { put(low, a, a + it.L, u => A * (1 - wave((u - a) / it.L))); x += it.L; continue; }     // start at the top of a slope
            const top = a + it.L * (it.peak || PEAK);
            put(low, a, top, u => A * wave((u - a) / (top - a)));
            if (it.type === 'fork') {
                const end = top + it.len, D = 2, foot = top + 10, up = end - 9;
                put(low, top, foot, u => A - (A + D) * wave((u - top) / 10));
                const n2 = Math.max(1, Math.round((up - foot) / 11)), bump = 0.55 * T.relief; // the brook has frozen in swells
                put(low, foot, up, u => -D + bump * (0.5 - 0.5 * Math.cos(2 * Math.PI * n2 * (u - foot) / (up - foot))));
                put(low, up, end, u => -D * (1 - wave((u - up) / 9)));
                const deck = top + 4, n3 = Math.max(1, Math.round((end - deck) / 14)); // and the bridge sways in as many
                put(high, deck - 2 * STEP, end + 2 * STEP, u => { const t = (u - deck) / (end - deck); return (A - 0.5) * (1 - smooth((t - 0.25) / 0.75)) + 0.8 * T.relief * Math.sin(Math.PI * n3 * t) ** 2; });
                for (let i = Math.ceil((foot - 2) / STEP); i <= (up + 2) / STEP; i++) ice[i] = 1;
                const fork = { x0: top, deck, foot, up, end };
                c.forks.push(fork);
                c.crests.push({ x: top, a, end, A, fork });
                x = end;
            } else {
                put(low, top, a + it.L, u => A * (1 - wave((u - top) / (a + it.L - top))));
                c.crests.push({ x: top, a, end: a + it.L, A, bar: !!it.bar });
                if (it.heap) c.heaps.push({ a: top - T[it.heap][0], b: top + T[it.heap][1], long: it.heap === 'long', i: c.heaps.length });
                if (it.nog || it.hats) c.picks.push({ x: top, i: c.picks.length, high: it.hats ? it.hats[0] : it.nog === 'air' ? 'nog' : '', low: it.hats ? it.hats[1] : it.nog === 'snow' ? 'nog' : '' });
                x = a + it.L;
            }
        }
        for (let i = 0; i < n; i++) { const b = base(i * STEP); low[i] += b; high[i] += b; }
        for (const cr of c.crests) if (cr.bar) { const at = cr.x + T.barAt * (cr.end - cr.x), y = sample(low, n, at); c.bars.push({ x: at, y, hi: y + T.bar, crest: cr }); }
        c.rises = { low: rises(low, 0, length + 6), high: [] };
        for (const f of c.forks) c.rises.high.push(...rises(high, f.deck, f.end));
        return c;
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
    const heapAt = (c, x) => { for (const h of c.heaps) if (x >= h.a && x < h.b) return h; return null; };
    const onIce = (c, route, x) => !(route === 'high' && onDeck(c, x)) && c.ice[clamp(Math.round(x / STEP), 0, c.n - 1)] === 1;

    // ── one rider ────────────────────────────────────────────────────────────────────────────
    function makeRider(id, c, T, x0) {
        return { id, x: x0 || 0, y: groundY(c, 'low', x0 || 0), v: T.start, vx: T.start, vy: 0, air: false, route: 'low', ice: false,
            held: false, tick: 0, asked: -99, hopAt: 0, hopX: 0, flapAt: 0, pace: 0, low: T.vMin, over: false, puffT: 0, landT: 99, airT: 0, streak: 0, best: 0, slow: false,
            aid: 0, nog: 0, wind: 0, pack: 0, hat: '', took: [], // seconds left of each power-up; the hat he has on; what he picked up
            deep: false, sunk: 0, slip: -1, // in a heap; one bit for every heap he has ploughed; how often he muffs one just now
            flops: 0, brushes: 0, uppahs: 0, swooshes: 0, done: 0, events: [] };
    }
    const say = (r, e) => { if (r.events) r.events.push(e); };

    function stepRider(r, held, c, T) {
        held = !!held;
        const x0 = r.x, y0 = r.y;
        const wings = c.play === 'wings', fresh = wings ? !held && r.held : held && !r.held;
        if (fresh) r.asked = r.tick;                        // the press is what counts; in game B, letting go
        r.held = held; r.tick++;
        r.puffT = Math.max(0, r.puffT - DT);
        r.landT += DT;
        if (r.pack > 0) { packed(r, fresh, c, T); return; }
        if (!r.air && (r.tick - 1 - r.asked) * DT <= T.early) uppah(r, c, T, 1);                       // after the finish line too
        else if (held && !r.air && !r.done && T.again && climbing(r, c, T)) uppah(r, c, T, T.again);
        else if (fresh && r.air && !wings) { r.flapAt = r.flapAt || r.tick; say(r, { type: 'flap' }); }        // nothing to push off from: he only flaps

        if (r.air) {
            r.airT += DT;
            const sp = Math.hypot(r.vx, r.vy);
            r.vx += (T.fly ? (Math.max(T.fly * (1 + T.aidFly * r.aid), pushed(r, T)) - r.vx) * T.ease : T.pull * T.g * T.slope - T.kAir * sp * r.vx) * DT;
            r.vy -= (held === wings ? T.drop : r.vy > 0 ? T.rise : T.glide) * DT;
            r.x += r.vx * DT; r.y += r.vy * DT;
            duck(r, x0, y0, c);
            touch(r, x0, y0, held, c, T);
        } else {
            const s = slopeAt(c, r.route, r.x), cos = 1 / Math.sqrt(1 + s * s);
            r.ice = onIce(c, r.route, r.x);
            let heap = heapAt(c, r.x); const pull = wings ? (!held ? 1 : s < 0 ? T.heavy : T.toil) : s < 0 ? T.rush : 1;
            // the snow holds on to you: nothing but an uppah takes you off it
            r.v += (-T.g * s * cos * pull - (r.ice ? T.muIce : T.mu) * T.g * cos - T.k * r.v * r.v) * DT;
            if (r.done) r.v = Math.max(0, r.v - 5 * DT);
            if (r.wave) r.v -= T.waitDrag * DT;
            if (r.aid && !r.done) r.v += T.aidA * r.aid * DT;
            r.slow = !r.done && !r.wave && r.v < T.vMin + 0.3;
            r.low = Math.min(r.wave ? Math.max(T.waitMin, r.pace) : T.vMin, r.low + T.waitRamp * DT); // after a wait he gets going again, he doesn't leap
            const push = pushed(r, T);
            if (push > r.v) r.v += (push - r.v) * Math.min(1, T.push * DT);
            if (heap && r.wind > 0) { if (!(r.sunk >> heap.i & 1)) { r.sunk |= 1 << heap.i; say(r, { type: 'burst' }); } heap = null; }      // the wind takes him straight through
            if (heap && !r.done) {                          // whump: he sinks in, and ploughs out the other side by himself
                if (!(r.sunk >> heap.i & 1)) { r.sunk |= 1 << heap.i; r.brushes++; r.streak = 0; say(r, { type: 'heap', long: heap.long, hit: r.v }); }
                r.v += (T.heapV - r.v) * Math.min(1, T.heapK * DT); r.low = T.heapV; r.puffT = 0.35;
            }
            r.deep = !!heap && !r.done;
            if (!r.done) r.v = Math.max(r.low, r.v);
            r.x += r.v * cos * DT;
            if (r.route === 'high' && !onDeck(c, r.x)) r.route = 'low';
            r.y = groundY(c, r.route, r.x);
        }

        for (const p of c.picks) if (x0 < p.x && r.x >= p.x && !r.done) take(r, r.y - groundY(c, 'low', r.x) > T.reach ? p.high : p.low, p, T);
        if (r.nog > 0 || r.wind > 0) { r.nog = Math.max(0, r.nog - DT); r.wind = Math.max(0, r.wind - DT); if (!r.wind && r.hat === 'magic') { r.hat = ''; say(r, { type: 'calm' }); } }
        for (const b of c.bars) if (x0 < b.x && r.x >= b.x && r.y < b.hi) {
            r.brushes++; r.puffT = T.puff; r.streak = 0;
            if (r.air) r.vx *= T.brush; else r.v = Math.max(Math.min(r.low, T.vMin), r.v * T.brush);
            say(r, { type: 'brush' });
        }
        if (!r.done && r.x >= c.length) {                   // cross the line part-way through a tick
            r.done = (r.tick - 1 + (c.length - x0) / Math.max(1e-9, r.x - x0)) * DT;
            say(r, { type: 'finish' });
        }
    }
    // the speed a power-up is pushing him towards, or 0
    const pushed = (r, T) => r.done ? 0 : r.wind > 0 ? T.windV : r.nog > 0 ? T.nogV : 0;
    function take(r, what, p, T) {
        if (!what) return;
        if (r.events) r.took.push(what);                    // not for a look ahead (ghost)
        if (what === 'nog') r.nog = T.nogT;
        else if (what === 'magic') { r.wind = T.windT; r.hat = 'magic'; }
        else { r.pack = T.packT; r.hat = 'straw'; r.nog = r.wind = 0; r.deep = r.slow = false; r.streak = 0; }
        say(r, { type: what, i: p.i });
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
        r.vy = Math.max(r.vy, -1) + (r.deep ? T.heapUp : T.uppah) * size;         // the same hop on the way down a slope as on the flat
        r.deep = false;
        r.air = true; r.airT = 0; r.asked = -99; r.hopAt = r.tick; r.hopX = r.x; r.flapAt = 0; r.uppahs++; r.over = size === 1 && s > T.climb;
        say(r, { type: 'uppah', up: clamp(s / 0.3, 0, 1), size });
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
        r.v = Math.max(Math.min(r.low, T.vMin), flown < 0.75 && along < r.vx ? lerp(along, r.vx, T.soft) : along);
        r.air = false; r.route = land; r.y = groundY(c, land, r.x); r.landT = 0;
        // how square you meet the snow: 0 is right along the slope, 1 is flat on your belly
        const square = hit / Math.max(1, Math.hypot(r.vx, r.vy));
        let how = 'land';
        const over = c.heaps.length ? c.heaps.find(h => r.hopX < h.a && r.x >= h.b) : null;
        if (c.heaps.length) { if (over) { how = 'swoosh'; r.swooshes++; r.streak++; r.best = Math.max(r.best, r.streak); } }    // stars for a heap cleared whole, and for nothing else
        else if (land === 'high' && c.forks.some(f => r.hopX <= f.deck + 0.5 && r.x >= f.deck && r.x <= f.end)) { how = 'swoosh'; r.streak++; r.best = Math.max(r.best, r.streak); }  // over the gap and onto the bridge: always worth a cheer, never a flop
        else if (square > T.flop && flown > T.flopAir && land !== 'high') { how = 'flop'; r.v = Math.max(T.vMin, along * T.flopKeep); r.flops++; r.puffT = T.puff; r.streak = 0; }
        else if (flown > T.settle && square < T.clean && s < -0.1 && r.over && !(r.flapAt && (r.tick - r.flapAt) * DT > T.early)) { how = 'swoosh'; r.v += T.swoosh; r.swooshes++; r.streak++; r.best = Math.max(r.best, r.streak); }
        else if (flown > T.settle) r.streak = 0;
        say(r, { type: how, hit, square, flown, held, route: land, streak: r.streak });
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
            if (T.fly) vx += (Math.max(T.fly * (1 + T.aidFly * r.aid), to) - vx) * T.ease * h;
            vy -= (held === wings ? T.drop : vy > 0 ? T.rise : T.glide) * h; x += vx * h; y += vy * h;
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
    // Game A: press a stride before the heap, hang on until letting go would bring you down past it.
    function wantsOver(r, c, T, o) {
        if (r.pack > 0) return !r.held && r.tick % 14 === 0;               // tap, tap, tap: shake it off
        if (!r.air) {
            if (r.held) return false;
            const p = c.picks.find(q => q.x > r.x);         // hop for the high one, or stay down for the low one
            if (p && p.x < r.x + 2.3 && p.x > r.x + 0.9 && (o.high ? o.high(p, r) : p.high && p.high !== 'straw')) return true;
            const h = c.heaps.find(q => q.b > r.x);
            return !!h && !(o.skip && o.skip(h.i, r)) && (r.deep || r.x > h.a - (o.lead || 1.1) && r.x < h.a);
        }
        if (!r.held) return false;
        const h = c.heaps.find(q => q.a > r.hopX && q.a < r.hopX + 5);
        return !!h && fall(r, false, c, T).x < h.b + 0.4;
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
        if (c.play) { // slip: how often he muffs a heap, or a rise, altogether; first: what he does at the very first one
            const lots = c.crests.map(() => R());
            plan.lead = o.lead; plan.lift = o.lift; plan.dive = o.dive;
            const hats = c.picks.map(() => R());            // and which hat he goes for: mostly the right one, less often when he is well ahead
            plan.high = (p, r) => {
                if (p.high === 'nog') return hats[p.i] < (o.thirst === undefined ? 0.8 : o.thirst);
                if (!p.high || !p.low) return false;
                const fooled = r.slip > 0.6 ? Math.max(0.6, o.fooled || 0) : r.slip === 0 ? 0 : o.fooled === undefined ? 0.3 : o.fooled, right = p.high !== 'straw';
                return hats[p.i] < fooled ? !right : right;
            };
            plan.skip = (i, r) => i === 0 && o.first !== undefined ? o.first : lots[i] < (r.slip < 0 ? o.slip || 0 : r.slip);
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

    // ── a race ───────────────────────────────────────────────────────────────────────────────
    // riders[1] is always the player, in the middle lane, whoever they are (me). Anybody but Ansel races
    // Ansel and the snowman; Ansel races the snowman and whoever turns up (near).
    // director: { make(race) } gives { step(race) }, called once a tick before anybody moves. It may set slip
    // and aid on the rivals and nothing else. rivals.js sets it; without one the old rule below holds.
    const plug = { director: null };
    class Race {
        constructor(o) {
            this.T = tuned(o.hill, o.tune);
            this.c = makeCourse(o.hill, this.T);
            this.seed = o.seed >>> 0;
            this.me = o.me || 'ansel';
            this.ids = [o.far || 'snowman', this.me, this.me !== 'ansel' ? 'ansel' : o.near || o.hill.rival || 'papa'];
            const cast = o.hill.level ? CAST : {};          // in the six levels everybody is a little different
            this.Ts = this.ids.map(id => cast[id] ? Object.assign({}, this.T, cast[id].body) : this.T);
            this.tempers = this.ids.map(id => cast[id] && cast[id].slips || [this.T.slipMore, this.T.slip, 0]);
            this.riders = this.ids.map((id, i) => makeRider(id, this.c, this.Ts[i], this.c.start[i]));
            this.bots = this.ids.map((id, i) => i === 1 ? null : makeBot((o.habits && o.habits[id]) || cast[id] && cast[id].habits || this.c.play && (TRIAL_RIVALS[id] || TRIAL_RIVALS.papa) || Object.assign({}, RIVALS[id] || RIVALS.gigi, { rest: (RIVALS[id] || RIVALS.gigi).rest * this.c.keen }), this.c, this.seed * 31 + i * 977 + 5));
            this.tick = 0;
            this.edges = [];        // the player's presses and releases, [tick, held]
            this.last = false;
            this.director = o.hill.level && plug.director ? plug.director.make(this) : null;
        }
        get player() { return this.riders[1]; }
        step(held) {
            held = !!held;
            if (held !== this.last) { this.edges.push([this.tick, held ? 1 : 0]); this.last = held; }
            const p = this.player, T = this.T, c = this.c;
            this.riders.forEach((r, i) => {
                r.events.length = 0;
                if (i === 1) return;
                const lead = r.x - p.x;
                if (this.director) return;
                const [more, even, less] = this.tempers[i], last = this.Ts[i] !== T && r.x > c.length - 45;     // no perfect riding from behind over the last stretch
                r.slip = lead > T.slipAhead ? more : lead < -T.slipBehind && !last ? less : even;
                // no waiting over the last stretch: a race to the line is a race
                r.wave = T.wait && !r.done && r.x < c.length - T.waitStop && lead > (r.wave ? T.waitEnd + (i ? 0 : T.waitGap / 2) : T.waitLead + (i ? 0 : T.waitGap));
                r.pace = lead < T.waitNear + (i ? 0 : T.waitGap) && (p.tick - p.hopAt) * DT > T.waitIdle ? (p.air ? p.vx : p.v) + 0.3 : 0;
            });
            if (this.director) this.director.step(this);
            this.riders.forEach((r, i) => stepRider(r, i === 1 ? held : r.done ? false : this.bots[i](r, this.Ts[i]), c, this.Ts[i]));
            this.tick++;
        }
        get over() { return this.riders.every(r => r.done); }
        // Finish order; still-racing riders rank by distance. Within 1/50 s is a tie.
        order() {
            const list = this.riders.slice().sort((a, b) => (a.done && b.done) ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.x - a.x);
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

    return { BODY, DT, STEP, RUNOUT, TUNE, HILLS, TRIALS, LEVELS, CAST, FAMILY, RIVALS, plug, tuned, heapAt, fall, clamp, lerp, smooth, rng, gauss, makeCourse, groundY, slopeAt, onDeck, onIce,
        ghost, wants, makeRider, stepRider, makeBot, Race, replayer };
});
