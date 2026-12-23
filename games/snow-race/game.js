// The Great Snow Race: drawing, sound and input. The race itself lives in rules.js; nothing in
// here can change a result. The family are sprites (art/riders), the snowman and cabin are cut from the owner's mockups (make_art.py);
// everything else is painted per pixel at run time so the light can change through a race.
(function () {
    'use strict';
    const S = window.SnowRules, ART = window.SnowArt, RIG = window.SnowSprites;
    const { clamp, lerp, smooth, DT, STEP, HILLS } = S;

    // ── options (the "Try it" panel) ─────────────────────────────────────────────────────────
    const store = {
        get(k, d) { try { const v = JSON.parse(localStorage.getItem('uppah.snowrace.' + k)); return v === null ? d : v; } catch (e) { return d; } },
        set(k, v) { try { localStorage.setItem('uppah.snowrace.' + k, JSON.stringify(v)); } catch (e) {} },
    };
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const opt = Object.assign({ game: 'now', camera: calm ? 'fixed' : 'moving', light: 'sunset', drive: 'you', wait: true, hand: 'first', slow: false, mute: false }, store.get('options2', {}), { drive: 'you' });     // 2: the rule changed, so old choices and times don't carry over. The AI never drives on your next visit
    const saveOpt = () => store.set('options2', opt);
    // Which game: today's ('now'), or one of the two on trial (rules.js, TRIALS). index.html?game=a opens on A.
    const asked = /[?&]game=(now|a|b)\b/.exec(location.search); if (asked) opt.game = asked[1];
    if (opt.game !== 'now' && !S.TRIALS[opt.game]) opt.game = 'now';
    const trial = () => opt.game !== 'now', hills = () => trial() ? [S.TRIALS[opt.game]] : HILLS, other = () => opt.game === 'a' ? 'b' : 'a';
    const HOW = { now: 'TAP TO UPPAH! HOLD TO FLY.', a: 'UPPAH OVER THE SNOW HEAPS!\nHOLD ON FOR THE LONG ONES.', b: 'HOLD ON DOWN THE HILL.\nLET GO ON THE WAY UP: UPPAH!' };

    // ── canvas: a low-resolution picture scaled by whole device pixels ───────────────────────
    const view = document.getElementById('view'), ctx = view.getContext('2d');
    let W = 640, H = 300, terC, terX, terI, ter, shC, shX, shI, sh;
    const buffer = () => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d'), i = x.createImageData(W, H);
        return [c, x, i, new Uint32Array(i.data.buffer)];
    };
    function resize() {
        const dpr = window.devicePixelRatio || 1;
        const w = Math.max(200, window.innerWidth) * dpr, h = Math.max(150, window.innerHeight) * dpr;
        // about 300 art pixels tall in landscape; in portrait keep at least 380 across
        const k = Math.max(1, Math.round(Math.min(h / 300, w / 380)));
        W = Math.ceil(w / k); H = Math.ceil(h / k);
        view.width = W; view.height = H;
        view.style.width = W * k / dpr + 'px'; view.style.height = H * k / dpr + 'px';
        [terC, terX, terI, ter] = buffer();
        [shC, shX, shI, sh] = buffer();
        bg.key = '';
        ctx.imageSmoothingEnabled = false;
    }

    // ── colour: four light keys, blended by how far down the hill Ansel is ───────────────────
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const KEYS = {
        //          late afternoon  golden hour  sunset     blue hour
        sky0:      ['#5e9fec', '#7c93e2', '#5a55ae', '#131a46'],
        sky1:      ['#a8ccf7', '#e9b3cd', '#dd7fae', '#2c3a80'],
        sky2:      ['#ffdcc0', '#ffc79c', '#ffac84', '#6a6bb4'],
        sun:       ['#fff6d8', '#ffe9b0', '#ffd07a', '#ffd07a'],
        mtDark:    ['#6d90d8', '#6f82cf', '#5c5eb0', '#27336f'],
        mtLit:     ['#f3efff', '#ffd9cc', '#ff9f9c', '#5c6cb4'],
        haze:      ['#9dbcf0', '#b7a6e0', '#9474c0', '#34427f'],
        fir0:      ['#3f6f9a', '#46618f', '#3d3f78', '#1b2552'],
        fir1:      ['#2a5878', '#2f4d74', '#2b3264', '#141c44'],
        pineD:     ['#123a50', '#143249', '#141f42', '#0b1230'],
        pineM:     ['#1f5f66', '#26555f', '#23405f', '#14234a'],
        pineL:     ['#2f8076', '#44746c', '#3b5673', '#1d3560'],
        pineSnow:  ['#ffffff', '#ffeee4', '#f7cdd8', '#8f9fe0'],
        pineShade: ['#b9caf6', '#bdb8ea', '#9a92d2', '#5767b4'],
        hi:        ['#ffffff', '#fff9f2', '#fff0f4', '#e4eaff'],
        mid:       ['#eaf0ff', '#f1ebfb', '#e2d9f7', '#bcc8f7'],
        lo:        ['#cfdbfb', '#d1cff5', '#b7b4ea', '#8e9ee4'],
        deep:      ['#9fb6ee', '#9b9fe2', '#8085d0', '#5468bc'],
        wall:      ['#7f9ae0', '#7c84d2', '#6167ba', '#3b4c9c'],
        bankHi:    ['#e6edff', '#e9e2f8', '#d0c6ee', '#97a6e6'],
        bankLo:    ['#c3d1f8', '#c3c2f0', '#a5a2de', '#7283cf'],
        iceHi:     ['#e2fdff', '#dffaff', '#cdf4ff', '#b4f2ff'],
        iceMid:    ['#6ed0f5', '#66c6ef', '#58b8ea', '#43aae4'],
        iceLo:     ['#35a3e2', '#3297da', '#2c86cf', '#2479c4'],
        powHi:     ['#ffffff', '#fffdf6', '#fff5f2', '#eef0ff'],
        powLo:     ['#b3c4f4', '#b9b7ee', '#9f9be0', '#7486d6'],
        shadow:    ['#6f8ad6', '#6b74c8', '#5358ac', '#2c3a86'],
    };
    const NAMES = Object.keys(KEYS), KEY_RGB = {};
    NAMES.forEach(n => { KEY_RGB[n] = KEYS[n].map(hex); });
    const pack = c => (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0;
    const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
    const LIGHT_STEPS = 36, lightCache = new Map();
    function lightAt(u) { // u: 0 afternoon .. 1 blue hour, in LIGHT_STEPS steps so painted layers can be cached
        const i = Math.round(clamp(u, 0, 1) * LIGHT_STEPS);
        if (!lightCache.has(i)) {
            // the four keys sit at 0, 0.42, 0.7 and 1 of the light
            const at = [0, 0.42, 0.72, 1], t = i / LIGHT_STEPS;
            let k = 0; while (k < 2 && t > at[k + 1]) k++;
            const f = clamp((t - at[k]) / (at[k + 1] - at[k]), 0, 1), L = { i, u: t, rgb: {}, px: {}, css: {} };
            NAMES.forEach(n => {
                const a = KEY_RGB[n][k], b = KEY_RGB[n][k + 1], c = a.map((v, j) => Math.round(lerp(v, b[j], f)));
                L.rgb[n] = c; L.px[n] = pack(c); L.css[n] = css(c);
            });
            lightCache.set(i, L);
        }
        return lightCache.get(i);
    }
    // The scenery never changes shape, only colour. So each layer is worked out once with colour
    // NUMBERS in place of colours, and a new light only looks the numbers up again.
    const NUM = {}, OWN = NAMES.length + 1; NAMES.forEach((n, i) => { NUM[n] = i + 1; });     // OWN, OWN + 1..: a layer's own mixes
    function tint(c, map, L, own) {
        const lut = new Uint32Array(OWN + 4); NAMES.forEach((n, i) => { lut[i + 1] = L.px[n]; }); (own || []).forEach((v, i) => { lut[OWN + i] = v; });
        if (!c.pen) { c.pen = c.getContext('2d'); c.im = c.pen.createImageData(c.width, c.height); c.out = new Uint32Array(c.im.data.buffer); }
        for (let i = 0, o = c.out; i < o.length; i++) o[i] = lut[map[i]];
        c.pen.putImageData(c.im, 0, 0);
        return c;
    }
    const lightCurve = c => x => clamp(x / (c.length * 0.97), 0, 1);

    // ── noise ────────────────────────────────────────────────────────────────────────────────
    const TX = 512, TZ = 64, streak = new Uint8Array(TX * TZ), speck = new Uint8Array(TX * TZ);
    (() => { // streaks run along the direction of travel, like the tracks in the mockups
        const R = S.rng(7), wrap = (v, n) => ((v % n) + n) % n;
        const lat = Array.from({ length: 32 * TZ }, () => R());
        for (let z = 0; z < TZ; z++) for (let x = 0; x < TX; x++) {
            const f = x / 16, i = Math.floor(f), t = smooth(f - i);
            const v = lerp(lat[z * 32 + wrap(i, 32)], lat[z * 32 + wrap(i + 1, 32)], t);
            streak[z * TX + x] = Math.min(255, (v * 0.86 + R() * 0.14) * 255);
            speck[z * TX + x] = R() * 255;
        }
    })();
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

    // ── riders: whole drawn pictures (sprites.js), or for the snowman the bones in rig.js ─────
    const HEAD = [88, 0, 122, 112];                         // the snowman's, on the sheet
    let sheet = null, rig = null;
    function loadArt() {
        return new Promise((ok, no) => {
            const im = new Image();
            im.onload = () => {
                const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
                const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
                sheet = { im, w: im.width, h: im.height, px: new Uint32Array(x.getImageData(0, 0, im.width, im.height).data.buffer) };
                try { rig = RIG.load(sheet, ART.boxes); rig.ready.then(ok, no); } catch (e) { no(e); }
            };
            im.onerror = no; im.src = ART.sheet;
        });
    }
    // What the body should be doing right now.
    function mood(r) {
        const v = r.air ? r.vx : r.v, wings = G.race.c.play === 'wings';
        r.fast = wings ? r.held && !r.air : v > (r.fast ? 8.8 : 9.8);                  // chin down when he is really moving; in game B, whenever the finger is down
        const w = { pose: r.fast ? 'heavy' : 'light', speed: v, wag: 0, fall: r.air ? clamp(-r.vy * 4, 16, 30) : 0, ouch: r.puffT > 0.2 };       // scarf and hair trail behind, never under him like a third leg
        if (r.air) { // arms up for the uppah, wide while you hang on, swept back once you let go
            w.pose = wings && r.held ? 'dive' : r.vy > 1.5 || r.airT < 0.2 ? 'uppah' : r.held || wings ? 'soar' : 'dive';
            w.tilt = Math.atan2(r.vy, r.vx) * 57.3 * (r.vy > 0 ? 0.6 : 0.8);
        } else {
            w.tilt = Math.atan(S.slopeAt(G.race.c, r.route, r.x)) * 57.3 * 0.95;
            if (r.flopT > 0) w.pose = 'flop';
            else if (r.landT < 0.17 && r.hit > 1.2) w.pose = 'land';
            else if (r.wave || r.wavT > 0) { w.pose = 'wave'; w.tilt *= 0.35; }         // propped up to look back, even on a steep bit
            else if (r.done) w.pose = (r.cheer === 1 ? G.finishT < 10 || G.finishT % 7 < 3 : r.cheer && G.finishT < 2) ? 'cheer' : 'light';   // the winner can't stop; second gets one cheer
            else if (r.slow || r.deep) w.paddle = w.wag = 1;
            else if (!r.fast) { w.wag = 0.35; if (chased(r)) w.pose = 'peek'; }
        }
        return w;
    }

    // Somebody right behind him and gaining? A quick look over his shoulder, every few seconds at most.
    function chased(r) {
        if (G.mode === 'done' || r.done) return false;
        if (G.t < (r.peekEnd || 0)) return true;
        if (G.t < (r.peekAt || 0) || !G.race.riders.some(o => o !== r && r.x - o.x > 1.5 && r.x - o.x < 5 && (o.air ? o.vx : o.v) > r.v + 0.2)) return false;
        r.peekEnd = G.t + 0.55; r.peekAt = G.t + 4;
        return true;
    }

    // ── painted scenery ──────────────────────────────────────────────────────────────────────
    const pines = new Map(), budget = { n: 0, all: false };   // repaints allowed this frame
    function pine(L, size, kind) { // a layered fir with snow on every tier
        const key = size * 10 + kind, old = pines.get(key);
        if (old && (old.light === L.i || !(budget.all || budget.n-- > 0))) return old;
        const own = [pack(L.rgb.pineD.map((v, i) => Math.round(lerp(v, [122, 74, 48][i], 0.62))))];      // bark
        if (old) { tint(old, old.map, L, own); old.light = L.i; return old; }
        const [w, h, tiers] = [null, [38, 62, 5], [54, 92, 6]][size];
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const o = c.map = new Uint8Array(w * h), bark = OWN;
        const R = S.rng(kind * 91 + size * 17 + 3), P = NUM, cx = w / 2, trunk = Math.round(h * 0.1);
        for (let y = h - trunk - 2; y < h; y++) for (let q = -Math.ceil(w / 22); q <= w / 22; q++) o[y * w + (cx + q | 0)] = bark;
        for (let t = tiers - 1; t >= 0; t--) {
            const y0 = Math.round((h - trunk) * (t * 0.86) / tiers), y1 = Math.round((h - trunk) * (t + 1.12) / tiers);
            const half = (w / 2 - 1) * (0.26 + 0.74 * (t + 1) / tiers);
            const jag = Array.from({ length: w }, () => R());
            for (let y = y0; y < Math.min(y1, h - 1); y++) {
                const f = (y - y0 + 1) / (y1 - y0), hw = half * Math.pow(f, 0.8);
                for (let q = 0; q < w; q++) {
                    const d = Math.abs(q + 0.5 - cx);
                    if (d > hw - jag[q] * 2 * f) continue;
                    if (f > 0.8 && jag[q] > 0.62) continue;                 // ragged hem
                    const snowLine = 0.34 + jag[q] * 0.3 + (d / half) * 0.36;
                    let col;
                    if (f < snowLine && t < tiers) col = q > cx + jag[q] * 4 ? P.pineShade : P.pineSnow;
                    else col = f > 0.86 || q > cx + half * 0.35 ? P.pineD : jag[(q * 7 + y) % w] > 0.72 ? P.pineL : P.pineM;
                    o[y * w + q] = col;
                }
            }
        }
        tint(c, o, L, own);
        c.light = L.i;
        pines.set(key, c);
        return c;
    }

    // sky, mountains and far forest, repainted only when the light moves a step
    const bg = { key: '', sky: null, far: null, near: null, todo: [] };
    const STRIP = 1024;
    const ridge = (() => {
        const R = S.rng(21), pk = Array.from({ length: 11 }, (_, i) => ({ x: (i + 0.2 + 0.6 * R()) * STRIP / 11, h: 42 + 34 * R(), w: 62 + 46 * R() }));
        const jit = Array.from({ length: STRIP }, () => R());
        return Array.from({ length: STRIP }, (_, x) => {
            let best = 0, side = 0;
            for (const p of pk) for (const o of [-STRIP, 0, STRIP]) {
                const d = x - p.x - o, v = p.h * (1 - Math.abs(d) / p.w) + Math.sin((x + o) / 5 + p.x) * 1.6;
                if (v > best) { best = v; side = d; }
            }
            return { h: best + jit[x] * 1.6, lit: side };
        });
    })();
    function paintBackground(L) {
        const key = L.i + '|' + W + '|' + H;
        if (bg.key !== key) { bg.todo = [paintSky, paintFar, paintNear]; if (!bg.key) budget.all = true; bg.key = key; bg.horizon = Math.round(H * 0.46); }
        while (bg.todo.length && (budget.all || budget.n-- > 0)) bg.todo.shift()(L);
    }
    const strip = h => { const c = document.createElement('canvas'); c.width = STRIP; c.height = h; c.map = new Uint8Array(STRIP * h); return c; };
    function paintSky(L) {
        const horizon = bg.horizon, C = L.rgb;
        // sky: three stops, stepped and dithered
        const sky = document.createElement('canvas'); sky.width = W; sky.height = H;
        const sx = sky.getContext('2d'), im = sx.createImageData(W, H), o = new Uint32Array(im.data.buffer);
        const bands = 22, tone = Array.from({ length: bands + 1 }, (_, i) => {
            const t = i / bands, a = t < 0.55 ? C.sky0 : C.sky1, b = t < 0.55 ? C.sky1 : C.sky2, f = t < 0.55 ? t / 0.55 : (t - 0.55) / 0.45;
            return pack(a.map((v, j) => Math.round(lerp(v, b[j], f))));
        });
        for (let y = 0; y < H; y++) {
            const v = clamp(y / horizon, 0, 1) * bands, i = Math.floor(v), f = v - i, four = [0, 1, 2, 3].map(x => tone[Math.min(bands, i + (f * 16 > BAYER[(y & 3) * 4 + x] ? 1 : 0))]);
            for (let x = 0, q = y * W; x < W; x++) o[q + x] = four[x & 3];
        }
        sx.putImageData(im, 0, 0);
        // the first stars
        const R = S.rng(5), starry = clamp((L.u - 0.74) / 0.26, 0, 1);
        for (let i = 0; i < 70; i++) {
            const x = R() * W | 0, y = R() * horizon * 0.62 | 0, when = R();
            if (when > starry) continue;
            sx.fillStyle = when < 0.15 ? '#ffffff' : '#c9d4ff';
            sx.fillRect(x, y, 1, 1);
            if (when < 0.05) { sx.fillRect(x - 1, y, 3, 1); sx.fillRect(x, y - 1, 1, 3); }
        }
        // the sun slides down behind the ridge, well right of the riders
        const sunY = horizon * lerp(0.45, 1.05, clamp(L.u / 0.72, 0, 1)), sunX = W * 0.78;
        if (L.u < 0.76) for (const [r, al] of [[21, 0.16], [15, 0.28], [10, 1]]) {
            sx.globalAlpha = al; sx.fillStyle = L.css.sun;
            for (let y = -r; y <= r; y++) { const hw = Math.sqrt(r * r - y * y) | 0; sx.fillRect(Math.round(sunX) - hw, Math.round(sunY) + y, hw * 2 + 1, 1); }
        }
        sx.globalAlpha = 1;
        // thin clouds
        const R2 = S.rng(33);
        for (let i = 0; i < 7; i++) {
            const x = R2() * W, y = horizon * (0.12 + 0.5 * R2()), w = 30 + 60 * R2();
            sx.fillStyle = i % 2 ? L.css.sky2 : L.css.mtLit; sx.globalAlpha = 0.55 - 0.3 * L.u;
            for (let k = 0; k < 4; k++) sx.fillRect(Math.round(x + k * 7 - R2() * 8), Math.round(y + k), Math.round(w * (1 - k * 0.2)), 1);
        }
        sx.globalAlpha = 1;
        bg.sky = sky;
    }
    function paintFar(L) { // mountains
        const own = [pack(L.rgb.haze.map((v, j) => Math.round(lerp(v, L.rgb.mtDark[j], 0.4))))];
        if (bg.far) { tint(bg.far, bg.far.map, L, own); return; }
        const P = NUM, fc = strip(150), fo = fc.map, hazeAt = OWN;
        for (let x = 0; x < STRIP; x++) {
            const r = ridge[x], top = 80 - Math.round(r.h);
            for (let y = top; y < 150; y++) {
                const d = y - top, n = speck[(y % TZ) * TX + (x % TX)] / 255, wob = Math.sin(y * 0.55 + x * 0.12) * 5;
                const lit = r.lit + wob + (n - 0.5) * 6 > -r.h * 0.12, up = r.h - d, line = 30 + Math.sin(x * 0.35) * 4 + Math.sin(x * 0.11) * 5 + n * 7;
                let col = up > line ? (lit || d < 2 ? P.mtLit : P.mtDark) : n > 0.2 + (line - up) / 26 ? P.mtDark : hazeAt;
                if (up > line && lit && Math.sin(x * 0.8 + y * 0.5) + n > 1.35) col = P.mtDark;
                fo[y * STRIP + x] = col;
            }
        }
        bg.far = tint(fc, fo, L, own);
    }
    function paintNear(L) { // two bands of distant firs, lighter behind
        const mix = (a, b, f) => pack(L.rgb[a].map((v, j) => Math.round(lerp(v, L.rgb[b][j], f)))), own = [mix('bankHi', 'haze', 0.3), mix('bankLo', 'haze', 0.4)];
        bg.floor = css(L.rgb.bankLo.map((v, j) => Math.round(lerp(v, L.rgb.haze[j], 0.4))));
        if (bg.near) { tint(bg.near, bg.near.map, L, own); return; }
        const P = NUM, nc = strip(170), no = nc.map;
        const R3 = S.rng(12), band = (base, hmin, hmax, step, col, snow) => {
            for (let x = 0; x < STRIP; x += step * (0.6 + R3() * 0.8)) {
                const h = lerp(hmin, hmax, R3()), cx = Math.round(x), y0 = Math.round(base + Math.sin(x / 60) * 4 - h);
                for (let y = 0; y < 170 - y0; y++) {
                    const hw = y < h ? (y / h) * h * 0.3 * (0.72 + 0.28 * ((y % 6) / 6)) : h * 0.3;
                    for (let q = -Math.floor(hw); q <= hw; q++) no[(y0 + y) * STRIP + ((cx + q) % STRIP + STRIP) % STRIP] = snow && y % 6 < 2 && q < 1 && y < h ? P.pineShade : col;
                }
            }
        };
        band(58, 14, 24, 8, P.fir0, false);
        band(84, 20, 36, 11, P.fir1, true);
        // the valley floor below them: snow, a little hazy
        const hi = OWN, lo = OWN + 1;
        for (let x = 0; x < STRIP; x++) {
            const a = x / STRIP * Math.PI * 2, y0 = Math.round(90 + Math.sin(a * 5) * 4 + Math.sin(a * 13 + 1) * 1.5);
            for (let y = y0; y < 170; y++) no[y * STRIP + x] = y < y0 + 2 || streak[((y * 2 & 63) << 9) + (x & 511)] > 105 + (y - y0) * 1.6 ? hi : lo;
        }
        band(112, 7, 13, 34, P.fir1, true);
        for (let x = 0; x < STRIP; x++) for (let y = 114; y < 170; y++) if (no[y * STRIP + x] === P.fir1 || no[y * STRIP + x] === P.pineShade) no[y * STRIP + x] = lo;
        bg.near = tint(nc, no, L, own);
    }

    // ── the camera ───────────────────────────────────────────────────────────────────────────
    // World to screen: x runs right, y up, z toward the viewer.
    // SKEW leans each metre of depth left, so bars and bridges show their width (it is why three
    // level riders stand on a diagonal; the start line, bars and finish share the same lean).
    const PX = 29, SKEW = 0.32, LANE = 2.4;
    const EL = 23 * Math.PI / 180;
    const cam = { x: 0, S: PX, s: Math.sin(EL), c: Math.cos(EL), ax: 0, ay: 0, y: 0 };
    const grade = x => -G.race.T.slope * Math.min(Math.max(x, -20), G.race.c.length + 6);
    function aim(px, py) {
        const shot = G.mode === 'done' ? smooth(G.finishT / 1.8) : 0;      // after the line, ease to a picture of all three
        // In the trials he slides ahead in the picture when he is quick and drops back when he is slow,
        // so gaining and losing show at once and don't wait for a rival to go by.
        const pl = G.race.player, quick = clamp(((pl.air ? pl.vx : pl.v) - 6.8) * (W > H ? 0.032 : 0.02), W > H ? -0.13 : -0.1, 0.13), lag = clamp(G.t - (G.leanT === undefined ? G.t : G.leanT), 0, 0.1); G.leanT = G.t;
        G.lean = !trial() || calm ? 0 : G.jump || G.lean === undefined ? quick : G.lean + (quick - G.lean) * (1 - Math.exp(-lag * 3.2));
        cam.ax = Math.round(W * lerp((W > H ? 0.27 : 0.24) + G.lean, clamp(0.5 - (G.mid || 0) * cam.S / W, 0.24, 0.68), shot));
        cam.ay = Math.round(H * lerp(W > H ? 0.69 : 0.6, W > H ? 0.56 : 0.54, shot));
        cam.x = Math.round(px * cam.S) / cam.S;             // whole art pixels, so nothing shimmers
        // Roll with the hill, about half as much as it does. A hop hardly moves the picture, so you
        // see all of it; a really big flight does, to keep his hat in the frame.
        const r = G.race.player, c = G.race.c, deck = S.onDeck(c, px) && (r.route === 'high' || r.air && py > S.groundY(c, 'high', px) - 0.3);
        const snow = S.groundY(c, deck ? 'high' : 'low', px), up = Math.max(0, py - snow);
        const want = (snow - grade(px)) * (opt.camera === 'moving' ? 0.55 : 0.2) + up * 0.12 + Math.max(0, up - 2.2) * 0.5, k = cam.S * cam.c;
        const dt = clamp(G.t - (G.camT === undefined ? G.t : G.camT), 0, 0.1); G.camT = G.t;
        G.rise = G.jump || G.rise === undefined ? want : G.rise + (want - G.rise) * (1 - Math.exp(-dt * 11));
        cam.y = Math.round((grade(cam.x) + G.rise) * k) / k;
        cam.rx = px; cam.ry = grade(px) + G.rise;           // where it really is, before rounding
    }
    // Riders are placed against the camera's real position. Rounding both to whole pixels made them
    // flicker between two columns, which showed as a judder whenever they slowed down.
    const riderX = (x, z) => cam.ax + Math.round((x - cam.rx) * cam.S) - Math.round(z * SKEW * cam.S);
    const riderY = (y, z) => cam.ay - Math.round((y - cam.ry) * cam.S * cam.c) + Math.round(z * cam.S * cam.s);
    const scrX = (x, z) => Math.round((x - cam.x - z * SKEW) * cam.S) + cam.ax;
    const scrY = (y, z) => Math.round(cam.ay - (y - cam.y) * cam.S * cam.c + z * cam.S * cam.s);

    // ── the hill, painted per pixel, near to far, so rises really hide what is behind them ───
    const TRACK = 3.7, TRACK_FORK = 2.3, LANE_FORK = 1.55, SPLIT = 1.7; // in a fork all six paths must fit
    function layout(c) { // where the track runs sideways: the two forks part and rejoin (looks only)
        const n = c.n, mid = new Float32Array(n), half = new Float32Array(n).fill(TRACK), lane = new Float32Array(n).fill(LANE);
        for (const f of c.forks) for (let i = Math.floor((f.x0 - 1) / STEP); i <= (f.end + 1) / STEP; i++) {
            const x = i * STEP, w = Math.min(smooth((x - f.x0 + 1) / 6.5), smooth((f.end + 1 - x) / 8));
            mid[i] = SPLIT * w; half[i] = lerp(TRACK, TRACK_FORK, w); lane[i] = lerp(LANE, LANE_FORK, w);
        }
        return { mid, half, lane, sun: sunny(c.low, n, G.race.T.slope), deckSun: sunny(c.high, n, G.race.T.slope) };
    }
    const cell = x => clamp(Math.round(x / STEP), 0, G.race.c.n - 1);
    // Ansel rides the near lane, so nobody can ever cover him: riders[1] is drawn in lane 2
    const LANES = [0, 2, 1], ORDER = [0, 2, 1];             // rider -> lane, and riders from far to near
    const laneZ = (i, x, high) => { const k = cell(x), L = G.lay; return (LANES[i] - 1) * L.lane[k] + (high ? -L.mid[k] : L.mid[k]); };

    // the banks roll with the track, a little less, so the hill reads as one big snowfield
    const bankH = (g, base) => base + (g - base) * 0.72;
    // Sun ahead: slopes that fall away toward it are bright, slopes that climb are in shade. It is
    // also the timing: uppah on the shady side, land on the sunny side.
    const sunny = (arr, n, slope) => Float32Array.from({ length: n }, (_, i) => {
        const d = arr[Math.min(n - 1, i + 5)] - arr[Math.max(0, i - 5)];
        return clamp(34 - ((d === d ? d : 0) + slope * 0.6) * 235, -80, 200);        // however steep, the snow's texture still shows
    });
    function paintHill(L) { // about 150,000 samples a frame, so height first, and colour only for what shows
        const c = G.race.c, P = L.px, lay = G.lay, low = c.low, S1 = cam.S, n = c.n, ice = c.ice, sunAt = lay.sun, halfs = lay.half, mids = lay.mid, lanes = lay.lane, iceHi = P.iceHi, iceMid = P.iceMid, iceLo = P.iceLo;
        const kx = 1 / S1, dz = 1 / (S1 * cam.s), hc = S1 * cam.c, zs = S1 * cam.s, slope = G.race.T.slope, len = c.length;
        const top = cam.ay + cam.y * hc + 0.5, trail = G.trail;
        const hi = P.hi, mid = P.mid, lo = P.lo, deep = P.deep, wall = P.wall, bankHi = P.bankHi, bankLo = P.bankLo;
        ter.fill(0);
        const zNear = (H - cam.ay) / zs + 5, zFar = -8, steps = Math.ceil((zNear - zFar) / dz);
        for (let sx = 0; sx < W; sx++) {
            let ymin = H, below = -1, last = H;             // below: how far under the picture the last hidden step was; last: ymin before rounding
            const wx0 = cam.x + (sx - cam.ax) * kx;
            for (let i = 0; i < steps && ymin > 0; i++) {
                const z = zNear - i * dz, wx = wx0 + z * SKEW;
                let f = wx / STEP; if (f < 0) f = 0; else if (f > n - 2) f = n - 2;
                const xi = f | 0, g = low[xi] + (low[xi + 1] - low[xi]) * (f - xi), half = halfs[xi], off = z - mids[xi];
                let h;
                if (off < half && off > -half) h = g;
                else {
                    const base = -slope * (wx < len + 6 ? wx : len + 6);
                    if (off < 0) { const d = -half - off; h = (wx < 0 ? base + low[0] * 0.72 : base + (g - base) * 0.72) + 0.12 + (d < 1.2 ? d : 1.2) * 0.22 + d * 0.05; }
                    else { const d = off - half; h = (wx < 0 ? base + low[0] : g) - (d < 0.8 ? d : 0.8) * 0.16 - d * 0.05; }     // cut away to follow the track
                }
                const yf = top - h * hc + z * zs;
                let y = yf | 0;
                if (y < 0) y = 0;
                if (y >= ymin) { if (ymin === H) below = y; continue; }     // hidden behind something nearer, or under the picture
                const tx = (wx * PX + 4096) | 0, tz = (z * PX * 0.42 + 4096) | 0, row = (tz & 63) << 9, st = streak[row + (tx & 511)], sun = st * 0.62 + sunAt[xi];
                let col;
                if (off < half && off > -half) {
                    const lane = lanes[xi], ln = off > lane * 0.5 ? off > lane * 1.5 ? 2 : 1 : off < lane * -0.5 ? off < lane * -1.5 ? -2 : -1 : 0, da = off - ln * lane, dl = da < 0 ? -da : da;
                    if (ice[xi]) {                          // smooth, long bright streaks
                        const v = st + (sunAt[xi] - 34) * 0.7;
                        col = v > 190 ? iceHi : v > 92 ? iceMid : iceLo;
                        if (off > half - 0.14 || off < -half + 0.14) col = hi;
                    } else {
                        col = sun > 128 ? hi : sun > 74 ? mid : sun > 14 ? lo : deep;
                        if (dl > 0.24 && dl < 0.34) col = sun > 74 ? lo : deep;         // the faint edges of each lane's track
                    }
                    if (dl < 0.3 && wx > 0 && ln >= -1 && ln <= 1 && trail[ln + 1][xi] & 1) col = ice[xi] ? (dl > 0.16 ? iceHi : col) : dl > 0.17 ? wall : sun > 74 ? lo : deep;
                    if (wx > len && wx < len + 1.3) col = (Math.floor((wx - len) / 0.325) + Math.floor(z / 0.42 + 40)) & 1 ? 0xff2a1d1b : hi;
                    if (wx > -0.12 && wx < 0.12) col = 0xff3a3ad8;      // the red start line
                } else if (off < 0) col = (sunAt[xi] > 60 ? st * 0.62 + 60 : sun) > 92 ? bankHi : sun > 6 ? bankLo : deep;     // capped, so a steep bank keeps its texture
                else col = off - half < 0.12 ? wall : sun > 100 ? bankHi : sun > -14 ? bankLo : deep;
                let p = y * W + sx;
                ter[p] = col;
                if (last - yf > 3.5 && ymin < H || ymin === H && below - y > 3) for (let q = y + 1; q < ymin; q++) ter[p += W] = q < y + 2 ? col : wall;     // a step up seen from the front
                else for (let q = y + 1; q < ymin; q++) ter[p += W] = col;
                ymin = y; last = yf;
            }
        }
        terX.putImageData(terI, 0, 0);
    }
    const WOOD = ['#d98a45', '#b5652b', '#7f4220', '#4a2413'].map(hex);
    function paintShelf(L) { // the snowy timber deck over the brook. Returns false if none is in view.
        const c = G.race.c, P = L.px, lay = G.lay, S1 = cam.S, kx = 1 / S1, dz = 1 / (S1 * cam.s), hc = S1 * cam.c;
        const left = cam.x - cam.ax * kx - 2, right = cam.x + (W - cam.ax) * kx + 2;
        const fs = c.forks.filter(f => f.end > left && f.deck < right);
        if (!fs.length) return false;
        sh.fill(0);
        const dim = 1 - 0.42 * clamp((L.u - 0.5) * 2, 0, 1), wood = WOOD.map(w => pack(w.map((v, i) => Math.round(v * dim + (i === 2 ? 26 * (1 - dim) : 0)))));
        for (const f of fs) for (let sx = 0; sx < W; sx++) {
            let ymin = -1;
            const wx0 = cam.x + (sx - cam.ax) * kx;
            for (let z = TRACK; z > -TRACK - SPLIT - 0.2; z -= dz) {
                const wx = wx0 + z * SKEW;
                if (wx < f.deck || wx > f.end) continue;
                const xf = wx / STEP, xi = xf | 0, half = lay.half[xi], off = z + lay.mid[xi];
                if (off > half || off < -half) continue;
                let h = c.high[xi]; if (h !== h) continue;
                const h2 = c.high[xi + 1]; if (h2 === h2) h += (h2 - h) * (xf - xi);
                const tx = Math.floor(wx * PX), tz = Math.floor(z * PX * 0.42), st = streak[((tz + 20 & 63) << 9) + (tx & 511)];
                const ln = Math.round(off / lay.lane[xi]), dl = Math.abs(off / lay.lane[xi] - ln) * lay.lane[xi];
                const sun = st * 0.62 + lay.deckSun[xi];
                let col = sun > 128 ? P.hi : sun > 74 ? P.mid : sun > 14 ? P.lo : P.deep;
                if (dl > 0.2 && dl < 0.3) col = P.lo;
                if (dl < 0.3 && ln >= -1 && ln <= 1 && G.trail[ln + 1][xi] & 2) col = dl > 0.16 ? P.deep : P.lo;
                if (wx < f.deck + 0.16) col = P.hi; else if (off < -half + 0.12) col = P.deep;
                const y = Math.round(cam.ay - (h - cam.y) * hc + z * S1 * cam.s);
                if (ymin < 0) {                             // the deck's near face: snow lip, beam, shadow
                    const room = Math.round((h - c.low[xi]) * hc), drip = 3 + (streak[(9 << 9) + (tx * 3 & 511)] >> 6);
                    const face = Math.min(room, room < 9 ? drip : drip + 9);        // no timber where the deck thins out to nothing
                    for (let q = 0; q < face && y + q < H; q++) {
                        if (y + q < 0) continue;
                        const post = Math.abs(((wx - f.deck) % 6) - 0.25) < 0.2;
                        sh[(y + q) * W + sx] = q < drip ? (q < 2 ? P.hi : P.lo) : q === face - 1 ? wood[3] : post ? wood[0] : (q - drip) % 4 === 3 ? wood[2] : wood[1];
                    }
                    ymin = y;
                }
                if (y < ymin) { for (let q = Math.max(0, y); q < ymin; q++) sh[q * W + sx] = col; ymin = y; }
            }
        }
        shX.putImageData(shI, 0, 0);
        return true;
    }

    // ── props ────────────────────────────────────────────────────────────────────────────────
    const rect = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
    const INK = '#1b1430';
    function flag(x, z, t, color, tall) {
        const gx = scrX(x, z), gy = scrY(S.groundY(G.race.c, 'low', x), z), h = tall || 30;
        rect(gx - 1, gy - h, 4, h + 1, INK); rect(gx, gy - h, 2, h, '#e0964c'); rect(gx - 1, gy - h - 2, 4, 3, INK); rect(gx, gy - h - 1, 2, 2, '#fff');
        for (let i = 0; i < 17; i++) {
            const w = Math.round(Math.sin(t * 9 - i * 0.55) * i * 0.09), hh = color === 'check' ? 6 : 6 - i * 0.36;
            const y = gy - h + 7 + w;
            rect(gx + 3 + i, y - hh - 1, 1, hh * 2 + 2, INK);
            if (color === 'check') for (let k = -6; k < 6; k += 4) rect(gx + 3 + i, y + k, 1, 4, ((i >> 2) + (k + 6 >> 2)) & 1 ? '#15131f' : '#fff');
            else { rect(gx + 3 + i, y - hh, 1, hh * 2, color); rect(gx + 3 + i, y + hh * 0.3, 1, hh * 0.7, '#c94f12'); }
        }
    }
    // the striped bar, knee high, drawn in slices between lanes so riders pass over it
    const barTop = b => Math.round((b.hi - b.y) * cam.S * cam.c);
    function barSlice(b, z0, z1, L, dip) { // dip: 1 is pushed flat by someone sliding into it
        const y0 = scrY(b.y, z0), y1 = scrY(b.y, z1), lift = Math.round(barTop(b) * (1 - (dip || 0)));
        for (let y = y0; y < y1; y++) {
            const z = lerp(z0, z1, (y - y0) / (y1 - y0)), x = scrX(b.x, z), top = y - lift, s = Math.floor((z + 9) / 0.6) & 1;
            rect(x - 5, top - 2, 12, 12, INK);
            rect(x - 4, top + 2, 11, 7, s ? '#ffc91f' : '#33232a'); if (s) rect(x - 4, top + 7, 11, 2, '#e08a12');
            rect(x - 4, top - 2, 11, 4, L.css.hi); rect(x + 5, top + 1, 2, 1, L.css.lo);
        }
    }
    function barPost(b, z) {
        const x = scrX(b.x, z), y = scrY(b.y, z), h = barTop(b) + 7;
        rect(x - 4, y - h, 11, h + 2, INK); rect(x - 3, y - h, 9, h + 1, '#b5652b'); rect(x - 3, y - h, 3, h + 1, '#d98a45'); rect(x + 3, y - h, 3, h + 1, '#7f4220');
        rect(x - 4, y - h - 2, 11, 3, '#fff');
    }
    function barShadow(b) {
        ctx.globalAlpha = 0.45; ctx.fillStyle = G.L.css.shadow;
        for (let y = scrY(b.y, -TRACK); y < scrY(b.y, TRACK); y++) { const z = (y - scrY(b.y, 0)) / (cam.S * cam.s); ctx.fillRect(scrX(b.x, z) + 7, y, 7, 1); }
        ctx.globalAlpha = 1;
    }
    // ── game A's snow heaps ──────────────────────────────────────────────────────────────────
    // Outlined like the riders, because a heap is a thing in the way and not scenery. One lies in each
    // lane; whoever ploughs through leaves his own trench, and a heap you cleared stays whole.
    const HUMP = 0.95, EDGE = 0.2;                          // metres: how tall, and how far inside its zone the snow really starts, so near misses go his way
    function hump(h, x) {
        const a = h.a + EDGE, b = h.b - EDGE * 0.5, u = (x - a) / (b - a);
        if (u <= 0 || u >= 1) return 0;
        const n = h.long ? 4 : 1.5, side = Math.min(u, 1 - u) * (b - a) / 0.75;
        return HUMP * (side < 1 ? Math.sqrt(side * (2 - side)) : 1) * (0.84 + 0.16 * Math.abs(Math.sin(u * Math.PI * n)));
    }
    const dug = (i, x) => { const t = G.trail[LANES[i]], k = cell(x); return (t[k] | t[Math.min(k + 1, t.length - 1)]) & 1; };
    const lump = (i, x) => { const h = S.heapAt(G.race.c, x); return h && !dug(i, x) ? hump(h, x) : 0; };      // how high the snow stands there in this rider's lane
    function heaps(i, L, front) { // front: only the snow between us and a rider who is stuck in it
        const c = G.race.c, r = G.race.riders[i], C = L.css, k = cam.S * cam.c;
        for (const h of c.heaps) {
            const z = laneZ(i, h.a, false), x0 = scrX(h.a + EDGE, z), x1 = scrX(h.b - EDGE * 0.5, z);
            if (x1 < -4 || x0 > W + 4 || front && !(r.x > h.a - 1.6 && r.x < h.b + 0.5 && !r.air && r.sunk >> h.i & 1)) continue;
            const cols = [];
            for (let sx = Math.max(-2, x0); sx <= Math.min(W + 1, x1); sx++) {
                const wx = lerp(h.a + EDGE, h.b - EDGE * 0.5, (sx - x0) / (x1 - x0)), g = S.groundY(c, 'low', wx), n = streak[(sx - x0) * 7 & 511] >> 6;
                let p = hump(h, wx), foot = 0.95, back = 0.3;
                if (front) { if (Math.abs(wx - r.x) > 1.7) continue; p = Math.min(p, 0.62 * Math.sqrt(1 - ((wx - r.x) / 1.75) ** 2)); back = -0.35; }
                else if (dug(i, wx)) p *= 0.14 + n * 0.03;
                const y1 = scrY(g, z + foot), y0 = Math.min(y1 - 3, scrY(g, z - back) - Math.round(p * k));
                cols.push([sx, y0, y1, n]);
            }
            if (!front) { ctx.fillStyle = INK; for (const [x, a, b] of cols) ctx.fillRect(x - 2, a - 2, 5, b - a + 4); }
            else { ctx.fillStyle = C.deep; for (const [x, a, b] of cols) ctx.fillRect(x - 1, a - 1, 3, b - a); }
            ctx.fillStyle = C.lo; for (const [x, a, b] of cols) ctx.fillRect(x, a, 1, b - a);
            ctx.fillStyle = C.mid; for (const [x, a, b, n] of cols) ctx.fillRect(x, a, 1, Math.round((b - a) * 0.72) - n);
            ctx.fillStyle = C.hi; for (const [x, a, b, n] of cols) ctx.fillRect(x, a, 1, Math.round((b - a) * 0.45) - n);
        }
    }
    const bankTop = x => x < 0 ? grade(x) + G.race.c.low[0] * 0.72 : bankH(S.groundY(G.race.c, 'low', x), grade(x));
    function cabin(x, z, L, seed) {
        const [bx, by, bw, bh] = ART.boxes.cabin, w = Math.round(bw / 2.6), h = Math.round(bh / 2.6), gx = scrX(x, z), gy = scrY(bankTop(x) + 0.6, z);
        ctx.drawImage(sheet.im, bx, by, bw, bh, gx, gy - h, w, h);
        const dark = clamp((L.u - 0.45) / 0.55, 0, 1);
        if (dark > 0) { ctx.globalAlpha = dark * 0.45; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = L.css.wall; ctx.fillRect(gx + 2, gy - h * 0.42, w - 6, h * 0.42); ctx.globalAlpha = 1; }
        if (dark > 0.05) for (const [a, b, c2] of [[0.16, 0.76, 4], [0.32, 0.76, 4], [0.59, 0.8, 3], [0.8, 0.8, 3], [0.68, 0.52, 4]]) {
            ctx.globalAlpha = dark * 0.3; rect(gx + w * a - 2, gy - h + h * b - 2, c2 + 4, 8, '#ffb347');
            ctx.globalAlpha = Math.min(1, dark * 1.6); rect(gx + w * a, gy - h + h * b, c2, 4, '#ffdf7a');
        }
        ctx.globalAlpha = 0.6;
        for (let i = 0; i < 6; i++) { const t = (G.t * 0.35 + i / 6 + seed) % 1; rect(gx + w * 0.5 + Math.sin(t * 5 + seed) * 3 + t * 7, gy - h - t * 26, 3 + t * 5, 3 + t * 4, L.css.bankHi); }
        ctx.globalAlpha = 1;
    }

    // ── snow in the air ──────────────────────────────────────────────────────────────────────
    const puffs = [];
    const RP = S.rng(99);
    function puff(x, y, z, n, o) {
        for (let i = 0; i < n && puffs.length < 220; i++) {
            const a = RP();
            puffs.push({ x: x + (RP() - 0.5) * (o.w || 0.5), y: y + RP() * 0.15, z: z + (RP() - 0.5) * 0.5, vx: (o.vx || 0) + (RP() - 0.5) * (o.sp || 1.5),
                vy: (o.vy || 1) * (0.4 + a), r: (o.r || 2) * (0.6 + a), t: 0, life: (o.life || 0.5) * (0.6 + RP() * 0.7), star: o.star });
        }
    }
    function stepPuffs(dt) {
        for (let i = puffs.length - 1; i >= 0; i--) {
            const p = puffs[i]; p.t += dt;
            if (p.t > p.life) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; }
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= p.star === 'wind' ? 0 : (p.star ? 2 : 5) * dt;
        }
    }
    function drawPuffs(L, z0, z1) { // the snow thrown up in one lane, so it never lands on a nearer face
        for (const p of puffs) {
            if (p.z <= z0 || p.z > z1) continue;
            const k = 1 - p.t / p.life, r = Math.max(1, Math.round(p.r * (0.5 + 0.5 * k))), x = scrX(p.x, p.z), y = scrY(p.y, p.z);
            if (p.star === 'wind') { ctx.globalAlpha = 0.75 * k; rect(x, y, 14 * p.r, 1, '#fff'); ctx.globalAlpha = 1; continue; }
            if (p.star) {
                const a = k > 0.45 ? 3 : 2;
                rect(x - a - 1, y - 1, a * 2 + 3, 3, INK); rect(x - 1, y - a - 1, 3, a * 2 + 3, INK);
                rect(x - a, y, a * 2 + 1, 1, '#ffe100'); rect(x, y - a, 1, a * 2 + 1, '#ffe100'); rect(x, y, 1, 1, '#fff');
                continue;
            }
            if (r > 1) { rect(x - r, y - r + 1, r * 2 + 1, r * 2 - 1, L.css.deep); rect(x - r + 1, y - r, r * 2 - 1, r * 2 + 1, L.css.deep); }
            rect(x - r + 1, y - r + 1, Math.max(1, r * 2 - 1), Math.max(1, r * 2 - 1), L.css.hi);
        }
    }

    // ── sound: a few synthesized noises, nothing the game depends on ─────────────────────────
    const snd = { ac: null };
    function audio() {
        if (snd.ac) { if (snd.ac.state === 'suspended') snd.ac.resume().catch(() => {}); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
            const ac = snd.ac = new AC(), out = snd.out = ac.createGain();
            out.gain.value = opt.mute ? 0 : 0.5; out.connect(ac.destination);
            const buf = snd.buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            const s = ac.createBufferSource(); s.buffer = buf; s.loop = true;
            snd.f = ac.createBiquadFilter(); snd.f.type = 'bandpass'; snd.f.Q.value = 0.7; snd.f.frequency.value = 600;
            snd.g = ac.createGain(); snd.g.gain.value = 0;
            s.connect(snd.f); snd.f.connect(snd.g); snd.g.connect(out); s.start();
        } catch (e) { snd.ac = null; }
    }
    function whoosh(f0, f1, dur, vol) {
        const ac = snd.ac; if (!ac) return;
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
        s.buffer = snd.buf; f.type = 'bandpass'; f.Q.value = 1.2;
        f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        s.connect(f); f.connect(g); g.connect(snd.out); s.start(t, Math.random() * 0.4, dur);
    }
    function note(freq, at, dur, vol, type, to) {
        const ac = snd.ac; if (!ac) return;
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
        o.type = type || 'square'; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g); g.connect(snd.out); o.start(t); o.stop(t + dur + 0.02);
    }
    // "Uppah!" in the runner's own voice: a buzzy "up", a stop for the p, then "pah" with a sparkle.
    // Again within a moment it is quieter, so tapping away doesn't wear it out.
    let shouted = -9;
    function shout(big) {
        const ac = snd.ac; if (!ac) return;
        const t = ac.currentTime, vol = 0.85 * (t - shouted < 0.7 ? 0.45 : 1), p = 1.06 * (1 + 0.14 * big); shouted = t;
        if (!snd.crush) {
            const c = new Float32Array(512); for (let i = 0; i < 512; i++) c[i] = Math.round((i / 256 - 1) * 128) / 128;
            snd.crush = ac.createWaveShaper(); snd.crush.curve = c; snd.crush.connect(snd.out);
        }
        const g = ac.createGain(), o = ac.createOscillator(), f = ac.createBiquadFilter();
        g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + 0.08); g.gain.linearRampToValueAtTime(vol * 0.02, t + 0.1);
        g.gain.setValueAtTime(vol * 0.02, t + 0.13); g.gain.linearRampToValueAtTime(vol, t + 0.15); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        o.type = 'sawtooth'; o.frequency.setValueAtTime(280 * p, t); o.frequency.exponentialRampToValueAtTime(480 * p, t + 0.09); o.frequency.exponentialRampToValueAtTime(340 * p, t + 0.2);
        f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1250, t + 0.09);
        o.connect(f); f.connect(g); g.connect(snd.crush); o.start(t); o.stop(t + 0.36);
        [523, 659, 784].forEach((n, i) => note(n * (1 + 0.12 * big), 0.15 + i * 0.05, 0.12, 0.06 * vol));
    }
    const jingle = place => (place === 1 ? [523, 659, 784, 1047, 1319] : place === 2 ? [523, 659, 784, 659] : [440, 523, 440]).forEach((f, i) => note(f, i * 0.1, 0.22, 0.12));

    // ── the game ─────────────────────────────────────────────────────────────────────────────
    // mode: 'title' (bots race behind the title, Ansel's hand shows the gesture), 'race', 'done'
    const G = window.SnowRace = { mode: 'title', t: 0, hill: 0, acc: 0, ready: false, pressed: -9, held: false, race: null, L: null, last: null, replaying: null };
    const tune = () => trial() ? {} : { wait: opt.wait };
    // for the comparison: how often each trial was raced, and how often AGAIN was picked over the other one
    const tally = what => { if (!trial() || G.test) return; const t = store.get('trials', {}), k = opt.game; t[k] = t[k] || {}; t[k][what] = (t[k][what] || 0) + 1; store.set('trials', t); };
    const AI = { sigma: 0.05 };                         // a good rider: 50 ms of timing error
    // again: the very same race. rematch: the same rivals, who ride it differently. Otherwise the other one of the family comes.
    function begin(mode, again, rematch) {
        const was = G.setup, keep = again && was, seed = keep ? was.seed : (Math.random() * 1e9) >>> 0;
        G.setup = keep ? was : { seed, near: was && (was.near === 'papa') !== !!rematch ? 'gigi' : 'papa' };
        G.mode = mode; G.replaying = null; G.paused = false;
        G.hill %= hills().length;
        G.race = new S.Race({ hill: hills()[G.hill], seed: G.setup.seed, near: G.setup.near, far: 'snowman', tune: tune() });
        const c = G.race.c; stretch(c); G.lap = G.mid = G.pull = 0;
        G.pilot = mode === 'title' || opt.drive === 'ai' ? S.makeBot(AI, c, seed + 3) : null;
        G.moods = G.race.riders.map(r => RIG.fresh(r.id)); G.hint = false; G.coach = mode === 'race' && !trial() && store.get('good', 0) < 3; G.bubble = 0; G.tap = false; G.test = false; G.ahead = null;
        G.lay = layout(c); G.light = lightCurve(c);
        G.trail = [0, 1, 2].map(() => new Uint8Array(c.n));
        G.prev = G.race.riders.map(r => ({ x: r.x, y: r.y }));
        G.acc = 0; G.finishT = 0; G.flash = 0; G.slowed = false; puffs.length = 0;     // no countdown: the tap that starts the race is the first uppah
        G.spots = plant(c); G.jump = true;
        ui();
    }
    // Trees and cabins, always the same for a hill.
    function plant(c) {
        const R = S.rng(c.length * 7), out = [];
        const end = c.length + 10, far = c.length + 150;     // from `end` on, everything repeats once a loop
        const repeat = o => { for (let x = o.x; x < far; x += LOOP) out.push(Object.assign({}, o, { x })); };
        const tree = x => ({ x, z: -5 - R() * 2.6, size: R() < 0.4 ? 2 : 1, kind: R() * 5 | 0 });
        for (let x = -14; x < end; x += 1.5 + R() * 2.6) out.push(tree(x));
        for (let x = end; x < end + LOOP - 1; x += 1.5 + R() * 2.6) repeat(tree(x));
        for (const [x, s] of [[24, 0.1], [92, 0.5], [148, 0.8]]) out.push({ x, z: -7.2, cabin: s });
        out.push({ x: c.length + 2, z: -7.2, cabin: 0 });    // the village, which they slide through again and again
        for (const [x, z, s] of [[1, -6.4, 0.23], [7.5, -7.2, 0.46], [21, -6.6, 0.69]]) repeat({ x: end + x, z, cabin: s });
        // no tree stands in front of a cabin
        const across = o => o.x - o.z * SKEW, wide = ART.boxes.cabin[2] / 2.6 / PX, huts = out.filter(o => o.cabin !== undefined);
        return out.filter(o => o.cabin !== undefined || !huts.some(h => o.z > h.z - 0.2 && across(o) > across(h) - 0.5 && across(o) < across(h) + wide + 0.5)).sort((a, b) => a.z - b.z);
    }

    function tick() {
        const race = G.race, c = race.c;
        race.riders.forEach((r, i) => { G.prev[i].x = r.x; G.prev[i].y = r.y; });
        parade();
        const held = G.pilot && !race.player.done ? G.pilot(race.player, race.T) : G.replaying && !race.player.done ? G.replaying(race.tick)  : !G.fresh && (G.held || G.tap);
        if (G.fresh) G.fresh = false; else G.tap = false;     // a new finger while another rests: let go for one tick, then press
        G.bubble = Math.max(0, (G.bubble || 0) - DT); G.bounce = Math.max(0, (G.bounce || 0) - DT * 4);
        G.shown = held;
        race.step(held);
        // the hand shows when to press, also to someone who has left a finger down
        if (G.mode === 'race' && race.tick % 4 === 0) G.hint = S.wants(race.player.air ? race.player : Object.assign({}, race.player, { held: false }), c, race.T, {});
        race.riders.forEach((r, i) => {
            const a = Math.round(G.prev[i].x / STEP), b = Math.round(r.x / STEP);
            if (!r.air) for (let k = a; k <= b && k < c.n; k++) G.trail[LANES[i]][k] |= r.route === 'high' ? 2 : 1;
            const z = laneZ(i, r.x, r.route === 'high'), v = r.air ? r.vx : r.v, me = i === 1;
            r.flopT = Math.max(0, (r.flopT || 0) - DT);
            slide(r);
            // the faster he goes, the bigger the rooster tail
            if (r.deep && race.tick % 3 === i) puff(r.x + 1.1, r.y + 0.5, z + 0.2, 2, { w: 0.6, sp: 2.5, vx: v * 0.8 + 1, vy: 2.4, r: 2.8, life: 0.5 });      // shovelling
            else if (c.play === 'wings' && r.held && !r.air && !r.done && race.tick % 2 === 0) { // heavy: two plumes going down, and a snow plough going up
                const up = S.slopeAt(c, r.route, r.x) > 0.03;
                if (up) puff(r.x + 1.2, r.y + 0.2, z + 0.2, 1, { w: 0.4, sp: 2, vx: v * 0.9, vy: 1.6, r: 2.6, life: 0.4 }); else puff(r.x - 0.7, r.y, z + 0.25, 1, { vx: v * 0.35, vy: 0.8 + v * 0.17, r: 2.4, life: 0.5 });
            } else if (!r.air && v > 3 && race.tick % (v > 8 ? 3 : 7) === i % 3) puff(r.x - 0.9, r.y, z + 0.15, v > 10 ? 2 : 1, { vx: v * 0.3, vy: 0.4 + v * 0.13, r: v > 8 ? 2.2 : 1.6, life: 0.45 });
            r.wavT = Math.max(0, (r.wavT || 0) - DT);
            if (!r.air) for (const b of c.bars) if (G.prev[i].x < b.x - 1 && r.x >= b.x - 1) puff(r.x + 1.1, r.y + 0.3, z, 7, { w: 0.5, sp: 3, vx: v * 0.5, vy: 1.8, r: 2.4, life: 0.5 });     // his mittens meet a bar before he does
            if (r.cheer === 1 && G.finishT < 10 && race.tick % 24 === i) puff(r.x + 0.4, r.y + 1.7, z, 2, { w: 2, sp: 2.5, vx: v, vy: 2, life: 0.8, star: true });      // stars over the winner
            // fast enough to hear it: streaks of wind hang in the air as he goes by
            if (me && v > (trial() ? 8.8 : 10) && !calm && race.tick % 3 === 0) puff(r.x + 3, r.y + RP() * 1.9 - 0.1, z + 0.3, 1, { vx: 0, vy: 0, r: (v - 8) * 0.4, life: 0.4, star: 'wind' });
            for (const e of r.events) {
                if (e.type === 'uppah') {
                    puff(r.x - 0.3, r.y, z, me ? 12 + e.up * 8 | 0 : 6, { w: 1.6, sp: 4, vx: v * 0.35, vy: 2.2, r: 2.8, life: 0.55 });
                    RIG.kick(G.moods[i]); r.self = e.size < 1;      // the arms are half-way up in the very first frame
                    if (me) { if (e.size === 1) { shout(e.up); G.bubble = 0.62; } else { note(330, 0, 0.09, 0.07); note(440, 0.05, 0.12, 0.06); } G.bounce = 1; if (snd.g) snd.g.gain.setTargetAtTime(0, snd.ac.currentTime, 0.008); }
                }
                if (e.type === 'flap') { RIG.kick(G.moods[i]); if (me) whoosh(900, 1500, 0.09, 0.12); }       // a press in mid-air still gets an answer
                if (e.type === 'land' || e.type === 'swoosh' || e.type === 'flop') {
                    r.hit = e.hit;
                    if (e.flown > 0.12) puff(r.x, r.y, z, clamp(e.hit * 2.6 | 0, 3, 20), { w: 1.4, sp: 5, vx: v * 0.6, vy: 1.8, r: 2.6, life: 0.55 });
                    if (e.type === 'flop') { r.flopT = 0.5; if (me) { whoosh(700, 90, 0.35, 0.6); note(150, 0, 0.25, 0.16, 'sine', 50); G.shake = 0.2; } }
                    else if (e.type === 'swoosh') {
                        puff(r.x - 0.9, r.y + 0.3, z, me ? 4 + Math.min(6, e.streak * 2) : 2, { w: 1.8, sp: 4, vx: v * 0.55, vy: 3, life: 0.7, star: true });
                        if (me && G.mode === 'race' && !G.replaying && !G.test && !G.pilot && G.coach) { const n = store.get('good', 0) + 1; store.set('good', n); if (n >= 3) G.coach = false; }
                        if (me) { whoosh(700, 2400, 0.35, 0.3); const n = [523, 587, 659, 784, 880, 1047, 1175, 1319][Math.min(7, e.streak - 1)]; note(n, 0, 0.12, 0.1); note(n * 1.5, 0.08, 0.2, 0.09); }
                    } else if (me && e.flown > 0.2) {
                        if (e.flown > 0.45 && !r.self && S.slopeAt(c, r.route, r.x) > 0.1) r.puffT = Math.max(r.puffT, 0.4);       // too soon: he ploughs into the next rise, nose first
                        whoosh(420, 120, 0.22, clamp(e.hit * 0.08, 0.1, 0.4)); note(120, 0, 0.12, 0.1, 'sine', 60); }
                }
                if (e.type === 'heap') {
                    puff(r.x + 1, r.y + 0.6, z, me ? 26 : 16, { w: 1.4, sp: 6, vx: 3, vy: 4, r: 3.8, life: 0.8 });
                    if (me) { whoosh(700, 90, 0.35, 0.6); note(150, 0, 0.25, 0.16, 'sine', 50); G.shake = 0.18; }
                }
                if (e.type === 'brush') { puff(r.x + 0.4, r.y + 0.7, z, 16, { w: 0.9, sp: 4, vx: v * 0.5, vy: 2, r: 3, life: 0.7 }); if (me) { whoosh(1800, 500, 0.3, 0.5); G.shake = 0.18; } }
                if (e.type === 'finish' && me && G.mode === 'race') finish();
            }
        });
        if (G.mode === 'race') passes();
        if (G.mode === 'title' && race.player.x > c.length + 14) { G.hill = (G.hill + 1) % hills().length; begin('title'); }
    }
    // Going past somebody is an event: snow in their face, a bounce of the arrow, two notes up.
    // Being passed: they wave, two notes down.
    function passes() {
        const race = G.race, p = race.player, now = race.riders.map(r => r.x - p.x);
        if (!G.ahead || race.tick < 60) { G.ahead = now.map(d => d > 0); return; }
        race.riders.forEach((r, i) => {
            if (r === p || Math.abs(now[i]) < 0.6 || now[i] > 0 === G.ahead[i] || r.done) return;
            G.ahead[i] = now[i] > 0;
            if (now[i] < 0) { puff(r.x + 0.8, r.y + 0.6, laneZ(i, r.x, r.route === 'high'), 10, { w: 0.8, sp: 3, vx: 3, vy: 2, r: 2.6, life: 0.6 }); r.puffT = Math.max(r.puffT, 0.45); G.bounce = 1; note(659, 0, 0.1, 0.09); note(988, 0.08, 0.18, 0.09); }
            else { r.wavT = 0.8; note(494, 0, 0.1, 0.07); note(370, 0.09, 0.18, 0.07); }
        });
    }
    function slide(r) { // looks only: drift sideways toward the bridge or the brook
        const c = G.race.c, high = r.route === 'high' || (r.air && S.onDeck(c, r.x) && r.y > S.groundY(c, 'high', r.x) - 0.3);
        const want = high || (r.air && c.forks.some(f => r.x > f.x0 && r.x < f.deck + 1)) ? 1 : 0;
        r.side = (r.side || 0) + clamp(want - (r.side || 0), -0.05, 0.05);
    }
    // ── after the line ───────────────────────────────────────────────────────────────────────
    // Nobody stops. They slide on together, in the order they finished, over a loop of flat snow
    // until the player picks what's next. Times and places were settled at the line.
    const CRUISE = 7.5, LOOP = 2 * TX / PX, SPREAD = 5;     // the loop is two repeats of the snow's texture, 1024 pixels, so the join can't be seen
    function stretch(c) { // more flat snow past the finish, for the loop to live on
        const n = Math.ceil((c.length + 130) / STEP), grow = (a, v) => { const b = new a.constructor(n).fill(v); b.set(a); return b; };
        if (c.n >= n) return;
        c.low = grow(c.low, c.low[c.n - 1]); c.high = grow(c.high, NaN); c.ice = grow(c.ice, 0); c.n = n;
    }
    // How far ahead of Ansel (+) or behind him (-) a rider belongs: the gap at the line, squeezed
    // so that even a runaway stays in the picture. Order never changes.
    function slot(r) {
        const race = G.race, p = race.player; if (r === p) return 0;
        const gap = r.done ? (p.done - r.done) * CRUISE : -99, side = Math.sign(gap);
        const between = race.riders.some(o => o !== r && o !== p && (o.done ? (p.done - o.done) * side > 0 && Math.abs(p.done - o.done) < Math.abs(p.done - r.done) || side < 0 && !r.done : false));
        return side * (SPREAD * (1 - Math.exp(-Math.abs(gap) / SPREAD)) + (between ? 2.4 : 0));
    }
    const middle = () => { const s = G.race.riders.map(slot); return (Math.min(...s) + Math.max(...s)) / 2; };
    function parade() {
        const race = G.race, p = race.player;
        for (const r of race.riders) {
            if (!r.done) continue;
            const pace = p.done ? CRUISE : Math.max(CRUISE, p.air ? p.vx : p.v);    // until Ansel is in, keep ahead of him
            const want = r === p || !p.done ? pace : pace + clamp((slot(r) - (r.x - p.x)) * 1.4, -4.5, 6);
            r.go = r.go === undefined ? (r.air ? r.vx : r.v) : r.go + clamp(want - r.go, -7 * DT, 9 * DT);
            if (r.air) r.vx = r.go; else r.v = r.go + 5 * DT;                       // the rules brake by 5 a second
        }
        const from = race.c.length + 24 + W * 0.7 / PX;      // far enough on that the finish and the last slope are out of the picture
        if (G.mode !== 'done') return;
        G.pull = clamp((middle() - G.mid) * 1.6, G.pull - 6 * DT, G.pull + 6 * DT); G.mid += G.pull * DT;   // the camera drifts to the middle of the group
        if (p.x < from + LOOP) return;
        const cells = Math.round(LOOP / STEP), k0 = Math.round((race.c.length + 20) / STEP);
        race.riders.forEach((r, i) => { if (r.done) { r.x -= LOOP; G.prev[i].x -= LOOP; } });
        G.trail.forEach(tr => { tr.copyWithin(k0, k0 + cells); tr.fill(0, tr.length - cells); });
        puffs.forEach(q => { q.x -= LOOP; });
        G.lap += LOOP;
    }
    function finish() {
        G.mode = 'done'; G.finishT = 0; G.pressed = -9; G.flash = calm ? 0 : 1; G.coach = false;
        const race = G.race, me = race.order().find(o => o.id === 'ansel');
        if (!G.replaying) {
            tally('races');
            G.last = { game: opt.game, hill: G.hill, setup: Object.assign({}, G.setup), edges: race.edges.slice(), tune: Object.assign({}, race.T) };
            const best = store.get('best2', {}), id = race.c.id, t = race.player.done;
            G.record = opt.drive === 'you' && !G.test && !G.slowed && (!best[id] || t < best[id]);      // your own, at full speed
            if (G.record) { best[id] = Math.round(t * 100) / 100; store.set('best2', best); }
        }
        G.place = me.place; race.order().forEach(o => { o.r.cheer = o.place === 1 ? 1 : o.id === 'ansel' && o.place === 2 ? 2 : 0; });
        // a rival far out of the picture is brought to just outside it, or the winner's lap starts alone
        const p = race.player, edge = (W - cam.ax) / cam.S + 5;
        race.riders.filter(r => r !== p && r.done && !r.air).sort((a, b) => b.done - a.done).forEach((r, k) => { r.x = Math.min(r.x, p.x + edge + k * 3); G.prev[race.riders.indexOf(r)].x = r.x; });
        jingle(me.place);
        ui();
    }
    // Same race, same inputs: compare cameras and light on an identical run.
    function replay() {
        const l = G.last; if (!l) return;
        opt.game = l.game; G.hill = l.hill; G.setup = Object.assign({}, l.setup);
        begin('race', true);
        G.race = new S.Race({ hill: hills()[l.hill], seed: l.setup.seed, near: l.setup.near, far: 'snowman', tune: l.tune }); stretch(G.race.c);
        G.pilot = null; G.coach = false; G.moods = G.race.riders.map(r => RIG.fresh(r.id));
        G.replaying = S.replayer(l.edges);
        ui();
    }

    // ── one frame ────────────────────────────────────────────────────────────────────────────
    function draw(alpha) {
        const race = G.race, c = race.c, pos = race.riders.map((r, i) => ({ x: lerp(G.prev[i].x, r.x, alpha), y: lerp(G.prev[i].y, r.y, alpha) }));
        const px = pos[1].x;
        aim(px, pos[1].y);
        const u = opt.light === 'sunset' ? G.light(px) : opt.light === 'afternoon' ? 0 : 1;
        const L = G.L = lightAt(u);
        budget.n = 1; budget.all = !!G.jump; G.jump = false;
        G.moods.forEach((m, i) => { const r = race.riders[i]; if (!G.paused) RIG.step(m, mood(r), clamp(G.t - (m.at === undefined ? G.t : m.at), 0, 0.05)); m.at = G.t; });
        paintBackground(L);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(bg.sky, 0, 0);
        if (G.shake > 0 && opt.camera === 'moving' && !calm) ctx.translate(0, Math.round(Math.abs(Math.sin(G.t * 45)) * 2)); // downward only, so no edge shows
        const lift = Math.round(G.rise * 2.5);
        for (const [im, par, y] of [[bg.far, 1.4, bg.horizon - 104], [bg.near, 5, bg.horizon - 74]]) {
            const o = -(Math.round((px + G.lap) * par) % STRIP);
            for (let x = o; x < W; x += STRIP) ctx.drawImage(im, x, y + lift);
            rect(0, y + lift + im.height - 1, W, H, im === bg.near ? bg.floor : L.css.haze);
        }
        const left = cam.x - cam.ax / cam.S - 3, right = cam.x + (W - cam.ax) / cam.S + 3;
        paintHill(L);
        ctx.drawImage(terC, 0, 0);
        const bankY = (x, z) => scrY(bankTop(x) + 0.5, z);
        for (const o of G.spots) {
            if (o.x < left - 3 || o.x > right + 5) continue;
            if (o.cabin !== undefined) { cabin(o.x, o.z, L, o.cabin); continue; }
            const p = pine(L, o.size, o.kind);
            ctx.drawImage(p, scrX(o.x, o.z) - (p.width >> 1), bankY(o.x, o.z) - p.height + 2);
        }
        // timber posts holding the bridge up, behind anyone on the brook
        for (const f of c.forks) for (let x = f.deck + 0.4; x < f.end - 7; x += 6) if (x > left && x < right) {
            const z = TRACK_FORK - SPLIT, a = scrX(x, z), y0 = scrY(S.groundY(c, 'high', x), z), y1 = scrY(S.groundY(c, 'low', x), z);
            rect(a - 3, y0, 7, y1 - y0 + 1, INK); rect(a - 2, y0, 5, y1 - y0, css(WOOD[1])); rect(a - 2, y0, 2, y1 - y0, css(WOOD[0]));
        }
        for (const f of c.forks) if (f.x0 > left - 2 && f.x0 < right + 2) flag(f.x0, -TRACK - 0.1, G.t, '#ff7a1c');
        const bars = c.bars.filter(b => b.x > left - 2 && b.x < right + 2);
        bars.forEach(barShadow);
        for (const b of bars) { barPost(b, -TRACK - 0.1); barSlice(b, -TRACK - 0.1, -LANE, L); }
        if (0 > left - 3) { flag(0, -TRACK - 0.1, G.t, '#e23b3b', 40); }
        if (c.length < right + 3) flag(c.length + 0.6, -TRACK - 0.1, G.t, 'check', 46);

        // riders, far lane to near lane; anyone down on the brook goes behind the bridge
        // but only where there is a bridge over him: not in the lanes beside it, nor where the two meet again
        const below = r => S.onDeck(c, r.x) && r.route !== 'high' && (!r.air || r.y < S.groundY(c, 'high', r.x) - 0.3);
        const room = r => S.groundY(c, 'high', r.x) - S.groundY(c, 'low', r.x);
        const under = (r, i) => below(r) && room(r) > 1.3 && laneZ(i, r.x, false) < G.lay.half[cell(r.x)] - G.lay.mid[cell(r.x)] + 0.3;
        const spots = race.riders.map((r, i) => place(r, i, pos[i]));
        race.riders.forEach((r, i) => shadow(r, i, spots[i], below(r)));
        for (const i of ORDER) if (under(race.riders[i], i)) rider(race.riders[i], i, spots[i]);
        if (paintShelf(L)) ctx.drawImage(shC, 0, 0);
        race.riders.forEach((r, i) => { if (!under(r, i) && S.onDeck(c, r.x)) shadow(r, i, spots[i], below(r)); });
        const cuts = [-LANE, 0, LANE, TRACK + 0.1];
        ORDER.forEach((i, k) => {
            const r = race.riders[i];
            if (c.heaps.length) { heaps(i, L, false); if (r.air && lump(i, pos[i].x)) shadow(r, i, spots[i], false); }
            if (i === 1) ring(r, spots[1], below(r));
            if (!under(r, i)) rider(r, i, spots[i]);
            else if (room(r) < 2.3) { ctx.globalAlpha = 2.3 - room(r); rider(r, i, spots[i]); ctx.globalAlpha = 1; }      // where the bridge comes down he fades through it, not pops
            if (r.deep) heaps(i, L, true);
            drawPuffs(L, k ? spots[ORDER[k - 1]].z + 0.45 : -99, k < 2 ? spots[i].z + 0.45 : 99);
            bars.forEach(b => barSlice(b, cuts[k], cuts[k + 1], L, r.air ? 0 : clamp((1.7 - Math.abs(r.x - b.x)) / 0.4, 0, 1)));
        });
        bars.forEach(b => barPost(b, TRACK + 0.1));
        for (const f of c.forks) if (f.x0 > left - 2 && f.x0 < right + 2) flag(f.x0, TRACK + 0.1, G.t + 0.3, '#ff7a1c');
        if (0 > left - 3) flag(0, TRACK + 0.1, G.t + 0.4, '#e23b3b', 40);

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        G.at = spots[1];                            // where he is in the picture, for film strips
        arrow(spots);
        edgeFaces(spots);
        if (G.bubble > 0) bubble(spots[1]);
        if (G.mode === 'title' || opt.drive === 'ai' && G.mode === 'race') hand(G.shown, spots[1]);
        else if (G.mode === 'race' && !G.replaying && (opt.hand === true || opt.hand === 'first' && G.coach)) hand(G.hint, spots[1]);
        if (G.flash > 0) { ctx.globalAlpha = clamp(G.flash, 0, 1) * 0.4; rect(0, 0, W, H, '#fff'); ctx.globalAlpha = 1; }
    }
    function place(r, i, p) { // where to draw a rider
        const z = lerp(laneZ(i, p.x, false), laneZ(i, p.x, true), smooth(r.side || 0));
        r.sag = lerp(r.sag || 0, r.deep ? 5 : 0, 0.25);     // he sinks into a heap
        return { x: riderX(p.x, z), y: riderY(p.y, z) + Math.round(r.sag), z, fr: rig.draw(r.id, G.moods[i]), px: p.x, py: p.y };
    }
    function shadow(r, i, s, under) {
        const c = G.race.c, route = r.air ? (S.onDeck(c, r.x) && !under ? 'high' : 'low') : r.route;
        const g = S.groundY(c, route, s.px) + (r.air ? lump(i, s.px) : 0), up = clamp((s.py - g) / 2.4, 0, 1), y = riderY(g, s.z), w = Math.round(30 * (1 - up * 0.5));
        ctx.globalAlpha = 0.72 - up * 0.25; ctx.fillStyle = G.L.css.shadow;
        for (let q = -3; q <= 3; q++) { const hw = Math.round(w * Math.sqrt(1 - q * q / 12.5)); ctx.fillRect(s.x - hw, y + q, hw * 2, 1); }
        ctx.globalAlpha = 1;
    }
    function rider(r, i, s) {
        ctx.drawImage(s.fr.c, s.x - s.fr.ox, s.y - s.fr.oy);
        if (r.puffT > 0) { // a faceful of snow
            const x = s.x + s.fr.fx, y = s.y + s.fr.fy;     // clumps on the hat, cheek and chin; the screwed-up eyes stay in view
            for (const [a, b, q] of [[-7, 3, 3], [4, 5, 3], [-3, -8, 3], [5, -6, 2]]) {
                rect(x + a - q, y + b - q + 1, q * 2 + 1, q * 2 - 1, G.L.css.deep); rect(x + a - q + 1, y + b - q, q * 2 - 1, q * 2 + 1, G.L.css.deep);
                rect(x + a - q + 1, y + b - q + 1, q * 2 - 1, q * 2 - 1, '#fff');
            }
        }
    }
    // Which one is you? A gold ring on the snow round Ansel, in the front lane where nobody can cover
    // it, and the yellow arrow over his hat.
    function ring(r, s, under) {
        const c = G.race.c, on = r.air ? (S.onDeck(c, r.x) && !under ? 'high' : 'low') : r.route;
        const y = riderY(S.groundY(c, on, s.px) + (r.air ? lump(1, s.px) : 0), s.z) + 1, w = 41, h = 8;
        for (let q = -h; q <= h; q++) {
            const out = Math.round(w * Math.sqrt(1 - q * q / (h + 0.5) / (h + 0.5))), k = h - 2, inn = Math.abs(q) > k ? 0 : Math.round((w - 5) * Math.sqrt(1 - q * q / (k + 0.5) / (k + 0.5))), col = q > h - 1 ? '#c98a00' : '#ffe100';
            rect(s.x - out, y + q, out - inn, 1, col); rect(s.x + inn, y + q, out - inn, 1, col);
        }
    }
    let arrowPic = null;
    function arrow(spots) {
        const s = spots[1], w = 9;
        if (!arrowPic) {
            arrowPic = document.createElement('canvas'); arrowPic.width = 23; arrowPic.height = 18;
            const g = arrowPic.getContext('2d'), bar = (hw, y, n, col) => { g.fillStyle = col; g.fillRect(11 - hw, y, hw * 2 + 1, n); };
            for (let k = 0; k <= 14; k++) bar(Math.round(w * (1 - k / 14)) + 2, k + 2, 1, '#111a4a');
            bar(1, 16, 2, '#111a4a'); bar(w + 2, 0, 3, '#111a4a');
            for (let k = 0; k <= 11; k++) bar(Math.round((w - 1) * (1 - k / 11)), k + 3, 1, k < 2 ? '#fff27a' : '#ffe100');
        }
        // it hangs over the hat, and doesn't jump when the hat ducks
        G.arrowTop = G.arrowTop === undefined ? s.fr.top : lerp(G.arrowTop, s.fr.top, 0.12);
        const y = Math.max(20, s.y + Math.round(G.arrowTop) - 6 + Math.round(Math.sin(G.t * 5) * 1.5) - Math.round(Math.sin((G.bounce || 0) * Math.PI) * 7)), x = s.x + 4;
        // over somebody else's face it thins out, so it can't look like his
        const over = spots.some((o, i) => i !== 1 && x > o.x - 8 && x < o.x + 42 && y > o.y - 44 && y - 18 < o.y - 4);
        G.arrowA = lerp(G.arrowA === undefined ? 1 : G.arrowA, over ? 0.35 : 1, 0.15);
        ctx.globalAlpha = G.arrowA; ctx.drawImage(arrowPic, x - 11, y - 18); ctx.globalAlpha = 1;
    }
    function edgeFaces(spots) { // a little portrait for a rival who has left the picture
        G.race.riders.forEach((r, i) => {
            if (i === 1 || G.mode === 'title') return;
            const s = spots[i], off = s.x > W + 16 ? 1 : s.x < -30 ? -1 : 0;
            if (!off) return;
            const x = off > 0 ? W - 34 - G.pad.r : 6 + G.pad.l, y = Math.round(H * 0.3) + (i ? 36 : 0), f = rig.face(r.id, 24), b = ART.boxes[r.id];
            rect(x - 1, y - 1, 30, 30, INK); rect(x, y, 28, 28, '#fff'); rect(x + 2, y + 2, 24, 24, '#9ec4f7');
            if (f) ctx.drawImage(f[0], f[1], f[2], 24, 24, x + 2, y + 2, 24, 24);
            else ctx.drawImage(sheet.im, b[0] + HEAD[0], b[1] + HEAD[1], HEAD[2], HEAD[3], x + 3, y + 3, 23, 23);
            for (let k = 0; k < 5; k++) rect(off > 0 ? x + 31 + k : x - 4 - k, y + 9 + k, 1, 10 - k * 2, '#fff');
        });
    }
    const LETTERS = { U: '10001100011000110001100011000101110', P: '11110100011000111110100001000010000', A: '01110100011000111111100011000110001', H: '10001100011000111111100011000110001', '!': '00100001000010000100001000000000100' };
    function bubble(s) { // "UPPAH!" by his hat, as in the runner
        const big = G.bubble > 0.56 ? 0 : 1, w = 46, h = 15, x = Math.max(6, s.x - w - 12), y = Math.max(6, s.y + Math.round(G.arrowTop || -40) - 18 - (big ? 0 : -3));
        rect(x + 1, y - 1, w - 2, h + 2, INK); rect(x - 1, y + 1, w + 2, h - 2, INK); rect(x, y, w, h, INK);
        rect(x + 1, y + 1, w - 2, h - 2, '#fff'); rect(x + w - 10, y + h - 1, 6, 2, '#fff'); rect(x + w - 8, y + h + 1, 6, 2, INK); rect(x + w - 8, y + h, 5, 2, '#fff');
        [...'UPPAH!'].forEach((l, i) => { const m = LETTERS[l].padStart(35, '1'); for (let q = 0; q < 35; q++) if (m[q] === '1') rect(x + 5 + i * 6 + q % 5, y + 4 + (q / 5 | 0), 1, 1, '#e8332f'); });
    }
    function hand(down, s) { // the gesture, shown not told, just under him where you are already looking
        const x = s.x - 46, y = Math.min(H - 34, scrY(S.groundY(G.race.c, 'low', G.race.player.x), LANE) + 16) + (down ? 5 : -3);
        if (down) { ctx.globalAlpha = 0.6; for (const r of [15, 11]) { rect(x - r, y - 3, r * 2, 5, '#fff'); rect(x - r + 3, y - 6, r * 2 - 6, 11, '#fff'); } ctx.globalAlpha = 1; }
        const shape = ['...11.....', '..1221....', '..1221....', '..1221....', '..122111..', '..12212211', '1112212221', '1221222221', '1222222221', '.122222221', '..12222221', '..1222221.', '...122221.', '...111111.'];
        shape.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') rect(x - 8 + i * 2, y + j * 2 - 1, 2, 2, row[i] === '1' ? INK : '#ffd9b0'); });
    }

    // ── input: one finger anywhere, or a key ─────────────────────────────────────────────────
    // The newest finger counts, so a thumb resting on the glass never blocks a press; and a tap too
    // quick for one tick is remembered (G.tap) until the next one.
    let owner = null;
    const press = id => {
        audio();
        if (!panel.hidden) { togglePanel(false); return; }  // a tap beside the page of words only puts it away
        if (G.mode === 'title') start();
        owner = id; G.fresh = G.race.c.play === 'wings' ? !G.held && G.race.last : G.held || G.race.last;     // in game B letting go is what hops, so a second finger mustn't look like it
        G.held = G.tap = true;
        G.pressed = G.mode === 'done' ? G.finishT : -9;
    };
    const let_go = id => { if (owner === id) { audio(); owner = null; G.held = false; } };
    const drop = () => { owner = null; G.held = G.tap = G.fresh = false; };
    const stage = document.getElementById('stage');
    stage.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { stage.setPointerCapture(e.pointerId); } catch (x) {} press('p' + e.pointerId); });
    stage.addEventListener('pointerup', e => let_go('p' + e.pointerId));
    stage.addEventListener('pointercancel', e => let_go('p' + e.pointerId));
    stage.addEventListener('lostpointercapture', e => let_go('p' + e.pointerId));
    for (const n of ['touchstart', 'touchmove', 'touchend']) stage.addEventListener(n, e => e.preventDefault(), { passive: false }); // no scroll, zoom or long-press menu
    stage.addEventListener('contextmenu', e => e.preventDefault());
    const KEYS_HOLD = ['Space', 'ArrowUp', 'KeyW', 'Enter'];      // the runner's jump keys
    addEventListener('keydown', e => {
        if (e.target.closest && e.target.closest('#panel') && e.code !== 'Escape') return;
        if (e.repeat) { if (KEYS_HOLD.includes(e.code)) e.preventDefault(); return; }
        if (e.code === 'Escape' || e.code === 'KeyP') { if (panel.hidden) pause(!G.paused); else togglePanel(false); return; }
        if (e.code === 'KeyM') { setMute(!opt.mute); return; }
        if (!panel.hidden) return;
        if (G.ready) {                                      // Enter is AGAIN; the other jump keys go on hopping
            if (e.code === 'ArrowRight' || e.code === 'KeyN') { next(); return; }
            if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); again(); press(e.code); return; }
        }
        if (KEYS_HOLD.includes(e.code) && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (G.paused) pause(false); else press(e.code); }
    });
    addEventListener('keyup', e => let_go(e.code));
    addEventListener('blur', drop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); if (G.mode === 'race') pause(true); if (snd.ac) snd.ac.suspend().catch(() => {}); } });

    // ── buttons and the "Try it" panel ───────────────────────────────────────────────────────
    const $ = id => document.getElementById(id), panel = $('panel');
    // AGAIN, NEXT and the gear come up once the finish has been seen and the tapping has stopped, so
    // the last taps of a race can't skip it. Until then a press there is a hop, like anywhere else.
    const SEEN = 1.2, QUIET = 0.6, LATEST = 4;              // seconds
    function buttons() {
        if (G.mode !== 'done') G.ready = false;
        else if (!G.ready) G.ready = G.finishT > LATEST || G.finishT > SEEN && !G.held && G.finishT - G.pressed > QUIET;
        document.body.classList.toggle('ready', G.ready);
    }
    const start = () => { panel.hidden = true; G.hill = 0; drop(); begin('race', false, true); };
    const again = () => { panel.hidden = true; audio(); drop(); tally('again'); begin('race', false, true); G.tap = true; }; // same hill, same rivals, off the line with an uppah
    const next = () => { panel.hidden = true; audio(); drop(); if (trial()) { tally('other'); opt.game = other(); saveOpt(); G.hill = 0; begin('race', false, true); } else { G.hill = (G.hill + 1) % HILLS.length; begin('race'); } G.tap = true; };     // in a trial the other button swaps games, against the same rivals
    function pause(on) { if (G.mode !== 'race' && on) return; G.paused = on; if (!on) audio(); ui(); }
    function setMute(m) { opt.mute = m; saveOpt(); if (snd.out) snd.out.gain.value = m ? 0 : 0.5; ui(); }
    function togglePanel(on) { panel.hidden = !on; drop(); G.paused = on; if (on) fill(); ui(); }
    const CHOICES = [
        ['game', 'Which game', [['now', "Today's"], ['a', 'A: heaps'], ['b', 'B: wings']], 'A: press to go up, over the heap; hang on for a long one. B: hold to be heavy and fast downhill, let go on the way up to fly.', true],
        ['camera', 'Camera', [['moving', 'Moving'], ['fixed', 'Fixed']], 'The moving one rises and falls with you. Fixed only follows the hill.'],
        ['light', 'Light', [['sunset', 'Sunset'], ['afternoon', 'Afternoon'], ['night', 'Blue hour']], 'Sunset runs with your progress, not the clock.'],
        ['drive', 'Who drives Ansel', [['you', 'You'], ['ai', 'The AI']], 'It plays by the same rule with 50 ms of timing error. The hand shows what it presses.', true],
        ['wait', 'Rivals wait', [[true, 'Yes'], [false, 'No']], 'Far ahead, they sit up and wave. Same body, same physics.', true],
        ['hand', 'Show the hand', [['first', 'First race'], [true, 'Always'], [false, 'Never']], 'It presses when a good rider would.'],
        ['slow', 'Speed', [[false, 'Full'], [true, 'Half']], ''],
    ];
    function fill() {
        const box = $('choices'); box.textContent = '';
        for (let [key, label, list, note, restart] of CHOICES) {
            if (key === 'wait' && trial()) continue;        // nobody waits in the trials
            const row = document.createElement('fieldset'), lg = document.createElement('legend'); lg.textContent = label; row.append(lg);
            for (const [v, name] of list) {
                const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', String(opt[key] === v));
                b.onclick = () => { if (opt[key] === v) return; opt[key] = v; saveOpt(); fill(); if (restart) { begin(G.mode === 'title' ? 'title' : 'race', true); G.paused = true; } draw(1); };
                row.append(b);
            }
            const t = store.get('trials', {});
            if (key === 'game' && (t.a || t.b)) note += ' So far: ' + ['a', 'b'].map(k => k.toUpperCase() + ' raced ' + ((t[k] || {}).races || 0) + ' times, AGAIN picked ' + ((t[k] || {}).again || 0)).join('; ') + '.';
            if (note) { const p = document.createElement('p'); p.textContent = note; row.append(p); }
            box.append(row);
        }
        $('replay').disabled = !G.last;
    }
    function ui() {
        const done = G.mode === 'done';
        document.body.dataset.mode = G.mode; buttons();
        $('how').textContent = HOW[opt.game]; $('other').textContent = trial() ? 'TRY GAME ' + other().toUpperCase() : 'OTHER HILL';
        $('title').hidden = G.mode !== 'title'; $('end').hidden = !done; $('paused').hidden = !(G.paused && panel.hidden && G.mode === 'race');
        $('gear').hidden = G.mode === 'race' && !G.paused;  // a stray thumb must not stop the race and open a page of words
        $('mute').setAttribute('aria-pressed', String(opt.mute));
        if (done) {
            const p = G.race.player, best = store.get('best2', {})[G.race.c.id];
            $('place').textContent = ['', '1ST!', '2ND!', '3RD!'][G.place];
            $('end').dataset.place = G.place;
            $('times').textContent = p.done.toFixed(1) + ' SEC' + (G.record && !G.replaying ? '   NEW BEST!' : best ? '   BEST ' + best.toFixed(1) : '');
            $('hillname').textContent = G.race.c.name;
            $('nexthill').textContent = trial() ? 'TRY GAME ' + other().toUpperCase() : HILLS[(G.hill + 1) % HILLS.length].name;
        }
    }
    $('again').onclick = () => { if (G.ready) again(); }; $('next').onclick = () => { if (G.ready) next(); }; $('mute').onclick = () => setMute(!opt.mute);
    $('gear').onclick = () => togglePanel(panel.hidden); $('close').onclick = () => togglePanel(false);
    $('replay').onclick = () => { panel.hidden = true; G.paused = false; replay(); };
    $('restart').onclick = () => { panel.hidden = true; G.paused = false; begin('race', true); };
    $('other').onclick = () => { panel.hidden = true; G.paused = false; next(); };
    $('paused').onclick = () => pause(false);
    addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && e.detail) b.blur(); });     // after a click on a button, Space is a hop again

    // ── the loop: fixed 60 Hz ticks, drawn between them at whatever rate the screen has ──────
    let then = 0;
    function advance(dt) {
        G.t += dt;
        if (G.paused) return;
        const k = opt.slow ? 0.5 : 1;
        if (opt.slow) G.slowed = true;
        G.shake = Math.max(0, (G.shake || 0) - dt); G.flash = Math.max(0, (G.flash || 0) - dt * 3.5);
        if (G.mode === 'done') { G.finishT += dt; buttons(); }
        G.acc += dt * k;
        while (G.acc >= DT) { G.acc -= DT; const m = G.race; tick(); stepPuffs(DT); if (G.race !== m) break; }
    }
    function sizeSound() {
        if (!snd.ac || !snd.g) return;
        const r = G.race.player, on = G.mode !== 'title' && !G.paused && !r.air, v = r.v || 0;
        snd.g.gain.setTargetAtTime(on ? clamp(v / 70, 0, 0.16) * (r.done ? 0.4 : 1) : 0, snd.ac.currentTime, on ? 0.05 : 0.012);
        snd.f.frequency.setTargetAtTime((r.ice ? 1400 : 460) + v * 60, snd.ac.currentTime, 0.05);
    }
    function frame(now) {
        const dt = Math.min(0.1, (now - then) / 1000 || 0); then = now;
        const t0 = performance.now();
        advance(dt); draw(clamp(G.acc / DT, 0, 1)); sizeSound();
        G.work = performance.now() - t0;
        requestAnimationFrame(frame);
    }
    function pads() { // safe areas, in art pixels
        const cs = getComputedStyle(document.documentElement), k = W / window.innerWidth;
        G.pad = { l: Math.round(parseFloat(cs.getPropertyValue('--sal')) * k) || 0, r: Math.round(parseFloat(cs.getPropertyValue('--sar')) * k) || 0 };
    }
    addEventListener('resize', () => { resize(); pads(); if (G.race) draw(1); });
    // for tests, film strips and playing by eye: one tick with the finger up or down, or run to a point
    const bones = () => G.moods.forEach((m, i) => { RIG.step(m, mood(G.race.riders[i]), DT); m.at = G.t; });
    const one = held => {
        G.test = true; G.held = held; G.tap = G.fresh = false; if (G.mode === 'done') { G.finishT += DT; buttons(); } tick(); stepPuffs(DT); G.t += DT; bones();
        G.prev.forEach((p, i) => { p.x = G.race.riders[i].x; p.y = G.race.riders[i].y; });
    };
    G.debug = { opt, begin, draw, cam, one, HILLS, hills, replay, rig: () => rig,
        to(x, ctl) { let n = 0; while (G.race.player.x < x && n++ < 6000) one(ctl ? !!ctl(G.race.player, G.race) : true); G.jump = true; draw(1); return n; },
        size: () => [W, H] };
    loadArt().then(() => {
        if (location.search.indexOf('film') > 0) { const s = document.createElement('script'); s.src = 'film.js'; document.body.append(s); }
        resize(); pads(); begin('title'); requestAnimationFrame(t => { then = t; frame(t); }); })
        .catch(() => { $('title').textContent = 'Could not load the riders. Run make_art.py and pack_riders.py, then reload.'; });
})();
