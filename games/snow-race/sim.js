#!/usr/bin/env node
// Headless balance sim for The Great Snow Race. It runs the game's own rules.js.
//
//   node games/snow-race/sim.js            in a terminal
//   games/snow-race/lab.html               the same report in a browser, no install
//
// Each section answers one question from docs/game-design/snow-race.md. Bots are not people:
// they find exploits and dead choices, they don't tell you whether a cue is clear or fun.
(function (root) {
    'use strict';
    const isNode = typeof module === 'object' && module.exports;
    const S = isNode ? require('./rules.js') : root.SnowRules;
    const { TUNE, HILLS, BODY, DT, makeCourse, makeRider, stepRider, makeBot, Race } = S;
    const T0 = o => Object.assign({}, TUNE, o || {});
    const MAX = 60 * 90;
    const f1 = v => v.toFixed(1), f2 = v => v.toFixed(2), pct = v => Math.round(v * 100) + '%';
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
    const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];

    // one rider alone on a hill
    function solo(hill, tune, ctl, o) {
        const T = T0(tune), c = makeCourse(hill, T), r = makeRider('solo', c, T, o && o.x0);
        if (o && o.v0) r.v = o.v0;
        const stop = (o && o.to) || c.length;
        let launches = 0;
        while (r.tick < MAX && r.x < stop) {
            r.events.length = 0;
            stepRider(r, ctl(r, T, c), c, T);
            launches += r.events.filter(e => e.type === 'launch').length;
            if (o && o.trace) o.trace(r);
        }
        return { t: r.tick * DT, r, launches, c };
    }
    const hold = () => true, coast = () => false;
    const taps = (on, off) => r => (r.tick % (on + off)) < on;
    // tucked everywhere; lets go `early` seconds before each lip in `ups` (others stay low)
    const planned = (ups, early, powder) => (r, T, c) => {
        if (r.air) return r.airT > 0.3;
        const v = Math.max(1, r.v);
        for (let i = 0; i < c.lips.length; i++) {
            const l = c.lips[i];
            if (!ups[i] || l.x === r.lastLip) continue;
            const e = Array.isArray(early) ? early[i] : early;
            const tt = (l.x - r.x) / v;
            if (tt <= e && tt > -0.4) return false;
        }
        if (powder !== false && c.zones.some(z => z.kind === 'powder' && r.x > z.a && r.x < z.b)) return false;
        return true;
    };
    // best route choice for each lip, by trying them all (2^lips)
    function best(hill, tune) {
        const n = makeCourse(hill, T0(tune)).lips.length;
        let top = null;
        for (let m = 0; m < (1 << n); m++) {
            const ups = Array.from({ length: n }, (_, i) => !!(m >> i & 1));
            const t = solo(hill, tune, planned(ups, 0.03)).t;
            if (!top || t < top.t) top = { t, ups };
        }
        return top;
    }
    const table = (head, rows) => {
        const w = head.map((h, i) => Math.max(h.length, ...rows.map(r => String(r[i]).length)));
        const line = r => r.map((c, i) => i ? String(c).padStart(w[i]) : String(c).padEnd(w[i])).join('   ');
        return [line(head), w.map(n => '-'.repeat(n)).join('   '), ...rows.map(line)].join('\n');
    };

    // the draft as written: plain snow in the dips, and a flight drags like a tuck
    const DRAFT = { drift: false, kAir: TUNE.kTuck };
    const crestHill = { id: 'one', name: 'one crest', length: 60, items: [{ type: 'crest', x: 20 }] };
    const forkHill = o => ({ id: 'fork', name: 'one fork', length: 80, items: [Object.assign({ type: 'fork', x: 20, len: 34 }, o)] });

    const SECTIONS = {
        // Does flying beat sliding if the physics are left honest?
        flight() {
            const rows = [];
            for (const [name, hill, to] of [['dip', crestHill, 45], ['fork', forkHill(), 62], ['fork over ice', forkHill({ ice: true }), 62]]) {
                for (const [how, tune] of [
                    ['honest: no spring, same gravity', { drift: false, popMin: 0, popMax: 0, gAir: TUNE.g, kAir: TUNE.kTuck }],
                    ['the draft: modest spring', DRAFT],
                    ['draft + 10% push', Object.assign({}, DRAFT, { boost: 0.1 })],
                    ['draft + 20% push', Object.assign({}, DRAFT, { boost: 0.2 })],
                    ['this build: fast air, drift or ice below', {}],
                ]) {
                    const o = { x0: 8, v0: 8, to };
                    const lo = solo(hill, tune, hold, o), hi = solo(hill, tune, planned([true], 0.03), o);
                    rows.push([name, how, f2(lo.t), f2(hi.t), (lo.t - hi.t >= 0 ? '+' : '') + f2((lo.t - hi.t) * hi.r.v / BODY)]);
                }
            }
            return table(['Same entry speed (8 m/s)', 'rule', 'stay low s', 'fly s', 'flying gains, body lengths'], rows);
        },
        // Who wins with which habit?
        habits() {
            const rows = [];
            for (const [tag, tune] of [['draft rules', Object.assign({ powder: false }, DRAFT)], ['+ drifts', { powder: false }], ['+ drifts, patches', {}]]) for (const hill of HILLS) {
                const b = best(hill, tune);
                const list = [
                    ['never touch', coast], ['always hold', hold], ['tap 4/s', taps(8, 7)], ['tap 1/s', taps(38, 22)],
                    ['fly every lip', planned(b.ups.map(() => true), 0.03)],
                    ['best choices', planned(b.ups, 0.03)],
                ];
                for (const [name, ctl] of list) {
                    const a = solo(hill, tune, ctl);
                    rows.push([hill.name + ', ' + tag, name, f1(a.t), '+' + f2(a.t - b.t), f1((a.t - b.t) * a.r.v / BODY), a.launches, a.r.brushes]);
                }
                rows.push(['', '  (fly at: ' + b.ups.map(u => u ? 'Y' : 'n').join('') + ')', '', '', '', '', '']);
            }
            return table(['Hill', 'Player', 'time s', 'behind best', 'lengths', 'hops', 'brushes'], rows);
        },
        // What does the release window feel like under each launch rule?
        release() {
            const offs = [1.2, 0.8, 0.6, 0.4, 0.2, 0.1, 0.03, -0.05, -0.1, -0.2];
            const at = (rule, e) => {
                const o = { x0: 4, v0: 8, to: 44 };
                const lo = solo(crestHill, { rule }, hold, o), a = solo(crestHill, { rule }, planned([true], e), o);
                return [a.launches ? 'flies' : 'slides', (lo.t - a.t) * lo.r.v / BODY];
            };
            const rows = offs.map(e => {
                const a = at('window', e), b = at('spring', e);
                return [e >= 0 ? f2(e) + ' s before lip' : f2(-e) + ' s after lip', a[0], f2(a[1]), b[0], f2(b[1])];
            });
            for (const rule of ['window', 'spring']) {
                const o = { x0: 4, v0: 8, to: 44 }, lo = solo(crestHill, { rule }, hold, o), n = solo(crestHill, { rule }, coast, o);
                const i = rule === 'window' ? 1 : 3;
                rows[offs.length] = rows[offs.length] || ['never touched', '', '', '', ''];
                rows[offs.length][i] = n.launches ? 'flies' : 'slides';
                rows[offs.length][i + 1] = f2((lo.t - n.t) * lo.r.v / BODY);
            }
            return table(['Let go', 'window rule', 'gain', 'spring rule', 'gain (lengths vs holding)'], rows);
        },
        // Is the fork a decision, or a sign to read?
        fork() {
            const rows = [];
            for (const v0 of [4.5, 5.5, 6.5, 7.5, 8.5]) {
                const one = o => {
                    const h = forkHill(o), run = { x0: 14, v0, to: 58 };
                    const lo = solo(h, {}, hold, run), hi = solo(h, {}, planned([true], 0.03), run);
                    const route = { hit: false };
                    solo(h, {}, planned([true], 0.03), Object.assign({ trace: r => { if (r.route === 'high') route.hit = true; } }, run));
                    return [(lo.t - hi.t) * 7.5 / BODY, route.hit];
                };
                const a = one({}), b = one({ ice: true }), l = one({ ice: true, limb: true });
                rows.push([f1(v0) + ' m/s at the ramp', (a[1] ? 'shelf ' : 'short ') + f2(a[0]), (b[1] ? 'shelf ' : 'short ') + f2(b[0]), (l[1] ? 'shelf ' : 'short ') + f2(l[0])]);
            }
            return table(['Flying vs staying low (lengths)', 'clear, snow below', 'clear, ice below', 'limb above, ice below'], rows);
        },
        // Does an early mistake decide the race?
        mistake() {
            const flat = { id: 'flat', name: 'flat', length: 200, items: [] };
            const base = [], hit = [];
            solo(flat, {}, hold, { v0: 8, trace: r => base.push([r.x, r.tick * DT]) });
            let done = false;
            solo(flat, {}, r => { if (!done && r.x > 20) { r.v *= TUNE.brush; done = true; } return true; }, { v0: 8, trace: r => hit.push([r.x, r.tick * DT]) });
            const when = (a, x) => a.find(p => p[0] >= x)[1];
            const rows = [25, 40, 60, 90, 130, 190].map(x => [x - 20 + ' m after the brush', f2(when(hit, x) - when(base, x)), f2((when(hit, x) - when(base, x)) * 8 / BODY)]);
            return table(['One brush, then ride clean', 'seconds lost', 'lengths lost'], rows);
        },
        // How long can the player see something coming?
        sight() {
            const rows = [];
            const draw = 36 * 0.88;  // art px per metre at a lip, as game.js draws it
            for (const [name, w, h, dpr] of [['iPhone SE, Safari bars', 667, 325, 2], ['iPhone 15, Safari bars', 734, 343, 3], ['iPhone 15, full screen', 852, 393, 3], ['Mockup framing (rider = 20% of width)', 0, 0]]) {
                for (const v of [6, 8, 9]) {
                    let ahead;
                    if (w) ahead = w * dpr / Math.max(1, Math.round(Math.min(h * dpr / 300, w * dpr / 380))) * 0.67 / draw; // art px wide, as resize() picks them
                    else ahead = BODY / 0.2 * 0.67;
                    rows.push([name, v + ' m/s', f1(ahead), f2(ahead / v), f2((ahead - 3.4) / v)]);
                }
            }
            return table(['Screen', 'speed', 'metres ahead', 'see a bar for s', 'see lip AND limb for s'], rows) + `\n(world drawn at ${f1(draw)} art px per metre at a lip, Ansel at 33% of the width, 3.4 m from lip to limb)`;
        },
        // A child who never holds: does the race leave them behind?
        family(n = 60) {
            const rows = [];
            for (const [rule, base] of [['draft rules', Object.assign({ powder: false }, DRAFT)], ['this build', {}]]) for (const wait of rule === 'this build' ? [false, true] : [false]) for (const hill of HILLS) {
                const c = makeCourse(hill, T0());
                const kids = [
                    ['never touches', () => coast], ['always holds', () => hold], ['taps 1/s', () => taps(38, 22)],
                    ['learner (250 ms)', s => makeBot({ fixed: 1, sigma: 0.25, rest: 0.45, high: (l, R) => R() < 0.6 }, c, s)],
                    ['practised (90 ms)', s => makeBot({ fixed: 1, sigma: 0.09, rest: 0.08, high: (l, R) => !l.ice || R() < 0.2 }, c, s)],
                    ['sharp (40 ms)', s => makeBot({ fixed: 1, sigma: 0.04 }, c, s)],
                ];
                for (const [name, make] of kids) {
                    const place = [0, 0, 0], gaps = [];
                    for (let i = 0; i < n; i++) {
                        const race = new Race({ hill, seed: i + 1, near: i % 2 ? 'gigi' : 'papa', tune: Object.assign({ wait }, base) });
                        const ctl = make(i * 13 + 7);
                        const p = race.player, others = race.riders.filter(r => r !== p);
                        let gap = null;                 // at the moment the first rider crosses the line
                        while (!p.done && race.tick < MAX) {
                            race.step(ctl(p, race.T, race.c));
                            if (gap === null && race.riders.some(r => r.done)) gap = Math.max(...others.map(r => r.x)) - p.x;
                        }
                        gaps.push(gap / BODY);
                        place[race.order().find(o => o.r === p).place - 1]++;
                    }
                    rows.push([hill.name + ', ' + rule, wait ? 'yes' : 'no', name, pct(place[0] / n), pct(place[1] / n), pct(place[2] / n), f1(q(gaps, 0.5)), f1(q(gaps, 0.9))]);
                }
            }
            return table(['Hill', 'rivals wait', 'Player', '1st', '2nd', '3rd', 'rival ahead by, lengths (median)', 'worst 10%'], rows);
        },
        // Things that must simply be true.
        checks() {
            const out = [];
            const ok = (name, v, note) => out.push((v ? 'PASS  ' : 'FAIL  ') + name + (note ? '  (' + note + ')' : ''));
            for (const hill of HILLS) {
                const run = () => {
                    const race = new Race({ hill, seed: 42 }), R = S.rng(9);
                    let h = false;
                    while (!race.over && race.tick < MAX) { if (R() < 0.05) h = !h; race.step(h); }
                    return race;
                };
                const a = run(), b = run();
                ok(hill.name + ': same seed and inputs give the same race', a.riders.every((r, i) => r.done === b.riders[i].done));
                const again = new Race({ hill, seed: 42 }), play = S.replayer(a.edges);
                while (!again.over && again.tick < MAX) again.step(play(again.tick));
                ok(hill.name + ': a recorded input list replays exactly', a.player.done === again.player.done, a.edges.length + ' edges');
                for (const [n, ctl] of [['holding throughout', hold], ['never touching', coast], ['tapping every other tick', taps(1, 1)]]) {
                    const s = solo(hill, {}, ctl);
                    ok(`${hill.name}: ${n} still finishes`, s.r.x >= s.c.length, f1(s.t) + ' s');
                    ok(`${hill.name}: ${n} launches at most once per lip`, s.launches <= s.c.lips.length, s.launches + ' of ' + s.c.lips.length);
                }
            }
            // all eight high/low combinations through each fork, starting level
            const brook = HILLS[1], cc = makeCourse(brook, T0());
            for (const lip of cc.lips.filter(l => l.fork)) {
                const res = [];
                for (let m = 0; m < 8; m++) {
                    const T = T0(), rs = [0, 1, 2].map(i => { const r = makeRider(i, cc, T, lip.x - 10); r.v = 7.5 + i * 0.1; return r; });
                    const i0 = cc.lips.indexOf(lip);
                    let ticks = 0;
                    while (rs.some(r => r.x < lip.end + 4) && ticks++ < MAX) rs.forEach((r, i) => stepRider(r, planned(cc.lips.map((_, k) => k === i0 && !!(m >> i & 1)), 0.03)(r, T, cc), cc, T));
                    res.push(rs.every(r => r.route === 'low' && !r.air && isFinite(r.x) && isFinite(r.y)));
                }
                ok(`Fork at ${lip.x} m: all 8 high/low combinations rejoin the hill`, res.every(Boolean));
            }
            const lims = [];
            for (const hill of HILLS) for (const ctl of [hold, coast, planned([1, 1, 1, 1], 0.03)]) solo(hill, {}, ctl, { trace: r => lims.push(r.air ? r.vx : r.v) });
            ok('Nobody stops and nobody runs away', Math.min(...lims) > 1.7 && Math.max(...lims) < 12, f1(Math.min(...lims)) + ' to ' + f1(Math.max(...lims)) + ' m/s');
            return out.join('\n');
        },
    };
    const TITLES = {
        checks: 'Must hold', flight: 'Does flying beat sliding?', habits: 'Which habit wins?', release: 'How forgiving is letting go?',
        fork: 'Is the fork a decision?', mistake: 'Does one mistake decide the race?', sight: 'How early can you see it?', family: 'Who wins a family race?',
    };
    const api = { SECTIONS, TITLES, solo, best, planned, hold, coast, taps };
    if (isNode) {
        module.exports = api;
        if (require.main === module) for (const k of Object.keys(TITLES)) console.log(`\n== ${TITLES[k]}\n${SECTIONS[k]()}`);
    } else root.SnowSim = api;
})(typeof self !== 'undefined' ? self : this);
