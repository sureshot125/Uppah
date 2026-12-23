// The Great Snow Race: rules, hills, riders and bots. No drawing and no DOM in here, so the
// game (game.js) and the headless sim (sim.js) run exactly the same race.
//
// Units are metres and seconds. x is distance down the hill (the shared axis everyone is ranked
// on), y is height. A rider is 1.7 m long. One tick is 1/60 s.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SnowRules = api;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const BODY = 1.7;           // a rider's length, the unit for "how far ahead"
    const DT = 1 / 60;
    const STEP = 0.1;           // terrain sample spacing
    const RUNOUT = 45;          // flat snow after the finish line

    const TUNE = {
        slope: 0.13,            // the hill's average grade
        g: 10,                  // gravity along the snow
        gAir: 8,                // gravity in flight: a touch lower, so a hop floats
        start: 5,               // push-off speed
        vMin: 4,                // nobody ever crawls
        mu: { snow: 0.035, ice: 0.008, powder: 0.05, drift: 0.06 },
        kTuck: 0.0118,          // speed-squared drag, chin down
        kUp: 0.0165,            // speed-squared drag, head up
        kPlow: 0.032,           // drag in powder with your chin down, ploughing through it
        kSkim: 0.018,           // drag in powder with your head up, skimming over it
        kDrift: 0.036, kDriftUp: 0.028, // the deep drifts under the jumps slow everybody
        kAir: 0.003,            // the air is fast: almost no drag up there
        // How letting go launches you.
        //   'spring': not holding at the lip always launches; the longer you stayed tucked on the
        //             ramp, the bigger the spring. No window to miss.
        //   'window': the draft's literal rule. Only a release on the ramp launches.
        rule: 'spring',
        grace: 0.15,            // seconds after the lip a late release still counts
        popMin: 1.5, popMax: 3.3, // upward speed added at the lip
        boost: 0,               // arcade push on a full spring (share of forward speed); drifts made it unnecessary
        landUp: 0.97,           // speed kept landing head up (tucked keeps it all)
        brush: 0.86,            // speed kept after brushing a bough
        puff: 0.45,             // seconds of snowy face after a brush
        tallTuck: 0.5, tallUp: 0.85,
        boughGap: 0.66,         // snow to the underside of a low bough
        drift: true,            // dips hold soft drifts (slow) or ice (fast); off = plain snow, the draft's version
        powder: true,           // powder patches on open snow too, a reason to lift your head
        wait: true,             // rivals who get well ahead sit up and wave until you're close
        waitLead: 7, waitEnd: 4.5,
    };

    // ── hills ────────────────────────────────────────────────────────────────────────────────
    // crest: a curl of snow (ramp up to the lip) and a dip after it, drifted in unless it's ice.
    // fork:  a lip with a raised shelf beyond a gap, and a brook below. They rejoin at x + len.
    // bough: a snowy limb across all three lanes at head height.
    //        The brook is snowed under (a drift) unless it's ice.
    // powder: a patch of soft snow on the open hill. Only when TUNE.powder is on.
    const HILLS = [
        {
            id: 'backyard', name: 'BACKYARD HILL', length: 226, ease: 0.55,
            items: [
                { type: 'bough', x: 40 },
                { type: 'crest', x: 70 },
                { type: 'powder', x: 86, len: 10 },
                { type: 'crest', x: 110 },
                { type: 'bough', x: 142 },
                { type: 'crest', x: 160 },
                { type: 'powder', x: 174, len: 9 },
                { type: 'crest', x: 196, ramp: 7, rise: 0.7, dip: 12, depth: 1.0 },
            ],
        },
        {
            id: 'brook', name: 'FROZEN BROOK', length: 240, ease: 0.2,
            items: [
                { type: 'bough', x: 32 },
                { type: 'fork', x: 58, len: 34 },
                { type: 'powder', x: 100, len: 9 },
                { type: 'bough', x: 116 },
                { type: 'crest', x: 130, ice: true },
                { type: 'fork', x: 164, len: 36, ice: true, limb: true },
                { type: 'crest', x: 216 },
            ],
        },
    ];

    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const lerp = (a, b, t) => a + (b - a) * t;
    const drop = t => 1 - Math.pow(1 - clamp(t, 0, 1), 2.2);    // steep at first: a curl's far side
    const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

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

    // Turns a hill's item list into sampled ground, lips, boughs and surface zones.
    function makeCourse(def, tune) {
        const T = tune || TUNE;
        const n = Math.ceil((def.length + RUNOUT) / STEP) + 2;
        const low = new Float64Array(n), high = new Float64Array(n).fill(NaN);
        const base = x => -T.slope * Math.min(x, def.length + 6);
        for (let i = 0; i < n; i++) low[i] = base(i * STEP);
        const add = (arr, a, b, f) => {
            for (let i = Math.max(0, Math.ceil(a / STEP)); i <= Math.min(n - 1, Math.floor(b / STEP)); i++) {
                arr[i] = base(i * STEP) + f(i * STEP);
            }
        };
        const c = { id: def.id, name: def.name, length: def.length, ease: def.ease || 0, n, low, high, lips: [], boughs: [], zones: [], forks: [] };
        for (const it of def.items) {
            if (it.type === 'crest' || it.type === 'fork') {
                const ramp = it.ramp || 5.5, rise = it.rise || 0.5, x = it.x;
                add(low, x - ramp, x, u => { const t = (u - x + ramp) / ramp; return rise * t * t; });
                const lip = { x, ramp, kind: it.type, rise, y: base(x) + rise };
                if (it.type === 'crest') {
                    const dip = it.dip || 9, depth = it.depth || 0.8, mid = x + dip * 0.4;
                    add(low, x + STEP, mid, u => lerp(rise, -depth, drop((u - x) / (mid - x))));
                    add(low, mid, x + dip, u => lerp(-depth, 0, smooth((u - mid) / (x + dip - mid))));
                    lip.end = x + dip;
                    lip.ice = !!it.ice;
                    if (it.ice) c.zones.push({ kind: 'ice', route: 'low', a: x + 1, b: x + dip });
                    else if (T.drift) c.zones.push({ kind: 'drift', route: 'low', a: x + 1.5, b: x + dip - 0.5 });
                } else {
                    const gap = it.gap || 6, end = x + it.len, depth = it.depth || 1.6;
                    add(low, x + STEP, x + 6, u => lerp(rise, -depth, drop((u - x) / 6)));
                    add(low, x + 6, end - 9, () => -depth);
                    add(low, end - 9, end, u => lerp(-depth, 0, smooth((u - end + 9) / 9)));
                    const s0 = x + gap, mid = lerp(s0, end, 0.45);
                    add(high, s0, mid, u => lerp(0.25, 0.6, smooth((u - s0) / (mid - s0))));
                    add(high, mid, end, u => lerp(0.6, 0, smooth((u - mid) / (end - mid))));
                    lip.end = end;
                    lip.fork = { x0: x, shelf: s0, end, ice: !!it.ice, limb: !!it.limb };
                    c.forks.push(lip.fork);
                    lip.ice = !!it.ice;
                    if (it.ice) c.zones.push({ kind: 'ice', route: 'low', a: x + 3, b: end - 6 });
                    else if (T.drift) c.zones.push({ kind: 'drift', route: 'low', a: x + 3, b: x + 14 });
                    if (it.limb) c.boughs.push({ x: x + 3.4, lo: lip.y + 0.1, hi: lip.y + 2.3, limb: true });
                }
                c.lips.push(lip);
            } else if (it.type === 'powder') {
                if (T.powder) c.zones.push({ kind: 'powder', route: 'low', a: it.x, b: it.x + it.len });
            }
        }
        for (const it of def.items) {
            if (it.type !== 'bough') continue;
            const y = sample(low, n, it.x);
            c.boughs.push({ x: it.x, lo: y + T.boughGap, hi: y + T.boughGap + 0.75 });
        }
        // surface per sample, so a race doesn't search the zones every tick
        c.kinds = ['snow', 'ice', 'powder', 'drift'];
        c.surf = new Uint8Array(n);
        for (const z of c.zones) for (let i = Math.ceil(z.a / STEP); i < Math.min(n, z.b / STEP); i++) c.surf[i] = c.kinds.indexOf(z.kind);
        c.boughs.sort((a, b) => a.x - b.x);
        c.lips.sort((a, b) => a.x - b.x);
        return c;
    }
    function sample(arr, n, x) {
        const f = clamp(x / STEP, 0, n - 1.001), i = f | 0;
        return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
    }
    const onShelf = (c, x) => { for (let i = 0; i < c.forks.length; i++) if (x >= c.forks[i].shelf && x <= c.forks[i].end) return true; return false; };
    const groundY = (c, route, x) => {
        if (route === 'high' && onShelf(c, x)) {
            const y = sample(c.high, c.n, x);
            if (y === y) return y;
        }
        return sample(c.low, c.n, x);
    };
    const slopeAt = (c, route, x) => (groundY(c, route, x + 0.1) - groundY(c, route, x - 0.1)) / 0.2;
    const surfaceAt = (c, route, x) => route === 'high' && onShelf(c, x) ? 'snow' : c.kinds[c.surf[clamp(Math.round(x / STEP), 0, c.n - 1)]];

    // ── one rider ────────────────────────────────────────────────────────────────────────────
    function makeRider(id, c, T, x0) {
        return { id, x: x0 || 0, y: groundY(c, 'low', x0 || 0), v: T.start, vx: T.start, vy: 0, air: false, route: 'low',
            held: false, tick: 0, charge: 0, armed: false, lastLip: -1, late: null, puffT: 0, landT: 99, airT: 0,
            brushes: 0, hops: 0, done: 0, events: [] };
    }

    function launch(r, lip, T, c, charge) {
        const s = slopeAt(c, 'low', Math.min(r.x, lip.x - 0.15)), cos = 1 / Math.sqrt(1 + s * s);
        r.air = true; r.airT = 0; r.lastLip = lip.x; r.late = null; r.hops++;
        r.vx = r.v * cos * (1 + T.boost * charge);
        r.vy = Math.max(r.v * s * cos, 0) + lerp(T.popMin, T.popMax, charge);
        r.y = Math.max(r.y, lip.y);
        r.spring = charge;
        r.events.push({ type: 'launch', charge });
    }

    function brush(r, T) {
        r.brushes++; r.puffT = T.puff;
        if (r.air) { r.vx *= T.brush; r.vy = Math.min(r.vy, 0); } else r.v *= T.brush;
        r.events.push({ type: 'brush' });
    }

    function stepRider(r, held, c, T) {
        const released = r.held && !held;
        const x0 = r.x, y0 = r.y;
        r.held = held; r.tick++;
        r.puffT = Math.max(0, r.puffT - DT);
        r.landT += DT;

        if (r.air) {
            r.airT += DT;
            const sp = Math.hypot(r.vx, r.vy);
            r.vx -= T.kAir * sp * r.vx * DT;
            r.vy -= T.gAir * DT;
            r.x += r.vx * DT; r.y += r.vy * DT;
            // the shelf catches you only if you come down onto it from above
            const shelf = onShelf(c, r.x) ? sample(c.high, c.n, r.x) : NaN;
            const wasOver = onShelf(c, x0) ? y0 >= sample(c.high, c.n, x0) : true;
            const ground = sample(c.low, c.n, r.x);
            let land = null;
            if (shelf === shelf && r.y <= shelf && wasOver && y0 > shelf - 0.45) land = 'high';
            else if (r.y <= ground) land = 'low';
            if (land) {
                const s = slopeAt(c, land, r.x), cos = 1 / Math.sqrt(1 + s * s);
                const along = (r.vx + r.vy * s) * cos;
                const hit = Math.abs(r.vy - r.vx * s) * cos;
                r.v = Math.max(T.vMin, along * (held ? 1 : T.landUp));
                r.air = false; r.route = land; r.y = groundY(c, land, r.x); r.landT = 0;
                r.events.push({ type: 'land', hit, tucked: held, route: land });
            }
        } else {
            const s = slopeAt(c, r.route, r.x), cos = 1 / Math.sqrt(1 + s * s);
            const surf = surfaceAt(c, r.route, r.x);
            const k = surf === 'powder' ? (held ? T.kPlow : T.kSkim) : surf === 'drift' ? (held ? T.kDrift : T.kDriftUp) : held ? T.kTuck : T.kUp;
            r.v += (-T.g * s * cos - T.mu[surf] * T.g * cos - k * r.v * r.v) * DT;
            if (r.done && r.v > 0) r.v = Math.max(0, r.v - 5 * DT);
            else r.v = Math.max(T.vMin, r.v);
            r.x += r.v * cos * DT;
            r.surf = surf;

            const lip = c.lips.find(l => x0 < l.x + 3 && r.x > l.x - l.ramp && l.x !== r.lastLip);
            if (lip) {
                if (x0 < lip.x) {                           // on the ramp
                    if (x0 <= lip.x - lip.ramp) { r.charge = 0; r.armed = false; }
                    if (held) { r.charge = Math.min(1, r.charge + (r.x - x0) / (lip.ramp * 0.8)); r.armed = false; }
                    if (released) r.armed = true;
                    if (r.x >= lip.x) {                     // over the lip
                        const go = T.rule === 'spring' ? !held : r.armed;
                        if (go) { r.x = lip.x; r.y = lip.y; launch(r, lip, T, c, T.rule === 'spring' ? r.charge : 1); }
                        else r.late = { lip, left: held ? T.grace : 0 };
                    }
                } else if (r.late && r.late.lip === lip) {  // just past it: a late release still counts
                    r.late.left -= DT;
                    if (r.late.left < -DT) { r.lastLip = lip.x; r.late = null; }
                    else if (released) launch(r, lip, T, c, r.charge);
                }
            }
            if (!r.air) {
                if (r.route === 'high' && !onShelf(c, r.x)) r.route = 'low';
                r.y = groundY(c, r.route, r.x);
            }
        }

        const tall = held ? T.tallTuck : T.tallUp;
        for (const b of c.boughs) {
            if (x0 < b.x && r.x >= b.x && r.y < b.hi && r.y + tall > b.lo) brush(r, T);
        }
        if (!r.done && r.x >= c.length) {                   // cross the line part-way through a tick
            r.done = (r.tick - 1 + (c.length - x0) / Math.max(1e-9, r.x - x0)) * DT;
            r.events.push({ type: 'finish' });
        }
    }

    // ── bots ─────────────────────────────────────────────────────────────────────────────────
    // A bot sees only the next `see` seconds of hill and presses the same button as everyone.
    //   sigma: timing error in seconds; bias: habitually late (+) or early (-);
    //   high(lip): wants to take the air here; rest: chance of sitting up on open snow
    //   (each hill adds its own 'ease' to a rival's; 'fixed' bots skip that).
    function makeBot(o, c, seed) {
        const R = rng(seed);
        const see = o.see || 1.2;
        const plan = c.lips.map(l => ({ lip: l, high: o.high ? o.high(l, R) : !l.ice,
            err: (o.bias || 0) + (o.sigma || 0) * gauss(R), passed: 0 }));
        const rests = [];
        for (let x = 12; x < c.length - 6; x += 9) if (R() < (o.rest || 0) + (o.fixed ? 0 : c.ease)) rests.push([x, x + 3 + 4 * R()]);
        return (r, T) => {
            const v = Math.max(1, r.air ? r.vx : r.v);
            if (r.air) return r.airT > 0.35;
            const near = c.boughs.find(b => !b.limb && b.x > r.x - 0.5 && b.x - r.x < v * (0.45 + 0.1));
            if (near) return true;
            // looking back and waving. With a small lead they still ride the jumps properly; with a
            // huge one they coast through those too (never into a brook).
            if (r.wave && !c.lips.some(l => (l.fork || !r.far) && l.x > r.x && l.x - r.x < v * 1.3)) return false;
            for (const p of plan) {
                const tt = (p.lip.x - r.x) / v;
                if (tt > see || p.lip.x === r.lastLip) continue;
                if (tt > -0.6) {
                    if (!p.high) { if (tt < 0.8) return true; continue; }
                    if (tt <= 0.05 - p.err) return false;
                    if (tt < 0.8) return true;
                }
            }
            if (c.zones.some(z => z.kind === 'powder' && z.route === r.route && r.x > z.a - v * 0.1 && r.x < z.b)) return !!o.plow;
            return !rests.some(q => r.x >= q[0] && r.x < q[1]);
        };
    }

    // The family. Same body, same physics; only habits differ.
    const RIVALS = {
        snowman: { sigma: 0.10, rest: 0.16, high: (l, R) => R() < (l.ice ? 0.7 : 0.95) },   // loves to fly, even when he shouldn't
        papa: { sigma: 0.07, rest: 0.20, high: (l, R) => R() < (l.ice ? 0.05 : 0.6) }, // tidy and low
        gigi: { sigma: 0.09, bias: 0.05, rest: 0.22, high: (l, R) => R() < (l.ice ? 0.3 : 0.85) }, // lets go late, carries speed
    };

    // ── a race ───────────────────────────────────────────────────────────────────────────────
    // riders[1] is always the player, in the middle lane.
    class Race {
        constructor(o) {
            this.T = Object.assign({}, TUNE, o.tune || {});
            this.c = makeCourse(o.hill, this.T);
            this.seed = o.seed >>> 0;
            this.ids = [o.far || 'snowman', 'ansel', o.near || 'papa'];
            this.riders = this.ids.map(id => makeRider(id, this.c, this.T));
            this.bots = this.ids.map((id, i) => i === 1 ? null : makeBot((o.habits && o.habits[id]) || RIVALS[id], this.c, this.seed * 31 + i * 977 + 5));
            this.tick = 0;
            this.edges = [];        // the player's presses and releases, [tick, held]
            this.last = false;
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
                // no waiting over the last stretch: a race to the line is a race
                r.wave = T.wait && !r.done && r.x < c.length - 28 && lead > (r.wave ? T.waitEnd : T.waitLead);
                r.far = lead > 12;
            });
            this.riders.forEach((r, i) => stepRider(r, i === 1 ? held : r.done ? false : this.bots[i](r, T), c, T));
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

    return { BODY, DT, STEP, RUNOUT, TUNE, HILLS, RIVALS, clamp, lerp, smooth, rng, gauss, makeCourse, groundY, slopeAt,
        surfaceAt, onShelf, makeRider, stepRider, makeBot, Race, replayer };
});
