// What stands along hills 5 and 6: the sleeping giant and all he has beside his bed, and the village everybody
// is going home to. places.js says how this works. The pictures are drawn at game size; what moves is worked out
// from the clock and from when its turn began, never counted from frame to frame, so a slow phone sees the same thing.
(function (root) {
    'use strict';
    const P = root.SnowPlaces, RULES = root.SnowRules, FAR = 1e9, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const none = () => {};
    // where the k-th part of a level begins, in metres
    const part = (level, k, c) => { const l = RULES && RULES.LEVELS && RULES.LEVELS[level - 1], p = l && l.parts && l.parts[k]; return c.length * (k > 2 ? 1 : p ? p.from : k / 3); };
    const along = (level, k, f, c) => part(level, k, c) + (part(level, k + 1, c) - part(level, k, c)) * f;      // a share f of the way through it
    const low = (c, x) => c.low[clamp(Math.round(x * 10), 0, c.low.length - 1)];
    // A dry and fairly level spot for something so many metres wide, as near x as there is one, and not further off than reach. The hill's lists may be empty or change: then it just stands elsewhere.
    function spot(c, x, w, taken, reach) {
        const free = q => q > 3 && q < c.length - 2 && !c.creeks.some(k => q + w / 2 > k.a - 2.6 && q - w / 2 < k.b + 2.2) && !c.boughs.some(k => Math.abs(q - k.x) < w / 2 + 2.6) && !taken.some(k => Math.abs(q - k[0]) < (w + k[1]) / 2);
        let best = null, cost = 1e9;
        for (let d = 0; d <= (reach === undefined ? 9 : reach); d += 0.5) for (const q of d ? [x + d, x - d] : [x]) if (free(q)) { const v = d * 0.12 + Math.abs(low(c, q + w / 2) - low(c, q - w / 2) + w * 0.088) * 1.4; if (v < cost) { cost = v; best = q; } }
        if (best !== null) taken.push([best, w]);
        return best;
    }
    // Where a rider goes up: at the heaps, the brooks, the ramps, the snowballs and the parcels, and on the first swell. Those are sure. On the other swells he may.
    function upAt(c, a, b) {
        const all = [], out = [], wood = x => c.boughs.some(q => Math.abs(q.x - x) < 7);
        for (const q of c.heaps) all.push({ x: q.a, sure: true });
        for (const q of c.creeks) all.push({ x: q.a - 1, sure: true, water: q });
        for (const q of c.ramps) all.push({ x: q.x - 0.5, sure: true, ramp: true });
        for (const q of c.rollers) all.push({ x: q.a + 2, sure: true });
        for (const q of c.gifts) if (!c.forks.some(f => q.x > f.x0 && q.x < f.end)) all.push({ x: q.x - 2, sure: true, gift: true });
        for (const q of c.crests || []) if (!wood(q.x) && !c.forks.some(f => q.x > f.x0 - 2 && q.x < f.end)) all.push({ x: q.x - 2, sure: all.every(o => o.x > q.x) });
        all.sort((p, q) => p.x - q.x || (q.sure ? 1 : 0) - (p.sure ? 1 : 0));
        for (const o of all) { const l = out[out.length - 1]; if (!l || o.x - l.x > 7) out.push(o); else if (o.water && !l.water || o.sure && !l.sure) out[out.length - 1] = o; }
        return out.filter(o => o.x >= a && o.x < b);
    }
    // One soft sound at a time. But whoever has a voice, and a word in the picture, is not kept quiet by something that only tinkles: one voice comes on top
    let rang = -9, spoke = -9;
    const first = s => { if (s.t - rang < 0.15 && s.t >= rang) return false; rang = s.t; return true; };
    const ring = (s, freq, secs, vol, type, to, soft) => { if (first(s)) s.note(freq, 0.2, secs, Math.min(0.08, vol), type || 'triangle', to, soft); };
    const speaks = s => { if (s.t - spoke < 0.15 && s.t >= spoke) return false; spoke = rang = s.t; return true; };
    let baaed = -9;
    const baa = (s, freq) => { if (!speaks(s)) return; const soon = s.t < baaed + 2.5 && s.t >= baaed; if (!soon) baaed = s.t; for (let k = 0; k < (soon ? 2 : 6); k++) s.note(freq + 14 - k * 5, 0.2 + k * 0.09, 0.115, 0.05, 'sawtooth', freq - 12 - k * 5, 0.02); };       // it trembles; again soon, it is only short
    const turn = act => (s, o) => { if (o.at !== undefined) return; o.at = s.t; if (act) act(s, o); };       // what it does as you come by, once: places.js says when it is its turn. Whatever has none only stands there
    const ago = (s, o, late) => o.at === undefined ? 99 : s.t - o.at - (late || 0);
    const arc = (t, secs) => t > 0 && t < secs ? Math.sin(t / secs * Math.PI) : 0;       // up and down once
    const OPT = { lit: false, alpha: undefined, flip: false, high: undefined }, opt = (lit, alpha, flip, high) => { OPT.lit = lit; OPT.alpha = alpha; OPT.flip = !!flip; OPT.high = high; return OPT; };      // always the same one: nothing for the dustman
    const LIT = { lit: true }, FLIP = { flip: true }, NOHEIGHT = { high: 0 }, INK = '#1c1018';
    // Where the snow lies against the foot of each picture, from here to there. It is laid in the light of the hour: painted into the picture it went grey at night, a doormat.
    const LIP = { barrel: [-15, 15], bauble: [-23, 23], book: [-48, 54], candle: [-30, 38], cane: [-17, 17], crib: [-14, 14], den: [-48, 50], fence: [-30, 30], gate1: [-36, 36], gate2: [-36, 36], home: [-70, 80], homesledge: [-14, 16], house0: [-51, 51], house1: [-71, 71], house2: [-45, 43], house3: [-59, 59], hurdle: [-16, 16], lampstump2: [-20, 20], lpole: [-10, 10], mail1: [-10, 10], mail2: [-10, 10], mug: [-32, 40], shovel: [-21, 21], sign1: [-10, 10], slamp: [-10, 10], slipper1: [-52, 54], slipper2: [-52, 54], snowman1: [-14, 14], sock: [-14, 28], souppot: [-26, 26], stump: [-20, 20], teddyflop: [-44, 26], teddysit: [-36, 36], teddyup: [-36, 36], woodpile: [-30, 30], zed1: [-20, 17], zed2: [-27, 23], zed3: [-36, 30] };
    const foot = (s, n, x, y, o) => { const l = LIP[n]; if (!l) return; const back = o && o.flip, a = x + (back ? -l[1] : l[0]), w = l[1] - l[0], col = s.L.css.bankHi; s.rect(a + 2, y - 1, w - 5, 1, col); s.rect(a, y, w, 2, col); s.rect(a + 3, y + 2, w - 9, 1, col); s.rect(a + w * 0.16, y - 2, w * 0.2, 1, col); s.rect(a + w * 0.6, y - 2, w * 0.24, 1, col); };
    const stand = (s, n, x, y, up, o) => { s.put(n, x, y - Math.round(up || 0), o); foot(s, n, x, y, o); };      // a picture that stands in the snow; up: how far it is off the ground just now
    const HALO = { lit: true, alpha: 1 }, HALOS = [6, 9, 14, 19, 26, 32], HALOES = HALOS.map((r, k) => 'halo' + k);
    const glow = (s, x, y, r, a) => { let k = 0; while (k < 5 && HALOS[k + 1] <= r + 1) k++; HALO.alpha = a; s.put(HALOES[k], x, y, HALO); };      // the light round a lamp: one picture, seen through
    const inSight = (s, x) => x > s.W * 0.31 && x < s.W - 20;        // right of the rider's own balloon

    // ── 5. NAP TIME ──────────────────────────────────────────────────────────────────────────
    // The giant. All of him is in one row, measured from his heels: feet 0, belly 330, chin 640. He is as far
    // off as the mountains, so he slides by as slowly as they do: first the belly, then the beard, then the face.
    const TILT = 14 * Math.PI / 180, HEAD = [642, -76], TC = Math.cos(TILT) * 0.86, TS = Math.sin(TILT) * 0.86, faceX = (a, b) => HEAD[0] + a * TC - b * TS, faceY = (a, b) => HEAD[1] + a * TS + b * TC;      // from his upright face to where it lies on the pillow
    const giant = { c: null };
    const belly = u => u < 70 || u > 446 ? 0 : Math.sin((u - 70) / 376 * Math.PI);
    function slide(s, x) { // how many pixels he has slid to the left
        const c = giant.c, a = giant.a, b = giant.b, see0 = -s.W * 0.17, see1 = 640 - s.W * 0.78, see2 = 640 - s.W * 0.6, see3 = 640 - s.W * 0.34;
        return x < a ? s.lerp(see0, see1, clamp(x / a, 0, 1)) : x < b ? s.lerp(see1, see2, (x - a) / (b - a)) : s.lerp(see2, see3, Math.min(1, (x - b) / (c.length - b)));
    }
    const sneeze = s => { s.whoosh(700, 2200, 0.2, 0.13, 0, 0.16); s.whoosh(2400, 300, 0.7, 0.28, 0.18); };       // A, and then CHOO
    function moods(s) { // what is he doing just now?
        const g = giant, x = s.far(1), z = s.since('zoom'), end = g.c.length;
        g.up = s.t - g.at; if (g.boo < 0) { // the first ice after part three begins tickles too much. And if there is no ice, he sneezes all the same
            if (x > g.b + 2 && z < 3) g.boo = s.t - z; else if (x > g.b + (end - g.b) * 0.16) g.boo = s.t;
            if (g.boo >= 0) { g.from = s.px; sneeze(s); if (s.mine) s.mine(3); }
        }
        if (g.over < 0 && (x >= end - 9 && s.t - g.at > 0.6 || x >= end - 4)) { g.over = s.t; if (s.mine) s.mine(2); }       // turning over begins before the line, so you see it
        g.b0 = g.boo < 0 ? -1 : s.t - g.boo; g.o0 = g.over < 0 ? -1 : s.t - g.over; g.slept = g.o0 > 0.84;
        const over = s.smooth(clamp(g.o0 / 0.9, 0, 1)), left = s.W * 0.34, rest = s.W < s.H ? s.W * 0.8 : Math.min(left, s.W / 2 - 176);       // turning over he rolls to one side, so that none of him is behind the words at the top
        g.x0 = -Math.round(slide(s, x) + (left - rest) * over); g.y0 = s.horizon + 2;
        if (over > 0) { const snow = ridge(s, g.x0 + HEAD[0]); g.y0 = Math.round(s.lerp(g.y0, Math.min(g.y0, snow + 38 + Math.max(0, 54 - snow) - clamp((snow - 60) * 0.35, 0, 20)), over)); }       // and up on his pillow, till his smile is above the snow. Where there is hardly any sky he lies lower, or his shut eyes would be cut off at the top
        g.itch = g.boo >= 0 ? 0 : x > g.b ? 2 : x > g.a + (g.b - g.a) * 0.25 ? 1 : 0;       // his nose begins to tickle
        g.breath = s.calm ? 0 : Math.sin(s.t * 1.5);
        g.swell = g.itch === 2 ? 7 : 0; g.wave = Math.min(g.up, g.b0 >= 0 ? g.b0 : 9, g.o0 >= 0 ? g.o0 : 9) * 17;
        g.jelly = s.calm ? 0 : Math.max(g.does === 'sigh' ? 6 * Math.exp(-g.up * 2.4) : 0, g.b0 >= 0 ? 13 * Math.exp(-g.b0 * 1.6) : 0, g.o0 >= 0 ? 14 * Math.exp(-g.o0 * 1.3) : 0);
        g.nod = Math.round(g.breath * 1.3) - (g.itch === 2 ? 3 : 0) + (g.b0 > 0.12 && g.b0 < 0.9 ? 7 : 0) - Math.round(10 * arc(g.o0, 0.32) + 8 * arc(g.o0 - 0.32, 0.52));
        g.wink = g.o0 < 0 && is('wink', 1.4) ? g.winks % 3 === 0 ? 3 : 1 + g.winks % 2 : 0; if (g.wink) g.nod -= Math.round(8 * arc(g.up, 1.4));      // one eye opens, finds you, and shuts again; now and then both. He lifts his head for it, and smiles
    }
    const is = (what, secs) => giant.does === what && giant.up < secs;
    // Now and then he stirs in his sleep, when nobody beside his bed has his turn: a toe, or he smacks his lips, or his nose wrinkles; and after the sneeze he winks. What it would be just now, or nothing
    function stirs(s) {
        const g = giant, x = s.px; if (g.x0 === undefined || g.over >= 0 || x > g.c.length - 26) return ''; if (g.boo >= 0) return g.b0 > 3.5 ? 'wink' : ''; if (x > g.b - 18 || g.owls.some(o => x > o.x - 45 && x < o.x + 20)) return ''; if (g.itch) return 'nose';
        const toes = g.x0 > -30, lips = mouthAt(s) < s.W - 60; return !toes && !lips ? 'sigh' : toes && (!lips || g.n % 2 === 0) ? 'toes' : g.n % 4 === 1 ? 'hic' : 'smack';
    }
    const STIR = { toes: [120, 0.5, 0.06, 'sawtooth', [140, 84], 0.15], sigh: [120, 0.5, 0.06, 'sawtooth', [140, 84], 0.15], hic: [330, 0.12, 0.06, 'triangle', 700, 0.01], smack: [392, 0.16, 0.035, 'triangle', 330, 0.02], nose: [349, 0.4, 0.04, 'triangle', 494, 0.2], wink: [392, 0.16, 0.04, 'triangle', 587, 0.02] };
    const rise = u => belly(u) * (giant.breath * 4 + giant.swell + giant.jelly * Math.sin(u * 0.045 - giant.wave));
    const him = (s, n, x, y, o) => s.put(n, giant.x0 + x, giant.y0 + y, o), face = (s, n, a, b, o) => s.put(n, giant.x0 + faceX(a, b), giant.y0 + faceY(a, b) + giant.nod, o);
    const FEET = ['gifeet0', 'gifeet1', 'gifeet2'], NOSE = ['ginose0', 'ginose1', 'ginose2', 'ginose3'], SLEEPZ = ['sleepz1', 'sleepz2', 'sleepz3'];
    const mouthAt = s => giant.x0 + faceX(-66, 34);
    function snorer(s) {
        const g = giant; if (!g.c) return; moods(s);
        const { x0, y0, b0, o0 } = g, t = s.t, blow = b0 > 0.12 && b0 < 0.9;
        him(s, FEET[is('toes', 1.1) && !s.calm ? 1 + (g.up * 6 & 1) : 0], 0, 0);
        const q = s.put('giquilt', -9999, 0), aside = Math.round(34 * arc(o0 - 0.1, 1.1));       // the cover goes up and down in slices, so it can wobble like a jelly; and when he turns he takes it with him
        if (q) for (let u = 0; u < q.w; u += 6) { const w = Math.min(6, q.w - u); s.ctx.drawImage(q.c, u, 0, w, q.h, x0 + 66 - q.ax + u - aside, y0 - q.ay - Math.round(rise(u)), w, q.h); }
        if (o0 > 0.32 && !g.slept) { // right round he goes: his cheek, the back of him, his cheek again
            him(s, o0 > 0.5 && o0 < 0.66 ? 'giback' : 'giturn', HEAD[0], HEAD[1] + g.nod); him(s, 'gicap', HEAD[0], HEAD[1] + g.nod); face(s, 'owlwow', 84, 40); return;
        }
        him(s, 'gihead', HEAD[0], HEAD[1] + g.nod);
        if (b0 < 0.12 || g.slept) { // hat and owl are where they belong. Unless she is on a stump just now
            him(s, 'gicap', HEAD[0], HEAD[1] + g.nod - (g.itch === 2 ? 2 : 0));
            if (!g.owls.some(o => perch(s, o) > 0)) face(s, g.slept ? 'owlsleep' : is('hic', 1.4) ? 'owlshh' : g.itch ? 'owllook' : 'owlsleep', 84, 40);
        } else face(s, 'gituft', 0, -46);
        him(s, 'gihand', 400, -100 - Math.round(rise(334)));
        face(s, 'gibeard', 0, 40);
        for (let k = 0; k < 2; k++) {
            const a = k ? 28 : -28, open = g.wink & (k + 1);
            face(s, open ? 'gieyelaugh' : g.itch === 2 || b0 >= 0 && b0 < 1.1 || o0 >= 0 && !g.slept ? 'gieyetight' : 'gieyeshut', a, -6, k ? FLIP : undefined);
            if (open) { const me = s.on(s.px, 0, 0.8), dx = me.x - x0 - faceX(a, -6), dy = me.y - y0 - faceY(a, -6), d = Math.hypot(dx, dy) || 1; him(s, 'gipupil', faceX(a, -5) + dx / d * 6, faceY(a, -5) + g.nod + dy / d * 2); }
            if (g.wink) face(s, k ? 'gibrowr' : 'gibrowl', a, open ? -31 : -27); else face(s, 'gibrow', a, g.itch === 2 ? -34 : -30, k ? undefined : FLIP);
        }
        const smile = g.wink || g.slept, hic = is('hic', 0.9), smack = hic || is('smack', 0.9), near = s.px > g.b + 12, mouth = mouthAt(s) < s.W - 60;
        if (!smile) face(s, blow || g.itch === 2 && b0 < 0 && near ? 'gimouthhuge' : smack && !hic ? 'gimouthsmack' : 'gimouthsnore', 0, 52);
        face(s, smile ? 'gitashsmile' : blow || smack && (g.up * 6 & 1) ? 'gitash2' : 'gitash', 0, 34);
        face(s, NOSE[b0 >= 0 && b0 < 9 ? 3 : is('nose', 1) ? 2 : g.itch], 0, 14 - (is('nose', 1) ? 3 : 0));
        if (b0 >= 0.12 && !g.slept) parachute(s, b0);
        if (!g.itch && (b0 < 0 || b0 > 3) && (o0 < 0 || g.slept)) snores(s, t);
        if (smack && hic && mouth) s.say('HIC', mouthAt(s), y0 + faceY(-66, 34));
        if (g.itch === 2 && b0 < 0) s.say(near ? 'AAA' : 'A', x0 + faceX(-66, 26), y0 + faceY(-66, 26));
    }
    function snores(s, t) { // z z Z, out of his mouth and away over his belly
        for (let k = 0; k < 3; k++) {
            const u = s.calm ? k / 3 + 0.1 : (t * 0.22 + k / 3) % 1;
            s.put(SLEEPZ[u < 0.3 ? 0 : u < 0.6 ? 1 : 2], giant.x0 + faceX(-50, 30) - u * 120, giant.y0 + faceY(-50, 30) - u * 62 + (s.calm ? 0 : Math.sin(u * 9 + k) * 4), opt(false, u > 0.85 ? 0.5 : 1));
        }
    }
    // The nightcap comes down like a parachute with the owl hanging from it, and so slowly that it is only down when he turns over.
    function parachute(s, b0) {
        const g = giant, t = Math.min(1, (b0 - 0.12) / 0.9), down = clamp((s.px - g.from) / (g.c.length - 9 - g.from), 0, 1), sway = s.calm ? 0 : Math.sin(s.t * 0.8), over = g.o0 >= 0 ? s.smooth(clamp(g.o0 / 0.3, 0, 1)) : 0;
        const x = g.x0 + s.lerp(s.lerp(HEAD[0], HEAD[0] + 196, Math.sqrt(t)) + sway * 5, HEAD[0], over), y = g.y0 + s.lerp(HEAD[1] - Math.sin(t * Math.PI) * 40 - t * 14 + down * 34, HEAD[1], over);
        s.put('owlwow', x + 2 + sway * 2, y + 22); s.put('gicap', x, y);
    }
    // There is only one owl. When a stump comes along she flies over to it from his ear, and back when it has gone by. 0: she is with him, 1: on the stump, between: on her way
    function perch(s, o) {
        const x = s.X(o.x, o.z), W = s.W; if (s.calm) return x > -24 && x < W + 20 ? 1 : 0;
        return x > W * 0.74 ? s.smooth(clamp((W + 16 - x) / (W * 0.26), 0, 1)) : 1 - s.smooth(clamp((W * 0.28 - x) / (W * 0.5), 0, 1));
    }
    // The sneeze itself comes over the hill, but stays behind the riders
    function blast(s) {
        const g = giant; if (g.b0 === undefined || g.b0 < 0.12 || g.b0 > 2) return;
        const t = g.b0 - 0.12, x = g.x0 + faceX(0, 30), y = g.y0 + faceY(0, 30);
        for (let k = 0; k < 46; k++) {
            const a = k * 2.399, v = 90 + (k * 61 % 100) * 3, q = 1 - Math.exp(-t * 3), px = x + Math.cos(a) * v * q * 1.5 - 40 * q, py = y + Math.sin(a) * v * q * 0.5 + 60 * t * t - 20 * q, r = Math.round((2 + k % 5) * (1 - t / 2));
            if (r > 0 && t < 1.7) { s.disc(px, py, r + 1, k % 2 ? '#9eb4eb' : '#cfdcfa'); s.disc(px + 1, py - 1, r, '#fff'); }
        }
        if (t < 1.25) s.put('achoo', clamp(x - 150, 90, s.W - 84), Math.max(30, y - 58) - Math.round(6 * arc(t, 0.25)), LIT);      // to the left, over his sleeve: the red nose and the screwed-up eyes stay in the open
    }
    // The animals and things beside the bed. k: how many of its kind came before it. Most of it only stands there, and whoever does something does it once.
    const Z = -6.2, ZEDS = ['zed1', 'zed2', 'zed3'], FLAMES = ['flame0', 'flame1', 'flame2'], ZEDX = [-1.9, -0.6, 1.2];
    const flight = o => ({ x: o.x, z: o.z, from: o.x - 60, to: o.x + 60, draw(s) {
        const k = perch(s, o), g = giant; if (k <= 0 || k >= 1 || g.boo >= 0) return; if (s.mine) s.mine(0.3);
        s.put(s.t * 6 & 1 ? 'owlfly' : 'owlwow', s.lerp(g.x0 + faceX(84, 40), s.X(o.x, o.z), k), s.lerp(g.y0 + faceY(84, 40) + g.nod, s.Y(o.x, o.z) - 25, k) - Math.sin(k * Math.PI) * 30);
    } });
    const BEDSIDE = {
        slippers: { wide: 7.4, rank: 2, draw(s, o) { // one ear nodded over; and a mouse lives in the toe, and looks out
            for (let k = 1; k >= 0; k--) {
                const x = s.X(o.x + (k ? 1.9 : -1.7), o.z - k * 0.5), y = s.Y(o.x + (k ? 1.9 : -1.7), o.z - k * 0.5), t = k ? 99 : ago(s, o); stand(s, t < 1.6 ? 'slipper2' : 'slipper1', x, y);
                const h = Math.round(clamp(Math.min(t * 5, (1.6 - t) * 5), 0, 1) * 31); if (h > 0) s.put('mouse', x - 29, y - 33 + 31 - h, opt(false, undefined, false, h));
            }
        }, hop: turn(s => ring(s, 1175, 0.12, 0.035, 'triangle', 1568, 0.01)) },
        // Count them: as you come by one after the other goes over the hurdle. The last in the row is asleep, so they pile up on him
        flock: { wide: 7.6, rank: 3, lasts: 2, draw(s, o) {
            const step = 1.55, x0 = o.x - 3.1, t0 = o.at === undefined ? -1 : s.t - o.at, n = t0 < 0 ? 0 : Math.min(4, 1 + Math.floor(t0 / 0.46)), y4 = s.Y(x0 + step * 4, o.z + 0.3); stand(s, 'hurdle', s.X(x0 + step * 2.5, o.z), s.Y(x0 + step * 2.5, o.z));
            stand(s, 'sheepsleep', s.X(x0 + step * 4, o.z + 0.3), y4); if (!n || t0 > 2) s.put('sleepz1', s.X(x0 + step * 4, o.z) + 26, y4 - 26 - (s.calm ? 0 : Math.round((s.t * 0.7 % 1) * 8)));
            for (let i = 0; i < 3; i++) {
                const t = n ? clamp((t0 - (n - 1) * 0.46 - i * 0.04) / 0.36, 0, 1) : 1, a = Math.min(4, 2 - i + Math.max(0, n - 1)), b = Math.min(4, 2 - i + n), k = s.lerp(a, b, t), x = x0 + step * k, tier = (i + 1) * 17;
                const high = a !== b ? Math.sin(t * Math.PI) * (a === 2 || b === 4 ? 24 : 3) : 0, up = s.lerp(a >= 4 ? tier : 0, b >= 4 ? tier : 0, t);
                s.put(high > 5 ? 'sheepjump' : 'sheepstand', s.X(x, o.z + 0.3), s.Y(x, o.z + 0.3) - Math.round(high + up));
            }
        }, hop: turn(s => baa(s, 330)) },
        zeds: { wide: 5.6, draw(s, o) { for (let k = 0; k < 3; k++) { const x = o.x + ZEDX[k]; stand(s, ZEDS[k], s.X(x, o.z), s.Y(x, o.z)); } } },       // his snore has frozen
        teddy: { wide: 3.2, rank: 2, draw(s, o) { // he waves with both arms. The second time it is too much for him, and over he goes
            const t = ago(s, o); stand(s, o.k && o.at !== undefined && t > 0.9 ? 'teddyflop' : t < 1.4 ? 'teddyup' : 'teddysit', s.X(o.x, o.z), s.Y(o.x, o.z));
        }, hop: turn((s, o) => ring(s, 440, 0.2, 0.04, 'triangle', o.k ? 330 : 587, 0.02)) },
        candle: { wide: 2.8, draw(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); glow(s, x, y - 78, 26, 0.22); stand(s, 'candle', x, y); s.put(FLAMES[s.calm ? 0 : (s.t * 5 | 0) % 3], x, y - 67, LIT); } },
        mug: { wide: 3.4, draw(s, o) { // cocoa, and it steams
            const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); stand(s, 'mug', x, y);
            for (let q = 0; q < 2; q++) { const u = s.calm ? 0.4 : (s.t * 0.4 + q * 0.5) % 1; s.disc(x - 8 + q * 16 + Math.sin(u * 6 + q) * 3, y - 76 - u * 24, 2 + u * 2 | 0, '#cfdcfa', 0.5 - 0.4 * u); }
        } },
        book: { wide: 4, rank: 2, draw(s, o) { // it is a tent, and somebody in it reads late
            const t = ago(s, o), x = s.X(o.x, o.z), y = s.Y(o.x, o.z), h = Math.round(clamp(Math.min(t * 5, (1.6 - t) * 5), 0, 1) * 24);
            glow(s, x + 4, y - 10, 19, 0.2); stand(s, 'book', x, y); if (h) s.put('mouse', x + 5, y - h + 29, opt(false, undefined, false, h));
        }, hop: turn(s => ring(s, 1319, 0.12, 0.035, 'triangle', 1760, 0.01)) },
        owl: { wide: 3.6, rank: 2, draw(s, o) { // shh! And at the second stump he has had enough, and pulls his cap down
            const t = ago(s, o), on = t < 1.4, x = s.X(o.x, o.z), y = s.Y(o.x, o.z); stand(s, 'stump', x, y); if (perch(s, o) !== 1) return;
            s.put(on ? o.k ? 'owlno' : 'owlshh' : o.at === undefined ? 'owlsleep' : 'owllook', x, y - 25); if (on && inSight(s, x)) s.say(o.k ? 'SHHH!' : 'SHH', x + 18, y - 58); else if (o.at === undefined) s.put('sleepz1', x + 20, y - 66);
        }, hop: turn(s => { if (speaks(s)) s.whoosh(2500, 2000, 0.5, 0.11, 0.2, 0.08); }) },
        // and what somebody has put there for him, as it is Christmas
        cane: { wide: 1.8, draw(s, o) { stand(s, 'cane', s.X(o.x, o.z), s.Y(o.x, o.z)); } },
        bauble: { wide: 2.2, draw(s, o) { stand(s, 'bauble', s.X(o.x, o.z), s.Y(o.x, o.z)); } },
        parcels: { wide: 2.4, draw(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); s.put('h_boxes', x, y); s.put('h_lid', x - 2, y - 31); } },
        // Four Christmas trees: a frosted one with plum ribbon and a fairy; a tall green one with an angel, on a star of a cloth with bells to its points; one full of gingerbread, with a house on its tip; and one with lights of all colours, a red star, and something from everywhere. Their lights are turned low while he sleeps.
        // When the tree is well in the picture they climb, from the cloth up to whoever stands on the tip, and stay on. It waits for no turn, so nobody misses it, but keeps the others quiet as long. Each has the next line of the old song
        tree: { wide: 3.4, z: -5.4, draw(s, o) {
            const n = XMAS[o.k % XMAS.length], x = Math.round(s.X(o.x, o.z)), y = Math.round(s.Y(o.x, o.z)), c = s.ctx;
            if (o.at === undefined && x < s.W * (s.W < s.H ? 0.94 : 0.88)) { o.at = s.t; if (s.mine) s.mine(2); const late = first(s) ? 0.2 : 0.5; rang = s.t; n.song.forEach(([f, at]) => s.note(f, late + at * (s.W < s.H ? 0.22 : 0.3), 0.3, 0.032, 'triangle')); }
            const on = o.at !== undefined, up = !on ? 0 : s.calm ? 1 : clamp(ago(s, o) / 0.65, 0, 1);
            s.put(n.name, x, y); if (up < 1) s.put(n.on, x, y, opt(true, 0.3 + (s.calm ? 0 : 0.08 * Math.sin(s.t * 1.3 + o.k)))); if (!on) return;
            const h = Math.round(124 * up); if (up < 1) { c.save(); c.beginPath(); c.rect(x - 44, y - h, 88, h + 4); c.clip(); } s.put(n.on, x, y, LIT); if (up < 1) c.restore();
            n.lamps.forEach(([a, b], k) => { const near = up < 1 && Math.abs(h + b) < 7, u = (s.t * 0.7 + k * 0.29) % 3; if (near || !s.calm && up === 1 && u < 0.5) spark(s, x + a, y + b, near ? 4 : Math.round(Math.sin(u * 2 * Math.PI) * 3)); });
        } },
    };
    const XMAS = [
        { name: 'xtree1', on: 'xtree1on', song: [[523, 0], [698, 0.5], [698, 1.25], [698, 1.5], [784, 2.5], [880, 3], [880, 3.75], [880, 4]], lamps: [[3, -12], [24, -13], [-15, -14], [-28, -22], [18, -25], [-9, -25], [9, -29], [-4, -35], [24, -34], [-20, -46], [15, -47], [0, -59], [8, -68], [-8, -67], [1, -75]] },
        { name: 'xtree2', on: 'xtree2on', song: [[880, 0], [784, 0.5], [880, 1], [932, 1.5], [659, 2.5], [784, 3.5], [698, 4.5]], lamps: [[21, -14], [-7, -15], [-21, -21], [6, -25], [22, -29], [-17, -32], [3, -33], [10, -43], [-16, -43], [-5, -49], [11, -51], [-9, -55], [3, -58], [13, -65], [-13, -68], [11, -76], [-9, -80], [6, -89]] },
        { name: 'xtree3', on: 'xtree3on', song: [[1047, 0], [1047, 0.5], [880, 1], [1175, 1.5], [1047, 2.5], [1047, 3], [932, 3.5], [932, 4]], lamps: [[17, -10], [0, -20], [30, -20], [-22, -21], [-32, -22], [17, -27], [5, -31], [-26, -38], [-8, -38], [19, -46], [3, -51], [-20, -53], [22, -57], [-5, -58], [-6, -76], [9, -79]] },
        { name: 'xtree4', on: 'xtree4on', song: [[932, 0], [932, 0.5], [784, 1], [1047, 1.5], [932, 2.5], [932, 3], [880, 3.5], [880, 4]], lamps: [[7, -13], [-21, -14], [31, -17], [-28, -19], [20, -20], [-8, -22], [0, -27], [24, -28], [-18, -33], [5, -37], [22, -43], [-9, -40], [-22, -45], [7, -48], [18, -51], [-11, -56], [9, -60], [-15, -62], [-1, -68], [12, -74], [-4, -82]] }];
    // for the three parts: what stands there, and how far through it. Towards the end mostly low things, for his face is behind them: only the two trees pass in front of it, and quickly
    const BESIDE = [[['slippers', 0.1], ['cane', 0.25], ['candle', 0.36], ['tree', 0.45], ['parcels', 0.47], ['flock', 0.6], ['mug', 0.76], ['bauble', 0.84], ['book', 0.94]],
        [['bauble', 0.07], ['owl', 0.2], ['candle', 0.3], ['parcels', 0.365], ['tree', 0.39], ['teddy', 0.57], ['mug', 0.69], ['owl', 0.82], ['cane', 0.95]],
        [['parcels', 0.17], ['tree', 0.22], ['cane', 0.265], ['teddy', 0.32], ['candle', 0.39], ['zeds', 0.46], ['book', 0.55], ['bauble', 0.62], ['parcels', 0.68], ['tree', 0.79], ['cane', 0.85], ['mug', 0.91]]];
    // On the near side lies a stocking he has lost, and far down the hill the other one: low, only where the track runs level, and never before a bell
    const NEAR = 5.9;
    const level = (c, x) => !c.heaps.some(q => x > q.a - 3 && x < q.b + 3) && !c.creeks.some(q => x > q.a - 3 && x < q.b + 3) && !c.forks.some(q => x > q.x0 - 3 && x < q.end + 3) && !c.ramps.some(q => x > q.a - 2 && x < q.x + 3) && !(c.bells || []).some(q => Math.abs(q.x - x) < 3.5);
    function stocking(s, o) { // it comes up quickly from under the edge of the picture, all of it, rather than lie there cut in half or behind the line that shows how far it is
        const X = s.X(o.x, NEAR), y = s.Y(o.x, NEAR), Y = y + Math.max(0, y - s.H + 13) * 4; if (Y <= s.H + 32) stand(s, 'sock', X, Y);
    }
    // Nobody plants a wood in front of his face: the firs stand in clumps, with room between
    const clear = (from, to, on, off) => { const out = []; for (let x = from, k = 0; x < to; k++) { const w = on[k % on.length]; out.push({ x: x + w / 2, z: -8, wide: w, draw: none }); x += w + off[k % off.length]; } return out; };
    const LAP = 1024 / 29;       // game.js: the loop after the line, two repeats of the snow
    const again = (out, o) => { out.push(Object.assign(o, { loop: true })); for (let k = 1; k < 5; k++) out.push({ x: o.x + k * LAP, z: o.z, wide: o.wide, draw: none }); };
    P.LEVELS[5] = {
        cabins: [], pals: false, village: false, back: snorer,
        build(c) {
            const L = c.length, a = part(5, 1, c), b = part(5, 2, c), ramp = c.ramps.find(q => q.x > b), open = ramp && ramp.x < b + (L - b) * 0.4 ? ramp.x + 1 : b + (L - b) * 0.16;
            baaed = -9; Object.assign(giant, { c, a, b, n: 0, winks: 0, does: '', at: -99, up: 99, x0: undefined, from: 0, boo: -1, over: -1, b0: -1, o0: -1, owls: [] });
            const taken = [], many = {}, out = clear(2, b, [10, 13, 9, 15], [4.5, 3.5, 5]).concat(clear(open, L + 10, [10, 13, 9, 15], [4.5, 3.5, 5]), [0, 1, 2, 3, 4].flatMap(k => clear(L + 14 + k * LAP, L + 10 + (k + 1) * LAP - 6, [13, 10], [4.5])));
            out.push({ x: 0, z: -7.9, from: -99, to: FAR, draw: blast }, { x: (b + open) / 2, z: -8, wide: open - b, draw: none }, { x: L - 2, z: -8, wide: 24, draw: none });       // from the parcel to the ramp nothing grows before his face, nor where he turns over
            const put = (what, x) => { const w = BEDSIDE[what], o = Object.assign({ x, z: x > b ? Z + 1.3 : Z, k: many[what] = (many[what] === undefined ? -1 : many[what]) + 1 }, w); out.push(o); if (what === 'owl') { giant.owls.push(o); out.push(flight(o)); } if (what === 'zeds') out.push({ x: x - 0.6, z: -8, wide: w.wide, draw: none }); };
            taken.push([(b + open) / 2 - 1, open - b - 2]);
            BESIDE.forEach((list, k) => list.forEach(([what, f]) => { const x = spot(c, along(5, k, f, c), BEDSIDE[what].wide, taken); if (x !== null) put(what, x); }));
            [[21.6, -3.5], [24.6, -3.1], [27.6, -3.7], [30.6, -3.1]].forEach(([d, z], k) => again(out, Object.assign({ x: L + d, k }, BEDSIDE.tree, { at: -99, z })));       // here all four of them stand side by side with their lights on, close to the track, so that what they have on the tip is in the picture
            for (let x of [L * 0.085, L * 0.65]) { while (x < L && !level(c, x)) x++; out.push({ x, z: NEAR, near: true, draw: stocking }); }
            // he has his turns like everybody else, and says with a picture of no height that he is there
            out.push({ x: 0, z: 9, from: -99, to: FAR, again: 6, lasts: 1.2, draw(s) { if (stirs(s)) s.put('gicap', s.W / 2, 0, NOHEIGHT); }, hop(s) {
                const g = giant, what = stirs(s); if (!what) return; g.does = what; g.at = s.t; g.n++; if (what === 'wink') g.winks++; ring(s, ...STIR[what]);
            } });
            return out;
        },
        // game.js may tell what happens to the rider (e.type). Then the turning over can be heard as well; without it it is only seen
        heard(s, what) {
            const g = giant; if (!g.c) return;
            if (what === 'finish') { s.note(165, 0.6, 0.8, 0.06, 'sawtooth', [180, 98], 0.2); s.whoosh(700, 300, 0.6, 0.2, 0.6, 0.1); }       // the trumpets go first
        },
    };

    // ── 6. GOING HOME ─────────────────────────────────────────────────────────────────────────
    const eve = { c: null };
    const wetAt = (c, x, m) => c.creeks.some(q => x > q.a - m && x < q.b + m);

    // The village in the valley. 1024 pixels of it, and it goes by as slowly as the mountains. PANES: where each kind of house has its windows.
    const TURN = 2 * Math.PI / 512, CREST = [x => -46 + 4 * Math.sin(x * TURN * 2 + 1) + 2.5 * Math.sin(x * TURN * 5), x => -23 + 4 * Math.sin(x * TURN * 3 + 2.4) + 2 * Math.sin(x * TURN * 7 + 1)];
    const PANES = [[[-9, -9], [-2, -9], [5, -9]], [[-5, -14], [2, -14], [-1, -7]], [[-11, -8], [-3, -8], [6, -8]], [[-7, -10], [3, -10]], [[-8, -10], [0, -10], [6, -10]], [[-3, -15], [11, -10], [18, -10], [25, -10]]], STACK = [9, 7, -7, -5, 8];
    const VALE = [{ x: 450, row: 1, kind: 5 }, { x: 962, row: 1, kind: 5 }];
    [[22, [31, 29, 33, 66, 30, 34, 58, 29, 32, 30, 74]], [54, [37, 34, 36, 78, 35, 96, 36]]].forEach(([x, gaps], row) => { for (let k = 0; x < 1012; x += gaps[k++ % gaps.length]) if (!row || VALE.slice(0, 2).every(q => x < q.x - 24 || x > q.x + 50)) VALE.push({ x, row, kind: (k * 3 + row * 2) % 5 }); });
    VALE.forEach(h => { h.y = Math.round(CREST[h.row](h.x)) + 7; h.on = [0, 0, 0, 0]; });
    const valeX = (s, h) => { const x = (h.x - s.far(1.4)) % 1024; return x < -60 ? x + 1024 : x; };
    const ridge = (s, x) => s.Y(s.px + (x - s.X(s.px, -8.6)) / 29, -8.6);        // where the hill begins to hide it, about
    const WOOD = 5, wood0 = s => Math.ceil((eve.a * WOOD + s.W * 0.6) / 256), wood1 = s => Math.floor((eve.b * WOOD + s.W * 0.1) / 256), woodAt = (s, x) => { const m = (x + s.far(WOOD)) / 256; return m > wood0(s) - 0.6 && m < wood1(s) + 0.6; };      // between the valley and the hill there is a wood, for the second part of the way
    function light(s, many) { // so many houses more, out of those the player can see: every window of the house, one after the other, and then smoke. When none is dark any more, somebody waves with the light
        for (let q = 0; q < many; q++) {
            let best = null, cost = 1e9;
            for (const h of VALE) { const x = valeX(s, h), y = s.horizon - 18 + h.y; if (x < s.W * 0.42 || x > s.W - 30 || y - 5 > ridge(s, x) || woodAt(s, x)) continue; const v = (h.lit ? 1000 + h.lit : 0) + (h.x * 7 + eve.n * 53) % 97; if (v < cost) { cost = v; best = h; } }
            if (!best) return; best.lit = s.t; for (let k = 0; k < PANES[best.kind].length; k++) best.on[k] = s.t + 0.04 + q * 0.12 + k * 0.07;
        }
    }
    const HOUSE = ['vh0', 'vh1', 'vh2', 'vh3', 'vh4', 'vchurch'];
    function valley(s) {
        if (!eve.c) return; moon(s);
        const far = s.far(1.4), near = s.far(WOOD), y0 = s.horizon - 18, all = eve.home < 0 ? -1 : s.t - eve.home;
        for (let x = -(far % 512); x < s.W; x += 512) s.put('valley', x, y0);
        for (let x = 70 - far % 330; x < s.W; x += 330) s.put('tinyfirs', x, y0 + 13);
        for (const h of VALE) {
            const x = valeX(s, h), y = y0 + h.y, panes = PANES[h.kind]; if (x > s.W + 30) continue; let warm = 0, new1 = 0;
            for (let k = 0; k < panes.length; k++) { const t = h.on[k] ? s.t - h.on[k] : all > 0 ? all - 0.3 - x / s.W * 1.2 : -1; if (t >= 0) { warm++; new1 = Math.max(new1, 1 - t / 0.7); } }
            if (new1 > 0) glow(s, x + 2, y - 9, 14 + new1 * 12, 0.5 * new1);
            s.put(HOUSE[h.kind], x, y);
            for (let k = 0; k < panes.length; k++) { // a window goes on with a little star round it, and when you are home they all do
                const t = h.on[k] ? s.t - h.on[k] : all > 0 ? all - 0.3 - x / s.W * 1.2 : -1; if (t < 0) continue;
                const a = x + panes[k][0], b = y + panes[k][1], q = Math.max(0, 1 - t / 0.6);
                if (q && !s.calm) { const r = 6 + Math.round((1 - q) * 8); s.rect(a + 1 - r, b + 1, 4, 2, '#fff3b8'); s.rect(a - 1 + r, b + 1, 4, 2, '#fff3b8'); s.rect(a + 1, b - r, 2, 4, '#fff3b8'); }
                s.ctx.globalAlpha = 0.35; s.rect(a - 2, b - 1, 8, 6, '#ffbe68'); s.rect(a - 1, b - 2, 6, 8, '#ffbe68'); s.ctx.globalAlpha = 1; s.rect(a, b, 4, 4, '#ffec96');
            }
            if (h.kind === 5) { const w = s.calm ? 0 : Math.round(Math.sin(s.t * 9) * 3 * clamp(1.6 - (s.t - eve.bell), 0, 1)); s.rect(x - 3 + w, y - 29, 4, 4, '#fcc72c'); s.rect(x - 4 + w, y - 26, 6, 1, '#fcc72c'); }
            else if (warm > 1) for (let q = 0; q < 3; q++) { const u = s.calm ? q / 3 : (s.t * 0.25 + q / 3 + h.x * 0.13) % 1; s.ctx.globalAlpha = 0.6 * (1 - u); s.rect(x + STACK[h.kind] + u * 7 - 1, y - 28 - h.kind % 2 * 4 - u * 16, 3 + (u * 2 | 0), 3 + (u * 2 | 0), '#cfdcfa'); s.ctx.globalAlpha = 1; }       // somebody has put the soup on
        }
        const w0 = wood0(s), w1 = wood1(s);
        for (const wy of [y0 - 16, y0 + 24]) {      // two rows of it: the back one hides the village, all but the tip of the church
        for (let k = Math.max(w0, Math.floor(near / 256)); k < w1 && k * 256 - near < s.W; k++) s.put('darkwood', k * 256 - near, wy);
        if (w0 * 256 - near > 0 && w0 * 256 - 160 - near < s.W) s.put('woodedge', w0 * 256 - 160 - near, wy);
        if (w1 * 256 + 160 - near > 0 && w1 * 256 - near < s.W) s.put('woodedge', w1 * 256 + 159 - near, wy, FLIP);
        }
    }
    // The great ladle in the sky: every so often one star more. When all seven are there it pours, once, a little before you are home.
    const LADLE = [[-37, 6], [-25, -1], [-13, 1], [0, 6], [3, 20], [21, 21], [25, 7]], starX = [0, 0, 0, 0, 0, 0, 0], starY = [0, 0, 0, 0, 0, 0, 0];
    function moon(s) {
        const n = eve.n, x0 = s.W * 0.82, y0 = 13, up = ago(s, eve), pour = n > 7 ? arc(up, 1.6) * 0.5 : 0, cs = Math.cos(pour), sn = Math.sin(pour);
        for (let k = 0; k < 7; k++) { const a = LADLE[k][0] - 12, b = LADLE[k][1] - 12; starX[k] = x0 + a * cs - b * sn + 12; starY[k] = y0 + a * sn + b * cs + 12; }
        if (n > 6) for (let k = 0; k < 7; k++) { const j = k === 6 ? 3 : k + 1; for (let q = 1; q < 5; q++) s.rect(starX[k] + (starX[j] - starX[k]) * q / 5, starY[k] + (starY[j] - starY[k]) * q / 5, 1, 1, '#9eb4eb'); }
        for (let k = 0; k < 7; k++) { const x = starX[k], y = starY[k]; if (k < n) { const big = k === n - 1 && up < 0.5 ? 4 : 2; s.rect(x - big, y, big * 2 + 1, 1, '#ffec96'); s.rect(x, y - big, 1, big * 2 + 1, '#ffec96'); s.rect(x - 1, y - 1, 3, 3, '#fff'); } else s.rect(x, y, 1, 1, '#9eb4eb'); }
        if (pour) for (let k = 0; k < 4; k++) { const t = up - 0.5 - k * 0.12; if (t > 0 && t < 0.8) { const x = starX[6] + 2 + k * 3 + t * 20, y = starY[6] + 10 + t * t * 130; s.rect(x - 1, y - 5, 1, 5, '#ffbe68'); s.rect(x - 1, y, 3, 3, '#ffec96'); } }
    }

    // the lanterns in the wood
    const deckAt = (c, x) => { for (const f of c.forks) if (x > f.deck - 0.2 && x < f.end + 0.2) return f; return null; };
    const deckY = (s, x, z) => s.on(x, z, RULES.groundY(s.c, 'high', x) - RULES.groundY(s.c, 'low', x)).y;
    function strings(c, a, b) { // from pole to pole. None stands in the water; where there is a bridge they stand along the back of it
        const poles = [], out = [];
        for (let x = a; x < b;) if (wetAt(c, x, 1.6) || c.boughs.some(k => Math.abs(k.x - x) < 2.4) || c.forks.some(f => x > f.x0 - 2 && x < f.deck + 0.4 || Math.abs(x - f.end) < 1.4)) x += 0.5; else { poles.push(x); x += 5.4; }
        for (let k = 0; k + 1 < poles.length; k++) {
            const x0 = poles[k], x1 = poles[k + 1], n = Math.max(3, Math.round((x1 - x0) / 1.35)), o = { x: (x0 + x1) / 2, z: -6.1, wide: x1 - x0, x0, x1, z0: deckAt(c, x0) ? -4.3 : -6.1, z1: deckAt(c, x1) ? -4.3 : -6.1, on: [], last: k + 2 === poles.length, draw: string };
            for (let q = 0; q < n; q++) { const l = { x: x0 + (x1 - x0) * (q + 0.5) / n, at: 0 }; o.on.push(l); eve.lamps.push(l); }
            out.push(o);
        }
        return out;
    }
    const footY = (s, x, z) => z > -5 ? deckY(s, x, z) + 3 : s.Y(x, z);
    const hang = (s, x, ya, yb, u, sag) => ya + (yb - ya) * u - 77 + Math.sin(u * Math.PI) * sag;
    function string(s, o) {
        const xa = s.X(o.x0, o.z0), xb = s.X(o.x1, o.z1), ya = footY(s, o.x0, o.z0), yb = footY(s, o.x1, o.z1), n = o.on.length, sag = 6 + n * 1.2;
        stand(s, 'lpole', xa, ya); if (o.last) stand(s, 'lpole', xb, yb);
        for (let x = xa; x < xb; x += 4) s.rect(x, hang(s, x, ya, yb, (x - xa) / (xb - xa), sag), 4, 1, INK);
        for (let k = 0; k < n; k++) {
            const l = o.on[k], u = (k + 0.5) / n, x = Math.round(xa + (xb - xa) * u), t = l.at ? s.t - l.at : -1, y = Math.round(hang(s, x, ya, yb, u, sag)), q = t > 0 ? Math.max(0, 1 - t / 0.5) : 0;
            if (t > 0) glow(s, x, y + 12, 15 + Math.round(q * 9), 0.15 + q * 0.2);
            s.put(t > 0 ? 'lantern2' : 'lantern1', x, y, t > 0 ? LIT : undefined);
        }
    }
    // The fox on his way home. He keeps ahead of you, jumps the brooks, lights every lantern he comes by, and picks up his cubs as he goes.
    const foxGround = (s, x) => { // on the bank, or along the back of the bridge; and how high he is over a brook
        const c = s.c; let y = s.Y(x, -4.6), up = 0;
        for (const f of c.forks) { const k = s.smooth(clamp((x - f.deck + 2.6) / 3, 0, 1)) * s.smooth(clamp((f.end + 1.6 - x) / 3, 0, 1)); if (k) { const m = clamp(x, f.deck, f.end); y = s.lerp(y, deckY(s, m, -4.2) + 2, k); up = Math.max(up, 4 * k * (1 - k) * 18); } }
        for (const q of c.creeks) if (x > q.a - 1.2 && x < q.b + 1.2) { const u = (x - q.a + 1.2) / (q.b - q.a + 2.4); y = s.lerp(s.Y(q.a - 1.2, -4.6), s.Y(q.b + 1.2, -4.6), u); up = Math.sin(u * Math.PI) * (16 + 3 * (q.b - q.a)); }
        eve.fy = y; eve.fup = up;
    };
    const LFOX = ['lfox1', 'lfox2', 'lfox3'], CUB = ['cub1', 'cub2', 'cub3'], CUBAT = [0.18, 0.4, 0.62];
    const one = (s, set, x) => { foxGround(s, x); const h = eve.fup, X = s.X(x, -4.6); s.put(set[h > 5 ? 2 : Math.floor(x * 0.95) & 1], X, eve.fy - h); eve.fx = X; eve.fy -= h; return h; };
    function trotter(s) {
        const e = eve, t = s.t, home = e.den - 2.2, lead = s.lerp(26, 6.6, s.smooth(clamp((s.px - e.a + 9) / 13, 0, 1))) + 9 * s.smooth(clamp((s.px - e.den + 30) / 14, 0, 1)) + (s.calm ? 0 : Math.sin(t * 0.6) * 0.6), x = Math.min(home, s.px + lead);
        if (x >= home && e.back < 0) e.back = t;
        for (; e.next < e.lamps.length && e.lamps[e.next].x < x + 1.4; e.next++) e.lamps[e.next].at = t;
        if (e.cubs.length < 3 && x > e.a + (e.den - e.a) * CUBAT[e.cubs.length]) { ring(s, WOODEN[e.cubs.length], 0.25, 0.04, 'triangle'); e.cubs.push(t); }
        for (let j = Math.min(3, e.cubs.length) - 1; j >= 0; j--) one(s, CUB, Math.min(home - 1.7 - j * 1.25, x - 2.2 - j * 1.2 - 9 * (1 - s.smooth(clamp((t - e.cubs[j]) / 1.3, 0, 1)))));
        if (x >= home) { foxGround(s, e.den + 2.6); s.put('foxsit', s.X(e.den + 2.6, -4.6), eve.fy); return; }
        const h = one(s, LFOX, x), a = h > 5, swing = s.calm ? 0 : Math.round(Math.sin(t * 8) * 1.5 + (a ? -3 : 0)), X = e.fx + (a ? 36 : 35) + swing, Y = e.fy - (a ? 28 : 25);
        glow(s, X, Y + 13, 19, 0.17); s.put('lantern2', X, Y, LIT);
    }
    const den = { wide: 4.6, draw(s, o) { // home. The door goes yellow, and the lantern hangs on its hook
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), t = eve.back < 0 ? -1 : s.t - eve.back; stand(s, 'den', x, y);
        if (t > 0) { glow(s, x - 8, y - 18, 30, 0.14); s.put('denon', x, y, LIT); glow(s, x - 38, y - 30, 15, 0.16); s.put('lantern2', x - 38, y - 43, LIT); }
        for (let q = 0; q < 3; q++) { const u = s.calm ? q / 3 : (s.t * 0.3 + q / 3) % 1; s.disc(x + 25 + u * 12, y - 86 - u * 26, 2 + u * 3 | 0, '#cfdcfa', 0.6 * (1 - u)); }
    } };

    // Along the fields, in the wood and in the street. k: how many of its kind came before it, as on hill 5
    const ZH = -6.4, ROOM = 5.6, HOUSES = ['house0', 'house1', 'house2', 'house3'], HOUSESON = ['house0on', 'house1on', 'house2on', 'house3on'];
    const flameOn = (s, x, y, k) => { glow(s, x, y - 2, 8, 0.2); s.rect(x - 1, y - 5 - (s.calm ? 0 : (s.t * 8 + k * 3 | 0) & 1), 3, 5, '#fcc72c'); s.rect(x, y - 3, 1, 2, '#fff'); };
    // The turn of a house with lights. No bells in the last metres: your own windows have a tune, and it needs the room. On a narrow screen the house is still coming in: then the lights wait for it a little
    const lightUp = bells => turn((s, o) => { o.late = clamp((s.X(o.x + 0.7, LAWN) + 105 - s.W) / 350 - 0.35, 0, 0.5); if (s.px < eve.ramp - 8) bells(s); if (o.row) P.nutsGo(s, o.row, o.late + (s.W > s.H ? 0.8 : 0.4)); });
    const EVENING = {
        gate: { wide: 10.4, draw(s, o) { // it swings open for you, and stays open
            for (let k = -2; k < 3; k++) if (k) { const q = o.x + k * 2.02 + Math.sign(k) * 0.28; stand(s, 'fence', s.X(q, ZH), s.Y(q, ZH)); } stand(s, o.at === undefined ? 'gate1' : 'gate2', s.X(o.x, ZH), s.Y(o.x, ZH));
        }, hop: turn(s => ring(s, 392, 0.3, 0.035, 'triangle', 523, 0.05)) },
        fence: { wide: 8.4, draw(s, o) { for (let k = 0; k < 4; k++) { const q = o.x + (k - 1.5) * 2.02; stand(s, 'fence', s.X(q, ZH), s.Y(q, ZH)); } } },
        mail: { wide: 2.4, lasts: 1, draw(s, o) { // so full of cards that one falls out
            const t = ago(s, o), x = s.X(o.x, ZH), y = s.Y(o.x, ZH), n = 2 + (o.at === undefined ? 0 : 1); stand(s, t < 1.2 ? 'mail2' : 'mail1', x, y);
            for (let k = 0; k < n; k++) { const u = k === 2 ? clamp(t / 0.9, 0, 1) : 1; s.put('letter', x + 22 + u * (10 + k * 9), y + (k % 2) * 3 - 34 * (1 - u) - Math.sin(u * Math.PI) * 24); }
        }, hop: turn(s => ring(s, 1319, 0.14, 0.03, 'triangle', 1047, 0.01)) },
        // The rabbits bring their Christmas tree home: two pull and one pushes. When you come by they are having a rest, and off they go again
        tree: { wide: 9.4, rank: 3, lasts: 2.2, draw(s, o) {
            const t = o.at === undefined ? 0 : s.t - o.at, go = 5 * s.smooth(clamp(t / 3.4, 0, 1)), on = go > 0 && go < 5, z = -5.2, x0 = o.x - 2.2 + go, step = on ? Math.floor(x0 * 4) : 0;
            stand(s, 'treesledge', s.X(x0, z), s.Y(x0, z)); let px = s.X(x0 + 1.5, z), py = s.Y(x0 + 1.5, z) - 12;
            for (let k = 1; k < 3; k++) { const a = s.X(x0 + RABBIT[k], z), b = s.Y(x0 + RABBIT[k], z) - (on ? step + k & 1 : 0); s.ctx.fillStyle = INK; for (let q = 0; q <= 8; q++) s.ctx.fillRect(Math.round(px + (a - px) * q / 8) - 2, Math.round(py + (b - 14 - py) * q / 8 + Math.sin(q / 8 * Math.PI) * 3), 5, 1); s.put('rabbitwalk', a, b); px = a + 8; py = b - 14; }
            s.put('rabbitwalk', s.X(x0 + RABBIT[0], z), s.Y(x0 + RABBIT[0], z) - (on ? step & 1 : 0));
        }, hop: turn(s => ring(s, 784, 0.16, 0.035, 'triangle', 1047, 0.01)) },
        hogs: { wide: 5, rank: 2, draw(s, o) { // in a row, each with a candle. One has a light, and passes it on, and then all four burn
            const t = ago(s, o), n = o.at === undefined ? 1 : Math.min(4, 1 + Math.floor(t / 0.35)); for (let k = 0; k < 4; k++) { const x = o.x - 2 + k * 1.35, X = s.X(x, o.z), Y = s.Y(x, o.z); s.put('hog', X, Y); if (3 - k < n) flameOn(s, X - 2, Y - 25, k); }
        }, hop: turn(s => { if (first(s)) [784, 988, 1175].forEach((f, k) => s.note(f, 0.3 + k * 0.35, 0.3, 0.03, 'triangle')); }) },
        sign: { wide: 2, draw(s, o) { stand(s, 'sign1', s.X(o.x, ZH), s.Y(o.x, ZH)); } },
        stump: { wide: 2.4, draw(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); glow(s, x - 2, y - 34, 15, 0.2); stand(s, 'lampstump2', x, y); } },
        sledge: { wide: 2.2, draw(s, o) { stand(s, 'homesledge', s.X(o.x, o.z), s.Y(o.x, o.z)); } },
        lamp: { wide: 1, draw(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); glow(s, x, y - 66, 20, 0.17); stand(s, 'slamp', x, y); s.disc(x, y - 66, 5, '#ffec96', 0.55); } },
        cocoa: { wide: 5, draw(s, o) { // a big pot of it with marshmallows, for whoever comes by. The snowman wears the lid
            const x = s.X(o.x - 0.9, ZH), y = s.Y(o.x - 0.9, ZH), x2 = s.X(o.x + 1.5, ZH), y2 = s.Y(o.x + 1.5, ZH); glow(s, x, y - 6, 24, 0.17); stand(s, 'souppot', x, y); s.put('cocoaon', x, y, LIT); stand(s, 'snowman1', x2, y2); s.put('potlid', x2, y2 - 45);
            for (let q = 0; q < 3; q++) { const u = s.calm ? q / 3 : (s.t * 0.3 + q / 3) % 1; s.disc(x - 9 + q * 9 + Math.sin(u * 6 + q) * 3, y - 46 - u * 30, 2 + u * 3 | 0, '#f2f6ff', 0.55 * (1 - u)); }
        } },
        bits: { wide: 4.6, draw(s, o) { const l = BITS[o.k % BITS.length]; for (let k = 0; k < l.length; k++) { const x = o.x + l[k][1], z = ZH + 0.4 * (k & 1); stand(s, l[k][0], s.X(x, z), s.Y(x, z)); } } },
        house: { wide: 5, lasts: 1.9, draw(s, o) { // the door opens, and there they are with the spoon. It gets bigger from house to house
            const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); stand(s, HOUSES[o.k], x, y); s.put(HOUSESON[o.k], x, y, LIT); if (o.k !== 2) puffs(s, x + SMOKE[o.k][0], y + SMOKE[o.k][1], false, 3);
            const t = o.party ? (s.t + o.who * 3) % 9 : ago(s, o); if (t > 0 && t < 1.9) atDoor(s, x + DOORS[o.k], y, FOLK[o.who % 4], t, o.big || 0, o.deck);
        }, hop: turn((s, o) => { const f = PAN[eve.doors % 3]; o.big = Math.min(2, eve.doors++); ring(s, f, 0.07, 0.05, 'square', f * 4 / 3); }) },       // a spoon on a pan
        // The house with the lights. The spoon is not for this one: the lights themselves answer, one after the other from left to right, and twinkle for a while; and when they have got as far as that, the three nutcrackers beside it
        lights: { wide: 8.7, rank: 3, lasts: 3, draw(s, o) {
            const X = o.x + 0.7, x = s.X(X, o.z), y = terrace(s, X, o.z), t = o.party ? (s.t + o.x) % 6 : ago(s, o, o.late); s.put('house4', x, y); s.put('house4on', x, y, LIT); snowed(s, X, o.z, 104, y);
            const cx = X - 4.25, cy = s.Y(cx, o.z) + 3; s.put('crib', s.X(cx, o.z), cy); s.put('cribon', s.X(cx, o.z), cy, LIT); foot(s, 'crib', s.X(cx, o.z), cy);
            for (let k = 0; k < GLEAM.length; k++) { const g = GLEAM[k]; gleam(s, g[0], k ? x + g[1] : s.X(cx, o.z), (k ? y : cy) + g[2], t - 0.04 - k * 0.06, k); }
            flyOpen(s, 'house4', o, X, x, y);
        }, hop: lightUp(s => chimes(s)) },
        // And the one with the long porch. Every post of it has its lamp in the snow, red and green in turn, and on the lawn stand two trees that are nothing but light. The door and the garage stay shut here too
        porch: { wide: 8.7, rank: 3, lasts: 3, draw(s, o) {
            const X = o.x + 0.7, x = s.X(X, o.z), y = terrace(s, X, o.z) - 4, t = o.party ? (s.t + o.x) % 6 : ago(s, o, o.late); s.put('house5', x, y); s.put('house5on', x, y, LIT); snowed(s, X, o.z, 104, y);
            for (let k = 0; k < GLEAM5.length; k++) { const g = GLEAM5[k], tree = g[0] === 'tree', q = tree ? Math.max(Math.round(s.Y(X + g[1] / 29, o.z)) + 3, g[1] > -100 ? y + 2 : 0) : y + g[2]; if (tree) { s.put('h5tree', x + g[1], q); s.put('h5treeon', x + g[1], q, LIT); } gleam(s, g[0], x + g[1], q, t - 0.04 - k * 0.07, k); }
        }, hop: lightUp(s => carol(s)) },
        // Six more, each with a roof of its own. They are dark until they come into the picture: then there is light in one window after the other, and along the eaves goes a string of coloured bulbs, from left to right. They wait for no turn and take nobody's. The garages stay shut; out of some of the doors somebody comes (flyOpen). The last two have a yard to the right of them, and there stand the people who live in them (places_people.js)
        homes: { wide: 7.4, draw(s, o) {
            const h = ROW[o.k % ROW.length], mid = o.x + 0.7 + (o.party ? 0 : h.off || 0), x = s.X(mid, o.z), y = terrace(s, mid, o.z) - 3; if (o.at === undefined && !o.party && x < s.W + h.half - 34) { o.at = s.t; if (s.px < eve.ramp - 8 && first(s)) [784, 988, 1175].forEach((f, k) => s.note(f, 0.1 + k * 0.16, 0.24, 0.018, 'triangle')); }
            const t = o.party ? 99 : ago(s, o), far = s.calm && t > 0 && t < 99 ? h.half * 2 : clamp(t / 0.75, 0, 1) * h.half * 2;
            if (!o.party) for (let k = 0; k < (h.fence || 0); k++) { const q = mid + (104 + k * 34) / 29; s.put('yardfence', s.X(q, o.z), s.Y(q, o.z)); if (o.at !== undefined) s.put('yardfence', s.X(q, o.z), s.Y(q, o.z), opt(true, 0.62)); }
            s.put(h.name, x, y); if (h.smoke) puffs(s, x + h.smoke[0], y + h.smoke[1], false, 3);
            if (o.at !== undefined || o.party) {
                const c = s.ctx, some = far < h.half * 2; if (some) { c.save(); c.beginPath(); c.rect(Math.round(x) - h.half - 40, y - 130, Math.floor(far / 12) * 12 + 40, 140); c.clip(); } s.put(h.name, x, y, opt(true, 0.62)); s.put(h.name + 'on', x, y, LIT); if (some) c.restore();
                bulbs(s, h, x, y, far);
            }
            snowed(s, mid, o.z, h.half - 4, y); if (FRONT[h.name] && far > h.half + FRONT[h.name][0] + FRONT[h.name][2]) flyOpen(s, h.name, o, mid, x, y);
        } },
    };
    // The front doors: left, top, width and height from the middle of the house, and the colour of the door. Who comes out stands in places_people.js. They come when the door is well in the picture, and stay until it is gone
    const FRONT = { house4: [-45, -27, 15, 25, '#8a63dc'], house6: [-8, -40, 16, 28, '#fffbf0'], house8: [-38, -40, 15, 30, '#a4ded8'], house10: [4, -39, 12, 26, '#d02228'], house11: [-50, -32, 11, 25, '#f8dc86'] };
    function flyOpen(s, name, o, X, x, y) {
        const who = P.outOf ? P.outOf(s, name, o.party) : []; if (!who.length) return;
        const d = FRONT[name], key = o.party ? Math.floor((o.x - s.c.length) / LAP) + eve.laps : name, cx = Math.round(x) + d[0] + (d[2] >> 1), left = Math.round(x) + d[0], top = Math.round(y) + d[1];
        if (eve.outs[key] === undefined) { if (cx > s.W - 26 || cx < 0) return; eve.outs[key] = s.t; }
        const t = s.t - eve.outs[key], leaf = s.calm ? 3 : Math.max(3, Math.round(d[2] * (1 - t / 0.16))), foot = X + (cx - s.X(X, -4.75)) / 29;      // after the finish each round is a new one
        s.rect(left, top, d[2], d[3], '#ffbe68'); s.rect(left, top, d[2], 3, '#ff9a3c'); if (d[2] > 9) s.rect(left + 4, top + 7, d[2] - 6, d[3] - 7, '#ffec96'); s.rect(left, top, leaf, d[3], d[4]); s.rect(left + leaf, top, 1, d[3], s.INK);
        s.ctx.fillStyle = '#ffbe68'; s.ctx.globalAlpha = 0.3; for (let r = 0; r < 8; r++) s.ctx.fillRect(Math.round(cx - d[2] / 2 - r * 1.8), Math.round(y + r * 2), Math.round(d[2] + r * 3.6), 2); s.ctx.globalAlpha = 1;
        P.comeOut(s, who, cx, top + d[3], cx, Math.max(Math.round(s.Y(foot, -4.75)) + 1, Math.round(y) + 4), t - 0.1);
    }
    // The eaves of each of them, from its middle, and its chimney. wide: how much room it needs with its yard, off: how far from the middle of that the house stands, yard: and its people, both in pixels from the house
    const ROW = [
        { name: 'house6', half: 92, smoke: [-4, -122], eaves: [[-90, -46, -53, -87], [-53, -87, -17, -46], [-22, -43, 84, -43], [19, -80, 42, -101], [42, -101, 65, -80]] },
        { name: 'house7', half: 108, smoke: [-95, -101], eaves: [[-103, -41, -56, -78], [-56, -78, -9, -41], [-22, -74, 18, -74], [19, -77, 41, -98], [41, -98, 63, -77], [65, -74, 104, -74]] },
        { name: 'house8', half: 102, smoke: [-35, -105], eaves: [[-98, -40, -52, -40], [-52, -42, -30, -65], [-30, -65, -8, -42], [-7, -40, 36, -40], [38, -35, 98, -35]] },
        { name: 'house9', half: 102, eaves: [[-97, -73, 96, -73]] },
        { name: 'house10', half: 116, wide: 11, off: -1.4, yard: 158, smoke: [73, -93], eaves: [[-113, -45, -72, -45], [-69, -48, -32, -80], [-32, -80, 5, -48], [9, -41, 82, -41], [85, -36, 115, -36]] },
        { name: 'house11', half: 108, wide: 13.3, off: -2.05, yard: 172, fence: 5, eaves: [[-104, -76, -62, -76], [-59, -77, -23, -117], [-37, -78, -12, -102], [-12, -102, 13, -78], [-75, -44, -27, -44], [6, -51, 107, -51]] }];
    const BULB = [['#f65c4e', '#ffc4b4'], ['#46d46c', '#c6f2c0'], ['#fcc72c', '#fff3b8'], ['#5a9cf4', '#ceecff']];
    function bulbs(s, h, x, y, far) {
        let k = 0; x = Math.round(x);
        for (const [a, b, c, d] of h.eaves) for (let n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 7)), i = 0; i < n; i++, k++) {
            const u = (i + 0.5) / n, X = x + Math.round(a + (c - a) * u), Y = y + Math.round(b + (d - b) * u) + (k & 1), on = X - x + h.half < far; if (!on) continue;
            const q = BULB[k & 3], up = !s.calm && ((s.t * 1.6 + k * 0.37) % 4 < 0.5); s.rect(X - 1, Y - 1, 3, 3, s.INK); s.rect(X - 1, Y, 3, 2, q[up ? 1 : 0]); s.rect(X, Y - 1, 1, 1, '#4e4a62'); s.rect(X + 1, Y, 1, 1, q[1]);
        }
    }
    const LAWN = -5.4;     // a little nearer than the other houses: it is the highest, and all of it has to be in the picture
    // what shines on it, from left to right, measured from its middle
    const GLEAM = [['crib', 0, -9], ['vine', -98, 0], ['star', -82, -28], ['vine', -58, 0], ['door', -37, -18], ['vine', -17, 0], ['bow', -9, -74], ['bow', 15, -74], ['vine', 25, 0], ['bow', 39, -74], ['vine', 97, 0]];
    const GLEAM5 = [['tree', -119, 0], ['red', -100, 0], ['tree', -74, 0], ['green', -48, 0], ['door', -32, -17], ['red', -18, 0], ['green', 36, 0], ['lamp', 43, -23], ['lamp', 100, -23]];
    const SHINE = { crib: [0, 15, 0, 0], vine: [-16, 15, 3, 12], star: [0, 17, 0, 0], door: [0, 17, 0, 0], bow: [4, 14, 6, 5], tree: [-15, 14, 8, 12], red: [-12, 14, 3, 11], green: [-12, 14, 3, 11], lamp: [0, 11, 0, 0] }, BRIGHT = { tree: ['h5tree1', 'h5tree2'], red: ['h5red1', 'h5red2'], green: ['h5green1', 'h5green2'], vine: ['h4vine1', 'h4vine2'], star: ['h4star1', 'h4star2'], bow: ['h4bow1', 'h4bow2'] }, BOXES = ['h4box1', 'h4box2'];       // the middle of the light and how far it goes, and how far to the side and up and down it twinkles
    const spark = (s, x, y, r) => { s.rect(x - r, y, r * 2 + 1, 1, '#fff3b8'); s.rect(x, y - r, 1, r * 2 + 1, '#fff3b8'); if (r > 2) s.rect(x - 1, y - 1, 3, 3, '#ffffff'); else s.rect(x, y, 1, 1, '#ffffff'); };
    function gleam(s, what, x, y, t, k) { // one of them: it flares up, twinkles for some seconds and grows quiet again. Before that a little of it comes and goes by itself
        const on = t > 0 && t < 3.6, q = on ? Math.max(0, 1 - t / 0.7) : 0, a = on ? Math.min(1, (3.6 - t) / 0.9) : s.calm ? 0 : 0.45 * Math.max(0, Math.sin(s.t * 1.1 + k * 2.3)), h = SHINE[what], pic = BRIGHT[what], f = s.calm ? 0 : (s.t * 2.2 + k * 0.6 | 0) & 1; if (a <= 0.03) return;
        if (q) s.disc(x, y + h[0], h[1] + Math.round(q * 7), '#fff3b8', 0.42 * q);
        if (pic) s.put(pic[f], x, y, opt(true, a)); if (what === 'bow') s.put(BOXES[f], x, y + 19, opt(true, a));
        if (!on || s.calm) return; if (q > 0.1) spark(s, x, y + h[0], Math.round(q * 9));
        if (h[2]) for (let j = 0; j < 2; j++) { const u = s.t * 1.3 + k * 0.37 + j * 0.5, n = Math.floor(u) * 7 + k * 5 + j * 3, r = Math.round(Math.sin((u % 1) * Math.PI) * 3 * a); if (r) spark(s, x + n % (h[2] * 2 + 1) - h[2], y + h[0] + n * 5 % (h[3] * 2 + 1) - h[3], r); }
    }
    // It is so wide that the bank falls away under it. So it stands a little deeper than the bank on the high side, and there is snow heaped up under it on the low side
    const terrace = (s, x, z) => { let y = 1e9; for (let d = -3.4; d < 3.5; d += 1.7) y = Math.min(y, s.Y(x + d, z)); return y + 6; };
    function snowed(s, x, z, half, y) {
        const X = s.X(x, z), css = s.L.css;
        for (let d = -half - 24; d < half + 24; d += 8) {
            const g = Math.round(s.Y(x + (d + 4) / 29, z)), n = (d * 7 + 903) % 3, out = clamp((Math.abs(d + 4) - half) / 24, 0, 1), top = Math.round(s.lerp(Math.min(g, y - 1) - (n >> 1), g, s.smooth(out))), end = Math.max(g, out ? 0 : y) + 2 + n; if (end - top < 2) continue;
            s.rect(X + d, top, 8, end - top, css.bankHi); if (end - top > 6) s.rect(X + d + n, top + 5 + n, 6, 1, css.bankLo); if (end - top > 13) s.rect(X + d + 2 - n, top + 12 - n, 5, 1, css.bankLo);
        }
    }
    const CHIMES = [1047, 1319, 1568, 2093, 1760, 2093, 2637];
    const chimes = s => { if (first(s)) CHIMES.forEach((f, k) => s.note(f, 0.2 + k * 0.1, 0.28, 0.03, 'triangle')); };      // a soft run of bells, as quick as the lights
    const CAROL = [[1568, 0], [1397, 0.27], [1319, 0.36], [1175, 0.54], [1047, 0.72], [1175, 0.9], [1319, 1.08], [1047, 1.26]];
    const carol = s => { if (first(s)) CAROL.forEach(([f, at]) => s.note(f, 0.2 + at * (s.W < s.H ? 0.65 : 1), 0.26, 0.03, 'triangle')); };      // deck the halls. Quicker on an upright phone, where your own windows follow so soon
    const BITS = [[['woodpile', -0.9], ['shovel', 1.2]], [['homesledge', -1], ['barrel', 0.1], ['barrel', 1.2]], [['shovel', -1.1], ['snowman1', 0.6]], [['barrel', -1.2], ['woodpile', 0.8]]];
    const DOORS = [-20, 18, -14, 0], SMOKE = [[27, -112], [-34, -102], [0, 0], [32, -88]], FOLK = ['gran', 'cook', 'cat', 'homekid'], ARM = { gran: [8, -18], cook: [10, -17], cat: [7, -13], homekid: [6, -13] };
    const SPOON = ['spoon0a', 'spoon1a', 'spoon2a'], SPOONB = ['spoon0b', 'spoon1b', 'spoon2b'], ARMA = { gran: 'granarma', cook: 'cookarma', cat: 'catarma', homekid: 'homekidarma' }, ARMB = { gran: 'granarmb', cook: 'cookarmb', cat: 'catarmb', homekid: 'homekidarmb' };
    function puffs(s, x, y, hearts, n) { for (let q = 0; q < n; q++) { const u = s.calm ? (q + 0.3) / n : (s.t * 0.28 + q / n) % 1; if (hearts) s.put('heart', x + u * 84, Math.max(12, y + 4 - u * 34) + Math.sin(u * 9 + q) * 4, LIT); else s.disc(x + u * u * 22, y - u * 32, 2 + u * 4 | 0, '#cfdcfa', 0.6 * (1 - u)); } }
    function atDoor(s, x, y, who, t, big, deck) { // light falls out on the snow, and somebody waves. deck: a bridge stands before the door, and the light would show below it
        s.ctx.fillStyle = '#ffbe68'; s.ctx.globalAlpha = 0.34; if (!deck) for (let r = 0; r < 9; r++) s.ctx.fillRect(Math.round(x - 13 - r * 1.6), Math.round(y + 1 + r * 2), Math.round(26 + r * 3.2), 2); s.ctx.globalAlpha = 1;
        s.put('dooropen', x, y - 1, LIT); waver(s, x + 1, y - 1, who, t, big);
    }
    function waver(s, x, y, who, t, big) { const a = ARM[who], b = !s.calm && (t * 5 & 1); s.put(who, x, y, LIT); s.put((b ? SPOONB : SPOON)[big], x + a[0], y + a[1], LIT); s.put((b ? ARMB : ARMA)[who], x + a[0], y + a[1], LIT); }
    // Your own house. Dark, but the chimney smokes: somebody is waiting to surprise you
    const OWNX = [-49, -26, 25, 56], OWNY = [-30, -68, -30, -30];
    const own = { wide: 6.4, draw(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), e = eve, z = s.since('launch');
        if (e.home < 0) { if (s.px > e.ramp - 2.5 && z < 2) e.home = s.t - z; else if (s.px > s.c.length - 5) e.home = s.t; if (e.home >= 0 && s.mine) s.mine(4); if (e.home >= 0) for (let k = 0; k < 4; k++) s.note(HOME[k], 0.16 + k * 0.17, 0.4, 0.05, 'triangle'); }       // all your windows, one after the other
        const t = e.home < 0 ? -1 : s.t - e.home - 0.12, on = t > 0;
        stand(s, 'home', x, y); puffs(s, x + 48, y - 114, on, on ? 4 : 4); if (!on) return;
        s.put('homeon', x, y, LIT);
        s.ctx.fillStyle = '#ffbe68'; s.ctx.globalAlpha = 0.3; for (let k = 0; k < 4; k++) if (k !== 1) for (let r = 0; r < 7; r++) s.ctx.fillRect(Math.round(x + OWNX[k] - 8 - r), Math.round(y + 2 + r * 2), 17 + r * 2, 2); s.ctx.globalAlpha = 1;
        const q = Math.max(0, 1 - t / 0.5); if (q) for (let k = 0; k < 4; k++) glow(s, x + OWNX[k], y + OWNY[k], 14 + q * 18, 0.35 * q);
        if (t > 0.22) atDoor(s, x - 18, y, 'gran', t, 2); if (t > 0.36) waver(s, x - 52, y + 6, 'homekid', t + 0.2, 0); if (t > 0.5) waver(s, x + 20, y + 6, 'cat', t + 0.35, 1);
    } };
    // what stands in the fields, and what in the wood, and how far through them. In the wood there are three level places, and a gingerbread house in each
    const ONTHEWAY = [[['sign', 0.05], ['mail', 0.27], ['tree', 0.41], ['hogs', 0.66], ['fence', 0.73], ['bits', 0.9]], [['stump', 0.06], ['sledge', 0.225], ['stump', 0.55], ['bits', 0.74], ['stump', 0.8]]], ROOMS = [0.14, 0.31, 0.645], HOMES = [[['cottage', 'tree'], 'man'], [['hall'], 'glow'], [['lolly', 'tower'], 'man']];
    const STREET = ['house', 'house', 'bits', 'house', 'house', 'mail', 'house', 'house'], BROAD = [4.7, 6, 4.3, 5.2], RABBIT = [-2.6, 2.8, 4.1];
    P.LEVELS[6] = {
        cabins: [], pals: false, village: false, back: valley,
        build(c) {
            const a = part(6, 1, c), b = part(6, 2, c), L = c.length, ramp = c.ramps.length ? c.ramps[c.ramps.length - 1].x : L * 0.96, last = ramp > L - 60 ? ramp : L * 0.96, taken = [], out = [], many = {};
            VALE.forEach(h => { h.on.fill(0); h.lit = 0; });
            Object.assign(eve, { c, a, b, n: 0, step: 0, at: undefined, bell: -9, cubs: [], back: -1, den: 0, home: -1, ramp: last, doors: 0, lamps: [], next: 0, lights: [], outs: {}, laps: 0, was: -99 });
            const wood = x => x > a - 6 && x < b, wideOf = what => EVENING[what].wide;
            const put = (what, x, more) => { const w = EVENING[what]; out.push(Object.assign({ x, z: wood(x) ? -6.5 : what === 'hogs' ? -4.7 : ZH, k: many[what] = (many[what] === undefined ? -1 : many[what]) + 1 }, w, more)); };      // in the wood behind the lanterns: the strip along the track belongs to the fox
            const g = c.gifts.find(q => q.x < a), low1 = spot(c, g ? g.x + 2.5 : 22, 10.4, taken); if (low1 !== null) put('gate', low1);      // the parcel hangs over the garden gate
            eve.den = a + (b - a) * 0.8; for (let x = b - 5; x > a + (b - a) * 0.5; x--) if (!wetAt(c, x - 3, 6.5) && !c.boughs.some(q => Math.abs(q.x - x) < 5) && !c.forks.some(q => x > q.x0 - 5 && x < q.end + 9)) { eve.den = x; break; }
            taken.push([eve.den, 8]); out.push(Object.assign({ x: eve.den, z: -6.2 }, den));
            const mine = last + Math.min(5.5, (L - last) * 0.4); taken.push([mine, 8]); out.push(Object.assign({ x: mine, z: -6.9 }, own));
            for (const f of c.forks) taken.push([(f.x0 + f.end) / 2, f.end - f.x0]);       // up there it is the lanterns and the fox, or the tall houses
            const rooms = ROOMS.map(f => spot(c, a + (b - a) * f, ROOM, taken, 6)).filter(x => x !== null); rooms.forEach((x, k) => out.push(...P.homes(c, x, ...HOMES[k], null, false, -6.5)));       // nothing else stands there, and no lantern hangs before the door
            ONTHEWAY.forEach((list, k) => list.forEach(([what, f]) => { const x = spot(c, k ? a + (b - a) * f : a * f, wideOf(what), taken, 7); if (x !== null) put(what, x); }));
            for (let k = 0; k < c.forks.length; k++) taken.splice(taken.findIndex(q => c.forks.some(f => q[0] === (f.x0 + f.end) / 2)), 1);
            let from = a - 6; for (const x of [...rooms.map(x => [x, ROOM / 2]), [eve.den, 3.5], [b - 1, 2]].sort((p, q) => p[0] - q[0])) { out.push(...strings(c, from, x[0] - x[1])); from = x[0] + x[1]; }
            const hops = upAt(c, b + 1, last - 12).filter(o => o.sure && !o.water && !o.ramp && !c.forks.some(f => o.x > f.x0 - 9 && o.x < f.end)), shut = [], soon = at => eve.lights.some(q => q > at && q < at + 36); let h = 0;      // shut: from here to there a lamp would stand in front of something. soon: just before the house with the lights nobody has a turn, or it would come too late
            const house = (at, kind, w) => { put('house', at, { k: kind, who: h++, wide: w, z: -6.6, hop: soon(at) ? undefined : EVENING.house.hop, deck: c.forks.some(f => at + w / 2 > f.deck && at - w / 2 < f.end) }); shut.push(at + 2.1 - w / 2, at + 2.1 + w / 2); };
            const grand = (x, reach) => { if (eve.lights.length > 1 || eve.lights.some(q => Math.abs(q - x) < 40)) return; const what = eve.lights.length ? 'porch' : 'lights', w = EVENING[what].wide, at = spot(c, x, w, taken.concat(c.forks.map(f => [(f.x0 + f.end) / 2, f.end - f.x0])), reach); if (at !== null) { taken.push([at, w]); put(what, at, { z: LAWN, hop: EVENING[what].hop }); eve.lights.push(at); shut.push(at + 1.73 - w / 2, at + 1.73 + w / 2); } };
            if (hops.length) { grand(hops[0].x + 8, 2); grand(hops[hops.length - 1].x + 8, 2); } for (const f of [0.3, 0.8, 0.55]) grand(b + (last - b) * f, 12);       // first the one with the garlands, then the one with the porch. And if there is no room there, anywhere: both have to be
            for (const l of out.filter(o => o.draw === EVENING.lights.draw || o.draw === EVENING.porch.draw)) { const at = spot(c, l.x + 7.7, 6.2, taken, 2.5); if (at !== null) { const n = P.nuts(at, -5.6, 0.6, last - 8); l.row = n[1]; n[1].hop = undefined; out.push(...n); shut.push(at - 1.4, at + 5); } }       // the three nutcrackers beside each of them, before the cocoa takes their place. They have no turn of their own, the lights set them off. All they do is in places_12.js
            [[4, 0.2], [5, 0.62], [0, 0.285], [1, 0.5], [2, 0.7], [3, 0.82]].forEach(([k, f]) => { const h = ROW[k], w = h.wide || EVENING.homes.wide, at = spot(c, b + (last - b) * f, w, taken.concat(c.forks.map(q => [(q.x0 + q.end) / 2, q.end - q.x0]), c.ramps.map(q => [q.x, 5])), h.wide ? 40 : 60); if (at !== null) { taken.push([at, w]); put('homes', at, { k, z: LAWN, wide: w, yard: h.yard && 0.7 + h.off + 1.73 + h.yard / 29 }); shut.push(at + 1.73 - w / 2, at + (h.yard ? 3.4 : 1.73) + w / 2); } });       // those with the bulbs, wherever there is room for them: first the two that need the most
            for (const o of hops.length > 2 ? [hops[1], hops[hops.length - 2]] : hops.slice(0, 1)) { const x = spot(c, o.x + 6.5, 5, taken, 3); if (x !== null) { put('cocoa', x); shut.push(x, x + 4.8); } }
            const rows = []; for (let x = b + 1.5, k = 0, n = 0; x < last - 11; k++) { // the street, up to a little before the ramp: the last house is yours. Down beside the bridge only the tall houses show
                const deep = c.forks.some(f => x + 4 > f.x0 && x < f.end), what = deep ? 'house' : STREET[k % STREET.length], kind = deep ? n % 2 * 2 : [0, 1, 3, 2][n % 4], w = what === 'house' ? BROAD[kind] : EVENING[what].wide, at = spot(c, x + w / 2, w, taken, 5); rows.push(x); x += w + (deep ? 1.2 : 2.6);
                if (at === null) continue; if (what === 'house') { house(at, kind, w); n++; } else { put(what, at, soon(at) ? { hop: undefined } : null); shut.push(at + 2 - w / 2, at + 2 + (what === 'mail' ? 3 : w / 2)); }
            }
            for (let x = b - 4, was = -99; x < last - 6; x += 0.25) if (x - was > 12 && !wetAt(c, x, 1.4) && !c.boughs.some(k => Math.abs(k.x - x) < 2.2) && !shut.some((q, k) => k % 2 === 0 && x + 1.54 > q - 0.25 && x + 1.54 < shut[k + 1] + 0.25)) { put('lamp', was = x, { z: -4.8 }); }       // in the gaps between the houses, never in front of a window
            out.push(Object.assign({ x: L + 0.5, z: -6.6, k: 1, who: 1, big: 1 }, EVENING.house, { party: true, hop: undefined }));
            for (const [d, what, k] of [[20.4, 'house', 1], [27.7, 'lights', 0], [34.6, 'house', 0]]) again(out, Object.assign({ x: L + d, z: what === 'lights' ? LAWN : -6.6, k, who: k * 2, big: 1 }, EVENING[what], { party: true, hop: undefined }, what === 'lights' ? { draw: (s, o) => { const n = (Math.floor((o.x - L) / LAP) + eve.laps) % 8; o.k = n - 2; EVENING[['lights', 'porch'][n] || 'homes'].draw(s, o); } } : null));      // all eight of them in turn, once round each
            for (const d of [17.2, 32.2]) again(out, Object.assign({ x: L + d, z: -4.8, k: 0 }, EVENING.lamp));
            out.push(...clear(1, a - 4, [9, 12, 8], [4.5, 3.5, 5]), ...clear(b, L + 9, [15, 19], [2.6, 3]));
            // far away it gets dark, window by window and star by star, only by how far you have come. In the fields now and then the church bell rings
            out.push({ x: 0, z: -9, from: -99, to: FAR, draw(s) {
                if (s.px < eve.was - LAP / 2) eve.laps++; eve.was = s.px;       // after the line everybody is put back by one round, again and again
                const e = eve, step = Math.floor(s.px / 14), n = Math.min(8, Math.floor(s.px / L * 8.7)); if (n > e.n) { e.n = n; e.at = s.t; } if (step <= e.step) return; e.step = step; light(s, step < 18 ? 1 : 2);
                if (s.px < a && step % 5 === 0) { e.bell = s.t; ring(s, 523, 0.9, 0.04, 'sine', 520); }
            } });
            out.push({ x: 0, z: -4.6, from: a - 10, to: eve.den + 12, draw: trotter });
            return out;
        },
    };
    const WOODEN = [784, 880, 1047], PAN = [659, 784, 988], HOME = [523, 659, 784, 1047];
})(typeof self !== 'undefined' ? self : this);
