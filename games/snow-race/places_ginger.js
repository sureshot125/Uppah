// Gingerbread houses, for whichever hill wants some. places.js says how a place works; here they are only made, the hills say where they stand.
//
//   SnowPlaces.ginger.cottage(x, o)    the one from the picture book: a steep gable with a peppermint in it
//                    .hall(x, o)       the long one, side on, with smoke from a stick of rock
//                    .tower(x, o)      the tall one, a waffle cone for a roof
//                    .hut(x, o)        the small one, two slabs that lean on one another, and a heart for a window
//                    .tree(x, o)  .lolly(x, o)  .fence(x, o)      a gumdrop tree, a lollipop (o.green: the green one), and a fence of canes (o.long: how many metres, 3 if missing; its SIZE is that of one)
//   Each gives a list of places, its middle at x. o, if any: { z,      how far across the hill: -5.4 if missing. What is small stands a little nearer than that
//                                                              act,    once, as you come by: 'man' looks round the door and waves, 'glow': the windows light up. Missing: nothing happens
//                                                              loop }  it comes round again past the line
//   .row(['tree', 'cottage', 'lolly'], o) = { wide, fits, make }: several side by side, their middle at x. fits(c, x): is it level enough there for each of them? make(x) gives the places. o.act is for the first house, never for two
//   .SIZE[name] = { wide, level }      metres of bank it takes, a little air on both sides with it; and how many pixels the bank may rise or fall over that. Half as much again, and a window is in the snow
//   .fall(c, x, wide)                  how many it does there: put a house only where that is not more than its level
//
// They stand still, always. Only one of them does something at a time, only when it comes into the picture, and it asks nothing of the button.
(function (root) {
    'use strict';
    const P = root.SnowPlaces, PX = 29, TALL = 26.7, SKEW = 0.32, none = () => {};      // as in game.js: pixels to a metre, along and up
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
    const low = (c, x) => root.SnowRules.groundY(c, 'low', Math.max(0, x)), bank = (c, x) => low(c, x) * 0.72 + root.SnowRules.grade(c, Math.max(0, x)) * 0.28;
    const dusk = s => clamp((s.L.u - 0.35) / 0.4, 0, 1);      // how much evening it is. The windows are fully lit before it is dark
    const GLOW = { lit: true, alpha: 1 };
    const show = (s, name, x, y, lit) => { GLOW.alpha = 1; return s.put(name, x, y, lit ? GLOW : undefined); };
    const faint = (s, name, x, y, a) => { if (a > 0.02) { GLOW.alpha = Math.min(1, a); s.put(name, x, y, GLOW); } };

    // The bank slopes and a house doesn't: it stands so deep that it hardly sticks out on the low side,
    const foot = (s, x, z, half) => Math.round(Math.max(s.Y(x, z), Math.max(s.Y(x - half / PX, z), s.Y(x + half / PX, z)) - 7));
    // and snow is heaped against it, in the colour the bank has there. Only the way to the door is kept clear
    function bed(s, x, z, half, y, door) {
        const X = s.X(x, z), css = s.L.css, slope = s.race.T.slope * 0.6;
        for (let d = -half - 20; d < half + 20; d += 4) {
            const m = d + 2, wx = x + m / PX, g = Math.round(s.Y(wx, z)), out = clamp((Math.abs(m) - half) / 20, 0, 1), way = clamp((Math.abs(m - door) - 10) / 9, 0, 1), lit = low(s.c, wx + 0.3) - low(s.c, wx - 0.3) + slope < 0.03;
            const lump = 4 + 2 * Math.sin(m * 0.17 + x) + 1.4 * Math.sin(m * 0.41 + x * 3), wall = Math.min(g - 1, y - lump), top = Math.round(lerp(lerp(y - 1, wall, way * way * (3 - 2 * way)), g, out * out * (3 - 2 * out))), end = Math.max(g, Math.abs(m) < half + 8 ? y : 0) + 3; if (end - top < 3) continue;
            s.rect(X + d, top, 4, end - top, lit ? css.bankHi : css.bankLo); if (g - top > 1 || !out) s.rect(X + d, top, 4, 2, lit ? css.hi : css.bankHi);
        }
    }
    const bare = (x, z, wide, loop) => ({ x: x + (-8 - z) * SKEW, z: -8, wide, loop, draw: none });      // no tree behind it either
    function smoke(s, x, y, seed) {
        for (let i = 0; i < 4; i++) { const t = s.calm ? i / 4 : (s.t * 0.24 + i / 4 + seed) % 1, r = 2 + Math.round(t * 3), X = Math.round(x + t * 9 + (s.calm ? 0 : Math.sin(t * 6 + seed) * 2)), Y = Math.round(y - 3 - t * 24); s.disc(X - 1, Y + 1, r, '#cfdcfa'); s.disc(X, Y, r - (r > 3 ? 1 : 0), '#fff'); }
    }

    // half: how far its walls go to either side. door: where the middle of it is. panes: its windows, and how far their light goes (a halo). smoke: its chimney
    const HOUSE = {
        cottage: { pic: 'gb1', wide: 3.9, half: 37, door: 0, panes: [[-25, -18, 2], [25, -18, 2]] },
        hall: { pic: 'gb2', wide: 4.4, half: 46, door: -20, panes: [[9, -14, 2], [31, -14, 2]], smoke: [28, -90] },
        tower: { pic: 'gb3', wide: 3.1, half: 25, door: 0, panes: [[0, -50, 3]] },
        hut: { pic: 'gb4', wide: 3.2, half: 38, door: 0, panes: [[0, -40, 2]] },
    };
    const SIZE = { tree: { wide: 1.4 }, lolly: { wide: 1.1 }, fence: { wide: 1.05 } };
    for (const n in HOUSE) SIZE[n] = { wide: HOUSE[n].wide }; for (const n in SIZE) SIZE[n].level = Math.round(SIZE[n].wide * 6);

    // ── what happens as you come by ──────────────────────────────────────────────────────────
    const ACT = { man: 2.1, glow: 2.4 }; let busy = -9;      // until when one of them is at it
    function meet(s, q, X) { // seconds since it began, or -1. Once each time it comes into the picture
        if (s.t - q.last > 1 || s.t < q.last) q.at = -9; q.last = s.t;
        if (q.act && q.at < 0 && X < s.W * (s.W > s.H ? 0.84 : 0.96) && X > s.W * 0.4 && (s.t > busy || s.t < busy - 9)) { q.at = s.t; busy = s.t + ACT[q.act] + 0.6; }
        return q.at < 0 ? -1 : s.t - q.at;
    }
    // He looks round the door, sees that it is you, comes out as far as the step and waves
    function man(s, x, y, t) {
        if (t < 0 || t > ACT.man) return; show(s, 'gbdoor', x, y, true);
        const u = t < 0.1 ? 0 : t < 0.25 ? (t - 0.1) / 0.3 : t < 0.5 ? 0.5 : t < 0.62 ? 0.5 + (t - 0.5) / 0.24 : t < 1.85 ? 1 : 1 - (t - 1.85) / 0.15; if (u <= 0) return;
        const hand = u < 1 ? 1 : s.calm ? 2 : 2 + (Math.floor(t * 6) & 1), c = s.ctx;
        c.save(); c.beginPath(); c.rect(x - 7, y - 26, 15, 30); c.clip(); show(s, 'gbman' + hand, x + Math.round((1 - u) * 15), y, true); c.restore();
    }
    const shine = (s, x, y, a) => { const c = s.ctx; c.fillStyle = '#ffbe68'; c.globalAlpha = a; for (let r = 0; r < 6; r++) c.fillRect(Math.round(x - 8 - r * 1.6), y + r * 2, Math.round(16 + r * 3.2), 2); c.globalAlpha = 1; };      // the light that falls out on the snow

    const house = name => (x, o) => {
        const h = HOUSE[name], z = o && o.z || -5.4;
        return [bare(x, z, h.wide - 0.4, o && o.loop), { kind: 'ginger', name, x, z, wide: h.wide, half: h.half + 10, act: o && o.act, loop: o && o.loop, at: -9, last: -9, hop: none, draw(s, q) {
            const X = s.X(q.x, z), base = foot(s, q.x, z, h.half), y = base - 3, late = dusk(s), t = meet(s, q, X), e = q.act === 'glow' && t >= 0 ? Math.min(1, t / 0.45) * lerp(1, 0.3, clamp((t - 1.4) / 1, 0, 1)) : 0;
            if (h.smoke) smoke(s, X + h.smoke[0], y + h.smoke[1], 0.3);
            show(s, h.pic, X, y); faint(s, h.pic, X, y, late * 0.5);      // their own windows light the walls, or at night gingerbread would be mud
            faint(s, h.pic + 'on', X, y, Math.max(late, e)); for (const [a, b, r] of h.panes) faint(s, 'halo' + (r + (e > 0.5 ? 1 : 0)), X + a, y + b, late * 0.16 + e * 0.34);
            const open = q.act === 'man' && t >= 0 && t < ACT.man; if (open) man(s, X + h.door, y, t);
            bed(s, q.x, z, h.half, base, h.door); if (open) shine(s, X + h.door, base, 0.36);
        } }];
    };

    // ── and what stands beside them ──
    const near = o => (o && o.z || -5.4) + 0.3;
    const lap = (s, X, y, half) => { const css = s.L.css; s.rect(X - half, y - 1, half * 2, 3, css.bankHi); s.rect(X - half + 2, y - 2, half - 2, 2, css.hi); s.rect(X + 2, y - 3, half - 4, 2, css.hi); };      // a little snow against its foot
    const bit = (x, o, half, draw) => ({ kind: 'gingerbit', x, z: near(o), wide: 1.1, half, loop: o && o.loop, hop: none, draw(s, q) { const X = s.X(q.x, q.z), y = Math.round(s.Y(q.x, q.z)) + 1; draw(s, X, y); lap(s, X, y, half); } });
    const G = P.ginger = {
        SIZE, fall: (c, x, wide) => { let hi = -1e9, lo = 1e9; for (let i = 0; i <= 8; i++) { const y = bank(c, x + (i / 8 - 0.5) * wide); hi = Math.max(hi, y); lo = Math.min(lo, y); } return (hi - lo) * TALL; },
        tree: (x, o) => [bit(x, o, 11, (s, X, y) => { show(s, 'gbtree', X, y); faint(s, 'gbtree', X, y, dusk(s) * 0.35); faint(s, 'gbtreeon', X, y, dusk(s)); })],
        lolly: (x, o) => { const name = o && o.green ? 'gblolly2' : 'gblolly1'; return [bit(x, o, 8, (s, X, y) => { show(s, name, X, y); faint(s, name, X, y, dusk(s) * 0.35); })]; },
        fence: (x, o) => { const n = o && o.long || 3; return Array.from({ length: n }, (_, i) => bit(x + (i - (n - 1) / 2) * 30 / PX, o, 15, (s, X, y) => show(s, 'gbfence', X, y))); },
        row(names, o) {
            const wide = names.reduce((v, n) => v + SIZE[n].wide, 0); return { wide, fits(c, x) { let at = x - wide / 2; return names.every(n => { const w = SIZE[n].wide; at += w; return G.fall(c, at - w / 2, w) <= SIZE[n].level; }); }, make(x) {
                const out = []; let at = x - wide / 2, act = o && o.act;
                names.forEach((n, i) => { const walls = n in HOUSE; out.push(...G[n](at + SIZE[n].wide / 2, Object.assign({}, o, { long: 1, green: i % 2 === 1, act: walls ? act : undefined }))); if (walls) act = undefined; at += SIZE[n].wide; });
                return out;
            } };
        },
    };
    for (const n in HOUSE) G[n] = house(n);
})(typeof self !== 'undefined' ? self : this);
