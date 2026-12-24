#!/usr/bin/env node
// The self-play loop for The Great Snow Race. It runs the game's own rules.js.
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
// Bots find exploits, dead stretches and dead choices. They can't tell you if a race is fun.
(function (root) {
    'use strict';
    const isNode = typeof module === 'object' && module.exports;
    if (isNode) require('./rivals.js');                     // the six levels are raced as they are played, with the director
    const S = isNode ? require('./rules.js') : root.SnowRules;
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
    // What there is to do on a hill, and when a good rider gets there. gap: the longest time with nothing at all, and where: when it starts
    function timeline(hill, tune) {
        const T = T0(tune, hill), c = makeCourse(hill, T), when = [0], KIND = { over: 'heap', down: 'strip', pick: 'treat' };
        solo(hill, tune, person('sharp', hill, tune, 3), { trace: r => { while (when.length <= r.x) when.push(r.tick * DT); } });
        const at = x => when[clamp(Math.round(x), 0, when.length - 1)];
        const list = [...c.things.map(t => ({ what: t.wet ? 'water' : t.bough ? 'bough' : KIND[t.kind] || t.kind, a: t.a, b: t.b })), ...c.trails.map(t => ({ what: t.kind + ' bells', a: t.a, b: t.b }))].filter(t => t.what !== 'arch').sort((m, n) => m.a - n.a).map(t => Object.assign(t, { t: at(t.a), end: at(t.b) }));
        let end = 0, gap = 0, where = 0; for (const t of list) { if (t.t - end > gap) { gap = t.t - end; where = end; } end = Math.max(end, t.end); }
        return { list, gap, where, t: when[when.length - 1], len: c.length };
    }

    // What must hold for all of that.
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
            ok('FORK: the high road (bells and a gift) and the low one (strip and bells) are both worth taking', Math.abs(high - brook) < 1, f2(high) + ' and ' + f2(brook) + ' s, with egg nog in the gift');
        }
        { // snowballs: what one costs, and that being in the air is all it takes
            const hill = { id: 'balls', items: [flat(200)], tail: 10, play: 'heaps', tune: LEVELS[0].tune, start: [3, 10, 0] };
            const go = (ball, hop) => { const race = new Race({ hill, seed: 3 }), p = race.player, seen = []; while (p.x < 90 && race.tick < 1500) { if (ball && race.tick === 60) race.riders[0].armed = true; const near = p.coming > 0 && p.coming < 0.2; race.step(hop && (near || p.air && p.held && p.coming > 0)); seen.push(...p.events.map(e => e.type)); } return { t: race.tick * DT, seen, v: p.v }; };
            const none = go(false, false), hit = go(true, false), dodged = go(true, true);
            ok('SNOWBALL: it costs a little, and a hop makes it miss', hit.seen.includes('splat') && dodged.seen.includes('dodge') && hit.t - none.t > 0.2 && hit.t - none.t < 1.5 && dodged.t < hit.t - 0.2, 'hit ' + f2(hit.t - none.t) + ' s, dodged ' + f2(dodged.t - none.t) + ' s');
            let n = 0, close = 99, last = 0, rough = 0, stop = 0, top = 0, same2 = true, thrown = 0;
            for (let seed = 1; seed <= 24; seed++) {
                const run = ctl => { const race = new Race({ hill: PARK, seed }); let at = -99, still = [0, 0, 0]; while (!race.over && race.tick < MAX) { race.step(ctl(race)); race.riders.forEach((r, i) => { const v = r.air ? r.vx : r.v; top = Math.max(top, v); still[i] = v < 1.5 && !r.done ? still[i] + 1 : 0; stop = Math.max(stop, still[i]); for (const e of r.events) { if (e.type === 'throw') thrown++; if (e.type === 'incoming' && i === 1) { n++; close = Math.min(close, race.tick * DT - at); at = race.tick * DT; if (!race.riders.some(q => q !== r && q.x < r.x)) last++; } if (e.type === 'splat' && r.swim) rough++; } }); } return race; };
                const bot = person(['beginner', 'learner', 'practised'][seed % 3], PARK, {}, seed), a = run(race => !race.player.done && bot(race.player, race.T)), play = S.replayer(a.edges), b = run(race => play(race.tick));
                same2 = same2 && a.over && a.riders.every((r, i) => r.done === b.riders[i].done && r.gifts === b.riders[i].gifts && r.splats === b.riders[i].splats && r.bells === b.riders[i].bells);
            }
            ok('SNOWBALLS: at most one in 12 s for the player, never while last, never in the water', n > 0 && close >= T0({}, PARK).peace && !last && !rough, thrown / 2 + ' thrown in 24 races, ' + n / 2 + ' at the player, closest ' + f1(close) + ' s');
            let m = 0, near2 = 99, bad = 0;
            for (let seed = 1; seed <= 12; seed++) {
                const race = new Race({ hill: PARK, seed }), bot = person(['beginner', 'learner', 'practised', 'sharp'][seed % 4], PARK, {}, seed); let at = -99;
                while (!race.player.done && race.tick < MAX) { if (race.tick % 30 === 0) race.riders[0].armed = race.riders[2].armed = true; race.step(bot(race.player, race.T)); const p = race.player; for (const e of p.events) if (e.type === 'incoming') { m++; near2 = Math.min(near2, race.tick * DT - at); at = race.tick * DT; bad += p.swim || p.roll > 0 || p.pack > 0 || !race.riders.some(q => q !== p && q.x < p.x) ? 1 : 0; } }
            }
            ok('SNOWBALLS: even if everybody else always has one ready, the player gets 12 s of peace', m > 12 && near2 >= T0({}, PARK).peace && !bad, m + ' at the player in 12 races, closest ' + f1(near2) + ' s');
            ok('PARK: whole races with gifts and snowballs replay exactly', same2);
            ok('PARK: nobody in a whole race goes faster than 16.5 m/s or stands still for long', top < 16.5 && stop * DT < 1.6, 'top ' + f1(top) + ' m/s, longest stop ' + f1(stop * DT) + ' s');
        }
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
            const race = new Race({ hill: PARK, seed: 2 }), bot = person('sharp', PARK, {}, 1); while (!race.player.done && race.tick < MAX) race.step(bot(race.player, race.T)); race.riders[0].armed = race.riders[2].armed = true; for (let k = 0; k < 400; k++) race.step(k % 30 < 5);
            ok('PARK: nothing chases a player who is home', race.balls.every(b => b.to !== 1) && isFinite(race.player.x + race.player.y));
        }
        { // a longer way down in the middle of a hill
            const T = T0({}, PARK), a = [flat(12), { L: 21, A: 1.5, heap: 'short' }], b = [{ type: 'creek', L: 22 }, { L: 24, A: 1.8, heap: 'long' }, flat(20)], one = makeCourse({ items: [...a, flat(24), ...b], play: 'heaps' }, T), two = makeCourse({ items: [...a, { type: 'drop', L: 24, A: 3 }, ...b], play: 'heaps' }, T), x = one.length - 5;
            const step = Math.max(...Array.from({ length: two.n - 1 }, (_, i) => Math.abs(two.low[i + 1] - two.low[i])));
            ok('DROP: a longer way down works in the middle of a hill, and what comes after lies that much lower', Math.abs(one.low[Math.round(x * 10)] - two.low[Math.round(x * 10)] - 3 * T.relief) < 0.01 && Math.abs(S.grade(two, x) - S.grade(one, x) + 3 * T.relief) < 0.01 && step < 0.2 && one.things.every((t, i) => t.a === two.things[i].a) && Math.abs(one.creeks[0].y - two.creeks[0].y - 3 * T.relief) < 0.01);
        }
        const line = timeline(PARK); ok('PARK: a good rider is never without something for more than 3 s', line.gap <= 3, 'longest ' + f1(line.gap) + ' s; ' + line.list.length + ' things in ' + f1(line.t) + ' s, ' + Math.round(line.len) + ' m');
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
                race.step(ctl(p, race.T, race.c));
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
    // The six levels: who wins, how long it takes, and what each of the family is like to race against.
    function level(hill, n) {
        n = n || 60;
        const kinds = { never: () => coast, taps: s => taps(8, 7, s % 15), hold: () => hold }, out = { id: hill.id, name: hill.name, rival: hill.rival, len: 0, who: {} };
        for (const p of Object.keys(PEOPLE)) kinds[p] = s => person(p, hill, {}, s);
        for (const k of Object.keys(kinds)) { const w = wins(hill, kinds[k], k === 'never' || k === 'hold' ? 20 : n, {}); out.who[k] = { t: w.t, first: w.place[0], last: w.place[2], near: w.near, swaps: w.swaps }; }
        const add = () => ({ t: 0, first: 0, hops: 0, air: 0, sunk: 0, magic: 0, straw: 0, nog: 0, top: 0 }), him = add(), snow = add();
        for (let i = 0; i < n; i++) { // against a learner, who is about as quick as a parent on the second go
            const race = new Race({ hill, seed: i * 7 + 1 }), ctl = person('learner', hill, {}, i * 13 + 7); out.len = race.c.length;
            const air = [0, 0, 0], top = [0, 0, 0];
            while (!race.over && race.tick < MAX) { race.step(!race.player.done && ctl(race.player, race.T)); race.riders.forEach((r, k) => { if (!r.done) { air[k] += r.air; top[k] = Math.max(top[k], r.air ? r.vx : r.v); } }); }
            const first = race.order()[0].id;
            [[him, 2], [snow, 0]].forEach(([o, k]) => { const r = race.riders[k]; o.t += r.done / n; o.first += (first === r.id) / n; o.hops += r.uppahs / n; o.air += air[k] * DT / r.done / n; o.sunk += r.brushes / n; o.top += top[k] / n; for (const w of r.took) o[w] += 1 / n; });
        }
        out.him = him; out.snow = snow;
        return out;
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

    const SECTIONS = {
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
                            race.step(ctl(p, race.T, race.c));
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
            ok('LEVELS: one for each of the family, each once', new Set(LEVELS.map(l => l.rival)).size === LEVELS.length, LEVELS.map(l => l.rival).join(', '));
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
                const drum = mean([0, 3, 6, 9, 12].map(s => solo(hill, {}, taps(8, 7, s)).t)); ok(name + ': tapping away for the fun of it is no slower than never touching, but slower than looking', drum < order[3] && drum > order[0] + 1, f1(drum) + ' against ' + f1(order[3]) + ' and ' + f1(order[0]) + ' s');
                let two = 0, none = 0, n = 0; for (let s = 1; s < 9; s++) { const r = solo(hill, {}, person('beginner', hill, {}, s)).r, hats = c.picks.filter(p => p.high && p.low).length, got = r.took.filter(w => w !== 'nog').length; n += hats; two += Math.max(0, got - hats); none += Math.max(0, hats - got); }
                ok(name + ': at a pair of hats you get exactly one', !two && !none, n + ' pairs');
            }
            toyChecks(ok);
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
    const TITLES = { checks: 'Must hold', toys: 'The new things, one by one', score: 'Scorecard', players: 'Who is quick?', timing: 'What does a press do, and when?', learn: 'Can it be learned without being told?', family: 'Who wins a family race?', versus: "Today's game, A or B? (takes a minute or two)" };
    const api = { SECTIONS, TITLES, BANDS, PEOPLE, PARK, LONE, lone, past, lost, same, timeline, toyChecks, KNOBS, PLACES, solo, card, level, search, planner, learner, person, pressAt, press, dead, style, mash, contrast, felt, wins, versus, hold, coast, taps, table };
    if (isNode) {
        module.exports = api;
        if (require.main === module) for (const k of Object.keys(TITLES)) console.log(`\n== ${TITLES[k]}\n${SECTIONS[k]()}`);
    } else root.SnowSim = api;
})(typeof self !== 'undefined' ? self : this);
