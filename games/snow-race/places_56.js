// What stands along hills 5 and 6: the sleeping giant and all he has beside his bed, and the village everybody
// is going home to. places.js says how this works. The pictures are drawn at game size; what moves is worked out
// from the clock and from the last uppah, never counted from frame to frame, so a slow phone sees the same thing.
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
    // One part of a hill. Something of `story` stands so far ahead of every sure hop that it is in the middle of the picture just then; `rest` fills what is left, two or three together and then a gap.
    function furnish(c, a, b, taken, ahead, story, rest, put, wideOf) {
        let i = 0, j = 0;
        for (const o of upAt(c, a, b)) { if (o.done || o.water) continue; const l = o.sure ? story : rest, what = l[(o.sure ? i : j) % l.length], x = spot(c, o.x + ahead, wideOf(what), taken, ahead > 8 ? 1.5 : 3); if (x === null) continue; if (o.sure) i++; else j++; put(what, x); }
        for (let x = a + 3; x < b - 2; x += 0.5) { const what = rest[j % rest.length], w = wideOf(what); if (taken.some(k => Math.abs(x - k[0]) < (w + k[1]) / 2 + (j % 3 === 2 ? 9 : 5.5))) continue; const q = spot(c, x, w, taken, 0); if (q !== null) { j++; put(what, q); } }
    }
    // One soft sound for an uppah, however many places answer it, and a little after the uppah itself. But whoever has a voice, and a word in the picture, is not kept quiet by something that only tinkles: one voice comes on top
    let rang = -9, spoke = -9;
    const first = s => { if (s.t - rang < 0.15 && s.t >= rang) return false; rang = s.t; return true; };
    const ring = (s, freq, secs, vol, type, to, soft) => { if (first(s)) s.note(freq, 0.2, secs, Math.min(0.08, vol), type || 'triangle', to, soft); };
    const speaks = s => { if (s.t - spoke < 0.15 && s.t >= spoke) return false; spoke = rang = s.t; return true; };
    let baaed = -9;
    const baa = (s, freq) => { if (!speaks(s)) return; const soon = s.t < baaed + 2.5 && s.t >= baaed; if (!soon) baaed = s.t; for (let k = 0; k < (soon ? 2 : 6); k++) s.note(freq + 14 - k * 5, 0.2 + k * 0.09, 0.115, 0.05, 'sawtooth', freq - 12 - k * 5, 0.02); };       // it trembles; again soon, it is only short
    const hopped = (s, o) => { o.n = (o.n || 0) + 1; o.at = s.t; };        // a place remembers how often, and when last
    const answer = (s, o) => { const x = s.X(o.x, o.z); if (x > -30 && x < s.W - 14) o.reply(s, o); };        // only what you can see answers, or the joke would be over before you get there
    const ago = (s, o, late) => o.at === undefined ? 99 : s.t - o.at - (late || 0);
    const arc = (t, secs) => t > 0 && t < secs ? Math.sin(t / secs * Math.PI) : 0;       // up and down once
    const OPT = { lit: false, alpha: undefined, flip: false, high: undefined }, opt = (lit, alpha, flip, high) => { OPT.lit = lit; OPT.alpha = alpha; OPT.flip = !!flip; OPT.high = high; return OPT; };      // always the same one: nothing for the dustman
    const LIT = { lit: true }, FLIP = { flip: true }, INK = '#1c1018';
    // Where the snow lies against the foot of each picture, from here to there. It is laid in the light of the hour: painted into the picture it went grey at night, a doormat. (draw.py writes this line.)
    const LIP = { barrel: [-15, 15], birdbox1: [-9, 9], birdbox2: [-9, 9], blown0: [-16, 16], blown1: [-16, 16], book: [-48, 54], button: [-14, 14], candle: [-30, 38], clock1: [-27, 28], clock2: [-27, 28], comb: [-44, 48], crib: [-14, 14], curl1: [-29, 34], curl2: [-22, 35], curl3: [-11, 10], den: [-48, 50], fence: [-30, 30], gate1: [-36, 36], gate2: [-36, 36], home: [-70, 80], homesledge: [-14, 16], house0: [-51, 51], house1: [-71, 71], house2: [-45, 43], house3: [-59, 59], hurdle: [-16, 16], lampstump1: [-20, 20], lampstump2: [-20, 20], lpole: [-10, 10], mail1: [-10, 10], mail2: [-10, 10], mug: [-32, 40], pole: [-8, 9], shovel: [-21, 21], shroom0a: [-10, 10], shroom0b: [-10, 10], shroom1a: [-15, 15], shroom1b: [-15, 15], sign1: [-10, 10], sign2: [-10, 10], slamp: [-10, 10], slipper1: [-52, 54], slipper2: [-52, 54], snowman1: [-14, 14], snowman2: [-14, 14], sock: [-14, 28], souppot: [-26, 26], specs: [-48, 48], stump: [-20, 20], teddyflop: [-44, 26], teddysit: [-36, 36], teddyup: [-36, 36], woodpile: [-30, 30], zed1: [-20, 17], zed2: [-27, 23], zed3: [-36, 30] };
    const foot = (s, n, x, y, o) => { const l = LIP[n]; if (!l) return; const back = o && o.flip, a = x + (back ? -l[1] : l[0]), w = l[1] - l[0], col = s.L.css.bankHi; s.rect(a + 2, y - 1, w - 5, 1, col); s.rect(a, y, w, 2, col); s.rect(a + 3, y + 2, w - 9, 1, col); s.rect(a + w * 0.16, y - 2, w * 0.2, 1, col); s.rect(a + w * 0.6, y - 2, w * 0.24, 1, col); };
    const stand = (s, n, x, y, up, o) => { s.put(n, x, y - Math.round(up || 0), o); foot(s, n, x, y, o); };      // a picture that stands in the snow; up: how far it is off the ground just now
    const HALO = { lit: true, alpha: 1 }, HALOS = [6, 9, 14, 19, 26, 32], HALOES = HALOS.map((r, k) => 'halo' + k);
    const glow = (s, x, y, r, a) => { let k = 0; while (k < 5 && HALOS[k + 1] <= r + 1) k++; HALO.alpha = a; s.put(HALOES[k], x, y, HALO); };      // the light round a lamp: one picture, seen through
    const inSight = (s, x) => x > s.W * 0.31 && x < s.W - 20;        // right of the rider's own balloon

    // ── 5. SNORE HILL ────────────────────────────────────────────────────────────────────────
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
        if (g.boo < 0) { // the first ice after part three begins tickles too much. And if there is no ice, he sneezes all the same
            if (x > g.b + 2 && z < 3) g.boo = s.t - z; else if (x > g.b + (end - g.b) * 0.16) g.boo = s.t;
            if (g.boo >= 0) sneeze(s);
        }
        if (g.over < 0 && (x >= end - 9 && s.t - g.at > 0.6 || x >= end - 4)) { g.over = s.t; for (const o of g.last) o.at = s.t + 0.15 + (end - o.x) * 0.012; }       // turning over begins before the line, so you see it; and whatever stands by the line hops
        g.b0 = g.boo < 0 ? -1 : s.t - g.boo; g.o0 = g.over < 0 ? -1 : s.t - g.over; g.up = s.t - g.at; g.slept = g.o0 > 0.84;
        const over = s.smooth(clamp(g.o0 / 0.9, 0, 1)), left = s.W * 0.34, rest = s.W < s.H ? s.W * 0.8 : Math.min(left, s.W / 2 - 176);       // turning over he rolls to one side, so that none of him is behind the words at the top
        g.x0 = -Math.round(slide(s, x) + (left - rest) * over); g.y0 = s.horizon + 2;
        if (over > 0) { const snow = ridge(s, g.x0 + HEAD[0]); g.y0 = Math.round(s.lerp(g.y0, Math.min(g.y0, snow + 38 + Math.max(0, 54 - snow) - clamp((snow - 60) * 0.35, 0, 20)), over)); }       // and up on his pillow, till his smile is above the snow. Where there is hardly any sky he lies lower, or his shut eyes would be cut off at the top
        g.itch = g.boo >= 0 ? 0 : x > g.b ? 2 : x > g.a && (g.n - g.nA > 3 || x > g.a + (g.b - g.a) * 0.6) ? 1 : 0;       // the more you hop, the more his nose wrinkles
        g.breath = s.calm ? 0 : Math.sin(s.t * 1.5);
        g.swell = g.itch === 2 ? 7 : 0; g.wave = Math.min(g.up, g.b0 >= 0 ? g.b0 : 9, g.o0 >= 0 ? g.o0 : 9) * 17;
        g.jelly = s.calm ? 0 : Math.max(Math.exp(-g.up * 2.4) * Math.min(10, 4 + g.n * 0.4), g.b0 >= 0 ? 13 * Math.exp(-g.b0 * 1.6) : 0, g.o0 >= 0 ? 14 * Math.exp(-g.o0 * 1.3) : 0);
        g.nod = Math.round(g.breath * 1.3) - (g.itch === 2 ? 3 : 0) + (g.b0 > 0.12 && g.b0 < 0.9 ? 7 : 0) - Math.round(10 * arc(g.o0, 0.32) + 8 * arc(g.o0 - 0.32, 0.52));
        g.wink = g.b0 > 1.2 && g.o0 < 0 && g.up < 0.95 && g.up > 0.03 ? g.n % 6 === 5 ? 3 : 1 + g.n % 2 : 0; if (g.wink) g.nod -= Math.round(8 * arc(g.up - 0.03, 0.92));      // one eye opens, finds you, and shuts again; now and then both. He lifts his head for it, and smiles
    }
    const rise = u => belly(u) * (giant.breath * 4 + giant.swell + giant.jelly * Math.sin(u * 0.045 - giant.wave));
    const him = (s, n, x, y, o) => s.put(n, giant.x0 + x, giant.y0 + y, o), face = (s, n, a, b, o) => s.put(n, giant.x0 + faceX(a, b), giant.y0 + faceY(a, b) + giant.nod, o);
    const FEET = ['gifeet0', 'gifeet1', 'gifeet2'], NOSE = ['ginose0', 'ginose1', 'ginose2', 'ginose3'], SLEEPZ = ['sleepz1', 'sleepz2', 'sleepz3'];
    const mouthAt = s => giant.x0 + faceX(-66, 34);
    function snorer(s) {
        const g = giant; if (!g.c) return; moods(s);
        const { x0, y0, up, b0, o0 } = g, t = s.t, blow = b0 > 0.12 && b0 < 0.9;
        him(s, FEET[up < 0.9 && !s.calm ? 1 + (up * 9 & 1) : 0], 0, 0);
        const q = s.put('giquilt', -9999, 0), aside = Math.round(34 * arc(o0 - 0.1, 1.1));       // the cover goes up and down in slices, so it can wobble like a jelly; and when he turns he takes it with him
        if (q) for (let u = 0; u < q.w; u += 6) { const w = Math.min(6, q.w - u); s.ctx.drawImage(q.c, u, 0, w, q.h, x0 + 66 - q.ax + u - aside, y0 - q.ay - Math.round(rise(u)), w, q.h); }
        if (o0 > 0.32 && !g.slept) { // right round he goes: his cheek, the back of him, his cheek again
            him(s, o0 > 0.5 && o0 < 0.66 ? 'giback' : 'giturn', HEAD[0], HEAD[1] + g.nod); him(s, 'gicap', HEAD[0], HEAD[1] + g.nod); face(s, 'owlwow', 84, 40); return;
        }
        him(s, 'gihead', HEAD[0], HEAD[1] + g.nod);
        if (b0 < 0.12 || g.slept) { // hat and owl are where they belong. Unless she is on a stump just now
            him(s, 'gicap', HEAD[0], HEAD[1] + g.nod - (g.itch === 2 ? 2 : 0));
            if (!g.owls.some(o => perch(s, o) > 0)) face(s, g.slept ? up < 0.8 ? 'owlwow' : 'owlsleep' : up < 1.1 ? g.n - g.nA > 5 ? 'owlno' : 'owlshh' : g.itch ? 'owllook' : 'owlsleep', 84 + (up < 0.4 && !s.calm ? (up * 20 & 1) * 2 : 0), 40);
        } else face(s, 'gituft', 0, -46);
        him(s, 'gihand', 400, -100 - Math.round(rise(334)));
        face(s, 'gibeard', 0, 40);
        for (let k = 0; k < 2; k++) {
            const a = k ? 28 : -28, open = g.wink & (k + 1);
            face(s, open ? 'gieyelaugh' : g.itch === 2 || b0 >= 0 && b0 < 1.1 || o0 >= 0 && !g.slept ? 'gieyetight' : 'gieyeshut', a, -6, k ? FLIP : undefined);
            if (open) { const me = s.on(s.px, 0, 0.8), dx = me.x - x0 - faceX(a, -6), dy = me.y - y0 - faceY(a, -6), d = Math.hypot(dx, dy) || 1; him(s, 'gipupil', faceX(a, -5) + dx / d * 6, faceY(a, -5) + g.nod + dy / d * 2); }
            if (g.wink) face(s, k ? 'gibrowr' : 'gibrowl', a, open ? -31 : -27); else face(s, 'gibrow', a, g.itch === 2 ? -34 : -30, k ? undefined : FLIP);
        }
        const smile = g.wink || g.slept, smack = b0 < 0 && !g.itch && up < 0.7, hic = g.m % 3 === 1, near = s.px > g.b + 12, mouth = mouthAt(s) < s.W - 60;
        if (!smile) face(s, blow || g.itch === 2 && b0 < 0 && near ? 'gimouthhuge' : smack && !hic ? 'gimouthsmack' : 'gimouthsnore', 0, 52);
        face(s, smile ? 'gitashsmile' : blow || smack && (up * 8 & 1) ? 'gitash2' : 'gitash', 0, 34);
        face(s, NOSE[b0 >= 0 && b0 < 9 ? 3 : up < 0.8 && g.itch ? 2 : g.itch], 0, 14 - (smack ? 0 : g.itch && up < 0.8 ? 3 : 0));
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
    // The nightcap comes down like a parachute with the owl hanging from it. Every uppah of yours blows it up again, so it only lands when he turns over.
    function parachute(s, b0) {
        const g = giant, t = Math.min(1, (b0 - 0.12) / 0.7), up = arc(g.up - 0.05, 0.9) * 16, sway = s.calm ? 0 : Math.sin(s.t * 1.7), over = g.o0 >= 0 ? s.smooth(clamp(g.o0 / 0.3, 0, 1)) : 0;
        const x = g.x0 + s.lerp(s.lerp(HEAD[0], HEAD[0] + 196, Math.sqrt(t)) + sway * 5, HEAD[0], over), y = g.y0 + s.lerp(HEAD[1] - Math.sin(t * Math.PI) * 60 + (t >= 1 ? 4 + sway * 2 : 0) - up, HEAD[1], over);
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
    // The animals and things beside the bed. k: how many of its kind came before it. The jokes go on from one to the next, so that somebody who hops at each of them just once sees how they end.
    const Z = -6.2, ZEDS = ['zed1', 'zed2', 'zed3'], FLAMES = ['flame0', 'flame1', 'flame2'], ZEDX = [-1.9, -0.6, 1.2];
    const flight = o => ({ x: o.x, z: o.z, from: o.x - 60, to: o.x + 60, draw(s) {
        const k = perch(s, o), g = giant; if (k <= 0 || k >= 1) return;
        s.put(s.t * 6 & 1 ? 'owlfly' : 'owlwow', s.lerp(g.x0 + faceX(84, 40), s.X(o.x, o.z), k), s.lerp(g.y0 + faceY(84, 40) + g.nod, s.Y(o.x, o.z) - 25, k) - Math.sin(k * Math.PI) * 30);
    } });
    const BEDSIDE = {
        slippers: { wide: 7.4, draw(s, o) { // one ear nodded over till you hop; and a mouse lives in the toe
            for (let k = 1; k >= 0; k--) {
                const x = s.X(o.x + (k ? 1.9 : -1.7), o.z - k * 0.5), y = s.Y(o.x + (k ? 1.9 : -1.7), o.z - k * 0.5), t = ago(s, o, k * 0.12), up = t > 0 && t < 1.1;
                stand(s, up ? 'slipper2' : 'slipper1', x, y, arc(t, 0.35) * 5);
                const h = Math.round(clamp(Math.min(t * 6, (1.5 - t) * 5), 0, 1) * 31); if ((k === 0 || (o.n || 0) + o.k > 1) && h > 0) s.put('mouse', x - 29, y - 33 + 31 - h, opt(false, undefined, false, h));
            }
        }, hop(s, o) { hopped(s, o); ring(s, 1175, 0.12, 0.035, 'triangle', 1568, 0.01); } },
        // Count them: at every uppah the queue moves up and one goes over the hurdle. The last in the row is asleep, so they pile up on him
        flock: { wide: 7.6, draw(s, o) {
            const step = 1.55, x0 = o.x - 3.1, n = (o.n || 0) + (o.k ? o.k + 1 : 0), y4 = s.Y(x0 + step * 4, o.z + 0.3); stand(s, 'hurdle', s.X(x0 + step * 2.5, o.z), s.Y(x0 + step * 2.5, o.z));
            stand(s, 'sheepsleep', s.X(x0 + step * 4, o.z + 0.3), y4); if (!n || ago(s, o) > 1.2) s.put('sleepz1', s.X(x0 + step * 4, o.z) + 26, y4 - 26 - (s.calm ? 0 : Math.round((s.t * 0.7 % 1) * 8)));
            for (let i = 0; i < 3; i++) {
                const t = o.n ? clamp(ago(s, o, 0.03 + i * 0.1) / 0.45, 0, 1) : 1, a = Math.min(4, 2 - i + Math.max(0, n - 1)), b = Math.min(4, 2 - i + n), k = s.lerp(a, b, t), x = x0 + step * k, tier = (i + 1) * 17;
                const high = a !== b ? Math.sin(t * Math.PI) * (a === 2 || b === 4 ? 24 : 11) : b === 4 ? arc(ago(s, o, i * 0.06), 0.4) * (4 + i * 4) : 0, up = s.lerp(a >= 4 ? tier : 0, b >= 4 ? tier : 0, t);
                s.put(high > 2 ? 'sheepjump' : 'sheepstand', s.X(x, o.z + 0.3), s.Y(x, o.z + 0.3) - Math.round(high + up));
            }
        }, hop(s, o) { hopped(s, o); baa(s, 330); } },
        zeds: { wide: 5.6, draw(s, o) { // his snore has frozen, and falls into step
            for (let k = 0; k < 3; k++) { const x = o.x + ZEDX[k]; stand(s, ZEDS[k], s.X(x, o.z), s.Y(x, o.z), arc(ago(s, o, k * 0.11), 0.42) * (9 + k * 4)); }
        }, hop(s, o) { hopped(s, o); ring(s, 130, 0.55, 0.06, 'sawtooth', [150, 88], 0.2); } },
        teddy: { wide: 3.2, draw(s, o) { // arms up as you go up. In the end it is too much for him
            const t = ago(s, o), n = (o.n || 0) + (o.n ? o.k : 0), down = n > 2 || n === 2 && t > 0.44, x = s.X(o.x, o.z), y = s.Y(o.x, o.z);
            stand(s, down ? 'teddyflop' : t < 0.75 ? 'teddyup' : 'teddysit', x, y, down ? n === 2 ? arc(t - 0.44, 0.24) * 5 : arc(t, 0.4) * 4 : arc(t, 0.4) * 9);
        }, hop(s, o) { hopped(s, o); ring(s, 440, 0.2, 0.04, 'triangle', 587, 0.02); } },
        candle: { wide: 2.8, draw(s, o) { // the flame hops off its wick and comes down on it again
            const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = Math.round(arc(ago(s, o, 0.02), 0.6) * (16 + Math.min(20, 4 * (o.n || 0)))), k = s.calm ? 0 : (s.t * 7 | 0) % 3;
            glow(s, x, y - 78 - up, 26, 0.22); stand(s, 'candle', x, y); s.put(FLAMES[k], x, y - 67 - up, LIT);
            if (up > 6) for (let q = 0; q < 4; q++) s.rect(x - 9 + q * 6, y - 64 - (up * (q % 2 ? 0.4 : 0.7) | 0), 2, 2, '#fcc72c');
        }, hop(s, o) { hopped(s, o); ring(s, 880, 0.18, 0.026, 'sine', 1320, 0.015); } },
        mug: { wide: 3.4, draw(s, o) { // the duck jumps with you and goes in head first
            const t = ago(s, o), x = s.X(o.x, o.z), y = s.Y(o.x, o.z), bob = s.calm ? 0 : Math.round(Math.sin(s.t * 2.4 + o.x) * 1.2), up = arc(t, 0.5) * (22 + 5 * Math.min(4, o.n || 0));
            stand(s, 'mug', x, y); s.put(t < 0.42 ? 'duckup' : t < 1.05 ? 'duckdive' : 'duckswim', x + (s.calm ? 0 : Math.round(Math.sin(s.t * 0.9 + o.x) * 5)), y - 47 + bob - Math.round(up));
            if (t > 0.45 && t < 0.8) for (let q = 0; q < 5; q++) s.rect(x - 16 + q * 8, y - 52 - (arc(t - 0.45, 0.35) * (8 + q % 3 * 5) | 0), 3, 3, q % 2 ? '#a87446' : '#e8daca');
            for (let q = 0; q < 2; q++) { const u = s.calm ? 0.4 : (s.t * 0.5 + q * 0.5) % 1; s.disc(x - 8 + q * 16 + Math.sin(u * 6 + q) * 3, y - 66 - u * 24, 2 + u * 2 | 0, '#cfdcfa', 0.5 - 0.4 * u); }
        }, hop(s, o) { hopped(s, o); ring(s, 470, 0.16, 0.042, 'sawtooth', [523, 370], 0.012); } },
        // In the puddle where he dribbles swims his bath duck. The second time three small real ones swim behind it: they think it is their mother
        ducks: { wide: 7, water: true, draw(s, o) {
            const t = ago(s, o), y = s.on(o.x, o.z, -0.1).y, x = s.X(o.x + (o.k ? 1.6 : 0.2), o.z), dive = t > 0.5 && t < 1.05;
            for (let k = 0; k < (o.k ? 3 : 0); k++) afloat(s, SMALL, s.X(o.x - 1 - k * 1.15, o.z), y, t - 0.12 - k * 0.12, 12, 14, k, 1.05, LIT);
            afloat(s, BATH, x, y, t, 16, 34, 5, 1.05, LIT); if (dive) for (let q = 0; q < 6; q++) s.rect(x - 30 + q * 12, y - 6 - (arc(t - 0.5, 0.4) * (14 + q % 3 * 9) | 0), 4, 4, q % 2 ? '#cfdcfa' : '#fff');
        }, hop(s, o) { hopped(s, o); ring(s, 540, 0.17, 0.04, 'sawtooth', [587, 420], 0.012); } },
        book: { wide: 4, draw(s, o) { // it is a tent, and somebody in it reads late
            const t = ago(s, o), x = s.X(o.x, o.z), y = s.Y(o.x, o.z), h = Math.round(clamp(Math.min(t * 6, (1.3 - t) * 5), 0, 1) * 24);
            glow(s, x + 4, y - 10, 19, 0.2); stand(s, 'book', x, y, arc(t, 0.4) * 6); if (h) s.put('mouse', x + 5, y - h + 29, opt(false, undefined, false, h));
        }, hop(s, o) { hopped(s, o); ring(s, 1319, 0.12, 0.035, 'triangle', 1760, 0.01); } },
        clock: { wide: 3, draw(s, o) { // asleep as well. It very nearly goes off, and the next one does
            const t = ago(s, o), on = t < 0.9, j = on && !s.calm ? (t * 30 & 1) * 2 - 1 : 0, x = s.X(o.x, o.z), y = s.Y(o.x, o.z);
            stand(s, on ? 'clock2' : 'clock1', x + j, y, arc(t, 0.4) * 8);
            if (on && o.n + o.k > 1 && inSight(s, x + 30)) s.say('BRRR', x + 26, y - 62);
        }, hop(s, o) { hopped(s, o); if (speaks(s)) for (let k = 0; k < 9; k++) s.note(k & 1 ? 1760 : 1480, 0.2 + k * 0.05, 0.07, 0.05, 'triangle'); } },
        specs: { wide: 4.2, draw(s, o) { // nobody is wearing them. Then who is looking?
            const t = ago(s, o), x = s.X(o.x, o.z), y = s.Y(o.x, o.z);
            if (t < 0.9) { const d = s.X(s.px, 0) < x ? -4 : 4; for (let a = -25; a < 26; a += 50) { s.disc(x + a, y - 21, 11, '#f2f6ff'); s.disc(x + a + d, y - 18, 5, INK); s.rect(x + a + d + 1, y - 22, 3, 3, '#fff'); } }
            stand(s, 'specs', x, y, arc(t, 0.3) * 3);
        }, hop(s, o) { hopped(s, o); ring(s, 988, 0.16, 0.035, 'triangle', 740, 0.01); } },
        comb: { wide: 4.4, draw(s, o) { stand(s, 'comb', s.X(o.x, o.z), s.Y(o.x, o.z), arc(ago(s, o), 0.3) * 4); }, hop(s, o) { hopped(s, o); ring(s, 1047, 0.12, 0.035, 'triangle', 1319, 0.01); } },
        curls: { wide: 4.6, draw(s, o) { // the beard, where it comes up out of the snow, springy: once with a bow in it, once with a nest
            const t = ago(s, o); stand(s, 'curl3', s.X(o.x + 1.75, o.z + 0.35), s.Y(o.x + 1.75, o.z + 0.35), arc(t - 0.08, 0.34) * 5); stand(s, o.k % 2 ? 'curl2' : 'curl1', s.X(o.x - 0.5, o.z), s.Y(o.x - 0.5, o.z), arc(t, 0.36) * 8);
        }, hop(s, o) { hopped(s, o); if (o.k % 2) ring(s, 1760, 0.1, 0.03, 'triangle', 2093, 0.01); else ring(s, 392, 0.22, 0.04, 'triangle', 784, 0.01); } },
        owl: { wide: 3.6, draw(s, o) { // shh! And crosser every time, till he pulls his cap down
            const t = ago(s, o), on = t < 1, n = (o.n || 0) + o.k * 2, x = s.X(o.x, o.z), y = s.Y(o.x, o.z), here = perch(s, o) === 1;
            stand(s, 'stump', x, y); if (!here) return; s.put(on ? n > 2 ? 'owlno' : 'owlshh' : (o.n || 0) ? 'owllook' : 'owlsleep', x + (on && n > 2 && !s.calm ? (t * 16 & 1) : 0), y - 25 - Math.round(arc(t, 0.25) * 4));
            if (on && inSight(s, x)) s.say(n > 2 ? 'SHHH!' : 'SHH', x + 18, y - 58); else if (!o.n) s.put('sleepz1', x + 20, y - 66);
        }, hop(s, o) { hopped(s, o); if (speaks(s)) s.whoosh(2500, 2000, 0.5, 0.11, 0.2, 0.08); } },
        hankie: { wide: 4.6, draw(s, o) { // after the sneeze he will need it
            const xa = o.x - 1.7, xb = o.x + 1.7, x = s.X(xa, o.z), x2 = s.X(xb, o.z), y = s.Y(xa, o.z), y2 = s.Y(xb, o.z), a = s.put('hankie', -9999, 0), t = ago(s, o); if (!a) return;
            stand(s, 'pole', x, y); stand(s, 'pole', x2, y2);
            for (let u = -8; u < x2 - x + 8; u += 4) s.rect(x + u, y - 53 + (y2 - y) * u / (x2 - x) + Math.sin(clamp(u / (x2 - x), 0, 1) * Math.PI) * 4, 4, 1, INK);
            const flap = s.calm ? 0 : 1.4 + 7 * Math.exp(-t * 2.2), left = Math.round((x + x2) / 2) - (a.w >> 1);
            for (let u = 0; u < a.w; u += 4) { const line = y - 52 + (y2 - y) * (left + u - x) / (x2 - x) + 3; for (let r = 0; r < a.h; r += 12) s.ctx.drawImage(a.c, u, r, 4, Math.min(12, a.h - r), left + u + Math.round(flap * r / 24 * Math.sin(s.t * 5 - r * 0.06)), Math.round(line + r - a.ay - flap * r / 30 * (1 + Math.sin(u * 0.16 - s.t * 7))), 4, Math.min(12, a.h - r)); }
        }, hop(s, o) { hopped(s, o); if (first(s)) s.whoosh(500, 1100, 0.25, 0.3, 0.2, 0.03); } },
        blown: { wide: 5, draw(s, o) { // where the sheep went: up the firs. One calls, and the other answers
            for (let k = 0; k < 2; k++) {
                const t = ago(s, o, k * 0.3), X = o.x + (k ? 1.3 : -1.25), z = o.z - k * 0.5, x = s.X(X, z), y = s.Y(X, z);
                stand(s, t > 0 && t < 0.7 ? 'blown1' : 'blown0', x, y, s.calm ? 0 : arc(t, 0.5) * 3); if (t > 0 && t < 0.6 && inSight(s, x + 20) && (o.k + k) % 2 === 0) s.say('BAA', x + 24, y - 78);
            }
        }, hop(s, o) { hopped(s, o); baa(s, 290); } },
    };
    // A duck on the water: up on its toes when you go up, then head first, then as before. set: its three pictures; leap: how high; half: how wide the ring round it
    const BATH = ['bathduckswim', 'bathduckup', 'bathduckdive'], MUM = ['mumduckswim', 'mumduckup', 'mumduckdive'], SMALL = ['ducklingswim', 'ducklingup', 'ducklingdive'];
    function afloat(s, set, x, y, t, leap, half, k, late, o) {
        const wet = t > 0.45 && t < (late || 1.05), h = t > 0 ? Math.round(arc(t, 0.45) * leap) : 0, bob = s.calm ? 0 : Math.round(Math.sin(s.t * 2.2 + k * 1.7)), ring1 = wet ? 4 : 0;
        s.put(set[t > 0 && t < 0.45 ? 1 : wet ? 2 : 0], x, y + bob - h, o); if (h > 2) return;
        s.rect(x - half - 3 - ring1, y + bob, half * 2 + 6 + ring1 * 2, 1, s.L.css.iceHi); s.rect(x - half - ring1, y + bob + 2, half * 2 + ring1 * 2, 1, s.L.css.iceMid);
    }
    // for the three parts: what stands at the hops, and what stands between them. The brooks have the ducks. Towards the end only low things: his face is behind them.
    const BESIDE = [[['flock', 'teddy', 'flock', 'mug'], ['slippers', 'candle', 'zeds', 'mug', 'book', 'candle', 'comb', 'zeds']], [['owl', 'specs', 'owl', 'book'], ['curls', 'candle', 'curls', 'comb', 'mug', 'slippers', 'zeds']], [['blown', 'teddy', 'clock', 'blown', 'clock', 'flock', 'book'], ['hankie', 'mug', 'candle', 'specs', 'blown']]];
    // Now and then something small on the near side as well: low, and only where the track runs level
    const NEAR = 5.9;
    function nearby(out, c, a, b, step, names, wave) {
        for (let x = Math.max(25, a + step * 0.4), k = 0; x < b; x += step + k++ % 3 * 4) if (!c.heaps.some(q => x > q.a - 3 && x < q.b + 3) && !c.creeks.some(q => x > q.a - 3 && x < q.b + 3) && !c.forks.some(q => x > q.x0 - 3 && x < q.end + 3) && !c.ramps.some(q => x > q.a - 2 && x < q.x + 3)) out.push({ x, z: NEAR, near: true, name: names[out.filter(o => o.near).length % names.length], leap: wave || 4, draw: small, hop: hopped });
    }
    function small(s, o) { // it comes up quickly from under the edge of the picture, all of it, rather than stand there cut in half or behind the line that shows how far it is
        const X = s.X(o.x, NEAR), y = s.Y(o.x, NEAR), Y = y + Math.max(0, y - s.H + 13) * 4, up = Math.round(arc(ago(s, o, 0.05), 0.35) * o.leap); if (Y > s.H + 32) return;
        stand(s, o.name, X, Y, up); if (o.name === 'hog') flameOn(s, X - 2, Y - up - 25, 0);
    }
    // Nobody plants a wood in front of his face: the firs stand in clumps, with room between
    const clear = (from, to, on, off) => { const out = []; for (let x = from, k = 0; x < to; k++) { const w = on[k % on.length]; out.push({ x: x + w / 2, z: -8, wide: w, draw: none }); x += w + off[k % off.length]; } return out; };
    const LAP = 1024 / 29;       // game.js: the loop after the line, two repeats of the snow
    const again = (out, o) => { out.push(Object.assign(o, { loop: true })); for (let k = 1; k < 5; k++) out.push({ x: o.x + k * LAP, z: o.z, wide: o.wide, draw: none }); };
    P.LEVELS[5] = {
        cabins: [], pals: false, village: false, back: snorer,
        build(c) {
            const L = c.length, a = part(5, 1, c), b = part(5, 2, c), ramp = c.ramps.find(q => q.x > b), open = ramp && ramp.x < b + (L - b) * 0.4 ? ramp.x + 1 : b + (L - b) * 0.16;
            baaed = -9; Object.assign(giant, { c, a, b, n: 0, nA: 0, m: 0, at: -99, boo: -1, over: -1, b0: -1, o0: -1, last: [], owls: [] });
            const taken = [], many = {}, out = clear(2, b, [10, 13, 9, 15], [4.5, 3.5, 5]).concat(clear(open, L + 10, [10, 13, 9, 15], [4.5, 3.5, 5]), [0, 1, 2, 3, 4].flatMap(k => clear(L + 14 + k * LAP, L + 10 + (k + 1) * LAP - 6, [13, 10], [4.5])));
            out.push({ x: 0, z: -7.9, from: -99, to: FAR, draw: blast }, { x: (b + open) / 2, z: -8, wide: open - b, draw: none }, { x: L - 2, z: -8, wide: 24, draw: none });       // from the parcel to the ramp nothing grows before his face, nor where he turns over
            const put = (what, x) => { const w = BEDSIDE[what], o = Object.assign({ x, z: w.water ? -4.9 : x > b ? Z + 1.3 : Z, k: many[what] = (many[what] === undefined ? -1 : many[what]) + 1 }, w, { hop: answer, reply: w.hop }); out.push(o); if (L - x < 16) giant.last.push(o); if (what === 'owl') { giant.owls.push(o); out.push(flight(o)); } if (what === 'zeds') out.push({ x: x - 0.6, z: -8, wide: w.wide, draw: none }); };
            for (const q of c.creeks) put('ducks', (q.a + q.b) / 2);
            taken.push([(b + open) / 2 - 1, open - b - 2]);
            BESIDE.forEach(([story, rest], k) => furnish(c, k ? part(5, k, c) : 0, part(5, k + 1, c), taken, k === 2 ? 7.5 : 6.5, story, rest, put, what => BEDSIDE[what].wide));
            for (const [d, what] of [[24.6, 'flock'], [32, 'zeds']]) again(out, Object.assign({ x: L + d, z: Z, k: 2 }, BEDSIDE[what]));
            nearby(out, c, 0, a, 31, ['sheepsleep', 'sock', 'button']); nearby(out, c, a, b, 27, ['button', 'sock', 'sheepsleep']); nearby(out, c, open, L, 33, ['sock', 'button', 'sheepsleep']);
            // last of all, so that whatever is beside the track may speak first
            out.push({ x: 0, z: 9, from: -99, to: FAR, draw: none, hop(s) {
                const g = giant; g.n++; g.at = s.t; if (s.px < g.a) g.nA = g.n; const near = g.x0 !== undefined && mouthAt(s) < s.W - 60; if (near) g.m++;
                if (near && g.m % 3 === 1 && g.boo < 0 && !g.itch && (s.px < g.a || g.n - g.nA < 4)) s.note(330, 0.42, 0.12, 0.06, 'triangle', 700, 0.01);       // his HIC comes after whatever the others say
                else if (s.px < g.a) ring(s, 120, 0.5, 0.06, 'sawtooth', [140, 84], 0.15); else if (g.boo < 0) ring(s, 349, 0.4, 0.04, 'triangle', 494, 0.2); else ring(s, 392, 0.16, 0.04, 'triangle', 587, 0.02);
            } });
            return out;
        },
        // game.js may tell what happens to the rider (e.type). Then the turning over can be heard as well; without it it is only seen
        heard(s, what) {
            const g = giant; if (!g.c) return;
            if (what === 'finish') { s.note(165, 0.6, 0.8, 0.06, 'sawtooth', [180, 98], 0.2); s.whoosh(700, 300, 0.6, 0.2, 0.6, 0.1); }       // the trumpets go first
        },
    };

    // ── 6. HOME TIME ─────────────────────────────────────────────────────────────────────────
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
    // The great ladle in the sky: one star more at every uppah. When all seven are there it pours, every time.
    const LADLE = [[-37, 6], [-25, -1], [-13, 1], [0, 6], [3, 20], [21, 21], [25, 7]], starX = [0, 0, 0, 0, 0, 0, 0], starY = [0, 0, 0, 0, 0, 0, 0];
    function moon(s) {
        const n = eve.n, x0 = s.W * 0.82, y0 = 13, up = ago(s, eve), pour = n > 7 ? arc(up, 1) * 0.5 : 0, cs = Math.cos(pour), sn = Math.sin(pour);
        for (let k = 0; k < 7; k++) { const a = LADLE[k][0] - 12, b = LADLE[k][1] - 12; starX[k] = x0 + a * cs - b * sn + 12; starY[k] = y0 + a * sn + b * cs + 12; }
        if (n > 6) for (let k = 0; k < 7; k++) { const j = k === 6 ? 3 : k + 1; for (let q = 1; q < 5; q++) s.rect(starX[k] + (starX[j] - starX[k]) * q / 5, starY[k] + (starY[j] - starY[k]) * q / 5, 1, 1, '#9eb4eb'); }
        for (let k = 0; k < 7; k++) { const x = starX[k], y = starY[k]; if (k < n) { const big = k === n - 1 && up < 0.5 ? 4 : 2; s.rect(x - big, y, big * 2 + 1, 1, '#ffec96'); s.rect(x, y - big, 1, big * 2 + 1, '#ffec96'); s.rect(x - 1, y - 1, 3, 3, '#fff'); } else s.rect(x, y, 1, 1, '#9eb4eb'); }
        if (pour) for (let k = 0; k < 4; k++) { const t = up - 0.3 - k * 0.12; if (t > 0 && t < 0.8) { const x = starX[6] + 2 + k * 3 + t * 20, y = starY[6] + 10 + t * t * 130; s.rect(x - 1, y - 5, 1, 5, '#ffbe68'); s.rect(x - 1, y, 3, 3, '#ffec96'); } }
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
            const l = o.on[k], u = (k + 0.5) / n, x = Math.round(xa + (xb - xa) * u), t = l.at ? s.t - l.at : -1, y = Math.round(hang(s, x, ya, yb, u, sag) - arc(s.up - 0.04 - Math.abs(x - s.W * 0.3) * 0.0006, 0.3) * 4), q = t > 0 ? Math.max(0, 1 - t / 0.5) : 0;
            if (t > 0) glow(s, x, y + 12, 15 + Math.round(q * 9), 0.15 + q * 0.2);
            s.put(t > 0 ? 'lantern2' : 'lantern1', x, y, t > 0 ? LIT : undefined);
        }
    }
    // The fox on his way home. He keeps ahead of you, hops when you do, jumps the brooks, and picks up his cubs as he goes.
    const foxGround = (s, x) => { // on the bank, or along the back of the bridge; and how high he is over a brook
        const c = s.c; let y = s.Y(x, -4.6), up = 0;
        for (const f of c.forks) { const k = s.smooth(clamp((x - f.deck + 2.6) / 3, 0, 1)) * s.smooth(clamp((f.end + 1.6 - x) / 3, 0, 1)); if (k) { const m = clamp(x, f.deck, f.end); y = s.lerp(y, deckY(s, m, -4.2) + 2, k); up = Math.max(up, 4 * k * (1 - k) * 18); } }
        for (const q of c.creeks) if (x > q.a - 1.2 && x < q.b + 1.2) { const u = (x - q.a + 1.2) / (q.b - q.a + 2.4); y = s.lerp(s.Y(q.a - 1.2, -4.6), s.Y(q.b + 1.2, -4.6), u); up = Math.sin(u * Math.PI) * (16 + 3 * (q.b - q.a)); }
        eve.fy = y; eve.fup = up;
    };
    const LFOX = ['lfox1', 'lfox2', 'lfox3'], CUB = ['cub1', 'cub2', 'cub3'];
    const one = (s, set, x, lag) => { foxGround(s, x); const h = eve.fup + arc(s.up - lag, 0.5) * 24, X = s.X(x, -4.6); s.put(set[h > 5 ? 2 : Math.floor(x * 0.95) & 1], X, eve.fy - h); eve.fx = X; eve.fy -= h; return h; };
    function trotter(s) {
        const e = eve, t = s.t, home = e.den - 2.2, lead = s.lerp(26, 6.6, s.smooth(clamp((s.px - e.a + 9) / 13, 0, 1))) + 9 * s.smooth(clamp((s.px - e.den + 30) / 14, 0, 1)) + (s.calm ? 0 : Math.sin(t * 0.6) * 0.6), x = Math.min(home, s.px + lead);
        if (x >= home && e.back < 0) e.back = t;
        for (; e.next < e.lamps.length && e.lamps[e.next].x < x + 1.4; e.next++) if (e.next % 3 === 0 && !e.lamps[e.next].at) e.lamps[e.next].at = t;       // every third lantern he lights himself, in passing: so it never stays dark, not even if nobody hops
        for (let j = Math.min(3, e.cubs.length) - 1; j >= 0; j--) one(s, CUB, Math.min(home - 1.7 - j * 1.25, x - 2.2 - j * 1.2 - 9 * (1 - s.smooth(clamp((t - e.cubs[j]) / 1.3, 0, 1)))), 0.14 + j * 0.09);
        if (x >= home) { foxGround(s, e.den + 2.6); s.put('foxsit', s.X(e.den + 2.6, -4.6), eve.fy - arc(s.up - 0.06, 0.4) * 8); return; }
        const h = one(s, LFOX, x, 0.05), a = h > 5, swing = s.calm ? 0 : Math.round(Math.sin(t * 8) * 1.5 + (a ? -3 : 0)), X = e.fx + (a ? 36 : 35) + swing, Y = e.fy - (a ? 28 : 25);
        glow(s, X, Y + 13, 19, 0.17); s.put('lantern2', X, Y, LIT);
    }
    const den = { wide: 4.6, draw(s, o) { // home. The door goes yellow, and the lantern hangs on its hook
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), t = eve.back < 0 ? -1 : s.t - eve.back; stand(s, 'den', x, y);
        if (t > 0) { glow(s, x - 8, y - 18, 30, 0.14); s.put('denon', x, y, LIT); glow(s, x - 38, y - 30, 15, 0.16); s.put('lantern2', x - 38, y - 43, LIT); }
        for (let q = 0; q < 3; q++) { const u = s.calm ? q / 3 : (s.t * 0.3 + q / 3) % 1; s.disc(x + 25 + u * 12, y - 86 - u * 26, 2 + u * 3 | 0, '#cfdcfa', 0.6 * (1 - u)); }
    } };

    // Along the fields, in the wood and in the street. k: how many of its kind came before it, as on hill 5: what one begins the next one ends
    const ZH = -6.4, CARROT = ['carrot0', 'carrot1', 'carrot2', 'carrot3'], RABBIT = [2.15, 3.6, 4.75], SHROOM = ['shroom0a', 'shroom1a'], SHROOMLIT = ['shroom0b', 'shroom1b'], SHX = [-1.3, 0, 1.2], SHZ = [0, -0.5, 0.1], BIRDX = [0, -14, 13], BIRDY = [80, 68, 69], HOUSES = ['house0', 'house1', 'house2', 'house3'], HOUSESON = ['house0on', 'house1on', 'house2on', 'house3on'];
    const flameOn = (s, x, y, k) => { glow(s, x, y - 2, 8, 0.2); s.rect(x - 1, y - 5 - (s.calm ? 0 : (s.t * 8 + k * 3 | 0) & 1), 3, 5, '#fcc72c'); s.rect(x, y - 3, 1, 2, '#fff'); };
    const EVENING = {
        gate: { wide: 10.4, draw(s, o) { // it swings open for you, and a wave runs along the fence
            const t = ago(s, o), x = s.X(o.x, ZH), y = s.Y(o.x, ZH);
            for (let k = -2; k < 3; k++) if (k) { const q = o.x + k * 2.02 + Math.sign(k) * 0.28; stand(s, 'fence', s.X(q, ZH), s.Y(q, ZH), arc(t - Math.abs(k) * 0.09, 0.3) * 6); }
            stand(s, t < 1.2 ? 'gate2' : 'gate1', x, y, arc(t, 0.3) * 3);
        }, hop: hopped },
        fence: { wide: 8.4, draw(s, o) { for (let k = 0; k < 4; k++) { const q = o.x + (k - 1.5) * 2.02; stand(s, 'fence', s.X(q, ZH), s.Y(q, ZH), arc(ago(s, o, k * 0.08), 0.3) * 6); } }, hop: hopped },
        mail: { wide: 2.4, draw(s, o) { // one letter more every time, and they stay where they fall
            const t = ago(s, o), x = s.X(o.x, ZH), y = s.Y(o.x, ZH), n = Math.min(5, (o.n || 0) + o.k * 2); stand(s, t < 1 ? 'mail2' : 'mail1', x, y, arc(t, 0.25) * 4);
            for (let k = 0; k < n; k++) { const u = k === n - 1 ? clamp(t / 0.9, 0, 1) : 1; s.put('letter', x + 22 + u * (10 + k * 9) - (k === 3 ? 40 * u : 0), y + (k % 2) * 3 - 34 * (1 - u) - Math.sin(u * Math.PI) * 42); }
        }, hop: hopped },
        // A carrot for the whole family. One bite at every uppah; further on they have eaten most of it, and at last there is only the green left
        carrot: { wide: 7, draw(s, o) {
            const go = clamp((s.px - o.x + 14) * 0.16, 0, 5), t = ago(s, o), n = Math.min(3, (o.n || 0) + o.k * 2), x0 = o.x - 2.4 + go, z = -5.2, step = s.calm ? 0 : Math.floor(x0 * 5), Xa = s.X(x0, z), Ya = s.Y(x0, z);
            stand(s, CARROT[t < 0.12 ? Math.max(0, n - 1) : n], Xa, Ya, arc(t - 0.1, 0.3) * 4);
            let px = s.X(x0 + 1.5, z), py = s.Y(x0 + 1.5, z) - 12;
            for (let k = 1; k < 3; k++) { const h = Math.round(arc(t - k * 0.1, 0.42) * 18), a = s.X(x0 + RABBIT[k], z), b = s.Y(x0 + RABBIT[k], z) - h - (step + k & 1); s.ctx.fillStyle = INK; for (let q = 0; q <= 8; q++) s.ctx.fillRect(Math.round(px + (a - px) * q / 8) - 2, Math.round(py + (b - 14 - py) * q / 8 + Math.sin(q / 8 * Math.PI) * 3), 5, 1); s.put(h > 3 ? 'rabbithop' : 'rabbitwalk', a, b); px = a + 8; py = b - 14; }
            s.put('rabbitmunch', s.X(x0 + RABBIT[0], z) - 4, s.Y(x0 + RABBIT[0], z) - Math.round(arc(t, 0.35) * 14) - (t < 1.2 && !s.calm ? (t * 9 & 1) : 0), FLIP);
            if (t > 0.1 && t < 0.5) for (let q = 0; q < 5; q++) s.rect(s.X(x0 + 1.3, z) + q * 5 - 8, s.Y(x0 + 1.3, z) - 34 - arc(t - 0.1, 0.4) * (8 + q * 7 % 11), 3, 2, q % 2 ? '#f68c28' : '#ffbe68');
        }, hop: hopped },
        hogs: { wide: 5, draw(s, o) { // in a row, each with a candle. One more burns every time, and in the end all four
            const go = clamp((s.px - o.x + 14) * 0.09, 0, 3), n = 1 + Math.min(3, (o.n || 0) + o.k);
            for (let k = 0; k < 4; k++) { const x = o.x - 2.4 + go + k * 1.35, X = s.X(x, o.z), Y = s.Y(x, o.z), up = Math.round(arc(ago(s, o, 0.03 + (3 - k) * 0.09), 0.36) * 12) + (s.calm ? 0 : Math.floor(x * 6) & 1); s.put('hog', X, Y - up); if (3 - k < n) flameOn(s, X - 2, Y - up - 25, k); }
        }, hop: hopped },
        sign: { wide: 2, draw(s, o) { const t = ago(s, o), spin = t < 0.8 && !s.calm; stand(s, spin && (t * 9 & 1) ? 'sign2' : 'sign1', s.X(o.x, ZH), s.Y(o.x, ZH), arc(t, 0.3) * 5); }, hop: hopped },
        birds: { wide: 2.2, draw(s, o) { // it comes out of its house like the one in the clock, and there is always another
            const t = ago(s, o), x = s.X(o.x, ZH), y = s.Y(o.x, ZH), n = (o.n || 0) + o.k; stand(s, t < 0.9 ? 'birdbox2' : 'birdbox1', x, y);
            for (let k = 0; k < Math.min(3, n - 1); k++) s.put('bird', x + BIRDX[k], y - BIRDY[k] - Math.round(arc(t - 0.08 * k, 0.35) * 12), k === 1 ? FLIP : undefined);
            if (t < 0.9) { s.put('bird', x + 3 + Math.round(Math.sin(clamp(t / 0.9, 0, 1) * Math.PI) * 13), y - 44); if (inSight(s, x)) s.say('PIP', x + 26, y - 56); }
        }, hop: hopped },
        shrooms: { wide: 3.6, draw(s, o) { // somebody is at home in each of them
            for (let k = 0; k < 3; k++) { const x = o.x + SHX[k], z = o.z + SHZ[k], on = k < (o.n || 0) + (o.n ? o.k : 0), X = s.X(x, z), Y = s.Y(x, z), up = Math.round(arc(ago(s, o, k * 0.09), 0.34) * 9); if (on) glow(s, X, Y - up - 10, 14, 0.18); stand(s, (on ? SHROOMLIT : SHROOM)[(k + o.k) % 2], X, Y, up); }
        }, hop: hopped },
        stump: { wide: 2.4, draw(s, o) { const t = ago(s, o), x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = Math.round(arc(t, 0.3) * 4); if (o.n) glow(s, x - 2, y - up - 34, 15 + Math.round(9 * Math.max(0, 1 - t / 0.5)), 0.2); stand(s, o.n ? 'lampstump2' : 'lampstump1', x, y, up); }, hop: hopped },
        sledge: { wide: 2.2, draw(s, o) { stand(s, 'homesledge', s.X(o.x, o.z), s.Y(o.x, o.z), arc(ago(s, o), 0.3) * 5); }, hop: hopped },
        // Mother duck and hers, on their way home as well. The last one is always late: first it dives too long, then they all do as it does, and on the pond it rides
        ducks: { wide: 6, water: true, draw(s, o) {
            const t = ago(s, o), y = s.on(o.x, o.z, -0.1).y, go = s.calm ? 0 : clamp((s.px - o.x + 8) * 0.12, -1, 1.2), x = o.x + 1.2 + go, ride = o.k > 1 && (o.n || 0) > 0, h = t < 0.45 ? arc(t, 0.45) * 12 : 0;
            for (let k = 0; k < 3; k++) if (!(k === 2 && ride)) afloat(s, SMALL, s.X(x - 1.5 - k * 1.05, o.z), y, t - 0.1 - k * 0.1 - (k === 2 ? 0.12 : 0), 12, 13, k, k === 2 ? 1.9 : 1.05, LIT);
            if (ride) s.put(t < 0.6 ? 'ducklingup' : 'ducklingswim', s.X(x, o.z) - 7, y - 17 - Math.round(h + arc(t - 0.05, 0.5) * 14), LIT);
            afloat(s, MUM, s.X(x, o.z), y, o.k === 1 ? t : t < 0.45 ? t : 9, 12, 20, 4, 1.05, LIT);
        }, hop(s, o) { hopped(s, o); } },
        lamp: { wide: 1, draw(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); glow(s, x, y - 66, 20, 0.17); stand(s, 'slamp', x, y); s.disc(x, y - 66, 5, '#ffec96', 0.55); }, hop: none },
        // The soup. The lid flies higher every time, and at last it finds a better place
        soup: { wide: 5, draw(s, o) {
            const t = ago(s, o), n = (o.n || 0) + (o.n ? Math.min(2, o.k * 2) : 0), x = s.X(o.x - 0.9, ZH), y = s.Y(o.x - 0.9, ZH), x2 = s.X(o.x + 1.5, ZH), y2 = s.Y(o.x + 1.5, ZH), off = n > 3 || n === 3 && t > 0.7, fly = arc(t, 0.7) * (14 + 12 * Math.min(3, n)), up = Math.round(arc(t - 0.05, 0.4) * 7);
            glow(s, x, y - 6, 24, 0.17); stand(s, 'souppot', x, y); stand(s, t < 0.6 && n < 3 ? 'snowman2' : 'snowman1', x2, y2, up);
            for (let q = 0; q < 3; q++) { const u = s.calm ? q / 3 : (s.t * 0.4 + q / 3) % 1; s.disc(x - 9 + q * 9 + Math.sin(u * 6 + q) * 3, y - 46 - u * 30, 2 + u * 3 | 0, '#f2f6ff', 0.55 * (1 - u)); }
            if (off) s.put('potlid', x2, y2 - 45 - up); else if (n === 3) s.put('potlid', s.lerp(x, x2, t / 0.7), s.lerp(y - 38, y2 - 45, t / 0.7) - fly); else s.put('potlid', x, y - 38 - fly);
        }, hop: hopped },
        bits: { wide: 4.6, draw(s, o) { const l = BITS[o.k % BITS.length]; for (let k = 0; k < l.length; k++) { const x = o.x + l[k][1], z = ZH + 0.4 * (k & 1); stand(s, l[k][0], s.X(x, z), s.Y(x, z), arc(ago(s, o, k * 0.07), 0.26) * 4); } }, hop: hopped },
        house: { wide: 5, draw(s, o) { // the door opens, and there they are with the spoon. It gets bigger from house to house
            const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); stand(s, HOUSES[o.k], x, y); s.put(HOUSESON[o.k], x, y, LIT); if (o.k !== 2) puffs(s, x + SMOKE[o.k][0], y + SMOKE[o.k][1], false, 3);
            const t = o.party ? (s.t + o.x) % 4 : ago(s, o, o.late || 0); if (t > 0 && t < 1.9) atDoor(s, x + DOORS[o.k], y, FOLK[o.who % 4], t, o.big || 0, o.deck);
        }, hop(s, o) { const x = s.X(o.x, o.z); if (x < s.W * 0.2 || o.party) return; if (ago(s, o) > 1.2) { o.big = Math.min(2, eve.doors / 3 | 0); eve.doors++; } o.late = x > s.W * 0.62 ? 0.16 : 0; hopped(s, o); } },
        // The house with the lights. Here nobody comes to the door, every one of them stays shut: the lights themselves answer, one after the other from left to right, and twinkle for a while
        lights: { wide: 8.7, draw(s, o) {
            const X = o.x + 0.7, x = s.X(X, o.z), y = terrace(s, X, o.z), t = o.party ? (s.t + o.x) % 6 : ago(s, o, o.late); s.put('house4', x, y); s.put('house4on', x, y, LIT); snowed(s, X, o.z, 104, y);
            const cx = X - 4.25, cy = s.Y(cx, o.z) + 3; s.put('crib', s.X(cx, o.z), cy); s.put('cribon', s.X(cx, o.z), cy, LIT); foot(s, 'crib', s.X(cx, o.z), cy);
            for (let k = 0; k < GLEAM.length; k++) { const g = GLEAM[k]; gleam(s, g[0], k ? x + g[1] : s.X(cx, o.z), (k ? y : cy) + g[2], t - 0.04 - k * 0.06, k); }
        }, hop(s, o) { if (o.party || !shows(s, o.x)) return; o.late = clamp((s.X(o.x + 0.7, LAWN) + 105 - s.W) / 350 - 0.35, 0, 0.5); hopped(s, o); } },       // on a narrow screen it is still coming in: then the lights wait for it a little
    };
    const shows = (s, x) => { const q = s.X(x + 0.7, LAWN); return q > -60 && q < s.W + 120; };        // from its crib to its last garland, any of it that matters
    const LAWN = -5.4;     // a little nearer than the other houses: it is the highest, and all of it has to be in the picture
    // what shines on it, from left to right, measured from its middle
    const GLEAM = [['crib', 0, -9], ['vine', -98, 0], ['star', -82, -28], ['vine', -58, 0], ['door', -37, -18], ['vine', -17, 0], ['bow', -9, -74], ['bow', 15, -74], ['vine', 25, 0], ['bow', 39, -74], ['vine', 97, 0]];
    const SHINE = { crib: [0, 15, 0, 0], vine: [-16, 15, 3, 12], star: [0, 17, 0, 0], door: [0, 17, 0, 0], bow: [4, 14, 6, 5] }, BRIGHT = { vine: ['h4vine1', 'h4vine2'], star: ['h4star1', 'h4star2'], bow: ['h4bow1', 'h4bow2'] }, BOXES = ['h4box1', 'h4box2'];       // the middle of the light and how far it goes, and how far to the side and up and down it twinkles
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
    const BITS = [[['woodpile', -0.9], ['shovel', 1.2]], [['homesledge', -1], ['barrel', 0.1], ['barrel', 1.2]], [['shovel', -1.1], ['snowman1', 0.6]], [['barrel', -1.2], ['woodpile', 0.8]]];
    const DOORS = [-20, 18, -14, 0], SMOKE = [[27, -112], [-34, -102], [0, 0], [32, -88]], FOLK = ['gran', 'cook', 'cat', 'homekid'], ARM = { gran: [8, -18], cook: [10, -17], cat: [7, -13], homekid: [6, -13] };
    const SPOON = ['spoon0a', 'spoon1a', 'spoon2a'], SPOONB = ['spoon0b', 'spoon1b', 'spoon2b'], ARMA = { gran: 'granarma', cook: 'cookarma', cat: 'catarma', homekid: 'homekidarma' }, ARMB = { gran: 'granarmb', cook: 'cookarmb', cat: 'catarmb', homekid: 'homekidarmb' };
    function puffs(s, x, y, hearts, n) { for (let q = 0; q < n; q++) { const u = s.calm ? (q + 0.3) / n : (s.t * 0.28 + q / n) % 1; if (hearts) s.put('heart', x + u * 84, Math.max(12, y + 4 - u * 34) + Math.sin(u * 9 + q) * 4, LIT); else s.disc(x + u * u * 22, y - u * 32, 2 + u * 4 | 0, '#cfdcfa', 0.6 * (1 - u)); } }
    function atDoor(s, x, y, who, t, big, deck) { // light falls out on the snow, and somebody waves. deck: a bridge stands before the door, and the light would show below it
        s.ctx.fillStyle = '#ffbe68'; s.ctx.globalAlpha = 0.34; if (!deck) for (let r = 0; r < 9; r++) s.ctx.fillRect(Math.round(x - 13 - r * 1.6), Math.round(y + 1 + r * 2), Math.round(26 + r * 3.2), 2); s.ctx.globalAlpha = 1;
        s.put('dooropen', x, y - 1, LIT); waver(s, x + 1, y - 1, who, t, big);
    }
    function waver(s, x, y, who, t, big) { const up = s.calm ? 0 : Math.round(Math.abs(Math.sin(t * 9)) * 4), a = ARM[who], b = !s.calm && (t * 5 & 1); s.put(who, x, y - up, LIT); s.put((b ? SPOONB : SPOON)[big], x + a[0], y + a[1] - up, LIT); s.put((b ? ARMB : ARMA)[who], x + a[0], y + a[1] - up, LIT); }
    // Your own house. Dark, but the chimney smokes: somebody is waiting to surprise you
    const OWNX = [-49, -26, 25, 56], OWNY = [-30, -68, -30, -30];
    const own = { wide: 6.4, draw(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), e = eve, z = s.since('launch');
        if (e.home < 0) { if (s.px > e.ramp - 2.5 && z < 2) e.home = s.t - z; else if (s.px > s.c.length - 5) e.home = s.t; if (e.home >= 0) for (let k = 0; k < 4; k++) s.note(HOME[k], 0.16 + k * 0.17, 0.4, 0.05, 'triangle'); }       // all your windows, one after the other
        const t = e.home < 0 ? -1 : s.t - e.home - 0.12, on = t > 0, up = on ? arc(t, 0.3) * 5 : 0;
        stand(s, 'home', x, y, up); puffs(s, x + 48, y - 114, on, on ? 4 : 4); if (!on) return;
        s.put('homeon', x, y - Math.round(up), LIT);
        s.ctx.fillStyle = '#ffbe68'; s.ctx.globalAlpha = 0.3; for (let k = 0; k < 4; k++) if (k !== 1) for (let r = 0; r < 7; r++) s.ctx.fillRect(Math.round(x + OWNX[k] - 8 - r), Math.round(y + 2 + r * 2), 17 + r * 2, 2); s.ctx.globalAlpha = 1;
        const q = Math.max(0, 1 - t / 0.5); if (q) for (let k = 0; k < 4; k++) glow(s, x + OWNX[k], y + OWNY[k], 14 + q * 18, 0.35 * q);
        if (t > 0.22) atDoor(s, x - 18, y, 'gran', t, 2); if (t > 0.36) waver(s, x - 52, y + 6, 'homekid', t + 0.2, 0); if (t > 0.5) waver(s, x + 20, y + 6, 'cat', t + 0.35, 1);
    }, hop: none };
    // what stands at the hops, and what stands between them: in the fields, and in the wood, where a lantern belongs and a letter box does not
    const ONTHEWAY = [[['mail', 'carrot', 'hogs', 'carrot'], ['fence', 'birds', 'bits', 'sign', 'fence', 'mail', 'birds']], [['shrooms', 'hogs', 'shrooms', 'hogs', 'shrooms'], ['stump', 'shrooms', 'sledge', 'stump', 'shrooms']]];
    const STREET = ['house', 'house', 'bits', 'house', 'house', 'house', 'bits', 'house', 'house', 'mail', 'house', 'bits'], BROAD = [4.7, 6, 4.3, 5.2];
    P.LEVELS[6] = {
        cabins: [], pals: false, village: false, back: valley,
        build(c) {
            const a = part(6, 1, c), b = part(6, 2, c), L = c.length, ramp = c.ramps.length ? c.ramps[c.ramps.length - 1].x : L * 0.96, last = ramp > L - 60 ? ramp : L * 0.96, taken = [], out = [], many = {};
            VALE.forEach(h => { h.on.fill(0); h.lit = 0; });
            Object.assign(eve, { c, a, b, n: 0, at: undefined, bell: -9, w: 0, cubs: [], back: -1, den: 0, home: -1, ramp: last, doors: 0, lamps: [], next: 0, lights: [] });
            const wood = x => x > a - 6 && x < b, wideOf = what => EVENING[what].wide;
            const put = (what, x, more) => { const w = EVENING[what]; out.push(Object.assign({ x, z: w.water ? -5 : wood(x) ? -6.5 : what === 'hogs' ? -4.7 : ZH, k: many[what] = (many[what] === undefined ? -1 : many[what]) + 1 }, w, { hop: w.hop === none ? none : answer, reply: w.hop }, more)); };      // in the wood behind the lanterns: the strip along the track belongs to the fox
            const g = c.gifts.find(q => q.x < a), low1 = spot(c, g ? g.x + 2.5 : 22, 10.4, taken); if (low1 !== null) put('gate', low1);      // the parcel hangs over the garden gate
            for (const q of c.creeks) if (!c.forks.some(f => q.a > f.x0 && q.a < f.end)) put('ducks', (q.a + q.b) / 2);
            eve.den = a + (b - a) * 0.8; for (let x = b - 5; x > a + (b - a) * 0.5; x--) if (!wetAt(c, x - 3, 6.5) && !c.boughs.some(q => Math.abs(q.x - x) < 5) && !c.forks.some(q => x > q.x0 - 5 && x < q.end + 9)) { eve.den = x; break; }
            taken.push([eve.den, 8]); out.push(Object.assign({ x: eve.den, z: -6.2 }, den));
            const mine = last + Math.min(5.5, (L - last) * 0.4); taken.push([mine, 8]); out.push(Object.assign({ x: mine, z: -6.9 }, own));
            for (const f of c.forks) taken.push([(f.x0 + f.end) / 2, f.end - f.x0]);       // up there it is the lanterns and the fox, or the tall houses
            ONTHEWAY.forEach(([story, rest], k) => furnish(c, k ? a : 0, k ? b - 2 : a - 7, taken, k ? 9.5 : 6.5, story, rest, put, wideOf));       // in the wood further ahead: at a hop the fox is just where it would stand
            for (let k = 0; k < c.forks.length; k++) taken.splice(taken.findIndex(q => c.forks.some(f => q[0] === (f.x0 + f.end) / 2)), 1);
            let first = a - 6; for (const o of out) if (o.draw === EVENING.carrot.draw && o.x < a + 4) first = Math.max(first, o.x + 7.5);
            out.push(...strings(c, first, eve.den - 3.4), ...strings(c, eve.den + 3.6, b - 3));
            const hops = upAt(c, b + 1, last - 12).filter(o => o.sure && !o.water && !o.ramp && !c.forks.some(f => o.x > f.x0 - 9 && o.x < f.end)), shut = []; let h = 0;      // shut: from here to there a lamp would stand in front of something
            const house = (at, kind, w) => { put('house', at, { k: kind, who: h++, wide: w, z: -6.6, deck: c.forks.some(f => at + w / 2 > f.deck && at - w / 2 < f.end) }); shut.push(at + 2.1 - w / 2, at + 2.1 + w / 2); };
            const grand = (x, reach) => { if (eve.lights.length > 1 || eve.lights.some(q => Math.abs(q - x) < 40)) return; const w = EVENING.lights.wide, at = spot(c, x, w, taken.concat(c.forks.map(f => [(f.x0 + f.end) / 2, f.end - f.x0])), reach); if (at !== null) { taken.push([at, w]); put('lights', at, { z: LAWN, hop: EVENING.lights.hop }); eve.lights.push(at); shut.push(at + 1.73 - w / 2, at + 1.73 + w / 2); } };
            if (hops.length) { grand(hops[0].x + 8, 2); grand(hops[hops.length - 1].x + 8, 2); } for (const f of [0.3, 0.8, 0.55]) grand(b + (last - b) * f, 12);       // and if there is no room there, anywhere: twice it has to be
            for (const x of eve.lights) { const at = spot(c, x + 7.7, 6.2, taken, 2.5); if (at !== null) { out.push(...P.nuts(at, -5.6, 0.6, last - 8)); shut.push(at - 1.4, at + 5); } }       // the three nutcrackers beside it, before the soup takes their place. All they do is in places_12.js
            for (const o of hops.length > 2 ? [hops[1], hops[hops.length - 2]] : hops.slice(0, 1)) { const x = spot(c, o.x + 6.5, 5, taken, 3); if (x !== null) { put('soup', x); shut.push(x, x + 4.8); } }
            const rows = []; for (let x = b + 1.5, k = 0, n = 0; x < last - 11; k++) { // the street, up to a little before the ramp: the last house is yours. Down beside the bridge only the tall houses show
                const deep = c.forks.some(f => x + 4 > f.x0 && x < f.end), what = deep ? 'house' : STREET[k % STREET.length], kind = deep ? n % 2 * 2 : [0, 1, 3, 2][n % 4], w = what === 'house' ? BROAD[kind] : EVENING[what].wide, at = spot(c, x + w / 2, w, taken, 5); rows.push(x); x += w + 1.2;
                if (at === null) continue; if (what === 'house') { house(at, kind, w); n++; } else { put(what, at); shut.push(at + 2 - w / 2, at + 2 + (what === 'mail' ? 3 : w / 2)); }
            }
            for (let x = b - 4, was = -99; x < last - 6; x += 0.25) if (x - was > 8 && !wetAt(c, x, 1.4) && !c.boughs.some(k => Math.abs(k.x - x) < 2.2) && !shut.some((q, k) => k % 2 === 0 && x + 1.54 > q - 0.25 && x + 1.54 < shut[k + 1] + 0.25)) { put('lamp', was = x, { z: -4.8 }); }       // in the gaps between the houses, never in front of a window
            out.push(Object.assign({ x: L + 0.5, z: -6.6, k: 1, who: 1, party: true, big: 1 }, EVENING.house));
            for (const [d, what, k] of [[20.4, 'house', 1], [27.7, 'lights', 0], [34.6, 'house', 0]]) again(out, Object.assign({ x: L + d, z: what === 'lights' ? LAWN : -6.6, k, who: k, party: true, big: 1 }, EVENING[what]));
            for (const d of [17.2, 32.2]) again(out, Object.assign({ x: L + d, z: -4.8, k: 0 }, EVENING.lamp));
            out.push(...clear(1, a - 4, [9, 12, 8], [4.5, 3.5, 5]), ...clear(b, L + 9, [15, 19], [2.6, 3]));
            nearby(out, c, 0, a, 34, ['hog'], 6); nearby(out, c, a, b, 27, ['hog'], 6); nearby(out, c, b, last - 8, 36, ['hog'], 6);
            // the valley, the wood and the fox go along with you. This one is asked first, so its sound is the one that is heard
            out.push({ x: 0, z: -9, from: -99, to: FAR, draw: none, hop(s) {
                hopped(s, eve); const field = s.px < a, bell = eve.n % 5 === 0; light(s, eve.n < 9 ? 1 : eve.n < 19 ? 2 : 3); if (bell) eve.bell = s.t;
                if (field && bell) ring(s, 523, 0.9, 0.04, 'sine', 520); else if (field) ring(s, PLING[eve.n % 5], 0.22, 0.03, 'sine');
                if (s.px > a - 14 && s.px < b) { // the lanterns round the fox and on ahead of him, one after the other, and more of them every time
                    let many = Math.min(14, 6 + eve.w++), x0 = s.X(s.px + 6.6, -5) - 60, k = 0;
                    for (const l of eve.lamps) if (!l.at && s.X(l.x, -5) > x0 && many-- > 0) l.at = s.t + 0.05 + k++ * 0.05;
                    if (eve.w % 3 === 0 && eve.cubs.length < 3 && s.px > a) eve.cubs.push(s.t);
                    ring(s, WOODEN[eve.w % 4], 0.25, 0.04, 'triangle');
                } else if (s.px < last - 8 && eve.lights.some(x => shows(s, x))) chimes(s);      // not in the last metres: your own windows have a tune, and it needs the room
                else if (!field && s.px < last - 6) ring(s, PAN[eve.n % 3], 0.07, 0.06, 'square', PAN[eve.n % 3] * 4 / 3);       // a spoon on a pan
                else if (!field) ring(s, 392, 0.9, 0.035, 'triangle', 523, 0.05);      // home
            } });
            out.push({ x: 0, z: -4.6, from: a - 10, to: eve.den + 12, draw: trotter });
            return out;
        },
    };
    const PLING = [1047, 1175, 1319, 1568, 1760], WOODEN = [784, 880, 1047, 1175], PAN = [659, 784, 988], HOME = [523, 659, 784, 1047];
})(typeof self !== 'undefined' ? self : this);
