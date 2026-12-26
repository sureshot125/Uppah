// The two dogs: a black and white one with big ears and a green collar, and a tan one with long ears, a red scarf and an underbite. Looks and sounds only.
//
//   1 BACK YARD    they sit by the track and say hello
//   2 PEPPERMINT PIG FARM   they race you past the cows
//   3 WRONG HAT    they have got hold of two hats, and each has the other's size
//   4 MOOSE LAKE   felt antlers. Nobody is fooled
//   5 SNORE HILL   the tan one is asleep in his bed, and the other one minds him
//   6 HOME TIME    they run home with you
//   and at every finish both of them wait at the flag, again each time round.
// Both can race as well (Charlie and Coco): whoever does is not here at the same time, and the other one is by himself.
//
// They come last of all, when everything else has its place (places_people.js hands on the list), and take snow that nobody needs: nothing makes room for
// them, and if there is none on a hill of another length they are only at the finish. One turn at a time, like everybody (places.js). They answer no uppah.
(function (root) {
    'use strict';
    const P = root.SnowPlaces; if (!P || !P.snow) return;
    const PX = 29, SKEW = 0.32, LAP = 2 * 512 / PX, Z = -4.45, at = o => o.x - o.z * SKEW, NEXT = 1.5;      // NEXT: metres from the one to the other
    const woof = (s, t) => { s.note(250, t, 0.13, 0.05, 'sawtooth', [370, 165], 0.012); s.note(230, t + 0.22, 0.16, 0.05, 'sawtooth', [340, 145], 0.012); };
    const yip = (s, t) => { s.note(620, t, 0.08, 0.034, 'sawtooth', [930, 560], 0.01); s.note(660, t + 0.15, 0.1, 0.034, 'sawtooth', [990, 520], 0.01); };
    const shade = (s, X, y, half) => { const c = s.L.css.shadow; s.rect(X - half + 5, y - 2, half * 2 - 10, 5, c); s.rect(X - half, y - 1, half * 2, 3, c); };
    const LIT = { lit: true }, FLIP = { lit: true, flip: true }, beat = (s, n) => s.calm ? 1 : 1 + (Math.floor(s.t * n) & 1), said = (s, o, from) => o.k && s.up > from && s.up < from + 0.6;
    const here = (s, who) => !s.race.ids.includes(who === 'hda' ? 'charlie' : 'coco');       // not in the race today
    const then = s => s.W < s.H ? 0.32 : 0.62;      // when the second one answers: sooner on an upright phone, where they are past so quickly

    // One of them, sitting. who: 'hda' the black and white one, 'hdb' the tan one. t: seconds since he began to be pleased, below 0 not yet
    function sits(s, who, X, y, t, flip, wears) {
        const o = flip ? FLIP : LIT; shade(s, X, y, 21);
        s.put(who + (t < 0 ? '_sit' : (t < 1.7 ? '_wag' : '_joy') + beat(s, t < 1.7 ? 8 : 4)), X, y, o); if (wears) s.put(wears, X, y, o);
    }
    const bark = s => { const a = here(s, 'hda'); if (a) woof(s, 0.06); if (here(s, 'hdb')) yip(s, a ? then(s) : 0.06); };
    // Both, side by side, their tails on the outside; as bright at night as those who race. If somebody else has his turn just then they are pleased all the same, and only say nothing.
    // more: { hats: what each of them wears; finish: here they see you from further off }
    const pair = (x, more) => Object.assign({ x: x + Z * SKEW, z: Z, wide: 3.8, half: 56, rank: 3, k: 0, kind: 'dogs', hop(s, o) { o.k++; bark(s); },
        draw(s, o) {
            const xa = o.x - NEXT / 2, xb = o.x + NEXT / 2, A = s.X(xa, Z), ya = Math.round(s.Y(xa, Z)), B = s.X(xb, Z), yb = Math.round(s.Y(xb, Z)) + 1, w = o.hats || [], high = w.length ? 14 : 0;
            if (!o.k && at(o) - s.px < (o.finish ? 12 : 7)) o.glad = true;
            const up = o.glad ? 2 : o.k ? s.up : -1, a = here(s, 'hda'), b = here(s, 'hdb'); if (a) sits(s, 'hda', A, ya, up, false, w[0]); if (b) sits(s, 'hdb', B, yb, o.glad || !o.k || !a ? up : up - 0.5, true, w[1]);
            if (b && said(s, o, a ? then(s) : 0.02)) { if (B > 16) s.say('YIP!', B + 8, yb - 48 - high); } else if (a && said(s, o, 0.02)) s.say('WOOF!', A + 8, ya - 60 - high * 0.4);
        } }, more);
    // The bed. He opens his eyes for you, once, and is asleep again before you are past
    const bed = x => ({ x: x + Z * SKEW, z: Z, wide: 5.4, half: 78, rank: 3, k: 0, kind: 'dogs', hop(s, o) { o.k++; yip(s, 0.3); },
        draw(s, o) {
            const xa = o.x - 1.9, xb = o.x + 0.75, A = s.X(xa, Z), ya = Math.round(s.Y(xa, Z)), B = s.X(xb, Z), yb = Math.round(s.Y(xb, Z)) + 1, awake = o.k && s.up > 0.15 && s.up < 1.9;
            shade(s, B, yb, 40); s.put(awake ? 'hdb_bed2' : 'hdb_bed1', B, yb, LIT); if (here(s, 'hda')) sits(s, 'hda', A, ya, o.k ? s.up : -1);
            if (!awake) s.put('sleepz1', B + 14, yb - 46 - (s.calm ? 0 : Math.round((s.t * 0.7 % 1) * 8))); else if (said(s, o, 0.3)) s.say('YIP!', B - 2, yb - 50);
        } });
    // They come from behind, run along beside you for a while, over the heaps as they come, and are off ahead. The tan one has the shorter legs, and has to take twice as many steps.
    // Their turn is over when they have barked (lasts): the cows and the first of the two houses with lights, which they run past, have theirs all the same
    const run = (a, b) => ({ x: a, z: -4.2, from: a, to: b, again: 1e9, rank: 3, lasts: 0.05, k: 0, kind: 'dogs', hop(s, o) { o.k++; bark(s); },
        draw(s, o) {
            const t = (s.px - o.from) / (o.to - o.from), q = 0.55 * 12, side = 4.6 + 1.6 * Math.sin((clamp(t, 0.2, 0.75) - 0.2) * 12), ahead = t < 0.2 ? s.lerp(-9, 4.6, s.smooth(t / 0.2)) : t < 0.75 ? side : s.lerp(4.6 + 1.6 * Math.sin(q), 33, (t - 0.75) / 0.25);
            const one = (who, x, pace) => {
                const X = s.X(x, o.z), y = Math.round(s.Y(x, o.z)), h = s.c.heaps.find(p => x > p.a - 1.2 && x < p.b + 1.2), u = h ? (x - h.a + 1.2) / (h.b - h.a + 2.4) : 0, j = Math.round(4 * u * (1 - u) * 22), f = Math.floor(s.t * pace) & 1;
                shade(s, X, y, 24); s.put(who + (j || !f ? '_run1' : '_run2'), X, y - j - (f ? 0 : 1), LIT);
                if (!j) for (let i = 1; i < 4; i++) s.rect(X - 30 - i * 8, y - (i * 5 + f * 3) % 6, 3, 2, '#fff');
                return [X, y - j];
            };
            const a = here(s, 'hda'), [B, yb] = here(s, 'hdb') ? one('hdb', s.px + ahead - 3.5 - 0.5 * Math.sin(s.t * 2.3), 13) : [], [A, ya] = a ? one('hda', s.px + ahead, 8) : [];
            if (yb !== undefined && said(s, o, a ? then(s) : 0.02)) s.say('YIP!', B + 32, yb - 46); else if (a && said(s, o, 0.02)) s.say('WOOF!', A + 34, ya - 58);
        } });
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    // ── where ──
    // The free place nearest to `want` that is `wide` metres long, or none within 60 metres. no: what is taken, from the left to the right
    function spot(no, want, wide, end) {
        let to = 14, best = null; const h = wide / 2;
        for (const [a, b] of no.concat([[end, end]])) { if (a - to >= wide) { const x = clamp(want, to + h, a - h); if (best === null || Math.abs(x - want) < Math.abs(best - want)) best = x; } to = Math.max(to, b); }
        return best !== null && Math.abs(best - want) < 60 ? best : null;
    }
    // The stretch for a run: no brook, ramp, bough or fork in it, nobody's face (they run before the crowd's feet), and nobody else who runs
    function stretch(list, c, want, least = 34) {
        const no = [[0, 18], [c.length - 6, c.length + 99]], add = (a, b) => no.push([a, b]); c.creeks.forEach(q => add(q.a - 1, q.b + 2.4)); c.boughs.forEach(q => add(q.x - 2.4, q.x + 4.2)); c.ramps.forEach(q => add(q.a - 1, q.x + 2.7)); c.forks.forEach(q => add(q.x0 - 1, q.end + 3));
        for (const o of list) if (o.who && o.crew) add(at(o) - 1, at(o) + 1); else if (o.from !== undefined && o.z > -5 && o.z < -4 && o.to - o.from < 500) add(o.from - 12, o.to + 32);
        no.sort((a, b) => a[0] - b[0]); let to = 0, best = null, most = -1e9;
        for (const [a, b] of no) { const long = a - to - 43; if (long >= least) { const l = Math.min(long, 66), from = clamp(want - l / 2, to + 10, a - 33 - l), v = l - Math.abs(from + l / 2 - want) * 0.3; if (v > most) { most = v; best = [from, from + l]; } } to = Math.max(to, b); }
        return best;
    }
    const WHERE = { // how far down the hill, and what
        1: [0.33, 4.4, x => pair(x)], 2: [0.56], 3: [0.24, 4.4, x => pair(x, { hats: ['hda_straw', 'hdb_top'] })], 4: [0.371, 4.4, x => pair(x, { hats: ['hda_moose', 'hdb_moose'] })], 5: [0.445, 6, bed], 6: [0.78] };
    function dogs(level, list, c, s, far) {
        if (!here(s, 'hda') && !here(s, 'hdb')) return [];
        const out = [], L = c.length, [part, wide, make] = WHERE[level] === WHERE[5] && !here(s, 'hdb') ? [WHERE[5][0], 4.4, x => pair(x)] : WHERE[level], no = P.snow(list, c, 0.2, s).concat(c.heaps.map(q => [q.a - 2.6, q.b + 2.6])).sort((a, b) => a[0] - b[0]);      // and no heap before them
        if (make) { const x = spot(no, part * L, wide, L - 40);
            if (x !== null) out.push(make(x)); } else { const near = r => r && Math.abs((r[0] + r[1]) / 2 - part * L) < 150, r = [34, 27].map(n => stretch(list, c, part * L, n)).find(near); if (r) out.push(run(...r)); }       // a short run there rather than a long one somewhere else
        // At the flag, where there is always room. In the back yard the blue dog has that place already: there they sit a little before him, where the last heap doesn't hide them, and later beside the little tree
        for (let k = 0, x = L - 0.25; x < far; x += LAP, k++) { const X = level > 1 ? x : k ? L + 22.7 + (k - 1) * LAP : spot(no, L - 4.7, 4, L - 1); if (X !== null) out.push(pair(X, { finish: true, rank: 2 })); }
        return out;
    }
    for (const n in P.LEVELS) if (WHERE[n]) {
        const L = P.LEVELS[n], crowd = L.people;
        L.people = (list, c, s, far) => { const out = crowd ? crowd(list, c, s, far) : []; try { return out.concat(dogs(+n, list.concat(out), c, s, far)); } catch (e) { console.error(e); return out; } };
    }
})(typeof self !== 'undefined' ? self : this);
