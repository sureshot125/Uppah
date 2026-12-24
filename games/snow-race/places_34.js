// What stands along hills 3 and 4. places.js says how this works. The pictures: h_... HAT DAY, m_... MOOSE LAKE.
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
    // A hop is also heard a little way past the edge of the picture. Whatever can't be seen yet keeps its joke, and keeps quiet
    const where = (s, x, z) => s.X(x, z) - s.X(s.px, 0) + s.W * 0.23, seen = (s, o) => { const x = where(s, o.x, o.z); return x > -40 && x < s.W - 10; }, middle = (s, o) => { const x = where(s, o.x, o.z); return x > 90 && x < s.W - 60; };       // where: reckoned from the rider, as the camera only follows when the next picture is drawn
    // Many things may answer one hop, but there is time for one sound in 0.15 s, also when the next hop comes soon: whoever asks first has it
    let heard = [];
    const quiet = (s, at) => { const t = s.t + at; heard = heard.filter(q => q > s.t - 0.2 && q < s.t + 5); if (heard.some(q => Math.abs(q - t) < 0.15)) return false; heard.push(t); return true; };
    const sing = (s, freq, at, secs, vol, type, to, soft) => { if (quiet(s, at)) s.note(freq, at, secs, vol, type, to, soft); };
    const puffAt = (s, x, y, t, n) => { for (let k = 0; k < n; k++) { const a = k * 2.4, d = 4 + t * (14 + k * 3 % 11); s.disc(x + Math.cos(a) * d, y - Math.abs(Math.sin(a)) * d * 0.7 - 2, t < 0.4 ? 3 : t < 0.75 ? 2 : 1, s.L.css.hi); } };        // loose snow; t: 0 .. 1
    const sparks = (s, x, y, n, turn) => { for (let k = 0; k < n; k++) { const a = turn + k * 6.283 / n, X = Math.round(x + Math.cos(a) * 25), Y = Math.round(y + Math.sin(a) * 7); s.rect(X - 3, Y - 1, 7, 3, s.INK); s.rect(X - 1, Y - 3, 3, 7, s.INK); s.rect(X - 2, Y, 5, 1, '#ffe100'); s.rect(X, Y - 2, 1, 5, '#ffe100'); } };
    const shade = (s, x, y, w, h) => { const g = s.ctx; g.globalAlpha = 0.5; g.fillStyle = s.L.css.shadow; for (let q = -h; q <= h; q++) { const a = Math.round(w * Math.sqrt(1 - q * q / (h + 0.6) / (h + 0.6))); g.fillRect((x | 0) - a, (y | 0) + q, a * 2, 1); } g.globalAlpha = 1; };       // what he stands on is hard, and he is over it

    // Where the snow is under somebody who runs along the bank: a jump over each brook, and up level with the bridge, but only if you are on it yourself
    const road = (c, s, x, z, m) => {
        const step = Math.min(0.05, Math.max(0, s.t - (m.at || 0))) * 3; m.at = s.t; m.deck = s.clamp((m.deck || 0) + (s.me.route === 'high' ? step : -step), 0, 1);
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
    const COME = { high: 0 }, COMELIT = { high: 0, lit: true };
    const still = name => (s, o) => s.put(name, s.X(o.x, o.z), s.Y(o.x, o.z)), bright = name => (s, o) => s.put(name, s.X(o.x, o.z), s.Y(o.x, o.z), LIT);
    const arc = t => t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    const pop = (s, up, hold, late) => { const t = s.up - (late || 0); return t < 0 ? 0 : t < up ? s.smooth(t / up) : t < up + hold ? 1 : s.smooth(s.clamp(1 - (t - up - hold) / 0.3, 0, 1)); };         // up, wait, and down again
    const gust = (s, o, slow, quick) => { o.turn += Math.min(0.05, Math.max(0, s.t - o.was)) * (s.calm ? 0 : slow + (quick + Math.min(16, s.n)) * Math.exp(-s.up * 1.6)); o.was = s.t; return Math.floor(o.turn) & 3; };        // what the wind turns: a gust, and it runs down again

    // ── 3. HAT DAY ───────────────────────────────────────────────────────────────────────────
    // Twelve hats, each drawn an eighth of a turn apart. y is where the brim sits. Less movement wanted: they don't turn.
    // 1 party 3 jester 4 propeller 5 cook 6 horns 7 wizard 8 flowers 9 cake 11 duck
    const HATS = Array.from({ length: 12 }, (_, k) => Array.from({ length: 8 }, (_, f) => 'h_hat' + k + '_' + f));
    const hat = (s, k, x, y, turns) => s.put(HATS[k][s.calm ? 0 : (Math.round(turns * 8) % 8 + 8) % 8], x, y - 7);
    const SKY = [7, 8, 1, 6, 3, 5, 9, 4], sky = k => SKY[k % 8];         // the ones that fly about. No straw hat among them: that one hangs over the track, and you choose it or leave it. And not the duck, who has a part of his own
    const LOOSE = [5, 7, 9, 4], STACK = [3, 8, 1, 6], WHITE = [5, 7, 6];

    // The scarecrow's hat goes up, turns over and lands on him. Until one day it doesn't
    const SCARE = ['h_scare1', 'h_scare2'], SCAREUP = ['h_scareup1', 'h_scareup2'];
    function scarecrow(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), cx = x + 58, cy = s.Y(o.x + 2, o.z) - 27, t = o.n ? s.up / 1.05 : 9, was = o.lost && o.n > o.lost, thud = t > 1 && t < 1.12 ? 2 : 0;       // lost: at which hop the crow got it. was: he has had it for a while
        s.put((t < 1 ? SCAREUP : SCARE)[o.coat], x, y); s.put('h_post', cx, cy + 27);
        const crow = o.lost && (was || t > 0.94), jump = was ? arc(t) * 9 : 0;
        s.put(crow ? 'h_crow2' : o.n && t < 2 ? 'h_crow1' : 'h_crow0', cx, cy - jump + (crow ? thud : 0) - (o.n && !o.lost && t < 2 && !s.calm ? Math.abs(Math.sin(s.up * 12)) * 3 : 0));       // he laughs at every other hat
        const a = s.clamp(t, 0, 1);
        hat(s, o.k, s.lerp(was ? cx - 6 : x, o.lost ? cx - 6 : x, a), s.lerp(was ? cy - 20 : y - 74, o.lost ? cy - 20 : y - 74, a) - arc(t) * (30 + Math.min(34, s.n * 4)) + thud, a * (1 + (s.n >> 3)));
    }
    const hopHat = (s, o) => { if (!seen(s, o)) return; o.n++; if (o.last && !o.lost && middle(s, o)) o.lost = o.n; sing(s, 420, 0.2, 0.3, 0.035, 'triangle', 980, 0.03); sing(s, o.lost ? 440 : 600, 1.05, 0.13, 0.06, 'triangle', o.lost ? 220 : 340); };

    // Hats on a fence: at each hop every one of them goes on to the next post, and the last goes with the wind. bare: it is only a fence
    function fence(s, o) {
        for (let pass = 0; pass < 2; pass++) for (let q = 0; q < (o.posts - 1) * o.step * PX; q += 4) { const x = o.x + q / PX, X = s.X(x, o.z), Y = s.Y(x, o.z); for (let k = 0; k < 2; k++) s.rect(X, Y - 20 + k * 10 + pass, 4, 5 - pass * 2, pass ? '#a87446' : s.INK); }
        for (let k = 0; k < o.posts; k++) s.put('h_post', s.X(o.x + k * o.step, o.z), s.Y(o.x + k * o.step, o.z));
        const N = o.posts + 1;
        for (let k = 0; !o.bare && k * 2 < N; k++) {
            const at = (k * 2 + o.n) % N, was = o.n ? (at + N - 1) % N : at, t = o.n ? s.clamp((s.up - (o.posts - was) * 0.05) / 0.5, 0, 1) : 1, p = was > at ? at - 1 + t : s.lerp(was, at, t); if (at === o.posts && t === 1) continue;
            const x = o.x + p * o.step; hat(s, sky(o.k + k * 3), s.X(x, o.z), s.Y(x, o.z) - 25 - arc(t) * (22 + Math.min(16, s.n * 2)) - (at === o.posts ? t * 40 : 0), t);
        }
    }
    // A small fir with a hat on its tip and some more in its branches
    const FIRS = ['h_fir0', 'h_fir1', 'h_fir2'], TIP = [0, 13, -7];
    function fir(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), t = s.up / 1.1, w = s.calm ? 0 : t < 0.36 ? 1 : t < 0.6 ? 2 : t < 0.8 ? 1 : Math.sin(s.t * 1.7 + o.x) > 0.75 ? 1 : 0;
        s.put(FIRS[w], x, y); if (t < 0.8) puffAt(s, x + 16, y - 26 + t * 26, t, 3); if (o.bare) return;
        if (o.k % 2) hat(s, sky(o.k + 3), x - 15, y - 21 - s.wave(o, 0.5) * 8, -0.12); if (o.k % 3) hat(s, sky(o.k + 5), x + 11, y - 35 - s.wave(o, 0.6) * 10, 0.12);
        hat(s, sky(o.k), x + TIP[w], y - 63 - arc(t) * (20 + Math.min(20, s.n * 2)), s.clamp(t, 0, 1));
    }
    const SPIN = ['h_spin0', 'h_spin1', 'h_spin2', 'h_spin3'], SAIL = ['h_sail0', 'h_sail1', 'h_sail2', 'h_sail3'];
    const wheel = (s, o) => s.put(SPIN[gust(s, o, 3, 20)], s.X(o.x, o.z), s.Y(o.x, o.z));         // a paper windmill
    function mill(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z); s.put('h_mill', x, y); s.put('h_heap1', x + 2, y + 5); s.put(SAIL[gust(s, o, 2, 14)], x, y - 46); }        // and a real one, up at the back of the hill
    function tub(s, o) { // one rabbit, and each time another hat
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = o.n ? pop(s, 0.14, 0.9) : 0; s.put('h_tub', x, y);
        if (up) { const r = rise(s, 'h_rabbit', x, y - 21, up * (34 + Math.min(16, o.n * 6)), COME); hat(s, sky(o.k + o.n), x, y - 21 - r + 4 - s.wave(null, 0.5) * 12, 0); }
    }
    function mouse(s, o) { // somebody lives under this one
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = s.up < 9 && o.n ? pop(s, 0.12, 0.7) : 0; if (up) rise(s, 'h_mouse', x, y, up * 26, COME);
        hat(s, sky(o.k), x, y - up * 21 - s.wave(null, 0.5) * (8 + Math.min(20, s.n * 2)), s.clamp(s.up / 0.5, 0, 1));
    }
    const post = (s, o) => s.put(o.n && s.up < 1.1 ? 'h_mail2' : 'h_mail1', s.X(o.x, o.z), s.Y(o.x, o.z) - Math.round(s.wave(null, 0.35) * 4));
    function kite(s, o) { // tied to a post; it loops the loop
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), t = s.clamp(s.up / 0.9, 0, 1), a = s.calm ? 0 : t * 6.283, r = 17, sway = s.calm ? 0 : Math.sin(s.t * 2 + o.x), X = x + 62 + sway * 5 + Math.sin(a) * r, Y = y - 84 - Math.sin(s.t * 1.3) * (s.calm ? 0 : 4) - (1 - Math.cos(a)) * r * 0.8;
        s.put('h_post', x, y); for (let k = 0; k <= 26; k++) { const q = k / 26; s.rect(s.lerp(x, X, q), s.lerp(y - 25, Y + 17, q) + arc(q) * 13, 2, 2, s.INK); }
        for (let k = 1; k < 5; k++) { const q = X - k * 7, w = Y + 17 + k * 6 + (s.calm ? 0 : Math.sin(s.t * 9 - k) * 3); s.rect(q - 3, w - 2, 7, 5, s.INK); s.rect(q - 2, w - 1, 5, 3, k % 2 ? '#1ca4a0' : '#fcc72c'); }
        s.put('h_kite', X, Y);
    }
    function boxes(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = s.wave(null, 0.9); s.put('h_boxes', x, y); if (up) hat(s, sky(o.k + o.n), x - 2, y - 32 - up * (26 + Math.min(18, o.n * 6)), s.up); s.put('h_lid', x - 2 + up * 17, y - 31 - up * 17); }
    const PEGS = [[-26, -28], [-26, -55], [26, -55], [26, -28]];
    function rack(s, o) { // all change!
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), t = o.n ? s.clamp(s.up / 0.55, 0, 1) : 1, q = s.smooth(t); s.put('h_rack', x, y);
        for (let k = 0; k < 4; k++) { const a = PEGS[(k + o.n + 3) % 4], b = PEGS[(k + o.n) % 4]; hat(s, SKY[k * 2], x + s.lerp(a[0], b[0], q), y + s.lerp(a[1], b[1], q) - arc(t) * 15, t); }
    }
    function nest(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = o.n ? pop(s, 0.12, 1.1) : 0; s.put('h_nest', x, y); if (up) rise(s, 'h_chicks', x, y - 41, up * 30, COME); }
    const lying = (s, o) => hat(s, o.k, s.X(o.x, o.z), s.Y(o.x, o.z) - s.wave(o, 0.45) * 9, s.clamp((s.up - o.beat) / 0.45, 0, 1));

    // The great pine. The owl on it only wants to sleep. dy, which size, which side, from the ground up; and in what order they let go
    const BOUGHS = [[-35, 0, 1], [-41, 0, -1], [-68, 1, -1], [-74, 1, 1], [-102, 2, 1], [-108, 2, -1]], ORDER = [3, 1, 0, 4, 5, 2], LONG = [64, 52, 40], HEAPS = ['h_heap0', 'h_heap1', 'h_heap2'];
    const BOUGH = [0, 1, 2].map(k => ['a', 'b', 'c'].map(w => 'h_bough' + k + w));       // loaded, springing up, and bare
    function pine(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), since = o.bury ? s.t - o.bury : 0, falls = o.bury && since < 0.85, buried = o.bury && !falls; let right = 0, left = 0; s.put('h_pine', x, y);
        for (let k = 0; k < 6; k++) {
            const b = BOUGHS[k], j = o.many > 5 ? 5 - k : ORDER[k], now = j >= o.was && j < o.gone, t = j < o.was ? 9 : now ? s.up - (j - o.was) * 0.12 : -1;
            s.put(BOUGH[b[1]][t > 0 && t < 0.42 ? 1 : t > 0 ? 2 : 0], x + b[2] * 5, y + b[0] + (t < 0 && s.up < 0.3 ? Math.round(s.wave(null, 0.3) * 3) : 0), b[2] < 0 ? FLIP : undefined);
            if (t > 0.7) { if (b[2] > 0) right++; else left++; }
            if (t > 0 && t < 0.62) { const d = b[0] - 6 + t * t * 330, X = x + b[2] * LONG[b[1]] * 0.6; if (d < -2) s.put('h_load', X, y + d); else puffAt(s, X, y, s.clamp((t - 0.3) / 0.32, 0, 1), 7); }
        }
        if (left) s.put(HEAPS[left - 1], x - 36, y + 3); if (right) s.put(HEAPS[right - 1], x + 37, y + 3);
        const wake = o.n && !buried && s.up < 0.4, Y = y - 51;        // the last of the snow, from the very top, is for her, however soon you hop again
        s.put('h_perch', x, Y); if (falls) s.put('h_load', x, Y - 80 + s.clamp((since - 0.55) / 0.3, 0, 1) * 62);
        s.put(buried ? 'h_owl3' : wake ? 'h_owl1' : o.n && s.up < 3 ? 'h_owl2' : 'h_owl0', x, Y - (wake ? Math.round(s.wave(null, 0.4) * 9) : 0) - (buried ? Math.round(s.wave(null, 0.4) * 5) : 0));
        if (buried && since < 1.25) puffAt(s, x, Y - 6, (since - 0.85) / 0.4, 8);
        if (!wake && !o.bury && o.n && s.up < 1.7 && x > s.W * 0.34) s.say('SHH', x + 25, Y - 30);
    }
    const letGo = (s, o) => { // whichever tree has nothing left to let go of, there it happens: at the last one always, at the others if you are quick
        if (!seen(s, o)) return; const mid = middle(s, o); o.n++; o.was = o.gone; o.gone = Math.min(6, o.gone + (o.many > 5 && !mid ? 3 : o.many)); const now = o.gone > 5 && mid && !o.bury; if (now) o.bury = s.t;       // bury: when it began
        if (quiet(s, 0.15)) s.whoosh(1100, 320, 0.35, 0.3, 0.15, 0.04); sing(s, 260, 0.36, 0.18, 0.09, 'triangle', 80); if (now) sing(s, 230, 0.86, 0.22, 0.1, 'triangle', 70);
    };

    // The hat shop. Its door stands open, and at every hop there is one hat more that wants out
    function shop(s, o) {
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), lift = Math.round(s.wave(null, 0.6) * Math.min(20, 7 + s.n)); s.put('h_shop', x, y); if (!o.bare) s.put('h_big', x - 14, y - 68 - lift);
        for (let k = 0; o.n && k < o.many; k++) { const t = (s.up - k * 0.13) / 1.3; if (t > 0 && t < 1) hat(s, LOOSE[(k + o.n) % 4], x + 12 + t * (150 + k * 30), y - 12 - Math.sin(Math.min(1, t * 1.4) * 1.571) * (50 + k * 13) + Math.sin(t * 9 + k) * 5, t * 2.4); }
    }
    const blowOut = (s, o) => { if (!seen(s, o)) return; o.n++; o.many = Math.min(4, o.n + (s.n >> 3)); if (quiet(s, 0.2)) s.whoosh(300, 1200, 0.35, 0.25, 0.2); sing(s, 660, 0.36, 0.14, 0.04, 'triangle', 990, 0.01); };

    // The hatter runs after them all the way down. He wants the duck, and the duck is always just out of his reach. Now and then he does catch another,
    // and there is only one place to put it. At the last shop even the one from the roof comes after him, and he runs on underneath it
    function hatter(c, from, last) {
        const z = -4.45, bed = c.length + 24, drops = s => { m.big = s.t; sing(s, 230, 0.75, 0.2, 0.1, 'triangle', 70); };       // the big one sets off, and lands on him with a thud
        const m = { x: from, z, from: from - 24, to: 1e9, n: 0, go: false, big: 0,
            hop(s) { if (!m.go) return; m.n++; if (!m.big && s.px > last.x - 9) drops(s); sing(s, 330, 0.2, 0.22, 0.04, 'triangle', 760, 0.02); sing(s, 880, 0.48, 0.12, 0.04, 'triangle', m.n % 2 ? 440 : 1320, 0.01); },
            draw(s) {
                const gone = ahead(c, s), want = Math.round(s.W * (0.54 + (s.calm ? 0 : 0.035 * Math.sin(s.t * 0.5))) + gone * (s.W * 0.5 + 120)), door = s.X(from, z);
                if (s.px < from - 20) { m.go = false; m.n = 0; m.big = 0; } if (!m.go && door <= want) m.go = true; if (!m.go) return;
                let x = s.px + (want - s.X(s.px, z)) / PX, sx = want; const held = Math.min(4, m.n >> 1), rest = gone === 1;
                if (rest) { x = s.X(bed, z) < -90 ? bed + 1024 / PX : bed; sx = s.X(x, z); }
                if (!m.big && s.px > last.x + 1) drops(s); last.bare = m.big > 0;
                const drop = m.big ? (s.t - m.big) / 0.75 : 0, under = drop >= 1, up = s.wave(null, 0.8) * (rest ? 12 : 34), y = Math.max(rest || under ? 0 : 86 + held * 9, Math.round((rest ? s.Y(x, z) : road(c, s, x, z, m)) - up - (rest || s.calm ? 0 : Math.abs(Math.sin(s.t * 11)) * 3)));        // however high he jumps, the hats on his head stay in the picture
                if (under) { s.put(rest || s.calm || up > 5 ? 'h_bigman' : s.t * 9 % 2 < 1 ? 'h_bigman1' : 'h_bigman2', sx, y + (drop < 1.2 ? 3 : 0)); if (drop < 1.7) puffAt(s, sx, y, (drop - 1) / 0.7, 9); if (rest) { s.put('h_crow2', sx, y - 52); hat(s, 7, sx - 6, y - 72, 0); } }       // that is the last of him for today, and guess who sits on top
                else s.put(rest ? 'h_man3' : up > 5 ? 'h_man2' : s.calm || s.t * 7 % 2 < 1 ? 'h_man0' : 'h_man1', sx, y);
                const top = y - (rest || up < 5 ? 59 : 62);
                for (let k = 0; !under && k < held; k++) { const fresh = k === held - 1 && m.n % 2 === 0 && m.n < 9 ? s.clamp((s.up - 0.35) / 0.35, 0, 1) : 1; hat(s, STACK[k], sx + 3 + (s.calm ? 0 : Math.round(Math.sin(s.t * 6 + k * 0.7) * k * 0.7)), top - k * 9 - (1 - fresh) * 46, fresh); }
                if (drop > 0 && !under) { const a = s.X(last.x, last.z) - 14, b = s.Y(last.x, last.z) - 68; s.put('h_big', s.lerp(a, sx, drop), s.lerp(b, y - 13, drop) - arc(drop) * 44); }
                if (rest) return;
                const leap = arc(s.up / 0.8); hat(s, 11, sx + 58 + leap * 20, Math.max(24, y + up - 34 - leap * 58 - (s.calm ? 0 : Math.abs(Math.sin(s.t * 5)) * 8)), s.up / 0.8 < 1 ? s.up / 0.8 : s.calm ? 0 : Math.sin(s.t * 5) * 0.1);       // always just out of his reach
                let away = s.clamp((s.px - c.length + 18) / 8, 0, 1); for (const q of c.picks) away = Math.max(away, s.clamp((s.px - q.x + 18) / 4, 0, 1) * s.clamp((q.x + 6 - s.px) / 3, 0, 1));
                for (let k = 0; k < 4 && k < m.n; k++) { // a few more in the air in front of him, never near; and well out of the way while you choose yours
                    const X = sx + 138 + (s.W - sx - 150) * k / 3 + (s.calm ? 0 : Math.sin(s.t * 0.7 + k * 2) * 9), Y = s.horizon - 58 - k * 29 % 41 + (s.calm ? 0 : Math.sin(s.t * 1.9 + k * 2) * 6) - s.wave(null, 0.7) * (8 + k * 3 % 12) - away * 130, t = k === m.n - 1 ? s.smooth(s.clamp(s.up / 0.7, 0, 1)) : 1;
                    if (away < 1) hat(s, LOOSE[k], s.lerp(sx + 60, X, t), s.lerp(y - 40, Y, t), s.calm ? 0 : s.t * 0.3 + k * 0.3 + t);
                }
            } };
        return travels(c, m, bed);
    }

    // Old Wind sits over the hill and blows at every uppah. In front of the wood, or some fir would always stand before his face
    const oldWind = (c, till) => ({ x: 0, z: -5.15, from: -99, to: 1e9, draw(s) {
        const { W } = s, t = s.up, x = Math.round(W * (0.3 + 0.2 * s.smooth(s.clamp((s.px - 14) / 14, 0, 1)) * (1 - s.smooth(s.clamp((s.px - till + 22) / 16, 0, 1)))) + (s.calm ? 0 : Math.sin(s.t * 0.4) * 10)), off = s.smooth(s.clamp((s.px - c.length + 3) / 9, 0, 1)), y = s.horizon - 88 - Math.round(off * 170 - (s.calm ? 0 : Math.sin(s.t * 0.9) * 3)), blow = t > 0.08 && t < 0.95; if (off === 1) return;        // at the line he goes up and away: that is where the family waits
        for (let k = 0; blow && k < Math.min(9, 4 + (s.n >> 1)); k++) { const q = s.clamp(t * 1.7 - k * 0.07, 0, 1), long = 30 + k * 23 % 50; if (q > 0 && q < 1) { s.rect(x + 50 + q * W * 0.75 - long, y + 7 + (k * 13 % 40 - 18) * (0.3 + q), long, 2, '#ffffff'); s.rect(x + 50 + q * W * 0.75, y + 5 + (k * 13 % 40 - 18) * (0.3 + q), 5, 2, '#ffffff'); } }
        for (let k = 0; s.px < till && !choosing(c, s.px) && k < Math.min(4, 1 + (s.n >> 2)); k++) { const q = (t - 0.1 - k * 0.13) / 1.5; if (q > 0 && q < 1) hat(s, sky(s.n * 3 + k * 5), x + 54 + q * W * 0.78, y + 2 + Math.sin(q * 5 + k * 2) * 12 - q * 18, q * 2.5); }       // whose are they all?
        s.put(t < 0.08 ? 'h_wind1' : blow ? 'h_wind2' : 'h_wind0', x - (blow && !s.calm ? 4 : 0), y);
    } });

    P.LEVELS[3] = {
        cabins: [], pals: false,
        build(c) {
            const L = c.length, [two, three] = parts(3, c), out = []; let k = 0;
            // kind: what draws it, how it answers, how far across the hill, and how much room it takes. What is tall stands in front of Old Wind (-5.15)
            const chirp = (a, b) => (s, o) => { if (!seen(s, o)) return; o.n++; sing(s, a, 0.2, 0.16, a > 1000 ? 0.028 : 0.04, 'triangle', b, 0.015); };
            const KIND = {
                sign: [still('h_sign'), null, -5.4, 1], hay: [still('h_hay'), null, -6, 1], sledge: [still('h_sledge'), null, -5.2, 1.4], scare: [scarecrow, hopHat, -5, 3], fir: [fir, chirp(500, 900), -5.12, 1.2], wheel: [wheel, null, -4.6, 0.6], tub: [tub, chirp(330, 1100), -4.7, 1], mill: [mill, null, -7.6, 1.5],
                mouse: [mouse, chirp(1200, 1700), -4.5, 0.8], post: [post, chirp(700, 350), -4.7, 0.8], kite: [kite, null, -5.12, 1.6], boxes: [boxes, chirp(260, 800), -4.9, 1.1], rack: [rack, chirp(440, 660), -5, 1.5], nest: [nest, chirp(1400, 1900), -4.8, 1], pine: [pine, letGo, -5.1, 2.8], shop: [shop, blowOut, -5.14, 2.8], fence: [fence, chirp(400, 800), -4.6, 5],
            };
            const add = (kind, x, more) => {
                const q = KIND[kind], half = q[3]; while (kind === 'rack' && choosing(c, x)) x++;
                const o = Object.assign({ x: free(c, x, half), z: q[2], wide: half * 2, draw: q[0], n: 0, k: k++, turn: k, was: 0, gone: 0, beat: k % 3 * 0.06 }, more); if (kind === 'fence') { o.wide = 9; o.x -= 4; o.posts = 6; o.step = 1.5; } if (q[1]) o.hop = q[1]; out.push(o); return o;
            };
            const lay = (a, b, list) => list.forEach(q => add(q[0], a + (b - a) * q[1], q[2])), BARE = { bare: true };
            lay(0, two, [['sign', 0.045], ['wheel', 0.075], ['wheel', 0.085], ['scare', 0.125, { coat: 0, k: 8 }], ['mouse', 0.18], ['mill', 0.21], ['fence', 0.235], ['tub', 0.3], ['fir', 0.325], ['scare', 0.365, { coat: 1, k: 9 }], ['wheel', 0.425], ['post', 0.445], ['kite', 0.48], ['fir', 0.535], ['mouse', 0.56],
                ['scare', 0.6, { coat: 0, k: 5 }], ['hay', 0.65], ['mill', 0.68], ['fence', 0.695], ['scare', 0.765, { coat: 1, k: 7, last: true }], ['wheel', 0.82], ['wheel', 0.832], ['tub', 0.86], ['scare', 0.91, { coat: 0, k: 3, last: true }], ['fir', 0.965]]);
            // six great pines: the later ones let go of more at a time, and the last of everything
            [0.07, 0.23, 0.4, 0.57, 0.75, 0.92].forEach((a, i) => add('pine', two + (three - two) * a, { many: i === 5 ? 6 : 1 + (i >> 1) }));
            lay(two, three, [['fir', 0.125], ['mouse', 0.15], ['nest', 0.175], ['fir', 0.29], ['tub', 0.32], ['fir', 0.345], ['nest', 0.46], ['fir', 0.485], ['mouse', 0.5], ['rack', 0.64], ['fir', 0.67], ['nest', 0.695], ['mill', 0.83]]);
            // from here on there are enough hats in the air: the fences and firs have none
            const first = add('shop', three + 9), span = L - three; add('shop', three + span * 0.47); out.push(oldWind(c, three), ...hatter(c, first.x + 0.6, add('shop', L - 26)));
            lay(three, L, [['boxes', 0.075], ['fir', 0.1, BARE], ['mill', 0.15], ['sledge', 0.185], ['mouse', 0.205], ['fence', 0.245, BARE], ['fir', 0.29, BARE], ['boxes', 0.32], ['tub', 0.365], ['wheel', 0.4], ['wheel', 0.408], ['rack', 0.512], ['fir', 0.55, BARE], ['kite', 0.58], ['nest', 0.63], ['mill', 0.66], ['sledge', 0.7], ['fence', 0.745, BARE], ['fir', 0.785, BARE], ['boxes', 0.81], ['tub', 0.84], ['wheel', 0.95], ['wheel', 0.957]]);
            for (let x = 26, i = 0; x < L - 20; x += [2.3, 47, 58, 2, 39][i % 5], i++) if (clear(c, x, 0.8) && !choosing(c, x)) out.push({ x, z: 5.6 + i % 2 * 0.3, near: true, k: WHITE[i % 3], beat: 0.05 + i % 3 * 0.06, draw: lying });        // lost on our side of the track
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
    // o: x, z and paint(s, o), and hop(s, o) if it answers. from, to: for one that travels
    const float = o => { onIce.push(o); o.draw = nothing; return o; };

    // ── the penguins, waiting for the lake to open: a wave goes along the row, and the last one is late ──
    const who = name => ({ stand: name + 'stand', hop: name + 'hop', sit: name + 'sit' }), FLOCK = [who('m_pen1'), who('m_pen2'), who('m_pen3')], CHICK = who('m_chick');
    function row(s, o) { // alone: without the little one
        const n = o.n, high = 13 + Math.min(11, s.n * 0.8);
        for (let k = 0; k < (o.alone ? n : n + 1); k++) {
            const chick = k === n, beat = o.last ? (chick ? 0.02 : 0.1 + k * 0.05) : k * 0.07 + (chick ? 0.5 : 0.02), t = (s.up - beat) / 0.42, x = o.x + k * o.step + (o.go ? o.go(s) : 0), y = (o.ice ? iceY(s, o.z) : s.Y(x, o.z)) - (o.up || 0);
            const name = chick ? CHICK : FLOCK[k % 3], down = s.up < 99 && t >= 1 && (chick !== !!o.last) && t < (chick ? 4 : 3 + k * 0.2);        // the joke of the last row: this time he is on time, and all the others sit down
            const up = t > 0 && t < 1 ? Math.sin(t * Math.PI) * (chick && o.last ? high + 10 : high) : 0, X = s.X(x, o.z) + (o.ice && !s.calm && !down ? Math.round(Math.sin(s.t * 2 + k) * 2) : 0);
            if (o.ice && !o.up) shade(s, X, y, 13, 2); s.put(up ? name.hop : down ? name.sit : name.stand, X, y - up, LIT);
            if (down && t < 1.5) puffAt(s, X, y, (t - 1) * 2, 4);
        }
    }
    const rowHop = (s, o) => { const x = o.x + (o.go ? o.go(s) : 0); if (where(s, x, o.z) > s.W - 40 || where(s, x + o.n * o.step, o.z) < 10) return; sing(s, 620, 0.2, 0.11, 0.035, 'triangle', 900, 0.01); sing(s, 760, 0.37, 0.11, 0.035, 'triangle', 1080, 0.01); if (!o.last && !o.alone) sing(s, 520, 1.0, 0.16, 0.05, 'triangle', 200); };

    // ── three holes in the snow, and who lives in them. One more looks out each time, and the little one is late here too ──
    function holes(s, o) {
        for (let k = 0; k < 3; k++) {
            const x = s.X(o.x + k * 1.9, o.z), y = s.Y(o.x + k * 1.9, o.z); s.put('m_burrow', x, y); if (k >= o.n) continue;
            const chick = k === 2, up = pop(s, 0.13, 0.95 - k * 0.1, 0.02 + k * 0.12 + (chick ? 0.2 : 0)); if (up) rise(s, (chick ? CHICK : FLOCK[(o.n + k) % 3]).stand, x, y - 7, up * 35, COMELIT);
        }
    }
    const holeHop = (s, o) => { if (!seen(s, o)) return; o.n++; for (let k = 0; k < 3 && k < o.n; k++) sing(s, 420 + k * 120, 0.2 + k * 0.16, 0.12, 0.035, 'triangle', 900 + k * 200, 0.01); };

    // ── somebody fishing. What comes up is never what he hoped for, and in the end his hat goes in ──
    const CATCH = ['m_fish1', 'm_boot', 'm_fish1', 'm_tail', 'm_fishhat'];
    const angler = (x, k) => float({
        x, z: -5.55, wide: 3, k, n: 0, hop(s, o) { if (!seen(s, o)) return; o.n++; sing(s, 330, 0.2, 0.2, 0.05, 'sine', 760, 0.015); sing(s, 480, 0.7, 0.13, 0.06, 'sine', 170); },
        paint(s, o) {
            const X = s.X(o.x, o.z), y = iceY(s, o.z), hx = X + 40, hy = y + 1, t = s.up / 0.85, on = o.n && t < 1, name = o.n ? CATCH[(o.k + o.n - 1) % 5] : '', bald = name === 'm_fishhat';
            shade(s, X, y, 17, 2); s.put('m_hole', hx, hy);
            if (on && name === 'm_tail') rise(s, name, hx, hy, Math.sin(t * Math.PI) * 37, COMELIT);
            else if (on) { const h = Math.sin(t * Math.PI) * (30 + Math.min(4, o.n) * 9); if (h > 9) s.put(name === 'm_fish1' && t > 0.5 ? 'm_fish2' : name, hx + (t - 0.5) * 8, hy - h, LIT); }
            else if (!s.calm && s.t * 0.7 % 1 < 0.3) s.rect(hx - 3, hy - 2, 7, 1, '#ceecff');
            if (on && (t < 0.25 || t > 0.85)) for (let q = 0; q < 6; q++) s.rect(hx - 15 + q * 6, hy - 3 - (q * 5 % 7) - (t < 0.25 ? t * 40 : 4), 2, 3, '#ceecff');
            s.put(bald ? 'm_fisherbald' : on ? 'm_fisherup' : 'm_fisher', X, y - (on && t < 0.3 ? Math.round(Math.sin(t / 0.3 * Math.PI) * 5) : 0), LIT);
        },
    });

    // ── small things ──
    function lantern(s, o) { // it swings and flares up when you hop, and it is a little brighter each time
        const x = s.X(o.x, o.z), y = o.ice ? iceY(s, o.z) : s.Y(o.x, o.z), t = (s.up - o.beat) / 1.1, w = t > 0 && t < 1 && !s.calm ? Math.sin(t * 15) * (1 - t) : 0, flare = s.wave(o, 0.9), r = 13 + Math.min(4, s.n >> 2) + Math.round(flare * 7);
        s.disc(x + 12, y - 35, r, '#ffbe68', 0.16 + flare * 0.1); s.disc(x + 12, y - 35, r - 6, '#ffec96', 0.24 + flare * 0.16);
        s.put(w > 0.3 ? 'm_lamp1' : w < -0.3 ? 'm_lamp3' : 'm_lamp2', x, y, LIT);
    }
    const reeds = (s, o) => { const t = s.up / 0.9, w = s.calm ? 0 : t < 1 ? Math.sin(t * 13) * (1 - t) : 0; s.put(w > 0.25 ? 'm_reed2' : w < -0.25 ? 'm_reed3' : 'm_reed1', s.X(o.x, o.z), o.ice ? iceY(s, o.z) + 4 : s.Y(o.x, o.z)); };
    const hung = (s, o) => { const t = s.up / 1.1, w = s.calm ? 0 : t < 1 ? Math.sin(t * 14) * (1 - t) : 0; s.put(w > 0.2 ? 'm_hang1' : w < -0.2 ? 'm_hang3' : 'm_hang2', s.X(o.x, o.z), s.Y(o.x, o.z)); };
    const snowPenguin = (s, o) => { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = s.wave(o, 0.55) * (14 + Math.min(22, s.n * 2)); s.put('m_snowpen', x, y); s.put('m_bucket', x + 1, y - 51 - up); };        // his bucket says uppah
    const stillIce = name => (s, o) => s.put(name, s.X(o.x, o.z), iceY(s, o.z));
    const pier = n => (s, o) => { for (let k = 0; k < n; k++) s.put('m_jetty', s.X(o.x + k * 2, o.z), iceY(s, o.z)); };
    function gate(s, o) { const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = o.open || s.up < 0.35; s.put('m_gate', x, y); s.put(up ? 'm_pole2' : 'm_pole1', x, y - (up ? 0 : Math.round(s.wave(o, 0.5) * 3))); }
    const RING = ['m_ring1', 'm_ring2', 'm_ring3'];
    function hut(s, o) { // at a hop the door bangs open and somebody looks out with a mug of something hot; then one at the window; then a friend, and they drink to you. The stove says uppah too, in rings
        const x = s.X(o.x, o.z), y = s.Y(o.x, o.z), up = Math.round(s.wave(null, 0.4) * 7), t0 = s.up; s.disc(x + 22, y - 22, 26, '#ffbe68', 0.14); s.put('m_hut', x, y); s.put('m_hutlit', x, y, LIT);
        if (o.n) { s.put('m_hutopen', x - (o.n === 1 && t0 < 0.12 ? 3 : 0), y, LIT); if (o.n > 1) rise(s, 'm_pen1stand', x + 22, y - 17, o.n > 2 || t0 > 0.15 ? 20 : t0 * 133, COMELIT); if (o.n > 1 || t0 > 0.08) s.put('m_mug', x - 31, y - up, LIT); if (o.n > 2) s.put('m_mug', x + 9, y + 5 - (o.n > 3 ? up : Math.round(arc(t0 / 0.4) * 16)), LITFLIP); }
        for (let k = 0; k < 4; k++) { const t = (s.t - o.rings[k]) / 2.6; if (t > 0 && t < 1) s.put(RING[t < 0.2 ? 0 : t < 0.5 ? 1 : 2], x + 28 + Math.sin(t * 5 + k) * (s.calm ? 0 : 5) + t * 10, y - 92 - t * 40, t > 0.85 ? HALF : undefined); }
    }
    const knock = (s, o) => { if (!seen(s, o)) return; o.n++; o.rings[s.n & 3] = s.t; sing(s, 240, 0.2, 0.12, 0.09, 'triangle', 110); sing(s, 700, 0.37, 0.14, 0.035, 'triangle', 1050, 0.015); };

    // ── the moose ──
    // On the lake he keeps beside you on skates, tries to hop when you do, and sits down. Every other time it works, and he takes a bow in a penguin's cap. Before the ramp the skates come
    // off, and from there he goes on his belly, and the penguins come along on his back, one more at every hop.
    const besideAt = s => Math.round(s.W * 0.61 + (s.calm ? 0 : Math.sin(s.t * 0.45) * s.W * 0.035)), GLIDE = ['m_moose1', 'm_moose2', 'm_moose1', 'm_moose3'], THROWN = ['m_skate0', 'm_skate1', 'm_skate2', 'm_skate3'];
    function skates(bench, ramp) {
        const m = { x: bench, z: -5.2, from: bench - 24, to: ramp - 2.5, n: 0, last: -9, low: false, turn: 0, dents: [], go: false,
            hop(s) {
                m.low = s.t - m.last < 1.7; m.last = s.t; m.n++; m.bow = m.n % 2 === 0; if (m.low && !m.bow) m.turn ^= 1;       // still down? Then he bounces, and turns round
                if (m.go && !m.bow && ramp - s.px > 38) { m.dents.push(s.px + (besideAt(s) - s.X(s.px, m.z)) / PX); if (m.dents.length > 14) m.dents.shift(); }
                sing(s, m.low ? 330 : 420, 0.17, 0.2, 0.045, 'triangle', m.low ? 520 : 760, 0.02); if (!m.bow) sing(s, 250, 0.36, 0.18, 0.1, 'triangle', 80);
            },
            paint(s) {
                const y = iceY(s, m.z), left = ramp - s.px, seat = s.X(bench, m.z), x = besideAt(s);
                if (s.px < bench - 20) { m.go = false; m.n = 0; m.last = -9; m.dents.length = 0; }
                if (!m.go) { if (seat <= x) { m.go = true; m.last = -9; } else { shade(s, seat, y, 34, 4); s.put('m_mooselook', seat, y - Math.round(s.wave(null, 0.4) * 6), LIT); return; } }       // he is only just tying his laces
                for (const d of m.dents) { const X = s.X(d, m.z); if (X < x - 46) s.put('m_print', X, y); }       // each time he sat down there is a mark for it
                const t = s.t - m.last;
                if (left < 38) { // and off with them, in good time, and down on his belly
                    const k = (29 - left) / 9, belly = left < 19.5, up = belly ? s.wave(null, 0.6) * 20 : s.wave(null, 0.4) * 9; shade(s, x, y, belly ? 46 : 34, 4);
                    if (k > 0 && k < 1.3) for (let q = 0; q < 4; q++) { const a = k * 1.4 - q * 0.1; if (a > 0 && a < 1) s.put(THROWN[s.calm ? 0 : Math.floor(a * 9 + q) % 4], x + 36 - q * 24 - a * (50 + q * 24), y - 40 - Math.sin(a * Math.PI) * (52 + q * 7) + a * a * 36, LIT); }
                    s.put(!belly ? left > 29 ? 'm_mooselook' : 'm_moosebare' : up > 6 ? 'm_moosefly' : s.calm || s.t * 5 % 2 < 1 ? 'm_moosebelly1' : 'm_moosebelly2', x, y - Math.round(up), LIT); return;
                }
                for (let q = 0; q < 2; q++) { s.rect(x - 150, y - q * 3, 104, 1, '#ffffff'); s.rect(x - 210 + q * 26, y - q * 3, 44, 1, '#ffffff'); }        // two long scratches behind him
                if (t < 1.5) {
                    if (!m.low && t < 0.3) { shade(s, x, y, 36, 4); s.put('m_moose2', x, y - Math.sin(t / 0.3 * Math.PI) * 13, LIT); return; }
                    const b = m.low ? t / 0.34 : (t - 0.3) / 0.3, up = b > 0 && b < 1 ? Math.sin(b * Math.PI) * (m.low ? 17 : 6) : 0; shade(s, x, y, 34, 4);
                    if (!m.bow && t > 0.3 && t < 0.75) puffAt(s, x, y, (t - 0.3) / 0.45, 5 + Math.min(5, m.n));
                    s.put(m.bow ? 'm_moosebow' : 'm_moosesit', x, y - up, m.turn ? LITFLIP : LIT);
                    if (m.n > 1 && !m.bow) sparks(s, x + (m.turn ? -14 : 14), y - 104, Math.min(7, m.n - 1), s.calm ? 0.4 : s.t * 5);
                    return;
                }
                m.turn = 0; shade(s, x, y, 42, 4); s.put(s.calm ? 'm_moose1' : GLIDE[Math.floor(s.t * 2.6) & 3], x, y - (t < 1.7 ? 4 : 0), LIT);
            } };
        return float(m);
    }
    function rocket(c, s, ramp) {
        const SEATS = [-34, -19, -4, 11], LATER = [0, 1, 2, 3, 4].map(q => ({ beat: 0.12 + q * 0.03 })), z = -4.5, bed = c.length + 21, lap = 1024 / PX;
        const m = { x: ramp, z, from: ramp - 2.5, to: 1e9, n: 0,
            hop(s) { m.n++; sing(s, 260, 0.17, 0.32, 0.04, 'triangle', 880, 0.03); if (m.n < 6) sing(s, 900, 0.5, 0.12, 0.05, 'triangle', 600); },
            draw(s) {
                const past = s.px - ramp; if (past < 0) m.n = 0;
                let sx = Math.round(s.lerp(besideAt(s), s.W * (0.52 + (s.calm ? 0 : 0.1 * Math.sin(s.t * 0.35))), s.clamp(past / 20, 0, 1)) + ahead(c, s) * (s.W * 0.5 + 120)), x = s.px + (sx - s.X(s.px, z)) / PX; const rest = ahead(c, s) === 1;
                if (rest) { x = s.X(bed, z) < -110 ? bed + lap : bed; sx = s.X(x, z); }       // past the line he slides on as far as the last of the family, and there he stays, delighted
                const k = s.smooth(s.clamp((past + 2.5) / 11, 0, 1)), up = s.wave(null, 0.95) * 26, high = m.n > 4 ? 92 : m.n ? 82 : 70;       // high: his head, and whoever sits on it, stay in the picture
                const y = Math.round(s.lerp(iceY(s, -5.2), road(c, s, x, z, m), k) - Math.sin(k * Math.PI) * 34), fly = up > 5 || k > 0.05 && k < 0.95, Y = Math.max(high, y - Math.round(k < 1 ? up * 0.4 : up));
                shade(s, sx, Math.max(high, y) + (k > 0.05 && k < 0.95 ? Math.round(Math.sin(k * Math.PI) * 34) : 0), fly ? 38 : 48, 4);
                if (!s.calm && !rest) for (let q = 0; q < 7; q++) { const t = (s.t * 2.2 + q / 7) % 1; s.disc(sx - 58 - t * 74, Y - 4 - Math.sin(q * 2.1 + t * 3) * 7 - t * 7, t < 0.3 ? 5 : t < 0.65 ? 3 : 2, s.L.css.hi); }       // the snow he throws up behind
                s.put(fly ? 'm_moosefly' : s.calm || s.t * 5 % 2 < 1 ? 'm_moosebelly1' : 'm_moosebelly2', sx, Y, LIT);
                for (let q = 0; q < 5 && q < m.n; q++) { // his passengers. The last one is late again, and has to sit between the antlers
                    const chick = q === 4, name = chick ? CHICK : FLOCK[q % 3], t = q === m.n - 1 ? s.clamp((s.up - (chick ? 0.3 : 0.04)) / 0.42, 0, 1) : 1, over = Math.round(s.wave(LATER[q], 0.95) * 7), X = s.lerp(sx - 130, sx + (chick ? 33 : SEATS[q]), t);
                    if (t > 0) s.put(t < 1 || over > 2 ? name.hop : name.sit, X, Y - (chick ? 40 : 26) - over - Math.sin(t * Math.PI) * 46, LIT);
                }
            } };
        return travels(c, m, bed);
    }
    function lights(s) { // the northern lights ripple at every uppah: one more colour for each few hops
        if (s.up > 1.9) return;
        const { ctx, W } = s, n = Math.min(5, 1 + (s.n >> 1)), y0 = s.horizon * 0.1, all = s.calm ? 0.35 * s.wave(null, 1.9) : 0;
        for (let k = 0; k < n; k++) { ctx.fillStyle = HUES[k]; for (let x = 0; x < W; x += 8) {
            const d = s.calm ? 100 : (s.up - k * 0.1) * W * 0.85 - Math.abs(x - W * 0.25); if (d < 0 || d > 200) continue;
            const a = s.calm ? all : Math.sin(d / 200 * Math.PI); ctx.globalAlpha = 0.42 * a;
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
            onIce = []; bays = [[A(0.1), A(0.42)], [A(0.64), A(0.95)], [two + 1, ramp + 11], [C(0.095), C(0.315)], [C(0.41), C(0.61)]];
            for (const b of bays) for (const q of c.creeks) { if (b[0] < q.b + 1 && b[0] + 5 > q.a - 1) b[0] = q.a - 7; if (b[1] - 5 < q.b + 1 && b[1] > q.a - 1) b[1] = q.b + 7; }       // the shore turns in or out on dry land, never in a brook
            for (const b of bays) add({ x: (b[0] + b[1]) / 2, z: -8.1, wide: b[1] - b[0] - 3, draw: nothing });        // no firs on the ice
            add({ x: 0, z: -8, from: -99, to: 1e9, draw: bay });
            const bank = (x, half, z, draw, more) => add(Object.assign({ x: free(c, x, half), z, wide: half * 2, draw }, more)), warm = q => bank(q, 2.4, -6.4, hut, { n: 0, rings: [-9, -9, -9, -9], hop: knock });
            // THE SHORE: whose lake it is, the gate is down, the jetty, and at last the ice
            bank(A(0.03), 1.4, -5.6, bright('m_sign'));
            const queue = free(c, A(0.09), 4); add({ x: queue, z: -4.5, wide: 9, n: 6, step: 0.95, draw: row, hop: rowHop }); add({ x: queue + 8.3, z: -4.55, wide: 2, beat: 0.02, draw: gate });
            const jetty = A(0.315); add(float({ x: jetty, z: -5.75, paint: pier(4) })); add(float({ x: jetty - 0.2, z: -5.75, ice: true, up: 17, n: 6, step: 1.0, paint: row, hop: rowHop }));
            const dug = [0.45, 0.62].map(q => bank(A(q), 2.8, -4.7, holes, { n: 0, hop: holeHop }).x + 1.9), inn = [warm(A(0.535)).x], ring = A(0.775);
            add(float({ x: ring, z: -5.5, ice: true, n: 6, step: 1.05, last: true, go: s => (s.px - ring) * 0.3, paint: row, hop: rowHop }));
            const fishing = [A(0.215), A(0.69), A(0.905)]; fishing.forEach((x, k) => add(angler(x, [0, 1, 3][k])));
            // THE ICE, and who lives on it. Lanterns and reeds stand out on the ice here, behind him
            add(skates(B(0.04), ramp)); for (const q of [0.13, 0.5]) add(float({ x: B(q), z: -6.6, paint: stillIce('m_boat') }));
            for (const q of [0.23, 0.64]) { add(float({ x: B(q), z: -6.2, paint: pier(3) })); for (const d of [-1.7, 5.6]) add(float({ x: B(q) + d, z: -6.1, ice: true, paint: reeds })); }
            for (let x = B(0.07), k = 0; x < ramp - 8; x += 19 + k * 7 % 11, k++) add(float({ x, z: -4.9 - k % 3 * 0.8, paint: stillIce('m_trace') }));
            for (let q = 0.18, k = 0; q < 0.9; q += [0.09, 0.05, 0.15][k % 3], k++) add(float({ x: B(q), z: -6.35, ice: true, beat: 0.02 + k % 3 * 0.09, paint: lantern }));
            // THE FAR SHORE: people live here
            out.push(...rocket(c, s, ramp)); inn.push(warm(C(0.365)).x);
            const LAND = { prints: [still('m_prints'), -4.9, 1.6], sledge: [still('m_sledge'), -5.2, 1.3], wood: [bright('m_wood'), -5.7, 1.4], hung: [hung, -5, 0.8], man: [snowPenguin, -5.3, 1.1] };
            for (const [kind, q] of [['prints', 0.015], ['sledge', 0.032], ['man', 0.05], ['hung', 0.085], ['wood', 0.335], ['hung', 0.395], ['prints', 0.41], ['prints', 0.625], ['man', 0.645], ['wood', 0.67], ['sledge', 0.7], ['prints', 0.72], ['hung', 0.75], ['man', 0.8], ['wood', 0.86]]) { const w = LAND[kind]; bank(C(q), w[2], w[1], w[0], { beat: 0.05 }); }
            bank(L - 25, 1.4, -5.6, bright('m_sign')); bank(L - 16, 2.4, -4.4, row, { n: 4, step: 1.05, alone: true, hop: rowHop });
            // Lanterns in twos and threes along the shore, reeds in bunches, and a few small ones on our side. Nothing grows in front of a penguin
            const busy = x => Math.abs(x - queue - 4) < 6 || x > jetty - 2 && x < jetty + 8 || x > ring - 8 && x < ring + 11 || fishing.some(q => Math.abs(x - q - 0.7) < 2.4) || dug.some(q => Math.abs(x - q) < 3.4) || inn.some(q => Math.abs(x - q) < 2.6), lamps = [];
            for (let x = 9.5, k = 0; x < L - 4; x += [7, 24, 6, 6, 27][k % 5], k++) if (clear(c, x, 0.4) && !busy(x) && (x < two || x > ramp + 14)) { lamps.push(x); add({ x, z: x < two ? -4.42 : -4.6, beat: 0.02 + k % 3 * 0.09, draw: lantern }); }
            for (let x = 12, k = 0; x < L - 8; x += [1.7, 9, 1.4, 1.5, 14][k % 5], k++) if (clear(c, x, 0.5) && !busy(x) && !lamps.some(q => Math.abs(q - x) < 1.4) && bays.some((b, i) => i !== 2 && x > b[0] + 1 && x < b[1] - 1)) add({ x, z: x < two ? -4.5 : -4.62, draw: reeds });
            for (let x = 24, k = 0; x < L - 20; x += [1.6, 46, 57, 38][k % 4], k++) if (clear(c, x, 0.6)) add({ x, z: 5.1 + k % 2 * 0.4, near: true, draw: still(k % 4 === 1 || k % 4 === 3 ? 'm_tuft1' : 'm_tuft2') });
            onIce.sort((a, b) => a.z - b.z);
            return out;
        },
    };
})(typeof self !== 'undefined' ? self : this);
