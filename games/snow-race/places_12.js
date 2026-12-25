// What stands along hills 1 and 2. places.js says how this works.
//   1 BACK YARD: long johns on the line that kick, the dog who would like them, hens, a cat on the trampoline, gnomes, carrots that go down
//     instead of up, breakfast in the kitchen window. At the line the dog is wearing them. And twice three wooden nutcrackers.
//   2 MOO HILL: cows along the fence that hop with all four feet and moo down the row, a mill whose wheel tips out ducks, a barn full of
//     surprises, and a moon that grows until there are cows jumping over it.
(function (root) {
    'use strict';
    const P = root.SnowPlaces, PX = 29, TALL = 26.7, none = () => {};      // pixels to a metre, along and up
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;

    // ── where things go. Everything is laid out along the course there is, so a longer or shorter hill still has it all ──────────
    let rng = null;
    const low = (c, x) => root.SnowRules.groundY(c, 'low', Math.max(0, x));
    const third = (c, n, k) => { const p = ((root.SnowRules.LEVELS[n - 1] || {}).parts || [])[k]; return (p ? p.from : k / 3) * c.length; };
    // Where the course asks for an uppah: a step before a heap, a ramp or a brook, under a mug or a gift, where bells hang in an arch, and when a
    // snowball is coming. Where it asks for none for a long while there is one of the big ones all the same, and it does something by itself.
    function hops(c, a, b) {
        const ask = [...c.heaps.map(q => q.a - 1.2), ...c.ramps.map(q => q.x - 0.8), ...c.picks.map(q => q.x - 1.6), ...c.gifts.map(q => q.x - 2.8), ...c.rollers.map(q => q.a + 3.5), ...c.creeks.map(q => q.a - 2.4),
            ...(c.things || []).filter(q => q.kind === 'arch').map(q => q.a)].filter(x => x > a && x < b).sort((p, q) => p - q), out = [];
        let last = a - 8;
        for (const x of ask.concat(b + 8)) {
            const n = x - last > 40 ? Math.ceil((x - last) / 27) : 1; for (let i = 1; i < n; i++) out.push(last + (x - last) * i / n);
            if (x < b && x - last > 9) { out.push(x); last = x; } else if (n > 1) last = x;
        }
        return out.filter(x => x > a && x < b);
    }
    // What is shut: the brooks with their mills, and the ramps
    const shut = c => c.creeks.map(q => c.ramps.some(m => m.x > q.a - 9 && m.x < q.a + 1) ? [q.a - 2, q.b + 5] : [q.a - 5, q.b + 2]).concat(c.ramps.map(m => [m.a - 1, m.x + 2]));
    // The flattest free place near x, where no heap hides it
    function free(c, x, wide, taken) {
        let best = null, least = 1e9; const h = wide / 2;
        for (let d = -2; d <= 2.5; d += 0.5) {
            const at = x + d; if (at < h || taken.some(q => at + h > q[0] + 0.01 && at - h < q[1] - 0.01)) continue;
            const v = Math.abs(low(c, at + h) - low(c, at - h)) + (c.heaps.some(q => at + h > q.a - 1.5 && at - h < q.b) ? 0.25 : 0) + Math.abs(d) * 0.12;
            if (v < least) { least = v; best = at; }
        }
        return best;
    }
    const put = (c, x, make, wide, taken) => { const at = free(c, x, wide, taken); if (at === null) return []; taken.push([at - wide / 2, at + wide / 2]); return [make(at)].flat(); };
    // The big ones first, so many metres past each of those spots, where he sees all of it over his own nose. list: for each spot [[make, wide, metres past it] ...]
    const stand = (c, spots, list, taken) => spots.map((x, i) => list[i % list.length].map(([make, wide, ahead]) => put(c, x + ahead, make, wide, taken)).flat()).flat();
    // and then the small things between them, in turn, in groups with gaps, never evenly, and none more often than it is funny. list: [make, wide, how many of them]
    function dress(c, a, b, list, taken) {
        const out = [], free = [], left = list.map(q => q.slice()); let x = a;
        for (const q of taken.concat([[b, b + 99]]).filter(q => q[1] > a).sort((p, q) => p[0] - q[0])) { if (Math.min(q[0], b) - x > 2.4) free.push([x, Math.min(q[0], b) - x]); x = Math.max(x, q[1]); }
        let wide = free.reduce((v, q) => v + q[1], 0);
        for (const [from, room] of free) {
            const some = [], full = clamp(left.reduce((v, q) => v + q[1] * q[2], 0) / wide, 0.1, 0.84); let need = 0; wide -= room;      // as full as there are things for, so that the last stretch gets its share too
            for (let tries = 0; tries < left.length; tries++) { const it = left[0]; if (it[2] > 0 && it[1] < room - need - 0.2 && (!some.length || need + it[1] * 0.5 < room * full)) { some.push(it); need += it[1]; it[2]--; tries = -1; } left.push(left.shift()); }
            const gaps = some.map(() => 0.3 + rng() * rng() * 2).concat(0.4), sum = gaps.reduce((v, g) => v + g, 0); let at = from;
            some.forEach((it, i) => { at += (room - need) * gaps[i] / sum; out.push(...[it[0](at + it[1] / 2)].flat()); at += it[1]; });
        }
        return out;
    }

    // ── what all of them share ───────────────────────────────────────────────────────────────────────────────────────────────
    // Whose voice is heard. At most two at an uppah, and only of those really in the picture: first the big ones (rank 2), then whoever is nearest the middle.
    let cast = [], voices = [], turn = -1, burst = 0;      // burst: the tick at which the shed blew open
    const span = q => q.half || q.wide * PX / 2;
    const seen = (s, q) => { if (q.from !== undefined) return s.px > q.from && s.px < q.to; const X = s.X(q.x, q.z), h = span(q), need = Math.min(40, h); return X + h > need && X - h < s.W - (s.W > s.H ? need : 0); };      // upright he sees less far, and it will be there in a moment
    function choose(s) {
        const off = q => q.from !== undefined ? 0 : Math.abs(s.X(q.x, q.z) - s.W * 0.55), all = cast.filter(q => q.sound && seen(s, q)).sort((p, q) => (q.rank || 1) - (p.rank || 1) || off(p) - off(q));
        return all.length ? [all[0], all.find(q => q !== all[0] && !(q.moo && all[0].moo))] : all;
    }
    // Everybody has a number, along the hill, among those of his kind (nth), and knows if he is the last: so a joke goes on from one to the next, and has an end
    function number(out) {
        const many = {}, some = out.filter(o => o.kind && !o.loop).sort((p, q) => p.x - q.x);
        some.forEach(o => { o.nth = many[o.kind] = many[o.kind] === undefined ? 0 : many[o.kind] + 1; }); some.forEach(o => { o.last = o.nth > 0 && o.nth === many[o.kind]; });
        out.forEach((o, i) => { o.id = i; }); cast = out; turn = -1; burst = 0;
        return out;
    }
    // o: x, z, wide, draw and whatever it needs. k: how many uppahs it has seen, and only what is in the picture counts; sound(s, at, o)
    const place = o => Object.assign({ k: 0, beat: 0, nth: 0, hop(s, q) {
        if (turn !== s.n) { turn = s.n; voices = choose(s); }
        if (!seen(s, q)) return;
        q.k++; const i = voices.findIndex(v => v && v.id === q.id); if (i >= 0) q.sound(s, 0.2 + 0.36 * i, q);      // after his own voice, and never on top of one another
    } }, o);
    const way = { flip: false, high: undefined, lit: false };
    const show = (s, name, x, y, flip, lit) => { way.flip = !!flip; way.lit = !!lit; way.high = undefined; return s.put(name, x, y, way); };
    function rise(s, name, x, y, r, flip) { // he comes up from behind something: as much of him as is out shows above y
        const all = s.size(name).ay + 1, out = Math.round(all * clamp(r, 0, 1)); if (out < 1) return;
        way.flip = !!flip; way.lit = false; way.high = out; s.put(name, x, y + all - out, way);
    }
    const pop = (s, beat, stay) => { const t = s.up - beat; return t <= 0 ? 0 : t < 0.12 ? t / 0.12 : t < stay ? 1 : Math.max(0, 1 - (t - stay) / 0.22); };      // up at once, stays a while, down again
    const arc = (s, beat, secs) => { const t = (s.up - beat) / secs; return t > 0 && t < 1 ? 4 * t * (1 - t) : 0; };       // one jump, 0 .. 1 .. 0
    // Nobody has jumped for a while: then one of them does a small thing by himself, without a sound. 0 .. 1 .. 0
    const alone = (s, q, secs) => { if (s.calm || s.up < 2.4) return 0; const t = (s.t + q.x * 0.37) % 2.4 / secs; return t < 1 ? clamp(Math.sin(t * Math.PI) * 1.7, 0, 1) * clamp((s.up - 2.4) * 5, 0, 1) : 0; };
    // The bank slopes and a house doesn't: it stands at foot(), so deep that it hardly sticks out on the low side
    const foot = (s, x, z, half) => Math.round(Math.max(s.Y(x, z), Math.max(s.Y(x - half / PX, z), s.Y(x + half / PX, z)) - 7));
    // and bed() heaps snow against it, in the colour the bank has there; past both ends the heap runs out into the bank
    function bed(s, x, z, half, y) {
        const X = s.X(x, z), css = s.L.css, slope = s.race.T.slope * 0.6;
        for (let d = -half - 18; d < half + 18; d += 6) {
            const wx = x + (d + 3) / PX, g = Math.round(s.Y(wx, z)), out = clamp((Math.abs(d + 3) - half) / 18, 0, 1), n = (d * 7 + 903) % 4, high = g < y - 2, lit = low(s.c, wx + 0.3) - low(s.c, wx - 0.3) + slope < 0.03;
            const top = Math.round(lerp((high ? g - 1 : y - 3) - n * 0.7, g, out * out * (3 - 2 * out))), end = out ? g + 2 : Math.max(g, y) + 2 + (n & 1); if (end - top < 2) continue;      // up on the bank it only just laps against the wall
            s.rect(X + d, top, 6, end - top, lit ? css.bankHi : css.bankLo); s.rect(X + d, top, 6, 2, lit ? css.hi : css.bankHi); if (end - top > 7) s.rect(X + d + n, top + 4 + n, 4, 1, lit ? css.bankLo : css.bankHi);
        }
    }
    function dent(s, X, y, half, up) { // the snow it stood in stays where it is when it jumps
        const css = s.L.css; if (up) { s.rect(X - half + 4, y - 4, half * 2 - 8, 3, css.shadow); return; }
        s.rect(X - half, y - 1, half * 2, 3, css.bankHi); s.rect(X - half + 3, y - 3, half * 2 - 6, 3, css.hi); s.rect(X - half + 4, y + 2, half * 2 - 8, 1, css.bankLo);
    }
    function bits(s, x, y, t, n, seed) { // crumbs of snow thrown off by something that jumped
        if (t <= 0 || t > 0.6 || s.calm) return;
        for (let i = 0; i < n; i++) {
            const a = (i * 0.618 + seed * 0.37) % 1, b = (i * 0.414 + seed * 0.73) % 1, X = x + (a - 0.5) * 120 * t, Y = y - (30 + 60 * b) * t + 150 * t * t, r = t < 0.4 ? 3 : 2;
            s.rect(X, Y + 1, r, r, '#9eb4eb'); s.rect(X, Y, r, r - 1, '#fff');
        }
    }
    function smoke(s, x, y, seed) { // from a chimney, and a fat ring of it at every uppah
        for (let i = 0; i < 4; i++) { const t = s.calm ? i / 4 : (s.t * 0.28 + i / 4 + seed) % 1, r = 2 + Math.round(t * 3), X = Math.round(x + t * 9 + (s.calm ? 0 : Math.sin(t * 6 + seed) * 2)), Y = Math.round(y - 3 - t * 24); s.disc(X - 1, Y + 1, r, '#cfdcfa'); s.disc(X, Y, r - (r > 3 ? 1 : 0), '#fff'); }
        const t = s.up / 0.9; if (t < 1) { const r = Math.round(3 + t * 6), Y = Math.round(y - 6 - t * 26); s.rect(x - r, Y, r * 2, 2, '#fff'); s.rect(x - r - 2, Y + 2, 3, 3, '#fff'); s.rect(x + r - 1, Y + 2, 3, 3, '#fff'); s.rect(x - r, Y + 5, r * 2, 2, '#cfdcfa'); }
    }
    const shade = (s, X, y, half) => { const c = s.L.css.shadow; s.rect(X - half + 5, y - 2, half * 2 - 10, 5, c); s.rect(X - half, y - 1, half * 2, 3, c); };      // where he will come down again
    const bare = (x, z, wide) => ({ x: x + (-8 - z) * 0.32, z: -8, wide, draw: none });      // no tree behind it either

    // Something small. up: how high it hops with you; half: how much snow is heaped along its foot; lip: or only a little in front of it, which stays
    const thing = (name, dx, z, o) => x => place(Object.assign({ x: x + dx, z, wide: 1.2, draw(s, q) {
        const X = s.X(q.x, z), y = foot(s, q.x, z, q.half0 || 0), j = q.up ? Math.round(arc(s, Math.min(0.09, Math.abs(q.x - s.px) * 0.01) + (q.late || 0), 0.36) * q.up) : 0;
        if (j) { if (q.lip) dent(s, X, y, q.lip, true); else shade(s, X, y, 9); } show(s, name, X, y - j, q.flip); if (q.half0) bed(s, q.x, z, q.half0, y); if (q.lip) dent(s, X, y, q.lip);
    } }, o));
    const group = (...made) => x => made.map(m => m(x)).flat();
    // A fence is a sort of xylophone: one piece after the other hops up, away from you. name, how many metres, where
    const tune = (s, at) => { s.note(784, at, 0.16, 0.05, 'triangle'); s.note(1047, at + 0.16, 0.2, 0.05, 'triangle'); };
    const fence = (name, n, dx, z) => group(...Array.from({ length: n }, (_, i) => thing(name, dx - 0.5 + i, z, { wide: 1.2, half0: 15, up: 7, late: i * 0.045, sound: i ? undefined : tune })));

    // ═══ 1. BACK YARD ════════════════════════════════════════════════════════════════════════════════════════════════════════
    // The washing line. what: [picture, how far along it 0..1]. Long johns kick; the smallest pair goes right round the line once it has got the idea
    function line(what, long, more) {
        return x => {
            const list = what.map(([pic, at], i) => ({ pic, at, i })), z = -4.6;
            return [bare(x, z, long + 2), place(Object.assign({ kind: 'line', rank: 2, x, z, wide: long + 1.4, half: long * 14.5 + 8, sound(s, at) { s.note(560, at, 0.1, 0.05, 'triangle', 380, 0.008); s.note(700, at + 0.16, 0.1, 0.05, 'triangle', 480, 0.008); },
                draw(s, q) {
                    const xa = s.X(q.x - long / 2, z), xb = s.X(q.x + long / 2, z), ya = s.Y(q.x - long / 2, z), yb = s.Y(q.x + long / 2, z), w = xb - xa, tug = Math.round(s.wave(null, 0.5) * 2), itch = alone(s, q, 0.5);
                    if (q.under) q.under(s, q, lerp(xa, xb, q.sits), lerp(ya, yb, q.sits));
                    show(s, 'post', xa, ya); show(s, 'post', xb, yb);
                    const Y = t => lerp(ya, yb, t) - 73 + 5 * Math.sin(Math.PI * t);
                    for (let d = 0; d < w; d += 4) s.rect(xa + d, Y(d / w), 4, 1, '#4e4a62');
                    for (const o of list) {
                        const X = Math.round(lerp(xa, xb, o.at)), y = Math.round(Y(o.at)) + tug, beat = o.i * 0.07, t = s.up - beat;
                        if (o.pic === 'peg') { s.rect(X - 14, y - 3, 3, 8, '#7a4e2e'); s.rect(X + 12, y - 3, 3, 8, '#7a4e2e'); continue; }
                        if (o.pic === 'towel') { show(s, 'towel', X, y); continue; }
                        if (o.pic === 'sock') { show(s, 'sock' + (t > 0 && t < 0.5 ? 1 + (Math.floor(t * 10) + o.i & 1) : 0), X, y); continue; }
                        if (o.pic === 'johnsc' && q.k && s.n > 3 && s.n % 2 === 0 && t > 0 && t < 0.62) { show(s, 'johnsround' + clamp(1 + Math.floor(t / 0.62 * 7), 1, 7), X, y); continue; }
                        const kicks = s.n > 5 ? 2 : 1, u = t / (0.42 * kicks), f = t > 0 && u < 1 ? Math.min(3, Math.ceil(Math.abs(Math.sin(u * Math.PI * kicks)) * 3.4)) : itch && o.i === (q.id + Math.floor(s.t / 2.4)) % list.length ? Math.ceil(itch * 1.6) : 0;      // later on they kick twice
                        show(s, o.pic + f, X, y); if (f) bits(s, X, y + 58, t, 5, o.i);
                    }
                    if (q.under && s.up > 0.05 && s.up < 0.7 && q.k) s.say('WOOF', lerp(xa, xb, q.sits) + 17, lerp(ya, yb, q.sits) - leap(s, q) - 38);      // in front of the line, or it goes through what he says
                } }, more))];
        };
    }
    // He sits under it and looks up at the red ones
    const leap = (s, q) => Math.round(arc(s, 0.02, 0.42) * (10 + 4 * Math.min(4, q.k)));
    const longing = { sits: 0.2, under(s, q, X, y) { const j = leap(s, q); if (j) shade(s, X, y, 13); show(s, j ? 'dogsithop' : 'dogsit', X, y - j); }, sound(s, at) { woof(s, at); } };
    const woof = (s, at) => { s.note(300, at, 0.14, 0.05, 'sawtooth', [430, 190], 0.015); s.note(270, at + 0.24, 0.17, 0.05, 'sawtooth', [390, 160], 0.015); };

    // The house is asleep. Every uppah opens a shutter, and there is somebody behind each; at the next house they are up already, and the last to come is the cat
    const house = x => {
        const z = -5.6, at = [-52, -12, 54];
        return [bare(x, z, 7), place({ kind: 'house', rank: 2, x, z, wide: 6.4, half: 80, sound(s, t) { s.note(190, t, 0.08, 0.07, 'square', 120); s.note(700, t + 0.17, 0.16, 0.03, 'sine', 900, 0.02); },
            draw(s, q) {
                const X = s.X(q.x, z), base = foot(s, q.x, z, 76), y = base - 9, n = q.nth + q.k, nod = alone(s, q, 0.6); smoke(s, X + 41, y - 98, 0.2); show(s, 'house', X, y);
                for (let i = 0; i < 3; i++) {
                    if (n > i) { const bob = Math.round(Math.max(arc(s, i * 0.05, 0.3) * 4, i === q.id % 3 ? nod * 3 : 0)); rise(s, 'peep' + (i + 1), X + at[i], y - 14, q.k && n === i + 1 ? pop(s, 0.05, 99) : 1); if (bob) rise(s, 'peep' + (i + 1), X + at[i], y - 14 - bob, 1); }
                    show(s, n > i ? 'open' : 'shut', X + at[i], y - 13);
                }
                if (n > 3) rise(s, 'peep4', X, y - 66 - Math.round(Math.max(arc(s, 0.1, 0.4) * 4, nod * 3)), q.k && n === 4 ? pop(s, 0.05, 99) : 1);
                bed(s, q.x, z, 78, base);
            } })];
    };

    // The dog at home. First he looks out at the door; then he comes out at the top, with the roof on his head; and at the last one somebody else has moved in
    const kennel = x => {
        const z = -4.5, how = q => q.last ? 'gone' : q.nth < 2 ? 'door' : 'roof';
        return [bare(x, z, 3), place({ kind: 'kennel', rank: 2, x, z, wide: 3, half: 34, sound(s, at, q) { if (how(q) === 'gone') s.note(900, at, 0.12, 0.028, 'sine', 1300, 0.015); else woof(s, at); },
            draw(s, q) {
                const X = s.X(q.x, z), y = foot(s, q.x, z, 28), r = q.k || s.up < 0.7 ? pop(s, 0, 0.7) : 0, h = how(q), look = r ? 0 : alone(s, q, 0.9), dark = s.calm ? 1 : (s.t * 0.7 + q.x) % 1;
                show(s, 'bowl', X + 46, Math.round(s.Y(q.x + 1.6, z)) - Math.round(arc(s, 0.06, 0.34) * 9));
                if (h === 'roof') {
                    const up = Math.round(Math.max(r * 30, look * 9));
                    if (r) rise(s, 'dogpop', X, y - 33, r); else if (look) rise(s, 'doghead', X, y - 33, look * 0.4); show(s, 'dogbox', X, y); show(s, 'lid', X, y - 36 - up);
                } else show(s, 'doghouse', X, y);
                if (r < 0.2 && !look && dark < 0.92) { const c = h === 'gone' ? '#f8a27f' : '#fff'; s.rect(X - 5, y - 17, 3, 3, c); s.rect(X + 3, y - 17, 3, 3, c); }      // two eyes in the dark
                if (h !== 'roof') { if (r) rise(s, h === 'gone' ? 'bunny' + (s.up < 0.3 ? 2 : 1) : 'dogpop', X, y - 3 - Math.round(r * 5), r); else if (look) rise(s, h === 'gone' ? 'bunny1' : 'doghead', X, y - 4, look * 0.9); }
                show(s, 'doorsnow', X, y + 2); bits(s, X, y - 6, s.up, 6, 3);
                if (h !== 'gone' && r > 0.9) s.say('WOOF', X + 27, y - (h === 'roof' ? 62 : 36));
                bed(s, q.x, z, 28, y + 3);
            } })];
    };

    // The vegetable patch: at every uppah one more carrot goes DOWN, and up comes whoever has it. At the next one the first of them are there already
    const patch = x => {
        const z = -4.5, at = [-3, 15, 33];
        return place({ kind: 'patch', x, z, wide: 5, half: 70, sound(s, t) { s.note(900, t, 0.14, 0.035, 'sine', 320, 0.01); s.note(500, t + 0.2, 0.12, 0.035, 'sine', 900, 0.01); },
            draw(s, q) {
                const X = s.X(q.x, z), n = q.nth + q.k, twitch = Math.round(alone(s, q, 0.4) * 4); for (let i = 0; i < 4; i++) show(s, 'patch' + (i + 1), X - 49 + i * 33, Math.round(s.Y(q.x + (i - 1.5) * 33 / PX, z)) + 2);      // in four pieces, that it lies along the hill
                at.forEach((d, i) => {
                    const y = Math.round(s.Y(q.x + d / PX, z)) + 2;
                    if (n <= i) { rise(s, 'carrot', X + d, y - 1 - (i & 1) * 2, 0.92 - (i === n ? twitch * 0.06 : 0)); return; }
                    const now = q.k && n === i + 1, t = s.up, down = now ? clamp(t / 0.18, 0, 1) : 1, up = now ? clamp((t - 0.24) / 0.14, 0, 1) : 1, j = Math.round(arc(s, i * 0.06, 0.34) * 10);
                    s.rect(X + d - 9, y - 5, 19, 3, '#5c70b2'); s.rect(X + d - 6, y - 6, 13, 1, '#5c70b2');
                    if (down < 1) rise(s, 'carrot', X + d, y - 3, 1 - down);
                    if (up) rise(s, !now && j ? 'bunny2' : 'bunny1', X + d, y - 3 - (now ? 0 : j), up);
                });
            } });
    };

    // The cat sleeps on the trampoline, whatever happens; higher every time, until she does wake up
    const bounce = x => {
        const z = -4.5;
        return place({ kind: 'bounce', x, z, wide: 3.4, half: 44, sound(s, at) { s.note(200, at, 0.28, 0.06, 'triangle', 640, 0.01); },
            draw(s, q) {
                const X = s.X(q.x, z), y = foot(s, q.x, z, 36), n = Math.max(q.k, Math.min(6, s.n >> 1), q.nth * 2), high = 22 + 9 * Math.min(6, n), secs = 0.62 + 0.04 * Math.min(6, n), a = q.k ? arc(s, 0.03, secs) : 0, dip = q.k && (s.up < 0.05 || s.up > secs && s.up < secs + 0.12);
                show(s, 'tramp' + (dip ? 2 : a && s.up < 0.2 ? 3 : 1), X, y);
                const Y = y - 24 + (dip ? 4 : 0) - Math.round(a * high), wide = high > 48 && a > 0.55;
                show(s, wide ? 'cat' + (2 + (Math.floor(s.up * 12) & 1)) : 'cat1', X, Y); bed(s, q.x, z, 38, y);
            } });
    };

    // An egg for every uppah. The heap beside the nest is as big as you have been good
    const PILE = [[0, 0], [9, 0], [18, 0], [27, 0], [36, 0], [4, -6], [13, -6], [22, -6], [31, -6], [9, -12], [18, -12], [27, -12], [13, -18], [22, -18], [18, -24]];
    const hens = x => {
        const z = -4.5;
        return [bare(x, z, 3), place({ kind: 'hens', x, z, wide: 3.6, half: 46, sound(s, at) { s.note(520, at, 0.08, 0.03, 'square', 700, 0.01); s.note(760, at + 0.16, 0.14, 0.035, 'sine', 380, 0.01); },
            draw(s, q) {
                const X = s.X(q.x, z), y = foot(s, q.x - 0.5, z, 14), n = Math.min(PILE.length, Math.max(q.k, s.n >> 1)), j = Math.round(arc(s, 0, 0.4) * 17), t = q.k ? clamp((s.up - 0.08) / 0.3, 0, 1) : 1;
                show(s, 'nest', X - 14, y); show(s, j ? 'hen2' : 'hen1', X - 16, y - 18 - j - Math.round(alone(s, q, 0.4) * 2));
                for (let i = 0; i < n; i++) {
                    const [a, b] = PILE[i], own = i === n - 1 && t < 1, ex = X + 16 + a, ey = Math.round(s.Y(q.x + 1.2, z)) + b;
                    if (q.last && i % 3 === 0 && q.k && !own) show(s, 'chick', ex, ey - Math.round(arc(s, i * 0.02, 0.3) * 7)); else show(s, 'egg', own ? lerp(X - 10, ex, t) : ex, own ? lerp(y - 22, ey, t) - Math.sin(t * Math.PI) * 16 : ey);
                }
            } })];
    };

    // Three red hats in the snow, and two eyes under each. Up they come, one after the other
    const gnomes = x => {
        const z = -4.4;
        return place({ kind: 'gnomes', x, z, wide: 3.4, half: 46, sound(s, at) { [392, 494].forEach((f, i) => s.note(f, at + i * 0.17, 0.18, 0.07, 'triangle')); },
            draw(s, q) {
                for (let i = 0; i < 3; i++) {
                    const gx = q.x + (i - 1) * 1.15, X = s.X(gx, z), y = Math.round(s.Y(gx, z)) + (i === 1 ? 4 : 0), t = s.up - i * 0.08, a = q.k ? arc(s, i * 0.08, 0.6) : 0, all = s.size('gnomehop').ay + 1;
                    if (a > 0.05) { const out = 22 + a * 46; if (out < all) rise(s, 'gnomehop', X, y, out / all); else show(s, 'gnomehop', X, y - Math.round(out - all)); bits(s, X, y - 4, t, 5, i); }
                    else {
                        rise(s, 'gnome', X, y, 0.8); const whole = s.size('gnome').ay + 1, eye = y + whole - Math.round(whole * 0.8) - 21;
                        if (!s.calm && (s.t * 0.4 + i * 0.3 + q.x) % 1 < 0.07) for (const d of [-5, 3]) { s.rect(X + d, eye, 3, 1, '#fbd3ae'); s.rect(X + d, eye + 1, 3, 1, '#e39a78'); }      // he blinks
                    }
                    s.rect(X - 14, y - 3, 28, 5, s.L.css.bankHi); s.rect(X - 11, y - 5, 22, 3, s.L.css.hi);
                }
            } });
    };

    // Robins: one more of them at every uppah, and they all go up together
    const SEATS = [[-12, -36], [12, -36], [0, -63], [-24, 0], [22, 0], [30, 0], [-32, 0]];
    const robins = x => {
        const z = -4.8;
        return [bare(x, z, 2), place({ kind: 'robins', x, z, wide: 2, half: 34, sound(s, at) { s.note(1500, at, 0.09, 0.03, 'sine', 2100, 0.01); s.note(1700, at + 0.16, 0.1, 0.03, 'sine', 2300, 0.01); },
            draw(s, q) {
                const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)); show(s, 'birdhouse', X, y);
                for (let i = 0; i < Math.min(SEATS.length, 2 + q.nth + q.k); i++) { const [a, b] = SEATS[i], j = Math.max(arc(s, i * 0.03, 0.7), i === 1 ? alone(s, q, 0.5) * 0.3 : 0), side = a < 0 ? -1 : 1; show(s, j ? 'robin2' : 'robin1', X + a + side * j * 9, y + b - Math.round(j * (22 + i * 3)), side < 0); }
            } })];
    };
    // Somebody has gone to sleep in the clean washing: the cat; the cat, with a sock for a nightcap; and then, because it is so warm, the dog
    const napper = x => { const z = -4.5; return place({ kind: 'napper', x, z, wide: 2.2, sound(s, at, q) { if (q.nth > 1) woof(s, at); else s.note(700, at, 0.42, 0.028, 'triangle', [1050, 980, 640], 0.06); }, draw(s, q) {
        const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)), j = q.k ? arc(s, 0.02, 0.5) : 0, h = Math.round(j * (18 + 5 * Math.min(6, q.k + q.nth))), nap = alone(s, q, 0.8);
        if (q.nth > 1) { show(s, j ? 'dogpop' : 'doghead', X, y - 11 - h - Math.round(nap * 4)); if (j) show(s, 'cat3', X + 26, y - 16 - h); } else show(s, j ? 'cat3' : q.nth ? 'cat4' : 'cat1', X, y - 12 - h);
        show(s, 'basket', X, y); if (j) show(s, 'sock1', X + 14 + Math.round(j * 10), y - 30 - Math.round(j * 26));
    } }); };
    // A swing, and a bear who would like it higher. h is how far out, and it comes to rest by itself
    const swing = x => { const z = -4.6; return place({ kind: 'swing', x, z, wide: 2.6, half: 40, sound(s, at) { s.note(620, at, 0.16, 0.035, 'triangle', 760, 0.04); s.note(560, at + 0.18, 0.16, 0.035, 'triangle', 700, 0.04); }, draw(s, q) {
        const X = s.X(q.x, z), y = foot(s, q.x, z, 27), t = s.up, out = q.k && t < 3 ? Math.sin(t * 5.2) * Math.min(1.25, 0.62 + 0.16 * (q.k + q.nth)) * Math.max(0, 1 - t / 3) : 0, h = s.calm ? out * 0.4 : out + Math.sin(s.t * 2) * 0.06;
        const sx = X + Math.round(Math.sin(h) * 46), sy = y - 66 + Math.round(Math.cos(h) * 46); show(s, 'swing', X, y);
        for (let i = 1; i < 12; i++) { const u = i / 12; s.rect(lerp(X, sx - 11, u), lerp(y - 65, sy, u), 2, 4, '#4e4a62'); s.rect(lerp(X, sx + 11, u), lerp(y - 65, sy, u), 2, 4, '#4e4a62'); }
        show(s, Math.abs(out) > 0.2 ? 'teddy2' : 'teddy1', sx, sy); if (q.nth > 1) show(s, out ? 'hen2' : 'hen1', sx, sy - 34 - Math.round(arc(s, 0, 0.4) * 12));
    } }); };
    const mail = (dx, z) => x => place({ x: x + dx, z, wide: 1.4, draw(s, q) { const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)); show(s, 'mailbox', X, y); show(s, 'mailflag', X + 15, y - 24 - Math.round(pop(s, 0.05, 0.4) * 12)); } });      // the flag goes up

    // Breakfast. Every uppah somebody lifts a mug to you, and one more sits down to the table; at the next window they are there already
    const kitchen = x => {
        const z = -5.4, who = ['nan', 'pop', 'kid'], at = [-24, 5, 29];
        return [bare(x, z, 6), place({ kind: 'kitchen', rank: 2, x, z, wide: 5.6, half: 70, sound(s, t) { s.note(1180, t, 0.16, 0.04, 'sine'); s.note(1480, t + 0.16, 0.2, 0.035, 'sine'); },
            draw(s, q) {
                const X = s.X(q.x, z), base = foot(s, q.x, z, 68), y = base - 9, n = Math.min(3, q.nth + q.k), hello = alone(s, q, 1);
                show(s, 'chimney', X - 40, y - 82); smoke(s, X - 40, y - 111, 0.6); show(s, 'kitchen', X, y);
                if (!n && hello) rise(s, 'nan', X + at[0], y - 14, hello * 0.7);      // nobody up yet? she has heard something
                for (let i = 0; i < n; i++) {
                    const r = q.k && i === q.nth + q.k - 1 ? pop(s, 0, 99) : 1, a = Math.max(q.k ? pop(s, i * 0.09, 0.7) : 0, i ? 0 : hello), sway = a > 0.9 && !s.calm ? Math.round(Math.sin(s.t * 14 + i)) : 0;
                    rise(s, who[i], X + at[i], y - 17 + 3, r);
                    if (r > 0.6) rise(s, 'mug' + (i + 1), X + at[i] + 11 + sway, y - 15, 0.62 + 0.38 * a);
                }
                show(s, 'kitchenfront', X, y); bed(s, q.x, z, 70, base);
            } })];
    };

    // The shed. Its roof carries on where the ramp leaves off, so you jump off it; and out of the door, ahead of you, flies everything that was in it
    const LOOT = [['pot', 9.5, 0.7, 62], ['mallet', 12, 0.78, 70], ['hen2', 14.5, 0.9, 84]];      // what, how far, how long in the air, how high
    function loot(m, i) {
        const [name, far, secs, high] = LOOT[i];
        return place({ x: m.x + far, z: -5.6, wide: 2, draw(s, q) {
            const t = burst ? (s.race.tick - burst) / 60 - 0.04 - i * 0.13 : -1; if (t < 0) return;
            const u = Math.min(1, t / secs), X = lerp(s.X(m.x - 1.6, -4.6), s.X(q.x, q.z), u), ground = Math.round(s.Y(q.x, q.z)), y = lerp(s.Y(m.x - 1.6, -4.6) - 18, ground, u) - 4 * u * (1 - u) * high, down = t - secs, j = u < 1 ? 0 : Math.round(arc(s, i * 0.06, 0.36) * 10);
            if (u < 1) { show(s, name, X, y); return; }
            if (j) shade(s, X, ground, 10);
            if (i === 0) { if (down > 0.3) rise(s, 'flower', X, ground - j - 15, clamp((down - 0.3) * 5, 0, 1)); show(s, 'pot', X, ground - j); }      // it lands the right way up, and then it comes into flower
            else if (i === 1) show(s, 'mallet', X, ground - j); else { if (down > 0.45) show(s, 'egg', X - 17, ground); show(s, down < 0.45 || j ? 'hen2' : 'hen1', X, ground - j); }      // and she, for the shock, lays an egg
            dent(s, X, ground, i ? 9 : 11); if (down < 0.6) bits(s, X, ground - 4, down, 7, i);
        } });
    }
    function shed(m, c) {
        const z = -4.35, x = m.x - 0.3;
        return [bare(x - 2, z, 6), place({ x, z, wide: 1, rank: 2, half: 90, sound(s, at) { s.note(240, at, 0.09, 0.08, 'square', 160); s.whoosh(500, 1500, 0.4, 0.25, at + 0.03); },
            draw(s, q) {
                const X = s.X(q.x, z), y = Math.round(s.Y(q.x - 1, z)) + 3, t = burst ? (s.race.tick - burst) / 60 : -1, walk = s.calm ? 0.4 : Math.abs((s.t * 0.16 + q.x) % 2 - 1);
                show(s, 'shed', X, y); if (q.k && !burst && s.px > m.x - 9) burst = s.race.tick;
                if (t >= 0) { show(s, 'sheddoor2', X, y); bits(s, X - 62, y - 14, t, 9, 2); } else show(s, 'sheddoor', X - (s.up < 0.4 && s.n ? Math.round(s.wave(null, 0.12)) : 0), y);
                if (t < 0.3) { const h = Math.round(arc(s, 0, 0.45) * 15), hx = lerp(-100, -30, walk); show(s, h ? 'hen2' : 'hen1', X + hx, y - 78 + Math.round((-hx - 9) * 0.361) - h, !s.calm && (s.t * 0.16 + q.x) % 2 < 1); }      // she walks up and down the roof until it goes off
                bed(s, q.x - 2, z, 60, y);
            } }), loot(m, 0), loot(m, 1), loot(m, 2),
        // and its wall on the near side, under the edge of the ramp
        place({ x: m.x, z: 3.72, near: true, draw(s, q) {
            const p = s.on(m.x, 3.72), base = low(c, m.x), a = m.a - 0.9, long = m.x - a;
            for (let d = 0; d < long * PX; d += 6) {
                const wx = a + d / PX, X = p.x - Math.round(long * PX) + d, t = d / (long * PX), y = p.y + Math.round((base - low(c, wx)) * TALL), h = Math.round(4 + 22 * t);
                s.rect(X, y + 1, 6, h + 1, s.INK); s.rect(X + 1, y + 3, 5, h - 2, d % 12 ? '#7a4e2e' : '#a87446'); s.rect(X, y + 1, 6, 2, d % 18 < 9 ? '#f68c28' : '#fff');
                s.rect(X, y + h - 1, 6, 5, s.L.css.bankHi); s.rect(X, y + h - 2 - d % 4, 6, 2, s.L.css.hi);
            }
        } })];
    }
    // He has got them. He runs along beside you for a while, the whole suit flying over his back, and is off ahead
    const thief = (a, b) => place({ x: a, z: -4.2, from: a, to: b, rank: 2, sound(s, at) { woof(s, at); },
        draw(s, q) {
            const t = (s.px - q.from) / (q.to - q.from), ahead = t < 0.22 ? lerp(-9, 4.5, t / 0.22) : t < 0.75 ? 4.5 + 2 * Math.sin((t - 0.22) * 12) : lerp(4.5 + 2 * Math.sin(0.53 * 12), 29, (t - 0.75) / 0.25);
            const x = s.px + ahead, X = s.X(x, q.z), y = Math.round(s.Y(x, q.z)), j = Math.round(s.wave(null, 0.5) * 24), f = Math.floor(s.t * 9) & 1;
            shade(s, X, y, 23); show(s, 'dogrun' + (j ? 3 : 1 + f), X, y - j);
            for (let i = 1; i < 5; i++) if (!j) s.rect(X - 26 - i * 9, y - (i * 5 + f * 3) % 6, 3, 2, '#fff');
        } });
    // And at the line he has them on
    const proud = x => place({ x, z: -4.45, wide: 2.6, loop: true, rank: 2, sound(s, at) { woof(s, at); },
        draw(s, q) { const X = s.X(q.x, q.z), y = Math.round(s.Y(q.x, q.z)), a = arc(s, 0, 0.45), j = Math.round(a * 16); shade(s, X, y, 17); show(s, a ? 'dogjohnshop' : 'dogjohns', X, y - j); if (s.up < 0.7 && s.n) s.say('WOOF', X + 26, y - j - 52); } });

    // Three wooden nutcrackers, side by side, each on his round stand. They answer in turn: a jaw clacks, and up go mug and heart; the next one's camera
    // flashes, once and softly; the third shakes his maracas. Whoever goes up before they are in the picture is answered as soon as they are.
    // Hill 6 has them too: P.nuts(x, z, glow, still) is a place like any other, wherever it stands. glow: how much light falls on them at night, 0 .. 1;
    // still: once you are past this spot they only move and make no sound, because something else is about to be heard
    const JAW = [3, 5, 5, 5, 0, 3, 5, 5, 5, 5, 2], NUTS = 1.95, NUTUP = 0.8;      // how far his jaw is down, sixteen times a second; metres from one to the next; how long each of them has his arms up
    const nutsIn = (s, q) => s.X(q.x, q.z) < s.W - 20;      // two of them; by the time the third has his turn he is in as well
    function nutsGo(s, q) { // each of them, unless he is still at it
        q.asked = -9; const gap = s.W > s.H ? 0.3 : 0.16; for (let i = 0; i < 3; i++) { // upright they are soon past, so there they are quicker
            const at = 0.05 + i * gap; if (s.t + at < q.at[i] + NUTUP && s.t + at > q.at[i]) continue; q.at[i] = s.t + at; if (!q.loud || s.px > q.still) continue;
            s.note([950, 1130, 1340][i], at + 0.25, 0.05, 0.07, 'square', [620, 740, 880][i]);      // wood on wood
            if (i === 1) { s.note(2700, at + 0.2, 0.02, 0.035, 'square', 1900); s.whoosh(5200, 3600, 0.09, 0.09, at + 0.22); }
            if (i === 2) for (let k = 0; k < 5; k++) s.whoosh(6200, 5000, 0.07, k % 2 ? 0.08 : 0.13, at + 0.08 + k * 0.12, 0.02);
        }
    }
    const GLOW = { lit: true, alpha: 1 }, wood = (s, q, name, X, Y) => { show(s, name, X, Y); if (q.glow) { GLOW.alpha = q.glow; s.put(name, X, Y, GLOW); } };
    const nuts = P.nuts = (x, z, glow, still) => [bare(x, z || -4.6, 6), place({ kind: 'nuts', rank: 3, x, z: z || -4.6, wide: 6, half: 80, glow, still, at: [-9, -9, -9], asked: -9, loud: true, sound: none,
        hop(s, q) {
            if (s.X(q.x, q.z) < 30) return; const here = cast.includes(q); if (here && turn !== s.n) { turn = s.n; voices = choose(s); } q.k++;
            q.loud = !here || !seen(s, q) || voices.includes(q); if (nutsIn(s, q)) nutsGo(s, q); else q.asked = s.t;
        },
        draw(s, q) {
            if (q.asked > s.t - 1.4 && nutsIn(s, q)) nutsGo(s, q);
            const bored = alone(s, q, 0.5) > 0.4 ? Math.floor(s.t / 2.4 + q.x) % 3 : -1;
            for (let i = 0; i < 3; i++) {
                const nx = q.x + (i - 1) * NUTS, X = s.X(nx, q.z), y = Math.round(s.Y(nx, q.z)) + 2, t = s.t - q.at[i], up = t > 0 && t < NUTUP, u = t / 0.3, j = up && u < 1 ? Math.round(4 * u * (1 - u) * 4) : 0, Y = y - j, jaw = Y + (up ? JAW[Math.floor(t * 16)] || 0 : i === bored ? 3 : 0);
                if (X < -60 || X > s.W + 60) continue;
                if (j) shade(s, X, y, 17); wood(s, q, 'nut' + (i + 1), X, Y);
                if (i === 0) { wood(s, q, 'nut1jaw', X, jaw); const a = up ? 2 : ''; wood(s, q, 'nut1mug' + a, X, Y); wood(s, q, 'nut1heart' + a, X, Y); }
                if (i === 1) { wood(s, q, 'nut2box', X, Y); if (!up) wood(s, q, 'nut2arm', X, Y); wood(s, q, 'nut2jaw', X, jaw); if (up) wood(s, q, 'nut2arm2', X, Y); flash(s, X + 1, Y - 19, t - 0.2); }
                if (i === 2) { const k = up ? 1 + (s.calm ? 0 : Math.floor(t * 8.3) & 1) : 0; wood(s, q, 'nut3shawl', X, Y); wood(s, q, 'nut3jaw', X, jaw); wood(s, q, 'nut3l' + k, X, Y); wood(s, q, 'nut3r' + (k && 3 - k), X, Y); }
                if (!j) { s.rect(X - 17, y - 1, 34, 3, s.L.css.bankHi); s.rect(X - 13, y - 2, 11, 2, s.L.css.hi); s.rect(X + 3, y - 2, 9, 2, s.L.css.hi); }      // a little snow against his stand
            }
        } })];
    function flash(s, x, y, t) { // one soft light that opens and is gone
        if (t < 0 || t > 0.36) return; const k = 1 - t / 0.36, r = Math.round(9 + 9 * (1 - k * k)); s.disc(x, y, r + 7, '#ffec96', 0.22 * k); s.disc(x, y, r, '#fff', (s.calm ? 0.35 : 0.7) * k);
        if (!s.calm && k > 0.35) { const l = Math.round(26 * k); s.rect(x - l, y, l * 2 + 1, 1, '#fff'); s.rect(x, y - (l >> 1), 1, l + 1, '#fff'); s.rect(x - (l >> 1), y - 1, l, 3, '#fff'); s.rect(x - 1, y - (l >> 2), 3, l >> 1, '#fff'); }
    }

    // Down on the near side, where only an upright picture reaches: what the children have lost, and who has found it. All of it under 30 high
    const PRINTS = [[0, 0], [9, 5], [21, -1], [30, 4], [42, -2], [51, 3], [63, -3], [72, 2]];
    const LOST = {
        hat(s, q, X, y) { const j = Math.round(arc(s, 0.03, 0.4) * 12); if (j) show(s, 'chick', X, y - Math.round(j * 0.3)); show(s, 'lost', X, y - j - (j ? 5 : 0)); dent(s, X, y, 15); },      // there is a chick under it
        mitten(s, q, X, y) { show(s, 'mitten', X, y, s.up < 0.8 && Math.floor(s.up * 7) & 1); dent(s, X, y, 11); },      // it waves
        tops(s, q, X, y) { for (let i = 0; i < 4; i++) { const r = 1 - pop(s, i * 0.07, 0.5); rise(s, 'carrot', X + i * 19 - 28, y + (i & 1) * 4, 0.5 * r); s.rect(X + i * 19 - 35, y + (i & 1) * 4 - 1, 14, 3, s.L.css.bankHi); } },      // down they go
        ducks(s, q, X, y) { for (let i = 0; i < 4; i++) { const j = Math.round(arc(s, i * 0.07, 0.38) * 9), step = s.calm ? 0 : Math.floor(s.t * 4 + i) & 1; show(s, i ? 'chick' : j ? 'duck2' : 'duck1', X + 26 - i * 19, y - j - step); } },
        prints(s, q, X, y) { const c = s.L.css.shadow; for (const [a, b] of PRINTS) { s.rect(X + a - 36, y + b, 6, 3, c); s.rect(X + a - 35, y + b - 1, 4, 5, c); } },
    };
    function lost(c, names) {
        const out = []; for (let x = 13, i = 0; x < c.length - 12; x += 15 + rng() * 8, i++) if (!c.creeks.some(q => x > q.a - 6 && x < q.b + 9)) { const draw = LOST[names[i % names.length]], z = 8.2 + rng() * 2.6; out.push(place({ x, z, wide: 2, near: true, draw(s, q) { if (s.W > s.H) return; const p = s.on(q.x, z, -0.13 - (z - 3.7) * 0.05); if (p.y < s.H + 30) draw(s, q, p.x, p.y); } })); }      // sideways the line with the flag is there
        return out;
    }

    // The street behind, a long way off: the houses hop as well, one after another
    const STREET = [['farhouse1', 74, 40, 52], ['fartree', 24], ['farhouse2', 62, 27, 55], ['fartree', 16], ['fartree', 40], ['farhouse3', 92, 55, 52], ['fartree', 30], ['farhouse2', 70, 27, 55], ['farhouse1', 78, 40, 52], ['fartree', 20], ['fartree', 26]], BLOCK = STREET.reduce((v, h) => v + h[1], 0);
    function street(s) {
        let x = -(s.far(9) % BLOCK) - 40; const y = s.horizon - 14;
        for (let k = 0; x < s.W + 60; k++) {
            const [name, room, cx, top] = STREET[k % STREET.length];
            if (x > -100) {
                const j = Math.round(arc(s, clamp((x - s.W * 0.2) / s.W, 0, 1) * 0.35, 0.4) * 6); show(s, name, x + (top ? 6 : 10), y - j);
                if (top) for (let i = 0; i < 3; i++) { const t = s.calm ? i / 3 : (s.t * 0.2 + i / 3 + k * 0.3) % 1; s.disc(x + 6 + cx + Math.round(t * 8), y - top - 2 - j - Math.round(t * 16), 1 + Math.round(t * 2), '#f2f6ff'); }
            }
            x += room;
        }
        const at = s.far(9), css = s.L.css;      // the snow they stand in
        for (let d = 0; d < s.W; d += 6) { const Y = Math.round(y + 7 - 3 * Math.sin((d + at) * 0.021) - 2 * Math.sin((d + at) * 0.05)); s.rect(d, Y, 6, s.H * 0.2, css.bankLo); s.rect(d, Y, 6, 2, css.hi); }
    }

    P.LEVELS[1] = {
        cabins: [], pals: false, village: false,
        build(c, s) {
            rng = s.rng(c.length * 3 | 0);
            const b = third(c, 1, 1), d = third(c, 1, 2), end = c.length, m = c.ramps.find(q => q.x > d), roof = m ? m.x : d + (end - d) * 0.25, taken = shut(c).concat([[end - 4.6, end + 1]]), out = [], add = list => list.forEach(o => out.push(o));
            const full = line([['johnsc', 0.12], ['johnsb', 0.36], ['johns', 0.64], ['johnsc', 0.88]], 8.5), socks = line([['sock', 0.1], ['johns', 0.36], ['sock', 0.56], ['sock', 0.66], ['johnsc', 0.86]], 8);
            const his = line([['towel', 0.1], ['johns', 0.6], ['sock', 0.76], ['johnsc', 0.9]], 7.5, Object.assign({}, longing, { sits: 0.29 })), gap = line([['johnsc', 0.14], ['peg', 0.42], ['johnsb', 0.72]], 6.6), bald = line([['johnsc', 0.12], ['johnsb', 0.36], ['peg', 0.64], ['johnsc', 0.88]], 8);
            // the opening picture: the line, and behind it the house, fast asleep
            add(put(c, 7, line([['johns', 0.24], ['johnsb', 0.54], ['johnsc', 0.8]], 7), 8.4, taken)); add(put(c, 15.6, house, 6.8, taken));
            // the yard: the line comes round again and again, and each time there is more on it
            add(stand(c, hops(c, 20, b - 4), [[[socks, 9, 7.6]], [[full, 9.4, 7.8]], [[house, 6.8, 7.8]], [[his, 8.6, 7.4]]], taken));
            // the vegetable patch: he is at home, until he isn't
            add(stand(c, hops(c, b - 4, d - 2), [[[kennel, 3.6, 6], [patch, 5.4, 11]], [[kennel, 3.6, 7.5]], [[patch, 5.4, 7]], [[kennel, 3.6, 7.5]], [[kennel, 3.6, 5.5], [house, 6.8, 11.2]], [[kennel, 3.6, 7.5]]], taken));
            // the shed roof, the kitchen, and home. Two pegs on the line, and nothing on them
            if (m) { taken.push([m.x - 6, m.x + 16.5]); add(shed(m, c)); }
            add(stand(c, hops(c, d - 2, end - 9).filter(x => !m || x < m.x - 3 || x > m.x + 3), [[[kitchen, 6.2, 7.2]], [[gap, 7.8, 6.6]], [[kitchen, 6.2, 7.2]], [[patch, 5.4, 6.8]], [[kitchen, 6.2, 8.4]], [[house, 6.8, 7.6]], [[kitchen, 6.2, 7.2]], [[bald, 9, 8]]], taken));
            // the nutcrackers, further on than what already stands at that hop, so that nobody has to go for them: once before half-way, once shortly before the line
            const guests = (spots, ahead) => { for (const x of spots) { const got = put(c, x + ahead, nuts, 6, taken); if (got.length) { add(got); return; } } }, mid = end * 0.38;
            guests(hops(c, b - 4, d - 2).sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid)), 11.8); guests(hops(c, d - 2, end - 24).reverse(), 18.5);
            const fled = Math.min(roof + 78, end - 40), post = group(mail(-1.9, -4.4), fence('pickets', 4, 0.2, -4.5)), pair = group(thing('boots', -1, -4.3, { up: 11, lip: 15 }), thing('can', 0.9, -4.4, { up: 6, lip: 12 }));
            const old = group(thing('sledge', -1.4, -4.6, { up: 4 }), thing('barrow', 1.4, -4.5, { up: 4 })), spade = group(thing('spade', -1.2, -4.6, {}), fence('pickets', 4, 0.6, -4.7)), long = fence('pickets', 6, 0, -4.6);
            add(dress(c, 1, b, [[post, 5.4, 1], [bounce, 4.2, 1], [pair, 3.4, 1], [napper, 2.6, 1], [robins, 2.6, 1], [hens, 4.4, 1], [swing, 3.4, 1], [old, 5.6, 1], [gnomes, 4, 1], [spade, 5.4, 1]], taken));
            add(dress(c, b, d, [[gnomes, 4, 1], [post, 5.4, 1], [bounce, 4.2, 1], [hens, 4.4, 1], [spade, 5.4, 1], [napper, 2.6, 1], [robins, 2.6, 1], [old, 5.6, 1], [swing, 3.4, 1], [pair, 3.4, 1]], taken));
            add(dress(c, d, fled, [[bounce, 4.2, 1], [hens, 4.4, 1], [spade, 5.4, 1], [robins, 2.6, 1], [long, 6.2, 1], [pair, 3.4, 1], [post, 5.4, 1], [old, 5.6, 1]], taken));      // no gnomes where the thief would run through them
            add(dress(c, fled, end - 5, [[pair, 3.4, 1], [gnomes, 4, 1], [napper, 2.6, 1], [post, 5.4, 1], [bounce, 4.2, 1], [hens, 4.4, 1], [long, 6.2, 1], [robins, 2.6, 1], [swing, 3.4, 1], [spade, 5.4, 1]], taken));      // the swing not first: he leaps just there, and its red posts look like legs of his
            out.push(thief(roof + 6, fled), proud(end - 2.6)); add(lost(c, ['hat', 'tops', 'prints', 'mitten']));
            for (const o of [gap(end + 23), bounce(end + 29.5)].flat()) out.push(Object.assign(o, { loop: true }));
            return number(out);
        },
        back: street,
    };
    // ═══ 2. MOO HILL ═════════════════════════════════════════════════════════════════════════════════════════════════════════
    // Mm-ooo-oh: more than a second of it, and one other may join in. Whoever hops again soon gets a short muh, or it would be one long drone
    let mooed = -9, two = false;
    const moo = (s, at, deep) => {
        const t = s.t + at, fresh = t > mooed + 4 || t < mooed - 1, long = fresh || t < mooed + 0.5 && !two; if (fresh) mooed = t; if (long) two = !fresh;
        if (long) s.note(deep ? 98 : 125, at, deep ? 1.25 : 1.1, 0.055, 'sawtooth', deep ? [132, 126, 90] : [172, 164, 112], 0.16); else s.note(deep ? 112 : 142, at, 0.28, 0.045, 'sawtooth', deep ? [124, 92] : [160, 118], 0.04);
        return long;
    };
    const COWS = ['cowa', 'cowb', 'cowc', 'cowa', 'cowb'];
    // Along the fence, all looking at you. An uppah runs down the row; each time one more of them has something to say about it.
    // At every third herd the dog from next door has got in among them. First he says WOOF. But he is learning
    const herd = x => {
        const z = -4.5, gap = 2.95;
        return [...Array.from({ length: 15 }, (_, i) => thing('rail', i - 7, -5.5, { wide: 1.2 })(x)), bare(x, z, 14), place({ kind: 'herd', rank: 2, moo: true, x, z, wide: 8.4, half: 205, sound(s, at, q) { if (q.nth === 2 && q.k < 2) woof(s, at + 0.2); else if (moo(s, at, q.nth % 2)) moo(s, at + 0.4, !(q.nth % 2)); },
            draw(s, q) {
                const guest = q.nth === 2 || q.nth > 2 && q.nth % 3 === 1 ? 2 + q.nth % 2 : -1, talk = Math.min(5, Math.max(q.k, 1 + (s.n >> 1))), high = 13 + 3 * Math.min(6, q.k), bored = alone(s, q, 0.9) > 0.3 ? Math.floor(s.t / 2.4 + q.id) % 5 : -1;
                for (let i = 0; i < 5; i++) {
                    const cx = q.x + (i - 2) * gap, X = s.X(cx, z), y = Math.round(s.Y(cx, z)) + (i % 2) * 2, beat = 0.02 + i * 0.075, t = s.up - beat, a = q.k ? arc(s, beat, 0.44) : 0, j = Math.round(a * high), says = q.k && i < talk && t > 0.3 && t < 1.05;
                    if (X < -60 || X > s.W + 60) continue;
                    if (j) shade(s, X - 4, y, 28);
                    if (i === guest) { show(s, j ? 'dogsithop' : 'dogsit', X, y - j); continue; }
                    show(s, COWS[(i + q.nth) % 5] + (j ? 1 : says ? 2 : i === bored ? 3 : 0), X, y - j); if (j) bits(s, X, y, t, 6, i);
                    if (!says && !s.calm && !j) { const b = (s.t * 0.45 + i * 0.37) % 1; if (b < 0.2) { s.rect(X + 38 + b * 40, y - 32 - b * 20, 4, 3, '#fff'); s.rect(X + 43 + b * 50, y - 35 - b * 20, 2, 2, '#fff'); } }      // her breath
                }
                if (q.k) for (let i = 0; i < 5; i++) { const t = s.up - 0.02 - i * 0.075, cx = q.x + (i - 2) * gap, dog = i === guest; if (t > 0.3 && t < 1.05 && (i < talk || dog)) s.say(dog && q.nth < 3 && q.k < 2 ? 'WOOF' : 'MOO', s.X(cx, z) + (dog ? 26 : 34), Math.round(s.Y(cx, z)) - (dog ? 46 : 64)); }
            } })];
    };
    // A cow by herself
    const cow = x => place({ kind: 'cow', moo: true, x, z: -4.6, wide: 2.8, half: 44, sound(s, at) { moo(s, at); }, draw(s, q) {
        const z = q.z, name = COWS[(q.nth + 2) % 5], X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)), a = arc(s, 0.03, 0.46), j = Math.round(a * 20), says = q.k && s.up > 0.42 && s.up < 1.1;
        if (j) shade(s, X - 4, y, 28); show(s, name + (j ? 1 : says ? 2 : alone(s, q, 0.9) > 0.3 ? 3 : 0), X, y - j); if (says) s.say('MOO', X + 38, y - 60);
    } });

    // The churns: the lids jump, higher and higher. And at the next ones it turns out what is in them
    const churns = x => { const z = -4.5; return place({ kind: 'churns', x, z, wide: 2.4, sound(s, at) { s.note(1250, at, 0.12, 0.05, 'triangle', 900); s.note(1500, at + 0.17, 0.12, 0.04, 'triangle', 1100); },
        draw(s, q) { for (let i = 0; i < 3; i++) { const cx = q.x + (i - 1) * 0.85, X = s.X(cx, z), y = Math.round(s.Y(cx, z)) + (i === 1 ? 5 : 0), j = Math.max(q.k ? arc(s, i * 0.07, 0.55) * (18 + 6 * Math.min(6, q.k + q.nth)) : 0, i === 1 ? alone(s, q, 0.5) * 6 : 0); if (j > 9 && (q.nth > 1 || q.nth && i === 1)) show(s, 'chick', X, y - 23); show(s, 'churn', X, y); show(s, 'churnlid', X + (j > 4 ? i - 1 : 0) * 3, y - 24 - Math.round(j)); } } }); };
    // Somebody lives in the haystack: a pig; two of them; and the farmer, who only wanted to lie down for a moment
    const stack = x => { const z = -4.9; return [bare(x, z, 3), place({ kind: 'stack', x, z, wide: 2.6, half: 36, sound(s, at, q) { if (q.nth > 1) s.note(170, at, 0.34, 0.05, 'sawtooth', 300, 0.05); else s.note(300, at, 0.2, 0.03, 'square', [420, 330], 0.015); },
        draw(s, q) {
            const X = s.X(q.x, z), y = foot(s, q.x, z, 28), r = q.k ? pop(s, 0.02, 0.75) : 0, peep = alone(s, q, 0.9), up = r || peep * 0.35, out = Math.round(30 * up);
            if (q.nth > 1) { if (r) show(s, 'farmer1', X, y + 4 - out, false, true); }
            else if (up) { if (q.nth) { show(s, 'pig1', X - 14, y - 14 - out); show(s, 'pig1', X + 14, y - 14 - Math.round(30 * Math.max(peep * 0.35, q.k ? pop(s, 0.12, 0.6) : 0))); } else show(s, 'pig1', X, y - 21 - out); }
            show(s, 'stack', X, y); if (q.nth > 1 && !r) show(s, 'dozer', X + 2, y - 50 - (s.calm ? 0 : Math.round(1 + Math.sin(s.t * 2.4))));
            if (q.k) bits(s, X, y - 44, s.up, 8, 4); bed(s, q.x, z, 32, y);
        } })]; };
    // Bath time: every uppah another duck in the trough, side by side, until it is full
    const bath = x => { const z = -4.5; return place({ kind: 'bath', x, z, wide: 3.4, half: 46, sound(s, at) { quack(s, at); },
        draw(s, q) { const X = s.X(q.x, z), y = foot(s, q.x, z, 38), n = Math.min(3, 1 + q.nth + q.k); for (let i = 0; i < n; i++) { const j = arc(s, i * 0.07, 0.42), fresh = q.k && i === q.nth + q.k ? 1 - pop(s, 0.02, 99) : 0; show(s, j ? 'duck2' : 'duck1', X + [-1, -27, 25][i], y - 11 + Math.round(fresh * 16) - Math.round(j * (18 + i * 4)) + (s.calm ? 0 : Math.round(Math.sin(s.t * 3 + i * 2) * 0.8))); } show(s, 'trough', X, y); if (q.k) bits(s, X, y - 14, s.up, 9, 5); } }); };
    const quack = (s, at) => { s.note(430, at, 0.13, 0.05, 'sawtooth', [480, 330], 0.012); s.note(410, at + 0.2, 0.16, 0.05, 'sawtooth', [460, 300], 0.012); };
    // The tractor would like to go too, and the hen has the key. Then her children have a ride on the bonnet; and then it is the pig's turn
    const tractor = x => { const z = -4.8; return [bare(x, z, 3), place({ kind: 'tractor', x, z, wide: 3, half: 42, sound(s, at) { s.note(105, at, 0.1, 0.09, 'square', 80); s.note(110, at + 0.16, 0.1, 0.09, 'square', 80); },
        draw(s, q) { const X = s.X(q.x, z), y = foot(s, q.x, z, 32), on = q.k && s.up < 0.9, shake = on && !s.calm ? Math.floor(s.t * 22) & 1 : 0, j = Math.round(arc(s, 0, 0.3) * 6), h = Math.round(Math.max(arc(s, 0.04, 0.34) * 7, alone(s, q, 0.5) * 3)); show(s, 'tractor', X, y - j - shake);
            if (q.nth > 1) { show(s, 'pig1', X - 22, y - 31 - j - shake); show(s, on ? 'hen2' : 'hen1', X - 22, y - 71 - j - h); } else { show(s, h ? 'hen2' : 'hen1', X - 22, y - 32 - j - h - shake); if (q.nth) for (let i = 0; i < 3; i++) show(s, 'chick', X + [1, 17, 25][i], y - 35 - j - Math.round(arc(s, 0.06 + i * 0.06, 0.34) * 9)); }
            if (q.k) for (let i = 0; i < 4; i++) { const t = (s.up - i * 0.13) / 0.8; if (t > 0 && t < 1) { const r = 2 + Math.round(t * 5); s.disc(X + 9 + Math.round(t * 16), y - 50 - Math.round(t * 34), r, '#787694'); s.disc(X + 10 + Math.round(t * 16), y - 51 - Math.round(t * 34), r - 1, '#cfdcfa'); } } bed(s, q.x - 0.15, z, 36, y + 1); } })]; };
    // Nobody is afraid of him. He puts up his arms, his hat goes up, and his friends with it
    const crow = x => { const z = -4.7; return place({ kind: 'crow', x, z, wide: 2, half: 30, sound(s, at) { s.note(1500, at, 0.1, 0.03, 'sine', 2100, 0.01); },
        draw(s, q) { const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)), up = q.k && s.up < 0.7; show(s, up ? 'scare1' : 'scare0', X, y); for (let i = 0; i < Math.min(4, 1 + q.nth + q.k); i++) { const side = i % 2 ? 1 : -1, j = Math.max(arc(s, i * 0.04, 0.75), i ? 0 : alone(s, q, 0.6) * 0.3); show(s, j ? 'robin2' : 'robin1', X + side * (17 + (i >> 1) * 9 + j * 12), y - 42 - Math.round(j * 26), side < 0); } } }); };
    const sign = x => place({ x, z: -4.6, wide: 1.6, sound(s, at) { s.note(900, at, 0.12, 0.05, 'triangle', 600); }, draw(s, q) { show(s, 'cowsign' + (q.k & 1), s.X(q.x, q.z), Math.round(s.Y(q.x, q.z)) - Math.round(arc(s, 0, 0.3) * 5)); } });      // the cow on it lands on her back, and the next time on her feet
    const bales = group(thing('bale', -0.75, -4.6, { up: 9, wide: 1.6, lip: 17 }), thing('bale', 0.75, -4.6, { up: 9, late: 0.05, wide: 1.6, lip: 17 }));
    const reeds = dx => x => place({ x: x + dx, z: -4.8, wide: 1, draw(s, q) { show(s, 'reeds', s.X(q.x, q.z) + Math.round(s.wave(null, 0.5) * 3), Math.round(s.Y(q.x, q.z))); } });

    // ── the mill ──
    const wetY = (s, c, q, z) => Math.round(s.on(q.a, z, q.y - 0.16 - low(c, q.a)).y);      // how high the water of this brook is, there
    // It stands at the edge, on the side where no ramp is. An uppah gives the wheel a turn: it tips out a bucketful, and down come the ducks
    function mill(c, q, had) {
        const left = !c.ramps.some(m => m.x > q.a - 9 && m.x < q.a + 1), z = -5.3, x = left ? q.a - 1.75 : q.b + 1.75, way = left ? 1 : -1, wide = (q.b - q.a) * PX;
        return [bare(x, z, 6), place({ rank: 2, x, z, wide: 9, half: 122, sound(s, at) { s.note(700, at, 0.18, 0.035, 'sine', 260, 0.01); s.note(430, at + 0.2, 0.16, 0.05, 'sawtooth', [480, 330], 0.012); },
            draw(s, o) {
                const X = s.X(x, z), y = foot(s, x, z, 50), w = wetY(s, c, q, z), ax = X + way * 86, ay = w - 33, ducks = Math.min(6, had + o.k * 2), t = s.up;
                const spun = o.k ? Math.floor(28 * s.smooth(clamp(t / 1.1, 0, 1))) : 0, idle = s.calm ? 0 : Math.floor(s.t * 2.5), f = ((spun + idle) * way % 4 + 4) % 4;
                show(s, 'mill', X, y, !left); smoke(s, X - way * 20, y - 96, 0.4); bed(s, x, z, 64, y);
                show(s, 'wheel' + f, ax, ay); show(s, 'gutter', ax - way * 26, ay - 50, !left);
                const drip = o.k && t < 0.9, sx = ax + way * 4, sy = ay - 46;      // the water: a bucketful at an uppah, a trickle the rest of the time
                for (let i = 0; i < 5; i++) { const u = s.calm ? i / 5 : (s.t * 1.1 + i / 5) % 1; s.rect(sx + way * (2 + 34 * Math.sqrt(u)), sy + (w - sy) * u * u, 3, 5, '#68c4ee'); s.rect(sx + way * (2 + 34 * Math.sqrt(u)), sy + (w - sy) * u * u, 2, 3, '#ceecff'); }
                if (drip) for (let i = 0; i < 5; i++) { const u = (t - i * 0.07) / 0.45; if (u > 0 && u < 1) show(s, 'gush' + (1 + (i & 1)), sx + way * 40 * Math.sqrt(u), sy + (w - 8 - sy) * u * u); }
                s.rect(ax - 36, w - 1, 72, 3, '#68c4ee'); s.rect(ax - 30, w - 2, 26, 2, '#fff'); s.rect(ax + 6, w, 28, 2, '#fff');
                if (o.k && t > 0.4 && t < 1) { const r = Math.round((t - 0.4) * 60); s.rect(ax + way * 44 - r, w + 1, r * 2, 2, '#fff'); }
                for (let i = 0; i < ducks; i++) {      // they swim off across the brook, and hop when you do
                    const fresh = o.k && i >= ducks - 2, u = fresh ? (t - 0.1 - (i & 1) * 0.3) / 0.5 : 1; if (u <= 0) continue;
                    const swim = Math.min(wide - 130, 56 + i * 31 + (fresh ? clamp((t - 0.9) * 12, 0, 14) : 14)), hop = fresh ? 0 : Math.round(arc(s, i * 0.05, 0.42) * 14), bob = s.calm ? 0 : Math.round(Math.sin(s.t * 3 + i) * 1);
                    if (u < 1) show(s, 'duck2', sx + way * 46 * Math.sqrt(u), sy + (w - sy) * u * u - 4, !left); else show(s, hop ? 'duck2' : 'duck1', ax + way * swim, w + 5 + (i % 3) * 5 - hop + bob, !left);
                }
            } }), reeds(0)(left ? q.b + 1 : q.a - 1)];
    }
    // A cow at the baths. Her wave goes right across the brook
    const bather = (c, q) => place({ moo: true, x: lerp(q.a, q.b, 0.7), z: -4.9, wide: 3, sound(s, at) { moo(s, at); }, draw(s, o) {
        const X = s.X(o.x, o.z), a = arc(s, 0, 0.5), y = wetY(s, c, q, o.z) + 6 + (s.calm ? 0 : Math.round(Math.sin(s.t * 2.2) * 1.5)) - Math.round(a * 16);
        show(s, o.k && s.up < 1 ? 'swim1' : 'swim0', X, y); const r = 26 + (o.k && s.up < 1 ? Math.round(s.up * 34) : 0); s.rect(X - r, y + 3 + Math.round(a * 16), r * 2, 2, '#ceecff'); if (o.k && s.up > 0.15 && s.up < 1) s.say('MOO', X + 20, y - 42);
    } });

    // ── the barn. Every uppah the doors bang open: the farmer with his lantern, and one more of his friends. joke: he has been with them too long
    const barn = x => {
        const z = -5.5;
        return [bare(x, z, 7), place({ kind: 'barn', rank: 2, x, z, wide: 6, half: 74, sound(s, at, q) { s.note(125, at, 0.12, 0.09, 'square', 80); if (q.last) moo(s, at + 0.2, true); else s.note(420, at + 0.2, 0.2, 0.05, 'triangle', 560, 0.02); },
            draw(s, q) {
                const X = s.X(q.x, z), y = foot(s, q.x, z, 70), open = q.k && s.up < 1.15, n = Math.min(4, q.nth + q.k), high = Math.max(arc(s, 0.1, 0.3) * 3, alone(s, q, 0.6) * 5), j = Math.round(arc(s, 0.05, 0.4) * 5), wave = s.calm ? 0 : Math.round(Math.sin(s.t * 13) * 2);
                show(s, 'barn', X, y);
                if (open) {
                    if (n > 3) rise(s, 'cowb2', X - 10, y - 8, 1);
                    show(s, 'farmer1', X + wave, y - 1 - j, false, true);
                    if (n > 0) show(s, 'pig1', X - 18, y - Math.round(arc(s, 0.1, 0.4) * 8)); if (n > 1) show(s, 'hen2', X + 20, y - Math.round(arc(s, 0.16, 0.4) * 12)); if (n > 2) show(s, 'duck2', X + 4, y - 4 - Math.round(arc(s, 0.2, 0.4) * 10));
                    show(s, 'openl', X, y); show(s, 'openr', X, y);
                    if (q.last && s.up > 0.2) s.say('MOO', X + 26, y - 62);
                } else { show(s, 'barnl', X, y); show(s, 'barnr', X, y); s.rect(X - 1, y - 45, 2, 45, '#ffec96'); }
                if (q.k > 1 || q.nth) rise(s, s.up < 0.5 || high > 1 ? 'hen2' : 'hen1', X, y - 71 - Math.round(high), 1); else if (high) rise(s, 'hen1', X, y - 71, high / 7);      // up in the loft
                bed(s, q.x, z, 70, y);
            } })];
    };
    // She has brought popcorn
    const watcher = (x, z) => place({ rank: 2, moo: true, x, z, wide: 2.4, sound(s, at) { moo(s, at); }, draw(s, q) {
        const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)), up = q.k && s.up < 0.95; show(s, up ? 'cowsit1' : 'cowsit0', X, y - Math.round(arc(s, 0, 0.35) * 7), false, true);
        if (up) { for (let i = 0; i < 8; i++) { const t = s.up / 0.8, u = 4 * t * (1 - t); if (t < 1) show(s, 'corn' + (1 + (i & 1)), X + (i - 3.5) * 13 * t, y - 20 - u * (26 + i * 13 % 22)); } if (s.up > 0.2) s.say('MOO', X + 22, y - 68); }
    } });
    // Your own great snowball has eaten something
    const rumble = (c, r, i) => place({ x: r.a, z: 0, from: r.a - 14, to: r.b + 3, draw(s) {
        const T = s.race.Ts && s.race.Ts[0], at = T && s.me ? root.SnowRules.rollerX(c, T, s.me, i) : null; if (at === null || at === undefined || at < s.px + 5 || at > r.b) return;
        const p = s.on(at, 0, 1.9); if (s.calm || Math.floor(s.t * 1.6) & 1) s.say('MOO', p.x + 14, p.y - 8);
    } });

    // The hills behind: pastures, a barn here and there, and cows a long way off. They have heard you
    const ridge = u => 9 * Math.sin(u * 0.011) + 5 * Math.sin(u * 0.027 + 2);
    function pasture(s) {
        const at = s.far(8), base = s.horizon - 12, css = s.L.css;
        for (let x = 0; x < s.W; x += 6) { const y = Math.round(base - ridge(x + at)); s.rect(x, y, 6, s.H * 0.2, css.bankLo); s.rect(x, y, 6, 2, css.hi); }
        const first = Math.floor((at - 40) / 46);
        for (let k = first; k * 46 < at + s.W + 40; k++) {
            const x = k * 46 - at, b = ((k * 7) % 13 + 13) % 13, y = Math.round(base - ridge(x + at));
            if (b === 3) { show(s, 'farbarn', x, y - 6, false, true); continue; } if (b === 5 || b === 9) { show(s, 'fartree', x, y - 8); continue; } if (b === 4) continue;
            const j = b % 5 < 1 + s.n ? Math.round(arc(s, clamp(x / s.W, 0, 1) * 0.5, 0.36) * (6 + Math.min(6, s.n))) : 0, down = 4 + (b * 5) % 7;
            show(s, j ? 'farcow1' : 'farcow0', x + b, y + down - j, b % 2);
        }
    }
    // The moon comes nearer all along the last third. She has a face, and it is not asleep for long
    let moonFrom = 1e9, moonTo = 1e9, before = -1;      // before: how many uppahs there had been when she began to come
    const SPOTS = [[-0.62, -0.3, 0.16], [0.3, -0.66, 0.13], [0.66, 0.3, 0.18], [-0.5, 0.56, 0.12]];
    function moonrise(s) {
        const near = s.smooth(clamp((s.px - moonFrom) / (moonTo - moonFrom), 0, 1)); if (s.px < moonFrom) return; if (before < 0) before = s.n;
        const mx = Math.round(s.W * 0.62), awake = s.up < 0.9 && s.n, r = Math.round(lerp(13, 38, near) + s.wave(null, 0.4) * (s.calm ? 0 : 2)), my = Math.round(s.horizon * 0.36 + near * 12);
        s.disc(mx, my, r + 2, '#ffec96'); s.disc(mx, my, r, '#fff3cf');
        for (const [a, b, q] of SPOTS) s.disc(Math.round(mx + a * r), Math.round(my + b * r), Math.max(1, Math.round(q * r)), '#e6d6b0');
        const fy = my - Math.round(r * 0.2), e = Math.round(r * 0.3), k = Math.max(1, Math.round(r / 13));
        for (let d = -1; d < 2; d += 2) if (awake) { s.disc(mx + d * e, fy - k, k + 1, '#784224'); s.rect(mx + d * e, fy - 2 * k, k, k, '#fff'); } else s.rect(mx + d * e - k * 1.5, fy - k, k * 3, k, '#a4702c');
        if (awake) s.disc(mx, fy + Math.round(r * 0.34), k + 1, '#a4702c'); else { s.rect(mx - 2 * k, fy + r * 0.3, k * 4, k, '#a4702c'); s.rect(mx - 3 * k, fy + r * 0.3 - k, k, k, '#a4702c'); s.rect(mx + 2 * k, fy + r * 0.3 - k, k, k, '#a4702c'); }
        // hey diddle diddle: one at the first uppah, and one more every time after that
        const n = Math.min(5, s.n - before);
        for (let i = 0; i < n; i++) { const t = (s.up - 0.02 - i * 0.26) / 1.3; if (t > 0 && t < 1) show(s, 'moonie' + (Math.floor(t * 9) % 3), mx + (t - 0.5) * (r * 2 + 130), my - r + 12 + Math.round((2 * t - 1) ** 2 * (r + 26)), false, true); }
    }

    P.LEVELS[2] = {
        cabins: [], pals: false, village: false,
        build(c, s) {
            mooed = -9; rng = s.rng(c.length * 3 | 0);
            const b = third(c, 2, 1), d = third(c, 2, 2), end = c.length, last = c.ramps[c.ramps.length - 1], top = last && last.x > d ? last.x : end - 14, taken = shut(c).concat([[top - 5, end + 1]]), out = [], add = list => list.forEach(o => out.push(o));
            const dry = x => !c.creeks.some(q => x > q.a - 6 && x < q.b + 3) && !c.ramps.some(m => x > m.x - 4 && x < m.x + 3);      // those have a mill
            before = -1; moonFrom = d; moonTo = Math.max(d + 20, end - 60);
            for (const q of c.creeks) { add(mill(c, q, q.i || 0)); if (q.b - q.a > 11) out.push(bather(c, q)); }
            // the cow field
            add(put(c, 2.6, sign, 2, taken));
            add(stand(c, hops(c, 6, b - 8).filter(dry), [[[herd, 14.8, 13]], [[stack, 3.6, 6], [crow, 2.6, 10]], [[tractor, 3.8, 6], [bath, 4, 10.8]], [[herd, 14.8, 13]], [[tractor, 3.8, 6], [bath, 4, 10.8]], [[stack, 3.6, 6.4], [cow, 3.2, 10.6]], [[herd, 14.8, 13]]], taken));
            // the mill creek
            add(stand(c, hops(c, b - 8, d - 2).filter(dry), [[[bath, 4, 6.8], [cow, 3.2, 11.2]], [[stack, 3.6, 6.5], [cow, 3.2, 10.4]], [[herd, 14.8, 13]]], taken));
            // the barn hill
            add(stand(c, hops(c, d - 2, top - 8).filter(dry), [[[herd, 14.8, 13]], [[barn, 6.4, 7.6]], [[cow, 3.2, 6.6], [stack, 3.6, 10.6]], [[herd, 14.8, 13]], [[barn, 6.4, 7.8]], [[tractor, 3.8, 6], [bath, 4, 10.6]], [[barn, 6.4, 7.6]], [[herd, 14.8, 13]], [[tractor, 3.8, 6.2], [cow, 3.2, 10.4]], [[barn, 6.4, 7.6]], [[herd, 14.8, 13]]], taken));
            const milk = group(churns, reeds(2)), rails = fence('rail', 4, -1, -5), barrow = thing('barrow', 0, -4.5, { up: 5 }), sledge = thing('sledge', 0, -4.6, { up: 4, wide: 2.4 });
            const pair = group(thing('boots', -1, -4.4, { up: 11, lip: 15 }), thing('can', 0.8, -4.5, { up: 6, lip: 12 }));
            add(dress(c, 4, b, [[milk, 4, 1], [bales, 3.6, 2], [hens, 4.4, 1], [sign, 2, 1], [rails, 4.4, 2], [barrow, 2.6, 1], [sledge, 2.8, 1], [pair, 3.4, 1]], taken));
            add(dress(c, b, d, [[pair, 3.4, 1], [milk, 4, 1], [rails, 4.4, 2], [hens, 4.4, 1], [bales, 3.6, 1], [crow, 2.6, 1], [sign, 2, 1], [barrow, 2.6, 1]], taken));
            add(dress(c, d, top - 5, [[milk, 4, 2], [crow, 2.6, 2], [bales, 3.6, 2], [hens, 4.4, 2], [barrow, 2.6, 2], [rails, 4.4, 3], [bath, 4, 1], [cow, 3.2, 2], [sign, 2, 2], [pair, 3.4, 1], [sledge, 2.8, 1]], taken));
            out.push(bare(top + 8.5, -6.7, 6), watcher(top + 8.5, -6.7));      // the last hill is hers
            c.rollers.forEach((r, i) => { if (r.b - r.a > 0 && i >= c.rollers.length / 2) out.push(rumble(c, r, i)); }); add(lost(c, ['prints', 'ducks', 'hat', 'mitten']));
            for (const o of [herd(end + 26)].flat()) out.push(Object.assign(o, { loop: true }));
            return number(out);
        },
        sky: moonrise,
        back: pasture,
    };
})(typeof self !== 'undefined' ? self : this);
