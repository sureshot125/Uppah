// What stands along each hill, and looks up when you come by: the dog, the cows, the moose, the sleeping giant.
// Looks and sounds only. Nothing here touches the race, and a level without places is still a level.
//
// The pictures are art/places/*.png, packed into places_art.js by pack_places.py. What stands where, and
// what it does, is in places_12.js, places_34.js and places_56.js, two levels each:
//
//   SnowPlaces.LEVELS[1] = {
//       cabins: [[24, 0.1]],       // metres and a seed for the lamps in the windows. Left out: the usual three
//       pals: 'penguin',           // who hops along the way: 'penguin', 'fox', 'both' or false. Left out: both
//       build(c, k) { return [ place, place ... ]; },       // once a race. c: the course
//       sky(s) {}, back(s) {},     // every frame: behind the mountains, and between the far firs and the hill
//   };
//
// A place: { x, z,               // metres down the hill; and across it: -4.4 is just behind the track, -7 well back
//            wide,               // metres of bank it needs: no tree grows in front of it
//            draw(s, o),         // every frame it is in the picture
//            hop(s, o),          // its turn, when the player comes by: a sound, a new number. Left out: it only stands there (see below)
//            rank, lasts,        // whose turn it is when there are several: the highest rank, 1 if it says nothing. And how many seconds it takes, 1.6
//            from, to,           // for something that moves: it is drawn while the player is between these, wherever it is
//            again,              // and as it is there for long, its turn comes round again after so many seconds: 7, or 3.6 for one that draws nothing itself
//            near: true,         // in front of the riders. Keep it low: it must never hide anybody
//            loop: true }        // past the line: it comes round again with the winner's lap
//
// s, the same object every frame:
//   ctx t W H calm L u           the picture, seconds, its size, less movement wanted, the light and how late it is (0 noon .. 1 night)
//   c px py race me              the course; the player's place; the race; the player
//   up n                         in draw() and hop(): seconds since this one's own turn began (99: not yet). And how many turns there have been on the hill
//   mine(secs)                   somebody who travels along, or begins by himself, says so from his draw(): for so long it is nobody else's turn
//   since(type)                  seconds since that last happened to him (rules.js names the events; 'uppah' is one), 99 if never
//   X(x, z) Y(x, z, high)        where that is in the picture, on the bank, so many metres up
//   on(x, z, high)               the same for the snow of the track itself: { x, y }
//   horizon                      where the hills begin, already moved with the camera
//   far(speed)                   how many pixels to the left something that far off has gone: speed 1.4 mountains, 5 the far firs
//   put(name, x, y, o)           a picture with its foot at x, y. o: { flip, alpha, lit: true for lamps and windows, high: rows of it to show, from the top }
//   size(name)                   { w, h, ax, ay }
//   rect(x, y, w, h, colour) disc(x, y, r, colour, alpha) say(text, x, y)
//   note(freq, at, secs, vol, type, to, soft) whoosh(from, to, secs, vol, at, soft)       in hop() and heard(), or once when something begins by itself
//                                at: 0.2 or more, or his own uppah drowns it. to: where it glides, or a list. soft: a voice, that swells up so
//                                many seconds and keeps on; without it, it is struck. vol: 0.05 is plenty (a whoosh: 0.2). A phone plays nothing below 400
//   wave(o, secs)                0 .. 1 .. 0 over so many seconds from the beginning of its turn; o.beat puts it off a little
//   clamp lerp smooth rng INK
//
// ONE AT A TIME. The hill doesn't jump because you do: an uppah is answered by the player's own figure and by nothing beside the track. Whoever has
// a hop() lives his quiet life and gets one turn as you come by, set off by your coming near. While he has it, and a moment longer, nobody else gets
// one; who is past by then has missed it, and stands still. In an upright picture he is soon gone, and then his turn is over sooner; and who goes along with you waits there when somebody else is about to come. The word comes from the days when all of them did hop: whatever stands on the ground
// stays there now. turns() below sees to it, for all six hills; sky() and back() are given up: 99, so nothing far away answers either.
(function (root) {
    'use strict';
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t);
    const INK = '#1c1018', LEVELS = {}, STEPS = 8;
    let px = null, wide = 0;
    const kept = new Map(), shades = new Map(), art = () => root.SnowPlaceArt, FEW = 2;
    let painted = 0, when = -1, free = false;

    // The other files of the hills, in the order in which they run. They are about half of all there is to fetch, and the first page needs none of them. So they aren't in index.html:
    // they are asked for from here, when the riders are in, all at once. One that can't be had is left out, as if it had never been there.
    const FILES = ['places_art.js', 'places_ginger.js', 'places_12.js', 'places_34.js', 'places_56.js', 'places_elves.js', 'places_people.js', 'places_dogs.js'];
    const bring = src => new Promise(ok => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = s.onerror = () => ok(); document.head.append(s); });
    let here = null;

    function load() { // when it is all there. No pictures is no trouble: then only what is drawn by hand shows
        return here.then(() => new Promise(ok => {
            if (!art() || !art().sheet) { ok(); return; }
            const im = new Image();
            im.onload = () => {
                const c = document.createElement('canvas'); c.width = wide = im.width; c.height = im.height;
                const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
                px = new Uint32Array(x.getImageData(0, 0, im.width, im.height).data.buffer); ok();
            };
            im.onerror = () => ok(); im.src = art().sheet;
        }));
    }
    // One picture on a canvas of its own, in the light of the hour. When it gets darker everything in sight wants
    // painting again: a few a frame do it, and the others wear the last shade a moment longer.
    function pic(name, L, lit, flip, now) {
        const f = art() && art().pics[name]; if (!f || !px) return null;
        const dark = lit ? 0 : Math.round(clamp((L.u - 0.4) / 0.6, 0, 1) * STEPS), key = name + (lit ? 'l' : '') + (flip ? '|f' : '|'), old = kept.get(key); if (now !== when) { when = now; painted = free ? -1e9 : 0; free = false; }
        if (old && (shades.get(key) === dark || painted >= FEW)) return old;
        painted++;
        const [x0, y0, w, h, ax, ay] = f, c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'), im = g.createImageData(w, h), o = new Uint32Array(im.data.buffer), night = [44, 58, 134], k = dark / STEPS * 0.52;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const v = px[(y0 + y) * wide + x0 + (flip ? w - 1 - x : x)]; if (v >>> 24 < 128) continue;
            const r = v & 255, gr = v >> 8 & 255, b = v >> 16 & 255;
            o[y * w + x] = k ? (255 << 24 | lerp(b, night[2], k) << 16 | lerp(gr, night[1], k) << 8 | lerp(r, night[0], k)) >>> 0 : v;
        }
        g.putImageData(im, 0, 0);
        const a = { c, w, h, ax: flip ? w - 1 - ax : ax, ay }; kept.set(key, a); shades.set(key, dark);
        return a;
    }

    // 5 x 7 letters, for the little words
    const FONT = { A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01110100011000010111100011000101110', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111', '!': '00100001000010000100001000000000100', '?': '01110100010000100110001000000000100', '.': '00000000000000000000000000000000100' };
    function kit(host) { // host: what game.js lends: ctx, scrX, scrY, bankTop and so on
        const s = Object.assign({ INK, clamp, lerp, smooth, up: 99, n: 0 }, host);
        const rect = s.rect = (x, y, w, h, col) => { s.ctx.fillStyle = col; s.ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
        s.disc = (x, y, r, col, alpha) => { s.ctx.globalAlpha = alpha === undefined ? 1 : alpha; s.ctx.fillStyle = col; for (let q = -r; q <= r; q++) { const w = Math.round(Math.sqrt((r + 0.4) * (r + 0.4) - q * q)); s.ctx.fillRect((x | 0) - w, (y | 0) + q, w * 2 + 1, 1); } s.ctx.globalAlpha = 1; };
        s.put = (name, x, y, o) => {
            const a = pic(name, s.L, o && o.lit, o && o.flip, s.t); if (!a) return null; if (x - a.ax < s.W && x - a.ax + a.w > 0) drawn++;
            const h = o && o.high !== undefined ? Math.round(clamp(o.high, 0, a.h)) : a.h; if (!h) return a;
            if (o && o.alpha !== undefined) s.ctx.globalAlpha = o.alpha;
            s.ctx.drawImage(a.c, 0, 0, a.w, h, Math.round(x) - a.ax, Math.round(y) - a.ay, a.w, h); s.ctx.globalAlpha = 1;
            return a;
        };
        s.size = name => { const f = art() && art().pics[name]; return f ? { w: f[2], h: f[3], ax: f[4], ay: f[5] } : { w: 0, h: 0, ax: 0, ay: 0 }; };
        s.say = (text, x, y) => { // a word in a small white balloon, its tail at x, y
            const w = text.length * 6 + 7, X = Math.round(x - w * 0.35), Y = Math.round(y) - 20;
            rect(X + 1, Y - 1, w - 2, 17, INK); rect(X - 1, Y + 1, w + 2, 13, INK); rect(X, Y, w, 15, INK); rect(X + 1, Y + 1, w - 2, 13, '#fff');
            rect(Math.round(x) - 3, Y + 14, 6, 2, '#fff'); rect(Math.round(x) - 2, Y + 16, 5, 2, INK); rect(Math.round(x) - 2, Y + 15, 4, 2, '#fff');
            [...text].forEach((l, i) => { const m = FONT[l]; if (m) for (let q = 0; q < 35; q++) if (m[q] === '1') rect(X + 4 + i * 6 + q % 5, Y + 4 + (q / 5 | 0), 1, 1, '#e8332f'); });
        };
        s.mine = secs => { busy = Math.max(busy, now + secs); };
        s.wave = (o, secs) => { const t = (s.up - (o && o.beat || 0)) / secs; return t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0; };
        return s;
    }

    // ── one at a time ──
    const LASTS = 1.6, REST = 1.2, STEP = 1 / 60; let spots = null, now = 0, busy = 0, count = 0, drawn = 0, last = null, till = 0;
    // Once a tick. all: everything that stands there; inView(o): is it in the picture
    function turns(s, all, inView) {
        if (all !== spots) { spots = all; now = busy = count = 0; last = null; } now += STEP; const slim = s.W < s.H;
        if (slim && last && busy === till && s.X(last.x, last.z) < -(last.half || (last.wide || 2) * 20)) { busy = Math.min(busy, now + REST * 0.6); last = null; }
        const x0 = s.X(s.px, 0), a = x0 + (s.W - x0) * 0.05, b = x0 + (s.W - x0) * (slim ? 0.86 : 0.72); let best = null, rank = -1, near = 1e9;
        for (const o of all) {
            if (!o.hop || o.draw && !inView(o)) continue;
            if (o.from !== undefined) { // it goes along with you. One that draws nothing keeps time for something far away, and that is in nobody's way
                const pace = o.again || (o.shown ? 7 : 3.6); if (o.met !== undefined && now - o.met < pace || o.shown && now < busy) continue;
                if (!o.shown) { turn(s, o); continue; } if (slim && o.met !== undefined && all.some(q => q.hop && !q.near && q.from === undefined && q.met === undefined && q.x > s.px && q.x < s.px + 34)) continue; if ((o.rank || 1) > rank) { best = o; rank = o.rank || 1; near = 0; } continue;
            }
            if (o.met !== undefined || !o.shown) continue; const X = s.X(o.x, o.z), r = o.near ? 0 : o.rank || 1; if (X < a || X > s.W) continue;
            const d = X > b ? 1e6 : X; if (r > rank || r === rank && d < near) { best = o; rank = r; near = d; }      // the best one in the picture; and if he isn't near enough yet, the others wait for him
        }
        if (best && near < 1e6 && now >= busy) { turn(s, best); till = busy = Math.max(busy, now + (best.lasts || LASTS) + REST); last = best.from === undefined ? best : null; }
    }
    function turn(s, o) { o.met = now; s.up = 0; s.n = ++count; try { o.hop(s, o); } finally { s.up = 99; } }
    // Every frame, instead of o.draw(s, o): each of them has a clock of its own
    function show(s, o) { s.up = o.met === undefined ? 99 : now - o.met; s.n = count; drawn = 0; o.draw(s, o); o.shown = drawn > 0; s.up = 99; }
    root.SnowPlaces = { LEVELS, load, kit, turns, show, ready: () => !!px, fresh: () => { free = true; } };      // fresh: the first picture of a race is in its own light at once, however many that takes
    here = Promise.all(FILES.map(bring));
})(typeof self !== 'undefined' ? self : this);
