// What stands along hills 3 and 4. places.js says how this works. The pictures: h_... WRONG HAT, m_... MOOSE LAKE.
(function (root) {
    'use strict';
    const P = root.SnowPlaces, PX = 29, LIT = { lit: true }, FLIP = { flip: true }, LITFLIP = { lit: true, flip: true }, HALF = { alpha: 0.5 }, nothing = () => {};

    // ── both hills ───────────────────────────────────────────────────────────────────────────
    const parts = (level, c) => { const l = root.SnowRules.LEVELS[level - 1], p = l && l.parts || []; return [1, 2].map(k => (p[k] && p[k].from || k / 3) * c.length); };       // where the second and the last third begin, as rules.js has it
    const slid = (q, v, s) => { const span = s.W + 260; return Math.round(((q.at * span - s.far(v)) % span + span) % span - 150); };       // something far off that comes round again
    // Somewhere near x that isn't in a brook, under the tree with the long branch, or behind a bridge; and nothing big behind a present
    const clear = (c, x, half) => x > 3 && x < c.length - 3 && !c.creeks.some(q => x > q.a - half - 1.8 && x < q.b + half + 1.8) && !c.boughs.some(q => Math.abs(x - q.x) < half + 3.4) && !(half > 2.5 && c.gifts.some(q => Math.abs(x - (q.x === undefined ? q : q.x)) < half + 3)) && !c.forks.some(q => x > q.x0 - half && x < q.end + half);
    const free = (c, x, half) => { for (let k = 0; k < 60; k++) for (const d of [k * 0.5, -k * 0.5]) if (clear(c, x + d, half)) return x + d; return x; };
    const choosing = (c, x) => c.picks.some(q => x > q.x - 14 && x < q.x + 3);       // two hats hang there and he has to choose: no other hats about, please
    // Whoever does something here does it once, when places.js gives him his turn, and has his own clock for it. since: how many seconds ago that was, -1 before. A second call is no second turn.
    // So nothing here asks for the button, and it is all the same how many get a turn
    const since = (s, o) => o.at === undefined ? -1 : s.t - o.at, once = act => (s, o) => { if (o.at !== undefined) return; o.at = s.t; if (act) act(s, o); };
    // There is time for one sound in 0.15 s: whoever asks first has it
    let heard = [];
    const quiet = (s, at) => { const t = s.t + at; heard = heard.filter(q => q > s.t - 0.2 && q < s.t + 5); if (heard.some(q => Math.abs(q - t) < 0.15)) return false; heard.push(t); return true; };
    const sing = (s, freq, at, secs, vol, type, to, soft) => { if (quiet(s, at)) s.note(freq, at, secs, vol, type, to, soft); };
    const puffAt = (s, x, y, t, n) => { for (let k = 0; k < n; k++) { const a = k * 2.4, d = 4 + t * (14 + k * 3 % 11); s.disc(x + Math.cos(a) * d, y - Math.abs(Math.sin(a)) * d * 0.7 - 2, t < 0.4 ? 3 : t < 0.75 ? 2 : 1, s.L.css.hi); } };        // loose snow; t: 0 .. 1
    const sparks = (s, x, y, n, turn) => { for (let k = 0; k < n; k++) { const a = turn + k * 6.283 / n, X = Math.round(x + Math.cos(a) * 25), Y = Math.round(y + Math.sin(a) * 7); s.rect(X - 3, Y - 1, 7, 3, s.INK); s.rect(X - 1, Y - 3, 3, 7, s.INK); s.rect(X - 2, Y, 5, 1, '#ffe100'); s.rect(X, Y - 2, 1, 5, '#ffe100'); } };
    const shade = (s, x, y, w, h) => { const g = s.ctx; g.globalAlpha = 0.5; g.fillStyle = s.L.css.shadow; for (let q = -h; q <= h; q++) { const a = Math.round(w * Math.sqrt(1 - q * q / (h + 0.6) / (h + 0.6))); g.fillRect((x | 0) - a, (y | 0) + q, a * 2, 1); } g.globalAlpha = 1; };       // what he stands on is hard, and he is over it

    // Where the snow is under somebody who runs along the bank: a jump over each brook, and up level with every bridge, whichever road you took: behind it nobody would see him
    const road = (c, s, x, z, m) => {
        const step = Math.min(0.05, Math.max(0, s.t - (m.at || 0))) * 3; m.at = s.t; m.deck = s.clamp((m.deck || 0) + step, 0, 1);
        let y = s.Y(x, z); for (const q of c.creeks) { const a = q.a - 2.2, b = q.b + 2.4; if (x > a && x < b) { const t = (x - a) / (b - a); y = Math.min(y, s.lerp(s.Y(a, z), s.Y(b, z), t) - Math.sin(t * Math.PI) * 22); } }
        if (m.deck) for (const f of c.forks) if (x > f.deck - 2 && x < f.end) { const i = Math.round(Math.max(x, f.deck) / root.SnowRules.STEP), h = c.high[i] - c.low[i]; if (h > 0) y -= s.smooth(s.clamp((x - f.deck + 2) / 3, 0, 1)) * h * 21 * s.smooth(m.deck); }
        return y;
    };
    // Just before the line he shoots ahead, out of the picture: then nobody kneels in front of him, and he is there already when you come. 0 .. 1
    const ahead = (c, s) => s.clamp((s.px - c.length + 18) / 10, 0, 1) ** 2;
    // Whoever travels with you runs in front of the trees, but at the line he goes behind the family, or he would hide them just as they cheer.
    // So he is drawn from one of two places. No fir stands between him and us there, nor where he comes to rest, once round after round
    const travels = (c, m, bed) => {
        const late = c.length - 14, paint = m.draw, out = [m, { x: m.x, z: -5.6, from: late, to: 1e9, draw(s) { if (s.px > late) paint(s); } }]; m.draw = s => { if (s.px <= late) paint(s); };
        const open = (a, b) => out.push({ x: c.length + (a + b) / 2 - 1.8, z: -5.6, wide: b - a, draw: nothing }); open(-12, -4); open(-4, 3); open(5.4, 12); open(14.2, 18.8); for (let k = 0; k < 4; k++) open(bed - c.length - 0.4 + k * 1024 / PX, bed - c.length + 5 + k * 1024 / PX);
        return out;
    };
    // Something comes up out of a hole: only so many rows of it show yet. y: the edge of the hole
    const rise = (s, name, x, y, rows, o) => { const r = Math.round(Math.min(rows, s.size(name).h)); if (r > 1) { o.high = r; s.put(name, x, y - r + s.size(name).ay, o); } return r; };
    const COMELIT = { high: 0, lit: true };
    const still = name => (s, o) => s.put(name, s.X(o.x, o.z), s.Y(o.x, o.z)), bright = name => (s, o) => s.put(name, s.X(o.x, o.z), s.Y(o.x, o.z), LIT);
    const arc = t => t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    const pop = (s, t, up, hold) => t < 0 ? 0 : t < up ? s.smooth(t / up) : t < up + hold ? 1 : s.smooth(s.clamp(1 - (t - up - hold) / 0.3, 0, 1));         // up, wait, and down again

    // ── 3. WRONG HAT ─────────────────────────────────────────────────────────────────────────
    // Winter hats, and they are where hats belong: on a snowman, on a stand, in the shop, on the tip of a fir. None flies, and nobody runs after one.
    // Five snowmen, and each has a bigger hat than the one before. As you come by he lifts it to you. Under the last, which is the biggest, somebody has been sitting in the warm, and a little further on he lands on a hat stand and looks for another
    const MAN = ['hd_man1', 'hd_man2', 'hd_man3', 'hd_man4', 'hd_man5'], HAT = ['hd_hat1', 'hd_hat2', 'hd_hat3', 'hd_hat4', 'hd_hat5'];
    function snowman(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), t = since(s, o), up = pop(s, t, 0.3, 1.3); s.put(MAN[o.who], x, y); s.put(up > 0.3 ? 'hd_arm2' : 'hd_arm1', x, y);
        if (o.who === 4 && up > 0.2) s.put(t > 0.5 && t < 1.2 ? 'robin2' : 'robin1', x + 1, y - 50); s.put(HAT[o.who], x + Math.round(up * 6), y - 46 - Math.round(up * (o.who === 4 ? 21 : 15)));
    }
    const greet = once((s, o) => { sing(s, 520 + o.who * 60, 0.2, 0.16, 0.035, 'triangle', 800 + o.who * 80, 0.015); if (o.who === 4) { sing(s, 2100, 0.6, 0.07, 0.03, 'triangle', 2600); sing(s, 2400, 0.78, 0.07, 0.03, 'triangle', 2900); } });

    function fence(s, o) {
        for (let pass = 0; pass < 2; pass++) for (let q = 0; q < (o.posts - 1) * o.step * PX; q += 4) { const x = o.x + q / PX, X = s.X(x, o.z), Y = s.Y(x, o.z); for (let k = 0; k < 2; k++) s.rect(X, Y - 20 + k * 10 + pass, 4, 5 - pass * 2, pass ? '#a87446' : s.INK); }
        for (let k = 0; k < o.posts; k++) s.put('h_post', s.X(o.x + k * o.step, o.z), s.Y(o.x + k * o.step, o.z));
    }
    function fir(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); s.put('h_fir0', x, y); if (o.hat) s.put('hd_santa', x, y - 60); }        // a small one, and now and then somebody has put the red hat on its tip
    function boxes(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); s.put('h_boxes', x, y); s.put('h_lid', x - 2, y - 31); }
    const PEGS = [[-26, -28], [-26, -55], [26, -55], [26, -28]], HUNG = ['hd_santa', 'hd_flap', 'hd_elf', 'hd_bobble', 'hd_night'];
    function rack(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); s.put('h_rack', x, y); for (let k = 0; k < 4; k++) s.put(HUNG[(k + o.from1) % 5], x + PEGS[k][0], y + PEGS[k][1]); if (o.at !== undefined) { const u = 1 - s.clamp(since(s, o) / 0.8, 0, 1); s.put(u ? 'robin2' : 'robin1', x - Math.round(u * 90), y - s.size('h_rack').ay + 1 - Math.round(Math.sin(u * 1.6) * 50)); } }
    const lands = once(s => { sing(s, 2100, 0.8, 0.07, 0.03, 'triangle', 2600); sing(s, 2400, 0.98, 0.07, 0.03, 'triangle', 2900); });

    // The great pine. The owl on it only wants to sleep, and as you come by some of its snow slides off beside her. Off the last one all of it. dy, which size, which side, from the ground up; and in what order they let go
    const BOUGHS = [[-35, 0, 1], [-41, 0, -1], [-68, 1, -1], [-74, 1, 1], [-102, 2, 1], [-108, 2, -1]], ORDER = [3, 1, 0, 4, 5, 2], LONG = [64, 52, 40], HEAPS = ['h_heap0', 'h_heap1', 'h_heap2'];
    const BOUGH = [0, 1, 2].map(k => ['a', 'b', 'c'].map(w => 'h_bough' + k + w));       // loaded, springing up, and bare
    function pine(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), since0 = since(s, o), all = o.many > 5, buried = all && since0 > 1.7; let right = 0, left = 0; s.put('h_pine', x, y);
        for (let k = 0; k < 6; k++) {
            const b = BOUGHS[k], j = all ? 5 - k : ORDER[k], t = since0 < 0 || j >= o.many ? -1 : since0 - 0.1 - j * 0.16; s.put(BOUGH[b[1]][t > 0 && t < 0.42 ? 1 : t > 0 ? 2 : 0], x + b[2] * 5, y + b[0], b[2] < 0 ? FLIP : undefined);
            if (t > 0.7) { if (b[2] > 0) right++; else left++; }
            if (t > 0 && t < 0.62) { const d = b[0] - 6 + t * t * 330, X = x + b[2] * LONG[b[1]] * 0.6; if (d < -2) s.put('h_load', X, y + d); else puffAt(s, X, y, s.clamp((t - 0.3) / 0.32, 0, 1), 7); }
        }
        if (left) s.put(HEAPS[left - 1], x - 36, y + 3); if (right) s.put(HEAPS[right - 1], x + 37, y + 3);
        const Y = y - 51; s.put('h_perch', x, Y); if (all && since0 > 1.4 && !buried) s.put('h_load', x, Y - 80 + (since0 - 1.4) / 0.3 * 62);        // the last of the snow, from the very top, is for her
        s.put(buried ? 'h_owl3' : since0 > 0.3 && since0 < 0.8 ? 'h_owl1' : since0 >= 0.8 && since0 < 3.6 ? 'h_owl2' : 'h_owl0', x, Y); if (buried && since0 < 2.1) puffAt(s, x, Y - 6, (since0 - 1.7) / 0.4, 8);
        if (!all && since0 > 0.8 && since0 < 2.2 && x > s.W * 0.34) s.say('SHH', x + 25, Y - 30);
    }
    const letGo = once((s, o) => { if (quiet(s, 0.15)) s.whoosh(1100, 320, 0.35, 0.2, 0.15, 0.04); sing(s, 260, 0.6, 0.18, 0.07, 'triangle', 80); if (o.many > 5) sing(s, 230, 1.7, 0.22, 0.08, 'triangle', 70); });

    // The hat shop. He who sells them stands beside his door and lifts his own to you. At the last shop the big one up on the roof wants a head as well, and comes down over his, once
    function shop(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), t = since(s, o), mx = s.X(o.x + 2.45, o.z + 0.5), my = s.Y(o.x + 2.45, o.z + 0.5), drop = o.last ? s.clamp((t - 1.1) / 0.7, 0, 1) : 0; s.put('h_shop', x, y); if (!drop) s.put('h_big', x - 14, y - 68);
        if (drop === 1) { s.put('h_bigman', mx, my + (t < 1.92 ? 3 : 0)); if (t < 2.5) puffAt(s, mx, my, (t - 1.8) / 0.7, 9); return; }
        s.put(pop(s, t, 0.2, 1.4) > 0.4 ? 'h_man5' : 'h_man4', mx, my); if (drop) s.put('h_big', s.lerp(x - 14, mx, drop), s.lerp(y - 68, my - 13, drop) - arc(drop) * 30);
    }
    const goodDay = once((s, o) => { sing(s, 440, 0.2, 0.16, 0.035, 'triangle', 660, 0.02); if (o.last) sing(s, 230, 1.8, 0.2, 0.08, 'triangle', 70); });

    P.LEVELS[3] = {
        cabins: [], pals: false,
        build(c) {
            const L = c.length, [two, three] = parts(3, c), out = [];
            // kind: what draws it, what it does as you come by, how far across the hill, how much room it takes, and whose turn goes first (places.js: rank, lasts)
            const KIND = {
                sign: [still('h_sign'), null, -5.4, 1], sledge: [still('h_sledge'), null, -5.2, 1.4], fir: [fir, null, -5.12, 1.2], boxes: [boxes, null, -4.9, 1.1], rack: [rack, null, -5, 1.5], fence: [fence, null, -4.6, 5],
                man: [snowman, greet, -4.8, 1.1, 2, 1.8], pine: [pine, letGo, -5.1, 2.8, 1, 2.2], shop: [shop, goodDay, -5.14, 3, 3, 2],
                home: [nothing, null, -5.4, 2.2],       // a gingerbread house: places_12.js puts it there
            };
            const add = (kind, x, more) => {
                const q = KIND[kind], half = q[3]; while (kind === 'rack' && choosing(c, x)) x++;
                if (kind === 'home') return out.push(...P.homes(c, free(c, x, half), ['cottage'], 'man'));
                const o = Object.assign({ kind, x: free(c, x, half), z: q[2], wide: half * 2, draw: q[0], rank: q[4], lasts: q[5] }, more); if (kind === 'fence') { o.wide = 9; o.x -= 4; o.posts = 6; o.step = 1.5; } if (q[1]) o.hop = q[1]; out.push(o); return o;
            };
            const lay = (a, b, list) => list.forEach(q => add(q[0], a + (b - a) * q[1], q[2])), CAP = { hat: true };
            lay(0, two, [['sign', 0.045], ['man', 0.18, { who: 0 }], ['fence', 0.31], ['fir', 0.4, CAP], ['rack', 0.45, { from1: 0 }], ['fir', 0.55], ['man', 0.7, { who: 1 }], ['sledge', 0.8], ['fir', 0.88]]);
            lay(two, three, [['pine', 0.1, { many: 1 }], ['boxes', 0.2], ['man', 0.31, { who: 2 }], ['fir', 0.4], ['pine', 0.57, { many: 2 }], ['fir', 0.67, CAP], ['fence', 0.76], ['pine', 0.9, { many: 6 }]]);
            add('shop', three + 15); add('shop', three + (L - three) * 0.47); add('shop', L - 26, { last: true, lasts: 2.6 });
            lay(three, L, [['boxes', 0.1], ['fir', 0.14], ['fence', 0.185], ['man', 0.255, { who: 3 }], ['fir', 0.31], ['home', 0.35], ['sledge', 0.405], ['rack', 0.52, { from1: 2 }], ['fir', 0.565], ['man', 0.63, { who: 4 }], ['fence', 0.735], ['rack', 0.775, { from1: 3, hop: lands }], ['fir', 0.815, CAP], ['sledge', 0.86], ['boxes', 0.965]]);
            return out;
        },
    };

    // ── 4. MOOSE LAKE ────────────────────────────────────────────────────────────────────────
    // The lake lies behind the whole hill, and where there is a bay it comes right up to the track. The hill is
    // painted before anything here, so what was behind it is kept (sea) and laid over the bank again, down to the
    // shore. What stands on the ice is painted in there too (onIce), so a bank that rises in front really hides it.
    let sea = null, bays = [], onIce = [], inBay = false, line = new Float32Array(0), dots = 0, top = 0, low = 0, tone = '', toneOf = '';
    const RISE = 43, NEAR = 4.75;           // the ice begins this many pixels over the horizon; the shore is this far across the hill
    const STREAK = Array.from({ length: 13 }, (_, k) => ({ at: k * 0.618034 % 1, d: 6 + k * 17 % 60, long: 18 + k * 29 % 42 }));
    const DRIFT = [[0.04, 17, 0.6], [0.3, 29, -0.9], [0.62, 22, 0.7], [0.86, 42, 1.1], [0.47, 60, -1.4]].map(q => ({ at: q[0], d: q[1], big: Math.abs(q[2]), way: Math.sign(q[2]) }));
    const HEAP = [[-24, 6], [-42, 20], [-54, 40], [-60, 52], [-64, 58], [-66, 62], [-62, 66], [-56, 68], [-40, 64], [-16, 54], [8, 36]];        // old snow on the ice, row by row: where it begins and ends
    const CRACK = [[0.18, 34, 0], [0.7, 50, 1], [0.98, 30, 1], [0.38, 44, 0]].map(q => ({ at: q[0], d: q[1], pic: 'm_crack' + q[2] })), GLINT = [{ at: 0.1 }, { at: 0.6 }];
    const HUES = ['#7dffc8', '#58e0ff', '#c79bff', '#ff9ad8', '#ffec96'];
    function shoreZ(x, s) {
        let v = 0; for (const b of bays) if (x > b[0] && x < b[1]) v = Math.max(v, s.smooth(s.clamp((x - b[0]) / 5, 0, 1)) * s.smooth(s.clamp((b[1] - x) / 5, 0, 1)));
        return v ? -9.5 + v * (9.5 - NEAR + 0.25 * Math.sin(x * 0.7) + 0.15 * Math.sin(x * 1.9)) : -9.5;
    }
    const iceY = (s, z) => s.horizon - 6 + Math.round((z + 5.2) * 5);       // level, however the hill rolls
    const from0 = s => s.px - s.X(s.px, 0) / PX - 5;         // the metre at the left edge of the picture, and a bit
    // The ice is greyer and darker than the brooks', and old snow lies on it: nobody should take it for water, by night or by day
    function ice(s) {
        const { ctx, W, H } = s, K = s.L.css, y0 = s.horizon - RISE, w = 512;
        if (toneOf !== K.iceMid) { toneOf = K.iceMid; const a = s.L.rgb.iceMid, b = s.L.rgb.bankLo, d = s.L.rgb.shadow; tone = 'rgb(' + a.map((v, k) => Math.round(v * 0.25 + b[k] * 0.4 + d[k] * 0.35)).join(',') + ')'; }
        for (let x = -(s.far(6) % w); x < W; x += w) s.put('m_shore', x, y0);
        s.rect(0, y0 + 1, W, H - y0, tone); s.rect(0, y0 + 1, W, 3, K.deep);
        for (const q of STREAK) s.rect(slid(q, 7 + q.d * 0.32, s), y0 + q.d, q.long + q.d * 0.5, q.d > 34 ? 2 : 1, q.d % 3 ? K.bankLo : K.shadow);       // a few scratches, quicker the nearer they are
        for (const q of GLINT) { const x = slid(q, 14, s); for (let d = 0; d < 11; d++) { s.rect(x - d * 4, y0 + 10 + d * 5, 18, 5, K.bankLo); s.rect(x - d * 4 + 26, y0 + 10 + d * 5, 5, 5, K.bankLo); } }      // and the slanting shine that says: glass
        for (let q = -5; q <= 5; q++) { const a = Math.round(24 * Math.sqrt(1 - q * q / 30)); s.rect(W * 0.62 - a, y0 + 12 + q, a * 2, 1, '#e8daca'); }       // the moon on it, quite still: open water would break it up
        for (const q of DRIFT) { const x = slid(q, 7 + q.d * 0.32, s), tall = q.big > 1 ? 2 : 1; for (let pass = 0; pass < 2; pass++) for (let r = 0; r < 11; r++) { const a = HEAP[r][q.way > 0 ? 0 : 1] * q.way * q.big, b = HEAP[r][q.way > 0 ? 1 : 0] * q.way * q.big; s.rect(x + a, y0 + q.d + (r - 5) * tall + (pass ? 0 : 2), b - a, tall, !pass ? K.shadow : r < 7 ? K.bankHi : K.bankLo); } }
        for (const q of CRACK) s.put(q.pic, slid(q, 7 + q.d * 0.32, s), y0 + q.d);
        const x0 = from0(s); inBay = false; for (const b of bays) if (b[1] > x0 && b[0] < x0 + W / PX + 7) inBay = true; if (!inBay) return;
        // Where the shore is in this picture, worked out once: x and y, every three pixels. Far too high means: no edge to draw here
        dots = Math.ceil((W / PX + 7) * PX / 3); if (line.length < dots * 2) line = new Float32Array(dots * 2 + 60); top = H; low = 0;
        for (let k = 0; k < dots; k++) { const x = x0 + k * 3 / PX, z = shoreZ(x, s), y = s.Y(x, z); line[k * 2] = s.X(x, z); line[k * 2 + 1] = z < -8.4 ? y - 1e4 : y; top = Math.min(top, y); low = Math.max(low, y); }
        top = Math.max(0, Math.floor(top) - 90); low = Math.min(H, Math.ceil(low) + 2);       // and only that strip of the lake is kept
        if (sea.canvas.width !== W || sea.canvas.height !== H) { sea.canvas.width = W; sea.canvas.height = H; }
        sea.globalCompositeOperation = 'copy'; sea.drawImage(ctx.canvas, 0, top, W, low - top, 0, top, W, low - top);
    }
    function bay(s) { // everything over the shore line is lake again
        if (!inBay) return; const { ctx, W } = s, K = s.L.css, x0 = from0(s), x1 = x0 + W / PX + 7, n = dots;
        ctx.save(); ctx.beginPath(); ctx.moveTo(-9, -9);
        for (let k = 0; k < n; k += 2) { const y = line[k * 2 + 1]; ctx.lineTo(line[k * 2], y < -5e3 ? y + 1e4 : y); }
        ctx.lineTo(W + 99, -9); ctx.closePath(); ctx.clip(); ctx.drawImage(sea.canvas, 0, top, W, low - top, 0, top, W, low - top);
        for (const o of onIce) if (o.from !== undefined ? s.px >= o.from && s.px <= o.to : o.x > x0 - 5 && o.x < x1 + 5) o.paint(s, o);
        ctx.restore();
        for (let pass = 0; pass < 2; pass++) { // the edge of the snow: a dark line on the side of the lake and a white one on ours, also where it runs steeply up or down
            let was = -9e3, left = 0; ctx.fillStyle = pass ? K.hi : K.waterLo;
            for (let k = 0; k < n; k++) {
                const X = line[k * 2], Y = line[k * 2 + 1]; if (Y < -5e3) { was = -9e3; continue; }
                const on = was > -5e3, d = on ? Y - was : 0, long = Math.abs(d), a = on ? Math.min(left, X) : X, wide = on ? Math.abs(X - left) + 4 : 4, top = Math.min(Y, Y - d); was = Y; left = X;
                if (pass) ctx.fillRect(a + (d > 1 ? -2 : d < -1 ? 2 : 0), top, wide, long + 3); else ctx.fillRect(a, top - 2, wide, long + 4);
            }
        }
    }
    // o: x, z and paint(s, o), and hop(s, o) if it does something. from, to: for one that travels. Its draw() paints nothing, but says with a picture of no height that it is there: places.js only gives a turn to what is in the picture
    const NOHEIGHT = { high: 0 }, here = (s, o) => { s.put('m_hole', s.X(o.x, o.z), iceY(s, o.z), NOHEIGHT); };
    const float = o => { onIce.push(o); if (!o.draw) o.draw = o.hop ? here : nothing; return o; };

    // ── the penguins, waiting for the lake to open: they see you coming and wave, one after the other down the row, and the last one is late ──
    const who = name => ({ stand: name + 'stand', hop: name + 'hop', sit: name + 'sit', wave: name + 'wave' }), FLOCK = [who('m_pen1'), who('m_pen2'), who('m_pen3')], CHICK = who('m_chick');
    function row(s, o) { // alone: without the little one
        const n = o.n, t0 = since(s, o);
        for (let k = 0; k < (o.alone ? n : n + 1); k++) {
            const chick = k === n, beat = o.last ? (chick ? 0.02 : 0.25 + k * 0.06) : k * 0.13 + (chick ? 0.45 : 0.02), t = t0 < 0 ? -1 : (t0 - beat) / (chick ? 0.9 : 0.6), x = o.x + k * o.step + (o.last && t0 > 0 ? s.smooth(Math.min(1, t0 / 2.4)) * 2.6 : 0), y = (o.ice ? iceY(s, o.z) : s.Y(x, o.z)) - (o.up || 0);
            const name = chick ? CHICK : FLOCK[k % 3], down = o.last && !chick && t >= 1 && t0 < 5, X = s.X(x, o.z);        // the joke of the last row: this time the little one is on time, and all the others slide on and sit down on the ice
            if (o.ice && !o.up) shade(s, X, y, 13, 2); s.put(t > 0 && t < 1 ? name.wave : down ? name.sit : name.stand, X, y, LIT);
            if (down && t < 1.5) puffAt(s, X, y, (t - 1) * 2, 4);
        }
    }
    const rowHop = once((s, o) => { sing(s, 620, 0.2, 0.11, 0.03, 'triangle', 900, 0.01); sing(s, 760, 0.4, 0.11, 0.03, 'triangle', 1080, 0.01); if (!o.last && !o.alone) sing(s, 1050, 0.2 + o.n * 0.13 + 0.45, 0.14, 0.03, 'triangle', 1400, 0.01); });

    // ── three holes in the snow, and who lives in them. Further on one more looks out, and that is the little one, who is late here too ──
    function holes(s, o) {
        for (let k = 0; k < 3; k++) {
            const x = s.X(o.x + k * 1.9, o.z), y = s.Y(o.x + k * 1.9, o.z); s.put('m_burrow', x, y); if (k >= o.many) continue;
            const chick = k === 2, t = since(s, o), up = t < 0 ? 0 : pop(s, t - k * 0.3 - (chick ? 0.3 : 0), 0.25, 1.5 - k * 0.3); if (up) rise(s, (chick ? CHICK : FLOCK[k]).stand, x, y - 7, up * 35, COMELIT);
        }
    }
    const holeHop = once((s, o) => { for (let k = 0; k < o.many; k++) sing(s, 420 + k * 120, 0.2 + k * 0.3, 0.12, 0.03, 'triangle', 700 + k * 160, 0.01); });

    // ── somebody fishing. As you come by there is a bite: with the first a fish, and with the second somebody bigger, or in the next race his cap goes in. With the third nothing bites ──
    const angler = (x, what) => float({
        x, z: -5.55, wide: 3, rank: 2, lasts: 1.6, hop: what && once(s => { sing(s, 330, 0.2, 0.2, 0.04, 'sine', 760, 0.015); sing(s, 480, 1.1, 0.13, 0.05, 'sine', 170); }),
        paint(s, o) {
            const X = s.X(o.x, o.z), y = iceY(s, o.z), hx = X + 40, hy = y + 1, t = since(s, o) / 1.4, on = t >= 0 && t < 1, bald = what === 'm_fishhat' && t >= 0;
            shade(s, X, y, 17, 2); s.put('m_hole', hx, hy);
            if (on && what === 'm_tail') rise(s, what, hx, hy, Math.sin(t * Math.PI) * 37, COMELIT);
            else if (on) { const h = Math.sin(t * Math.PI) * 42; if (h > 9) s.put(what === 'm_fish1' && t > 0.5 ? 'm_fish2' : what, hx + (t - 0.5) * 8, hy - h, LIT); }
            else if (!s.calm && s.t * 0.7 % 1 < 0.3) s.rect(hx - 3, hy - 2, 7, 1, '#ceecff');
            if (on && (t < 0.2 || t > 0.88)) for (let q = 0; q < 6; q++) s.rect(hx - 15 + q * 6, hy - 3 - (q * 5 % 7) - (t < 0.2 ? t * 40 : 4), 2, 3, '#ceecff');
            s.put(bald ? 'm_fisherbald' : on ? 'm_fisherup' : 'm_fisher', X, y, LIT);
        },
    });

    // ── small things ──
    function lantern(s, o) { const x = s.X(o.x, o.z), y = o.ice ? iceY(s, o.z) : s.Y(o.x, o.z); s.disc(x + 12, y - 35, 14, '#ffbe68', 0.16); s.disc(x + 12, y - 35, 8, '#ffec96', 0.24); s.put('m_lamp2', x, y, LIT); }
    const reeds = (s, o) => s.put('m_reed1', s.X(o.x, o.z), o.ice ? iceY(s, o.z) + 4 : s.Y(o.x, o.z));
    const snowPenguin = (s, o) => { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); s.put('m_snowpen', x, y); s.put('m_bucket', x + 1, y - 51); };
    const stillIce = name => (s, o) => s.put(name, s.X(o.x, o.z), iceY(s, o.z));
    const pier = n => (s, o) => { for (let k = 0; k < n; k++) s.put('m_jetty', s.X(o.x + k * 2, o.z), iceY(s, o.z)); };
    function gate(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); s.put('m_gate', x, y); s.put(since(s, o.row) > 1.5 ? 'm_pole2' : 'm_pole1', x, y); }       // when the last of the row has waved, up it goes, and stays up
    const RING = ['m_ring1', 'm_ring2', 'm_ring3'];
    function hut(s, o) { // as you come by the door opens, and somebody looks out with a mug of something hot. At the second hut there is another one at the window, and they drink to you. The stove smokes in rings, as it likes
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), t = since(s, o), up = Math.round(arc((t - 0.5) / 1.1) * 7); s.disc(x + 22, y - 22, 26, '#ffbe68', 0.14); s.put('m_hut', x, y); s.put('m_hutlit', x, y, LIT);
        if (t >= 0) { s.put('m_hutopen', x, y, LIT); if (o.two) rise(s, 'm_pen1stand', x + 22, y - 17, Math.min(20, t * 70), COMELIT); s.put('m_mug', x - 31, y - up, LIT); if (o.two && t > 0.3) s.put('m_mug', x + 9, y + 5 - up, LITFLIP); }
        for (let k = 0; k < 2; k++) { const q = s.calm ? 0.2 + k * 0.4 : (s.t / 5 + k / 2) % 1; s.put(RING[q < 0.2 ? 0 : q < 0.5 ? 1 : 2], x + 28 + q * 10, y - 92 - q * 34, q > 0.8 ? HALF : undefined); }
    }
    const knock = once(s => { sing(s, 240, 0.2, 0.12, 0.07, 'triangle', 110); sing(s, 700, 0.7, 0.14, 0.03, 'triangle', 1050, 0.015); });

    // ── the moose ──
    // On the lake he keeps beside you on skates. Three or four times on the way he tries a jump, all by himself, and sits down; when it does work he takes a bow in a penguin's cap. Before the ramp the skates come
    // off, and from there he goes on his belly, and now and then a penguin comes aboard.
    const besideAt = s => Math.round(s.W * 0.61 + (s.calm ? 0 : Math.sin(s.t * 0.45) * s.W * 0.035)), GLIDE = ['m_moose1', 'm_moose2', 'm_moose1', 'm_moose3'], THROWN = ['m_skate0', 'm_skate1', 'm_skate2', 'm_skate3'];
    const paddles = s => !s.calm && s.t % 3.6 < 1.6 && s.t % 0.8 > 0.4;       // two strokes with his legs, and then he slides
    function skates(bench, ramp) {
        const ready = s => m.go && s.t - m.last > 3 && ramp - s.px > 50, m = { x: bench, z: -5.2, from: bench - 24, to: ramp - 2.5, n: 0, last: -9, dents: [], go: false, rank: 2, lasts: 1.9, again: 5,
            draw(s) { if (ready(s)) s.put('m_hole', besideAt(s), iceY(s, m.z), NOHEIGHT); },        // only then may it be his turn
            hop(s) {
                if (!ready(s)) return; m.last = s.t; m.n++; m.bow = m.n % 3 === 0;
                if (!m.bow) { m.dents.push(s.px + (besideAt(s) - s.X(s.px, m.z)) / PX); if (m.dents.length > 14) m.dents.shift(); }
                sing(s, 420, 0.2, 0.2, 0.04, 'triangle', 760, 0.02); if (!m.bow) sing(s, 250, 0.42, 0.18, 0.09, 'triangle', 80);
            },
            paint(s) {
                const y = iceY(s, m.z), left = ramp - s.px, seat = s.X(bench, m.z), x = besideAt(s);
                if (s.px < bench - 20) { m.go = false; m.n = 0; m.last = -9; m.dents.length = 0; }
                if (!m.go) { if (seat <= x) { m.go = true; m.last = s.t - 1.8; } else { shade(s, seat, y, 34, 4); s.put('m_mooselook', seat, y, LIT); return; } }       // he is only just tying his laces
                for (const d of m.dents) { const X = s.X(d, m.z); if (X < x - 46) s.put('m_print', X, y); }       // each time he sat down there is a mark for it
                const t = s.t - m.last;
                if (left < 38) { // and off with them, in good time, and down on his belly
                    const k = (29 - left) / 9, belly = left < 19.5; shade(s, x, y, belly ? 46 : 34, 4);
                    if (k > 0 && k < 1.3) for (let q = 0; q < 4; q++) { const a = k * 1.4 - q * 0.1; if (a > 0 && a < 1) s.put(THROWN[s.calm ? 0 : Math.floor(a * 9 + q) % 4], x + 36 - q * 24 - a * (50 + q * 24), y - 40 - Math.sin(a * Math.PI) * (52 + q * 7) + a * a * 36, LIT); }
                    s.put(!belly ? left > 29 ? 'm_mooselook' : 'm_moosebare' : paddles(s) ? 'm_moosebelly2' : 'm_moosebelly1', x, y, LIT); return;
                }
                for (let q = 0; q < 2; q++) { s.rect(x - 150, y - q * 3, 104, 1, '#ffffff'); s.rect(x - 210 + q * 26, y - q * 3, 44, 1, '#ffffff'); }        // two long scratches behind him
                if (t < 1.7) {
                    if (t < 0.36) { shade(s, x, y, 36, 4); s.put('m_moose2', x, y - Math.sin(t / 0.36 * Math.PI) * 13, LIT); return; }
                    shade(s, x, y, 34, 4); if (!m.bow && t < 0.8) puffAt(s, x, y, (t - 0.36) / 0.45, 6); s.put(m.bow ? 'm_moosebow' : 'm_moosesit', x, y, LIT);
                    if (m.n > 1 && !m.bow) sparks(s, x + 14, y - 104, 3, s.calm ? 0.4 : s.t * 3);
                    return;
                }
                shade(s, x, y, 42, 4); s.put(s.calm ? 'm_moose1' : GLIDE[Math.floor(s.t * 1.6) & 3], x, y, LIT);
            } };
        return float(m);
    }
    function rocket(c, s, ramp) {
        const SEATS = [-34, -19, -4], z = -4.5, bed = c.length + 22.6, lap = 1024 / PX;
        const m = { x: ramp, z, from: ramp - 2.5, to: 1e9, n: 0, came: -9, lasts: 0.8, again: 3,
            hop(s) { if (m.n > 3 || s.t - m.came < 2 || s.px < ramp + 9 || s.px > c.length - 22) return; m.n++; m.came = s.t; sing(s, 520, 0.2, 0.22, 0.03, 'triangle', 880, 0.02); sing(s, 900, 0.62, 0.12, 0.035, 'triangle', 600); },       // three penguins, and then the little one
            draw(s) {
                const past = s.px - ramp; if (past < 0) m.n = 0;
                let sx = Math.round(s.lerp(besideAt(s), s.W * (0.52 + (s.calm ? 0 : 0.1 * Math.sin(s.t * 0.35))), s.clamp(past / 20, 0, 1)) + ahead(c, s) * (s.W * 0.5 + 120)), x = s.px + (sx - s.X(s.px, z)) / PX; const rest = ahead(c, s) === 1;
                if (rest) { x = s.X(bed, z) < -110 ? bed + lap : bed; sx = s.X(x, z); }       // past the line he slides on as far as the last of the family, and there he stays, delighted
                const k = s.smooth(s.clamp((past + 2.5) / 11, 0, 1)), high = m.n > 3 ? 92 : m.n ? 82 : 70;       // high: his head, and whoever sits on it, stay in the picture
                const y = Math.round(s.lerp(iceY(s, -5.2), road(c, s, x, z, m), k) - Math.sin(k * Math.PI) * 34), fly = k > 0.05 && k < 0.95, Y = Math.max(high, y);
                shade(s, sx, Math.max(high, y) + (k > 0.05 && k < 0.95 ? Math.round(Math.sin(k * Math.PI) * 34) : 0), fly ? 38 : 48, 4);
                if (!s.calm && !rest) for (let q = 0; q < 7; q++) { const t = (s.t * 2.2 + q / 7) % 1; s.disc(sx - 58 - t * 74, Y - 4 - Math.sin(q * 2.1 + t * 3) * 7 - t * 7, t < 0.3 ? 5 : t < 0.65 ? 3 : 2, s.L.css.hi); }       // the snow he throws up behind
                s.put(fly ? 'm_moosefly' : !rest && paddles(s) ? 'm_moosebelly2' : 'm_moosebelly1', sx, Y, LIT);
                for (let q = 0; q < 4 && q < m.n; q++) { // his passengers. The last one is late again, and has to sit between the antlers
                    const chick = q === 3, name = chick ? CHICK : FLOCK[q], t = q === m.n - 1 ? s.clamp((s.t - m.came - 0.04) / 0.55, 0, 1) : 1, X = s.lerp(sx - 130, sx + (chick ? 33 : SEATS[q]), t);
                    if (t > 0) s.put(t < 1 ? name.hop : name.sit, X, Y - (chick ? 40 : 26) - Math.sin(t * Math.PI) * 46, LIT);
                }
            } };
        return travels(c, m, bed);
    }
    const aurora = { step: 0, at: -99 };
    function lights(s) { // every so often a slow ripple goes through the northern lights, and there is a colour more in it each time
        const step = Math.floor(s.px / 85), since1 = s.t - aurora.at; if (step !== aurora.step) { aurora.step = step; if (step) aurora.at = s.t; } if (since1 < 0 || since1 > 4.2) return;
        const { ctx, W } = s, n = Math.min(5, step), y0 = s.horizon * 0.1, up = since1 * 0.45, all = s.calm ? 0.35 * arc(up / 1.9) : 0;
        for (let k = 0; k < n; k++) { ctx.fillStyle = HUES[k]; for (let x = 0; x < W; x += 8) {
            const d = s.calm ? 100 : (up - k * 0.1) * W * 0.85 - Math.abs(x - W * 0.25); if (d < 0 || d > 200) continue;
            const a = s.calm ? all : Math.sin(d / 200 * Math.PI); ctx.globalAlpha = 0.34 * a;
            ctx.fillRect(x, y0 + k * 8 + Math.sin(x * 0.03 + k * 1.7) * 7 - a * 6 | 0, 8, s.horizon * (0.16 + 0.16 * a) | 0);
        } }
        ctx.globalAlpha = 1;
    }
    P.LEVELS[4] = {
        cabins: [], pals: false,
        sky: lights, back: ice,
        build(c, s) {
            const L = c.length, [two, three] = parts(4, c), lake = three - two, home = L - three, ramp = c.ramps.length ? c.ramps[0].x : three - lake * 0.08, out = [], add = o => { out.push(o); return o; }, A = q => two * q, B = q => two + lake * q, C = q => three + home * q;       // A, B, C: so much of the way through the first, second and last third
            if (!sea) sea = document.createElement('canvas').getContext('2d');
            aurora.step = 0; aurora.at = -99; onIce = []; bays = [[A(0.1), A(0.42)], [A(0.64), A(0.95)], [two + 1, ramp + 11], [C(0.095), C(0.315)], [C(0.41), C(0.61)]];
            for (const b of bays) for (const q of c.creeks) { if (b[0] < q.b + 1 && b[0] + 5 > q.a - 1) b[0] = q.a - 7; if (b[1] - 5 < q.b + 1 && b[1] > q.a - 1) b[1] = q.b + 7; }       // the shore turns in or out on dry land, never in a brook
            for (const b of bays) add({ x: (b[0] + b[1]) / 2, z: -8.1, wide: b[1] - b[0] - 3, draw: nothing });        // no firs on the ice
            add({ x: 0, z: -8, from: -99, to: 1e9, draw: bay });
            const bank = (x, half, z, draw, more) => add(Object.assign({ x: free(c, x, half), z, wide: half * 2, draw }, more)), warm = (q, two) => bank(q, 2.4, -6.4, hut, { two, rank: 2, lasts: 1.8, hop: knock });
            // THE SHORE: whose lake it is, the gate is down, the jetty, and at last the ice
            bank(A(0.03), 1.4, -5.6, bright('m_sign'));
            const queue = free(c, A(0.09), 4), line1 = add({ x: queue, z: -4.5, wide: 9, n: 6, step: 0.95, rank: 2, lasts: 2, draw: row, hop: rowHop }); add({ x: queue + 8.3, z: -4.55, wide: 2, row: line1, draw: gate });
            const jetty = A(0.315); add(float({ x: jetty, z: -5.75, paint: pier(4) })); add(float({ x: jetty - 0.2, z: -5.75, ice: true, up: 17, n: 6, step: 1.0, rank: 2, lasts: 2, paint: row, hop: rowHop }));
            const dug = [0.45, 0.62].map((q, k) => bank(A(q), 2.8, -4.7, holes, { many: k + 2, lasts: 2, hop: holeHop }).x + 1.9), inn = [warm(A(0.535)).x], ring = A(0.865);
            add(float({ x: ring, z: -5.5, ice: true, n: 6, step: 1.05, last: true, rank: 3, lasts: 2.4, paint: row, hop: rowHop }));
            const fishing = [A(0.215), A(0.685), A(0.785)]; fishing.forEach((x, k) => add(angler(x, ['m_fish1', s.race && s.race.seed & 1 ? 'm_fishhat' : 'm_tail'][k])));
            // THE ICE, and who lives on it. Lanterns and reeds stand out on the ice here, behind him
            add(skates(B(0.04), ramp)); for (const q of [0.13, 0.5]) add(float({ x: B(q), z: -6.6, paint: stillIce('m_boat') }));
            for (const q of [0.23, 0.64]) { add(float({ x: B(q), z: -6.2, paint: pier(3) })); for (const d of [-1.7, 5.6]) add(float({ x: B(q) + d, z: -6.1, ice: true, paint: reeds })); }
            for (let x = B(0.07), k = 0; x < ramp - 8; x += 19 + k * 7 % 11, k++) add(float({ x, z: -4.9 - k % 3 * 0.8, paint: stillIce('m_trace') }));
            for (let q = 0.18, k = 0; q < 0.9; q += [0.09, 0.05, 0.15][k % 3], k++) add(float({ x: B(q), z: -6.35, ice: true, paint: lantern }));
            // THE FAR SHORE: people live here
            out.push(...rocket(c, s, ramp)); inn.push(warm(C(0.365), true).x);
            const LAND = { prints: [still('m_prints'), -4.9, 1.6], sledge: [still('m_sledge'), -5.2, 1.3], wood: [bright('m_wood'), -5.7, 1.4], hung: [still('m_hang2'), -5, 0.8], man: [snowPenguin, -5.3, 1.1] };
            for (const [kind, q] of [['prints', 0.015], ['sledge', 0.032], ['man', 0.05], ['hung', 0.085], ['wood', 0.335], ['hung', 0.395], ['prints', 0.41], ['prints', 0.625], ['man', 0.645], ['wood', 0.67], ['sledge', 0.7], ['prints', 0.72], ['hung', 0.75], ['man', 0.8], ['wood', 0.86]]) { const w = LAND[kind]; bank(C(q), w[2], w[1], w[0]); }
            bank(L - 25, 1.4, -5.6, bright('m_sign')); bank(L - 16, 2.4, -4.55, row, { n: 4, step: 1.05, alone: true, rank: 2, lasts: 1.6, hop: rowHop });
            // Lanterns in twos and threes along the shore, reeds in bunches, and a few small ones on our side. Nothing grows in front of a penguin
            const busy = x => Math.abs(x - queue - 4) < 6 || x > jetty - 2 && x < jetty + 8 || x > ring - 8 && x < ring + 11 || fishing.some(q => Math.abs(x - q - 0.7) < 2.4) || dug.some(q => Math.abs(x - q) < 3.4) || inn.some(q => Math.abs(x - q) < 2.6), lamps = [];
            for (let x = 9.5, k = 0; x < L - 4; x += [7, 24, 6, 6, 27][k % 5], k++) if (clear(c, x, 0.4) && !busy(x) && (x < two || x > ramp + 14)) { lamps.push(x); add({ x, z: x < two ? -4.42 : -4.6, draw: lantern }); }
            for (let x = 12, k = 0; x < L - 8; x += [1.7, 9, 1.4, 1.5, 14][k % 5], k++) if (clear(c, x, 0.5) && !busy(x) && !lamps.some(q => Math.abs(q - x) < 1.4) && bays.some((b, i) => i !== 2 && x > b[0] + 1 && x < b[1] - 1)) add({ x, z: x < two ? -4.5 : -4.62, draw: reeds });
            for (let x = 24, k = 0; x < L - 20; x += [1.6, 46, 57, 38][k % 4], k++) if (clear(c, x, 0.6)) add({ x, z: 5.1 + k % 2 * 0.4, near: true, draw: still(k % 4 === 1 || k % 4 === 3 ? 'm_tuft1' : 'm_tuft2') });
            onIce.sort((a, b) => a.z - b.z);
            return out;
        },
    };
})(typeof self !== 'undefined' ? self : this);
