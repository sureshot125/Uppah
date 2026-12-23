// The Great Snow Race: drawing, sound and input. The race itself lives in rules.js; nothing in
// here can change a result. Riders and the cabin are cut from the owner's mockups (make_art.py);
// everything else is painted per pixel at run time so the light can change through a race.
(function () {
    'use strict';
    const S = window.SnowRules, ART = window.SnowArt;
    const { clamp, lerp, smooth, DT, STEP, HILLS } = S;

    // ── options (the "Try it" panel) ─────────────────────────────────────────────────────────
    const store = {
        get(k, d) { try { const v = JSON.parse(localStorage.getItem('uppah.snowrace.' + k)); return v === null ? d : v; } catch (e) { return d; } },
        set(k, v) { try { localStorage.setItem('uppah.snowrace.' + k, JSON.stringify(v)); } catch (e) {} },
    };
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const opt = Object.assign({ camera: calm ? 'fixed' : 'moving', light: 'sunset', rule: 'spring', drift: true, wait: true, hand: false, slow: false, mute: false }, store.get('options', {}));
    const saveOpt = () => store.set('options', opt);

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
    // The light holds nearly still through forks and duck windows and catches up on open snow.
    function lightCurve(c) {
        const n = Math.ceil(c.length) + 1, a = new Float32Array(n);
        let sum = 0;
        for (let x = 0; x < n; x++) {
            const busy = c.lips.some(l => x > l.x - 12 && x < (l.fork ? l.end : l.x + 3)) || c.boughs.some(b => x > b.x - 9 && x < b.x + 2);
            sum += busy ? 0.25 : 1;
            a[x] = sum;
        }
        const full = a[Math.floor(c.length * 0.97)];
        return x => clamp(a[clamp(Math.round(x), 0, n - 1)] / full, 0, 1);
    }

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

    // ── riders: every pose is sampled from the mockup cut-out ────────────────────────────────
    // foot: the point that touches the snow; lean: the slope already in the drawing (degrees);
    // scarf: the part that flutters [right edge, bottom edge]; face: where snow lands on them.
    const GRID = 4.1;       // mockup pixels per art pixel
    const RIDER = {
        ansel: { foot: [122, 120], lean: 11, scarf: [132, 62], face: [188, 88], line: [21, 12, 32], head: [128, 0, 98, 112] },
        papa: { foot: [112, 112], lean: 9, scarf: [112, 56], face: [168, 78], line: [14, 14, 42], head: [102, 0, 98, 100] },
        snowman: { foot: [128, 112], lean: 6, scarf: [104, 60], face: [164, 80], line: [10, 52, 66], head: [88, 0, 122, 112] },
        gigi: { foot: [122, 122], lean: 11, scarf: [130, 60], face: [194, 90], line: [30, 14, 48], head: [104, 0, 122, 114] },
    };
    const NAMES_OF = { ansel: 'ANSEL', papa: 'PAPA', gigi: 'GIGI', snowman: 'SNOWMAN' };
    let sheet = null;
    const frames = new Map();
    function loadArt() {
        return new Promise((ok, no) => {
            const im = new Image();
            im.onload = () => {
                const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
                const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
                sheet = { im, w: im.width, h: im.height, px: new Uint32Array(x.getImageData(0, 0, im.width, im.height).data.buffer) };
                ok();
            };
            im.onerror = no; im.src = ART.sheet;
        });
    }
    // pose 'up' or 'tuck' (flattened, head low), at a tilt in 6 degree steps, flutter 0..3
    function riderFrame(id, pose, tilt, flut) {
        const a = clamp(Math.round(tilt / 6), -5, 5), key = id + pose + a + flut;
        let fr = frames.get(key);
        if (fr) return fr;
        const D = RIDER[id], [bx, by, bw, bh] = ART.boxes[id];
        const w = 84, h = 66, ox = 40, oy = 48;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'), im = x.createImageData(w, h), out = new Uint32Array(im.data.buffer);
        const rot = (a * 6 - D.lean) * Math.PI / 180, cs = Math.cos(rot), sn = Math.sin(rot);
        const tuck = pose === 'tuck', votes = new Map();
        const at = (u, v) => { // mockup offset from the foot -> pixel, 0 if clear
            if (tuck) { // squash along the snow's own slope: body a little, head and hat a lot
                const t = Math.tan(D.lean * Math.PI / 180);
                u /= 1.07;
                let up = -(v - u * t);
                up = up < 34 ? up / 0.82 : 41.5 + (up - 34) / 0.5;
                v = u * t - up;
            }
            let sx = D.foot[0] + u, sy = D.foot[1] + v;
            if (sx < D.scarf[0] && sy < D.scarf[1] - (sx < 60 ? 12 : 0)) {
                sy += Math.sin(flut * Math.PI / 2 + sx / 17) * 7 * (D.scarf[0] - sx) / D.scarf[0];
            }
            sx |= 0; sy |= 0;
            return sx < 0 || sy < 0 || sx >= bw || sy >= bh ? 0 : sheet.px[(sy + by) * sheet.w + sx + bx];
        };
        for (let py = 0; py < h; py++) for (let qx = 0; qx < w; qx++) {
            votes.clear();
            let clear = 0, best = 0, n = 0;
            for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
                const dx = (qx - ox + i * 0.32) * GRID, dy = (py - oy + j * 0.32) * GRID;
                const p = at(dx * cs + dy * sn, -dx * sn + dy * cs);
                if (p >>> 24 < 128) { clear++; continue; }
                const k = (votes.get(p) || 0) + 1; votes.set(p, k);
                if (k > n) { n = k; best = p; }
            }
            if (clear < 5) out[py * w + qx] = best | 0xff000000;
        }
        // a clean one-pixel outline
        const line = pack(D.line), src = out.slice();
        for (let py = 1; py < h - 1; py++) for (let qx = 1; qx < w - 1; qx++) {
            const i = py * w + qx;
            if (!src[i] && (src[i - 1] || src[i + 1] || src[i - w] || src[i + w])) out[i] = line;
        }
        x.putImageData(im, 0, 0);
        let top = 0; while (top < oy && !out.subarray(top * w, (top + 1) * w).some(v => v)) top++;
        const fcx = (D.face[0] - D.foot[0]), fcy = (D.face[1] - D.foot[1]) * (tuck ? 0.72 : 1);
        fr = { c, ox, oy, top: top - oy, fx: Math.round((fcx * cs - fcy * sn) / GRID), fy: Math.round((fcx * sn + fcy * cs) / GRID) };
        frames.set(key, fr);
        return fr;
    }

    // ── painted scenery ──────────────────────────────────────────────────────────────────────
    const pines = new Map(), budget = { n: 0, all: false };   // repaints allowed this frame
    function pine(L, size, kind) { // a layered fir with snow on every tier
        const key = size * 10 + kind, old = pines.get(key);
        if (old && (old.light === L.i || !(budget.all || budget.n-- > 0))) return old;
        const [w, h, tiers] = [[24, 38, 4], [38, 62, 5], [54, 92, 6]][size];
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'), im = x.createImageData(w, h), o = new Uint32Array(im.data.buffer);
        const R = S.rng(kind * 91 + size * 17 + 3), P = L.px, cx = w / 2, trunk = Math.round(h * 0.1);
        const bark = pack(L.rgb.pineD.map((v, i) => Math.round(lerp(v, [122, 74, 48][i], 0.62))));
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
        x.putImageData(im, 0, 0);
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
    const strip = h => { const c = document.createElement('canvas'); c.width = STRIP; c.height = h; const x = c.getContext('2d'), i = x.createImageData(STRIP, h); return [c, x, i, new Uint32Array(i.data.buffer)]; };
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
            const v = clamp(y / horizon, 0, 1) * bands, i = Math.floor(v), f = v - i;
            for (let x = 0; x < W; x++) o[y * W + x] = tone[Math.min(bands, i + (f * 16 > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0))];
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
        const sunY = horizon * lerp(0.2, 1.05, clamp(L.u / 0.72, 0, 1)), sunX = W * 0.78;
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
        const P = L.px, C = L.rgb, [fc, fx, fi, fo] = strip(150);
        const hazeAt = pack(C.haze.map((v, j) => Math.round(lerp(v, C.mtDark[j], 0.4))));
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
        fx.putImageData(fi, 0, 0);
        bg.far = fc;
    }
    function paintNear(L) { // two bands of distant firs, lighter behind
        const P = L.px, [nc, nx, ni, no] = strip(170);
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
        nx.putImageData(ni, 0, 0);
        bg.near = nc;
    }

    // ── the camera ───────────────────────────────────────────────────────────────────────────
    // World to screen: x runs right, y up, z toward the viewer. `el` is elevation in degrees.
    // SKEW leans each metre of depth left, so bars and lips show their width (it is why three
    // level riders stand on a diagonal; the start line, lips and finish share the same lean).
    const PX = 36, SKEW = 0.32, LANE = 2.1;
    const cam = { x: 0, el: 25, zoom: 0.86, S: PX, s: 0, c: 1, ax: 0, ay: 0, y: 0 };
    function cameraPlan(c) { // [x, elevation, zoom] keys along the hill
        const k = [[-10, 25, 1]];
        const add = (x, el, z) => { if (x > k[k.length - 1][0] + 0.5) k.push([x, el, z]); };
        const marks = c.lips.map(l => ({ x: l.x, l })).concat(c.boughs.filter(b => !b.limb).map(b => ({ x: b.x }))).sort((a, b) => a.x - b.x);
        for (const m of marks) {
            if (m.l && m.l.fork) {
                add(m.x - 17, 25, 1); add(m.x - 9, 19, 0.84); add(m.x + 3, 19, 0.84);
                add(m.x + 11, 34, 0.8); add(m.l.end - 9, 34, 0.8); add(m.l.end + 3, 25, 0.95);
            } else if (m.l) { add(m.x - 13, 25, 0.96); add(m.x - 7, 22, 0.88); add(m.l.end - 2, 22, 0.88); add(m.l.end + 5, 25, 0.98); }
            else { add(m.x - 11, 25, 0.98); add(m.x - 6, 21, 0.94); add(m.x + 1, 21, 0.94); add(m.x + 6, 25, 1); }
        }
        k.push([c.length + 60, 25, 1]);
        return x => {
            let i = 0; while (i < k.length - 2 && x > k[i + 1][0]) i++;
            const t = smooth((x - k[i][0]) / (k[i + 1][0] - k[i][0]));
            return [lerp(k[i][1], k[i + 1][1], t), lerp(k[i][2], k[i + 1][2], t)];
        };
    }
    function aim(px) {
        const [el, zoom] = opt.camera === 'moving' ? G.camPlan(px) : [25, 0.86];
        cam.el = el; cam.zoom = zoom; cam.S = PX * zoom;
        cam.s = Math.sin(el * Math.PI / 180); cam.c = Math.cos(el * Math.PI / 180);
        cam.ax = Math.round(W * (W > H ? 0.33 : 0.3));
        cam.ay = Math.round(H * ((W > H ? 0.665 : 0.6) - Math.max(0, el - 25) * 0.007));
        cam.x = Math.round(px * cam.S) / cam.S;             // whole art pixels, so nothing shimmers
        cam.y = -G.race.T.slope * Math.min(cam.x, G.race.c.length + 6); // follow the hill's grade, not every bump
    }
    const scrX = (x, z) => Math.round((x - cam.x - z * SKEW) * cam.S) + cam.ax;
    const scrY = (y, z) => Math.round(cam.ay - (y - cam.y) * cam.S * cam.c + z * cam.S * cam.s);

    // ── the hill, painted per pixel, near to far, so rises really hide what is behind them ───
    const TRACK = 3.2, TRACK_FORK = 1.95, LANE_FORK = 1.35, SPLIT = 1.5; // in a fork all six paths must fit
    function layout(c) { // where the track runs sideways: the two forks part and rejoin (looks only)
        const n = c.n, mid = new Float32Array(n), half = new Float32Array(n).fill(TRACK), lane = new Float32Array(n).fill(LANE);
        for (const f of c.forks) for (let i = Math.floor((f.x0 - 1) / STEP); i <= (f.end + 1) / STEP; i++) {
            const x = i * STEP, w = Math.min(smooth((x - f.x0 + 1) / 6.5), smooth((f.end + 1 - x) / 8));
            mid[i] = SPLIT * w; half[i] = lerp(TRACK, TRACK_FORK, w); lane[i] = lerp(LANE, LANE_FORK, w);
        }
        return { mid, half, lane };
    }
    const cell = x => clamp(Math.round(x / STEP), 0, G.race.c.n - 1);
    const laneZ = (i, x, high) => { const k = cell(x), L = G.lay; return (i - 1) * L.lane[k] + (high ? -L.mid[k] : L.mid[k]); };

    function paintHill(L) {
        const c = G.race.c, P = L.px, lay = G.lay, low = c.low, S1 = cam.S, n = c.n;
        const kx = 1 / S1, dz = 1 / (S1 * cam.s), hc = S1 * cam.c, slope = G.race.T.slope, len = c.length;
        ter.fill(0);
        const zNear = (H - cam.ay) / (S1 * cam.s) + 2.2, zFar = -7.2, steps = Math.ceil((zNear - zFar) / dz);
        const trail = G.trail;
        for (let sx = 0; sx < W; sx++) {
            let ymin = H;
            const wx0 = cam.x + (sx - cam.ax) * kx;
            for (let i = 0; i < steps && ymin > 0; i++) {
                const z = zNear - i * dz, wx = wx0 + z * SKEW;
                let f = wx / STEP; if (f < 0) f = 0; else if (f > n - 2) f = n - 2;
                const xi = f | 0, g = low[xi] + (low[xi + 1] - low[xi]) * (f - xi);
                const mid = lay.mid[xi], half = lay.half[xi], off = z - mid, base = -slope * Math.min(Math.max(wx, -20), len + 6);
                const tx = Math.floor(wx * PX), tz = Math.floor(z * PX * 0.42);
                const st = streak[((tz & 63) << 9) + (tx & 511)], sp = speck[((tz & 63) << 9) + (tx * 5 & 511)];
                let h, col, face = P.wall;
                if (off < half && off > -half) {
                    h = wx < 0 ? base : g;
                    const kind = c.surf[xi], rel = off / lay.lane[xi], ln = Math.round(rel), dl = Math.abs(rel - ln) * lay.lane[xi];
                    const rise = low[Math.min(n - 1, xi + 3)] - low[Math.max(0, xi - 3)] + slope * 0.6;
                    if (kind === 1) {                       // ice: smooth, long bright streaks
                        col = st > 196 ? P.iceHi : st > 96 ? P.iceMid : P.iceLo;
                        if (off > half - 0.14 || off < -half + 0.14) col = P.hi;
                    } else if (kind >= 2) {                 // soft snow: rows of scallops
                        const zz = z * 1.9 + Math.sin(wx * 0.9) * 0.22 + Math.sin(wx * 2.3 + 1) * 0.12, row = Math.floor(zz), rr = speck[(row * 7 + 90 & 63) << 9];
                        const a = wx * (0.62 + (rr & 63) * 0.006) + rr * 0.13, cel = Math.floor(a), big = speck[((row * 7 + 90 & 63) << 9) + (cel * 13 & 511)] / 255;
                        const u = a - cel, v = zz - row, arc = 1 - 4 * (u - 0.5) * (u - 0.5), bump = Math.max(0, arc * (0.45 + big * 0.55) - v * 0.5);
                        h += bump * (kind === 3 ? 0.36 : 0.2) + (kind === 3 ? 0.14 : 0.05);
                        col = v > 0.55 + arc * 0.32 ? P.powLo : v > 0.4 + arc * 0.32 && sp > 90 ? P.lo : sp > 236 ? P.mid : P.powHi;
                    } else {
                        const v = st + (rise > 0.03 ? 40 : rise < -0.05 ? -70 : 0);
                        col = v > 150 ? P.hi : v > 62 ? P.mid : P.lo;
                        if (dl > 0.2 && dl < 0.3) col = P.lo;           // the faint edges of each lane's track
                    }
                    if (ln >= -1 && ln <= 1 && dl < 0.3 && wx > 0 && trail[ln + 1][xi] & 1) col = kind === 1 ? (dl > 0.16 ? P.iceHi : col) : dl > 0.16 ? P.deep : P.lo;
                    if (wx > len && wx < len + 1.3) col = (Math.floor((wx - len) / 0.325) + Math.floor(z / 0.42 + 40)) & 1 ? 0xff2a1d1b : P.hi;
                    if (wx > -0.12 && wx < 0.12) col = 0xff3a3ad8;      // the red start line
                } else if (off <= -half) {                  // the far bank
                    const d = -half - off;
                    h = base + 0.12 + Math.min(d, 1.2) * 0.22 + d * 0.05 + st * 0.0006;
                    col = st > 118 ? P.bankHi : P.bankLo;
                } else {                                    // the near bank, cut away to follow the track
                    const d = off - half;
                    h = (wx < 0 ? base : g) - Math.min(d, 0.8) * 0.16 - d * 0.05 + st * 0.0005;
                    col = d < 0.12 ? P.deep : st > 130 ? P.bankHi : P.bankLo;
                }
                let y = Math.round(cam.ay - (h - cam.y) * hc + z * S1 * cam.s);
                if (y < 0) y = 0;
                if (y < ymin) {
                    let p = y * W + sx;
                    ter[p] = col;
                    if (ymin - y > 3) {                     // a step up seen from the front
                        for (let q = y + 1; q < ymin; q++) ter[p += W] = q < y + 2 ? col : face;
                    } else for (let q = y + 1; q < ymin; q++) ter[p += W] = col;
                    ymin = y;
                }
            }
        }
        terX.putImageData(terI, 0, 0);
    }

    const WOOD = ['#d98a45', '#b5652b', '#7f4220', '#4a2413'].map(hex);
    function paintShelf(L) { // the snowy timber deck over the brook. Returns false if none is in view.
        const c = G.race.c, P = L.px, lay = G.lay, S1 = cam.S, kx = 1 / S1, dz = 1 / (S1 * cam.s), hc = S1 * cam.c;
        const left = cam.x - cam.ax * kx - 2, right = cam.x + (W - cam.ax) * kx + 2;
        const fs = c.forks.filter(f => f.end > left && f.shelf < right);
        if (!fs.length) return false;
        sh.fill(0);
        const dim = 1 - 0.42 * clamp((L.u - 0.5) * 2, 0, 1), wood = WOOD.map(w => pack(w.map((v, i) => Math.round(v * dim + (i === 2 ? 26 * (1 - dim) : 0)))));
        for (const f of fs) for (let sx = 0; sx < W; sx++) {
            let ymin = -1;
            const wx0 = cam.x + (sx - cam.ax) * kx;
            for (let z = TRACK; z > -TRACK - SPLIT - 0.2; z -= dz) {
                const wx = wx0 + z * SKEW;
                if (wx < f.shelf || wx > f.end) continue;
                const xf = wx / STEP, xi = xf | 0, half = lay.half[xi], off = z + lay.mid[xi];
                if (off > half || off < -half) continue;
                let h = c.high[xi]; if (h !== h) continue;
                const h2 = c.high[xi + 1]; if (h2 === h2) h += (h2 - h) * (xf - xi);
                const tx = Math.floor(wx * PX), tz = Math.floor(z * PX * 0.42), st = streak[((tz + 20 & 63) << 9) + (tx & 511)];
                const ln = Math.round(off / lay.lane[xi]), dl = Math.abs(off / lay.lane[xi] - ln) * lay.lane[xi];
                let col = st > 128 ? P.hi : st > 48 ? P.mid : P.lo;
                if (dl > 0.2 && dl < 0.3) col = P.lo;
                if (dl < 0.3 && ln >= -1 && ln <= 1 && G.trail[ln + 1][xi] & 2) col = dl > 0.16 ? P.deep : P.lo;
                if (wx < f.shelf + 0.16) col = P.hi; else if (off < -half + 0.12) col = P.deep;
                const y = Math.round(cam.ay - (h - cam.y) * hc + z * S1 * cam.s);
                if (ymin < 0) {                             // the deck's near face: snow lip, beam, shadow
                    const room = Math.round((h - c.low[xi]) * hc), drip = 3 + (streak[(9 << 9) + (tx * 3 & 511)] >> 6);
                    const face = Math.min(room, drip + 9);
                    for (let q = 0; q < face && y + q < H; q++) {
                        if (y + q < 0) continue;
                        const post = Math.abs(((wx - f.shelf) % 6) - 0.25) < 0.2;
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
    // the striped duck bar, drawn in slices between lanes so riders pass under it
    function barSlice(b, z0, z1, L) {
        const c = G.race.c, g = S.groundY(c, 'low', b.x), lift = Math.round((b.lo - g) * cam.S * cam.c);
        const y0 = scrY(g, z0), y1 = scrY(g, z1);
        for (let y = y0; y < y1; y++) {
            const z = lerp(z0, z1, (y - y0) / (y1 - y0)), x = scrX(b.x, z), top = y - lift - 13;
            const s = Math.floor((z + 9) / 0.36) & 1;
            rect(x - 5, top - 2, 12, 17, INK);
            rect(x - 4, top + 4, 11, 10, s ? '#ffc91f' : '#33232a'); if (s) rect(x - 4, top + 11, 11, 3, '#e08a12');
            rect(x - 4, top - 2, 11, 6, L.css.hi); rect(x + 5, top + 2, 2, 2, L.css.lo);
        }
    }
    function barPost(b, z) {
        const g = S.groundY(G.race.c, 'low', b.x), x = scrX(b.x, z), y = scrY(g, z), h = Math.round((b.lo - g) * cam.S * cam.c) + 13;
        rect(x - 4, y - h, 11, h + 2, INK); rect(x - 3, y - h, 9, h + 1, '#b5652b'); rect(x - 3, y - h, 3, h + 1, '#d98a45'); rect(x + 3, y - h, 3, h + 1, '#7f4220');
    }
    function barShadow(b) {
        const g = S.groundY(G.race.c, 'low', b.x);
        ctx.globalAlpha = 0.45; ctx.fillStyle = G.L.css.shadow;
        for (let y = scrY(g, -TRACK); y < scrY(g, TRACK); y++) { const z = (y - scrY(g, 0)) / (cam.S * cam.s); ctx.fillRect(scrX(b.x, z) + 7, y, 9, 1); }
        ctx.globalAlpha = 1;
    }
    // a heavy pine limb across the upper arc of a fork: dark needles below, thick snow above
    function limb(b, z0, z1, L) {
        const y0 = scrY(b.lo, z0), y1 = scrY(b.lo, z1);
        for (let y = y0; y < y1; y++) {
            const z = lerp(z0, z1, (y - y0) / (y1 - y0)), x = scrX(b.x, z), k = Math.round((z + 9) * 23), n = i => speck[(k * 7 + i * 31 & 63) << 9 | (k * 13 + i * 57 & 511)] / 255;
            const tip = Math.min(1, (TRACK_FORK + 0.7 - z) / 1.5), lump = 0.8 + 0.2 * Math.sin(z * 5.2);
            for (const [lift, sc] of [[0, 1], [25, 0.72]]) {
                const w = Math.max(3, Math.round(15 * sc * lump * (0.3 + 0.7 * tip))), Y = y - lift - Math.round(3 * lump), th = Math.max(3, Math.round(9 * lump * (0.45 + 0.55 * tip)));
                for (let q = -w; q < w; q += 2) { const d = 4 + n(q) * 9 * (1 - Math.abs(q) / (w + 4)); rect(x + q, Y - 3, 2, d, n(q + 3) > 0.6 ? L.css.pineM : L.css.pineD); }
                rect(x - w + 1, Y - 5, w * 2 - 2, 4, L.css.lo);
                rect(x - w + 2, Y - th, w * 2 - 5, th - 3, L.css.hi); rect(x - w + 5, Y - th - 2, Math.max(1, w * 2 - 11), 3, L.css.hi);
            }
        }
    }
    function cabin(x, z, L, seed) {
        const [bx, by, bw, bh] = ART.boxes.cabin, w = Math.round(bw / 2.6), h = Math.round(bh / 2.6), gx = scrX(x, z), gy = scrY(-G.race.T.slope * Math.min(x, G.race.c.length + 6) + 0.6, z);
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
                vy: (o.vy || 1) * (0.4 + a), r: (o.r || 2) * (0.6 + a), t: 0, life: (o.life || 0.5) * (0.6 + RP() * 0.7) });
        }
    }
    function stepPuffs(dt) {
        for (let i = puffs.length - 1; i >= 0; i--) {
            const p = puffs[i]; p.t += dt;
            if (p.t > p.life) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; }
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 5 * dt;
        }
    }
    function drawPuffs(L) {
        for (const p of puffs) {
            const k = 1 - p.t / p.life, r = Math.max(1, Math.round(p.r * (0.5 + 0.5 * k))), x = scrX(p.x, p.z), y = scrY(p.y, p.z);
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
    const jingle = place => (place === 1 ? [523, 659, 784, 1047, 1319] : place === 2 ? [523, 659, 784, 659] : [440, 523, 440]).forEach((f, i) => note(f, i * 0.1, 0.22, 0.12));

    // ── the game ─────────────────────────────────────────────────────────────────────────────
    // mode: 'title' (bots race behind the title, Ansel's hand shows the gesture), 'race', 'done'
    const G = window.SnowRace = { mode: 'title', t: 0, hill: 0, game: 0, acc: 0, held: false, race: null, L: null, last: null, replaying: null };
    const tune = () => ({ rule: opt.rule, drift: opt.drift, kAir: opt.drift ? S.TUNE.kAir : S.TUNE.kTuck, powder: opt.drift, wait: opt.wait });
    function begin(mode, again) {
        const keep = again && G.setup, seed = keep ? G.setup.seed : (Math.random() * 1e9) >>> 0;
        G.setup = keep ? G.setup : { seed, near: G.game % 2 ? 'gigi' : 'papa' };
        if (!keep) G.game++;
        G.mode = mode; G.replaying = null; G.paused = false;
        G.race = new S.Race({ hill: HILLS[G.hill], seed: G.setup.seed, near: G.setup.near, far: 'snowman', tune: tune() });
        const c = G.race.c;
        G.pilot = mode === 'title' ? S.makeBot({ sigma: 0.03, fixed: 1 }, c, seed) : null;
        G.lay = layout(c); G.light = lightCurve(c); G.camPlan = cameraPlan(c);
        G.trail = [0, 1, 2].map(() => new Uint8Array(c.n));
        G.prev = G.race.riders.map(r => ({ x: r.x, y: r.y }));
        G.pre = mode === 'title' ? 0 : 0.7;                 // a short breath on the line, then go
        G.acc = 0; G.finishT = 0; G.flash = 0; puffs.length = 0;
        G.spots = plant(c); G.jump = true;
        ui();
    }
    // Trees and cabins, always the same for a hill. Kept clear of lips so take-offs read.
    function plant(c) {
        const R = S.rng(c.length * 7), out = [];
        for (let x = -14; x < c.length + 44; x += 1.5 + R() * 2.6) {
            const lip = c.lips.some(l => x > l.x - 5 && x < l.x + 5);
            out.push({ x, z: -4.5 - R() * 2.5, size: lip ? 0 : R() < 0.45 ? 2 : 1, kind: R() * 5 | 0 });
        }
        for (const [x, s] of [[24, 0.1], [92, 0.5], [148, 0.8]]) out.push({ x, z: -6.7, cabin: s });
        for (let i = 0; i < 5; i++) out.push({ x: c.length + 2 + i * 6.3, z: -6.7 + (i % 2) * 0.8, cabin: i * 0.23 });
        for (let x = 4; x < c.length + 30; x += 17 + R() * 16) if (!c.lips.some(l => x > l.x - 12 && x < l.end + 3) && !c.boughs.some(b => Math.abs(b.x - x) < 9)) out.push({ x, z: 5.9 + R() * 0.8, size: 0, kind: R() * 5 | 0, front: true });
        return out.sort((a, b) => a.z - b.z);
    }

    function tick() {
        const race = G.race, c = race.c;
        race.riders.forEach((r, i) => { G.prev[i].x = r.x; G.prev[i].y = r.y; });
        const held = G.mode === 'title' ? G.pilot(race.player, race.T) : G.replaying ? G.replaying(race.tick) : race.player.done ? false : G.held;
        G.shown = held;
        race.step(held);
        race.riders.forEach(lean);
        race.riders.forEach((r, i) => {
            const a = Math.round(G.prev[i].x / STEP), b = Math.round(r.x / STEP);
            if (!r.air) for (let k = a; k <= b && k < c.n; k++) G.trail[i][k] |= r.route === 'high' ? 2 : 1;
            const z = laneZ(i, r.x, r.route === 'high'), v = r.air ? r.vx : r.v, me = i === 1;
            const soft = r.surf === 'drift' || r.surf === 'powder';
            if (!r.air && v > 3 && race.tick % (soft ? 2 : 5) === i % 2) puff(r.x - (soft ? -0.5 : 0.8), r.y, z + 0.15, soft ? 2 : 1, soft ? { vx: v * 0.75, vy: 2.4, r: 2.6, life: 0.5 } : { vx: v * 0.25, vy: 1.1, r: 1.8, life: 0.45 });
            for (const e of r.events) {
                if (e.type === 'launch') { puff(r.x - 0.4, r.y, z, 6 + e.charge * 8 | 0, { vx: v * 0.5, vy: 2, r: 2.4, life: 0.6 }); if (me) { whoosh(500, 1500 + e.charge * 1400, 0.45, 0.35); note(280, 0, 0.2, 0.07, 'triangle', 420 + e.charge * 420); } }
                if (e.type === 'land') { puff(r.x, r.y, z, clamp(e.hit * 3 | 0, 4, 18), { w: 1.2, sp: 5, vx: v * 0.6, vy: 1.9, r: 2.6, life: 0.55 }); if (me) { whoosh(420, 120, 0.22, clamp(e.hit * 0.13, 0.12, 0.6)); note(120, 0, 0.12, 0.12, 'sine', 60); } }
                if (e.type === 'brush') { puff(r.x + 0.4, r.y + 0.7, z, 16, { w: 0.9, sp: 4, vx: v * 0.5, vy: 2, r: 3, life: 0.7 }); if (me) { whoosh(1800, 500, 0.3, 0.5); G.shake = 0.18; } }
                if (e.type === 'finish' && me && G.mode === 'race') finish();
            }
        });
        if (G.mode === 'title' && race.player.x > c.length + 14) { G.hill = (G.hill + 1) % HILLS.length; begin('title'); }
    }
    function lean(r) { // looks only: slide sideways toward the shelf during the hop, and tip with the snow
        const c = G.race.c, high = r.route === 'high' || (r.air && S.onShelf(c, r.x) && r.y > S.groundY(c, 'high', r.x) - 0.3);
        const want = high || (r.air && c.forks.some(f => r.x > f.x0 && r.x < f.shelf + 1)) ? 1 : 0;
        const tilt = r.air ? -Math.atan2(r.vy, r.vx) * 180 / Math.PI * 0.8 - 4 : -Math.atan(S.slopeAt(c, r.route, r.x)) * 180 / Math.PI * 0.9;
        r.side = (r.side || 0) + clamp(want - (r.side || 0), -0.05, 0.05);
        r.tilt = r.tilt === undefined ? tilt : r.tilt + clamp(tilt - r.tilt, -3, 3);
    }
    function finish() {
        G.mode = 'done'; G.finishT = 0; G.flash = 1;
        const race = G.race, me = race.order().find(o => o.id === 'ansel');
        if (!G.replaying) {
            G.last = { hill: G.hill, setup: Object.assign({}, G.setup), edges: race.edges.slice(), tune: Object.assign({}, race.T) };
            const best = store.get('best', {}), id = race.c.id, t = race.player.done;
            G.record = !best[id] || t < best[id];
            if (G.record && opt.drift && opt.rule === 'spring') { best[id] = Math.round(t * 100) / 100; store.set('best', best); }
        }
        G.place = me.place;
        jingle(me.place);
        ui();
    }
    // Same race, same inputs: compare cameras and light on an identical run.
    function replay() {
        const l = G.last; if (!l) return;
        G.hill = l.hill; G.setup = Object.assign({}, l.setup);
        begin('race', true);
        G.race = new S.Race({ hill: HILLS[l.hill], seed: l.setup.seed, near: l.setup.near, far: 'snowman', tune: l.tune });
        G.replaying = S.replayer(l.edges);
        ui();
    }

    // ── one frame ────────────────────────────────────────────────────────────────────────────
    function draw(alpha) {
        const race = G.race, c = race.c, pos = race.riders.map((r, i) => ({ x: lerp(G.prev[i].x, r.x, alpha), y: lerp(G.prev[i].y, r.y, alpha) }));
        const px = pos[1].x;
        aim(px);
        const u = opt.light === 'sunset' ? G.light(px) : opt.light === 'afternoon' ? 0 : 1;
        const L = G.L = lightAt(u);
        budget.n = 1; budget.all = !!G.jump; G.jump = false;
        paintBackground(L);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(bg.sky, 0, 0);
        if (G.shake > 0 && opt.camera === 'moving' && !calm) ctx.translate(0, Math.round(Math.abs(Math.sin(G.t * 45)) * 2)); // downward only, so no edge shows
        const lift = Math.round((cam.el - 25) * -0.7);
        for (const [im, par, y] of [[bg.far, 1.4, bg.horizon - 88], [bg.near, 5, bg.horizon - 58]]) {
            const o = -(Math.round(px * par) % STRIP);
            for (let x = o; x < W; x += STRIP) ctx.drawImage(im, x, y + lift);
            rect(0, y + lift + im.height - 1, W, H, im === bg.near ? L.css.fir1 : L.css.haze);
        }
        const left = cam.x - cam.ax / cam.S - 3, right = cam.x + (W - cam.ax) / cam.S + 3;
        paintHill(L);
        ctx.drawImage(terC, 0, 0);
        const bankY = (x, z) => scrY(-race.T.slope * Math.min(x, c.length + 6) + 0.55, z);
        for (const o of G.spots) {
            if (o.front || o.x < left - 3 || o.x > right + 5) continue;
            if (o.cabin !== undefined) { cabin(o.x, o.z, L, o.cabin); continue; }
            const p = pine(L, o.size, o.kind);
            ctx.drawImage(p, scrX(o.x, o.z) - (p.width >> 1), bankY(o.x, o.z) - p.height + 2);
        }
        // timber posts holding the shelf up, behind anyone on the brook
        for (const f of c.forks) for (let x = f.shelf + 0.4; x < f.end - 7; x += 6) if (x > left && x < right) {
            const z = TRACK_FORK - SPLIT, a = scrX(x, z), y0 = scrY(S.groundY(c, 'high', x), z), y1 = scrY(S.groundY(c, 'low', x), z);
            rect(a - 3, y0, 7, y1 - y0 + 1, INK); rect(a - 2, y0, 5, y1 - y0, css(WOOD[1])); rect(a - 2, y0, 2, y1 - y0, css(WOOD[0]));
        }
        for (const l of c.lips) if (l.x > left - 2 && l.x < right + 2) flag(l.x, -TRACK - 0.1, G.t, '#ff7a1c');
        const bars = c.boughs.filter(b => !b.limb && b.x > left - 2 && b.x < right + 2), limbs = c.boughs.filter(b => b.limb && b.x > left - 2 && b.x < right + 2);
        bars.forEach(barShadow);
        for (const b of bars) { barPost(b, -TRACK - 0.1); barSlice(b, -TRACK - 0.1, -LANE, L); }
        for (const b of limbs) { // the tree it grows from
            const p = pine(L, 2, 1), x = scrX(b.x, -TRACK - 0.8), y = bankY(b.x, -TRACK - 0.8);
            ctx.drawImage(p, x - 40, y - 130, 80, 136);
        }
        if (0 > left - 3) { flag(0, -TRACK - 0.1, G.t, '#e23b3b', 40); }
        if (c.length < right + 3) flag(c.length + 0.6, -TRACK - 0.1, G.t, 'check', 46);

        // riders, far lane to near lane; anyone down on the brook goes behind the shelf
        const under = r => S.onShelf(c, r.x) && r.route !== 'high' && (!r.air || r.y < S.groundY(c, 'high', r.x) - 0.3);
        const spots = race.riders.map((r, i) => place(r, i, pos[i]));
        race.riders.forEach((r, i) => shadow(r, i, spots[i], under(r)));
        race.riders.forEach((r, i) => { if (under(r)) rider(r, i, spots[i]); });
        if (paintShelf(L)) ctx.drawImage(shC, 0, 0);
        race.riders.forEach((r, i) => { if (!under(r) && S.onShelf(c, r.x)) shadow(r, i, spots[i], false); });
        const cuts = [-LANE, 0, LANE, TRACK + 0.1];
        race.riders.forEach((r, i) => {
            if (!under(r)) rider(r, i, spots[i]);
            bars.forEach(b => barSlice(b, cuts[i], cuts[i + 1], L));
            limbs.forEach(b => limb(b, i === 0 ? -TRACK - 0.6 : cuts[i - 1] + 0.4, cuts[i] + 0.4, L));
        });
        bars.forEach(b => barPost(b, TRACK + 0.1));
        for (const l of c.lips) if (l.x > left - 2 && l.x < right + 2) flag(l.x, TRACK + 0.1, G.t + 0.3, '#ff7a1c');
        if (0 > left - 3) flag(0, TRACK + 0.1, G.t + 0.4, '#e23b3b', 40);
        if (c.length < right + 3) flag(c.length + 0.6, TRACK + 0.1, G.t + 0.4, 'check', 46);
        drawPuffs(L);
        for (const o of G.spots) if (o.front && o.x > left - 2 && o.x < right + 2) { const p = pine(L, 0, o.kind); ctx.drawImage(p, scrX(o.x, o.z) - 12, scrY(S.groundY(c, 'low', o.x) - 0.3, o.z) - 26); }

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        arrow(spots[1]);
        edgeFaces(spots);
        if (G.mode === 'title' || opt.hand) hand(G.shown);
        if (G.flash > 0) { ctx.globalAlpha = clamp(G.flash, 0, 1) * 0.85; rect(0, 0, W, H, '#fff'); ctx.globalAlpha = 1; }
    }
    function place(r, i, p) { // where to draw a rider, and in which pose
        const z = lerp(laneZ(i, p.x, false), laneZ(i, p.x, true), smooth(r.side || 0));
        const squash = !r.air && r.landT < 0.13, pose = (r.held && !r.air) || squash ? 'tuck' : 'up';
        const soft = r.surf === 'drift' && !r.air ? 3 : r.surf === 'powder' && !r.air ? 1 : 0;
        const fr = riderFrame(r.id, pose, clamp(r.tilt === undefined ? 7 : r.tilt, -28, 28), r.done && r.v < 1 ? 0 : Math.floor(G.t * (6 + r.v * 0.5) + i) & 3);
        const bob = G.pre > 0 ? Math.round(Math.abs(Math.sin(G.t * 11 + i)) * -2) : 0;
        return { x: scrX(p.x, z), y: scrY(p.y, z) + soft + bob, z, fr, px: p.x, py: p.y };
    }
    function shadow(r, i, s, under) {
        const c = G.race.c, route = r.air ? (S.onShelf(c, r.x) && !under && r.y > S.groundY(c, 'high', r.x) ? 'high' : 'low') : r.route;
        const g = S.groundY(c, route, s.px), up = clamp((s.py - g) / 3, 0, 1), y = scrY(g, s.z), w = Math.round(24 * (1 - up * 0.45));
        ctx.globalAlpha = 0.72 - up * 0.2; ctx.fillStyle = G.L.css.shadow;
        for (let q = -3; q <= 3; q++) { const hw = Math.round(w * Math.sqrt(1 - q * q / 12.5)); ctx.fillRect(s.x - hw, y + q + Math.round(0), hw * 2, 1); }
        ctx.globalAlpha = 1;
    }
    function rider(r, i, s) {
        ctx.drawImage(s.fr.c, s.x - s.fr.ox, s.y - s.fr.oy);
        if (r.puffT > 0) { // a faceful of snow
            const x = s.x + s.fr.fx, y = s.y + s.fr.fy;
            rect(x - 5, y - 2, 11, 6, INK); rect(x - 4, y - 4, 9, 9, '#fff'); rect(x - 6, y - 1, 13, 4, '#fff'); rect(x - 2, y - 1, 2, 2, INK); rect(x + 3, y - 1, 2, 2, INK);
        }
        if (r.wave && !r.air) { // looking back: a mitten in the air
            const k = Math.round(Math.sin(G.t * 12) * 2), col = { snowman: '#8a5a34', papa: '#2f6fe0', gigi: '#a062e0' }[r.id];
            const x = s.x - 4, y = s.y + s.fr.top + 9;
            if (r.id === 'snowman') for (const [w, c2] of [[2, INK], [0, col]]) { // a twig
                rect(x - w / 2, y - 12 - w / 2, 2 + w, 13 + w, c2); rect(x + k - 4 - w / 2, y - 16 - w / 2, 2 + w, 4 + w, c2); rect(x + k - w / 2, y - 18 - w / 2, 2 + w, 7 + w, c2); rect(x + k + 4 - w / 2, y - 16 - w / 2, 2 + w, 4 + w, c2); rect(x + k - 3 - w / 2, y - 13 - w / 2, 8 + w, 2 + w, c2);
            } else { rect(x - 1, y - 11, 6, 13, INK); rect(x - 2 + k, y - 18, 9, 9, INK); rect(x, y - 11, 4, 13, col); rect(x - 1 + k, y - 17, 7, 7, col); rect(x - 1 + k, y - 11, 7, 2, '#fff'); }
        }
    }
    function arrow(s) {
        const y = Math.max(20, s.y + s.fr.top - 5 + Math.round(Math.sin(G.t * 5))), x = s.x - 12;
        const w = 9;
        for (let k = 0; k <= 14; k++) { const hw = Math.round(w * (1 - k / 14)) + 2; rect(x - hw, y - 16 + k, hw * 2 + 1, 1, '#111a4a'); }
        rect(x - 1, y - 2, 3, 2, '#111a4a'); rect(x - w - 2, y - 18, w * 2 + 5, 3, '#111a4a');
        for (let k = 0; k <= 11; k++) { const hw = Math.round((w - 1) * (1 - k / 11)); rect(x - hw, y - 15 + k, hw * 2 + 1, 1, k < 2 ? '#fff27a' : '#ffe100'); }
    }
    function edgeFaces(spots) { // a little portrait for a rival who has left the picture
        G.race.riders.forEach((r, i) => {
            if (i === 1 || G.mode === 'title') return;
            const s = spots[i], off = s.x > W + 16 ? 1 : s.x < -30 ? -1 : 0;
            if (!off) return;
            const x = off > 0 ? W - 34 - G.pad.r : 6 + G.pad.l, y = Math.round(H * 0.3) + (i ? 36 : 0), h = RIDER[r.id].head, b = ART.boxes[r.id];
            rect(x - 1, y - 1, 30, 30, INK); rect(x, y, 28, 28, '#fff'); rect(x + 2, y + 2, 24, 24, '#9ec4f7');
            ctx.drawImage(sheet.im, b[0] + h[0], b[1] + h[1], h[2], h[3], x + 3, y + 3, 23, 23);
            for (let k = 0; k < 5; k++) rect(off > 0 ? x + 31 + k : x - 4 - k, y + 9 + k, 1, 10 - k * 2, '#fff');
        });
    }
    function hand(down) { // the gesture, shown not told
        const x = Math.round(W * 0.1) + G.pad.l, y = H - 40 + (down ? 5 : -3);
        if (down) { ctx.globalAlpha = 0.6; for (const r of [15, 11]) { rect(x - r, y - 3, r * 2, 5, '#fff'); rect(x - r + 3, y - 6, r * 2 - 6, 11, '#fff'); } ctx.globalAlpha = 1; }
        const shape = ['...11.....', '..1221....', '..1221....', '..1221....', '..122111..', '..12212211', '1112212221', '1221222221', '1222222221', '.122222221', '..12222221', '..1222221.', '...122221.', '...111111.'];
        shape.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') rect(x - 8 + i * 2, y + j * 2 - 1, 2, 2, row[i] === '1' ? INK : '#ffd9b0'); });
    }

    // ── input: one finger anywhere, or a key. The first one down owns the gesture ────────────
    let owner = null;
    const press = id => { audio(); if (G.mode === 'title') start(); if (owner === null) { owner = id; G.held = true; } };
    const let_go = id => { if (owner === id) { owner = null; G.held = false; } };
    const drop = () => { owner = null; G.held = false; };
    const stage = document.getElementById('stage');
    stage.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { stage.setPointerCapture(e.pointerId); } catch (x) {} press('p' + e.pointerId); });
    stage.addEventListener('pointerup', e => let_go('p' + e.pointerId));
    stage.addEventListener('pointercancel', e => let_go('p' + e.pointerId));
    stage.addEventListener('lostpointercapture', e => let_go('p' + e.pointerId));
    for (const n of ['touchstart', 'touchmove', 'touchend']) stage.addEventListener(n, e => e.preventDefault(), { passive: false }); // no scroll, zoom or long-press menu
    stage.addEventListener('contextmenu', e => e.preventDefault());
    const KEYS_HOLD = ['Space', 'ArrowDown', 'KeyS', 'Enter'];
    addEventListener('keydown', e => {
        if (e.target.closest && e.target.closest('#panel') && e.code !== 'Escape') return;
        if (e.code === 'Escape' || e.code === 'KeyP') { if (panel.hidden) pause(!G.paused); else togglePanel(false); return; }
        if (e.code === 'KeyM') { setMute(!opt.mute); return; }
        if (e.repeat) { if (KEYS_HOLD.includes(e.code)) e.preventDefault(); return; }
        if (G.mode === 'done' && G.finishT > 0.6) {
            if (e.code === 'ArrowRight' || e.code === 'KeyN') { next(); return; }
            if (e.target.tagName !== 'BUTTON' && KEYS_HOLD.includes(e.code)) { e.preventDefault(); again(); return; }
            return;
        }
        if (KEYS_HOLD.includes(e.code) && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (G.paused) pause(false); else press(e.code); }
    });
    addEventListener('keyup', e => let_go(e.code));
    addEventListener('blur', drop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); if (G.mode === 'race') pause(true); if (snd.ac) snd.ac.suspend().catch(() => {}); } });

    // ── buttons and the "Try it" panel ───────────────────────────────────────────────────────
    const $ = id => document.getElementById(id), panel = $('panel');
    const start = () => { G.hill = 0; drop(); begin('race'); };
    const again = () => { drop(); begin('race', true); };
    const next = () => { drop(); G.hill = (G.hill + 1) % HILLS.length; begin('race'); };
    function pause(on) { if (G.mode !== 'race' && on) return; G.paused = on; if (!on) audio(); ui(); }
    function setMute(m) { opt.mute = m; saveOpt(); if (snd.out) snd.out.gain.value = m ? 0 : 0.5; ui(); }
    function togglePanel(on) { panel.hidden = !on; drop(); G.paused = on; if (on) fill(); ui(); }
    const CHOICES = [
        ['camera', 'Camera', [['moving', 'Moving'], ['fixed', 'Fixed']], 'The moving one drops low to show a lip, then lifts to show both trails.'],
        ['light', 'Light', [['sunset', 'Sunset'], ['afternoon', 'Afternoon'], ['night', 'Blue hour']], 'Sunset runs with your progress, not the clock.'],
        ['rule', 'Letting go', [['spring', 'Spring'], ['window', 'Window']], 'Spring: any release hops, a well-timed one soars. Window: the draft\'s rule, release on the ramp or slide.', true],
        ['drift', 'In the dips', [[true, 'Drifts and ice'], [false, 'Plain snow']], 'Plain snow is the draft as written. Try holding all the way down.', true],
        ['wait', 'Rivals wait', [[true, 'Yes'], [false, 'No']], 'Far ahead, they sit up and wave. Same body, same physics.', true],
        ['hand', 'Show the hand', [[false, 'No'], [true, 'Yes']], ''],
        ['slow', 'Speed', [[false, 'Full'], [true, 'Half']], ''],
    ];
    function fill() {
        const box = $('choices'); box.textContent = '';
        for (const [key, label, list, note, restart] of CHOICES) {
            const row = document.createElement('fieldset'), lg = document.createElement('legend'); lg.textContent = label; row.append(lg);
            for (const [v, name] of list) {
                const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', String(opt[key] === v));
                b.onclick = () => { opt[key] = v; saveOpt(); fill(); if (restart) { begin(G.mode === 'title' ? 'title' : 'race', true); G.paused = true; } draw(1); };
                row.append(b);
            }
            if (note) { const p = document.createElement('p'); p.textContent = note; row.append(p); }
            box.append(row);
        }
        $('replay').disabled = !G.last;
    }
    function ui() {
        const done = G.mode === 'done';
        document.body.dataset.mode = G.mode;
        $('title').hidden = G.mode !== 'title'; $('end').hidden = !done; $('paused').hidden = !(G.paused && panel.hidden && G.mode === 'race');
        $('mute').setAttribute('aria-pressed', String(opt.mute));
        if (done) {
            const p = G.race.player, best = store.get('best', {})[G.race.c.id];
            $('place').textContent = ['', '1ST!', '2ND!', '3RD!'][G.place];
            $('end').dataset.place = G.place;
            $('times').textContent = p.done.toFixed(1) + ' SEC' + (best ? '   BEST ' + best.toFixed(1) : '');
            $('hillname').textContent = G.race.c.name;
            $('nexthill').textContent = HILLS[(G.hill + 1) % HILLS.length].name;
        }
    }
    $('again').onclick = again; $('next').onclick = next; $('mute').onclick = () => setMute(!opt.mute);
    $('gear').onclick = () => togglePanel(panel.hidden); $('close').onclick = () => togglePanel(false);
    $('replay').onclick = () => { panel.hidden = true; G.paused = false; replay(); };
    $('restart').onclick = () => { panel.hidden = true; G.paused = false; begin('race', true); };
    $('other').onclick = () => { panel.hidden = true; G.paused = false; next(); };
    $('paused').onclick = () => pause(false);

    // ── the loop: fixed 60 Hz ticks, drawn between them at whatever rate the screen has ──────
    let then = 0;
    function advance(dt) {
        G.t += dt;
        if (G.paused) return;
        const k = opt.slow ? 0.5 : 1;
        if (G.pre > 0) { G.pre -= dt; return; }
        G.shake = Math.max(0, (G.shake || 0) - dt); G.flash = Math.max(0, (G.flash || 0) - dt * 3.5);
        if (G.mode === 'done') { G.finishT += dt; }
        G.acc += dt * k;
        while (G.acc >= DT) { G.acc -= DT; const m = G.race; tick(); stepPuffs(DT); if (G.race !== m) break; }
    }
    function sizeSound() {
        if (!snd.ac || !snd.g) return;
        const r = G.race.player, on = G.mode !== 'title' && !G.paused && !r.air && G.pre <= 0, v = r.v || 0;
        snd.g.gain.setTargetAtTime(on ? clamp(v / 60, 0, 0.16) * (r.held ? 0.7 : 1.1) : 0, snd.ac.currentTime, 0.05);
        snd.f.frequency.setTargetAtTime((r.surf === 'ice' ? 1500 : r.surf === 'snow' ? 500 : 260) + v * 60, snd.ac.currentTime, 0.05);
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
    // for tests and screenshots: run to a point on the hill with a scripted finger
    G.debug = { opt, begin, tick, draw, riderFrame, lightAt, cam, KEYS, HILLS, replay, S,
        to(x, ctl) { G.pre = 0; let n = 0; while (G.race.player.x < x && n++ < 6000) { G.held = ctl ? !!ctl(G.race.player, G.race) : true; tick(); stepPuffs(DT); G.t += DT; } G.prev.forEach((p, i) => { p.x = G.race.riders[i].x; p.y = G.race.riders[i].y; }); G.jump = true; draw(1); return n; }, paintHill, paintShelf, paintBackground, aim,
        size: () => [W, H] };
    loadArt().then(() => { resize(); pads(); begin('title'); requestAnimationFrame(t => { then = t; frame(t); }); })
        .catch(() => { $('title').textContent = 'Could not load the riders. Run make_art.py, then reload.'; });
})();
