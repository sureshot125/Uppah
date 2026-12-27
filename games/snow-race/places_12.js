// What stands along hills 1 and 2. places.js says how this works, and why only one of them does something at a time.
//   1 BACK YARD: long johns on the line in the wind, and the dog who would like them; a house where one shutter after another opens, breakfast in the
//     kitchen window, gnomes up to their hats in the snow, a shed full of sledges. At the line the dog is wearing them. And twice three wooden nutcrackers.
//   2 PEPPERMINT PIG FARM: all its animals are peppermint and all its buildings gingerbread. Cows in woollen hats along the fence, a mill that has frozen up, the farmer with his lantern at the barn door, a village, a peppermint pig, and
//     late in the evening somebody drives past the moon.
// Nothing here answers an uppah, and what stands on the ground stays there. By itself only a little moves: smoke, breath, a blink, a glow.
(function (root) {
    'use strict';
    const P = root.SnowPlaces, PX = 29, TALL = 26.7, none = () => {};      // pixels to a metre, along and up
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;

    // ── where things go. Everything is laid out along the course there is, so a longer or shorter hill still has it all ──────────
    let rng = null;
    const low = (c, x) => root.SnowRules.groundY(c, 'low', Math.max(0, x));
    const third = (c, n, k) => { const p = ((root.SnowRules.LEVELS[n - 1] || {}).parts || [])[k]; return (p ? p.from : k / 3) * c.length; };
    // What is shut: the brooks, and the mills beside them, and the ramps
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
    // The small things between the big ones, in turn, in groups with gaps, never evenly. list: [make, wide, how many of them]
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
    let burst = 0;      // the tick at which the shed blew open
    // Everybody has a number, along the hill, among those of his kind (nth), and knows if he is the last: so a joke goes on from one to the next, and has an end
    function number(out) {
        const many = {}, some = out.filter(o => o.kind && !o.loop).sort((p, q) => p.x - q.x);
        some.forEach(o => { o.nth = many[o.kind] = many[o.kind] === undefined ? 0 : many[o.kind] + 1; }); some.forEach(o => { o.last = o.nth > 0 && o.nth === many[o.kind]; });
        out.forEach((o, i) => { o.id = i; }); burst = 0;
        return out;
    }
    // o: x, z, wide, draw and whatever it needs. k: how many turns it has had, and that is none or one; sound(s, at, o): what is heard of it then
    const still = o => Object.assign({ k: 0, nth: 0 }, o), place = o => still(Object.assign({ hop(s, q) { q.k++; if (q.sound) q.sound(s, 0.05, q); } }, o));
    const way = { flip: false, high: undefined, lit: false };
    const show = (s, name, x, y, flip, lit) => { way.flip = !!flip; way.lit = !!lit; way.high = undefined; return s.put(name, x, y, way); };
    function rise(s, name, x, y, r, flip) { // he comes up from behind something: as much of him as is out shows above y
        const all = s.size(name).ay + 1, out = Math.round(all * clamp(r, 0, 1)); if (out < 1) return;
        way.flip = !!flip; way.lit = false; way.high = out; s.put(name, x, y + all - out, way);
    }
    const pop = (s, beat, stay) => { const t = s.up - beat; return t <= 0 ? 0 : t < 0.12 ? t / 0.12 : t < stay ? 1 : Math.max(0, 1 - (t - stay) / 0.22); };      // up at once, stays a while, down again
    const comes = (s, q, beat) => q.k ? clamp((s.up - beat) / 0.18, 0, 1) : 0;      // there he is, and there he stays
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
    function dent(s, X, y, half) { // the snow it stands in
        const css = s.L.css; s.rect(X - half, y - 1, half * 2, 3, css.bankHi); s.rect(X - half + 3, y - 3, half * 2 - 6, 3, css.hi); s.rect(X - half + 4, y + 2, half * 2 - 8, 1, css.bankLo);
    }
    function bits(s, x, y, t, n, seed) { // crumbs of snow shaken off something
        if (t <= 0 || t > 0.6 || s.calm) return;
        for (let i = 0; i < n; i++) {
            const a = (i * 0.618 + seed * 0.37) % 1, b = (i * 0.414 + seed * 0.73) % 1, X = x + (a - 0.5) * 120 * t, Y = y - (30 + 60 * b) * t + 150 * t * t, r = t < 0.4 ? 3 : 2;
            s.rect(X, Y + 1, r, r, '#9eb4eb'); s.rect(X, Y, r, r - 1, '#fff');
        }
    }
    function smoke(s, x, y, seed) { // from a chimney
        for (let i = 0; i < 4; i++) { const t = s.calm ? i / 4 : (s.t * 0.28 + i / 4 + seed) % 1, r = 2 + Math.round(t * 3), X = Math.round(x + t * 9 + (s.calm ? 0 : Math.sin(t * 6 + seed) * 2)), Y = Math.round(y - 3 - t * 24); s.disc(X - 1, Y + 1, r, '#cfdcfa'); s.disc(X, Y, r - (r > 3 ? 1 : 0), '#fff'); }
    }
    const shade = (s, X, y, half) => { const c = s.L.css.shadow; s.rect(X - half + 5, y - 2, half * 2 - 10, 5, c); s.rect(X - half, y - 1, half * 2, 3, c); };      // under somebody who is in the air
    const bare = (x, z, wide) => ({ x: x + (-8 - z) * 0.32, z: -8, wide, draw: none });      // no tree behind it either

    // Something small that only stands there. half0: how much snow is heaped along its foot; lip: or only a little in front of it
    const thing = (name, dx, z, o) => x => still(Object.assign({ x: x + dx, z, wide: 1.2, draw(s, q) {
        const X = s.X(q.x, z), y = foot(s, q.x, z, q.half0 || 0); show(s, name, X, y, q.flip); if (q.half0) bed(s, q.x, z, q.half0, y); if (q.lip) dent(s, X, y, q.lip);
    } }, o));
    const group = (...made) => x => made.map(m => m(x)).flat();
    const fence = (name, n, dx, z) => group(...Array.from({ length: n }, (_, i) => thing(name, dx - 0.5 + i, z, { half0: 15 })));      // so many metres of it

    // Lights in a tree or along a beam. They come on one after the other, and glow softly from then on
    const BULBS = [['#f65c4e', '#ffbe68'], ['#fcc72c', '#fff3b8'], ['#3ea878', '#6be08e'], ['#68c4ee', '#ceecff']];
    function bulbs(s, X, y, list, on) { // list: [x, y, which colour] from X, y; on(i): 0 .. 1
        list.forEach(([a, b, k], i) => { const g = on(i); if (g <= 0) return; const soft = s.calm ? 0.8 : 0.8 + 0.2 * Math.sin(s.t * 1.6 + i * 1.9); s.disc(X + a, y + b, 5, BULBS[k][0], 0.3 * g * soft); s.disc(X + a, y + b, 1, BULBS[k][1], g); });
    }
    const TWIGS = [[-5, -64, 0], [5, -61, 3], [-11, -48, 2], [1, -50, 1], [12, -46, 1], [-16, -32, 0], [-4, -34, 3], [7, -31, 2], [17, -30, 2], [-22, -14, 1], [-10, -17, 0], [2, -14, 3], [13, -17, 3], [22, -14, 2]];
    // A fir with a star on it. Somebody puts the plug in as you come by
    const tree = x => { const z = -4.9; return [bare(x, z, 2.4), place({ kind: 'tree', x, z, wide: 2.8, half: 28, lasts: 1.3, sound(s, at) { [1047, 1319, 1568].forEach((f, i) => s.note(f, at + i * 0.13, 0.3, 0.025, 'sine')); },
        draw(s, q) { const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)) + 2; show(s, 'yardtree', X, y); bulbs(s, X, y, TWIGS, i => q.k ? clamp((s.up - 0.1 - i * 0.07) / 0.25, 0, 1) : 0); } })]; };
    const skis = thing('skis', 0, -4.6), balls = thing('snowballs', 0, -4.4, { lip: 24, wide: 1.6 }), sledge = thing('sledge', 0, -4.6, { wide: 2.4 }), logs = thing('woodpile', 0, -4.7, { wide: 2, half0: 26 });

    // ═══ 1. BACK YARD ════════════════════════════════════════════════════════════════════════════════════════════════════════
    // The washing line. what: [picture, how far along it 0..1]. A gust of wind goes along it as you come by, and the legs fly up
    function line(what, long, more) {
        return x => {
            const list = what.map(([pic, at], i) => ({ pic, at, i })), z = -4.6;
            return [bare(x, z, long + 2), place(Object.assign({ kind: 'line', rank: 2, x, z, wide: long + 1.4, half: long * 14.5 + 8, sound(s, at) { s.whoosh(420, 900, 1, 0.07, at); },
                draw(s, q) {
                    const xa = s.X(q.x - long / 2, z), xb = s.X(q.x + long / 2, z), ya = s.Y(q.x - long / 2, z), yb = s.Y(q.x + long / 2, z), w = xb - xa;
                    if (q.under) q.under(s, q, lerp(xa, xb, q.sits), lerp(ya, yb, q.sits));
                    show(s, 'post', xa, ya); show(s, 'post', xb, yb);
                    const Y = t => lerp(ya, yb, t) - 73 + 5 * Math.sin(Math.PI * t);
                    for (let d = 0; d < w; d += 4) s.rect(xa + d, Y(d / w), 4, 1, '#4e4a62');
                    for (const o of list) {
                        const X = Math.round(lerp(xa, xb, o.at)), y = Math.round(Y(o.at)), t = s.up - o.i * 0.13, u = t / 1.1, f = t > 0 && u < 1 ? Math.min(3, Math.ceil(Math.sin(u * Math.PI) * 3.2)) : 0;
                        if (o.pic === 'sock') { show(s, 'sock' + (f ? 1 + (Math.floor(t * 6) & 1) : 0), X, y); continue; }
                        show(s, o.pic + f, X, y); if (f) bits(s, X, y + 58, t, 5, o.i);
                    }
                    if (q.under && s.up > 0.3 && s.up < 1.3) s.say('WOOF', lerp(xa, xb, q.sits) + 17, lerp(ya, yb, q.sits) - 38);      // in front of the line, or it goes through what he says
                } }, more))];
        };
    }
    // He sits under it and looks up at the red ones
    const longing = { sits: 0.29, under(s, q, X, y) { show(s, 'dogsit', X, y); }, sound(s, at) { woof(s, at + 0.25); } };
    const woof = (s, at) => { s.note(300, at, 0.14, 0.05, 'sawtooth', [430, 190], 0.015); s.note(270, at + 0.24, 0.17, 0.05, 'sawtooth', [390, 160], 0.015); };

    // The house is asleep. As you come by a shutter opens, and somebody looks out; at the next house two are up already, then the third, and last of all the cat
    const house = x => {
        const z = -5.6, at = [-52, -12, 54];
        return [bare(x, z, 7), place({ kind: 'house', rank: 2, x, z, wide: 6.4, half: 80, sound(s, t) { s.note(190, t, 0.08, 0.06, 'square', 120); s.note(700, t + 0.17, 0.16, 0.025, 'sine', 900, 0.02); },
            draw(s, q) {
                const X = s.X(q.x, z), base = foot(s, q.x, z, 76), y = base - 9, was = q.nth * 2, n = was + q.k; smoke(s, X + 41, y - 98, 0.2); show(s, 'house', X, y);
                for (let i = 0; i < 3; i++) { if (n > i) rise(s, 'peep' + (i + 1), X + at[i], y - 14, i < was ? 1 : comes(s, q, 0.12)); show(s, n > i ? 'open' : 'shut', X + at[i], y - 13); }
                if (n > 2) rise(s, 'peep4', X, y - 66, was > 2 ? 1 : comes(s, q, 0.9));
                bed(s, q.x, z, 78, base);
            } })];
    };

    // The dog at home: he looks out at the door. At the last one somebody else has moved in
    const kennel = x => {
        const z = -4.5;
        return [bare(x, z, 3), place({ kind: 'kennel', rank: 2, lasts: 1.4, x, z, wide: 3, half: 34, sound(s, at, q) { if (q.last) s.note(900, at, 0.12, 0.028, 'sine', 1300, 0.015); else woof(s, at); },
            draw(s, q) {
                const X = s.X(q.x, z), y = foot(s, q.x, z, 28), r = q.k ? pop(s, 0.05, 1.3) : 0, dark = s.calm ? 1 : (s.t * 0.4 + q.x) % 1;
                show(s, 'bowl', X + 46, Math.round(s.Y(q.x + 1.6, z))); show(s, 'doghouse', X, y);
                if (r) rise(s, q.last ? 'bunny1' : 'dogpop', X, y - 3 - Math.round(r * 5), r);
                else if (dark < 0.94) { const c = q.last ? '#f8a27f' : '#fff'; s.rect(X - 5, y - 17, 3, 3, c); s.rect(X + 3, y - 17, 3, 3, c); }      // two eyes in the dark
                show(s, 'doorsnow', X, y + 2); if (!q.last && r > 0.9) s.say('WOOF', X + 27, y - 36);
                bed(s, q.x, z, 28, y + 3);
            } })];
    };

    // Three red hats in the snow, and two eyes under each. One after the other they come up to have a look at you, and go down again
    const gnomes = x => {
        const z = -4.4;
        return place({ kind: 'gnomes', x, z, wide: 3.4, half: 46, lasts: 1.7, sound(s, at) { [392, 494].forEach((f, i) => s.note(f, at + i * 0.17, 0.18, 0.06, 'triangle')); },
            draw(s, q) {
                for (let i = 0; i < 3; i++) {
                    const gx = q.x + (i - 1) * 1.15, X = s.X(gx, z), y = Math.round(s.Y(gx, z)) + (i === 1 ? 4 : 0), a = q.k ? pop(s, i * 0.16, 0.9) : 0, whole = s.size('gnome').ay + 1;
                    if (a) rise(s, 'gnomehop', X, y, lerp(22 / 51, 0.86, a));
                    else {
                        rise(s, 'gnome', X, y, 0.8); const eye = y + whole - Math.round(whole * 0.8) - 21;
                        if (!s.calm && (s.t * 0.3 + i * 0.3 + q.x) % 1 < 0.05) for (const d of [-5, 3]) { s.rect(X + d, eye, 3, 1, '#fbd3ae'); s.rect(X + d, eye + 1, 3, 1, '#e39a78'); }      // he blinks
                    }
                    s.rect(X - 14, y - 3, 28, 5, s.L.css.bankHi); s.rect(X - 11, y - 5, 22, 3, s.L.css.hi);
                }
            } });
    };

    // Robins on the bird house, and as you come by one more flies in. house, bird: their pictures; on the farm the one is of gingerbread and the others are of peppermint
    const SEATS = [[-12, -36], [12, -36], [0, -63], [-24, 0], [22, 0], [30, 0], [-32, 0]];
    const robins = (house, bird) => x => {
        const z = -4.8;
        return [bare(x, z, 2), place({ kind: 'robins', x, z, wide: 2, half: 34, sound(s, at) { s.note(1500, at + 0.5, 0.09, 0.03, 'sine', 2100, 0.01); s.note(1700, at + 0.68, 0.1, 0.03, 'sine', 2300, 0.01); },
            draw(s, q) {
                const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)), was = Math.min(SEATS.length - 1, 2 + q.nth), n = was + q.k; show(s, house, X, y);
                for (let i = 0; i < n; i++) { const [a, b] = SEATS[i], u = i < was ? 0 : Math.max(0, 1 - s.up / 0.9); show(s, bird + (u ? 2 : 1), X + a - Math.round(u * 96), y + b - Math.round(Math.sin(u * 1.6) * 62), !u && a < 0); }
            } })];
    };
    const mail = (dx, z) => x => still({ x: x + dx, z, wide: 1.4, draw(s, q) { const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)); show(s, 'mailbox', X, y); show(s, 'mailflag', X + 15, y - 36); } });      // the flag is up: there is something in it

    // Breakfast. As you come by one more sits down to the table, and lifts a mug to you; at the next window they are there already
    const kitchen = x => {
        const z = -5.4, who = ['nan', 'pop', 'kid'], at = [-24, 5, 29];
        return [bare(x, z, 6), place({ kind: 'kitchen', rank: 2, x, z, wide: 5.6, half: 70, lasts: 1.8, sound(s, t) { s.note(1180, t + 0.4, 0.16, 0.035, 'sine'); s.note(1480, t + 0.56, 0.2, 0.03, 'sine'); },
            draw(s, q) {
                const X = s.X(q.x, z), base = foot(s, q.x, z, 68), y = base - 9, was = Math.min(2, q.nth);
                show(s, 'chimney', X - 40, y - 82); smoke(s, X - 40, y - 111, 0.6); show(s, 'kitchen', X, y);
                for (let i = 0; i < was + q.k; i++) {
                    const mine = i === was, r = mine ? comes(s, q, 0.08) : 1, a = mine ? pop(s, 0.4, 1.4) : 0;
                    rise(s, who[i], X + at[i], y - 14, r); if (r > 0.6) rise(s, 'mug' + (i + 1), X + at[i] + 11, y - 15, 0.62 + 0.38 * a);
                }
                show(s, 'kitchenfront', X, y); bed(s, q.x, z, 70, base);
            } })];
    };

    // The shed. Its roof carries on where the ramp leaves off, so you jump off it; and out of the door, ahead of you, flies everything the winter needs
    const LOOT = [['homesledge', 9, 0.7, 62], ['lost', 11.4, 0.78, 74], ['m_skate0', 13.4, 0.86, 66], ['spade', 15.4, 0.94, 84], ['m_skate0', 14.2, 0.9, 70]];      // what, how far, how long in the air, how high
    function loot(m, i) {
        const [name, far, secs, high] = LOOT[i];
        return still({ x: m.x + far, z: i > 3 ? -5.2 : -5.6, wide: 2, draw(s, q) {
            const t = burst ? (s.race.tick - burst) / 60 - 0.04 - i * 0.13 : -1; if (t < 0) return;
            const u = Math.min(1, t / secs), X = lerp(s.X(m.x - 1.6, -4.6), s.X(q.x, q.z), u), ground = Math.round(s.Y(q.x, q.z)), y = lerp(s.Y(m.x - 1.6, -4.6) - 18, ground, u) - 4 * u * (1 - u) * high;
            show(s, name === 'spade' && u < 1 ? 'spadefly' : name, X, y); if (u === 1) { dent(s, X, ground, name === 'homesledge' ? 14 : 11); bits(s, X, ground - 4, t - secs, 7, i); }      // there it lies, the right way up
        } });
    }
    function shed(m, c) {
        const z = -4.35, x = m.x - 0.3;
        return [bare(x - 2, z, 6), still({ kind: 'shed', x, z, wide: 1, half: 90,
            draw(s, q) {
                const X = s.X(q.x, z), y = Math.round(s.Y(q.x - 1, z)) + 3; if (!burst && s.px > m.x - 7) { burst = s.race.tick; s.mine(2); s.note(240, 0, 0.09, 0.07, 'square', 160); s.whoosh(500, 1500, 0.4, 0.2, 0.03); }      // not before he is close enough to see where it all goes
                show(s, 'shed', X, y); if (burst) { show(s, 'sheddoor2', X, y); bits(s, X - 62, y - 14, (s.race.tick - burst) / 60, 9, 2); } else show(s, 'sheddoor', X, y);
                bed(s, q.x - 2, z, 60, y);
            } }), ...LOOT.map((_, i) => loot(m, i)),
        // and its wall on the near side, under the edge of the ramp
        still({ x: m.x, z: 3.72, near: true, draw(s, q) {
            const p = s.on(m.x, 3.72), base = low(c, m.x), a = m.a - 0.9, long = m.x - a;
            for (let d = 0; d < long * PX; d += 6) {
                const wx = a + d / PX, X = p.x - Math.round(long * PX) + d, t = d / (long * PX), y = p.y + Math.round((base - low(c, wx)) * TALL), h = Math.round(4 + 22 * t);
                s.rect(X, y + 1, 6, h + 1, s.INK); s.rect(X + 1, y + 3, 5, h - 2, d % 12 ? '#7a4e2e' : '#a87446'); s.rect(X, y + 1, 6, 2, d % 18 < 9 ? '#f68c28' : '#fff');
                s.rect(X, y + h - 1, 6, 5, s.L.css.bankHi); s.rect(X, y + h - 2 - d % 4, 6, 2, s.L.css.hi);
            }
        } })];
    }
    // He has got them. He runs along beside you for a while, the whole suit flying over his back, takes the heaps as they come, and is off ahead
    const thief = (a, b) => place({ kind: 'thief', x: a, z: -4.2, from: a, to: b, again: 1e9, rank: 2, sound(s, at) { woof(s, at); },
        draw(s, q) {
            const t = (s.px - q.from) / (q.to - q.from), ahead = t < 0.22 ? lerp(-9, 4.5, t / 0.22) : t < 0.75 ? 4.5 + 2 * Math.sin((t - 0.22) * 12) : lerp(4.5 + 2 * Math.sin(0.53 * 12), 29, (t - 0.75) / 0.25);
            const x = s.px + ahead, X = s.X(x, q.z), y = Math.round(s.Y(x, q.z)), h = s.c.heaps.find(p => x > p.a - 1.2 && x < p.b + 1.2), u = h ? (x - h.a + 1.2) / (h.b - h.a + 2.4) : 0, j = Math.round(4 * u * (1 - u) * 24), f = Math.floor(s.t * 9) & 1;
            if (q.k) s.mine(0.3); shade(s, X, y, 23); show(s, 'dogrun' + (j ? 3 : 1 + f), X, y - j);
            for (let i = 1; i < 5; i++) if (!j) s.rect(X - 26 - i * 9, y - (i * 5 + f * 3) % 6, 3, 2, '#fff');
        } });
    // And at the line he has them on, and one leap for joy
    const proud = x => place({ kind: 'proud', x, z: -4.45, wide: 2.6, loop: true, rank: 3, sound(s, at) { woof(s, at); },
        draw(s, q) { const X = s.X(q.x, q.z), y = Math.round(s.Y(q.x, q.z)), u = s.up / 0.45, a = u > 0 && u < 1 ? 4 * u * (1 - u) : 0, j = Math.round(a * 16); shade(s, X, y, 17); show(s, a ? 'dogjohnshop' : 'dogjohns', X, y - j); if (s.up < 1.2) s.say('WOOF', X + 26, y - j - 52); } });

    // Three wooden nutcrackers, side by side, each on his round stand. As you come by they greet you in turn: a jaw clacks, and up go mug and heart; the next one's camera
    // flashes, once and softly; the third shakes his maracas.
    // Hill 6 has them too: P.nuts(x, z, glow, still) is a place like any other, wherever it stands. glow: how much light falls on them at night, 0 .. 1;
    // still: once you are past this spot they only move and make no sound, because something else is about to be heard
    const JAW = [3, 5, 5, 5, 0, 3, 5, 5, 5, 5, 2], NUTS = 1.95, NUTUP = 0.8;      // how far his jaw is down, sixteen times a second; metres from one to the next; how long each of them has his arms up
    P.nutsGo = nutsGo; function nutsGo(s, q, late) { // late: so many seconds from now
        q.k++;
        const gap = s.W > s.H ? 0.3 : 0.16; for (let i = 0; i < 3; i++) { // upright they are soon past, so there they are quicker
            const at = 0.05 + i * gap + (late || 0); q.at[i] = s.t + at; if (s.px > q.still) continue;
            s.note([950, 1130, 1340][i], at + 0.25, 0.05, 0.07, 'square', [620, 740, 880][i]);      // wood on wood
            if (i === 1) { s.note(2700, at + 0.2, 0.02, 0.035, 'square', 1900); s.whoosh(5200, 3600, 0.09, 0.09, at + 0.22); }
            if (i === 2) for (let k = 0; k < 5; k++) s.whoosh(6200, 5000, 0.07, k % 2 ? 0.08 : 0.13, at + 0.08 + k * 0.12, 0.02);
        }
    }
    const GLOW = { lit: true, alpha: 1 }, wood = (s, q, name, X, Y) => { show(s, name, X, Y); if (q.glow) { GLOW.alpha = q.glow; s.put(name, X, Y, GLOW); } };
    const nuts = P.nuts = (x, z, glow, still) => [bare(x, z || -4.6, 6), place({ kind: 'nuts', rank: 3, lasts: 1.8, x, z: z || -4.6, wide: 6, half: 80, glow, still, at: [-9, -9, -9], hop(s, q) { nutsGo(s, q); },
        draw(s, q) {
            for (let i = 0; i < 3; i++) {
                const nx = q.x + (i - 1) * NUTS, X = s.X(nx, q.z), Y = Math.round(s.Y(nx, q.z)) + 2, t = s.t - q.at[i], up = q.k && t > 0 && t < NUTUP, jaw = Y + (up ? JAW[Math.floor(t * 16)] || 0 : 0);
                if (X < -60 || X > s.W + 60) continue;
                wood(s, q, 'nut' + (i + 1), X, Y);
                if (i === 0) { wood(s, q, 'nut1jaw', X, jaw); const a = up ? 2 : ''; wood(s, q, 'nut1mug' + a, X, Y); wood(s, q, 'nut1heart' + a, X, Y); }
                if (i === 1) { wood(s, q, 'nut2box', X, Y); if (!up) wood(s, q, 'nut2arm', X, Y); wood(s, q, 'nut2jaw', X, jaw); if (up) wood(s, q, 'nut2arm2', X, Y); if (q.k) flash(s, X + 1, Y - 19, t - 0.2); }
                if (i === 2) { const k = up ? 1 + (s.calm ? 0 : Math.floor(t * 8.3) & 1) : 0; wood(s, q, 'nut3shawl', X, Y); wood(s, q, 'nut3jaw', X, jaw); wood(s, q, 'nut3l' + k, X, Y); wood(s, q, 'nut3r' + (k && 3 - k), X, Y); }
                s.rect(X - 17, Y - 1, 34, 3, s.L.css.bankHi); s.rect(X - 13, Y - 2, 11, 2, s.L.css.hi); s.rect(X + 3, Y - 2, 9, 2, s.L.css.hi);      // a little snow against his stand
            }
        } })];
    function flash(s, x, y, t) { // one soft light that opens and is gone
        if (t < 0 || t > 0.36) return; const k = 1 - t / 0.36, r = Math.round(9 + 9 * (1 - k * k)); s.disc(x, y, r + 7, '#ffec96', 0.22 * k); s.disc(x, y, r, '#fff', (s.calm ? 0.35 : 0.7) * k);
        if (!s.calm && k > 0.35) { const l = Math.round(26 * k); s.rect(x - l, y, l * 2 + 1, 1, '#fff'); s.rect(x, y - (l >> 1), 1, l + 1, '#fff'); s.rect(x - (l >> 1), y - 1, l, 3, '#fff'); s.rect(x - 1, y - (l >> 2), 3, l >> 1, '#fff'); }
    }

    // Down on the near side, where only an upright picture reaches: what the children have lost. All of it under 30 high
    const PRINTS = [[0, 0], [9, 5], [21, -1], [30, 4], [42, -2], [51, 3], [63, -3], [72, 2]];
    const LOST = {
        hat(s, q, X, y) { show(s, 'lost', X, y); dent(s, X, y, 15); },
        mitten(s, q, X, y) { show(s, 'mitten', X, y); dent(s, X, y, 11); },
        prints(s, q, X, y) { const c = s.L.css.shadow; for (const [a, b] of PRINTS) { s.rect(X + a - 36, y + b, 6, 3, c); s.rect(X + a - 35, y + b - 1, 4, 5, c); } },
    };
    function lost(c, names) {
        const out = []; for (let x = 13, i = 0; x < c.length - 12; x += 15 + rng() * 8, i++) if (!c.creeks.some(q => x > q.a - 6 && x < q.b + 9)) { const draw = LOST[names[i % names.length]], z = 8.2 + rng() * 2.6; out.push(still({ x, z, wide: 2, near: true, draw(s, q) { if (s.W > s.H) return; const p = s.on(q.x, z, -0.13 - (z - 3.7) * 0.05); if (p.y < s.H + 30) draw(s, q, p.x, p.y); } })); }      // sideways the line with the flag is there
        return out;
    }

    // The street behind, a long way off, fast asleep. Every other house has a fire going
    const STREET = [['farhouse1', 74, 40, 52], ['fartree', 24], ['farhouse2', 62, 27, 55], ['fartree', 16], ['fartree', 40], ['farhouse3', 92, 55, 52], ['fartree', 30], ['farhouse2', 70, 27, 55], ['farhouse1', 78, 40, 52], ['fartree', 20], ['fartree', 26]], BLOCK = STREET.reduce((v, h) => v + h[1], 0);
    function street(s) {
        let x = -(s.far(9) % BLOCK) - 40; const y = s.horizon - 14;
        for (let k = 0; x < s.W + 60; k++) {
            const [name, room, cx, top] = STREET[k % STREET.length];
            if (x > -100) {
                show(s, name, x + (top ? 6 : 10), y);
                if (top && k % 4 < 2) for (let i = 0; i < 3; i++) { const t = s.calm ? i / 3 : (s.t * 0.14 + i / 3 + k * 0.3) % 1; s.disc(x + 6 + cx + Math.round(t * 8), y - top - 2 - Math.round(t * 16), 1 + Math.round(t * 2), '#f2f6ff'); }
            }
            x += room;
        }
        const at = s.far(9), css = s.L.css;      // the snow they stand in
        for (let d = 0; d < s.W; d += 6) { const Y = Math.round(y + 7 - 3 * Math.sin((d + at) * 0.021) - 2 * Math.sin((d + at) * 0.05)); s.rect(d, Y, 6, s.H * 0.2, css.bankLo); s.rect(d, Y, 6, 2, css.hi); }
    }

    // The gingerbread houses are made elsewhere (P.ginger). Here is the ground for them: x, and as many metres as they need, level and nothing before them.
    // Without that file there is a fence, and trees grow behind it. act: what goes on in the last of them as you come by, and it waits for its turn like the others.
    // Hills 3 and 6 ask for theirs here too (P.homes). z: how far across the hill, if not where they usually stand
    const ROOM = { cottage: 3.9, hall: 4.4, tower: 3.1, hut: 3.2, tree: 1.4, lolly: 1.1, fence: 1.05 };
    P.homes = ginger; function ginger(c, x, names, act, taken, loop, z) {
        const wide = names.reduce((v, n) => v + ROOM[n], 0) + 0.6, n = Math.floor(Math.min(wide, 5)); if (taken) taken.push([x - wide / 2, x + wide / 2]);
        if (!P.ginger) return fence('rail', n, 0.5 - n / 2, -5)(x);
        const all = P.ginger.row(names, { loop, z }).make(x), home = all.filter(o => o.kind === 'ginger').pop();
        all.forEach(o => { o.hop = undefined; }); if (home) Object.assign(home, { rank: 2, lasts: act === 'man' ? 2.1 : 2.4, hop(s, q) { q.act = act; q.at = s.t; } }); return all;
    }

    P.LEVELS[1] = {
        cabins: [], pals: false, village: false,
        build(c, s) {
            rng = s.rng(c.length * 3 | 0);
            const d = third(c, 1, 2), end = c.length, m = c.ramps.find(q => q.x > d), roof = m ? m.x : d + (end - d) * 0.25, taken = shut(c).concat([[end - 4.6, end + 1]]), out = [], add = list => list.forEach(o => out.push(o));
            const set = (x, make, wide) => add(put(c, x * end / 587, make, wide, taken)), fled = Math.min(roof + 78, end - 40);      // the metres as they are on the hill of today
            if (m) { taken.push([m.x - 6, m.x + 17]); add(shed(m, c)); }
            // Something happens about every thirty metres. The opening picture: the line, and behind it the house, fast asleep
            set(7, line([['johns', 0.24], ['johnsb', 0.54], ['johnsc', 0.8]], 7), 8.4); set(15.6, house, 6.8); set(45, robins('birdhouse', 'robin'), 2.6); if (!P.ginger) set(72, gnomes, 4); add(ginger(c, 88, ['hut'], 'man', taken)); set(120, kennel, 3.6); set(152, kitchen, 6.2);
            // the line for the second time and for the last, with the dog under it. The nutcrackers. The house is awake
            set(183, line([['sock', 0.1], ['johns', 0.6], ['sock', 0.76], ['johnsc', 0.9]], 7.5, longing), 8.6); set(240, nuts, 6); set(276, house, 6.8); set(306, gnomes, 4); set(335, kitchen, 6.2);
            // the shed roof, and off with the washing: nothing in his way. Then the last breakfast, the nutcrackers once more, and home
            set(478, kitchen, 6.2); set(522, kennel, 3.6); set(553, nuts, 6); out.push(thief(roof + 20, fled), proud(end - 2.6));
            // and between them what stands still
            const post = group(mail(-1.9, -4.4), fence('pickets', 4, 0.2, -4.5)), spade = group(thing('spade', -1.2, -4.6), fence('pickets', 4, 0.6, -4.7)), long = fence('pickets', 6, 0, -4.6);
            add(dress(c, 20, third(c, 1, 1), [[post, 5.4, 1], [sledge, 2.8, 1], [spade, 5.4, 1], [logs, 2.4, 1], [balls, 2, 1], [long, 6.2, 1], [skis, 1.8, 1]], taken));
            add(dress(c, third(c, 1, 1), d, [[skis, 1.8, 1], [long, 6.2, 1], [balls, 2, 1], [post, 5.4, 1], [sledge, 2.8, 1], [logs, 2.4, 1], [spade, 5.4, 1]], taken));
            add(dress(c, d, end - 5, [[balls, 2, 1], [spade, 5.4, 1], [skis, 1.8, 1], [long, 6.2, 2], [post, 5.4, 2], [logs, 2.4, 1], [sledge, 2.8, 2]], taken));
            add(lost(c, ['hat', 'prints', 'mitten', 'prints']));
            for (const o of [tree(end + 22), sledge(end + 25), gnomes(end + 30)].flat()) out.push(Object.assign(o, { loop: true }));
            return number(out);
        },
        back: street,
    };
    // ═══ 2. PEPPERMINT PIG FARM ═════════════════════════════════════════════════════════════════════════════════════════════════════════
    // Mm-ooo-oh: more than a second of it, and one other may join in. Whoever hops again soon gets a short muh, or it would be one long drone
    let mooed = -9, two = false;
    const moo = (s, at, deep) => {
        const t = s.t + at, fresh = t > mooed + 4 || t < mooed - 1, long = fresh || t < mooed + 0.5 && !two; if (fresh) mooed = t; if (long) two = !fresh;
        if (long) s.note(deep ? 98 : 125, at, deep ? 1.25 : 1.1, 0.055, 'sawtooth', deep ? [132, 126, 90] : [172, 164, 112], 0.16); else s.note(deep ? 112 : 142, at, 0.28, 0.045, 'sawtooth', deep ? [124, 92] : [160, 118], 0.04);
        return long;
    };
    const COWS = ['cowa', 'cowb', 'cowc', 'cowa', 'cowb'];      // white with peppermints on her, pink with peppermints, and striped like a stick of rock
    // Along the fence, all looking at you. As you come by it goes down the row: each lifts her head, and at every herd one more of them has something to say.
    // At the second a peppermint dog has got in among them. He says WOOF
    const herd = x => {
        const z = -4.5, gap = 2.95, beat = i => 0.05 + i * 0.2;
        return [...Array.from({ length: 15 }, (_, i) => thing('rail', i - 7, -5.5)(x)), bare(x, z, 14), place({ kind: 'herd', rank: 2, lasts: 1.9, x, z, wide: 8.4, half: 205, sound(s, at, q) { moo(s, at, q.nth % 2); if (q.nth === 1) woof(s, at + beat(3)); },
            draw(s, q) {
                const guest = q.nth === 1 ? 3 : -1;
                for (let i = 0; i < 5; i++) {
                    const cx = q.x + (i - 2) * gap, X = s.X(cx, z), y = Math.round(s.Y(cx, z)) + (i % 2) * 2, t = s.up - beat(i), says = t > 0 && t < 0.8;
                    if (X < -60 || X > s.W + 60) continue;
                    if (i === guest) show(s, 'pmdog', X, y); else show(s, COWS[(i + q.nth) % 5] + (says ? 2 : 0), X, y);
                    if (!says && !s.calm && i !== guest) { const b = (s.t * 0.3 + i * 0.37) % 1; if (b < 0.16) { s.rect(X + 38 + b * 40, y - 32 - b * 20, 4, 3, '#fff'); s.rect(X + 43 + b * 50, y - 35 - b * 20, 2, 2, '#fff'); } }      // her breath
                    if (says && (i === guest || i % 2 === 0 && i <= q.nth * 2)) s.say(i === guest ? 'WOOF' : 'MOO', X + (i === guest ? 26 : 34), y - (i === guest ? 46 : 64));
                }
            } })];
    };
    const sign = x => still({ x, z: -4.6, wide: 1.6, draw(s, q) { show(s, 'cowsign0', s.X(q.x, q.z), Math.round(s.Y(q.x, q.z))); } });

    // The peppermint pig: poured candy, pink and very shiny. OINK, and the shine runs along her back. The first time she is on her own; the second time a little one is with her, the third time two
    const oink = (s, at, small) => { const f = small ? 1.7 : 1; s.note(196 * f, at, 0.1, 0.05, 'sawtooth', 262 * f, 0.02); s.note(233 * f, at + 0.13, 0.17, 0.055, 'sawtooth', [300 * f, 176 * f], 0.03); };
    const pig = x => {
        const z = -4.6, LITTLE = [[-3.1, -4.2, 0.45], [2.75, -4.1, 0.8]];        // where the little ones stand, and when it is their turn
        return [bare(x, z, 7.4), place({ kind: 'pig', rank: 2, lasts: 1.8, x, z, wide: 7.4, half: 92, sound(s, at, q) { oink(s, at); LITTLE.slice(0, q.nth).forEach(l => oink(s, at + l[2], true)); },
            draw(s, q) {
                const X = s.X(q.x, z), y = Math.round(s.Y(q.x, z)), says = b => q.k && s.up > b && s.up < b + 0.75, big = says(0.05);
                show(s, big ? 'pig1' : 'pig0', X, y); show(s, 'pighammer', s.X(q.x - 1.74, -4.15), Math.round(s.Y(q.x - 1.74, -4.15)));       // her little silver hammer stands in the snow beside her
                const run = q.k ? (s.up - 0.15) / 0.7 : -1; if (run > 0 && run < 1 && !s.calm) { const gx = Math.round(X - 26 + run * 52), gy = y - 47 + Math.round(Math.abs(run - 0.5) * 8), l = run < 0.2 || run > 0.8 ? 1 : 3; s.rect(gx - l, gy, l * 2 + 1, 1, '#fff'); s.rect(gx, gy - l, 1, l * 2 + 1, '#fff'); }      // the shine
                LITTLE.slice(0, q.nth).forEach(([dx, lz, b], i) => { const lx = q.x + dx, up = says(b); show(s, up ? 'piglet1' : 'piglet0', s.X(lx, lz), Math.round(s.Y(lx, lz)) - (up && !s.calm && s.up < b + 0.3 ? Math.round(Math.sin((s.up - b) / 0.3 * Math.PI) * 5) : 0), i === 1); });
                if (big) s.say('OINK!', X + 40, y - 60); else { const l = LITTLE.slice(0, q.nth).find(l => says(l[2])); if (l) s.say('OINK!', s.X(q.x + l[0], l[1]) + (l[0] < 0 ? 12 : -8), Math.round(s.Y(q.x + l[0], l[1])) - 40); }
            } })];
    };

    // ── the mill ──
    const wetY = (s, c, q, z) => Math.round(s.on(q.a, z, q.y - 0.16 - low(c, q.a)).y);      // how high the water of this brook is, there
    // Gingerbread too, and its wheel has spokes of rock. It stands at the edge, on the side where no ramp is. It has frozen up: the wheel hangs in the ice, and the snow is up to the latch
    function mill(c, q) {
        const left = !c.ramps.some(m => m.x > q.a - 9 && m.x < q.a + 1), z = -5.3, x = left ? q.a - 1.75 : q.b + 1.75, way = left ? 1 : -1;
        return [bare(x, z, 6), still({ kind: 'mill', x, z, wide: 9, half: 122, draw(s) {
            const X = s.X(x, z), y = foot(s, x, z, 50), w = wetY(s, c, q, z), ax = X + way * 86, ay = w - 33;
            smoke(s, X - way * 20, y - 96, 0.4); show(s, 'mill', X, y, !left); bed(s, x, z, 64, y); show(s, 'wheelice', ax, ay); show(s, 'gutterice', ax - way * 26, ay - 50, !left);
            s.rect(ax - 40, w - 2, 80, 6, '#ceecff'); s.rect(ax - 36, w - 3, 72, 2, '#fff'); s.rect(ax - 34, w + 4, 68, 2, '#68c4ee'); s.rect(ax - 22, w + 1, 15, 1, '#fff'); s.rect(ax + 9, w + 2, 18, 1, '#9bd3fb');      // the ice it hangs in
        } })];
    }

    // ── the barn, gingerbread with gumdrops on the roof, with a wreath and a string of lights. As you come by the door opens, and there is the farmer with his lantern. He has been with them too long
    const BEAM = [[-53, -53, 0], [-43, -51, 1], [-33, -55, 2], [-24, -53, 3], [-14, -51, 0], [-4, -54, 1], [4, -54, 2], [14, -51, 3], [24, -53, 0], [33, -55, 1], [43, -51, 2], [53, -53, 3]];
    const barn = x => {
        const z = -5.5;
        return [bare(x, z, 7), place({ kind: 'barn', rank: 2, lasts: 2.2, x, z, wide: 6, half: 74, sound(s, at, q) { s.note(125, at, 0.12, 0.07, 'square', 80); if (q.last) moo(s, at + 0.3, true); else s.note(420, at + 0.3, 0.2, 0.04, 'triangle', 560, 0.02); },
            draw(s, q) {
                const X = s.X(q.x, z), y = foot(s, q.x, z, 70), open = q.k && s.up < 2.2, sway = s.calm ? 0 : Math.round(Math.sin(s.t * 5));
                show(s, 'barn', X, y); show(s, 'barnyule', X, y); bulbs(s, X, y, BEAM, () => 1);
                if (open) { show(s, 'farmer1', X + sway, y - 1, false, true); show(s, 'openl', X, y); show(s, 'openr', X, y); if (q.last && s.up > 0.3) s.say('MOO', X + 26, y - 62); }
                else { show(s, 'barnl', X, y); show(s, 'barnr', X, y); s.rect(X - 1, y - 45, 2, 45, '#ffec96'); }
                bed(s, q.x, z, 70, y);
            } })];
    };

    // The hills behind: pastures, a barn here and there, and cows a long way off
    const ridge = u => 9 * Math.sin(u * 0.011) + 5 * Math.sin(u * 0.027 + 2);
    function pasture(s) {
        const at = s.far(8), base = s.horizon - 12, css = s.L.css;
        for (let x = 0; x < s.W; x += 6) { const y = Math.round(base - ridge(x + at)); s.rect(x, y, 6, s.H * 0.2, css.bankLo); s.rect(x, y, 6, 2, css.hi); }
        const first = Math.floor((at - 40) / 46);
        for (let k = first; k * 46 < at + s.W + 40; k++) {
            const x = k * 46 - at, b = ((k * 7) % 13 + 13) % 13, y = Math.round(base - ridge(x + at));
            if (b === 3) { show(s, 'farbarn', x, y - 6, false, true); continue; } if (b === 5 || b === 9) { show(s, 'fartree', x, y - 8); continue; } if (b === 4) continue;
            show(s, 'farcow0', x + b, y + 4 + (b * 5) % 7, b % 2);
        }
    }
    // The moon comes nearer all along the last third. She has a face, and it is asleep, until somebody drives past
    let moonFrom = 1e9, moonTo = 1e9, off = -99; const RIDE = 5.4;      // off: when the sleigh set out
    const SPOTS = [[-0.62, -0.3, 0.16], [0.3, -0.66, 0.13], [0.66, 0.3, 0.18], [-0.5, 0.56, 0.12]];
    function moonrise(s) {
        const near = s.smooth(clamp((s.px - moonFrom) / (moonTo - moonFrom), 0, 1)); if (s.px < moonFrom) return;
        const mx = Math.round(s.W * 0.62), ride = (s.t - off) / RIDE, awake = ride > 0.2 && ride < 0.95, r = Math.round(lerp(13, 38, near)), my = Math.round(s.horizon * 0.36 + near * 12);
        s.disc(mx, my, r + 2, '#ffec96'); s.disc(mx, my, r, '#fff3cf');
        for (const [a, b, q] of SPOTS) s.disc(Math.round(mx + a * r), Math.round(my + b * r), Math.max(1, Math.round(q * r)), '#e6d6b0');
        const fy = my - Math.round(r * 0.2), e = Math.round(r * 0.3), k = Math.max(1, Math.round(r / 13));
        for (let d = -1; d < 2; d += 2) if (awake) { s.disc(mx + d * e, fy - k, k + 1, '#784224'); s.rect(mx + d * e, fy - 2 * k, k, k, '#fff'); } else s.rect(mx + d * e - k * 1.5, fy - k, k * 3, k, '#a4702c');
        if (awake) s.disc(mx, fy + Math.round(r * 0.34), k + 1, '#a4702c'); else { s.rect(mx - 2 * k, fy + r * 0.3, k * 4, k, '#a4702c'); s.rect(mx - 3 * k, fy + r * 0.3 - k, k, k, '#a4702c'); s.rect(mx + 2 * k, fy + r * 0.3 - k, k, k, '#a4702c'); }
        if (ride > 0 && ride < 1) show(s, 'sleigh' + (s.calm ? 0 : Math.floor(s.t * 5) & 1), lerp(-70, s.W + 70, ride), my + Math.round(r * 0.45 + (ride * 2 - 1.24) ** 2 * 26 + Math.sin(ride * 14) * 2), false, true);      // one sleigh, three reindeer, once
    }

    // Nobody stands there: it only says when the sleigh sets out, and for as long as it is in the picture nothing else happens
    const sleigh = x => ({ x, z: -8, from: x, to: x + 60, again: 1e9, draw: none, hop(s) { off = s.t; s.mine(RIDE); for (let i = 0; i < 6; i++) if (s.bells) s.bells(0.4 + i * 0.7, 0.012); else s.note(1568 + (i % 2) * 196, 0.4 + i * 0.7, 0.25, 0.012, 'sine'); } });

    P.LEVELS[2] = {
        cabins: [], pals: false, village: false,
        build(c, s) {
            mooed = -9; rng = s.rng(c.length * 3 | 0);
            const d = third(c, 2, 2), end = c.length, last = c.ramps[c.ramps.length - 1], top = last && last.x > d ? last.x : end - 14, taken = shut(c).concat([[top - 5, end + 1]]), out = [], add = list => list.forEach(o => out.push(o));
            const set = (x, make, wide) => add(put(c, x * end / 625, make, wide, taken)), town = (x, names, act) => add(ginger(c, x * end / 625, names, act, taken));      // the metres as they are on the hill of today
            off = -99; moonFrom = d; moonTo = Math.max(d + 20, end - 60);
            c.creeks.forEach((q, i) => { if (i !== 1) add(mill(c, q)); });
            // the gingerbread village, in three groups on level ground
            town(88, ['cottage', 'lolly', 'hut'], 'man'); town(326, ['tower', 'tree', 'hall'], 'glow'); town(491, ['fence', 'tree', 'fence']); town(580, ['hut', 'tree', 'cottage'], 'man');
            // the cow field, the mill creek, the barn hill: something happens about every thirty metres
            set(2.6, sign, 2); set(24, herd, 14.8); set(54, tree, 3); set(128, herd, 14.8); set(161, barn, 6.4); const birds = robins('gbbird', 'pmrobin'); set(226, birds, 2.6); set(280, tree, 3); set(372, herd, 14.8); set(419, barn, 6.4); set(462, birds, 2.6); out.push(sleigh(end * 0.8)); if (last && end - top > 16) out.push(...tree(end - 11));      // the last tree stands where you come down after the ramp
            set(68, pig, 7.8); set(270, pig, 7.8); set(441, pig, 7.8);
            // and between them what stands still
            const rails = fence('rail', 4, -1, -5), far = fence('rail', 6, -2, -5);
            add(dress(c, 4, third(c, 2, 1), [[sledge, 2.8, 1], [rails, 4.4, 1], [balls, 2, 1], [far, 6.4, 1], [skis, 1.8, 1]], taken));
            add(dress(c, third(c, 2, 1), d, [[rails, 4.4, 1], [balls, 2, 1], [far, 6.4, 1], [sledge, 2.8, 1], [skis, 1.8, 1], [logs, 2.4, 1]], taken));
            add(dress(c, d, top - 5, [[skis, 1.8, 1], [far, 6.4, 2], [logs, 2.4, 1], [rails, 4.4, 3], [sledge, 2.8, 1], [balls, 2, 2]], taken));
            add(lost(c, ['prints', 'hat', 'prints', 'mitten']));
            for (const o of ginger(c, end + 25, ['cottage', 'tree', 'tower'], 'man', null, true)) out.push(Object.assign(o, { loop: true }));
            return number(out);
        },
        sky: moonrise,
        back: pasture,
    };
})(typeof self !== 'undefined' ? self : this);
