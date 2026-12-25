// The elves: soft toys in red hats, sitting on top of things along all six hills. Looks only.
//
// They don't stand on the hill themselves. An elf waits for a picture that has a seat (SEATS), and is painted
// together with it: just after it if it sits on it, just before if it looks out from behind. So it is always
// exactly where its seat is, whatever that does, and with the seat goes the elf. Nothing else moves for them, and
// no tree makes room. The hills are built as before, and this file is loaded after them.
(function (root) {
    'use strict';
    const P = root.SnowPlaces; if (!P) return;
    const SIT = 1, LEAN = 2, PEEP = 3, LIE = 4;
    // Picture: where the edge is, from its foot, to the right and up; then who may be there. [x, up, ...] for one of them alone.
    const SEATS = {
        1: { house: [-33, 51, SIT, LEAN], kitchen: [34, 89, LEAN, SIT, LIE], doghouse: [0, 62, SIT], lid: [0, 25, SIT], post: [0, 81, LEAN, SIT], mailbox: [-2, 44, PEEP], pickets: [44, 28, PEEP], sledge: [-8, 18, LIE, SIT], shed: [-62, 62, LEAN] },
        2: { rail: [4, 30, SIT, LEAN], barn: [0, 117, SIT], mill: [0, 108, LEAN, SIT], cowsign0: [0, 72, PEEP], sledge: [-8, 18, LIE, SIT] },
        3: { h_sign: [-14, 53, LEAN, SIT], h_shop: [30, 58, SIT, LEAN], h_mail1: [0, 37, PEEP], h_sledge: [4, 34, PEEP], h_rack: [0, 57, LEAN, SIT] },
        4: { m_sign: [6, 72, PEEP], m_hut: [-30, 57, SIT, LEAN], m_wood: [-6, 36, LIE], m_hang1: [0, 50, LEAN], m_boat: [-10, 25, LEAN, SIT] },
        5: { slipper1: [-30, 39, PEEP], book: [6, 53, SIT, LEAN], mug: [19, 54, PEEP], zed3: [-8, 61, LIE] },
        6: { fence: [61, 23, PEEP], gate1: [-17, 78, SIT], mail1: [-8, 50, LEAN, SIT], sign1: [-6, 55, PEEP], woodpile: [0, 34, LEAN, SIT], barrel: [0, 28, SIT, LEAN], lpole: [0, 79, LEAN, SIT], den: [-6, 71, LIE, SIT], house0: [0, 105, SIT, LEAN], house1: [-34, 94, LIE], house3: [-12, 81, LIE, LEAN] },
    };

    const GB = { gb1: [0, 88, SIT, LEAN], gb2: [22, 37, LEAN, SIT], gb3: [0, 117, SIT, LEAN], gb4: [0, 72, LEAN, SIT] }; for (const n of [1, 2, 3, 6]) Object.assign(SEATS[n], GB);       // gingerbread houses, wherever they stand
    const KIN = { lid: 'doghouse', cowsign1: 'cowsign0', h_mail2: 'h_mail1', m_hang2: 'm_hang1', m_hang3: 'm_hang1', slipper2: 'slipper1', gate2: 'gate1', mail2: 'mail1', sign2: 'sign1' }, kin = n => KIN[n] || n;       // the same thing as it opens, turns or swings: the elf stays on it
    for (const n in SEATS) for (const k in KIN) if (!SEATS[n][k] && SEATS[n][KIN[k]]) SEATS[n][k] = SEATS[n][KIN[k]];
    const LAP = { 3: ['h_sledge', 28.5], 4: ['m_wood', 28] };       // where nothing with a seat comes round again after the line: this does, so many metres past it

    let real = null, now = null;       // the game's own put, and the place that is being painted
    function put(name, x, y, o) {
        const w = now, seat = w && w.seats[name]; if (!seat) { const r = real.call(this, name, x, y, o); if (w && w.up && name === w.up.on) paint(this, w); return r; }
        const m = w.x + (x - this.X(w.x, w.z)) / 29, id = kin(name), X = x + seat[0], Y = y - seat[1]; if (w.elf === undefined) w.elf = w.ask(w, id, seat, m);
        const e = w.elf && w.elf.name === id && (!w.up || w.up.x === X && w.up.y === Y) ? w.elf : null;       // one elf to a place, on the first of its seats that comes
        if (e && !w.up) w.up = { x: X, y: Y, m, on: name + 'on' };
        if (e && e.pose === PEEP && !w.up.done) { w.up.done = true; paint(this, w); }
        const r = real.call(this, name, x, y, o); if (e && e.pose !== PEEP) paint(this, w);       // again if its lit windows are laid over it
        return r;
    }
    const ACT = { [SIT]: ['wxwx', 'klkl'], [LEAN]: ['wxwx'], [PEEP]: ['wxwx'], [LIE]: ['klkl'] };
    const LOOK = { '1a': '1f', '2a': '2f', '2z': '2s', '3a': '3f', '4a': '4s', '4k': '4f', '4l': '4f' };       // the face to a picture; the others laugh
    function paint(s, w) {
        const e = w.elf, { x, y, m } = w.up;
        // still, but now and then one of them waves or kicks its legs, once, as you come by
        if (e.acts && s.px > m - 9 && s.px < m && s.t - e.at > 5) e.at = s.t;
        const t = s.t - e.at, act = t < 1.8 ? e.acts[(t / 0.23 | 0) % 4] : '';
        const f = e.pose + (!act ? e.rest : !s.calm ? act : act === 'w' || act === 'x' ? 'w' : e.rest);
        real.call(s, 'elf' + f, x, y, e);
        if (s.u > 0.45) real.call(s, 'elf' + (LOOK[f] || e.pose + 'g'), x, y, { flip: e.flip, lit: true, alpha: Math.min(1, (s.u - 0.45) * 2.5) * 0.6 });       // in the dark their faces are still found
    }

    function watch(o, how, w) { // whatever this place paints from now on is looked at
        const make = o[how];
        o[how] = function (s, q) {
            const was = now, mine = s.put !== put; if (mine) { real = s.put; s.put = put; }       // one place may paint others in between
            now = w; w.up = null; if (q) w.x = q.x; try { return make.call(this, s, q); } finally { now = was; if (mine) s.put = real; }
        };
    }
    for (const n in SEATS) {
        const L = P.LEVELS[n], build = L && L.build; if (!build) continue;
        L.build = function (c, s) {
            const list = build.call(this, c, s), rnd = s.rng(c.length * 13 + n * 7), step = c.length / 5, end = c.length + 6, elves = [];
            if (LAP[n] && s.size(LAP[n][0]).w) { const [name, d] = LAP[n], x = c.length + d; if (!list.some(o => o.loop && Math.abs(o.x - x) < 4)) list.push({ x, z: -5, loop: true, draw(s, o) { s.put(name, s.X(o.x, o.z), s.Y(o.x, o.z)); } }); }
            // Is there an elf on this one, m metres down the hill? Asked when it first comes into the picture. About five down the hill, spread out,
            // one or two on the winner's lap, no two alike one after the other unless they are far apart, and none behind something that stands in front
            const ask = (w, name, seat, m) => {
                const last = elves[elves.length - 1], k = elves.length, x = m + seat[0] / 29, late = m > end, alike = e => e.name.slice(0, 5) === name.slice(0, 5), poses = seat.slice(2);
                if (late ? elves.filter(e => e.x > end).length > 1 : m < 4 || k > 4 || k && m < (k - 0.2) * step) return null;
                if (elves.some(e => Math.abs(e.x - m) < (late ? 9 : step * (alike(e) ? 1.2 : 0.25))) || list.some(q => !q.near && q.z > w.z + 0.2 && Math.abs(q.x - x) < (q.wide > 2 ? q.wide * 0.82 : 1.2))) return null;
                const free = poses.filter(p => !last || p !== last.pose), pose = free.find(p => !elves.some(e => alike(e) && e.pose === p)) || free[0] || (Math.abs(m - last.x) > step && poses[0]); if (!pose) return null;
                const e = { x: m, name, pose, flip: rnd() < 0.5, rest: pose === LEAN && rnd() < 0.5 ? 'z' : 'a', acts: k % 3 < 2 ? ACT[pose][k % ACT[pose].length] : '', at: -99 };
                elves.push(e); return e;
            };
            for (const o of list) if (!o.near) { const w = { x: o.x, z: o.z, seats: SEATS[n], ask, elf: undefined, up: null }; for (const how of ['draw', 'paint']) if (o[how]) watch(o, how, w); }
            return list;
        };
    }
})(typeof self !== 'undefined' ? self : this);
