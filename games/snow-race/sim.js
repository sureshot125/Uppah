#!/usr/bin/env node
// The self-play loop for Ansel & Frosty's Bellywhopping. It runs the game's own rules.js, with rivals.js.
//
//   node games/snow-race/sim.js            in a terminal
//   games/snow-race/lab.html               the same report in a browser
//
// play -> score -> look -> change -> play again. This file plays and scores; the film strips in
// index.html?film (film.js) are for looking. Four kinds of player:
//   habits    hold all day, never touch, tap away: a rule is broken if one of these wins
//   people    know the rule, but press early, late or not at all
//   planner   searches ahead for a very good run: near the ceiling, though a bot that learns can beat it
//   learner   is never told the rule. It sees slopes, height and bars, and finds out by racing
// Everything is raced on Normal, as the game comes; then the six levels on Easy and on Hard as well.
// Bots find exploits, dead stretches and dead choices. They can't tell you if a race is fun.
(function (root) {
    'use strict';
    const isNode = typeof module === 'object' && module.exports;
    const S = isNode ? require('./rules.js') : root.SnowRules;
    if (isNode) require('./rivals.js');                     // the family and the race director; in a browser its own script tag comes before this one
    const { TUNE, HILLS, TRIALS, LEVELS, CAST, BODY, DT, makeCourse, makeRider, stepRider, makeBot, Race, slopeAt, groundY, clamp } = S;
    const T0 = (o, hill) => S.tuned(hill || {}, o);
    const MAX = 60 * 150;                                   // the new hills are a minute long, and somebody who does everything wrong takes longer
    const f1 = v => v.toFixed(1), f2 = v => v.toFixed(2), pct = v => Math.round(v * 100) + '%';
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
    const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];

    // one rider alone on a hill
    function solo(hill, tune, ctl, o) {
        const T = T0(tune, hill), c = makeCourse(hill, T), r = makeRider('solo', c, T);
        const run = { edges: [], held: 0, air: 0, top: 0 };
        let h = false;
        while (r.tick < MAX && !r.done) {
            r.events.length = 0;
            const k = !!ctl(r, T, c);
            if (k !== h) { run.edges.push(r.tick * DT); h = k; }
            stepRider(r, k, c, T);
            run.held += k; run.air += r.air && r.airT > 0.1; run.top = Math.max(run.top, r.air ? r.vx : r.v);
            if (o && o.trace) o.trace(r);
        }
        return Object.assign(run, { t: r.done || 999, r, c, held: run.held / r.tick, air: run.air / r.tick });
    }
    const hold = () => true, coast = () => false;
    const taps = (on, off, from) => r => ((r.tick + (from || 0)) % (on + off)) < on;
    const PEOPLE = {
        beginner: { sigma: 0.28, bias: 0.08, miss: 0.3, rest: 0.25, at: 0.3, far: 0.8, fooled: 0.45, thirst: 0.5, itch: 0.35, duck: 0.3, bells: 0.5 },   // hangs on far too long
        learner: { sigma: 0.17, bias: 0.04, miss: 0.1, rest: 0.1, at: 0.4, far: 0.5, fooled: 0.2, thirst: 0.75, itch: 0.18, duck: 0.6, bells: 0.7 },    // itch: hops where he should stay down; duck: hops a snowball
        practised: { sigma: 0.08, rest: 0.03, at: 0.45, far: 0.3, fooled: 0.05, thirst: 0.95, itch: 0.05, duck: 0.9, bells: 0.95 },
        sharp: { sigma: 0.035, at: 0.45, far: 0.3, fooled: 0, thirst: 1, itch: 0, duck: 1, bells: 1 },
    };
    const person = (name, hill, tune, seed) => { const T = T0(tune, hill); return makeBot(typeof name === 'string' ? PEOPLE[name] : name, makeCourse(hill, T), seed); };
    // A steady rider who always presses the same share of the way up a rise: average time for each.
    const PLACES = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95];
    const pressAt = (hill, tune, n) => PLACES.map(at => mean(Array.from({ length: n || 4 }, (_, i) => solo(hill, tune, person({ sigma: 0.04, at }, hill, tune, i * 17 + 3)).t)));
    // The same press, but with a tap instead of a hold, or a hold that never lets go.
    const styled = secs => { let since = -1; return (r, T, c) => { if (r.air && since >= 0) { since += DT; return since < secs; } since = -1; if (S.wants(r, c, T, {})) { since = 0; return true; } return false; }; };
    const style = (hill, tune, secs) => solo(hill, tune, styled(secs)).t;
    // THE FIRST QUESTION: does a press do anything you can see? From moments all over a normal run,
    // press or don't, and measure how far apart the two riders are a moment later.
    function press(hill, tune) {
        const T = T0(tune, hill), c = makeCourse(hill, T), from = [];
        solo(hill, tune, person('learner', hill, tune, 5), { trace: r => { if (r.tick % 9 === 0 && !r.air && !r.held && r.x < c.length - 15) from.push(Object.assign({}, r, { events: null })); } });
        const go = (r, f, secs) => { const g = Object.assign({}, r); for (let i = 0; i < Math.round(secs / DT); i++) stepRider(g, f(i * DT), c, T); return g; };
        const no = () => false, yes = () => true, tap = t => t < 0.1;
        const gap = (f, h, s) => q(from.map(r => go(r, f, s).y - go(r, h, s).y), 0.5);
        const flight = f => q(from.map(r => { const g = Object.assign({}, r); let t = 0; do { stepRider(g, f(t), c, T); t += DT; } while (g.air && t < 4); return t; }), 0.5);
        return { n: from.length, works: from.filter(r => { let up = 0; const g = Object.assign({}, r); for (let i = 0; i < 18; i++) { stepRider(g, tap(i * DT), c, T); up = Math.max(up, g.y - groundY(c, g.route, g.x)); } return up > 0.3; }).length / from.length, at10: gap(yes, no, 0.1), at25: gap(yes, no, 0.25), tapAir: flight(tap), holdAir: flight(yes) };
    }
    // Every quarter of a metre of snow, ice and bridge, slow to fast, a tap and a hold: any spot where
    // a press leaves you on the ground is a broken promise. Returns those spots.
    function dead(hill, tune) {
        const T = T0(tune, hill), c = makeCourse(hill, T), bad = []; let n = 0;
        for (const route of ['low', 'high']) for (let x = 0.5; x < c.length + 10; x += 0.25) {
            if (route === 'high' && !S.onDeck(c, x)) continue;
            for (const v of [5, 8, 11]) for (const secs of [0.1, 9]) {
                const r = Object.assign(makeRider('dead', c, T, x), { v, route, y: groundY(c, route, x), events: null, rollI: c.rollers.length }); let up = 0, t = 0;     // no roller right on top of him
                do { stepRider(r, t < secs, c, T); t += DT; up = Math.max(up, r.y - groundY(c, route, r.x)); } while (r.air && t < 4);
                n++; if (up < 0.3 || t < 0.2) bad.push([route, x, v, secs, +up.toFixed(2), +t.toFixed(2)]);
            }
        }
        return { n, bad };
    }
    // Tapping without looking, at every rhythm from a flutter to a slow rock: the quickest one.
    const BEATS = [6, 10, 15, 22, 32, 45, 60];
    function mash(hill, tune) {
        let best = { t: 1e9 };
        for (const on of BEATS) for (const off of BEATS) { const t = solo(hill, tune, taps(on, off)).t; if (t < best.t) best = { t, on, off }; }
        return best;
    }

    // The ceiling: a beam search over the button, a decision every 0.1 s.
    function planner(hill, tune, beam) {
        const T = T0(tune, hill), c = makeCourse(hill, T);
        let live = [{ r: Object.assign(makeRider('plan', c, T), { events: null }), path: null, h: false }], best = null;
        for (let d = 0; d < 900 && live.length && !best; d++) {
            const next = [];
            for (const n of live) for (const h of [false, true]) {
                const r = Object.assign({}, n.r);
                for (let i = 0; i < 6 && !r.done; i++) stepRider(r, h, c, T);
                const m = { r, h, path: { h, up: n.path }, s: r.x + 0.9 * (r.air ? Math.hypot(r.vx, r.vy) : r.v) + 0.055 * 9 * (r.y + T.slope * r.x) - (h !== n.h ? 0.02 : 0) };
                if (r.done && (!best || r.done < best.r.done)) best = m;
                next.push(m);
            }
            // keep the best of each kind of state, so a slow start that pays later survives
            next.sort((a, b) => b.s - a.s);
            const seen = new Map(); live = [];
            for (const m of next) {
                const key = (m.r.air ? 'a' : 'g') + Math.round(m.r.y * 2) + (m.h ? 'h' : 'u'), k = seen.get(key) || 0;
                if (k > 5) continue;
                seen.set(key, k + 1); live.push(m);
                if (live.length >= (beam || 90)) break;
            }
        }
        const plan = []; for (let p = best.path; p; p = p.up) plan.unshift(p.h);
        return { t: best.r.done, plan, ctl: r => plan[Math.floor(r.tick / 6)] || false };
    }

    // The learner. What it can see, as a person could: the slope here and just ahead, how high and
    // how fast it is falling, what is under its landing, a bar coming. No rule, no hints.
    function sees(r, c) {
        const v = r.air ? r.vx : r.v, at = s => slopeAt(c, r.route, Math.min(r.x + v * s, c.length + 20)) * 3;
        const bar = c.bars.find(b => b.x > r.x), near = bar ? clamp(1 - (bar.x - r.x) / (v * 0.9), 0, 1) : 0;
        const a = r.air ? 1 : 0, up = r.air ? Math.min(2, r.y - groundY(c, 'low', r.x)) : 0;
        return [1, at(0) * (1 - a), at(0.25) * (1 - a), at(0.5) * (1 - a), a, a * up, a * at(0.35), a * at(0.6), a * r.vy * 0.3, near * (1 - a)];
    }
    const policy = w => (r, T, c) => { const f = w.length > 10 ? sees2(r, c) : sees(r, c); let s = 0; for (let i = 0; i < w.length; i++) s += w[i] * f[i]; return s > 0 && !(r.held && !r.air && c.play !== 'wings'); };   // a new press needs the finger up first
    // The same eyes for all three games when they are compared: slopes, height, falling, and something
    // in the way (a bar or a heap), in front of him or underneath.
    function sees2(r, c) {
        const v = r.air ? r.vx : r.v, at = s => slopeAt(c, r.route, Math.min(r.x + v * s, c.length + 20)) * 3, a = r.air ? 1 : 0;
        const block = c.heaps.find(h => h.b > r.x) || c.bars.map(b => ({ a: b.x, b: b.x + 0.5 })).find(b => b.b > r.x), gone = block ? block.a - r.x : 99;
        return [1, at(0) * (1 - a), at(0.25) * (1 - a), at(0.5) * (1 - a), a, a * Math.min(2, r.y - groundY(c, 'low', r.x)), a * at(0.35), a * at(0.6), a * r.vy * 0.3,
            (1 - a) * clamp(1 - gone / (v * 0.9), 0, 1), a * (block && gone < v * 0.35 ? 1 : 0)];
    }
    function learner(hill, tune, seed, rounds, size, eyes) { // cross-entropy: try habits, keep the quick ones, vary them
        const R = S.rng(seed), dim = eyes || 10, P = size || 16, m = new Array(dim).fill(0), sd = new Array(dim).fill(1);
        const log = []; let races = 0, top = null;
        for (let g = 0; g < rounds; g++) {
            const pop = [];
            for (let i = 0; i < P; i++) {
                const w = m.map((v, k) => v + sd[k] * S.gauss(R)), t = solo(hill, tune, policy(w)).t;
                races++; pop.push({ w, t });
                if (!top || t < top.t) top = { w, t, at: races };
            }
            pop.sort((a, b) => a.t - b.t);
            const el = pop.slice(0, P >> 2);
            for (let k = 0; k < dim; k++) { m[k] = mean(el.map(e => e.w[k])); sd[k] = Math.sqrt(mean(el.map(e => (e.w[k] - m[k]) ** 2))) + 0.35 * 0.8 ** g; }
            log.push({ races, best: top.t, median: q(pop.map(p => p.t), 0.5) });
        }
        return { log, top, ctl: policy(top.w) };
    }

    // ── the new things on the hill ───────────────────────────────────────────────────────────
    // A hill with one of everything, laid out as a real level could be. The levels themselves are in rules.js.
    const flat = (L, o) => Object.assign({ type: 'flat', L }, o);
    const PARK = {
        id: 'park', name: 'PARK', play: 'heaps', rival: 'papa', level: 9, start: [7, 0, 3.6], tail: -14, tune: LEVELS[0].tune, items: [
            flat(12), { L: 21, A: 1.5, heap: 'short', bells: 'hop' }, { L: 20, A: 1.2, bells: 'low' }, { L: 21, A: 1.5, heap: 'short' }, { L: 20, A: 1.4, gift: true },
            flat(14, { strip: true, bells: 'low' }), { L: 28, A: 2, ramp: true, bells: 'fly' }, flat(12), { type: 'creek', L: 22, bells: 'fly' }, { L: 18, A: 1.4, heap: 'short' },
            { L: 24, A: 1.5, roller: 'small' }, { L: 20, A: 1.2, bough: true, bells: 'low' }, { L: 24, A: 1.8, heap: 'long' }, { L: 20, A: 1.2, hats: ['magic', 'straw'] }, flat(16, { bells: 'low' }), { L: 20, A: 1.4 },
            { type: 'creek', L: 32, floes: 3, bells: 'hop' }, { L: 20, A: 1.4, gift: true }, flat(12), { type: 'fork', L: 23, A: 1.7, len: 32, high: 'gift', low: 'strip' },
            { L: 24, A: 1.5, roller: 'big' }, flat(12, { bells: 'low' }), { L: 30, A: 2.2, ramp: true, creek: 8, bells: 'fly' }, flat(14, { bells: 'low' }), { L: 40, A: 3.2, peak: 0.3, heap: 'long' },
        ],
    };
    // One thing by itself between two flats, met at three speeds. A rider who looks does the right thing; the others do one fixed thing there.
    const LONE = {
        'bells, low': [flat(14, { bells: 'low' }), 'tap'], 'bells, small arch': [{ L: 20, A: 1.4, bells: 'hop' }, 'never'], 'bells, big arch': [flat(20, { bells: 'fly' }), 'never', 'tap'],
        'short heap': [{ L: 21, A: 1.5, heap: 'short' }, 'never', 'hold'], 'long heap': [{ L: 24, A: 1.8, heap: 'long' }, 'never', 'tap'],
        'creek': [{ type: 'creek', L: 22 }, 'never', 'tap'], 'creek past a rise': [{ L: 24, A: 1.5, creek: 6 }, 'never', 'tap'], 'three floes': [{ type: 'creek', L: 32, floes: 3 }, 'never'],
        'ramp': [{ L: 28, A: 2, ramp: true }, 'never'], 'ramp over a creek': [{ L: 30, A: 2.2, ramp: true, creek: 8 }, 'never', 'tap'],
        'strip': [flat(14, { strip: true }), 'tap'], 'strip on a rise': [{ L: 20, A: 1.3, strip: true }, 'tap'], 'bough': [{ L: 20, A: 1.2, bough: true }, 'tap', 'hold'],
        'small roller': [{ L: 24, A: 1.5, roller: 'small' }, 'never'], 'big roller': [{ L: 24, A: 1.5, roller: 'big' }, 'never'], 'gift, a mug in it': [{ L: 20, A: 1.4, gift: true }, 'never'],
    };
    const lone = (item, more) => { const hill = { items: [flat(26), item, flat(34)], tail: 10, play: 'heaps', tune: Object.assign({}, LEVELS[0].tune, more) }, T = T0({}, hill); return { T, c: makeCourse(hill, T) }; };
    // from x, at speed v, until he is well past it. how: 'look', 'never', or a tap or a hold right where the thing asks for one
    function past({ T, c }, how, v, x) {
        const r = Object.assign(makeRider('lone', c, T, x || 12), { v }), t = c.things.find(k => k.kind !== 'pick'), ball = c.rollers[0], log = [];
        const spot = ball ? ball.a + 7 : !t ? 34 : t.kind === 'down' ? t.a - 1.5 : t.kind === 'over' ? t.a - t.lead + 0.2 : t.a + 0.2;
        let at = -1, held = false, top = 0;
        while (r.x < c.length && r.tick < 1800) {
            r.events.length = 0;
            if (at < 0 && r.x >= spot && !r.air) at = r.tick;
            if (how === 'look') { if (r.tick % 2 === 0) held = S.wants(r, c, T, {}); } else held = how !== 'never' && at >= 0 && (r.tick - at) * DT < (how === 'tap' ? 0.1 : 9);
            stepRider(r, held, c, T); log.push(...r.events); top = Math.max(top, r.air ? r.vx : r.v);
        }
        return { t: r.tick * DT, r, log, top };
    }
    const SPEEDS = [8, 9.5, 11], lost = (k, how) => mean(SPEEDS.map(v => past(k, how, v).t)) - mean(SPEEDS.map(v => past(k, 'look', v).t));
    // the same press at everything there is, whatever it is: a tap, or a hold until he is down
    const same = secs => { let since = -1; return (r, T, c) => { if (since >= 0) { since += DT; if (since < secs && (r.air || since < 0.1)) return true; since = -1; return false; } if (!r.air && !r.held && (c.things.some(t => r.x > t.a - 2.2 && r.x < t.b - 0.5) || c.trails.some(t => t.kind === 'low' && Math.abs(r.x - t.a - 2) < 1))) { since = 0; return true; } return false; }; };
    // What there is to do on a hill, and when a good rider gets there. gap: the longest time with nothing at all, and where: when it starts. quiet: the longest with
    // nothing but low bells, which ask for nothing
    function timeline(hill, tune) {
        const T = T0(tune, hill), c = makeCourse(hill, T), when = [0], KIND = { over: 'heap', down: 'strip', pick: 'treat' };
        solo(hill, tune, person('sharp', hill, tune, 3), { trace: r => { while (when.length <= r.x) when.push(r.tick * DT); } });
        const at = x => when[clamp(Math.round(x), 0, when.length - 1)];
        const list = [...c.things.map(t => ({ what: t.wet ? 'water' : t.bough ? 'bough' : KIND[t.kind] || t.kind, a: t.a, b: t.b })), ...c.trails.map(t => ({ what: t.kind + ' bells', a: t.a, b: t.b }))].filter(t => t.what !== 'arch').sort((m, n) => m.a - n.a).map(t => Object.assign(t, { t: at(t.a), end: at(t.b) }));
        const longest = l => { let end = 0, gap = 0, where = 0; for (const t of l) { if (t.t - end > gap) { gap = t.t - end; where = end; } end = Math.max(end, t.end); } return { gap, where }; };
        return Object.assign({ list, quiet: longest([...list.filter(t => t.what !== 'low bells'), { t: when[when.length - 1], end: 0 }]).gap, t: when[when.length - 1], len: c.length }, longest(list));
    }

    // What must hold for all of that.
    // ── the bells you carry ──────────────────────────────────────────────────────────────────
    // What a rider has in his bag, kept by somebody who only hears what he says. led: { bag, rung, full, wrong } and how often each mishap cost him the lot he can lose
    const DROPS = ['heap', 'splash', 'rolled', 'straw', 'splat', 'bumped', 'tangled'], ledger = () => Object.assign({ bag: 0, rung: 0, full: 0, wrong: 0, dump: 0, some: 0, none: 0 }, ...DROPS.map(k => ({ [k]: 0 })));
    function tally(r, T, led) {
        r.events.forEach((e, i) => {
            const next = r.events[i + 1] || {}, last = r.events[i - 1] || {}, was = led.bag;
            if (e.type === 'bell') { led.rung++; led.bag = Math.min(T.bag, was + 1); const top = led.bag === T.bag && was < T.bag; led.full += top; led.wrong += e.bag !== led.bag || (next.type === 'full') !== top; }
            else if (DROPS.includes(e.type) && !e.again) { const lost = Math.min(T.spill, was); led.bag -= lost; led[lost === T.spill ? e.type : lost ? 'some' : 'none']++; led.wrong += (next.type === 'spill' ? next.n : 0) !== lost; }
            else if (e.type === 'spill') led.wrong += !DROPS.includes(last.type) || !!last.again; else if (e.type === 'full') led.wrong += last.type !== 'bell';
            else if (e.type === 'dump') led.dump += was > 0;
        });
        led.wrong += r.bag !== led.bag;
    }
    // The games from before there were bells, played by six thumbs each: when everybody was home, what they muffed and how often they hopped. These are from the last game without a bag
    const OLD = () => [...HILLS, ...Object.values(TRIALS)], BEFORE = { backyard: '5d8fbd74', brook: 'fac2fab5', heaps: 'bdb27b59', wings: '580f5749' };
    function print(hill, seen) {
        const ways = [seed => { const R = S.rng(seed); let h = false; return () => { if (R() < 0.05) h = !h; return h; }; }, () => coast, () => hold, () => taps(8, 7), s => person('learner', hill, {}, s), s => person('sharp', hill, {}, s)], text = [];
        ways.forEach((make, i) => { const race = new Race({ hill, seed: 70 + i, near: i % 2 ? 'papa' : 'gigi' }), ctl = make(i + 1); while (!race.over && race.tick < MAX) { race.step(ctl(race.player, race.Ts[1])); if (seen) race.riders.forEach(seen); } text.push(race.riders.map(r => [r.done.toFixed(4), r.muffs, r.uppahs])); });
        let k = 2166136261; for (const ch of JSON.stringify(text)) k = Math.imul(k ^ ch.charCodeAt(0), 16777619) >>> 0; return k.toString(16);
    }
    function bagChecks(ok) {
        const T = T0({}, PARK), most = T.bag;
        { // whole races by people who get a lot wrong, and the bag of all three
            const you = ledger(), them = [], kinds = [() => coast, s => taps(8, 7, s), s => child(s), ...['beginner', 'learner', 'practised'].map(p => (s, hill) => person(p, hill, {}, s))]; let races = 0, short = 0, over = 0;
            [...LEVELS, PARK, ...LEVELS, PARK].forEach((hill, lv) => kinds.forEach((make, i) => { const seed = lv * 6 + i, race = new Race({ hill, seed, me: RIDERS[seed % RIDERS.length], near: S.FAMILY[seed % S.FAMILY.length], skill: S.SKILLS[seed % 3] }), ctl = make(seed, hill), led = race.riders.map(ledger); races++;
                while (!race.over && race.tick < MAX) { race.step(!race.player.done && ctl(race.player, race.Ts[1])); race.riders.forEach((r, k) => { tally(r, race.Ts[k], led[k]); over = Math.max(over, r.bag); }); }
                for (const k in you) you[k] += led[1][k]; them.push(led[0], led[2]); short += race.riders.some((r, k) => r.bells !== led[k].rung); }));
            const theirs = ledger(); for (const l of them) for (const k in theirs) theirs[k] += l[k]; const note = l => DROPS.map(k => k + ' ' + l[k]).join(', ');
            ok('BAG: every bell rung is one more, up to twenty and no further, and he says so each time, and when it is full', most === 20 && !you.wrong && !short && over === most && you.rung > 2000 && you.full > 30, you.rung + ' bells in ' + races + ' races, full ' + you.full + ' times');
            ok('BAG: a heap, the water, a roller, the straw hat, a snowball, the glass ball or the lights cost five, or what there is; a branch and everything else nothing', T.spill === 5 && !you.wrong && DROPS.every(k => you[k] > 4) && you.some > 0 && you.none > 0 && you.dump > 10, 'five lost: ' + note(you) + '; fewer ' + you.some + ', nothing to lose ' + you.none + '; under a branch with bells ' + you.dump + ' times');
            ok('BAG: the other two live by the same rule, each with his own', !theirs.wrong && DROPS.every(k => theirs[k] > 4) && theirs.full > them.length / 2 && new Race({ hill: LEVELS[0], seed: 1 }).Ts.every(v => ['bag', 'spill', 'bagA', 'bagFly', 'bagRamp'].every(k => v[k] === T[k])), theirs.rung + ' bells, full ' + theirs.full + ' times in ' + them.length + ' rides; five lost: ' + note(theirs));
        }
        { // what they do: on even snow, sliding and hopping, with none to twenty of them
            const hill = { items: [flat(170)], tail: 0, play: 'heaps', tune: LEVELS[0].tune }, T2 = T0({}, hill), c = makeCourse(hill, T2), go = (bag, ctl) => { const r = Object.assign(makeRider('bag', c, T2, 5), { v: 8, bag }); let v = 0; while (r.x < 125) { r.events.length = 0; stepRider(r, ctl(r), c, T2); v = r.air ? r.vx : r.v; } return { t: r.tick * DT, v }; };
            const ways = { sliding: coast, 'a hop now and then': taps(8, 82) }, all = Object.values(ways).map(w => Array.from({ length: most + 1 }, (_, bag) => go(bag, w))), gain = all.map(l => 1 - l[most].t / l[0].t), step = all.map(l => Math.max(...l.slice(1).map((v, i) => 1 - v.t / l[i].t)));
            ok('BAG: each one makes him quicker, a little, and all twenty so much that nobody has to be told', all.every(l => l.every((v, i) => !i || v.t < l[i - 1].t)) && Math.min(...gain) > 0.09 && Math.max(...step) < 0.04, Object.keys(ways).map((w, i) => w + ', 120 m of even snow: ' + f1(all[i][0].t) + ' s with none, ' + f1(all[i][10].t) + ' with ten, ' + f1(all[i][most].t) + ' with twenty (' + pct(gain[i]) + ' quicker; at the end ' + f1(all[i][0].v) + ' and ' + f1(all[i][most].v) + ' m/s)').join('; '));
            // his bag never empty, and none for the one who looks
            const lead = LEVELS.map(h => { const T3 = T0({}, h), k = makeCourse(h, T3), r = makeRider('full', k, T3); while (!r.done && r.tick < MAX) { r.events.length = 0; r.bag = most; stepRider(r, false, k, T3); } return r.done - mean(Array.from({ length: 12 }, (_, i) => solo(h, { bag: 0 }, person('learner', h, {}, i * 13 + 7)).t)); });
            ok('BAG: and still no win by itself. Sliding down with all twenty from start to finish is slower than a learner who has none', Math.min(...lead) > 3, lead.map(f1).join(' ') + ' s slower');
        }
        { // and none of it in the older games
            let odd = 0; const now = OLD().map(hill => [hill.id, print(hill, r => { odd += r.bag !== 0 || r.events.some(e => ['bell', 'spill', 'full'].includes(e.type)); })]);
            ok('BAG: in the older games nobody has one', !odd, now.length + ' games');
            if (isNode) ok('THE OLDER GAMES come out as they always did, to the tick', now.every(([id, v]) => BEFORE[id] === v), now.map(v => v.join(' ')).join(', '));
        }
    }
    function toyChecks(ok) {
        for (const [name, [item, ...wrong]] of Object.entries(LONE)) {
            const k = lone(item), cost = wrong.map(h => lost(k, h)), clean = SPEEDS.every(v => !past(k, 'look', v).r.muffs);
            ok('ALONE, ' + name + ': looking is right, and pays', clean && cost.every(v => v > 0.2) && Math.max(...cost) > 0.35 && Math.max(...cost) < 2.6, wrong.map((h, i) => h + ' loses ' + f2(cost[i]) + ' s').join(', '));
        }
        { // a hop for joy
            // to the finish inside the tick: a whole tick is 3% of a tap, too coarse to see this
            const hill = { items: [flat(60)], tail: 0, play: 'heaps', tune: LEVELS[0].tune }, T = T0({}, hill), c = makeCourse(hill, T), go = (v, secs) => { const r = Object.assign(makeRider('hop', c, T, 2), { v }); let air = 0; while (!r.done && r.tick < 3000) { stepRider(r, r.tick >= 10 && r.tick < 10 + secs * 60, c, T); air += r.air ? DT : 0; } return [r.done, air]; };
            const cost = secs => [7, 8, 9, 10, 11, 12].map(v => { const [t, air] = go(v, secs); return (t - go(v, 0)[0]) / air * 100; }), tap = cost(0.1), long = cost(9);
            ok('A HOP on clear snow costs under 5% of the time it takes, up to 11 m/s', Math.max(...tap.slice(0, 5), ...long.slice(0, 5)) < 5, '7 to 12 m/s: tap ' + tap.map(v => f1(v)).join(' ') + '; hold ' + long.map(v => f1(v)).join(' '));
        }
        { // how long you have to press in time, for everything that has to be hopped, at every speed people come with
            const room = (item, v, secs, good) => { const k = lone(item), t = k.c.things[0], last = t.kind === 'over' ? t.a : t.b + 1; let n = 0; for (let x = t.a - 9; x < last; x += 0.05) { const r = Object.assign(makeRider('room', k.c, k.T, x), { v }); let i = 0; do stepRider(r, i++ * DT < secs, k.c, k.T); while (i < 240 && (r.air || r.x < t.b + 3)); n += good(r); } return n * 0.05 / v; };
            const V = [7, 8, 9, 10, 11, 12], all = (item, secs, good) => V.map(v => room(item, v, secs, good)), dry = r => !r.muffs, note = a => a.map(f2).join(' ');
            const s = all({ L: 21, A: 1.5, heap: 'short' }, 0.1, dry), l = all({ L: 24, A: 1.8, heap: 'long' }, 9, dry), x = all({ L: 24, A: 1.8, heap: 'long' }, 0.1, dry), w = all({ type: 'creek', L: 22 }, 9, dry), wt = all({ type: 'creek', L: 22 }, 0.1, dry);
            ok('HEAPS at 7 to 12 m/s: time to clear a short one with a tap, and a long one with a hold', Math.min(...s) > 0.3 && Math.min(...l) > 0.25, note(s) + '; ' + note(l));
            ok('   and at everyday speeds a tap will not do for a long one, or for a creek', x[0] + x[1] + wt[0] + wt[1] < 0.02, note(x) + '; ' + note(wt));
            ok('CREEK at 7 to 12 m/s: time to clear it with a hold', Math.min(...w) > 0.3, note(w));
            const hat = (hats, want) => all({ L: 20, A: 1.2, hats }, 0.1, r => r.took.includes(want)), top = hat(['magic', 'straw'], 'magic'), silly = hat(['straw', 'magic'], 'straw'), mug = all({ L: 20, A: 1.4, nog: 'air' }, 0.1, r => r.took.includes('nog'));
            ok('HATS: the top hat and the mug up high are easy to get; for the straw one he has to be right up there', Math.min(...top) > 0.45 && Math.min(...mug) > 0.45 && V.every((v, i) => silly[i] < top[i] - 0.1), 'top hat ' + note(top) + '; mug ' + note(mug) + '; straw ' + note(silly));
        }
        { // the bells hang where good riders really go
            const T = T0({}, PARK), c = makeCourse(PARK, T), arch = c.bells.filter(b => b.kind !== 'low').length, runs = ['practised', 'sharp'].map(p => mean(Array.from({ length: 12 }, (_, i) => { let n = 0; solo(PARK, {}, person(p, PARK, {}, i * 13 + 7), { trace: r => { for (const e of r.events) if (e.type === 'bell' && c.bells[e.i].kind !== 'low') n++; } }); return n / arch; })));
            ok('BELLS: good riders ring most of the bells in the arches', runs[0] > 0.75 && runs[1] > 0.88, 'practised ' + pct(runs[0]) + ', sharp ' + pct(runs[1]) + ' of ' + arch);
            const twice = makeCourse(PARK, T); ok('BELLS: the same hill always has the same bells', twice.bells.every((b, i) => b.x === c.bells[i].x && b.y === c.bells[i].y) && c.bells.every((b, i) => !i || b.x >= c.bells[i - 1].x), c.bells.length + ' bells, ' + c.trails.length + ' trails');
        }
        { // one fixed thing all race
            const t = make => mean(Array.from({ length: 10 }, (_, i) => solo(PARK, {}, make(i * 13 + 7)).t)), good = t(s => person('practised', PARK, {}, s)), kinds = { never: () => coast, 'held down': () => hold, 'taps 4/s': s => taps(8, 7, s), 'taps 1/s': s => taps(30, 30, s * 4), 'a tap at everything': () => same(0.1), 'a hold at everything': () => same(9) }, cost = Object.values(kinds).map(m => t(m) - good);
            ok('LOOKING beats any one habit, by a good way', Math.min(...cost) > 3, 'practised ' + f1(good) + ' s; ' + Object.keys(kinds).map((n, i) => n + ' +' + f1(cost[i])).join(', '));
        }
        { // a fork: two roads, both worth taking
            const go = low => { const k = lone({ type: 'fork', L: 23, A: 1.7, len: 32, high: 'gift', low: 'strip' }); return mean(SPEEDS.map(v => { const r = Object.assign(makeRider('fork', k.c, k.T, 12), { v }); let h = false; while (r.x < k.c.length && r.tick < 1800) { if (r.tick % 2 === 0) h = S.wants(r, k.c, k.T, { low: () => low }); stepRider(r, h, k.c, k.T); } return r.tick * DT + (low ? 0 : r.gifts ? 0 : 99); })); }, high = go(false), brook = go(true);
            ok('FORK: the high road (bells and a gift) and the low one (strip and bells) are both worth taking', Math.abs(high - brook) <= 0.4, f2(high) + ' and ' + f2(brook) + ' s, with egg nog in the gift');
        }
        { // snowballs: what one costs, and that being in the air is all it takes
            const hill = { id: 'balls', items: [flat(200)], tail: 10, play: 'heaps', tune: LEVELS[0].tune, start: [3, 10, 0] };
            const go = (ball, hop) => { const race = new Race({ hill, seed: 3 }), p = race.player, seen = []; while (p.x < 90 && race.tick < 1500) { if (ball && race.tick === 60) race.riders[0].armed = true; const near = p.coming > 0 && p.coming < 0.2; race.step(hop && (near || p.air && p.held && p.coming > 0)); seen.push(...p.events.map(e => e.type)); } return { t: race.tick * DT, seen, v: p.v }; };
            const none = go(false, false), hit = go(true, false), dodged = go(true, true);
            ok('SNOWBALL: it costs a little, and a hop makes it miss', hit.seen.includes('splat') && dodged.seen.includes('dodge') && hit.t - none.t > 0.2 && hit.t - none.t < 1.5 && dodged.t < hit.t - 0.2, 'hit ' + f2(hit.t - none.t) + ' s, dodged ' + f2(dodged.t - none.t) + ' s');
            let n = 0, close = 99, last = 0, rough = 0, stop = 0, top = 0, same2 = true, thrown = 0;
            for (let seed = 1; seed <= 24; seed++) {
                const run = ctl => { const race = new Race({ hill: PARK, seed }); let at = -99, still = [0, 0, 0]; while (!race.over && race.tick < MAX) { race.step(ctl(race)); race.riders.forEach((r, i) => { const v = r.air ? r.vx : r.v; top = Math.max(top, v); still[i] = v < 1.5 && !r.done ? still[i] + 1 : 0; stop = Math.max(stop, still[i]); for (const e of r.events) { if (e.type === 'throw') thrown++; if (e.type === 'incoming' && i === 1) { n++; close = Math.min(close, race.tick * DT - at); at = race.tick * DT; if (!race.riders.some(q => q !== r && q.x < r.x)) last++; } if (e.type === 'splat' && r.swim) rough++; } }); } return race; };
                const bot = person(['beginner', 'learner', 'practised'][seed % 3], PARK, {}, seed), a = run(race => !race.player.done && bot(race.player, race.Ts[1])), play = S.replayer(a.edges), b = run(race => play(race.tick));
                same2 = same2 && a.over && a.riders.every((r, i) => r.done === b.riders[i].done && r.gifts === b.riders[i].gifts && r.splats === b.riders[i].splats && r.bells === b.riders[i].bells);
            }
            ok('SNOWBALLS and the rest: the player gets his peace after each, never while last, never in the water', n > 0 && close >= S.ITEMS.normal.peace && !last && !rough, thrown / 2 + ' thrown in 24 races, ' + n / 2 + ' at the player, closest ' + f1(close) + ' s');
            let m = 0, near2 = 99, bad = 0;
            for (let seed = 1; seed <= 24; seed++) {
                const hill = LEVELS[seed % 6], race = new Race({ hill, seed }), bot = person(['beginner', 'learner', 'practised', 'sharp'][seed % 4], hill, {}, seed); let at = -99;
                while (!race.player.done && race.tick < MAX) { if (race.tick % 30 === 0) race.riders[0].armed = race.riders[2].armed = true; race.step(bot(race.player, race.Ts[1])); const p = race.player; for (const e of p.events) if (e.type === 'incoming') { m++; near2 = Math.min(near2, race.tick * DT - at); at = race.tick * DT; bad += p.swim || p.roll > 0 || p.pack > 0 || !race.riders.some(q => q !== p && q.x < p.x) ? 1 : 0; } }
            }
            ok('SNOWBALLS: even if everybody else always has one ready, the player gets his peace', m > 12 && near2 >= S.ITEMS.normal.peace && !bad, m + ' things at the player in 24 races on the levels, closest ' + f1(near2) + ' s');
            ok('PARK: whole races with gifts and snowballs replay exactly', same2);
            ok('PARK: nobody in a whole race goes faster than 16.5 m/s or stands still for long', top < 16.5 && stop * DT < 1.6, 'top ' + f1(top) + ' m/s, longest stop ' + f1(stop * DT) + ' s');
        }
        thrownChecks(ok);
        { // a press works everywhere, and a look ahead changes nothing
            const d = dead(PARK); ok('PARK: a press lifts you from every spot, in the water too', !d.bad.length, d.n + ' presses, ' + d.bad.length + ' that do nothing' + (d.bad.length ? ', first at ' + d.bad[0].join(' ') : ''));
            let odd = 0, n = 0; const T = T0({}, PARK), c = makeCourse(PARK, T); solo(PARK, {}, taps(20, 14), { trace: r => { if (r.tick % 40) return; const was = JSON.stringify(r), g = S.ghost(r); for (let i = 0; i < 90; i++) stepRider(g, i % 20 < 8, c, T); n++; odd += JSON.stringify(r) !== was; } });
            ok('PARK: looking ahead with a ghost changes nothing for the rider', !odd && n > 50, n + ' looks');
        }
        { // everything in every state: in the air, blown along, packed up, dripping, past the line
            const T = T0({}, PARK), c = makeCourse(PARK, T), R = S.rng(5); let bad = 0, late = 0, n = 0;
            for (let i = 0; i < 400; i++) {
                const r = Object.assign(makeRider('any', c, T, R() * c.length), { v: 4 + 9 * R() }), what = i % 8; if (what === 1) r.wind = T.windT; if (what === 2) r.pack = T.packT; if (what === 3) r.nog = T.nogT; if (what === 4) { r.air = true; r.y += 3 * R(); r.vx = 9; r.vy = 6 * R(); } if (what === 5) { r.roll = T.rollT; } if (what === 6) r.due = 'magic'; if (what === 7) { r.due = 'snowball'; r.snowed = 0.5; }
                const from = r.x; let h = false; for (let k = 0; k < 240; k++) { if (R() < 0.06) h = !h; stepRider(r, h, c, T); if (!isFinite(r.x + r.y + r.v + r.vx + r.vy) || r.y < groundY(c, 'low', r.x) - 0.05) bad++; } n++; late += r.x < from + 8 && !r.done;
            }
            ok('PARK: from anywhere, in any state, everybody goes on down the hill', !bad && !late, n + ' starts, 4 s each');
            const race = new Race({ hill: PARK, seed: 2 }), bot = person('sharp', PARK, {}, 1); while (!race.player.done && race.tick < MAX) race.step(bot(race.player, race.Ts[1])); race.riders[0].armed = race.riders[2].armed = true; for (let k = 0; k < 400; k++) race.step(k % 30 < 5);
            ok('PARK: nothing chases a player who is home', race.balls.every(b => b.to !== 1) && isFinite(race.player.x + race.player.y));
        }
        { // a longer way down in the middle of a hill
            const T = T0({}, PARK), a = [flat(12), { L: 21, A: 1.5, heap: 'short' }], b = [{ type: 'creek', L: 22 }, { L: 24, A: 1.8, heap: 'long' }, flat(20)], one = makeCourse({ items: [...a, flat(24), ...b], play: 'heaps' }, T), two = makeCourse({ items: [...a, { type: 'drop', L: 24, A: 3 }, ...b], play: 'heaps' }, T), x = one.length - 5;
            const step = Math.max(...Array.from({ length: two.n - 1 }, (_, i) => Math.abs(two.low[i + 1] - two.low[i])));
            ok('DROP: a longer way down works in the middle of a hill, and what comes after lies that much lower', Math.abs(one.low[Math.round(x * 10)] - two.low[Math.round(x * 10)] - 3 * T.relief) < 0.01 && Math.abs(S.grade(two, x) - S.grade(one, x) + 3 * T.relief) < 0.01 && step < 0.2 && one.things.every((t, i) => t.a === two.things[i].a) && Math.abs(one.creeks[0].y - two.creeks[0].y - 3 * T.relief) < 0.01);
        }
        const line = timeline(PARK); ok('PARK: a good rider is never without something for more than 3 s', line.gap <= 3, 'longest ' + f1(line.gap) + ' s; ' + line.list.length + ' things in ' + f1(line.t) + ' s, ' + Math.round(line.len) + ' m');
    }

    // ── what they throw at each other ────────────────────────────────────────────────────────
    function thrownChecks(ok) {
        const KINDS = ['snowball', 'bauble', 'lights', 'cloud'], hill = { id: 'things', items: [flat(260)], tail: 14, play: 'heaps', tune: LEVELS[0].tune };
        { // each by itself, on even snow: what it costs whoever does nothing, and whoever answers it
            const go = (kind, what) => { // what: '' nobody throws; 'slide' he does nothing; 'hop' he hops as it gets to him; 'tap' and taps away under the cloud
                const race = new Race({ hill: Object.assign({}, hill, { start: [kind === 'lights' ? 14 : 3, 10, 0] }), seed: 3 }), p = race.player, seen = []; let from = 0, still = 0, stop = 0, warned = 0;
                while (p.x < 150 && race.tick < 2400) {
                    if (what && race.tick === 60) race.riders[0].armed = kind;
                    const near = p.coming > 0 && p.coming < 0.2, tap = what === 'tap' && p.cloud > 0 && race.tick % 24 < 5;
                    race.step(what === 'hop' && (near || p.air && p.held && p.coming > 0) || tap); for (const e of p.events) { seen.push(e.type); if (e.type === 'incoming') from = race.tick; if (['splat', 'bumped', 'tangled', 'snowedon', 'dodge'].includes(e.type)) warned = (race.tick - from) * DT; }
                    still = (p.air ? p.vx : p.v) < 1.5 ? still + 1 : 0; stop = Math.max(stop, still);
                }
                return { t: race.tick * DT, seen, warned, stop: stop * DT };
            };
            for (const kind of KINDS) {
                const none = go(kind, ''), hit = go(kind, 'slide'), out = go(kind, kind === 'cloud' ? 'tap' : 'hop'), cost = hit.t - none.t, left = out.t - none.t, answered = kind === 'cloud' ? out.seen.includes('shoo') : out.seen.includes('dodge');
                ok('THROWN, ' + kind + ': the player sees it for 1.2 s or more, it costs a little, never stops him, and one button is all it takes', hit.warned >= 1.2 && out.warned >= 1.2 && hit.seen.some(e => ['splat', 'bumped', 'tangled', 'snowedon'].includes(e)) && answered && cost > 0.2 && cost < 2 && left < cost - 0.15 && hit.stop < 1, 'on its way ' + f2(hit.warned) + ' s, costs ' + f2(cost) + ' s, answered ' + f2(left) + ' s');
            }
        }
        // whole races on the six levels, on all three, by everybody who looks and a small child
        const who = ['beginner', 'learner', 'practised', 'sharp', 'child'], sum = {}; let same = 0, n = 0;
        for (const skill of S.SKILLS) {
            const w = sum[skill] = { races: 0, me: 0, last: 0, peace: 99, early: 99, late: 0, two: 0, warned: 99, odd: 0, rough: 0, first: 0, at: 0, still: 0, hit: 0, fell: 0, kinds: {}, strong: [0, 0], back: [0, 0] }, rule = S.ITEMS[skill];
            LEVELS.forEach((hill, lv) => who.forEach((kind, k) => {
                const o = { hill, seed: lv * 5 + k + 1, me: RIDERS[(lv + k) % RIDERS.length], near: S.FAMILY[(lv + k + 3) % S.FAMILY.length], skill }, race = new Race(o), p = race.player, ctl = THUMBS[kind](race.c, k * 13 + 7), L = race.c.length; let over = -99, still = 0; w.races++;
                while (!race.over && race.tick < MAX) {
                    const place = race.riders.map(r => race.riders.filter(q => q.x > r.x).length); race.step(!p.done && ctl(p, race.Ts[1], race.c));
                    w.two += race.balls.filter(b => b.secs && !b.past).length + race.riders.filter(r => r.cloud > 0).length > 1; still = !p.done && (p.air ? p.vx : p.v) < 1.5 ? still + 1 : 0; w.still = Math.max(w.still, still * DT);
                    race.riders.forEach((r, i) => { for (const e of r.events) {
                        if (e.type === 'throw' && e.found) { w.first += place[e.to] === 0; w.at++; const strong = e.what === 'cloud' || e.what === 'bauble'; w.back[place[i] === 2 ? 1 : 0]++; w.strong[place[i] === 2 ? 1 : 0] += strong; w.kinds[e.what] = (w.kinds[e.what] || 0) + 1; w.odd += i === 1; }
                        if (e.type === 'throw' && e.what === 'cloud') w.odd += place[i] === 0;
                        if (i !== 1) continue;
                        if (['splat', 'bumped', 'tangled', 'snowedon', 'dodge'].includes(e.type)) over = race.tick * DT;
                        if (['splat', 'bumped', 'tangled', 'snowedon'].includes(e.type)) { w.hit++; w.fell += race.riders.every(q => q === p || q.x > p.x + 2.5); }
                        if (e.type !== 'incoming') continue;
                        w.me++; w.last += !race.riders.some(q => q !== p && q.x < p.x); w.peace = Math.min(w.peace, race.tick * DT - over); w.early = Math.min(w.early, race.tick * DT); w.late = Math.max(w.late, p.x / L); w.warned = Math.min(w.warned, e.secs);
                        // somebody who hops it a little sooner or later than the bots do: on clear snow for a moment after that?
                        if (e.what !== 'cloud') for (const soon of [0.3, 0.2]) { const g = Object.assign(S.ghost(p), { coming: 0, wireX: 0 }), at = p.wireX || 0, end = Math.round(e.secs / DT); let up = 0, h = p.held; for (let q = 1; q < 400 && !g.done; q++) { const left = at ? (at - g.x) / Math.max(3, g.air ? g.vx : g.v) : (end - q) * DT; if (!up && left <= soon) up = q; h = up && q < up + 16 ? q < up + 6 : q % 2 ? S.wants(g, race.c, race.Ts[1], {}) : h; stepRider(g, h, race.c, race.Ts[1]); if (g.muffs > p.muffs) { w.rough++; break; } if (up && q > up + 45) break; } }
                    } });
                }
                const play = S.replayer(race.edges), b = new Race(o); while (!b.over && b.tick < MAX) b.step(play(b.tick)); n++; same += b.thrown === race.thrown && b.riders.every((r, i) => r.done === race.riders[i].done && r.hits === race.riders[i].hits);
            }));
        }
        const all = f => S.SKILLS.every(s => f(sum[s], S.ITEMS[s])), say = f => S.SKILLS.map(s => s + ' ' + f(sum[s])).join(', '), easy = sum.easy, plain = sum.normal, hard = sum.hard, per = w => w.me / w.races;
        ok('THROWN: the player has his peace after each thing, the more the easier it is', all((w, r) => w.peace >= r.peace - 0.02) && S.ITEMS.easy.peace > S.ITEMS.normal.peace && S.ITEMS.normal.peace >= S.ITEMS.hard.peace && S.ITEMS.hard.peace >= TUNE.peace, 'closest ' + say(w => f1(w.peace)) + ' s after the last was over');
        ok('THROWN: never at the player while he is last, never two things at once on the hill', all(w => !w.last && !w.two), say(w => w.me) + ' at the player in ' + easy.races + ' races each');
        ok('THROWN: whoever has dropped to last in the meantime is not hit any more', all(w => w.hit > 0 && !w.fell), say(w => w.hit) + ' hits');
        ok('THROWN: not in the first seconds, and not over the last stretch', all((w, r) => w.early >= r.first && w.late <= r.till + 0.005), 'first after ' + say(w => f1(w.early)) + ' s, last at ' + say(w => pct(w.late)) + ' of the hill');
        ok('THROWN: always 1.2 s of warning or more', all(w => w.warned >= 1.2), say(w => f2(w.warned)) + ' s');
        ok('THROWN: a hop in time, a little sooner or later, always comes down on clear snow', all(w => !w.rough), say(w => w.rough) + ' did not');
        ok('THROWN: what the rivals find they use on whoever leads, or on you if you are right behind; and whoever is last finds the stronger things', all(w => w.first / w.at > 0.6 && !w.odd && (!w.back[1] || w.strong[1] / w.back[1] > w.strong[0] / Math.max(1, w.back[0]))), 'at the first one ' + say(w => pct(w.first / w.at)) + '; strong ones from the last ' + say(w => pct(w.strong[1] / w.back[1])) + ', from the others ' + say(w => pct(w.strong[0] / w.back[0])));
        ok('THROWN: all four of them turn up, fewer at the player on Easy', KINDS.every(k => plain.kinds[k] > 3) && per(easy) < per(plain) * 0.75 && per(hard) > per(easy), KINDS.map(k => k + ' ' + plain.kinds[k]).join(', ') + '; at the player ' + say(w => f1(per(w))) + ' a race');
        ok('THROWN: the player never stands still for more than 1.5 s', all(w => w.still <= 1.5), say(w => f2(w.still)) + ' s');
        ok('THROWN: a recorded race replays exactly, everything thrown and all, on all three', same === n, same + ' of ' + n);
        let old = 0; for (const h of OLD()) { const race = new Race({ hill: h, seed: 4 }), ctl = person('learner', h, {}, 3); while (!race.over && race.tick < MAX) { race.step(ctl(race.player, race.Ts[1])); old += race.balls.length + race.riders.filter(r => r.hits || r.cloud || r.tangle || r.wireX).length; } } ok('THROWN: nobody throws anything in the older games', !old);
    }

    // ── the six levels, raced ────────────────────────────────────────────────────────────────
    // Whole races, with the race director (rivals.js), by every kind of player as each of the ten.
    const RIDERS = ['ansel', ...S.FAMILY], BACK = -7, AHEAD = 14;                    // you see this far behind you and ahead
    // a small child: down, up, down, whenever it likes, without looking
    const child = seed => { const R = S.rng(seed); let h = false, left = 0; return () => { if (--left <= 0) { h = !h; left = h ? 4 + 14 * R() : 6 + 24 * R(); } return h; }; };
    // a smaller one still: a tap, and then another when it comes to mind, a second and a half to three later
    const toddler = seed => { const R = S.rng(seed); let h = false, left = 60 * R(); return () => { if (--left <= 0) { h = !h; left = h ? 4 + 4 * R() : 90 + 90 * R(); } return h; }; };
    const THUMBS = { never: () => coast, hold: () => hold, drum: (c, s) => taps(8, 7, s % 15), child: (c, s) => child(s), toddler: (c, s) => toddler(s) };
    for (const p of Object.keys(PEOPLE)) THUMBS[p] = (c, s) => makeBot(PEOPLE[p], c, s);
    const BLIND = ['never', 'hold', 'drum', 'child', 'toddler'], LOOK = Object.keys(PEOPLE);
    // and somebody who has found out that a press lifts him: up again the moment he is down, the same press each time, or a flutter
    const again = secs => () => { let since = -1; return r => { if (since >= 0 && (since += DT) < secs) return true; since = r.air || r.held ? -1 : 0; return !since; }; };
    const SPRINGS = { 'for 0.1 s': again(0.1), 'for 0.2 s': again(0.2), 'for 0.35 s': again(0.35), 'for 0.5 s': again(0.5), 'for 0.7 s': again(0.7), 'a flutter': (c, s) => taps(2, 6, s) };
    // One race. spoil: at the heap nearest to this share of the hill he makes a mistake, whatever he meant to do. sleep: he does nothing at all until this share of it. nod: or gives a tap every so many seconds until then, whatever is there. skill: easy or hard, and nothing for Normal. mute: his bells ring, but he carries none, and all else is the same
    function raced({ lv, kind, me, i, spoil, sleep, nod, keep, skill, mute }) {
        const race = new Race({ hill: LEVELS[lv], seed: i + 1, me, near: S.FAMILY[(i / RIDERS.length | 0) % S.FAMILY.length], skill }), c = race.c, L = c.length, p = race.player, two = [race.riders[0], race.riders[2]], ctl = THUMBS[kind](c, i * 13 + 7);
        if (mute) race.Ts[1] = Object.assign({}, race.Ts[1], { bag: 0 });
        const bad = spoil === undefined ? null : c.heaps.slice().sort((a, b) => Math.abs(a.a - spoil * L) - Math.abs(b.a - spoil * L))[0];
        const side = two.map(r => Math.sign(r.x - p.x)), w = { lv, kind, me, i, spoil, sleep, nod, skill, mute, bag: 0, bags: 0, flight: 0, lifts: 0, theirs: 0, throwT: 99, swaps: 0, seen: 0, alone: 0, top: 0, balls: 0, peace: 99, unfair: 0, lean: 0, late: 0, touched: false };
        let gone = 0, thrown = -1e9;
        const hits = [[], []], rolls = [], watch = () => { two.forEach((r, k) => { for (const e of r.events) if (e.type === 'heap' || e.type === 'splash' && !e.again) hits[k].push(r.x); }); for (const e of p.events) if (e.type === 'rolled') rolls.push(race.tick * DT); };
        while (!p.done && race.tick < MAX) {
            if (bad) p.slip = p.x > bad.a - 9 && p.x < bad.b ? 1 : -1;
            const down = ctl(p, race.Ts[1], c); race.step(p.x > (sleep || 0) * L ? down : !!nod && (race.tick + i * 13) % (nod * 60) < 5); watch();
            let see = false;
            two.forEach((r, k) => {
                const d = r.x - p.x, now = Math.abs(d) > 1 ? Math.sign(d) : side[k], near = d >= BACK && d <= AHEAD;
                if (now !== side[k]) { w.swaps++; side[k] = now; }          // a pass counts once he is a metre clear
                see = see || near;
                if (near && !r.done) w.lean = Math.max(w.lean, Math.abs(r.aid));
                if (r.x > 0.93 * L && !r.done) w.late = Math.max(w.late, Math.abs(r.aid));
            });
            if (p.air) w.flight = Math.max(w.flight, p.airT); for (const r of race.riders) for (const e of r.events) if (e.lift) w[r === p ? 'lifts' : 'theirs']++;
            w.bag += p.bag; w.bags += (two[0].bag + two[1].bag) / 2;
            w.seen += see; gone = see ? 0 : gone + DT; w.alone = Math.max(w.alone, gone);
            w.top = Math.max(w.top, p.air ? p.vx : p.v); w.touched = w.touched || p.aid !== 0 || p.wave || !bad && p.slip !== -1;
            for (const e of p.events) if (e.type === 'incoming') { w.balls++; w.throwT = Math.min(w.throwT, e.secs); w.peace = Math.min(w.peace, race.tick * DT - thrown); thrown = race.tick * DT; w.unfair += !two.some(r => r.x < p.x); }
        }
        w.seen /= race.tick; w.bag /= race.tick; w.bags /= race.tick; w.rung = p.bells; w.hung = c.bells.length;
        while (!race.over && race.tick < MAX) { race.step(false); watch(); }
        const best = Math.min(...two.map(r => r.done || 999)), heaps = c.things.filter(t => t.kind === 'over'), sunk = t => hits.map(h => +h.some(x => x > t.a - 0.5 && x < t.b + 0.7)), end = heaps.filter(t => t.a > 0.93 * L), dry = heaps.filter(t => !t.wet);
        w.lastHeap = Math.max(...sunk(dry[dry.length - 1])); w.ends = end.length * 2; w.endHits = end.reduce((n, t) => n + sunk(t)[0] + sunk(t)[1], 0);    // the two rivals: did one plough into the last heap, and how many of the things over the last 7% did they muff
        w.twice = rolls.some((t, k) => k && t - rolls[k - 1] < 5);
        const pairs = c.picks.filter(q => q.high && q.low).sort((a, b) => a.x - b.x); w.hats = two.flatMap((r, k) => { const id = race.ids[k * 2], own = (CAST[id].style || {}).hat, took = r.took.filter(t => t === 'magic' || t === 'straw'); return own && took.length === pairs.length ? took.map((t, j) => [id, own === 'high' ? t === pairs[j].high : t === 'straw']) : []; });
        return Object.assign(w, { t: p.done || 999, place: race.order().find(e => e.r === p).place, behind: Math.max(0, (p.done || 999) - best), won: race.order()[0].id, edges: keep ? race.edges : null, done: race.riders.map(r => r.done) });
    }
    // The same thumb on ten bodies, alone on the hill
    function ride({ lv, kind, me, i, mute }) {
        const hill = LEVELS[lv], own = Object.assign({}, S.tuned(hill), CAST[me].body), c = makeCourse(hill, own), T = mute ? Object.assign({}, own, { bag: 0 }) : own, r = makeRider(me, c, T), ctl = (THUMBS[kind] || SPRINGS[kind])(c, i * 13 + 7); let bag = 0;
        while (!r.done && r.tick < MAX) { r.events.length = 0; stepRider(r, ctl(r, T, c), c, T); bag += r.bag; }
        return { lv, kind, me, i, t: r.done || 999, bag: bag / r.tick };
    }
    // The two roads of a fork for the same rider, from the flag to a little way past the end, with whatever may be in the gift: seconds longer over the bridge
    function roads({ lv, j, kind, me, n }) {
        const hill = LEVELS[lv], T = S.bodied(S.tuned(hill), CAST[me]), c = makeCourse(hill, T), k = c.forks[j], GIFT = { nog: 0.4, snowball: 0.4, bells: 0.2 };
        const go = high => { let t = 0; for (const due in GIFT) for (let i = 0; i < n; i++) { const r = Object.assign(makeRider(me, c, T, k.x0 - 30), { v: 8.5 + (i % 5) * 0.6, due }), bot = makeBot(Object.assign({}, PEOPLE[kind], { high }), c, i * 13 + 7); let from = 0; while (r.x < k.end + 25 && r.tick < 2000) { r.events.length = 0; stepRider(r, bot(r, T, c), c, T); if (!from && r.x >= k.x0) from = r.tick; } t += GIFT[due] * (r.tick - from) * DT / n; } return t; };
        return { lv, j, kind, d: go(1) - go(0) };
    }
    // What there is to get wrong on a hill. slide: here a hop is the mistake. A ramp and the water behind it are one thing, and
    // a roller is met further down than it starts; one that falls to bits before you are there is only for show. A strip under a bridge is left out: the fork is looked at by itself.
    function traps(c) {
        return c.things.filter(t => !['fork', 'arch'].includes(t.kind) && !(t.kind === 'roller' && t.b - t.a < 8) && !(t.kind === 'down' && c.forks.some(f => t.a > f.foot - 2 && t.b < f.up + 2)) && !(t.wet && c.ramps.some(m => t.a > m.x - 1 && t.a < m.x + 9))).map(t => {
            const water = t.kind === 'ramp' && c.creeks.find(w => w.a > t.b - 1 && w.a < t.b + 9);
            return { what: t.wet ? 'water' : t.bough ? 'bough' : t.kind, a: t.a, from: t.a - (t.lead || 0) - 2, to: water ? water.b : t.b + (t.kind === 'ramp' ? 4 : t.kind === 'roller' ? 9 : 0), slide: t.kind === 'down' || t.kind === 'pick' && (t.ref.low === 'magic' || t.ref.low === 'nog') };
        });
    }
    // Somebody who gets one thing wrong, and only that. k: which of the traps; -1: none. windy: he goes through it in the top hat, so it is no trap
    function ignore({ lv, k, i, kind }) {
        const hill = LEVELS[lv], c = makeCourse(hill, T0({}, hill)), t = traps(c)[k], bot = THUMBS[kind](c, i * 13 + 7); let windy = false;
        const run = solo(hill, {}, (r, T, c2) => { const h = bot(r, T, c2); if (!t || r.x > t.to) return h; if (r.x < t.a) windy = r.wind > 0; return t.slide ? h || !r.air && r.x > t.a - 1.5 && r.x < t.a : h && r.x < t.from; });
        return { lv, k, kind, t: run.t, windy };
    }
    // Many jobs: shared out over half the processor in Node, for somebody else may be using it too, one after the other in a browser, which gets to breathe in between
    const JOBS = { raced, ride, ignore, roads }, W = isNode ? require('worker_threads') : null, mine = W && !W.isMainThread && W.workerData && W.workerData.snowRace;
    if (mine) W.parentPort.on('message', m => W.parentPort.postMessage({ id: m.id, out: m.list.map(JOBS[m.what]) }));
    async function many(what, list) {
        const out = [], size = 8, parts = Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
        if (!W || !W.isMainThread) { for (const p of parts) { out.push(p.map(JOBS[what])); await new Promise(r => setTimeout(r)); } return [].concat(...out); }
        const crew = Array.from({ length: Math.min(parts.length, Math.max(1, require('os').cpus().length >> 1)) }, () => new W.Worker(__filename, { workerData: { snowRace: true } }));
        let next = 0, left = parts.length;
        await new Promise((ok, no) => crew.forEach(w => {
            const give = () => { if (next < parts.length) { w.postMessage({ id: next, what, list: parts[next] }); next++; } };
            w.on('error', no); w.on('message', m => { out[m.id] = m.out; if (--left) give(); else ok(); }); give();
        }));
        crew.forEach(w => w.terminate());
        return [].concat(...out);
    }
    const sum = r => { const w = l => mean(l.map(e => +(e.place === 1))), b = r.slice().sort((x, y) => x.t - y.t), f = Math.max(1, r.length / 5 | 0); return { n: r.length, t: mean(r.map(e => e.t)), place: mean(r.map(e => e.place)), first: w(r), second: mean(r.map(e => +(e.place === 2))), last: mean(r.map(e => +(e.place === 3))), swaps: mean(r.map(e => e.swaps)), seen: mean(r.map(e => e.seen)), long: mean(r.map(e => +(e.alone > 6))), alone: Math.max(...r.map(e => e.alone)), behind: mean(r.map(e => e.behind)), good: w(b.slice(0, f)), poor: w(b.slice(-f)) }; };
    // n races for each kind of player on each level, the ten taking turns, on Normal or as told. The two sections below look at the same ones.
    const kept = {};
    const bench = (n, from, skill) => { const key = n + ' ' + (from || 0) + ' ' + skill; if (!kept[key]) { const list = []; for (const lv of LEVELS.keys()) for (const kind of Object.keys(THUMBS)) for (let i = 0; i < n; i++) list.push({ lv, kind, me: RIDERS[i % RIDERS.length], i: i + (from || 0), keep: i < 20, skill }); kept[key] = many('raced', list); } return kept[key]; };
    const bodies = n => { const key = 'body ' + n; if (!kept[key]) { const list = []; for (const lv of LEVELS.keys()) for (const kind of LOOK) for (const me of RIDERS) for (let i = 0; i < n; i++) list.push({ lv, kind, me, i }); kept[key] = many('ride', list); } return kept[key]; };
    const spread = (R, me, lv) => mean(LOOK.map(k => { const t = m => mean(R.filter(e => e.kind === k && e.me === m && (lv === undefined || e.lv === lv)).map(e => e.t)); return t(me) / mean(RIDERS.map(t)) - 1; }));      // slower than the ten together, as a share
    const wide = (R, lv) => { const a = RIDERS.map(m => spread(R, m, lv)); return Math.max(...a) - Math.min(...a); };
    const RACES = isNode ? 450 : 20, EACH = 120, RIDES = isNode ? 42 : 4;                        // a browser has one processor for this and a person waiting. EACH: for Easy and for Hard

    async function levelTables(n, from) {
        const R = await bench(n || RACES, from), B = await bodies(RIDES), kinds = Object.keys(THUMBS), of = (k, f) => sum(R.filter(e => e.kind === k && f(e)));
        const row = (name, v) => [name, f1(v.t), pct(v.first), pct(v.second), pct(v.last), f1(v.swaps), pct(v.seen), pct(v.long), f1(v.behind)], head = ['time s', '1st', '2nd', 'last', 'changes of place', 'in the picture', 'alone over 6 s', 'behind the winner s'];
        const one = LEVELS.map((h, l) => { const line = timeline(h); return `${h.level}. ${h.name}, ${Math.round(line.len)} m: ${line.list.length} things, one every ${f1(line.t / line.list.length)} s, longest time with nothing ${f1(line.gap)} s\n` + table(['player', ...head], kinds.map(k => row(k, of(k, e => e.lv === l)))); });
        const all = 'All six\n' + table(['player', ...head], kinds.map(k => row(k, of(k, () => true))));
        const who = 'The ten, over all six levels\n' + table(['played as', 'alone on the hill', ...LOOK.map(k => k + ' 1st'), ...BLIND.map(k => k + ' last'), 'learner changes', 'in the picture', 'as a rival 1st'], RIDERS.map(m => { const v = spread(B, m), his = e => e.me === m; return [m, (v > 0 ? '+' : '') + f1(100 * v) + '%', ...LOOK.map(k => pct(of(k, his).first)), ...BLIND.map(k => pct(of(k, his).last)), f1(of('learner', his).swaps), pct(mean(R.filter(his).map(e => e.seen))), pct(rival(R, m))]; }).concat([['snowman', '', ...LOOK.map(() => ''), ...BLIND.map(() => ''), '', '', pct(rival(R, 'snowman'))]]));
        return [...one, all, who].join('\n\n') + `\n\n${n || RACES} races in each line. Against somebody who looks.${isNode ? '' : ' Too few to trust the shares: run it in Node for those.'}` + (isNode ? '\n\n' + await skillTable(n || RACES, from) + '\n\n' + await bellTable(n || RACES, from) : '\n\nEasy and hard are only raced in Node.');
    }
    // how often he comes first when he is one of the two, against somebody who looks
    const rival = (R, id) => { const r = R.filter(e => LOOK.includes(e.kind) && e.me !== id && (id === 'snowman' || id === 'ansel' || e.me === 'ansel' && S.FAMILY[(e.i / RIDERS.length | 0) % S.FAMILY.length] === id)); return r.length ? mean(r.map(e => +(e.won === id))) : 0; };

    // ── easy, normal, hard ───────────────────────────────────────────────────────────────────
    // Alone on a level in somebody's body, with the help he gets on Easy or without it. The course is laid out without it, as in a race
    function alone(lv, me, make, easy, trace) {
        const T = S.bodied(S.tuned(LEVELS[lv]), CAST[me]), E = easy ? S.bodied(T, S.HELP) : T, c = makeCourse(LEVELS[lv], T), r = makeRider(me, c, E), ctl = make(c);
        while (!r.done && r.tick < MAX) { r.events.length = 0; stepRider(r, ctl(r, E, c), c, E); trace(r, c, E); }
        return r;
    }
    // What must hold for the three of them. Who wins how often is in the promises
    function skillChecks(ok) {
        const race = o => new Race(Object.assign({ hill: LEVELS[0], seed: 5, me: 'papa', near: 'gigi' }, o)), text = JSON.stringify, FLAT = { items: [flat(140)], tail: 0, play: 'heaps', tune: LEVELS[0].tune };
        ok('SKILL: Normal unless one of the three is asked for, and always on a hill that is not one of the six levels', [undefined, null, '', 'expert', 'Easy', 1, 'constructor'].every(skill => race({ skill }).skill === 'normal') && S.SKILLS.every(skill => race({ skill }).skill === skill) && [...HILLS, ...Object.values(TRIALS), PARK].every(hill => S.SKILLS.every(skill => race({ hill, skill }).skill === 'normal')), S.SKILLS.join(', '));
        { // what is not the same
            let odd = 0, n = 0; const help = Object.keys(Object.assign({}, S.HELP.body, S.HELP.times)).sort().join(), laid = c => text([c.length, Array.from(c.low), c.things, c.bells, c.picks, c.gifts]);
            LEVELS.forEach((hill, lv) => RIDERS.forEach((me, i) => { const [easy, plain, hard] = S.SKILLS.map(skill => race({ hill, me, near: S.FAMILY[(i + 2) % S.FAMILY.length], seed: lv * 10 + i, skill })), differ = (a, b) => Object.keys(a).filter(k => a[k] !== b[k]).sort().join(); n++;
                for (const r of [easy, hard]) odd += text(r.T) !== text(plain.T) || text([r.Ts[0], r.Ts[2]]) !== text([plain.Ts[0], plain.Ts[2]]) || r.director.par.end !== plain.director.par.end || laid(r.c) !== laid(plain.c);
                odd += differ(easy.Ts[1], plain.Ts[1]) !== help || differ(hard.Ts[1], plain.Ts[1]) !== ''; }));
            ok('SKILL: the same race.T, hill, rivals\' bodies and very good run on all three; only the player\'s own numbers are others, only on Easy, and only the ones in HELP', !odd, n + ' races of each; ' + help);
        }
        { // a press in the air
            const T = T0({}, FLAT), E = S.bodied(T, S.HELP), c = makeCourse(FLAT, T), V = [7, 8, 9, 10, 11, 12], all = (T, f) => V.map(v => { const r = Object.assign(makeRider('lift', c, T, 5), { v }), said = []; let t = 0, up = 0; do { r.events.length = 0; stepRider(r, f(t++), c, T); said.push(...r.events.filter(e => e.type === 'flap')); up = Math.max(up, r.y - groundY(c, 'low', r.x)); } while (r.air && t < 600); return { up, far: r.x - 5, t: t * DT, said: text(said) }; });
            const tap = t => t < 6, two = t => tap(t) || t >= 21 && t < 27, held = t => tap(t) || t >= 21, drum = t => t % 10 < 5, more = (a, b, k) => a.map((v, i) => v[k] - b[i][k]), note = l => f2(Math.min(...l)) + ' to ' + f2(Math.max(...l)), [plain, again] = [tap, two].map(f => all(T, f)), [one, second, longer, many, long] = [tap, two, held, drum, () => true].map(f => all(E, f));
            ok('LIFT: a press in the air does nothing on Normal but flap', again.every((v, i) => v.said === '[{"type":"flap"}]' && v.up === plain[i].up), 'taps at 7 to 12 m/s');
            ok('LIFT: on Easy it is a second little hop, higher and longer than one tap', second.every(v => v.said === '[{"type":"flap","lift":true,"n":1}]') && Math.min(...more(second, one, 'up')) > 0.3 && Math.min(...more(second, one, 't')) > 0.25, note(more(second, one, 'up')) + ' m higher, ' + note(more(second, one, 't')) + ' s longer');
            ok('LIFT: so many in one flight, counted, and after that he flaps', many.every(v => { const l = JSON.parse(v.said); return l.length > E.lifts && l.every((e, i) => i < E.lifts ? e.lift && e.n === i + 1 : !('lift' in e)); }), E.lifts + ' of them');
            ok('HOLDING matters on Easy too: a hold goes higher and much further than a tap, on the snow and in the air', Math.min(...more(long, one, 'up')) > 0.15 && Math.min(...more(long, one, 'far')) > 3 && Math.min(...more(longer, second, 'up')) > 0.05 && Math.min(...more(longer, second, 'far')) > 1.2, 'from the snow ' + note(more(long, one, 'up')) + ' m higher and ' + note(more(long, one, 'far')) + ' m further, in the air ' + note(more(longer, second, 'up')) + ' and ' + note(more(longer, second, 'far')));
        }
        { // nobody hangs in the sky, or is carried into every branch
            const ways = [() => child(7), () => child(20), () => toddler(3), () => taps(8, 7), () => taps(5, 5), () => taps(22, 10), () => taps(32, 15), () => taps(45, 6), () => taps(60, 6), () => hold], w = [0, 1].map(() => ({ far: 0, up: 0, air: [], hit: 0, under: 0, n: 0, late: 0 }));
            for (const easy of [0, 1]) for (const lv of LEVELS.keys()) for (const me of ['ansel', 'domdom', 'papa']) for (const make of ways) { let was = 0; const o = w[easy]; alone(lv, me, make, easy, (r, c) => { if (r.air) { was = r.airT; o.far = Math.max(o.far, r.airT); o.up = Math.max(o.up, r.y - groundY(c, 'low', r.x)); } else { if (was) o.air.push(was); was = 0; } for (const e of r.events) { if (e.type === 'dump') o.hit++; if (e.type === 'under') o.under++; if (e.lift) o.n = Math.max(o.n, e.n); } }); }
            const [plain, easy] = w, hit = o => o.hit / (o.hit + o.under);
            ok('LIFT: nobody hangs in the sky, however he presses', easy.far < 3.3 && q(easy.air, 0.5) < 1.6 && easy.up < plain.up + 1 && easy.n === 3 && plain.n === 0, 'half of all flights are under ' + f2(q(easy.air, 0.5)) + ' s, nine of ten under ' + f2(q(easy.air, 0.9)) + ', the longest ' + f2(easy.far) + ' (Normal ' + [q(plain.air, 0.5), q(plain.air, 0.9), plain.far].map(f2).join(', ') + '); highest over the snow ' + f1(easy.up) + ' m (' + f1(plain.up) + ')');
            ok('LIFT: it carries nobody into the branches who would not have hit them anyway', hit(easy) < hit(plain) + 0.08, pct(hit(easy)) + ' of the boughs, on Normal ' + pct(hit(plain)));
        }
        { // under a bridge, from all along the brook, softly and hard, pressing away
            let through = 0, tries = 0, lifts = 0; LEVELS.forEach((hill, lv) => { const T = S.bodied(S.tuned(hill), CAST.domdom), E = S.bodied(T, S.HELP), c = makeCourse(hill, T), room = x => S.onDeck(c, x) ? groundY(c, 'high', x) - groundY(c, 'low', x) : 0;
                for (const f of c.forks) for (let x = f.deck + 0.5; x < f.end; x += 0.5) for (const vy of [3, 6, 10, 15]) for (const beat of [7, 12, 20]) if (room(x) > 1.6) { const r = Object.assign(makeRider('up', c, E, x), { air: true, vx: 9, vy }); let t = 0; tries++; r.y += 0.1; while (r.air && room(r.x) > 1.6) { r.events.length = 0; stepRider(r, t++ % beat < beat / 2, c, E); lifts += r.events.some(e => e.lift); if (room(r.x) > 1.6 && r.y > groundY(c, 'high', r.x) - 0.5) { through++; break; } } } });
            ok('LIFT: it takes nobody up through a bridge', tries > 500 && lifts > 500 && !through, tries + ' tries with ' + lifts + ' lifts, ' + through + ' through');
        }
        { // whole races: whose help it is, the line, and the same race again
            const wild = seed => { const R = S.rng(seed); let h = false; return () => { if (R() < 0.05) h = !h; return h; }; }, count = [0, 0, 0], theirs = [0, 0, 0]; let after = 0, same2 = 0, copy = 0, n = 0;
            const run = (o, ctl) => { const r = race(o), k = S.SKILLS.indexOf(r.skill); while (!r.over && r.tick < MAX) { r.step(ctl(r.tick)); r.riders.forEach((a, i) => { for (const e of a.events) if (e.lift) { (i === 1 ? count : theirs)[k]++; after += a.done > 0; } }); } return r; }, end = r => text([r.riders.map(a => [a.done, a.x, a.muffs, a.bells, a.took]), r.order().map(e => e.id)]);
            LEVELS.forEach((hill, lv) => S.SKILLS.forEach(skill => { const o = { hill, me: RIDERS[lv * 3 % RIDERS.length], near: S.FAMILY[(lv + 6) % S.FAMILY.length], seed: 40 + lv, skill }, a = run(o, wild(lv + 1)), was = end(a); n++; same2 += end(run(o, S.replayer(a.edges))) === was; copy += end(run(Object.assign({ tune: Object.assign({}, a.T) }, o), S.replayer(a.edges))) === was; }));
            ok('LIFT: only for the player, only on Easy, and not once he is over the line', count[0] > 50 && !count[1] && !count[2] && !theirs.some(v => v) && !after, count.join(', ') + ' in ' + n / 3 + ' races each on ' + S.SKILLS.join(', ') + '; the rivals ' + theirs.join(', '));
            ok('SKILL: a recorded race replays exactly on all three, and with a copy of race.T given as tune as well', same2 === n && copy === n, same2 + ' and ' + copy + ' of ' + n);
        }
    }
    // Who should win how often, over the six levels: the share of races he comes first in. And on any one of them no further out than this
    const WANT = {
        easy: { toddler: [0.12, 0.4], child: [0.3, 0.54], beginner: [0.5, 0.68], learner: [0.68, 0.88], practised: [0.85, 0.97], never: [0, 0.03], hold: [0, 0.08] },
        hard: { beginner: [0.07, 0.2], learner: [0.24, 0.42], practised: [0.42, 0.63], sharp: [0.52, 0.72] },
    }, STRAY = 0.18;
    const threeBenches = async (n, from) => { const by = {}; for (const skill of S.SKILLS) by[skill] = await bench(skill === 'normal' ? n : EACH, from, skill === 'normal' ? undefined : skill); return by; };
    async function skillPromises(ok, n, from) {
        const by = await threeBenches(n, from), of = (skill, kind, lv) => sum(by[skill].filter(e => e.kind === kind && (lv === undefined || e.lv === lv))), hills = f => [...LEVELS.keys()].map(f), kinds = Object.keys(THUMBS), OTHER = ['easy', 'hard'];
        const tab = {}; for (const s of S.SKILLS) { tab[s] = {}; for (const k of kinds) tab[s][k] = { all: of(s, k), on: hills(l => of(s, k, l)) }; }
        for (const s of OTHER) {
            const want = Object.entries(WANT[s]), up = s.toUpperCase();
            ok(up + ': who comes first, and how often, over all six levels', want.every(([k, [a, b]]) => tab[s][k].all.first >= a && tab[s][k].all.first <= b), want.map(([k, [a, b]]) => k + ' ' + pct(tab[s][k].all.first) + ' (' + pct(a) + ' to ' + pct(b) + ')').join(', '));
            ok(up + ': and no level stands far outside that', want.every(([k, [a, b]]) => tab[s][k].on.every(v => v.first >= a - (a ? STRAY : 0) && v.first <= b + (b > 0.1 ? STRAY : 0.04))), want.map(([k]) => k + ' ' + tab[s][k].on.map(v => pct(v.first)).join(' ')).join(', '));
        }
        const E = tab.easy; ok('EASY: a small child comes last in 40% of the races at most', E.child.all.last <= 0.4, pct(E.child.all.last) + '; ' + E.child.on.map(v => pct(v.last)).join(' '));
        ok('EASY: drumming away wins no more often than a beginner who looks', E.drum.all.first <= E.beginner.all.first, pct(E.drum.all.first) + ' against ' + pct(E.beginner.all.first));
        ok('EASY: looking pays. A learner is 5 s quicker than a small child, a beginner is quicker than anybody who does not look, on every level, and a better player quicker than him', hills(l => E.child.on[l].t - E.learner.on[l].t > 5 && BLIND.every(k => E[k].on[l].t > E.beginner.on[l].t) && LOOK.every((k, i) => !i || E[k].on[l].t < E[LOOK[i - 1]].on[l].t)).every(v => v), 'a learner ' + hills(l => f1(E.child.on[l].t - E.learner.on[l].t)).join(' ') + ' s, a beginner ' + hills(l => f1(Math.min(...BLIND.map(k => E[k].on[l].t)) - E.beginner.on[l].t)).join(' ') + ' s');
        const steps = [['easy', 'normal'], ['normal', 'hard']], back = steps.flatMap(([a, b]) => kinds.flatMap(k => hills(l => { const p = tab[a][k].on[l], r = tab[b][k].on[l], se = Math.sqrt((p.first * (1 - p.first) + 0.01) / p.n + (r.first * (1 - r.first) + 0.01) / r.n); return { what: k + ' ' + (l + 1) + ' ' + a + ' ' + pct(p.first) + ' ' + b + ' ' + pct(r.first), by: (r.first - p.first) / se }; }))).sort((x, y) => y.by - x.by);
        ok('EASIER is easier: for every player on every level, easy at least as good as normal, and normal as hard, but for chance', back[0].by < 3, back.filter(v => v.by > 0).length + ' of ' + back.length + ' the other way; the furthest ' + back[0].what + ', ' + f1(Math.max(0, back[0].by)) + ' times what chance does');
        for (const s of OTHER) { const least = kinds.reduce((a, k) => tab[s][k].all.seen < tab[s][a].all.seen ? k : a), on = hills(l => Math.min(...kinds.map(k => tab[s][k].on[l].seen))); ok(s.toUpperCase() + ': a rival in the picture at least 85% of the time, whoever is playing, and 80% on any one level', tab[s][least].all.seen >= 0.85 && on.every(v => v >= 0.8), kinds.map(k => k + ' ' + pct(tab[s][k].all.seen)).join(', ') + '; least on each level ' + on.map(pct).join(' ')); }
        const both = [...by.easy, ...by.hard], lean = l => Math.max(...l.map(e => e.lean)), late = Math.max(...both.map(e => e.late)); ok('DIRECTOR on Easy and Hard: it never touches the player, leans on the rivals no more than on Normal, and lets go at the end', both.every(e => !e.touched) && lean(both) <= lean(by.normal) + 0.01 && late < 0.02, 'most in the picture ' + [by.easy, by.normal, by.hard].map(l => f2(lean(l))).join(', ') + ', over the last 7% ' + f2(late));
        ok('LIFT: only the player has it and only on Easy, and no flight is longer than 3.3 s', !both.concat(by.normal).some(e => e.theirs) && !by.normal.concat(by.hard).some(e => e.lifts) && mean(by.easy.filter(e => e.kind === 'child').map(e => e.lifts)) > 20 && Math.max(...by.easy.map(e => e.flight)) < 3.3, 'a small child ' + Math.round(mean(by.easy.filter(e => e.kind === 'child').map(e => e.lifts))) + ' a race, a learner ' + f1(mean(by.easy.filter(e => e.kind === 'learner').map(e => e.lifts))) + '; the longest flight ' + f2(Math.max(...by.easy.map(e => e.flight))) + ' s, on Normal ' + f2(Math.max(...by.normal.map(e => e.flight))));
        const fair = s => ['learner', 'practised'].map(k => { const r = by[s].filter(e => e.kind === k), n = r.reduce((a, e) => a + e.ends, 0); return [mean(r.map(e => e.lastHeap)), r.reduce((a, e) => a + e.endHits, 0) / n]; }), ends = S.SKILLS.map(fair);
        ok('RIVALS do not fall apart at the end on Easy either: against somebody who rides well they muff less than 60% of what lies on the last 7%', ends[0].every(v => v[1] < 0.6), S.SKILLS.map((s, i) => s + ' ' + ends[i].map(v => pct(v[1])).join(' ')).join(', ') + ' against a learner and somebody practised; one of them in the last heap ' + S.SKILLS.map((s, i) => s + ' ' + ends[i].map(v => pct(v[0])).join(' ')).join(', '));
    }
    // ── what the bells are worth ─────────────────────────────────────────────────────────────
    // Races run twice, with the same seed and the same thumb: once as they are, and once with the player's own bells worth nothing. EACH of them for everybody who looks, half as many for those who don't
    const pairs = (n, from) => { const key = 'pairs ' + n + ' ' + (from || 0); if (!kept[key]) kept[key] = threeBenches(n, from).then(async by => { const one = S.SKILLS.flatMap(s => by[s].filter(e => e.i - (from || 0) < (LOOK.includes(e.kind) ? EACH : EACH / 2)).map(e => Object.assign({ on: s }, e))), two = await many('raced', one.map(({ lv, kind, me, i, skill }) => ({ lv, kind, me, i, skill, mute: true }))); return one.map((e, j) => ({ on: e.on, lv: e.lv, kind: e.kind, bag: e.bag, rung: e.rung, t: e.t - two[j].t, place: e.place - two[j].place, first: +(e.place === 1), was: +(two[j].place === 1) })); }); return kept[key]; };
    async function bellPromises(ok, n, from) {
        const D = await pairs(n, from), of = f => { const l = D.filter(f), g = k => mean(l.map(e => e[k])), p = g('place'); return { t: g('t'), place: p, se: Math.sqrt(mean(l.map(e => (e.place - p) ** 2)) / l.length), first: g('first'), was: g('was') }; }, hills = f => [...LEVELS.keys()].map(f), looks = e => LOOK.includes(e.kind), kinds = Object.keys(THUMBS);
        const on = S.SKILLS.map(s => hills(l => of(e => e.on === s && e.lv === l && looks(e)))), who = S.SKILLS.map(s => kinds.map(k => of(e => e.on === s && e.kind === k))), say = f => S.SKILLS.map((s, i) => s + ' ' + f(i)).join('; ');
        ok('BELLS PAY: whoever looks is quicker for his bells, on every hill, on all three', on.every(l => l.every(v => v.t < -0.5)), say(i => on[i].map(v => f1(v.t)).join(' ')) + ' s');
        ok('BELLS PAY: and comes in higher up for them, on every hill, on all three', on.every(l => l.every(v => v.place < 0)), say(i => on[i].map(v => f2(v.place)).join(' ')) + ' places');
        ok('BELLS PAY: everybody else is quicker for them too, and nobody ever comes in lower for them but by chance', who.every(l => l.every(v => v.t < -0.5 && v.place < 0.001 + v.se)), say(i => kinds.map((k, j) => k + ' ' + f1(who[i][j].t) + ' s ' + f2(who[i][j].place)).join(', ')));
        const few = 14, rides = await bodies(RIDES), bare = await many('ride', LEVELS.flatMap((h, lv) => LOOK.slice(1).flatMap(kind => RIDERS.flatMap(me => Array.from({ length: few }, (_, i) => ({ lv, kind, me, i, mute: true })))))), full = rides.filter(e => e.i < few && e.kind !== LOOK[0]);
        const worth = LEVELS.map((h, l) => { const a = full.filter(e => e.lv === l), b = bare.filter(e => e.lv === l); return (1 - mean(a.map(e => e.t)) / mean(b.map(e => e.t))) / mean(a.map(e => e.bag)); });
        ok('DIRECTOR: what it allows for a bell, so that nobody is taken for a better rider than he is, is what a bell is worth on that hill', worth.every((v, l) => Math.abs(v - LEVELS[l].pace.each) < 0.0006), worth.map((v, l) => (v * 100).toFixed(2) + '% (' + (LEVELS[l].pace.each * 100).toFixed(2) + ')').join(', '));
    }
    async function bellTable(n, from) {
        const D = await pairs(n, from), hills = [...LEVELS.keys()];
        return 'What the bells are worth: the same races with the player\'s own bells worth nothing\n' + table(['player', 'skill', 'rings', 'carries', '1st', '1st without', 'seconds', 'places', 'seconds on each level', 'places on each level'], Object.keys(THUMBS).flatMap(k => S.SKILLS.map((s, i) => { const r = D.filter(e => e.kind === k && e.on === s), g = (key, l) => mean(r.filter(e => l === undefined || e.lv === l).map(e => e[key])); return [i ? '' : k, s, Math.round(g('rung')) + '', f1(g('bag')), pct(g('first')), pct(g('was')), f1(g('t')), f2(g('place')), hills.map(l => f1(g('t', l))).join(' '), hills.map(l => f2(g('place', l))).join(' ')]; }))) + `\n\n${EACH * 6} pairs in each line for those who look, ${EACH * 3} for the others.`;
    }
    async function skillTable(n, from) {
        const by = await threeBenches(n, from), hills = [...LEVELS.keys()];
        return 'Easy, normal and hard, over all six\n' + table(['player', 'skill', 'time s', '1st', '2nd', 'last', 'in the picture', 'changes of place', 'behind the winner s', '1st on each level', 'last on each level'], Object.keys(THUMBS).flatMap(k => S.SKILLS.map((s, i) => { const r = by[s].filter(e => e.kind === k), v = sum(r), on = f => hills.map(l => pct(mean(r.filter(e => e.lv === l).map(f)))).join(' '); return [i ? '' : k, s, f1(v.t), pct(v.first), pct(v.second), pct(v.last), pct(v.seen), f1(v.swaps), f1(v.behind), on(e => +(e.place === 1)), on(e => +(e.place === 3))]; }))) + `\n\n${EACH * 6} races in each line on easy and hard, ${n * 6} on normal.`;
    }

    // What the levels and the race director promise. Shares of races are only looked at when there are enough of them.
    async function promises(n, from) {
        const out = [], ok = (name, v, note) => out.push((v ? 'PASS  ' : 'FAIL  ') + name + (note ? '  (' + note + ')' : ''));
        n = n || RACES;
        const R = await bench(n, from), at = LEVELS.map((h, l) => { const o = {}; for (const k of Object.keys(THUMBS)) o[k] = sum(R.filter(e => e.lv === l && e.kind === k)); return o; }), each = f => at.map(f), enough = n >= 200;
        const all = k => sum(R.filter(e => e.kind === k)), low = o => Object.keys(o).filter(k => k !== 'toddler').reduce((a, k) => o[k].seen < o[a].seen ? k : a);

        if (enough) {
            const seen = each(o => { const k = low(o); return [k, o[k].seen]; }); ok('PICTURE: somebody is in it at least 85% of the time, on every level, whoever is playing and however', seen.every(v => v[1] >= 0.85), 'least: ' + seen.map(v => pct(v[1]) + ' ' + v[0]).join(', '));
            const small = each(o => o.toddler.seen); ok('   and at least 80% for a toddler, whom anybody leaves behind on Normal', small.every(v => v >= 0.8), small.map(pct).join(', '));
            const theirs = each(o => Math.min(...LOOK.map(k => o[k].seen))); ok('   and at least 87% for everybody who looks', theirs.every(v => v >= 0.87), theirs.map(pct).join(', '));
            const by = RIDERS.map(m => mean(R.filter(e => e.me === m).map(e => e.seen))); ok('   and as each of the ten', by.every(v => v >= 0.87), RIDERS.map((m, i) => m + ' ' + pct(by[i])).join(', '));
            const swaps = each(o => o.learner.swaps); ok('PASSING: 6 to 10 changes of place for a learner, on every level', swaps.every(v => v >= 6 && v <= 10), swaps.map(f1).join(', '));
            const kid = each(o => o.beginner.first), half = [mean(kid.slice(0, 3)), mean(kid.slice(3))], within = (list, a, b) => list.every(v => v >= a && v <= b);
            ok('BEGINNER: first in 20 to 40% of the races, on every level, and no more over the last three than over the first three, but for chance', half[1] < half[0] + 0.04 && within(kid, 0.2, 0.4), kid.map(pct).join(', '));
            const mid = each(o => o.learner.first); ok('LEARNER: first in 38 to 60% of the races, on every level', within(mid, 0.38, 0.6), mid.map(pct).join(', '));
            const pro = each(o => o.practised.first); ok('PRACTISED: first in 58 to 80%, on every level', within(pro, 0.58, 0.8), pro.map(pct).join(', '));
            const ace = each(o => o.sharp.first); ok('SHARP: first in 91% at most, so nobody wins them all', within(ace, 0.7, 0.91), ace.map(pct).join(', '));
            const shares = k => 'last ' + each(o => pct(o[k].last)).join(' ') + '; second ' + each(o => pct(o[k].second)).join(' ') + '; first ' + each(o => pct(o[k].first)).join(' ') + '; behind the winner ' + each(o => f1(o[k].behind)).join(' ') + ' s';
            for (const k of BLIND.slice(0, 3)) ok(`NOT LOOKING, ${k}: last in 80% or more, first in 3% at most, and not far behind`, each(o => o[k]).every(v => v.last >= 0.8 && v.first <= 0.03 && v.behind <= 5), shares(k));
            ok('A SMALL CHILD who presses without looking: last in 58 to 88%, second now and then, first in 6% at most, and not far behind', each(o => o.child).every(v => v.last >= 0.58 && v.last <= 0.88 && v.first <= 0.06 && v.behind <= 5), shares('child'));
            const up = (f, name) => ok('RIDING BETTER PAYS: ' + name, at.every(o => LOOK.every((k, i) => !i || f(o[k]) < f(o[LOOK[i - 1]])) && (name.startsWith('a better') || BLIND.every(k => f(o.beginner) < f(o[k])))), LOOK.map(k => k + ' ' + each(o => f1(f(o[k]))).join(' ')).join('; '));
            up(v => v.t, 'a better player is quicker, on every level'); up(v => v.place, 'and comes in higher up');
            const slow = each(o => BLIND.map(k => o[k].t - o.beginner.t)); ok('RIDING BETTER PAYS: a beginner who tries is quicker than anybody who does not look, on every level', slow.every(v => v.every(d => d > 0)), BLIND.map((k, i) => k + ' ' + slow.map(v => f1(v[i])).join(' ')).join('; ') + ' s slower');
            const J = await many('ride', LEVELS.flatMap((h, lv) => Object.keys(SPRINGS).flatMap(kind => RIDERS.map((me, i) => ({ lv, kind, me, i }))))), tries = await bodies(RIDES), after = LEVELS.map((h, l) => { const t = (list, k) => mean(list.filter(e => e.lv === l && e.kind === k).map(e => e.t)); return Object.keys(SPRINGS).map(k => t(J, k) - t(tries, 'beginner')); });
            ok('RIDING BETTER PAYS: a beginner who tries is quicker, too, than somebody who just presses again the moment he is down (both alone on the hill)', after.every(v => v.every(d => d > 0)), Object.keys(SPRINGS).map((k, i) => k + ' ' + after.map(v => f1(v[i])).join(' ')).join('; ') + ' s slower');
            const run = LOOK.slice(0, 3).map(all); ok('RIDING BETTER PAYS: the same player wins more with his good runs than with his poor ones', run.every(v => v.good > v.poor), LOOK.slice(0, 3).map((k, i) => k + ' ' + pct(run[i].good) + ' against ' + pct(run[i].poor)).join(', '));
            // asleep, or half asleep: a tap now and then must not pass for riding
            const naps = 150, how = [[0.6], [0.75], [0.6, 3], [0.75, 3]], nap = how.flatMap(([sleep, nod]) => [...LEVELS.keys()].flatMap(lv => Array.from({ length: naps }, (_, i) => ({ lv, kind: 'practised', me: RIDERS[i % RIDERS.length], i: i + (from || 0), sleep, nod }))));
            const N = await many('raced', nap), won = l => mean(l.map(e => +(e.place === 1))), awake = LEVELS.map((h, l) => won(R.filter(e => e.kind === 'practised' && e.lv === l))), late = how.map(([u, nod]) => LEVELS.map((h, l) => won(N.filter(e => e.sleep === u && e.nod === nod && e.lv === l))));
            ok('THE WHOLE RACE COUNTS: somebody practised who sleeps for 60% of the hill, or only taps every 3 s, wins at least 8 points less often, and for 75% at least 20; and less often on every level', late.every((v, i) => mean(awake) - mean(v) >= [0.08, 0.2][i % 2] && v.every((d, l) => d < awake[l])), pct(mean(awake)) + ' awake (' + awake.map(pct).join(' ') + '); ' + how.map(([u, nod], i) => (nod ? 'tapping' : 'asleep') + ' to ' + pct(u) + ' ' + pct(mean(late[i])) + ' (' + late[i].map(pct).join(' ') + ')').join(', '));
            const fair = each((o, l) => { const r = R.filter(e => e.lv === l && e.kind === 'practised'), n = r.reduce((a, e) => a + e.ends, 0); return [mean(r.map(e => e.lastHeap)), n ? r.reduce((a, e) => a + e.endHits, 0) / n : 0]; });
            ok('RIVALS do not fall apart at the end: against somebody practised, one of them ploughs into the last heap in 65% of the races at most, and they muff less than 45% of what lies on the last 7%', fair.every(v => v[0] <= 0.65 && v[1] < 0.45), 'the last heap ' + fair.map(v => pct(v[0])).join(' ') + '; muffed ' + fair.map(v => pct(v[1])).join(' '));
            const twice = ['beginner', 'learner'].map(k => LEVELS.map((h, l) => mean(R.filter(e => e.lv === l && e.kind === k).map(e => +e.twice)))); ok('SNOWBALLS that roll: twice within 5 s happens to 25% of beginners at most, and to 3% of learners', Math.max(...twice[0]) <= 0.25 && Math.max(...twice[1]) <= 0.03, 'beginner ' + twice[0].map(pct).join(' ') + ', learner ' + twice[1].map(pct).join(' '));
            const F = await many('roads', LEVELS.flatMap((h, lv) => h.items.filter(t => t.type === 'fork').flatMap((t, j) => LOOK.slice(0, 3).flatMap(kind => RIDERS.map(me => ({ lv, j, kind, me, n: 60 })))))), fork = LEVELS.flatMap((h, l) => h.items.filter(t => t.type === 'fork').map((t, j) => [h.name + ' ' + (j + 1), LOOK.slice(0, 3).map(k => mean(F.filter(e => e.lv === l && e.j === j && e.kind === k).map(e => e.d)))]));
            ok('FORKS on the levels: over the bridge or along the brook, for a beginner, a learner and somebody practised, is the same to 0.4 s', fork.every(v => v[1].every(d => Math.abs(d) <= 0.4)), fork.map(v => v[0] + ' ' + v[1].map(f2).join(' ')).join(', '));
            const m = 40, where = [0.15, 0.35, 0.55, 0.75, 0.92], list = [], key = e => [e.lv, e.kind, e.i].join(); for (const spoil of [undefined, ...where]) for (const lv of LEVELS.keys()) for (const kind of LOOK) for (let i = 0; i < m; i++) list.push({ lv, kind, me: RIDERS[i % RIDERS.length], i: i * 3 + 500, spoil });
            const X = await many('raced', list), plain = new Map(X.filter(e => e.spoil === undefined).map(e => [key(e), e])), more = [];
            for (const k of [...LOOK, 'all']) for (const s of where) { const d = X.filter(e => (k === 'all' || e.kind === k) && e.spoil === s).map(e => [e.t - plain.get(key(e)).t, e.place - plain.get(key(e)).place]), dp = mean(d.map(v => v[1])), se = Math.sqrt(mean(d.map(v => (v[1] - dp) ** 2)) / d.length); more.push({ k, s, t: mean(d.map(v => v[0])), dp, ok: mean(d.map(v => v[0])) > 0 && dp > -2.5 * se }); }
            const early = more.filter(v => v.k === 'all' && v.s < 0.85), toll = mean(early.map(v => v.dp));
            ok('RIDING BETTER PAYS: one more mistake costs time wherever it comes, and nobody gains a place by it beyond chance; all together, those before 85% of the hill cost places', more.every(v => v.ok) && toll > 0, 'costs ' + f1(Math.min(...more.map(v => v.t))) + ' to ' + f1(Math.max(...more.map(v => v.t))) + ' s; most gained ' + f2(Math.max(0, ...more.map(v => -v.dp))) + ' of a place; before 85% they cost ' + toll.toFixed(3) + ' of a place (at ' + early.map(v => pct(v.s) + ' ' + f2(v.dp)).join(', ') + ')');
            const B = await bodies(RIDES), gaps = LEVELS.map((h, l) => wide(B, l)); ok('THE TEN are within 1.6% of each other over all six levels, and 2.5% on each', wide(B) <= 0.016 && gaps.every(v => v <= 0.025), f1(100 * wide(B)) + '%; ' + gaps.map(v => f1(100 * v) + '%').join(' '));

            // worth getting wrong for a sharp rider and for a learner too: then it is only in the way
            const few = 28, two = ['sharp', 'learner'], jobs = [], cost = []; LEVELS.forEach((h, lv) => { for (const kind of two) for (const k of [-1, ...traps(makeCourse(h, T0({}, h))).keys()]) for (let i = 0; i < few; i++) jobs.push({ lv, k, i, kind }); });
            const G = await many('ignore', jobs); LEVELS.forEach((h, lv) => traps(makeCourse(h, T0({}, h))).forEach((s, k) => { const r = G.filter(e => e.lv === lv && e.k === k), v = two.map(kind => { const t = q => mean(G.filter(e => e.lv === lv && e.k === q && e.kind === kind).map(e => e.t)); return t(k) - t(-1); }); if (mean(r.map(e => +e.windy)) < 0.5) cost.push({ what: h.name + ' ' + Math.round(s.a) + ' m ' + s.what, v }); }));
            cost.sort((x, y) => Math.max(...x.v) - Math.max(...y.v)); ok('LEVELS: nothing on any hill is always worth getting wrong', cost.every(e => Math.max(...e.v) > 0.05), cost.length + ' things; what the cheapest cost a sharp rider and a learner: ' + cost.slice(0, 4).map(e => e.what + ' ' + e.v.map(f2).join(' and ') + ' s').join(', '));
        } else out.push('....  everything that is an average (the picture, passing, who wins, the ten, what each thing is worth) needs more than ' + n + ' races: run it in Node');

        const lines = LEVELS.map(h => timeline(h)); ok('LEVELS: never more than 3 s with nothing, and something every 1 to 2.5 s', lines.every(l => l.gap <= 3 && l.t / l.list.length < 2.5 && l.t / l.list.length > 0.9), 'longest ' + lines.map(l => f1(l.gap)).join(' ') + ' s; one every ' + lines.map(l => f1(l.t / l.list.length)).join(' ') + ' s');
        ok('LEVELS: never more than 4.6 s with nothing but low bells', lines.every(l => l.quiet <= 4.6), lines.map(l => f1(l.quiet)).join(' ') + ' s');
        const long = each(o => o.practised.t); ok('LEVELS: 48 to 62 s for somebody practised', long.every(v => v >= 48 && v <= 62), long.map(f1).join(', '));
        const name = t => Object.keys(t).sort().map(k => k + ':' + t[k]).join(), hop = t => t.heap || t.ramp || t.roller || t.creek || t.gift || t.hats || t.nog === 'air' || t.type === 'creek' || t.type === 'fork' || t.bells === 'hop' || t.bells === 'fly', often = l => { const n = {}; for (const t of l.filter(hop)) n[name(t)] = (n[name(t)] || 0) + 1; return Math.max(...Object.values(n)); };
        const twins = LEVELS.map(h => often(h.items)), over = often(LEVELS.flatMap(h => h.items)); ok('LEVELS: nothing you hop over comes more than twice on one hill exactly the same, or five times on all six', twins.every(v => v <= 2) && over <= 5, twins.join(' ') + '; ' + over + ' on all six');
        const lies = LEVELS.flatMap(h => { const c = makeCourse(h, T0({}, h)); return c.trails.filter(b => b.kind === 'low').flatMap(b => c.things.filter(t => ['over', 'ramp', 'roller'].includes(t.kind) && !(t.kind === 'roller' && t.b - t.a < 8) && b.a < t.b && b.b > t.a).map(t => h.name + ' ' + Math.round(b.a) + ' m ' + t.kind)).concat(h.items.filter(t => t.bells === 'low' && (t.heap || t.ramp || t.roller || t.creek || t.gift || t.nog === 'air' || t.type === 'creek')).map(t => h.name + ' ' + name(t))); });
        ok('BELLS never lie: low ones mean stay down, and never lie on or under anything that has to be hopped', !lies.length, lies.join(', ') || 'none do');
        ok('LEVELS: no bough before level 3', LEVELS.every(h => h.level > 2 || !h.items.some(t => t.bough)));

        const hit = R.filter(e => e.balls), peace = Math.min(...R.map(e => e.peace)), air = Math.min(...R.map(e => e.throwT)); ok('SNOWBALLS on the levels: in the air for 1.3 s or more, at most one in 12 s for the player, and never while last', air >= 1.29 && hit.length > 0 && peace >= TUNE.peace && !R.some(e => e.unfair), pct(hit.length / R.length) + ' of races have one, closest ' + (peace > 98 ? 'never two' : f1(peace) + ' s') + ', quickest ' + f2(air) + ' s');
        const hats = R.flatMap(e => e.hats), habit = ['snowman', 'dada'].map(id => mean(hats.filter(v => v[0] === id).map(v => +v[1]))); ok('HATS: the snowman goes up for the high one and Dada gets the straw one, nearly every time', habit.every(v => v > 0.85), 'snowman ' + pct(habit[0]) + ', dada ' + pct(habit[1]) + ' of ' + hats.length);
        ok('DIRECTOR: it never touches the player', R.every(e => !e.touched), 'no lean, no wave, no slip in ' + R.length + ' races');
        const lean = Math.max(...R.map(e => e.lean)), late = Math.max(...R.map(e => e.late)); ok('DIRECTOR: what you can see of its help is small, and there is none over the last stretch', lean <= 0.6 && late < 0.02, 'most in the picture ' + f2(lean) + ', over the last 7% ' + f2(late));
        const again = R.filter(e => e.edges).filter((e, i) => i % 9 === 0), same = again.filter(e => { const race = new Race({ hill: LEVELS[e.lv], seed: e.i + 1, me: e.me, near: S.FAMILY[(e.i / RIDERS.length | 0) % S.FAMILY.length] }), play = S.replayer(e.edges); while (!race.over && race.tick < MAX) race.step(play(race.tick)); return race.riders.every((r, k) => r.done === e.done[k]); });
        ok('DIRECTOR: the same seed and presses give the same race, to the tick', same.length === again.length && again.length > 5, same.length + ' of ' + again.length);
        const top = Math.max(...R.map(e => e.top)); ok('LEVELS: nobody goes faster than 17.5 m/s in a race', top <= 17.5, f1(top) + ' m/s');
        const won = ['snowman', ...RIDERS].map(id => rival(R, id)); if (enough) ok('RIVALS: each of them wins some, and nobody wins most', won.every(v => v > 0.04 && v < 0.5), ['snowman', ...RIDERS].map((id, i) => id + ' ' + pct(won[i])).join(', '));
        ok('CAST: everybody has a body, habits, a style and a caption of four words at most', ['snowman', ...RIDERS].every(id => { const k = CAST[id]; return k && k.body && k.habits && k.style && k.caption && k.caption.split(' ').length <= 4 && Object.keys(k.body).every(b => b in TUNE || b in LEVELS[0].tune); }));
        if (enough) { await skillPromises(ok, n, from); await bellPromises(ok, n, from); }
        return out.join('\n');
    }

    // ── the scorecard ────────────────────────────────────────────────────────────────────────
    // Each line has a band worth being in. The bands are design opinions, written down before the
    // second version was tuned, so the search can't talk itself into a boring game.
    const BANDS = [
        // key          what                                              low    high   weight
        ['works',      'a quick tap lifts you, share of moments',          0.95,  1,     3],
        ['at10',       'height 0.1 s after a press, m',                    0.4,   1,     2],
        ['at25',       'height 0.25 s after a press, m',                   0.8,   1.8,   2],
        ['holdMore',   'a hold flies longer than a tap, times',            1.5,   3,     2],
        ['decide',     'presses per 10 s, practised',                      3,     6,     1.5],
        ['idle',       'longest stretch with nothing to do, s',            0,     3,     2],
        ['air',        'time in the air, practised',                       0.3,   0.6,   1],
        ['neverBehind', 'never touching finishes behind practised, s',      4,     14,    2],
        ['mashBehind', 'fast tapping (4 a second) is behind practised, s',  2.5,   12,    2],
        ['mashAhead',  'but still ahead of never touching, s',             0,     6,     1],
        ['slowAhead',  'tapping once a second is ahead of never touching, s', 1,    9,     1.5],
        ['heldAhead',  'a finger left down is ahead of never touching, s', 1,     8,     1.5],
        ['tapBars',    'bars hit by someone who only ever taps',           0.5,   3,     1.5],
        ['holdBars',   'bars hit by someone who holds every hop',          0,     0,     1.5],
        ['luckBehind', 'the luckiest blind rhythm is behind practised, s',  1,     9,     1.5],
        ['bestAt',     'best place to press, share of the way up',         0.3,   0.7,   1.5],
        ['early',      'pressing at the foot of every rise costs, s',      0.5,   5,     1],
        ['lateCost',   'pressing near the top of every rise costs, s',     0.5,   5,     1],
        ['tapCost',    'never holding (taps only) costs, s',               0.4,   4,     1.5],
        ['floatCost',  'never letting go costs, s',                        0.4,   4,     1.5],
        ['step1',      'learner beats beginner by, s',                     0.7,   4,     1.5],
        ['step2',      'practised beats learner by, s',                    0.5,   3,     1.5],
        ['step3',      'sharp beats practised by, s',                      0.1,   1.5,   1],
        ['room',       'planner beats sharp by, s',                        0.3,   3,     1],
        ['flops',      'belly flops a race, tapping once a second',        0,     1.5,   1],
        ['swoosh',     'clean landings a race, practised',                 4,     12,    1],
        ['top',        'top speed, sharp, m/s (you see 16 m ahead)',       9,     12.5,  2],
        ['time',       'race length, practised, s',                        22,    32,    1],
    ];
    function card(hill, tune, n, quick) {                   // quick: no planner, fewer repeats, for searching
        n = n || 12;
        const many = name => Array.from({ length: n }, (_, i) => solo(hill, tune, person(name, hill, tune, i * 13 + 7)));
        const P = {}; for (const k of Object.keys(PEOPLE)) P[k] = many(k);
        const t = k => mean(P[k].map(r => r.t)), pr = P.practised;
        const gaps = r => { const e = [0, ...r.edges, r.t]; return Math.max(...e.slice(1).map((v, i) => v - e[i])); };
        const lg = pressAt(hill, tune, quick ? 2 : 6), top = Math.min(...lg), see = press(hill, tune);
        const never = solo(hill, tune, coast).t, blind = (on, off) => [0, 0.2, 0.4, 0.6, 0.8].map(f => solo(hill, tune, taps(on, off, Math.round(f * (on + off)))));    // the same rhythm, started at five moments
        const tap4 = mean(blind(8, 7).map(r => r.t)), slow = blind(30, 30);
        const v = {
            works: see.works, at10: see.at10, at25: see.at25, holdMore: see.holdAir / see.tapAir,
            bestAt: PLACES[lg.indexOf(top)], early: lg[0] - top, lateCost: lg[6] - top,
            tapCost: style(hill, tune, 0.1) - t('sharp'), floatCost: style(hill, tune, 9) - t('sharp'),
            decide: mean(pr.map(r => r.r.uppahs / r.t * 10)), idle: mean(pr.map(gaps)), air: mean(pr.map(r => r.air)),
            neverBehind: never - t('practised'), mashBehind: tap4 - t('practised'), mashAhead: never - tap4, slowAhead: never - mean(slow.map(r => r.t)), heldAhead: never - solo(hill, tune, hold).t,
            tapBars: solo(hill, tune, styled(0.1)).r.brushes, holdBars: solo(hill, tune, styled(9)).r.brushes, luckBehind: mash(hill, tune).t - t('practised'),
            step1: t('beginner') - t('learner'), step2: t('learner') - t('practised'), step3: t('practised') - t('sharp'),
            room: quick ? 1 : t('sharp') - planner(hill, tune, 60).t, flops: mean(slow.map(r => r.r.flops)), swoosh: mean(pr.map(r => r.r.swooshes)), top: mean(P.sharp.map(r => r.top)), time: t('practised'),
        };
        let lose = 0;
        const rows = BANDS.map(([k, what, lo, hi, w]) => {
            const span = (hi - lo) || 1, off = v[k] < lo ? (lo - v[k]) / span : v[k] > hi ? (v[k] - hi) / span : 0;
            lose += w * Math.min(2, off);
            return { k, what, v: v[k], lo, hi, ok: off === 0 };
        });
        return { v, rows, lose, score: Math.max(0, 100 - lose * 12) };
    }

    // ── today's game, A and B, asked the same questions ──────────────────────────────────────
    const GAMES = () => [['Today', HILLS[0]], ['A heaps', TRIALS.a], ['B wings', TRIALS.b]];
    // Can you see it? A steady rider reaches a rise. From there he either does the right thing, or his
    // finger stays where it was. How far apart are the two, one second and two seconds after they part?
    function contrast(hill, tune) {
        const T = T0(tune, hill), c = makeCourse(hill, T), out = { x1: [], y1: [], x2: [] };
        for (const k of c.crests) {
            const bot = makeBot({ sigma: 0, at: 0.35, far: 0.3 }, c, 3), r = Object.assign(makeRider('see', c, T), { events: null });
            while (r.x < k.a - 1.5 && r.tick < MAX) stepRider(r, bot(r, T, c), c, T);
            const good = Object.assign({}, r), lazy = Object.assign({}, r), was = r.held, sit = r.air ? null : was;
            let since = -1, y1 = 0;
            for (let i = 0; i < 420 && since < 120; i++) {
                const h = bot(good, T, c);
                if (since < 0 && h !== lazy.held && !good.air) since = 0;
                stepRider(good, h, c, T); stepRider(lazy, since < 0 ? h : lazy.held, c, T);
                if (since >= 0) { since++; if (since <= 60) y1 = Math.max(y1, Math.abs(good.y - lazy.y)); if (since === 60) out.x1.push(good.x - lazy.x); if (since === 120) out.x2.push(good.x - lazy.x); }
            }
            if (since >= 60) out.y1.push(y1);
        }
        return { x1: q(out.x1, 0.5), y1: q(out.y1, 0.5), x2: q(out.x2, 0.5), n: out.x1.length };
    }
    // Does the finger matter? Moments with the finger down, from people who hold too much: keep holding
    // or let go, and half a second later is there a quarter of a metre between them, along or up?
    function felt(hill, tune) {
        const T = T0(tune, hill), c = makeCourse(hill, T); let n = 0, yes = 0, snow = 0, snowYes = 0;
        for (const ctl of [hold, taps(48, 48), taps(48, 48, 24), taps(90, 20)]) solo(hill, tune, ctl, { trace: r => {
            if (!r.held || r.tick % 7 || r.x > c.length - 12) return;
            const a = Object.assign({}, r, { events: null }), b = Object.assign({}, a);
            for (let i = 0; i < 30; i++) { stepRider(a, true, c, T); stepRider(b, false, c, T); }
            const d = Math.abs(a.x - b.x) > 0.25 || Math.abs(a.y - b.y) > 0.25;
            n++; yes += d; if (!r.air) { snow++; snowYes += d; }
        } });
        return { all: yes / n, snow: snowYes / snow };
    }
    // Races against the family: how often each kind of player comes first, and whether a beginner's
    // better runs win more than their worse ones.
    function wins(hill, make, n, tune) {
        const runs = [];
        for (let i = 0; i < n; i++) {
            const race = new Race({ hill, seed: i + 1, near: hill.rival || (i % 2 ? 'gigi' : 'papa'), tune }), ctl = make(i * 13 + 7), p = race.player;
            let lead = -1, swaps = 0, near = 0;
            while (!p.done && race.tick < MAX) {
                race.step(ctl(p, race.Ts[1], race.c));
                const k = race.riders.filter(r => r.x > p.x).length; if (lead >= 0 && k !== lead) swaps++; lead = k;
                near += race.riders.some(r => r !== p && Math.abs(r.x - p.x) < 7);
            }
            while (!race.over && race.tick < MAX) race.step(false);
            runs.push({ t: p.done, place: race.order().find(e => e.r === p).place, swaps, near: near / (p.done / DT), sunk: p.brushes, stars: p.swooshes });
        }
        runs.sort((a, b) => a.t - b.t);
        const f = n / 5 | 0;
        return { t: mean(runs.map(r => r.t)), place: [1, 2, 3].map(k => runs.filter(r => r.place === k).length / n), fifths: [0, 1, 2, 3, 4].map(k => runs.slice(k * f, (k + 1) * f).filter(r => r.place === 1).length / f), swaps: mean(runs.map(r => r.swaps)), near: mean(runs.map(r => r.near)), sunk: mean(runs.map(r => r.sunk)), stars: mean(runs.map(r => r.stars)) };
    }
    // One column of the comparison. n: races for each kind of player.
    function versus(hill, n, tune) {
        n = n || 100;
        const see = contrast(hill, tune), feel = felt(hill, tune), t = {}, first = {};
        const kinds = { never: () => coast, held: () => hold, 'taps 1/s': s => taps(24, 36, s % 60), 'taps 2/s': s => taps(14, 16, s % 30), 'taps 4/s': s => taps(8, 7, s % 15) };
        for (const p of Object.keys(PEOPLE)) kinds[p] = s => person(p, hill, tune, s);
        let kid = null, pro = null;
        for (const k of Object.keys(kinds)) { const w = wins(hill, kinds[k], k === 'never' || k === 'held' ? Math.min(n, 40) : n, tune); t[k] = w.t; first[k] = w.place; if (k === 'beginner') kid = w; if (k === 'practised') pro = w; }
        const runs = [1, 2, 3, 4, 5].map(s => learner(hill, tune, s, 8, 12, 11)), until = goal => { const at = runs.map(r => (r.log.find(l => l.best < goal) || { races: Infinity }).races); return q(at, 0.5); };
        return { see, feel, t, first, kid, pro, blind: mash(hill, tune).t, learns: until(t.never - 0.5), close: until(t.learner), top: Math.max(...[1, 2, 3].map(s => solo(hill, tune, person('sharp', hill, tune, s)).top)) };
    }

    // The inner loop: nudge the numbers, keep what scores better on every hill.
    const KNOBS = { uppah: [5, 8], rise: [11, 20], glide: [5, 11], drop: [20, 36], g: [8, 12], mu: [0.02, 0.06], k: [0.009, 0.016], kAir: [0.007, 0.02], clean: [0.4, 0.75], swoosh: [0, 2.5], soft: [0, 1], pull: [0, 1.2], flop: [0.65, 0.95], flopKeep: [0.7, 1], slope: [0.05, 0.09], relief: [0.8, 1.6] };
    function search(o) {
        const R = S.rng(o.seed || 1), keys = Object.keys(KNOBS);
        const rate = t => { let s = 0; for (const h of o.hills || HILLS) s += card(h, t, o.n || 6).lose; return s; };
        let best = Object.assign({}, o.from || {}), lose = rate(best);
        const log = [[0, lose, '']], until = Date.now() + (o.ms || 20000);
        let tries = 0, heat = 0.22;
        while (Date.now() < until) {
            const t = Object.assign({}, best), k = 1 + (R() * 3 | 0);
            for (let i = 0; i < k; i++) { const key = keys[R() * keys.length | 0], [a, b] = KNOBS[key], cur = t[key] === undefined ? TUNE[key] : t[key]; t[key] = +clamp(cur + (b - a) * heat * S.gauss(R), a, b).toPrecision(3); }
            tries++; heat = Math.max(0.06, heat * 0.995);
            const l = rate(t);
            if (l < lose) { lose = l; best = t; log.push([tries, l, JSON.stringify(t)]); }
        }
        return { best, lose, tries, log };
    }

    const table = (head, rows) => {
        const w = head.map((h, i) => Math.max(h.length, ...rows.map(r => String(r[i]).length)));
        const line = r => r.map((c, i) => i ? String(c).padStart(w[i]) : String(c).padEnd(w[i])).join('   ');
        return [line(head), w.map(n => '-'.repeat(n)).join('   '), ...rows.map(line)].join('\n');
    };

    // ── several phones, one race ─────────────────────────────────────────────────────────────
    // Two or three races, each on a phone of its own, joined by an imagined relay: everything goes through it as text, late, unevenly late, or not at all. Times in ticks.
    // who: by seat, null for the computer's rider. late, shake: so long each message takes, and up to so much more (in order all the same). start: when each phone's race begins
    // slow: { seat, from, to } a tenth slower for a while. cut: { seat, from, to, out, off } nothing gets to him or from him; out: so much later the relay tells the others that he is gone; off: his phone is switched off
    function phones({ lv, who, seed, skill = [], kind = [], late = 3.6, shake = 0, start = [0, 0, 0], slow, cut, early }) {
        const R = S.rng(seed * 97 + 5), seats = [0, 1, 2].filter(s => who[s]), host = seats[0], ids = who.map(w => w || 'snowman'), truth = [[], [], []], said = ['', '', ''], w = { races: [], off: [], high: [], back: 0, float: 0, odd: 0, size: [], twice: 0, open: 0, arms: 0, hits: 0, hit: 0, news: 0, missed: 0, texts: [], adopted: false };
        const crew = seats.map(s => {
            const at = [0, 1, 2].filter(q => q !== s); at.splice(1, 0, s);      // which seat is where in his race
            const race = new Race({ hill: LEVELS[lv], seed, me: ids[s], skill: skill[s], ids: at.map(q => ids[q]), here: at.map(q => q === s || !who[q] && s === host), mark: s });
            return { s, at, race, ctl: THUMBS[kind[s] || 'practised'](race.c, seed * 13 + s * 7 + 1), acc: 0, box: [], last: 0, seen: ['', '', ''], shown: [[], [], []], things: new Map(), rang: new Set(), back: new Set(), sent: 0, dead: false };
        });
        const down = (s, t) => !!cut && cut.seat === s && t >= cut.from && t < cut.to;
        const send = (me, m, t) => { if (down(me.s, t)) return; const text = JSON.stringify(m); for (const o of crew) if (o !== me) { const at = Math.max(o['l' + me.s] || 0, t + late + shake * R()); o['l' + me.s] = at; o.box.push({ at, from: me.s, text }); } };
        const local = (o, m, f) => Object.assign({}, m, m.from === undefined ? {} : { from: f(m.from), to: f(m.to) });
        for (let t = 0, calm = 0; t < MAX && calm < 330; t++) {
            if (cut && cut.out && t === cut.from + cut.out) { // as net.js does it when the relay says that somebody is out
                const left = crew.filter(o => o.s !== cut.seat); for (const o of left) o.race.leave(o.at.indexOf(cut.seat));
                const free = who.indexOf(null); if (free >= 0 && cut.seat === host) { left[0].race.adopt(left[0].at.indexOf(free)); w.adopted = true; }
            }
            for (const o of crew) {
                const race = o.race, p = race.player; if (o.dead = o.dead || !!(cut && cut.off && cut.seat === o.s && t >= cut.from)) continue;
                const now = o.box.filter(m => m.at <= t); o.box = o.box.filter(m => m.at > t);
                for (const m of now) if (!down(o.s, t)) { const d = JSON.parse(m.text); for (const [seat, rep] of d.r || []) race.hear(o.at.indexOf(seat), rep); for (const e of d.i || []) race.item(local(o, e, q => o.at.indexOf(q))); }
                if (t < start[o.s]) continue;
                o.acc += slow && slow.seat === o.s && t >= slow.from && t < slow.to ? 0.9 : 1; if (o.acc < 1) continue; o.acc -= 1;
                const was = race.riders.map((r, i) => ({ x: r.x, done: r.done, off: race.far[i] ? Math.abs(race.far[i].off) : 0 }));
                // what the game does with those who are over the line: they slide on, and all of them are put back by a whole loop, again and again. early: at once, so that somebody's very first report from behind the line comes from far before it
                for (const r of race.riders) if (r.done) { if (r.air) r.vx = 7.5; else r.v = 7.5 + 5 * S.DT; }
                if (p.done && p.x > race.c.length + 80) race.riders.forEach((r, i) => { if (r.done) { r.x -= 43; was[i].x -= 43; } }); else if (early) race.riders.forEach((r, i) => { if (r.done && !o.back.has(i)) { o.back.add(i); r.x -= 43; was[i].x -= 43; } });
                race.step(!p.done && o.ctl(p, race.Ts[1], race.c));
                race.riders.forEach((r, i) => {
                    const seat = o.at[i], list = r.events.filter(e => e.type !== 'bell' && e.type !== 'finish').map(e => e.type).join(' ');
                    if (S.SENT.some(k => typeof r[k] === 'number' && !Number.isFinite(r[k])) || !Number.isFinite(r.tick)) w.odd++;
                    for (const e of r.events) if (e.type === 'finish') { if (o.rang.has(i)) w.twice++; o.rang.add(i); }
                    if (race.here[i]) { if (!was[i].done) { truth[seat][race.tick] = [r.x, r.y]; if (list) said[seat] += list + ' '; } return; }
                    if (list) o.seen[i] += list + ' ';
                    if (r.done || r.gone) return;
                    o.shown[i].push([race.tick, r.x, r.y]);
                    // backwards he may go for more than 1.5 m only (1.3 is what is left of that after one tick), or at one go for more than 6
                    if (r.x < was[i].x - 1e-9 && was[i].x - r.x < 5 && was[i].off <= 1.5 && Math.abs(race.far[i].off) <= 1.3) w.back++;
                    if (!r.air && Math.abs(r.y - groundY(race.c, r.route, r.x)) > 1e-9) w.float++;
                });
                for (const b of race.balls) { const old = o.things.get(b.id); if (!old) o.things.set(b.id, b.past ? 'over' : 'on'); else if (old === 'over' && !b.past) w.twice++; else if (b.past) o.things.set(b.id, 'over'); }
                for (const [id, how] of o.things) if (how === 'on' && !race.balls.some(b => b.id === id)) o.things.set(id, 'over');
                for (const e of p.events) if (['splat', 'bumped', 'tangled', 'snowedon'].includes(e.type)) w.hits++;
                const post = race.post.splice(0); if (post.length) send(o, { i: post.map(m => local(o, m, q => o.at[q])) }, t);
                // ten times a second; after his own finish five times more, and then once a second
                const all = race.riders.every((r, i) => !race.here[i] || r.done); if (race.tick % (all ? o.sent > 5 ? 60 : 12 : 6) === 0) { o.sent += all; const list = [0, 1, 2].filter(i => race.here[i]).map(i => [o.at[i], race.report(i)]); for (const [, rep] of list) { w.size.push(JSON.stringify(rep).length); w.texts.push(rep); } send(o, { r: list }, t); }
            }
            calm = crew.every(o => o.dead || o.race.over) ? calm + 1 : 0;
        }
        const alive = crew.filter(o => !o.dead && !(cut && cut.to === Infinity && cut.seat === o.s)); w.races = crew.map(o => o.race); w.alive = alive.length;
        for (const o of alive) {
            [0, 2].forEach(i => { for (const [k, x, y] of o.shown[i]) { const q = truth[o.at[i]][k]; if (q) { w.off.push(Math.abs(q[0] - x)); w.high.push(Math.abs(q[1] - y)); } } if (!o.race.here[i] && !(cut && !cut.off)) { w.news++; const all = o.race.riders[i].gone || o.seen[i] === said[o.at[i]]; w.missed += !all; } });
            w.arms += o.things.size; w.open += [...o.things.values()].filter(v => v === 'on').length + o.race.balls.length;
        }
        const list = alive.map(o => JSON.stringify([[0, 1, 2].map(s => o.race.riders[o.at.indexOf(s)].done), o.race.order().map(e => [o.at[o.race.riders.indexOf(e.r)], e.place]).sort()]));
        w.same = list.every(v => v === list[0]) && alive.every(o => o.race.over); w.list = list; w.bot = w.races.map(r => r.riders.map(q => +!!q.gone));
        return w;
    }
    // Somebody writes nonsense: a report or a message with one thing in it broken
    function spoiled(m, R) {
        const bad = [null, 'x', '', [], {}, -1, 1e9, 1.5, true, 'NaN', [[]], 1e308, -1e308, undefined], any = () => bad[Math.floor(R() * bad.length)], copy = JSON.parse(JSON.stringify(m)), u = R();
        if (u < 0.05) return any();
        if (!Array.isArray(copy)) { const k = Object.keys(copy)[Math.floor(R() * Object.keys(copy).length)]; if (R() < 0.3) delete copy[k]; else copy[k] = any(); return copy; }
        if (u < 0.2) copy[Math.floor(R() * 5)] = any();
        else if (u < 0.3) copy[2].splice(Math.floor(R() * copy[2].length), 1);
        else if (u < 0.35) copy[2].push(0);
        else if (u < 0.45) copy[2][Math.floor(R() * copy[2].length)] = NaN;
        else if (u < 0.75) copy[2][Math.floor(R() * copy[2].length)] = any();
        else if (u < 0.9 && copy[3].length) { const e = copy[3][Math.floor(R() * copy[3].length)], k = Object.keys(e)[Math.floor(R() * Object.keys(e).length)]; e[k] = any(); }
        else copy[3].push(R() < 0.5 ? any() : { t: copy[0], e: ['bang', 'constructor', 'toString', '__proto__', 'floe', 'gift'][Math.floor(R() * 6)], i: 99 });
        return copy;
    }
    function netChecks(ok, few) {
        const list = [], add = (name, o) => {               // all ten and all six hills, in turn, and every way to ride
            const n = list.length, two = o.two, id = k => RIDERS[(n * 3 + k * 7 + (n / 10 | 0)) % RIDERS.length], ways = ['practised', 'learner', 'sharp', 'beginner', 'child', 'drum'];
            const who = [0, 1, 2].map(k => two === k ? null : id(k)), skill = [0, 1, 2].map(k => S.SKILLS[(n + k + (n / 3 | 0)) % 3]), kind = [0, 1, 2].map(k => ways[(n + k * 2 + (n / 6 | 0)) % ways.length]);
            list.push(Object.assign({ name, lv: n % LEVELS.length, seed: n * 11 + 3, who, skill, kind, start: [0, n * 5 % 10, n * 3 % 10], early: n % 2 === 0 }, o));
        };
        const near = { late: 3.6 }, far = { late: 12 }, bumpy = { late: 6, shake: 9 }, out = (seat, from, secs, more) => Object.assign({ seat, from, to: secs ? from + secs * 60 : Infinity }, more);
        for (let k = 0; k < (few ? 1 : 3); k++) {
            add('60 ms', Object.assign({ two: 2 - k }, near)); add('60 ms', near); add('200 ms', Object.assign({ two: (k + 1) % 3 }, far)); add('200 ms', far); add('bumpy', Object.assign({ two: k }, bumpy)); add('bumpy', bumpy);
            add('slow', Object.assign({ slow: { seat: k, from: 600, to: 1500 } }, near)); add('a second lost', Object.assign({ cut: out(k, 900 + 300 * k, 1) }, bumpy));
            add('switched off', Object.assign({ cut: out((k + 1) % 3, 1500, 0, { off: true, out: k % 2 ? 200 : 0 }) }, near)); add('back again', Object.assign({ cut: out((k + 2) % 3, 1000, 6) }, near));
            add('adopted', Object.assign({ two: k, cut: out(k ? 0 : 1, 1400, 0, { off: true, out: 60 }) }, near)); add('adopted, and he is back', Object.assign({ two: k, cut: out(k ? 0 : 1, 1400, 4, { out: 60 }) }, near));
        }
        const runs = list.map(o => Object.assign(phones(o), { o }));
        const total = k => runs.reduce((a, r) => a + r[k], 0), said = f => { const l = runs.filter(f).map(r => r.o.name + ' on hill ' + (r.o.lv + 1)); return l.length ? ', not: ' + l.join('; ') : ''; };
        ok('PHONES: every phone ends with the same times and the same places, whatever happens on the way', runs.every(r => r.same), runs.length + ' races, ' + runs.reduce((a, r) => a + r.alive, 0) + ' phones' + said(r => !r.same));
        for (const [name, most] of [['60 ms', [0.35, 1.6]], ['200 ms', [0.7, 3]]]) {
            const all = runs.filter(r => r.o.name === name), off = all.flatMap(r => r.off), high = all.flatMap(r => r.high); ok('PHONES: ' + name + ' away, somebody else is seen close to where he really was at that moment', q(off, 0.5) < most[0] && q(off, 0.95) < most[1], 'half of the time within ' + f2(q(off, 0.5)) + ' m, 95% within ' + f2(q(off, 0.95)) + ' m; up and down ' + f2(q(high, 0.5)) + ' and ' + f2(q(high, 0.95)) + ' m');
        }
        ok('PHONES: nobody is seen sliding backwards, or beside the snow he lies on', !total('back') && !total('float'), total('back') + ', ' + total('float'));
        ok('PHONES: whatever is thrown comes to one end on every phone, and nothing is left over', !total('open') && !total('twice') && total('arms') > runs.length, total('arms') + ' seen thrown, ' + total('open') + ' left over' + said(r => r.open || r.twice));
        const marks = runs.map(r => r.races.reduce((a, race) => a + race.player.hits, 0)); ok('PHONES: a hit counts once, and only for the one it was meant for', runs.every((r, k) => marks[k] === r.hits) && total('hits') > 0, total('hits') + ' hits' + said(r => r.hits !== marks[runs.indexOf(r)]));
        ok('PHONES: what happens to somebody is seen on the others, all of it and once', !total('missed'), total('news') + ' riders followed, ' + total('missed') + ' differ' + said(r => r.missed));
        ok('PHONES: no number ever goes wrong', !total('odd')); const size = runs.flatMap(r => r.size); ok('PHONES: a report is short', q(size, 0.99) < 700 && Math.max(...size) < 1500, 'mostly ' + q(size, 0.5) + ' characters, 99% under ' + q(size, 0.99) + ', longest ' + Math.max(...size));
        const gone = runs.filter(r => r.o.name === 'switched off'); ok('PHONES: a phone that is switched off holds nobody up, and its rider comes last', gone.every(r => r.races.filter(x => x.mark !== r.o.cut.seat).every(x => { const l = x.order(); return x.over && l[2].r.gone && l[2].place === 3 && !l[0].r.gone && !l[1].r.gone; })));
        ok('PHONES: when the phone with the computer\'s rider is gone another one goes on with him, to the line', runs.filter(r => r.adopted).length >= 2 && runs.filter(r => r.adopted).every(r => r.races.some(x => x.turns.some(v => v) && [0, 2].every(i => !x.turns[i] || x.riders[i].done))));
        { // nonsense: two of the same phone hear the same, and one of them a lot of nonsense as well
            const from = list[1], src = runs[1].texts, seat = 0, make = () => new Race({ hill: LEVELS[from.lv], seed: from.seed, me: from.who[1], ids: from.who, here: [false, true, false], mark: 1 }), a = make(), b = make(), c = make(), R = S.rng(77); let threw = 0, sent = 0, took = 0, wrong = 0, wild = 0;
            const mail = [{ k: 'arm', id: 2001, kind: 'snowball', from: 2, to: 1, found: true }, { k: 'fly', id: 2001, secs: 1.4 }, { k: 'end', id: 2001, how: 'air' }], text = race => JSON.stringify([race.riders, race.balls, race.mail.length, race.far.map(f => f && [f.h, f.box.length, f.news.length])]);
            const own = src.filter(m => m[0] <= 1500 || m[0] % 60 === 0).slice(0, 700);
            for (let k = 0; k < 1500; k++) {
                for (const m of own.filter(m => m[0] === k)) { a.hear(seat, m); b.hear(seat, m); c.hear(seat, m); }
                for (let j = 0; j < 4; j++) { const m = R() < 0.8 ? spoiled(own[Math.floor(R() * own.length)], R) : spoiled(mail[j % 3], R); sent++; try { const before = text(c), item = R() < 0.5 && !Array.isArray(m), fine = item ? c.item(m) : c.hear(seat * 2, m); if (fine) took++; else { wrong += text(c) !== before; if (item) b.item(m); else b.hear(seat * 2, m); } } catch (e) { threw++; } }
                try { a.step(k % 40 < 5); b.step(k % 40 < 5); c.step(k % 40 < 5); } catch (e) { threw++; }
                wild += c.riders.some(r => S.SENT.some(n => typeof r[n] === 'number' && !Number.isFinite(r[n])));
            }
            const rest = text(a) === text(b); ok('PHONES: broken messages change nothing and break nothing', !threw && !wrong && !wild && rest && took < sent, sent + ' of them, ' + took + ' still made sense, ' + threw + ' errors, ' + wrong + ' left a trace' + (rest ? '' : ', the race went another way'));
        }
        { // late, twice, the wrong way round
            const o = list[1], src = runs[1].texts, make = () => new Race({ hill: LEVELS[o.lv], seed: o.seed, me: o.who[1], ids: o.who, here: [false, true, false], mark: 1 }), mine = src.filter(m => m[2] && m[2].length), a = make(), b = make(), R = S.rng(5), when = new Map(); let na = '', nb = '';
            const seen = new Set(), own = mine.filter(m => m[0] % 6 === 0 && m[0] <= 1200 && !seen.has(m[0]) && seen.add(m[0]));       // the first phone's own reports: they come first in every tick
            own.forEach((m, j) => { const at = m[0] + 4; for (const n of [at, at + Math.floor(R() * 12), at + 30]) when.set(n, (when.get(n) || []).concat([m])); });
            for (let k = 0; k < 1260; k++) { for (const m of own) if (m[0] + 4 === k) a.hear(0, m); for (const m of (when.get(k) || []).reverse()) b.hear(0, m); a.step(false); b.step(false); na += a.riders[0].events.map(e => e.type + ' ').join(''); nb += b.riders[0].events.map(e => e.type + ' ').join(''); }
            ok('PHONES: reports that come twice, late or in the wrong order do no harm', na === nb && na.length > 100 && a.riders[0].x === b.riders[0].x, na.split(' ').length + ' things happened to him, once each');
        }
        { // everybody here: the very same race as ever
            let same = 0, n = 0; for (const [lv, hill] of LEVELS.entries()) if (!few || lv % 2 === 0) { const o = { hill, seed: lv + 21, me: RIDERS[lv], skill: S.SKILLS[lv % 3] }, a = new Race(o), b = new Race(Object.assign({}, o, { ids: a.ids, here: [true, true, true] })), ca = THUMBS.learner(a.c, 5), cb = THUMBS.learner(b.c, 5); let ok2 = true; while (!a.over && a.tick < MAX) { a.step(!a.player.done && ca(a.player, a.Ts[1])); b.step(!b.player.done && cb(b.player, b.Ts[1])); ok2 = ok2 && a.riders.every((r, i) => r.x === b.riders[i].x && r.y === b.riders[i].y && r.events.length === b.riders[i].events.length) && a.balls.length === b.balls.length; } n++; same += ok2 && a.riders.every((r, i) => r.done === b.riders[i].done); }
            ok('PHONES: with everybody on one phone it is the very same race as without all this', same === n, same + ' of ' + n);
        }
    }

    const SECTIONS = {
        promises, levels: levelTables,
        score() {
            return HILLS.map(h => { const c = card(h); return h.name + '   score ' + Math.round(c.score) + '\n' + table(['', 'measured', 'wanted', ''], c.rows.map(r => [r.what, f2(r.v), r.lo + ' to ' + r.hi, r.ok ? 'ok' : r.v < r.lo ? 'LOW' : 'HIGH'])); }).join('\n\n');
        },
        players() {
            const rows = [];
            for (const h of HILLS) {
                const par = planner(h);
                const add = (n, rs) => rows.push([h.name, n, f1(mean(rs.map(r => r.t))), '+' + f1(mean(rs.map(r => r.t)) - par.t), f1(mean(rs.map(r => r.r.uppahs))), pct(mean(rs.map(r => r.held))), pct(mean(rs.map(r => r.air))), f1(mean(rs.map(r => r.r.swooshes))), f1(mean(rs.map(r => r.r.flops))), f1(mean(rs.map(r => r.r.brushes)))]);
                add('planner', [solo(h, {}, par.ctl)]);
                for (const n of Object.keys(PEOPLE).reverse()) add(n, Array.from({ length: 20 }, (_, i) => solo(h, {}, person(n, h, {}, i * 13 + 7))));
                add('sharp, taps only', [solo(h, {}, styled(0.1))]); add('sharp, never lets go', [solo(h, {}, styled(9))]);
                add('taps 1/s', [solo(h, {}, taps(30, 30))]); add('taps 4/s', [solo(h, {}, taps(8, 7))]);
                add('always holds', [solo(h, {}, hold)]); add('never touches', [solo(h, {}, coast)]);
            }
            return table(['Hill', 'player', 'time s', 'behind best', 'uppahs', 'held', 'in the air', 'swooshes', 'flops', 'bars hit'], rows);
        },
        learn(rounds) {
            const rows = [];
            for (const h of HILLS) {
                const par = planner(h).t, all = solo(h, {}, coast).t, runs = [1, 2, 3, 4, 5].map(s => learner(h, {}, s, rounds || 8, 12));
                for (let g = 0; g < (rounds || 8); g++) rows.push([h.name, runs[0].log[g].races, f1(mean(runs.map(r => r.log[g].median))), f1(mean(runs.map(r => r.log[g].best))), runs.filter(r => r.log[g].best < all).length + ' of 5']);
                rows.push(['  never touching ' + f1(all) + ', planner ' + f1(par), '', '', '', '']);
            }
            return table(['Never told the rule', 'races so far', 'typical run s', 'best run s', 'beat never touching'], rows);
        },
        // What one press does, from moments all over a run, and every place to press on a rise.
        timing() {
            const rows = HILLS.map(h => { const p = press(h); return [h.name, p.n, pct(p.works), f2(p.at10) + ' m', f2(p.at25) + ' m', f2(p.tapAir) + ' s', f2(p.holdAir) + ' s']; });
            const a = table(['A press', 'moments tried', 'a tap lifts you', 'height at 0.1 s', 'at 0.25 s', 'tap flies', 'hold flies'], rows);
            const b = table(['Always pressing at', ...PLACES.map(pct)], HILLS.map(h => [h.name, ...pressAt(h, {}, 6).map(f1)]));
            return a + '\n\n' + b;
        },
        family(n, tune, only) {
            const rows = []; n = n || 40;
            for (const h of HILLS) {
                const kids = [['never touches', () => coast], ['finger left down', () => hold], ['taps 1/s', () => taps(30, 30)], ['taps 3/s', () => taps(10, 10)], ['taps 6/s', () => taps(5, 5)]];
                for (const p of Object.keys(PEOPLE)) kids.push([p, s => person(p, h, tune, s)]);
                for (const [name, make] of kids) {
                    if (only && !only.includes(name)) continue;
                    const place = [0, 0, 0], gap = [], swaps = [], close = [], led = [];
                    for (let i = 0; i < n; i++) {
                        const race = new Race({ hill: h, seed: i + 1, near: h.rival || (i % 2 ? 'gigi' : 'papa'), tune }), ctl = make(i * 13 + 7), p = race.player, o = race.riders.filter(r => r !== p);
                        let rank = -1, sw = 0, g = null, front = 0;
                        while (!p.done && race.tick < MAX) {
                            race.step(ctl(p, race.Ts[1], race.c));
                            const k = o.filter(r => r.x > p.x).length; if (rank >= 0 && k !== rank && race.tick > 90) sw++; rank = k; front += race.tick > 90 && k === 0;
                            if (g === null && race.riders.some(r => r.done)) g = Math.max(...o.map(r => r.x)) - p.x;
                        }
                        gap.push(g / BODY); swaps.push(sw); led.push(front / race.tick); close.push(Math.abs(g) < 3 * BODY ? 1 : 0);
                        place[race.order().find(e => e.r === p).place - 1]++;
                    }
                    rows.push([h.name, name, ...place.map(v => pct(v / n)), pct(mean(led)), f1(mean(swaps)), pct(mean(close)), f1(q(gap, 0.5))]);
                }
            }
            return table(['Hill', 'player', '1st', '2nd', '3rd', 'in front', 'passes a race', 'within 3 lengths', 'best rival ahead by, lengths'], rows);
        },
        versus(n) {
            const g = GAMES().map(([name, h]) => [name, versus(h, n || 40)]), row = (what, f) => [what, ...g.map(([, v]) => f(v))];
            const three = p => p.map(pct).join(' / ');
            return table(['', ...g.map(e => e[0])], [
                row('CAN YOU SEE IT?  right move or none: metres apart after 1 s', v => f1(v.see.x1)),
                row('   and up or down, at most, in that second, m', v => f1(v.see.y1)),
                row('   metres apart after 2 s', v => f1(v.see.x2)),
                row('DOES HOLDING MATTER?  moments where letting go shows', v => pct(v.feel.all)),
                row('   the same, on the snow only', v => pct(v.feel.snow)),
                row('DOES PRACTICE PAY?  beginner, s', v => f1(v.t.beginner)),
                row('   learner', v => f1(v.t.learner)), row('   practised', v => f1(v.t.practised)), row('   sharp', v => f1(v.t.sharp)),
                row('   a beginner comes 1st / 2nd / 3rd', v => three(v.first.beginner)), row('   practised', v => three(v.first.practised)),
                row("   a beginner's wins, best fifth of runs to worst", v => v.kid.fifths.map(pct).join(' ')),
                row('CAN YOU WIN WITHOUT THINKING?  never touching, s', v => f1(v.t.never)), row('   finger left down', v => f1(v.t.held)),
                row('   tapping once a second', v => f1(v.t['taps 1/s'])), row('   twice', v => f1(v.t['taps 2/s'])), row('   four times', v => f1(v.t['taps 4/s'])),
                row('   the luckiest blind rhythm', v => f1(v.blind)), row('   wins: held, 1/s, 2/s, 4/s', v => ['held', 'taps 1/s', 'taps 2/s', 'taps 4/s'].map(k => pct(v.first[k][0])).join(' ')),
                row('CAN IT BE WORKED OUT?  never told: races to beat never touching', v => v.learns), row('   races to match a learner who was told', v => v.close),
                row('IS IT A RACE?  places won and lost, beginner', v => f1(v.kid.swaps)), row('   time with someone close, beginner', v => pct(v.kid.near)),
                row('   top speed, m/s', v => f1(v.top)),
            ]);
        },
        // one thing at a time: what the wrong answer costs
        toys() {
            const rows = Object.entries(LONE).map(([name, [item, ...wrong]]) => { const k = lone(item), run = past(k, 'look', 9.5); return [name, ...['never', 'tap', 'hold'].map(h => wrong.includes(h) ? f2(lost(k, h)) : h === 'never' && wrong[0] === 'tap' ? 'right' : '-'), f1(Math.max(...SPEEDS.map(v => past(k, 'look', v).top))), run.log.map(e => e.type).filter((e, i, a) => e !== 'finish' && a.indexOf(e) === i).join(' ')]; });
            const kinds = { 'never touches': () => coast, 'taps 4/s': s => taps(8, 7, s), 'taps 1/s': s => taps(30, 30, s * 4), 'a tap at everything': () => same(0.1), 'a hold at everything': () => same(9) };
            for (const p of Object.keys(PEOPLE)) kinds[p] = s => person(p, PARK, {}, s);
            const home = Object.entries(kinds).map(([n, make]) => { const rs = Array.from({ length: 16 }, (_, i) => solo(PARK, {}, make(i * 13 + 7))); return [n, f1(mean(rs.map(r => r.t))), ...['uppahs', 'brushes', 'dips', 'dumps', 'spins', 'flights', 'zooms', 'gifts', 'bells', 'tunes'].map(k => f1(mean(rs.map(r => r.r[k]))))]; });
            const line = timeline(PARK);
            return table(['Seconds lost at', 'never pressing', 'a tap', 'a hold', 'top speed', 'what a good run says'], rows) + '\n\n' + table(['The whole park, ' + Math.round(line.len) + ' m', 'time s', 'uppahs', 'heaps hit', 'swims', 'boughs', 'rolled up', 'big flights', 'strips', 'gifts', 'bells', 'whole trails'], home)
                + '\n\nWhat comes when, for a good rider (s): ' + line.list.map(t => f1(t.t) + ' ' + t.what).join(', ') + '\nThe longest time with nothing: ' + f1(line.gap) + ' s';
        },
        net() { const out = []; netChecks((name, v, note) => out.push((v ? 'PASS  ' : 'FAIL  ') + name + (note ? '  (' + note + ')' : ''))); return out.join('\n'); },
        checks() {
            const out = [], ok = (name, v, note) => out.push((v ? 'PASS  ' : 'FAIL  ') + name + (note ? '  (' + note + ')' : ''));
            for (const hill of HILLS) {
                const run = () => { const race = new Race({ hill, seed: 42 }), R = S.rng(9); let h = false; while (!race.over && race.tick < MAX) { if (R() < 0.05) h = !h; race.step(h); } return race; };
                const a = run(), b = run();
                ok(hill.name + ': same seed and inputs give the same race', a.riders.every((r, i) => r.done === b.riders[i].done));
                const again = new Race({ hill, seed: 42 }), play = S.replayer(a.edges);
                while (!again.over && again.tick < MAX) again.step(play(again.tick));
                ok(hill.name + ': a recorded input list replays exactly', a.riders.every((r, i) => r.done === again.riders[i].done), a.edges.length + ' edges');
                const fin = a.order(); ok(hill.name + ': the first one home comes first', fin.every((e, i) => !i || e.r.done >= fin[i - 1].r.done && e.place >= fin[i - 1].place), fin.map(e => e.place + ' ' + e.id).join(', '));
                let slowest = 99, waved = 0, leap = 0, heap = 0;    // whole races against someone who never touches: rivals wait, but keep moving
                for (let seed = 1; seed < 7; seed++) {
                    const race = new Race({ hill, seed, near: seed % 2 ? 'gigi' : 'papa' }), was = race.riders.map(() => null);
                    while (!race.over && race.tick < MAX) {
                        race.step(false);
                        race.riders.forEach((r, i) => { const v = r.air ? r.vx : r.v; if (!r.done) slowest = Math.min(slowest, v); if (was[i] && !r.air && !was[i].air && !r.done) leap = Math.max(leap, v - was[i].v); was[i] = { v, air: r.air }; });
                        const [p, , q2] = race.riders; waved += p.wave || q2.wave; heap += p.wave && q2.wave && Math.abs(p.x - q2.x) < 1.2;
                    }
                }
                ok(hill.name + ': rivals wait for a slow player, without stopping or leaping off again', waved > 60 && slowest > 2.5 && leap < 0.5, 'slowest ' + f1(slowest) + ' m/s, quickest change ' + f2(leap) + ' m/s in a tick, both in one spot ' + pct(heap / waved) + ' of the wait');
                for (const [n, ctl] of [['holding throughout', hold], ['never touching', coast], ['tapping every other tick', taps(1, 1)]]) {
                    const s = solo(hill, {}, ctl); ok(`${hill.name}: ${n} still finishes`, s.t < 90, f1(s.t) + ' s');
                }
                let lo = 99, hi = 0, bad = false; const c = makeCourse(hill, T0({}, hill));
                for (const ctl of [hold, coast, person('sharp', hill, {}, 1), planner(hill).ctl]) solo(hill, {}, ctl, { trace: r => { const v = r.air ? r.vx : r.v; lo = Math.min(lo, v); hi = Math.max(hi, v); if (!isFinite(r.x + r.y + v) || r.y < groundY(c, 'low', r.x) - 0.05) bad = true; } });
                ok(hill.name + ': nobody stops, runs away or sinks through the snow', !bad && lo > 1.5 && hi < 22, f1(lo) + ' to ' + f1(hi) + ' m/s');
                const d = dead(hill); ok(hill.name + ': a press lifts you from every spot, snow, ice or bridge, tap or hold', !d.bad.length, d.n + ' presses, ' + d.bad.length + ' that do nothing' + (d.bad.length ? ', first at ' + d.bad[0].join(' ') : ''));
                const flat = (from, press2) => { const T = T0(), r = Object.assign(makeRider('two', c, T, 1), { events: null }); let t = 0, down = 0; do { stepRider(r, t < 3 || press2(t, down), c, T); t++; if (!r.air) down = down || t; } while (t < 90 && (!down || t < down + 9)); return { hops: r.uppahs, down }; };
                const land = flat(1, () => false).down;
                ok(hill.name + ': a press just before landing hops again, one just after take-off does not', flat(1, t => t >= land - 5 && t < land - 2).hops === 2 && flat(1, t => t === 6).hops === 1);
                const h1 = solo(hill, {}, hold).r.uppahs; ok(hill.name + ': a finger left down hops about once a rise', h1 > c.crests.length * 0.6 && h1 <= c.crests.length + c.rises.high.length + 4, h1 + ' hops, ' + c.crests.length + ' rises');
                for (const b of c.bars) {
                    let clear = 0, n = 0;
                    for (let u = 0.3; u < 0.95; u += 0.05) for (const v of [5, 7, 9]) {
                        const x = b.crest.a + (b.crest.x - b.crest.a) * u, r = Object.assign(makeRider('bar', c, T0(), x), { v, events: null }); n++;
                        while (r.x < b.x + 0.5) stepRider(r, r.uppahs === 0 || r.air, c, T0());
                        clear += !r.brushes;
                    }
                    ok(`${hill.name}: a held press most of the way up clears the bar at ${Math.round(b.x)} m`, clear / n > 0.6, pct(clear / n) + ' of ' + n);
                }
                for (const f of c.forks) {
                    let hiT = 0, loT = 0;
                    for (const set of [1, 0]) solo(hill, {}, (r, T, cc) => S.wants(r, cc, T, { low: k => k.fork && !set }), { trace: r => { if (Math.abs(r.x - f.foot - 5) < 0.2) { if (r.route === 'high' || r.air && r.y > groundY(c, 'high', r.x)) hiT = set ? 1 : hiT; else loT = set ? loT : 1; } } });
                    ok(`${hill.name}: the bridge at ${Math.round(f.x0)} m can be reached, and so can the brook`, hiT && loT, 'bridge ' + hiT + ', brook ' + loT);
                    // throw riders up from the brook all along the bridge, softly and hard
                    let through = 0, tries = 0; const T = T0(), room = x => S.onDeck(c, x) ? S.groundY(c, 'high', x) - groundY(c, 'low', x) : 0;
                    for (let x = f.deck + 0.5; x < f.end; x += 0.5) for (const vy of [3, 6, 10, 15]) if (room(x) > 1.6) {
                        const r = Object.assign(makeRider('up', c, T, x), { air: true, vx: 9, vy }); tries++;
                        r.y += 0.1;
                        while (r.air && room(r.x) > 1.6) { stepRider(r, false, c, T); if (room(r.x) > 1.6 && r.y > S.groundY(c, 'high', r.x) - 0.5) { through++; break; } }
                    }
                    ok(`${hill.name}: nobody flies up through the bridge at ${Math.round(f.x0)} m`, tries > 0 && !through, tries + ' tries, ' + through + ' through');
                }
            }
            ok('LEVELS: a different one of the family on each', new Set(LEVELS.map(l => l.rival)).size === LEVELS.length, LEVELS.map(l => l.rival).join(', '));
            for (const hill of [...LEVELS, PARK]) {
                const T = T0({}, hill), c = makeCourse(hill, T), name = hill.id + ' ' + hill.name;
                const run = ctl => { const race = new Race({ hill, seed: 42 }); while (!race.over && race.tick < MAX) race.step(ctl(race.tick)); return race; };
                const R = S.rng(9); let h = false; const a = run(() => { if (R() < 0.05) h = !h; return h; }), b = run(S.replayer(a.edges));
                ok(name + ': a recorded input list replays exactly', a.over && a.riders.every((r, i) => r.done === b.riders[i].done));
                for (const [n, ctl] of [['holding throughout', hold], ['never touching', coast], ['tapping every other tick', taps(1, 1)]]) { const s = solo(hill, {}, ctl); ok(`${name}: ${n} still finishes`, s.t < 100, f1(s.t) + ' s'); }
                let hi = 0, bad = false, stood = 0, long = 0;
                for (const ctl of [hold, coast, taps(8, 7), taps(30, 30), same(0.1), same(9), person('sharp', hill, {}, 1), person('learner', hill, {}, 3), person('beginner', hill, {}, 2)]) { stood = 0; solo(hill, {}, ctl, { trace: r => { const v = r.air ? r.vx : r.v; hi = Math.max(hi, v); stood = v < 1.5 ? stood + 1 : 0; long = Math.max(long, stood); if (!isFinite(r.x + r.y + v) || r.y < groundY(c, 'low', r.x) - 0.05) bad = true; } }); }
                ok(name + ': nobody runs away, sinks through the snow or stands still for long', !bad && hi < 16.5 && long * DT < 1.6, 'top ' + f1(hi) + ' m/s, longest stop ' + f1(long * DT) + ' s');
                const t = p => mean(Array.from({ length: 16 }, (_, i) => solo(hill, {}, person(p, hill, {}, i * 13 + 7)).t)), order = ['sharp', 'learner', 'beginner'].map(t).concat(solo(hill, {}, coast).t);
                ok(name + ': better players are quicker, and anyone who tries beats never touching', order.every((v, i) => !i || v > order[i - 1]), order.map(f1).join(', '));
                // a hundred rhythms: any five of them can be 2 s off either way
                const drum = mean([4, 6, 8, 10, 14].flatMap(on => [5, 7, 10, 14].flatMap(off => [0, 3, 6, 9, 12].map(s => solo(hill, {}, taps(on, off, s)).t)))); ok(name + ': tapping away for the fun of it is no slower than never touching (2% at most), but slower than looking', drum < order[3] * 1.02 && drum > order[0] + 1, f1(drum) + ' against ' + f1(order[3]) + ' and ' + f1(order[0]) + ' s');
                let two = 0, none = 0, n = 0; for (let s = 1; s < 9; s++) { const r = solo(hill, {}, person('beginner', hill, {}, s)).r, hats = c.picks.filter(p => p.high && p.low).length, got = r.took.filter(w => w !== 'nog').length; n += hats; two += Math.max(0, got - hats); none += Math.max(0, hats - got); }
                ok(name + ': at a pair of hats you get exactly one', !two && !none, n + ' pairs');
            }
            toyChecks(ok); bagChecks(ok); skillChecks(ok); netChecks(ok, true);
            { // the two hats and the mug
                const hill = { items: [{ type: 'flat', L: 60 }], tune: TRIALS.a.tune, play: 'heaps' }, T = T0({}, hill), c = makeCourse(hill, T);
                const after = (o, press2) => { const r = Object.assign(makeRider('pw', c, T, 5), o); let n = 0; while (r.x < 40 && n++ < 900) { r.events.length = 0; stepRider(r, press2(n), c, T); } return n * DT; }, plain = after({}, coast), nog = after({ nog: T.nogT }, coast), wind = after({ wind: T.windT, hat: 'magic' }, coast), stuck = after({ pack: T.packT, hat: 'straw' }, coast), tapped = after({ pack: T.packT, hat: 'straw' }, n => n < 60 && n % 10 < 4);
                ok('POWER-UPS: wind beats egg nog beats nothing beats a snowman, and tapping gets you out sooner', wind < nog && nog < plain && plain < tapped && tapped < stuck, [wind, nog, plain, tapped, stuck].map(f1).join(', ') + ' s for 35 m');
            }
            for (const hill of Object.values(TRIALS)) {
                const T = T0({}, hill), c = makeCourse(hill, T), name = hill.name + ' ' + hill.id;
                const run = ctl => { const race = new Race({ hill, seed: 42 }); while (!race.over && race.tick < MAX) race.step(ctl(race.tick)); return race; };
                const R = S.rng(9); let h = false; const a = run(() => { if (R() < 0.05) h = !h; return h; }), b = run(S.replayer(a.edges));
                ok(name + ': a recorded input list replays exactly', a.over && a.riders.every((r, i) => r.done === b.riders[i].done));
                for (const [n, ctl] of [['holding throughout', hold], ['never touching', coast], ['tapping every other tick', taps(1, 1)]]) { const s = solo(hill, {}, ctl); ok(`${name}: ${n} still finishes`, s.t < 60, f1(s.t) + ' s'); }
                let lo = 99, hi = 0, bad = false;
                for (const ctl of [hold, coast, taps(8, 7), person('sharp', hill, {}, 1), person('beginner', hill, {}, 2)]) solo(hill, {}, ctl, { trace: r => { const v = r.air ? r.vx : r.v; lo = Math.min(lo, v); hi = Math.max(hi, v); if (!isFinite(r.x + r.y + v) || r.y < groundY(c, 'low', r.x) - 0.05) bad = true; } });
                ok(name + ': nobody stops, runs away or sinks through the snow', !bad && lo > 1.5 && hi < 16, f1(lo) + ' to ' + f1(hi) + ' m/s');
                const t = p => mean(Array.from({ length: 12 }, (_, i) => solo(hill, {}, person(p, hill, {}, i * 13 + 7)).t)), order = ['sharp', 'learner', 'beginner'].map(t).concat(solo(hill, {}, coast).t);
                ok(name + ': better players are quicker, and anyone who tries beats never touching', order.every((v, i) => !i || v > order[i - 1]), order.map(f1).join(', '));
                let shown = 0; for (let s = 1; s <= 10; s++) { const race = new Race({ hill, seed: s, near: s % 2 ? 'papa' : 'gigi' }), k = c.crests[0], seen = race.riders.map(() => 0); while (race.riders.some(r => r.x < k.x) && race.tick < 900) { race.step(false); race.riders.forEach((r, i) => { if (r.air && Math.abs(r.x - k.x) < 0.3) seen[i] = 1; }); } shown += seen[0] && !seen[2]; }
                ok(name + ': at the first rise the snowman shows how, and the other rival shows how not to', shown === 10, shown + ' of 10');
            }
            { // game A: how much room there is to get a heap right, sliding in at the speed most people have there
                const hill = TRIALS.a, T = T0({}, hill), c = makeCourse(hill, T);
                const room = (long, secs) => q(c.heaps.filter(h => h.long === long && h.i).map(h => { let n = 0; for (let x = h.a - 7; x < h.a; x += 0.05) { const r = Object.assign(makeRider('room', c, T, x), { v: 7, y: groundY(c, 'low', x), events: null }); let k = 0; do stepRider(r, k++ * DT < secs, c, T); while (r.air && k < 240); if (r.x >= h.b && !r.brushes) n++; } return n * 0.05 / 7; }), 0.5);
                const s = room(false, 0.1), l = room(true, 9), x = room(true, 0.1);
                ok('GAME A heaps: a tap has time to clear a short heap, a hold a long one, and a tap is not enough for a long one', s > 0.3 && l > 0.3 && x < 0.1, 'room ' + f2(s) + ' s, ' + f2(l) + ' s, ' + f2(x) + ' s');
            }
            { // game B: what holding is for. Down a hill, finger down or up
                const hill = TRIALS.b, T = T0({}, hill), c = makeCourse(hill, T), k = c.crests[1], go = held => { const r = Object.assign(makeRider('down', c, T, k.x), { v: 6, y: groundY(c, 'low', k.x), events: null, held }); let n = 0; while (r.x < k.end) { stepRider(r, held, c, T); n++; } return { t: n * DT, v: r.v }; }, d = go(true), u = go(false);
                ok('GAME B wings: holding down a hill is plainly faster', d.v > u.v + 1.5, f1(d.v) + ' against ' + f1(u.v) + ' m/s at the bottom');
            }
            return out.join('\n');
        },
    };
    const TITLES = { checks: 'Must hold', net: 'Several phones, one race', promises: 'What the six levels promise', levels: 'The six levels, raced', toys: 'The new things, one by one', score: 'Scorecard', players: 'Who is quick?', timing: 'What does a press do, and when?', learn: 'Can it be learned without being told?', family: 'Who wins a family race?', versus: "Today's game, A or B? (takes a minute or two)" };
    const api = { SECTIONS, TITLES, BANDS, PEOPLE, PARK, LONE, lone, past, lost, same, timeline, toyChecks, bagChecks, skillChecks, netChecks, phones, print, OLD, WANT, alone, KNOBS, PLACES, solo, card, raced, ride, ignore, traps, many, bench, RIDERS, THUMBS, search, planner, learner, person, pressAt, press, dead, style, mash, contrast, felt, wins, versus, hold, coast, taps, table };
    if (isNode) {
        module.exports = api;
        // everything, or only the sections named: node sim.js promises levels
        if (require.main === module && !mine) (async () => {
            const named = process.argv.slice(2).filter(k => TITLES[k]), lines = [];
            for (const k of named.length ? named : Object.keys(TITLES)) { const text = await SECTIONS[k](); lines.push(...text.split('\n')); console.log(`\n== ${TITLES[k]}\n${text}`); }
            const bad = lines.filter(l => l.startsWith('FAIL')), good = lines.filter(l => l.startsWith('PASS')).length;
            if (good + bad.length) console.log(`\n${good} of ${good + bad.length} checks pass${bad.length ? '. These do not:\n' + bad.join('\n') : ''}`);
            if (bad.length) process.exitCode = 1;
        })();
    } else root.SnowSim = api;
})(typeof self !== 'undefined' ? self : this);
