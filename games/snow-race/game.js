// Ansel & Frosty's Bellywhopping: drawing, sound and input. The race itself lives in rules.js; nothing in
// here can change a result. The family are sprites (art/riders), the snowman and cabin are cut from the owner's mockups (make_art.py);
// everything else is painted per pixel at run time so the light can change through a race.
(function () {
    'use strict';
    const S = window.SnowRules, ART = window.SnowArt, RIG = window.SnowSprites, PLACES = window.SnowPlaces;
    const { clamp, lerp, smooth, DT, STEP, HILLS } = S;

    // ── options (the "Try it" panel) ─────────────────────────────────────────────────────────
    const visit = {};       // where the browser keeps nothing, it is kept for this visit at least
    const store = {
        get(k, d) { try { const v = JSON.parse(k in visit ? visit[k] : localStorage.getItem('uppah.snowrace.' + k)); return v === null ? d : v; } catch (e) { return d; } },
        set(k, v) { const s = JSON.stringify(v); try { localStorage.setItem('uppah.snowrace.' + k, s); delete visit[k]; } catch (e) { visit[k] = s; } },
    };
    const book = k => { const b = store.get(k, {}); return b && typeof b === 'object' && !Array.isArray(b) ? b : {}; }, bests = () => book('best3');      // whatever is lying about in there, a race must be able to end
    const bestOf = id => { const v = bests()[id]; return typeof v === 'number' && v > 0 ? v : 0; };
    // A player is a name, and a name is no more than ten letters somebody has typed in on this phone (rules.js, called). The others in a race together get to see it, and so does everybody on the public board once it has been agreed to (world.js)
    const called = S.called || (s => typeof s === 'string' ? s.trim().toUpperCase().slice(0, 10) : '');
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const opt = Object.assign({ game: 'six', camera: calm ? 'fixed' : 'moving', light: 'sunset', drive: 'you', wait: true, hand: 'first', slow: false, mute: false, music: true, me: 'ansel', skill: 'normal', player: '' }, store.get('options3', {}), { drive: 'you' });     // 3: the levels came, so old choices don't carry over. The AI never drives on your next visit
    // How hard: three steps, picked on the first page and kept. index.html?skill=easy is for this visit only: what was kept stays as it was until somebody touches one of the three
    const SKILLS = S.SKILLS || ['easy', 'normal', 'hard'], lent = /[?&]skill=(easy|normal|hard)\b/.exec(location.search);
    if (!SKILLS.includes(opt.skill)) opt.skill = 'normal'; opt.music = opt.music !== false; opt.player = called(opt.player);
    let kept = lent ? opt.skill : ''; if (lent) opt.skill = lent[1];
    const saveOpt = () => store.set('options3', kept ? Object.assign({}, opt, { skill: kept }) : opt);
    // Which game: the six levels ('six'), the first two hills ('now'), or one of the two on trial (rules.js, TRIALS).
    // index.html?game=a opens on A, ?level=3 on the third level.
    const asked = /[?&]game=(six|now|a|b)\b/.exec(location.search); if (asked) opt.game = asked[1];
    if (opt.game !== 'now' && !S.TRIALS[opt.game]) opt.game = 'six';
    const six = () => opt.game === 'six', trial = () => opt.game === 'a' || opt.game === 'b', hills = () => six() ? S.LEVELS : trial() ? [S.TRIALS[opt.game]] : HILLS, other = () => opt.game === 'a' ? 'b' : 'a';
    const NAMES_OF = { papa: 'PAPA', gigi: 'GIGI', mama: 'MAMA', dada: 'DADA', domdom: 'DOMDOM', mario: 'MARIO', stella: 'STELLA', charlie: 'CHARLIE', coco: 'COCO', snowman: 'FROSTY', ansel: 'ANSEL' };
    const HOW = { six: 'PICK A CHARACTER!', now: 'TAP TO UPPAH! HOLD TO FLY.', a: 'UPPAH OVER THE SNOW HEAPS!\nHOLD ON FOR THE LONG ONES.', b: 'HOLD ON DOWN THE HILL.\nLET GO ON THE WAY UP: UPPAH!' };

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
        let k = Math.max(1, Math.round(Math.min(h / 300, w / 380)));
        while (w > h && k > 1 && w / k < 600 && w / (k - 1) <= 900) k--;          // and at least 600 across, or on a small phone or a tablet things come at you out of nowhere
        W = Math.ceil(w / k); H = Math.ceil(h / k);
        view.width = W; view.height = H;
        view.style.width = W * k / dpr + 'px'; view.style.height = H * k / dpr + 'px';
        [terC, terX, terI, ter] = buffer(); snow.x1 = snow.x0;       // an empty one: nothing of the hill is on it yet
        [shC, shX, shI, sh] = buffer(); shelf.x0 = shelf.x1 = shelf.y0 = shelf.y1 = 0;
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
        water:     ['#2f86c9', '#2b78bd', '#2566ab', '#1d4390'],      // the brook: darker than the ice, so the two can't be mixed up
        waterLo:   ['#1f629f', '#1f5896', '#1c4886', '#152e6e'],
        powHi:     ['#ffffff', '#fffdf6', '#fff5f2', '#eef0ff'],
        powLo:     ['#b3c4f4', '#b9b7ee', '#9f9be0', '#7486d6'],
        shadow:    ['#6f8ad6', '#6b74c8', '#5358ac', '#2c3a86'],
        hollow:    ['#6283d8', '#6169c6', '#4a50a8', '#2b3884'],      // the darkest part of a snow heap, under its crest
        glow:      ['#ffffff', '#fff6e4', '#ffe4d2', '#f2f4ff'],      // the last sun along the top of it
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
    const lightCurve = (c, span) => x => lerp(span ? span[0] : 0, span ? span[1] : 1, clamp(x / (c.length * 0.97), 0, 1));     // span: a level's own hours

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
    function loadArt() { // the riders. The hills come after them (PLACES.load, at the very end)
        return new Promise((ok, no) => {
            const im = new Image();
            im.onload = () => {
                const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
                const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
                sheet = { im, w: im.width, h: im.height, px: new Uint32Array(x.getImageData(0, 0, im.width, im.height).data.buffer) };
                try { rig = RIG.load(sheet, ART.boxes); rig.ready.then(() => ok(), no); } catch (e) { no(e); }
            };
            im.onerror = no; im.src = ART.sheet;
        });
    }
    // What the body should be doing right now.
    function mood(r) {
        const v = r.air ? r.vx : r.v, wings = G.race.c.play === 'wings';
        r.fast = wings ? r.held && !r.air : v > (r.fast ? 12 : 13);                   // chin down only at real top speed, or you hardly see him grin; in game B, whenever the finger is down
        if (r.pack > 0) return { pose: 'stuck', speed: 0, wag: 0, fall: 0, tilt: 0 };
        const w = { pose: r.fast ? 'heavy' : 'light', hat: r.hat === 'magic' ? 'tophat' : '', speed: v, wag: 0, fall: r.air ? clamp(-r.vy * 4, 16, 30) : 0, ouch: r.puffT > 0.2 };       // scarf and hair trail behind, never under him like a third leg
        if (r.air) { // arms up for the uppah, wide while you hang on, swept back once you let go
            w.pose = wings && r.held ? 'dive' : r.flapT > 0.2 ? 'soar' : r.vy > 1.5 || r.airT < 0.2 || r.flapT > 0 ? 'uppah' : r.held || wings ? 'soar' : 'dive';
            w.tilt = Math.atan2(r.vy, r.vx) * 57.3 * (r.vy > 0 ? 0.6 : 0.8);
        } else {
            w.tilt = Math.atan(S.slopeAt(G.race.c, r.route, r.x)) * 57.3 * 0.95;
            if (r.flopT > 0) w.pose = 'flop';
            else if (r.landT < 0.17 && r.hit > 1.2) w.pose = 'land';
            else if (r.wave || r.wavT > 0) { w.pose = 'wave'; w.tilt *= 0.35; }         // propped up to look back, even on a steep bit
            else if (r.done) w.pose = (r.cheer === 1 ? G.finishT < 10 || G.finishT % 7 < 3 : r.cheer && G.finishT < 2) ? 'cheer' : 'light';   // the winner can't stop; second gets one cheer
            else if (r.tangle > 0 && !r.deep && !r.swim) { w.pose = 'peek'; w.wag = 1; }         // he looks round at what he has got himself into
            else if (r.slow || r.deep || r.swim || r.climb > 0 || r.snowed > 0) w.paddle = w.wag = 1;
            else if (G.race.balls.some(b => !b.secs && G.race.riders[b.from] === r)) { w.pose = 'wave'; w.tilt *= 0.35; }       // up on one arm, winding up to throw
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
    const pines = new Map(), budget = { n: 0, snow: 0, all: false };   // repaints allowed this frame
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
        const key = L.i + '|' + W + '|' + H + '|' + !!G.scene.moon;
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
        if (G.scene.moon) { // a big low moon, up already
            const mx = Math.round(W * 0.62), my = Math.round(horizon * 0.36);
            for (const [r, al, col] of [[24, 0.1, '#fff6d8'], [18, 0.16, '#fff6d8'], [13, 1, '#fff3cf']]) { sx.globalAlpha = al; sx.fillStyle = col; for (let y = -r; y <= r; y++) { const hw = Math.sqrt(r * r - y * y) | 0; sx.fillRect(mx - hw, my + y, hw * 2 + 1, 1); } }
            sx.fillStyle = '#e6d6b0'; for (const [a, b, w, h] of [[-6, -4, 4, 3], [2, 2, 5, 3], [-3, 6, 3, 2], [5, -6, 2, 2]]) sx.fillRect(mx + a, my + b, w, h);
        }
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
    const grade = x => x < 0 ? -G.race.T.slope * Math.max(x, -20) : S.grade(G.race.c, x);
    function aim(px, py) {
        const shot = G.mode === 'done' ? smooth(G.finishT / 1.8) : 0;      // after the line, ease to a picture of all three
        // In the trials he slides ahead in the picture when he is quick and drops back when he is slow, so gaining
        // and losing show at once. In the levels it is the other way, and less: at speed you need to see further.
        const pl = G.race.player, quick = clamp(((pl.air ? pl.vx : pl.v) - 6.8) * (W > H ? 0.032 : 0.02), W > H ? -0.13 : -0.1, six() && W > H ? 0.2 : 0.13), lag = clamp(G.t - (G.leanT === undefined ? G.t : G.leanT), 0, 0.1); G.leanT = G.t;
        const lean = quick * (six() ? -0.5 : 1); G.lean = opt.game === 'now' || calm ? 0 : G.jump || G.lean === undefined ? lean : G.lean + (lean - G.lean) * (1 - Math.exp(-lag * 3.2));
        cam.ax = Math.round(W * lerp((W > H ? 0.27 : 0.24) + G.lean, clamp(0.5 - (G.mid || 0) * cam.S / W, 0.24, 0.68), shot));
        cam.ay = Math.round(H * lerp(W > H ? G.mode === 'title' && window.innerHeight < 480 ? 0.45 : 0.69 : 0.6, W > H ? 0.56 : 0.54, shot));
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
        return { mid, half, lane, ...skins(c), sun: sunny(c.low, n, G.race.T.slope), deckSun: sunny(c.high, n, G.race.T.slope) };
    }
    // What lies on the snow, cell by cell. The rules say where; this is only how it looks.
    // A floe is a slab of snowy ice in each lane, riding a hand's breadth above the water.
    const WATER = 1, SLICK = 2, KICK = 3, LIP = 4, FLOE = 5, FREE = 0.16;
    function skins(c) {
        const skin = new Uint8Array(c.n), wet = new Float32Array(c.n), slab = new Float32Array(c.n), size = new Float32Array(c.n), dip = new Float32Array(c.n);
        const mark = (a, b, f) => { for (let i = Math.max(0, Math.ceil(a / STEP)); i <= Math.min(c.n - 1, b / STEP); i++) f(i); };
        for (const q of c.strips) mark(q.a, q.b, i => { skin[i] = SLICK; });
        for (const q of c.ramps) { mark(q.a, q.x, i => { skin[i] = KICK; slab[i] = q.x; }); mark(q.x + 0.05, q.x + 0.55, i => { skin[i] = LIP; }); }
        for (const q of c.creeks) {
            mark(q.a, q.b, i => { skin[i] = WATER; wet[i] = q.y - FREE; });
            for (const f of q.floes) mark(f.a, f.b, i => { skin[i] = FLOE; slab[i] = (f.a + f.b) / 2; size[i] = (f.b - f.a) / 2; });
        }
        // Where there is nothing but snow for a good way round, the painter needn't ask at every pixel
        const plain = new Uint8Array(c.n).fill(1), busy = (a, b) => plain.fill(0, Math.max(0, a), Math.max(0, b + 1));
        for (let i = 0; i < c.n; i++) if (skin[i] || c.ice[i]) busy(i - 24, i + 24);
        busy(0, 6); busy(cellAt(c.length) - 6, cellAt(c.length + 1.3) + 6);
        return { skin, wet, slab, size, dip, plain };
    }
    const cellAt = x => Math.round(x / STEP);
    function rock() { // a floe goes down a little under whoever lands on it, and comes up again
        const d = G.lay.dip; G.rocks = G.rocks.filter(q => {
            const t = (G.race.tick - q.at) * DT, v = t > 0.7 ? 0 : 0.16 * Math.sin(t * 9) * Math.exp(-t * 3.5);
            for (let k = cell(q.a); k <= cell(q.b); k++) d[k] = v;
            tread(q.a - 0.5, q.b + 0.5, -5, SIDE);
            return t <= 0.7;
        });
    }
    // Edges on snow are never ruler-straight, and the brook winds off between the trees: how many cells
    // to the side to look, for this far across the hill.
    const wander = z => { const d = Math.abs(z) - TRACK; return Math.round(Math.sin(z * 5.1) * 0.8 + Math.sin(z * 2.3 + 1) * 0.9 + (d > 0 ? Math.sin(d * 0.9) * Math.min(d, 2) * 7 : 0)); };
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
    // The camera moves in whole pixels, so a column of snow, once painted, stays right for as long as it is in
    // the picture. Only what comes in at the edge is painted, and what somebody slides over or a floe moves:
    // a few dozen columns a frame instead of all 800. snow.px holds them as colour numbers, not colours, so
    // nightfall and running water only change the paint-box (dye). It is a ring both ways: column w of the
    // hill lies at w & cm, and row r (counted from the foot of the hill's own zero, not the picture's) at r & rm.
    // terC is a ring too, as big as the picture, and in colours: what was in the picture a frame ago (columns x0 to x1,
    // rows y0 to y1) is still on it, so only what has come in or changed (old) is carried over (ink), and hill() lays it down.
    // When the paint-box changes, the columns are coloured again: all of them as night falls, those with water in them as it runs.
    // For each column: wet, whether water runs in it; lap, whether it was painted a lap ago; z0 and z1, where somebody has
    // just left his track; and how far column() had come at SIDE (at, ymin, last, below), so that it can go on from there.
    const snow = { px: null, who: null, lo: null, hi: null, old: null, wet: null, lap: null, z0: null, z1: null, at: null, ymin: null, last: null, below: null, w: 0, h: 0, cb: 0, cm: 0, rm: 0, lay: null, trail: null, L: null, flow: -1, bend: null, x0: 0, x1: 0, y0: 0, y1: 0 };
    const NOBODY = -0x80000000, ROOM = 96, BACK = 512, DYES = 16, dye = new Uint32Array(DYES + TX * TZ);
    const cHi = 1, cMid = 2, cLo = 3, cDeep = 4, cWall = 5, cBankHi = 6, cBankLo = 7, cIceHi = 8, cIceMid = 9, cIceLo = 10, cWaterLo = 11, cOrange = 12, cBlack = 13, cRed = 14, SIDE = 4.5;      // SIDE: nothing on the snow ever changes nearer than that
    const tread = (x0, x1, z0, z1) => { // what lies between x0 and x1, z0 and z1 has changed, a track in the snow or a floe: only that is painted again
        if (snow.who) for (let w = Math.floor((x0 - z1 * SKEW) * PX) - 1, end = Math.ceil((x1 - z0 * SKEW) * PX) + 1; w <= end; w++) { const cx = w & snow.cm; if (snow.who[cx] === w) { snow.z0[cx] = Math.min(snow.z0[cx], z0); snow.z1[cx] = Math.max(snow.z1[cx], z1); } }
    };
    function column(w, lo, hi, far, near) { // near to far, height first, and colour only for what shows. far, near: only between these, on a column that is there already
        const c = G.race.c, lay = snow.lay, low = c.low, S1 = cam.S, n = c.n, ice = c.ice, sunAt = lay.sun, halfs = lay.half, mids = lay.mid, lanes = lay.lane, base = c.base, trail = snow.trail;
        const dz = 1 / (S1 * cam.s), hc = S1 * cam.c, zs = S1 * cam.s, slope = G.race.T.slope, len = c.length, zNear = snow.near, bend = snow.bend, last0 = bend.length - BACK;
        const skin = lay.skin, plain = lay.plain, wet = lay.wet, slab = lay.slab, size = lay.size, dip = lay.dip, px = snow.px, cb = snow.cb, rm = snow.rm, cx = w & snow.cm, wx0 = w / S1;
        const part = near !== undefined, end = part ? Math.min(last0, Math.ceil((zNear - far) / dz) + 1) : last0;
        let ymin = hi, below = -1e9, last = hi, i, side = -1e9;             // below: how far under the last row the last hidden step was; last: ymin before rounding
        snow.old[cx] = 1; snow.z0[cx] = 99; snow.z1[cx] = -99;
        if (part) { i = snow.at[cx]; ymin = snow.ymin[cx]; last = snow.last[cx]; below = snow.below[cx]; }
        else { // start where the snow is sure to be below the last row wanted
            const high = x => x < 0 ? low[0] - slope * x : low[Math.min(n - 1, x / STEP | 0)];
            let up = high(wx0); for (let x = wx0, end = wx0 + ((hi + up * hc) / zs + 12) * SKEW; x < end; x += 0.4) up = Math.max(up, high(x));
            i = Math.max(-BACK, Math.floor((zNear - (hi + up * hc) / zs) / dz) - 3); side = Math.max(i, Math.floor((zNear - SIDE) / dz));
            snow.who[cx] = w; snow.lo[cx] = lo; snow.hi[cx] = hi; snow.wet[cx] = snow.lap[cx] = 0; snow.at[cx] = side; snow.ymin[cx] = lo;
        }
        for (; i < end && ymin > lo; i++) {
            if (i === side) { snow.ymin[cx] = ymin; snow.last[cx] = last; snow.below[cx] = below; }
            const z = zNear - i * dz, wx = wx0 + z * SKEW;
            let f = wx / STEP; if (f < 0) f = 0; else if (f > n - 2) f = n - 2;
            const xi = f | 0, g = low[xi] + (low[xi + 1] - low[xi]) * (f - xi), half = halfs[xi], off = z - mids[xi];
            const easy = plain[xi] === 1, at = easy ? 0 : xi + bend[i + BACK]; let sk = easy ? 0 : skin[at], h, rim = 0;
            if (sk === 5) { // on a floe, or in the water beside it? A slab has round corners and a nibbled edge, and no two are alike
                const lane = lanes[xi], q = off / lane, ln = q > 0.5 ? 1 : q < -0.5 ? -1 : 0, u = (wx - slab[at]) / (size[at] + 0.1), v = (off - ln * lane) / (lane * 0.47), e = u * u * u * u + v * v * v * v + (speck[(at * 5 + ln * 40 & 511) + ((i >> 2 & 63) << 9)] - 128) * 0.0011;
                if (e < 1 && off < lane * 1.5 && off > -lane * 1.5) rim = e; else sk = 1;
            }
            if (sk === 1) h = wet[at];                  // water lies level, right across the hill
            else if (sk === 5) h = wet[at] + 0.16 - dip[at];
            else if (off < half && off > -half) h = g;
            else {
                const line = wx < 0 ? -slope * wx : base[xi];
                if (off < 0) { const d = -half - off; h = (wx < 0 ? line + low[0] * 0.72 : line + (g - line) * 0.72) + 0.12 + (d < 1.2 ? d : 1.2) * 0.22 + d * 0.05; }
                else { const d = off - half; h = (wx < 0 ? line + low[0] : g) - (d < 0.8 ? d : 0.8) * 0.16 - d * 0.05; }     // cut away to follow the track
            }
            const yf = 0.5 - h * hc + z * zs;
            let y = Math.floor(yf);
            if (y < lo) y = lo;
            if (y >= ymin) { if (ymin === hi) below = y; continue; }     // hidden behind something nearer, or too low to matter
            if (part && z > near) { ymin = y; last = yf; continue; }
            const tx = (wx * PX + 4096) | 0, tz = (z * PX * 0.42 + 4096) | 0, row = (tz & 63) << 9, st = streak[row + (tx & 511)], sun = st * 0.62 + sunAt[xi];
            let col;
            if (sk === 1) { // dark under the near bank, wavelets that run, and a pale edge where it laps the far one
                const on = skin[at + 2], over = skin[at - 3];
                col = on !== 1 && on !== 5 ? cIceHi : over !== 1 && over !== 5 ? cWaterLo : DYES + row + (tx & 511); snow.wet[cx] = 1;
            } else if (sk === 5) col = rim > 0.86 ? cIceHi : rim > 0.72 ? cHi : st > 176 ? cLo : st > 60 ? cHi : cMid;
            else if (off < half && off > -half) {
                const lane = lanes[xi], ln = off > lane * 0.5 ? off > lane * 1.5 ? 2 : 1 : off < lane * -0.5 ? off < lane * -1.5 ? -2 : -1 : 0, da = off - ln * lane, dl = da < 0 ? -da : da;
                if (!easy && ice[xi]) {                 // smooth, long bright streaks
                    const v = st + (sunAt[xi] - 34) * 0.7;
                    col = v > 190 ? cIceHi : v > 92 ? cIceMid : cIceLo;
                    if (off > half - 0.14 || off < -half + 0.14) col = cHi;
                } else {
                    col = sun > 128 ? cHi : sun > 74 ? cMid : sun > 14 ? cLo : cDeep;
                    if (dl > 0.24 && dl < 0.34) col = sun > 74 ? cLo : cDeep;         // the faint edges of each lane's track
                }
                if (easy); else if (sk === 2 && dl < 0.86) { // polished ice, one ribbon to each lane, with a snowy rim
                    const v = streak[row + (tx - (z * 60 | 0) & 511)];
                    col = dl > 0.78 ? cHi : v > 200 ? cIceHi : v > 96 ? cIceMid : cIceLo;
                } else if (skin[xi] === 3) { // a ramp is packed smooth, with bars painted across it that close up toward the lip: there!
                    const d = slab[xi] - wx; col = d < 0.42 || d > 0.8 && d < 1.12 || d > 1.5 && d < 1.72 || d > 2.1 && d < 2.24 ? cOrange : sun > 40 ? cHi : cMid;
                } else if (skin[xi] === 4) col = cDeep;           // and behind the lip it drops away
                if (!easy && (skin[at + 1] === 1 || skin[at - 1] === 1)) col = cHi;           // the brook has cut a clean edge
                if (dl < 0.3 && sk !== 2 && wx > 0 && ln >= -1 && ln <= 1 && trail[ln + 1][xi] & 1) col = ice[xi] ? (dl > 0.16 ? cIceHi : col) : dl > 0.17 ? cWall : sun > 74 ? cLo : cDeep;
                if (easy); else if (wx > len && wx < len + 1.3) col = (Math.floor((wx - len) / 0.325) + Math.floor(z / 0.42 + 40)) & 1 ? cBlack : cHi;
                else if (wx > -0.12 && wx < 0.12) col = cRed; // the red start line
            } else if (off < 0) col = (sunAt[xi] > 60 ? st * 0.62 + 60 : sun) > 92 ? cBankHi : sun > 6 ? cBankLo : cDeep;     // capped, so a steep bank keeps its texture
            else col = off - half < 0.12 ? cWall : sun > 100 ? cBankHi : sun > -14 ? cBankLo : cDeep;
            px[((y & rm) << cb) + cx] = col;
            if (last - yf > 3.5 && ymin < hi || ymin === hi && below - y > 3) { const hang = y + 3 + (speck[tx & 511] >> 5) + (speck[(tx >> 2) + 77 & 511] >> 4); for (let q = y + 1; q < ymin; q++) px[((q & rm) << cb) + cx] = q < y + 2 ? col : q < hang ? cDeep : q === hang ? cLo : cWall; }     // a step up seen from the front, with a fringe of ice under its edge
            else for (let q = y + 1; q < ymin; q++) px[((q & rm) << cb) + cx] = col;
            ymin = y; last = yf;
        }
        if (part) return;
        for (let q = lo; q < ymin; q++) px[((q & rm) << cb) + cx] = 0;      // sky
    }
    const round = (v, n) => (v % n + n) % n;
    function ink(w, n, r0, r1) { // n columns from w on, rows r0 to r1, from numbers to colours. In pieces where one of the rings begins again
        const { px, cb, cm, rm } = snow;
        for (let k; n > 0; w += k, n -= k) {
            const cx = w & cm, X = round(w, W); k = Math.min(n, cm + 1 - cx, W - X);
            for (let r = r0, m; r < r1; r += m) {
                const ry = r & rm, Y = round(r, H); m = Math.min(r1 - r, rm + 1 - ry, H - Y);
                for (let y = 0; y < m; y++) for (let p = y * W, q = (ry + y << cb) + cx, e = q + k; q < e;) ter[p++] = dye[px[q++]];
                terX.putImageData(terI, X, Y, 0, 0, k, m);
            }
        }
    }
    function paintHill(L) {
        const S1 = cam.S, hc = S1 * cam.c, zs = S1 * cam.s, c = G.race.c;
        if (snow.w !== W || snow.h !== H) {
            const two = v => { let k = 0; while (1 << k < v) k++; return k; }, rows = 1 << two(H + ROOM * 2 + 128); snow.w = W; snow.h = H; snow.cb = two(W + 8); snow.cm = (1 << snow.cb) - 1; snow.rm = rows - 1; snow.lay = null;
            const n = snow.cm + 1; snow.px = new Uint16Array(rows << snow.cb); for (const k of ['who', 'lo', 'hi', 'at', 'ymin', 'below']) snow[k] = new Int32Array(n); for (const k of ['old', 'wet', 'lap']) snow[k] = new Uint8Array(n); for (const k of ['z0', 'z1']) snow[k] = new Float32Array(n); snow.last = new Float64Array(n);
            snow.near = (H - Math.round(H * (W > H ? 0.69 : 0.6))) / zs + 5; snow.bend = new Int8Array(BACK + Math.ceil((snow.near + 8) * zs)); for (let i = 0; i < snow.bend.length; i++) snow.bend[i] = wander(snow.near - (i - BACK) / zs);
        }
        if (snow.lay !== G.lay || snow.trail !== G.trail) { snow.lay = G.lay; snow.trail = G.trail; snow.L = null; snow.who.fill(NOBODY); }      // another hill, or the same one untouched
        const w0 = Math.round(cam.x * S1) - cam.ax, w1 = w0 + W, foot = cam.ay + Math.round(cam.y * hc), lo = -foot, hi = H - foot, here = grade(cam.x), { who, lo: los, hi: his, old, wet, lap, z0, z1, cm } = snow;
        let runs = false;
        for (let w = w0; w < w1; w++) {
            const cx = w & cm, fresh = who[cx] !== w || los[cx] > lo || his[cx] < hi, worn = z1[cx] > z0[cx];
            if (fresh || worn && (his[cx] < hi + ROOM / 2 || lap[cx])) {
                const fall = Math.max(0, here - grade((w + cam.ax) / S1)) * hc | 0;       // by the time it leaves on the left the picture has come down this much
                column(w, lo - ROOM, Math.min(hi + ROOM + fall, lo - ROOM + snow.rm + 1));
            } else if (worn) column(w, los[cx], his[cx], z0[cx], z1[cx]);
            if (wet[cx]) runs = true;
        }
        const flow = calm ? 0 : G.t * 16 | 0, P = L.px, anew = snow.L !== L;
        if (anew) {
            const orange = pack([255, 122, 28].map((v, j) => Math.round(lerp(v, L.rgb.deep[j], L.u * 0.3)))); snow.L = L; snow.flow = -1; snow.x1 = snow.x0;
            [0, P.hi, P.mid, P.lo, P.deep, P.wall, P.bankHi, P.bankLo, P.iceHi, P.iceMid, P.iceLo, P.waterLo, orange, 0xff2a1d1b, 0xff3a3ad8].forEach((v, i) => { dye[i] = v; });
        }
        if (runs && snow.flow !== flow) {
            for (let q = 0; q < TX * TZ; q++) { const v = streak[(q & ~511) + (q + flow & 511)]; dye[DYES + q] = v > 214 ? P.iceHi : v > 172 ? P.iceMid : v > 84 ? P.water : P.waterLo; }
            snow.flow = flow; for (let w = w0; w < w1; w++) if (wet[w & cm]) old[w & cm] = 1;
        }
        const { x0, x1, y0, y1 } = snow, off = lo >= y1 || hi <= y0, stale = w => off || w < x0 || w >= x1 || old[w & cm] === 1;
        for (let w = w0, n; w < w1; w += n) { n = 1; if (!stale(w)) continue; while (w + n < w1 && stale(w + n)) n++; ink(w, n, lo, hi); }
        if (!off) { if (lo < y0) ink(w0, W, lo, y0); if (hi > y1) ink(w0, W, y1, hi); }
        for (let w = w0; w < w1; w++) old[w & cm] = 0;
        snow.x0 = w0; snow.x1 = w1; snow.y0 = lo; snow.y1 = hi;
    }
    let laid = null;
    function hill() { // what paintHill() has on its ring: put together from up to four pieces, and laid down as one. The strokes on the picture itself are the ones they always were: when there are more or fewer, a graphics chip rounds some of the others differently
        if (!laid || laid.canvas.width !== W || laid.canvas.height !== H) { laid = document.createElement('canvas').getContext('2d'); laid.canvas.width = W; laid.canvas.height = H; }
        const X = round(snow.x0, W), Y = round(snow.y0, H), a = W - X, b = H - Y; laid.clearRect(0, 0, W, H);
        laid.drawImage(terC, X, Y, a, b, 0, 0, a, b); if (X) laid.drawImage(terC, 0, Y, X, b, a, 0, X, b);
        if (Y) { laid.drawImage(terC, X, 0, a, Y, 0, b, a, Y); if (X) laid.drawImage(terC, 0, 0, X, Y, a, b, X, Y); }
        ctx.drawImage(laid.canvas, 0, 0);
    }
    const WOOD = ['#d98a45', '#b5652b', '#7f4220', '#4a2413'].map(hex);
    const shelf = { x0: 0, x1: 0, y0: 0, y1: 0 };       // which part of its picture the bridge was on the last time
    function paintShelf(L) { // the snowy timber deck over the brook. Returns false if none is in view.
        const c = G.race.c, P = L.px, lay = G.lay, S1 = cam.S, kx = 1 / S1, dz = 1 / (S1 * cam.s), hc = S1 * cam.c;
        const left = cam.x - cam.ax * kx - 2, right = cam.x + (W - cam.ax) * kx + 2;
        const fs = c.forks.filter(f => f.end > left && f.deck < right);
        if (!fs.length) return false;
        for (let y = shelf.y0; y < shelf.y1; y++) sh.fill(0, y * W + shelf.x0, y * W + shelf.x1);       // wipe off the last one
        let x0 = W, x1 = 0, y0 = H, y1 = 0; const { mid, half: halfs, lane: lanes, deckSun } = lay, high = c.high, trail = G.trail;
        const dim = 1 - 0.42 * clamp((L.u - 0.5) * 2, 0, 1), wood = WOOD.map(w => pack(w.map((v, i) => Math.round(v * dim + (i === 2 ? 26 * (1 - dim) : 0)))));
        for (const f of fs) for (let sx = Math.max(0, Math.floor((f.deck - TRACK * SKEW - cam.x) * S1 + cam.ax) - 1), to = Math.min(W, Math.ceil((f.end + (TRACK + SPLIT + 0.3) * SKEW - cam.x) * S1 + cam.ax) + 1); sx < to; sx++) {
            let ymin = -1, foot = -1;
            const wx0 = cam.x + (sx - cam.ax) * kx;
            for (let z = TRACK; z > -TRACK - SPLIT - 0.2; z -= dz) {
                const wx = wx0 + z * SKEW;
                if (wx < f.deck || wx > f.end) continue;
                const xf = wx / STEP, xi = xf | 0, half = halfs[xi], off = z + mid[xi];
                if (off > half || off < -half) continue;
                let h = high[xi]; if (h !== h) continue;
                const h2 = high[xi + 1]; if (h2 === h2) h += (h2 - h) * (xf - xi);
                const tx = Math.floor(wx * PX), tz = Math.floor(z * PX * 0.42), st = streak[((tz + 20 & 63) << 9) + (tx & 511)];
                const lane = lanes[xi], ln = Math.round(off / lane), dl = Math.abs(off / lane - ln) * lane;
                const sun = st * 0.62 + deckSun[xi];
                let col = sun > 128 ? P.hi : sun > 74 ? P.mid : sun > 14 ? P.lo : P.deep;
                if (dl > 0.2 && dl < 0.3) col = P.lo;
                if (dl < 0.3 && ln >= -1 && ln <= 1 && trail[ln + 1][xi] & 2) col = dl > 0.16 ? P.deep : P.lo;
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
                    ymin = y; foot = y + Math.max(0, face);
                }
                if (y < ymin) { for (let q = Math.max(0, y); q < ymin; q++) sh[q * W + sx] = col; ymin = y; }
            }
            if (foot >= 0 && ymin < H) { x0 = Math.min(x0, sx); x1 = sx + 1; y0 = Math.min(y0, Math.max(0, ymin)); y1 = Math.max(y1, Math.min(H, foot)); }
        }
        const a = Math.min(x0, shelf.x0), b = Math.min(y0, shelf.y0); shX.putImageData(shI, 0, 0, a, b, Math.max(x1, shelf.x1) - a, Math.max(y1, shelf.y1) - b);
        shelf.x0 = x0; shelf.x1 = x1; shelf.y0 = y0; shelf.y1 = y1;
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
    // Each one is a real shape: a small field of heights, blown from the right so that it stands up
    // like a wave in front of whoever comes, and lit from the sun's side. The light on it is worked
    // out once and kept as colour numbers, like the scenery. One lies in each lane, no two alike; whoever
    // ploughs through leaves his own trench, and only the columns he has just touched are worked out again.
    const DZ = 0.05, NEAR = 1.35, ROWS = 50, MID = Math.round(NEAR / DZ), HUMP = 0.95, LPAD = 58, RPAD = 24, LEAN = 14;     // the grid: a pixel wide, DZ metres deep, from NEAR to far. MID: the row down the middle of the lane
    const DEPTH = Array.from({ length: ROWS }, (_, j) => NEAR - j * DZ), SHIFT = DEPTH.map(z => Math.round(z * SKEW * PX) + LEAN), UP = PX * cam.c, DOWN = PX * cam.s;      // UP and DOWN: pixels for a metre of height, and for a metre nearer
    const SUN = [0.5, 0.62, -0.62], FALLS = 0.023, CREST = 8, REACH = 0.55, SINK = 7;     // the light comes from the right, from above and from behind; how fast a shadow comes down, per pixel; how far a crest curls over, in pixels; how far ahead his mittens break the snow; how deep he goes in, in pixels
    const drifts = new Map(), wild = Float32Array.from({ length: 4096 }, S.rng(4242));
    const rough = (x, z) => { // smooth noise, 0..1
        const xi = Math.floor(x), zi = Math.floor(z), a = x - xi, b = z - zi, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), p = (zi & 63) << 6, q = (zi + 1 & 63) << 6, i = xi & 63, j = xi + 1 & 63;
        return (wild[p + i] * (1 - u) + wild[p + j] * u) * (1 - v) + (wild[q + i] * (1 - u) + wild[q + j] * u) * v;
    };
    const TONES = ['hollow', 'wall', 'deep', 'powLo', 'lo', 'mid', 'hi', 'glow'].map(n => NUM[n]), DIM = OWN, DIMMER = OWN + 1, snowy = v => v && v < OWN;      // snow from shade to sun, and two depths of shadow on the ground
    const LUMPS = [ // lumps that have rolled off: # in the sun, then darker and darker, and _ the shadow beside it
        ['##', 'p#'], ['.##', 'm##', 'dp.'], ['..##.', '.m###', '_pm##', '__dp.'], ['...##.', '..m###', '.pm###', '_dplm#', '__ddp.'], ['...###.', '..m####', '.pm####', '_plm###', '_dplmm.', '__ddp..'],
    ], LUMP_TONE = { w: TONES[1], d: TONES[2], p: TONES[3], l: TONES[4], m: TONES[5], '#': TONES[6] };
    const lump = (i, x) => { const h = S.heapAt(G.race.c, x), d = h && drift(h, i); return d ? Math.max(0, d.now[clamp(LPAD + Math.round((x - h.a) * PX), 0, d.w - 1) * ROWS + MID]) : 0; };      // how high the snow stands there in this rider's lane
    const sheetOf = (w, h) => { const p = document.createElement('canvas'); p.width = w; p.height = h; p.map = new Uint8Array(w * h); return p; };
    function drift(h, i) {
        const c = G.race.c, key = c.id + '|' + h.i + '|' + i, old = drifts.get(key); if (old) return old;
        const R = S.rng(h.i * 37 + i * 101 + 5), len = h.b - h.a, w = Math.round(len * PX) + LPAD + RPAD, n = w + LEAN * 2, wob = k => (R() - 0.5) * k, field = () => new Float32Array(w * ROWS), line = () => new Float32Array(n);
        const d = { h, w, seed: R() * 400 | 0, fresh: true, ready: false, past: false, lo: n, hi: -1, last: -1, slip: 1, out: -99, since: -99, drew: -9, edges: [], whole: field(), cut: field(), now: field(), dark: field(), ground: line(), ridge: line(), way: line(), soft: line(), dug: new Uint8Array(n), bits: [] };
        const at = d.at = k => h.a + (k - LEAN - LPAD) / PX, g0 = S.groundY(c, 'low', h.a); let hi = 0, lo = 0;
        for (let k = 0; k < n; k++) { d.ground[k] = -(S.groundY(c, 'low', at(k)) - g0) * UP; hi = Math.min(hi, d.ground[k]); lo = Math.max(lo, d.ground[k]); }
        d.oy = Math.ceil(-hi + 1.25 * UP + 1.2 * DOWN) + 2; d.high = d.oy + Math.ceil(lo + NEAR * DOWN) + 4;
        // the crests: where, how high, how far each side reaches, how much it swings round toward us. A short heap
        // has one. A long one has a tall one and two low, a tall one in the middle, or two and a long tail
        const kind = (h.i * 2 + i) % 3, c0 = 0.76 + 0.22 * R(), tops = !h.long ? [[c0, 0.9 + 0.2 * R(), c0 + 0.06, 1.88 - c0, 0.06 + 0.3 * R(), 1.25 + 0.8 * R()]]
            : [[[1, 1.12, 1.02, 1.7, 0.2], [2.7, 0.82, 1.25, 1.45, 0.3], [3.95, 0.68, 1.15, 1.12, 0.15]], [[0.86, 0.84, 0.92, 1.5, 0.26], [2.35, 1.14, 1.4, 1.7, 0.14], [4.05, 0.72, 1.2, 1.03, 0.25]], [[1.1, 1.06, 1.12, 1.6, 0.14], [3.1, 0.92, 1.55, 2, 0.3]]][kind].map(([a, b, ...more]) => [a + wob(0.16), b + wob(0.06), ...more, 1.4 + 0.4 * R()]);
        for (let a = 0; a < w; a++) for (let j = 0; j < ROWS; j++) {
            const k = a + SHIFT[j], x = at(k) - h.a, z = DEPTH[j], q = z / (z > 0 ? 0.92 : 0.8); let v = 0;
            for (const [cx, ch, cl, cr, sw, round] of tops) {
                const e = x - cx - sw * z, t = e / (e < 0 ? cl : cr), w2 = t * t / (e < 0 ? 2.7 : 1.8) + q * q / 1.8; if (w2 >= 1) continue;
                const s = q * q < 1 && t > -1 && t < 1 ? (e < 0 ? Math.pow(-t, 2.1) : Math.pow(t, round)) + q * q : 1, o = ch * ((s < 1 ? Math.pow(1 - Math.pow(s, 1.15), e < 0 ? 0.72 - 0.5 * t : 0.72) : 0) * 0.78 + (1 - w2) * (1 - w2) * (e < 0 ? 0.24 - t * 0.12 : 0.24));     // a plump body on a wide, low skirt
                v += o * o * o * o;       // they grow into one another
            }
            if (v <= 0) continue; v = Math.sqrt(Math.sqrt(v));
            for (const [cx, ch, cl] of tops) { const e = (x - cx + cl * 0.42) / 0.42, q2 = (z - 0.5) / 0.3; v -= 0.26 * ch * Math.exp(-e * e - q2 * q2); }      // the wind has scooped it out under each crest
            v = Math.max(0, v) * (0.92 + 0.16 * rough(x * 2.7 + d.seed, z * 3)) + Math.min(1, Math.max(0, v) * 4) * 0.05 * (rough(x * 1.8 + d.seed, z * 9 + x * 2) - 0.45);
            d.whole[a * ROWS + j] = Math.max(0, v) * HUMP; if (v * HUMP > d.ridge[k]) d.ridge[k] = v * HUMP;
        }
        for (let q = 0; q < 4; q++) bit(d, d.whole, -0.45 + R() * 0.75, 0.3 + R() * 0.85, q ? R() * 2 | 0 : 2, false);      // crumbs at its foot
        d.pic = sheetOf(w, d.high); d.raw = new Uint8Array(w * d.high);
        drifts.set(key, d);
        return d;
    }
    function bit(d, f, x, z, n, cut) { // one lump, x metres along and z deep, set down on f. cut: it is only there once he has been through
        const a = LPAD + Math.round((x - z * SKEW) * PX), j = clamp(Math.round((NEAR - z) / DZ), 0, ROWS - 1), k = a + SHIFT[j];
        if (a > 3 && a < d.w - 4) d.bits.push({ a, k, n, cut, y: Math.round(d.ground[k] - Math.max(0, f[a * ROWS + j]) * UP + z * DOWN) + d.oy });
    }
    // The same drift ploughed: a smooth floor, pressed just under the ground, a low bank along each side, and round lumps on both.
    function trench(d) {
        const { h, w, at, seed, ridge } = d, R = S.rng(seed * 7 + 1), n = ridge.length, len = h.b - h.a; d.ready = true;
        let k0 = 0, k1 = n - 1; while (ridge[k0] < 0.06) k0++; while (ridge[k1] < 0.06) k1--;
        const heap = tall => { const out = []; for (let x = -0.1 + R() * 0.3; x < len + 0.2; x += 0.34 + R() * 0.4) out.push([x, tall * (0.25 + 0.75 * R()), 0.5 + R() * 0.35]); return at => out.reduce((v, [x, h, r]) => { const u = 1 - (at - x) * (at - x) / r / r; return u > 0 ? Math.max(v, h * u * u) : v; }, 0); }, banks = [heap(0.2), heap(0.34)];      // clods thrown up side by side, high and low
        for (let a = 0; a < w; a++) for (let j = 0; j < ROWS; j++) {
            const k = a + SHIFT[j], x = at(k) - h.a, z = DEPTH[j], far = z < 0, ends = smooth(clamp((k - k0) / 16, 0, 1)) * smooth(clamp((k1 - k) / 20, 0, 1)), side = far ? -z : z, room = 0.3 + 0.1 * rough(x * 1.7 + 9, far ? 3 : 8); if (ends <= 0) continue;
            if (side < room) { d.cut[a * ROWS + j] = -0.03; continue; }
            const u = (side - room) / (far ? 0.68 : 0.62);
            if (u < 1) d.cut[a * ROWS + j] = ends * (0.035 + banks[far ? 1 : 0](x + 0.12 * (rough(x * 2 + seed, z * 4) - 0.5))) * smooth(Math.min(1, u / 0.45)) * (u < 0.45 ? 1 : 1 - smooth((u - 0.45) / 0.55));
        }
        for (const side of [-1, 1]) for (let x = 0.12 + R() * 0.2; x < len - 0.05; x += 0.3 + R() * 0.34) bit(d, d.cut, x, side < 0 ? R() < 0.55 ? -0.34 : -0.76 : 0.44 + R() * 0.5, [1, 2, 3, 3, 2, 4, 1][R() * 7 | 0], true);      // at the edge of the floor or up on the bank
    }
    // Light on the shape, columns a0 to a1. Near to far, so that what stands in front hides what is behind.
    // dark: how high the shadow reaches over each spot. Below the ground is the floor of a trench.
    function light(d, f, dark, out, a0, a1, rows) {
        const { w, high, ground, oy, seed } = d, [lx, ly, lz] = SUN;
        for (let a = a0; a < a1; a++) {
            for (let y = 0, p = a; y < high; y++, p += w) out[p] = 0;
            let ymin = -1, pv = -1, ph = 0;
            const l = Math.max(0, a - 2), r = Math.min(w - 1, a + 2), L = l * ROWS, M = a * ROWS, N = r * ROWS, T = Math.min(w - 1, a + 7) * ROWS;
            for (let j = 0; j < rows; j++) {
                const H = f[M + j], y = Math.round(ground[a + SHIFT[j]] - H * UP + DEPTH[j] * DOWN) + oy;
                if (ymin < 0) ymin = y + 1;
                if (y >= ymin) { pv = -1; ph = H; continue; }
                const s = clamp((dark[M + j] - H) / 0.1, 0, 1);
                if (H < 0.006) { // bare ground: only the shadow lies here
                    for (let q = y; q < ymin; q++) { const b = BAYER[(q & 3) * 4 + (a & 3)] / 16, v = s * 1.1 - b * 0.55; if (H < -0.02) out[q * w + a] = TONES[j > MID + 1 + b * 2 ? 2 : 3]; else if (v > 0.1) out[q * w + a] = v > 0.42 ? DIM : DIMMER; }
                    ymin = y; pv = -1; ph = H; continue;
                }
                const hx = (f[N + j] - f[L + j]) * PX / (r - l), dn = j ? f[M + j - 1] : H, up = j < rows - 1 ? f[M + j + 1] : H, hz = (dn - up) / (2 * DZ) - SKEW * hx, n = 1 / Math.sqrt(1 + hx * hx + hz * hz);
                const dot = (ly - hx * lx - hz * lz) * n, under = clamp(f[T + j] - H - 0.05, 0, 0.45), v = 0.03 + 0.2 * n + (dot > 0 ? dot * 1.2 * (1 - 0.8 * s) : dot * 0.16) + Math.min(H, 0.9) * 0.1 - under * 0.5, from = pv < 0 ? v : pv, span = ymin - y;     // under: the crest towers over it, so it is darker still
                for (let q = ymin - 1; q >= y; q--) {
                    const st = streak[((q * 5 + seed & 63) << 9) + (a * 2 + seed & 511)] / 255, b = BAYER[(q & 3) * 4 + (a & 3)] / 16;
                    const f1 = (ymin - q) / span; if (ph + (H - ph) * f1 < 0.06 * (0.6 * st + 0.4 * b)) { const g = s * 1.1 - b * 0.55; if (g > 0.1) out[q * w + a] = g > 0.42 ? DIM : DIMMER; continue; }
                    const t = (from + (v - from) * f1) * 5.9 - 0.5 + (b - 0.47) * 0.6 + (st - 0.5) * 0.7;
                    out[q * w + a] = TONES[t < -0.5 ? 0 : t > 5.7 ? 7 : t > 4.5 ? 6 : Math.round(t) + 1];
                }
                ymin = y; pv = v; ph = H;
            }
        }
    }
    function tidy(map, w, high, a0, a1) { // no loose specks: every bit of snow or shadow touches another of its kind
        const kind = v => v ? v < OWN ? 1 : 2 : 0;
        for (let y = 1; y < high - 1; y++) for (let p = y * w + Math.max(1, a0), e = y * w + Math.min(w - 1, a1); p < e; p++) { const k = kind(map[p]); if (k && kind(map[p - 1]) !== k && kind(map[p + 1]) !== k && kind(map[p - w]) !== k && kind(map[p + w]) !== k) map[p] = map[p - 1]; }
    }
    function stamp(map, w, b, a0, a1) {
        const rows = LUMPS[b.n], x = b.a - (rows[0].length >> 1), y = b.y - rows.length + 2;
        rows.forEach((row, q) => { for (let e = 0; e < row.length; e++) { const a = x + e, p = (y + q) * w + a; if (row[e] === '.' || a < a0 || a >= a1) continue; if (row[e] !== '_') map[p] = LUMP_TONE[row[e]]; else if (!map[p]) map[p] = DIM; } });
    }
    function refresh(d, a0, a1) { // the shape as it is now, its shadows, its light; then the crest curls over
        const { w, high, whole, cut, now, dark, way, soft, raw, ground, oy, seed } = d, map = d.pic.map, tall = HUMP * UP;
        for (let a = a0; a < a1; a++) for (let j = 0, o = a * ROWS; j < ROWS; j++, o++) { // what is left standing slumps down into the trench: no higher than a loose, uneven slope from the edge of it
            const k = a + SHIFT[j], s = way[k] / PX, f = soft[k]; if (s < -2 || s > 1) { now[o] = s > 0 ? cut[o] : whole[o]; continue; }
            const up = lerp(0.14, 0.4, f) - s + (rough(k * 0.045 + seed, j * 0.11) - 0.5) * 0.55, rise = up > 0 ? up * lerp(3, 0.8, f) + f * Math.min(1, up * 3) * 0.1 * (rough(k * 0.1, j * 0.24 + seed) - 0.5) : 0;      // the unevenness is broad, or the sunny end would hang in folds
            const u = clamp(0.5 + (rise - whole[o]) / 0.24, 0, 1), left = Math.max(0, whole[o] * u + rise * (1 - u) - 0.12 * u * (1 - u)), bank = cut[o] > 0 ? cut[o] * smooth(clamp((s + 0.35) / 0.6, 0, 1)) : 0;      // where slope and heap meet it is rounded off
            now[o] = left > bank && left > 0.01 ? left : s > 0 ? Math.min(cut[o], bank || cut[o]) : bank;
        }
        for (let a = a1 - 1; a >= a0; a--) for (let j = 0, o = a * ROWS, q = Math.min(w - 1, a + 1) * ROWS; j < ROWS; j++) { // a shadow is handed on from the column next to it, on the sun's side
            const e = Math.min(ROWS - 1, j + 1), s = a === w - 1 ? 0 : 0.4 * Math.max(now[q + j], dark[q + j]) + 0.6 * Math.max(now[q + e], dark[q + e]) - FALLS;
            dark[o + j] = s > 0 ? s : 0;
        }
        light(d, now, dark, raw, a0, a1, ROWS);
        const b0 = Math.max(0, a0 - CREST - 4), foot = a => Math.round(ground[a + LEAN]) + oy;
        for (let a = b0; a < a1; a++) { // a little further at the end that meets you: a lip
            const c = CREST * smooth(clamp(0.5 - (way[a + LEAN + 4] + 30 * soft[a + LEAN + 4]) / 24, 0, 1)), lip = c * 0.5 * (1 - smooth(clamp((a - LPAD - 12) / 18, 0, 1)));      // none where he has been through
            for (let y = 0, p = a, f = foot(a); y < high; y++, p += w) { const t = (f - y) / tall, k = t > 0 ? Math.round(c * smooth(clamp((t - 0.34) / 0.44, 0, 1)) * (1 - 0.4 * smooth(clamp((t - 0.8) / 0.25, 0, 1))) + lip * smooth(clamp((t - 0.62) / 0.2, 0, 1))) : 0; map[p] = a + k < w ? raw[p + k] : 0; }
        }
        tidy(map, w, high, b0, a1);
        // a thin blue line down the shaded side, but never down a slope that has slumped, and a broken, paler one behind the crest, to part white from white
        for (let a = Math.max(1, b0); a < a1 - 1; a++) {
            const f = foot(a); let top = 1; while (top < f && !snowy(map[top * w + a])) top++;
            if (way[a + LEAN] < -44) for (let y = top; y < f - 5; y++) { const p = y * w + a; if (snowy(map[p]) && !snowy(map[p - 1]) && !snowy(map[p + w - 1])) map[p] = NUM.wall; }
            const t = (f - top) / tall, p = (top - 1) * w + a; if (t > 0.14 && !snowy(map[p + 1]) && speck[a * 3 + d.seed & 511 | (a >> 2 & 63) << 9] > (t > 0.34 ? 50 : 130)) map[p] = t > 0.42 ? NUM.powLo : NUM.lo;
        }
        for (const b of d.bits) if (b.cut ? way[b.k] > 10 : way[b.k] < -4) stamp(map, w, b, b0, a1);
        for (const [e, dir] of d.edges) for (let q = 0; q < 6; q++) { // lumps that have tumbled down to the foot of a slope
            const u = wild[e * 7 + q * 131 + seed & 4095], v = wild[e * 5 + q * 57 + seed & 4095], z = -0.35 + 1.15 * v, j = Math.round((NEAR - z) / DZ), k = e + dir * (q * 3 - 1 + u * 6 | 0), a = k - SHIFT[j]; if (soft[k] <= q * 0.15 || a < 3 || a > w - 4) continue;
            stamp(map, w, { a, y: Math.round(ground[k] - Math.max(0, now[a * ROWS + j]) * UP + z * DOWN) + oy, n: [3, 2, 1, 2, 0, 1][q] }, b0, a1);
        }
        return b0;
    }
    function colour(c, map, L, a0, a1) { // tint(), for some of the columns
        const w = c.width, h = c.height;
        if (!c.pen) { c.pen = c.getContext('2d'); c.im = c.pen.createImageData(w, h); c.out = new Uint32Array(c.im.data.buffer); }
        if (c.lit !== L.i) { const s = pack(L.rgb.shadow) & 0xffffff; c.lit = L.i; c.lut = new Uint32Array(OWN + 4); NAMES.forEach((n, i) => { c.lut[i + 1] = L.px[n]; }); c.lut[DIM] = (180 << 24 | s) >>> 0; c.lut[DIMMER] = (105 << 24 | s) >>> 0; a0 = 0; a1 = w; }
        const o = c.out, lut = c.lut;
        for (let y = 0; y < h; y++) for (let p = y * w + a0, e = y * w + a1; p < e; p++) o[p] = lut[map[p]];
        c.pen.putImageData(c.im, 0, 0, a0, 0, a1 - a0, h);
    }
    function keep(d, i, L) { // bring a drift up to date: who has been through it, and the hour
        const r = G.race.riders[i], h = d.h, n = d.dug.length, first = d.fresh, t = G.trail[LANES[i]], tick = G.race.tick, inside = r.deep && r.x > h.a - 1 && r.x < h.b;
        if (first) { d.dug.fill(0); d.past = false; d.lo = n; d.hi = d.last = -1; d.slip = inside ? 0 : 1; d.out = d.since = d.drew = -99; d.edges = []; }
        if (!d.past && r.sunk >> h.i & 1) { // only where he ploughed: a heap he cleared stays whole
            if (!first && d.last < 0) d.since = tick;
            const front = r.x + REACH - 1.5 * (1 - clamp((tick - d.since) / 9, 0, 1));      // it gives way over a few ticks, not all at once
            for (let k = 0; k < n; k++) if (!d.dug[k]) { const x = d.at(k), c = cell(x); if (x < front && ((t[c] | t[c + 1]) & 1 || r.deep && x > r.x)) { d.dug[k] = 1; d.lo = Math.min(d.lo, k); d.hi = k; } }
            d.past = r.x > h.b + 3;
        }
        const work = d.hi >= 0, start = work && (d.last < 0 || !d.dug[d.lo - 1]), was = d.slip;      // start: he has only just run into it, or has come down on what was left
        if (work) d.last = Math.max(d.last, d.hi);
        if (inside) d.out = tick;
        const slip = d.last < 0 ? was : inside ? start ? 0 : Math.max(0, was - 0.02) : clamp((tick - d.out) / 14, was, 1);      // once he is out of it, the snow ahead of him slides down
        const sinks = d.last >= 0 && !inside && slip > was;
        if (!d.ready && (work || !first && budget.snow-- > 0)) trench(d);     // made ready while nothing else is
        if (first || (work || sinks) && (tick % 3 === i || tick - d.drew > 3)) { // the three take turns
            const { way, soft, last } = d; let run = 99; d.slip = slip; d.drew = tick; d.edges = [];      // how far each column is from the end of the ploughed part, in pixels, + inside it
            for (let k = 0; k < n; k++) { run = k && d.dug[k] === d.dug[k - 1] ? run + 1 : k ? 1 : 99; way[k] = run; }
            for (let k = n - 1, back = 99; k >= 0; k--) { back = k < n - 1 && d.dug[k] === d.dug[k + 1] ? back + 1 : k < n - 1 ? 1 : 99; way[k] = Math.min(way[k], back) * (d.dug[k] ? 1 : -1); soft[k] = Math.abs(Math.abs(way[k]) - Math.abs(k - last)) < 2 ? slip : 1; if (k && d.dug[k] !== d.dug[k - 1]) d.edges.push([k, d.dug[k] ? 1 : -1]); }      // soft: how far the slope there has slumped
            const lo = work ? d.lo : last - 28, hi = work ? d.hi : last, a1 = first ? d.w : Math.min(d.w, hi - LEAN + 36 + Math.round(slip * 32)), a0 = first ? 0 : Math.max(0, lo - LEAN - 58 - (start ? 50 : 0)), b0 = refresh(d, a0, a1);
            d.fresh = false; d.lo = n; d.hi = -1; colour(d.pic, d.pic.map, L, b0, a1);
        } else if (d.pic.lit !== L.i && (budget.all || budget.snow-- > 0)) colour(d.pic, d.pic.map, L, 0, d.w);
    }
    function heaps(i, L) {
        const c = G.race.c;
        for (const h of c.heaps) {
            const z = laneZ(i, h.a, false), x = scrX(h.a, z) - LPAD, y = scrY(S.groundY(c, 'low', h.a), z);
            if (x > W + 500 || x < -LPAD - RPAD - 160) continue;
            const seen = x < W && x + (h.b - h.a) * PX + LPAD + RPAD > 0;
            if (!seen && (drifts.has(c.id + '|' + h.i + '|' + i) || budget.snow-- <= 0)) continue;     // the next ones are made ready before they come into the picture
            const d = drift(h, i); keep(d, i, L);
            if (seen) { ctx.drawImage(d.pic, x, y - d.oy); if (!calm) glints(d, x, y - d.oy); }
        }
    }
    function glints(d, x, y) { // now and then the crust catches the light, just under the crest
        for (let k = 0; k < (d.h.long ? 4 : 2); k++) {
            const u = G.t * 0.55 + k * 0.37 + d.seed * 0.13, t = u % 1; if (t > 0.2) continue;
            const a = LPAD + Math.round((0.3 + ((Math.floor(u) * 0.618 + k * 0.29) % 1) * (d.h.b - d.h.a - 0.9)) * PX), map = d.pic.map; if (d.dug[a + LEAN]) continue;
            let p = a; while (p < map.length && map[p] !== NUM.hi) p += d.w; if (p >= map.length) continue;
            const b = y + (p / d.w | 0) + 2 + k % 2, n = t > 0.05 && t < 0.15 ? 2 : 1; rect(x + a - n, b, n * 2 + 1, 1, '#fff'); rect(x + a, b - n, 1, n * 2 + 1, '#fff');
        }
    }
    // What he pushes up in front of himself while he is stuck: a long, low, crumbly mound from his boots
    // to past his mittens. Drawn once, three times over so that it tumbles; WAIST is where his middle is.
    const WAVE = 136, WAIST = 60, FOOT = 38; let waves = null;
    const MOUND = [[-2, 0], [-1.35, 0.3], [-0.4, 0.46], [0.4, 0.46], [1.15, 0.56], [1.6, 0.4], [2.45, 0]];
    function makeWaves() {
        waves = [0, 1, 2].map(turn => {
            const d = { w: WAVE, high: FOOT + 14, oy: FOOT - 7, seed: 60 + turn * 9, ground: new Float32Array(WAVE + LEAN * 2), bits: [] }, f = new Float32Array(WAVE * ROWS), dark = new Float32Array(WAVE * ROWS), R = S.rng(31), rows = 26;
            const along = x => { let k = 0; while (k < MOUND.length - 2 && x > MOUND[k + 1][0]) k++; const [p, a] = MOUND[k], [q, b] = MOUND[k + 1]; return lerp(a, b, smooth(clamp((x - p) / (q - p), 0, 1))); };
            for (let a = 0; a < WAVE; a++) for (let j = 0; j < rows; j++) {
                const x = (a + SHIFT[j] - LEAN - WAIST) / PX, z = DEPTH[j], c = 0.36 + 0.14 * rough(x * 1.8, 7), v = z > c ? 1 - Math.pow((z - c) / (NEAR - 0.05 - c), 1.25) : 1 - Math.pow((c - z) / 0.36, 2);
                const H = v > 0 ? along(x) * v * (0.7 + 0.5 * rough(x * 2.3 + turn * 0.35, z * 2.6)) : 0; f[a * ROWS + j] = H; if (H > 0.02) dark[a * ROWS + j] = H + 0.03 + 0.05 * smooth(clamp(x, 0, 1));      // half in the shade of the snow still ahead of him
            }
            d.pic = sheetOf(WAVE, d.high); const map = d.pic.map; light(d, f, dark, map, 0, WAVE, rows); tidy(map, WAVE, d.high, 0, WAVE);
            const top = a => { let y = 0; while (y < d.high - 1 && !map[y * WAVE + a]) y++; return y; };
            for (let a = 10; a < WAVE - 12; a += 5 + R() * 5 | 0) { const n = R() * 3 | 0; stamp(map, WAVE, { a: a + (turn * 2 + a) % 3 - 1, y: top(a) + 1 + (turn + a) % 2, n }, 0, WAVE); }      // the broken rim
            for (const [a, up, n] of [[86, 1, 3], [93, 3, 4], [99, 0, 2], [104, 3, 3], [111, 1, 2], [118, 1, 1], [70, -9, 2], [40, -7, 1], [100, -9, 3], [52, -11, 1]]) stamp(map, WAVE, { a: a + (turn + n) % 3 - 1, y: top(a) - up + (turn * a) % 2, n }, 0, WAVE);      // and what tumbles off it before his mittens
            d.crest = Uint8Array.from({ length: WAVE }, (_, a) => Math.max(1, FOOT - top(a)));
            return d;
        });
    }
    setTimeout(() => { if (!waves) makeWaves(); }, 1300);       // made ready before anybody is stuck: it takes a moment
    function pushed(r, s, L) {
        const c = G.race.c, m = r.mound, px = m.t ? m.x : s.px, sx = m.t ? riderX(px, s.z) : s.x, h = c.heaps.find(o => px > o.a - 1 && px < o.b + 2); if (!h) return;      // once he has left it, it stays where it was, and sinks here a little sooner than there
        if (!waves) makeWaves();
        const d = waves[calm ? 0 : Math.floor(G.t * 8) % 3], chin = s.y + s.fr.fy + 11;
        if (d.pic.lit !== L.i) colour(d.pic, d.pic.map, L, 0, WAVE);
        for (let a = 0; a < WAVE; a += 4) { // in strips, so it lies along the slope, sinks away where the heap ends, and never comes over his chin
            const q = a + 2 - WAIST, x = px + q / PX, high = m.f * (m.t ? 1 - smooth(clamp((m.t - 4 * rough(a * 0.06, 5)) / 8, 0, 1)) : 1), y = riderY(S.groundY(c, 'low', x), s.z) + 7;
            const f = Math.min(high * smooth(clamp(Math.min((x - h.a + 0.9) / 0.9, (h.b + 1.6 - x) / 1.4), 0, 1)), (y - chin + Math.max(0, Math.abs(q + sx - s.x - s.fr.fx) - 17) * 0.8) / Math.max(d.crest[a], d.crest[a + 3])); if (f < 0.06) continue;
            const up = Math.round(FOOT * f); ctx.drawImage(d.pic, a, 0, 4, d.high, sx - WAIST + a, y - up, 4, up + Math.round((d.high - FOOT) * f));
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
        for (let i = 0; i < 7; i++) { const t = (G.t * 0.3 + i / 7 + seed) % 1; ctx.globalAlpha = 0.85 - 0.6 * t; clump(clumps(L, ''), 2 + t * 3.4 | 0, i % 3, t > 0.75 ? 1 : 0, gx + w * 0.5 + 2 + Math.sin(t * 5 + seed) * 3 + t * 7 | 0, gy - h + 1 - t * 28 | 0); }      // smoke from the chimney
        ctx.globalAlpha = 1;
    }

    // ── a level's own weather and lights ─────────────────────────────────────────────────────
    function snowfall(px) { // looks only, and thin enough to see every heap through
        const n = calm ? 40 : Math.round(G.scene.snow * W * 0.32), wind = G.scene.wind || 0.3; ctx.fillStyle = '#fff';
        for (let k = 0; k < n; k++) {
            const a = (k * 0.618034) % 1, b = (k * 0.754878) % 1, near = k % 3, v = 26 + near * -6 + 30 * a;
            const x = (((a * W * 1.3 - (px + G.lap) * (10 + (2 - near) * 7) - G.t * wind * 60 + Math.sin(G.t * 1.3 + k) * 5) % (W + 8)) + W + 8) % (W + 8) - 4, y = (b * H + G.t * v * 1.6) % (H + 6) - 3;
            const X = x | 0, Y = y | 0; ctx.globalAlpha = 0.5 + 0.4 * b;
            if (near === 2) ctx.fillRect(X, Y, 1, 1);
            else if (near === 1) { ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X, Y - 1, 1, 1); ctx.fillRect(X, Y + 1, 1, 1); }      // round, not square: a little plus,
            else { ctx.fillRect(X - 1, Y, 4, 2); ctx.fillRect(X, Y - 1, 2, 1); ctx.fillRect(X, Y + 2, 2, 1); }      // and a disc with its corners off
        }
        ctx.globalAlpha = 1;
    }
    function aurora() { // northern lights: slow curtains, green below and violet above
        const y0 = bg.horizon * 0.2;
        for (const [k, hue, al] of [[0, '#7dffc8', 0.2], [1, '#58e0ff', 0.14], [2, '#c79bff', 0.13]]) for (let x = 0; x < W; x += 3) {
            const t = calm ? 0 : G.t * 0.25, w = Math.sin(x * 0.011 + k * 2 + t) + Math.sin(x * 0.027 - t * 1.4 + k), h = bg.horizon * (0.24 + 0.1 * Math.sin(x * 0.06 + k * 3 + t * 2)), y = y0 + w * 11 + k * 9;
            ctx.fillStyle = hue; ctx.globalAlpha = al * (0.55 + 0.45 * Math.sin(x * 0.045 + k + t * 1.7)); ctx.fillRect(x, y | 0, 3, h | 0); ctx.globalAlpha *= 0.6; ctx.fillRect(x, (y + h) | 0, 3, 5);
        }
        ctx.globalAlpha = 1;
    }
    const BULBS = ['#ff5a4e', '#ffd84a', '#56d364', '#4fb7ff', '#ff8ad8'];
    function lamp(o, L) { // a lamp post, and coloured bulbs on a string to the next
        const x = scrX(o.x, o.z), y = scrY(bankTop(o.x) + 0.4, o.z), top = y - 58, dark = clamp((L.u - 0.3) / 0.5, 0, 1);
        if (!o.last) {
            const x2 = scrX(o.x + 13, o.z), y2 = scrY(bankTop(o.x + 13) + 0.4, o.z) - 58, n = 16;
            for (let k = 1; k < n; k++) {
                const t = k / n, bx = Math.round(lerp(x, x2, t)), by = Math.round(lerp(top, y2, t) + Math.sin(Math.PI * t) * 16), on = (k + Math.floor(G.t * 2)) % 3 > 0;
                rect(bx - 12, by - 1, 24, 1, INK);
                if (on && dark > 0.2) { ctx.globalAlpha = 0.3 * dark; rect(bx - 3, by - 1, 8, 8, BULBS[k % 5]); ctx.globalAlpha = 1; }
                rect(bx - 1, by, 4, 5, INK); rect(bx, by + 1, 2, 3, BULBS[k % 5]);
            }
        }
        rect(x - 2, top, 5, y - top + 2, INK); rect(x - 1, top, 3, y - top + 1, '#3d4a86');
        if (dark > 0) for (const [r, al] of [[20, 0.1], [13, 0.18], [8, 0.3]]) { ctx.globalAlpha = al * dark; ctx.fillStyle = '#ffd27a'; for (let q = -r; q <= r; q++) { const hw = Math.sqrt(r * r - q * q) | 0; ctx.fillRect(x - hw, top - 5 + q, hw * 2 + 1, 1); } }
        ctx.globalAlpha = 1; rect(x - 5, top - 11, 11, 13, INK); rect(x - 4, top - 10, 9, 11, dark > 0.15 ? '#ffe9a6' : '#e8d9b4'); rect(x - 6, top - 13, 13, 3, INK); rect(x - 5, top - 14, 11, 2, L.css.hi);
    }
    function fan(o) { // one of the family who isn't racing today
        const p = rig.show(o.fan, Math.floor(G.t * 3 + o.beat * 9) % 2 ? ['cheer1', 'wave2'] : ['cheer2', 'wave1', 'cheer1']); if (!p) return;
        ctx.drawImage(p.c, scrX(o.x, o.z) - p.ox, scrY(bankTop(o.x) + 0.35, o.z) - p.oy - (Math.sin(G.t * 9 + o.beat * 20) > 0.2 ? 3 : 0));
    }

    function pal(o) { // he hops as somebody goes by, and they all jump with you when you go up. Not on the six hills: there he stands and watches
        const p = G.race.player, d = G.race.riders.reduce((v, r) => { const q = r.x - o.x; return q > -0.7 && q < 2 ? q : v; }, 9), lag = 0.62 - G.bubble - o.beat * 0.22;
        let k = d < 9 ? (d + 0.7) / 2.7 : 0; if (G.bubble > 0 && lag > 0 && lag < 0.3 && Math.abs(o.x - p.x) < 11) k = lag / 0.3; if (six()) k = 0;
        const up = k ? Math.round(Math.sin(k * Math.PI) * 9) : 0, idle = calm ? 0 : Math.floor(G.t * 1.5 + o.beat * 5) & 1, x = scrX(o.x, o.z), y = scrY(bankTop(o.x) + (o.near ? 0.1 : 0.32), o.z);
        ctx.globalAlpha = 0.5; ctx.fillStyle = G.L.css.shadow; ctx.fillRect(x - 6, y - 1, 14, 2); ctx.fillRect(x - 4, y + 1, 10, 1); ctx.globalAlpha = 1;
        const a = rig.prop(up > 2 ? o.pal + 'hop' : o.pal === 'fox' ? 'fox1' : 'penguin' + (1 + idle)); if (a) ctx.drawImage(a.c, x - a.ax, y - a.ay - up);
    }

    // ── snow in the air ──────────────────────────────────────────────────────────────────────
    const puffs = [];
    const RP = S.rng(99);
    function puff(x, y, z, n, o) { // a scoop of loose snow: a few big lumps, more small ones, and powder that hangs in the air
        const w = o.w || 0.5, sp = o.sp || 1.5, m = o.star || n < 3 ? n : n * 1.4 | 0;
        for (let i = 0; i < m && puffs.length < 220; i++) {
            const a = RP() * 6.3, q = Math.sqrt(RP()), dx = Math.cos(a) * q, dy = Math.sin(a) * q, u = RP(), rank = m < 6 ? RP() : 1 - (i + 1) / m, size = o.star ? 0.6 + u : rank < 0.14 ? 1.1 + 0.4 * u : rank < 0.45 ? 0.6 + 0.4 * u : 0.2 + 0.3 * u;      // they start in a round heap and fly outward from its middle, so they never line up; the big ones lie on top
            puffs.push({ x: x + dx * w * 0.5, y: y + (o.star ? RP() * 0.15 : (dy + 1) * w * 0.2), z: z + (RP() - 0.5) * 0.5, vx: (o.vx || 0) + (dx * 0.55 + (RP() - 0.5) * 0.5) * sp,
                vy: (o.vy || 1) * (0.4 + RP()) * (size < 0.55 ? 1.15 : 1), r: (o.r || 2) * size, fine: size < 0.55, kind: RP() * 3 | 0, col: o.col, t: 0, life: (o.life || 0.5) * (0.6 + RP() * 0.7), star: o.star });
        }
    }
    function stepPuffs(dt) {
        for (let i = puffs.length - 1; i >= 0; i--) {
            const p = puffs[i]; p.t += dt;
            if (p.t > p.life) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; }
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= p.star === 'wind' ? 0 : (p.star ? 2 : p.fine ? 3.6 : 5) * dt; if (p.fine && !p.star) p.vx -= p.vx * 1.8 * dt;
        }
    }
    function drawPuffs(L, over, z0, z1) { // the snow thrown up in one lane, so it never lands on a nearer face
        let snow = null;
        for (const p of puffs) {
            if (p.over !== over || p.z <= z0 || p.z > z1) continue;
            const k = 1 - p.t / p.life, x = scrX(p.x, p.z), y = scrY(p.y, p.z);
            if (p.star === 'wind') { ctx.globalAlpha = 0.75 * k; rect(x, y, 14 * p.r, 1, p.col || '#fff'); ctx.globalAlpha = 1; continue; }
            if (p.star) {
                const a = k > 0.45 ? 3 : 2;
                rect(x - a - 1, y - 1, a * 2 + 3, 3, INK); rect(x - 1, y - a - 1, 3, a * 2 + 3, INK);
                rect(x - a, y, a * 2 + 1, 1, '#ffe100'); rect(x, y - a, 1, a * 2 + 1, '#ffe100'); rect(x, y, 1, 1, '#fff');
                continue;
            }
            const n = Math.min(6, Math.round(p.r * Math.min(1, 0.3 + 1.2 * k))), wear = k > 0.55 ? 0 : k > 0.36 ? 1 : k > 0.17 ? 2 : 3, pic = p.col ? clumps(L, p.col) : (snow = snow || clumps(L, ''));
            clump(pic, n, p.kind, wear, x, y);
        }
    }
    const clump = (pic, n, kind, wear, x, y) => ctx.drawImage(pic, (kind + wear * 3) * CLUMP, n * CLUMP, CLUMP, CLUMP, x - 8, y - 8, CLUMP, CLUMP);
    // The clumps themselves, drawn once: seven sizes, three kinds of each, and four ages. A clump is a few
    // round lumps stuck together, each lit like a ball from the upper right, so the shade is a crescent at
    // its lower left. As it ages it loses its rim, then comes apart into small lumps, and those shrink.
    const CLUMP = 17, clumpSheets = new Map(), LOBES = [ // across, down and how big, for a clump one pixel in radius: a ball, two side by side, and three together
        [[0, 0.08, 0.94], [0.12, -0.46, 0.62]],
        [[-0.52, 0.16, 0.62], [0.36, -0.06, 0.76]],
        [[0.05, -0.42, 0.62], [-0.5, 0.2, 0.52], [0.46, 0.34, 0.56]],
    ], GRAINS = ['1121', '0121', '1120'], AGES = [[1, 1], [0.92, 1], [0.52, 1.25], [0.3, 1.45]];      // how big the lumps still are, and how far they have drifted apart
    function clumps(L, col) {
        let c = clumpSheets.get(col);
        if (c && c.lit === L.i) return c;
        const mix = (a, b, f) => pack(a.map((v, j) => Math.round(lerp(v, b[j], f)))), day = 1 - clamp(L.u, 0, 1), tone = col && hex(col), own = col ? [pack(tone), mix(tone, L.rgb.lo, 0.3), mix(tone, L.rgb.lo, 0.65), mix(tone, L.rgb.deep, 0.7)] : [L.px.hi, mix(L.rgb.mid, L.rgb.lo, 0.6 * day), mix(L.rgb.lo, L.rgb.deep, 0.5 * day), L.px.deep];
        if (!c) {
            c = document.createElement('canvas'); c.width = CLUMP * 12; c.height = CLUMP * 7; const o = c.map = new Uint8Array(c.width * c.height), R = S.rng(77);
            for (let n = 0; n < 7; n++) for (let kind = 0; kind < 3; kind++) {
                const lobes = LOBES[kind].map(([a, b, r]) => [a + (R() - 0.5) * 0.16, b + (R() - 0.5) * 0.16, r]), nick = Array.from({ length: 24 }, () => R()), lit = new Float32Array(CLUMP * CLUMP);
                AGES.forEach(([big, apart], wear) => {
                    for (let y = 0; y < CLUMP; y++) for (let x = 0; x < CLUMP; x++) { // lit: how much each spot faces the light, -9 where there is no snow
                        const dx = x - 8, dy = y - 8, eat = wear === 1 ? nick[(Math.atan2(dy, dx) + 3.15) * 3.8 | 0] * 0.3 : 0; let top = -1, v = -9;      // eat: the rim goes in bites, not in specks
                        for (const [a, b, r] of lobes) {
                            const br = Math.max(0.75, (n * 0.98 + 0.3) * r * big - eat * n * 0.7), u = dx - a * n * apart, w = dy - b * n * apart, h = Math.sqrt(br * br - u * u - w * w);
                            if (h + br * 0.3 > top) { top = h + br * 0.3; v = (u * 0.5 - w * 0.62 + h * 0.6) / br; }
                        }
                        lit[y * CLUMP + x] = v;
                    }
                    for (let y = 0; y < CLUMP; y++) for (let x = 0; x < CLUMP; x++) {
                        const q = y * CLUMP + x, at = (y - 8) * 2 + x - 8, deep = y > 14 || x < 2 || lit[q + CLUMP * 2 - 2] < -1; let v = 0;      // deep: this is the outer rim, away from the light. Where one lump meets another it stays pale
                        if (n < 2) v = x < 8 || x > 9 || y < 8 || y > 9 ? 0 : n && !wear ? +GRAINS[kind][at] : at ? 0 : wear < 2 ? 1 : 2;
                        else if (lit[q] > -1) v = lit[q] > 0.36 ? 1 : lit[q] > 0.16 || !deep || n < 3 ? 2 : lit[q] > (n > 4 ? -0.42 : -0.3) ? 3 : 4;
                        if (v) o[(n * CLUMP + y) * c.width + (kind + wear * 3) * CLUMP + x] = OWN + v - 1;
                    }
                });
            }
            clumpSheets.set(col, c);
        }
        tint(c, c.map, L, own); c.lit = L.i;
        return c;
    }
    // A faceful: lumps left on the hat, the cheek and the end of the nose, and a dusting between them.
    // The eyes stay clear. It drops off again bit by bit.
    const FACE = [
        [[-11, -18, ['...111..', '.111111.', '111111112', '211111112', '.2221122.', '...3223..']], [5, 1, ['..11.', '.1111', '11112', '.2232']], [-10, 1, ['.11..', '1111.', '11111', '21112', '.323.']], [0, -12, ['.11.11.', '1111112', '.233.2.']], [-4, 6, ['.11.11.', '2111112', '.32.23.']]],
        [[-7, -17, ['...111..', '.1111111', '111111112', '.22111112', '...22112.', '....323..']], [5, 2, ['.11..', '11111', '21112', '.323.']], [-11, 0, ['..11.', '.1111', '111112', '211112', '.3233.']], [-14, -11, ['.111.', '11112', '.2323']], [-3, 7, ['.111.', '21112', '.323.']]],
    ], DUST = [[-9, -11], [3, -11], [8, -8], [-13, -2], [-10, 1], [-5, 4], [-7, 8], [2, 6], [9, 1], [4, 9], [-15, 7], [-1, -17], [-4, -10], [10, 6], [1, 3]];
    const facefuls = new Map(), HALF = 24;
    function faceful(L, i, left, turn) { // left: 2 all of it, 1 some, 0 only the dusting. turn: how far his head is tipped, in degrees
        const key = turn * 10 + i * 3 + left; let c = facefuls.get(key);
        if (!c) {
            c = document.createElement('canvas'); c.width = c.height = HALF * 2; facefuls.set(key, c);
            const o = c.map = new Uint8Array(HALF * HALF * 4), cs = Math.cos(turn * Math.PI / 180), sn = Math.sin(turn * Math.PI / 180), at = (x, y) => [Math.round(x * cs + y * sn), Math.round(y * cs - x * sn)];
            const dot = (x, y, v) => { const u = x * cs - y * sn, w = x * sn + y * cs; if (u > -5 && u < 14 && w > -6 && w < 1) return; const q = (y + HALF) * HALF * 2 + x + HALF; if (v < 2 || !o[q]) o[q] = OWN + v - 1; };      // never over the eyes
            FACE[i & 1].forEach(([x, y, rows], n) => { if (left < 2 && (left === 0 || n % 2)) return; const w = rows[0].length >> 1, h = rows.length >> 1, [cx, cy] = at(x + w, y + h); rows.forEach((row, b) => { for (let a = 0; a < row.length; a++) if (row[a] !== '.') dot(cx - w + a, cy - h + b, +row[a]); }); });
            DUST.forEach(([x, y], n) => { if (n % 3 === i) return; const [a, b] = at(x, y); dot(a, b, 1); if (n % 4 === 0) dot(a - 1, b, 2); });
        }
        if (c.lit !== L.i) { tint(c, c.map, L, [L.px.hi, L.px.lo, L.px.deep]); c.lit = L.i; }
        return c;
    }

    // ── sound: a few synthesized noises, nothing the game depends on ─────────────────────────
    const snd = { ac: null };
    function audio() {
        if (snd.ac) { if (snd.ac.state !== 'running') snd.ac.resume().catch(() => {}); return; }      // a phone that was locked calls it 'interrupted'
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
            const ac = snd.ac = new AC(), out = snd.out = ac.createGain();
            out.gain.value = 0; out.connect(ac.destination); hush(); curtain();
            const buf = snd.buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            const s = ac.createBufferSource(); s.buffer = buf; s.loop = true;
            snd.f = ac.createBiquadFilter(); snd.f.type = 'bandpass'; snd.f.Q.value = 0.7; snd.f.frequency.value = 600;
            snd.g = ac.createGain(); snd.g.gain.value = 0;
            s.connect(snd.f); snd.f.connect(snd.g); snd.g.connect(out); s.start();
        } catch (e) { snd.ac = null; }
        if (snd.ac) { band('attach', snd.ac); score(); }
    }
    // The music (music.js) has its own way out, so it plays behind the title too. It is told what is going on and does the
    // rest itself; it may be missing, and if something in it breaks the race goes on without it. score() says how things stand and may be
    // called as often as you like. fresh: a race has just begun, so the music begins again as well. Two questions it answers: is there
    // a piece for this finish (fanfare, then no jingle), and by how many semitones must bells and tunes, written in C, move to fit it (key)?
    const band = (what, ...a) => { try { if (window.SnowMusic && snd.ac) return window.SnowMusic[what](...a); } catch (e) { console.error(e); } };
    function score(fresh) {
        if (!G.race) return;
        band('on', opt.music && !opt.mute); band('pause', !!G.paused); muffled(true);
        band('scene', G.net && G.mode === 'done' && !G.place ? 'race' : G.mode, { hill: hills()[G.hill].level || 1, place: G.mode === 'done' ? G.place : 0, fresh: !!fresh });
    }
    function muffled(anyway) { // packed in a snowman, rolled up in a snowball, under water or in a pause: as through snow
        const p = G.race.player, on = !!(G.paused || G.mode !== 'title' && (p.pack > 0 || p.roll > 0 || p.swim)); if (on !== snd.deaf || anyway) { snd.deaf = on; band('muffle', on); }
    }
    // No sound while it is switched off, in a pause, or behind the title, where the game races by itself. ui() asks every time
    const hush = () => { if (snd.out) snd.out.gain.setTargetAtTime(opt.mute || G.paused || G.mode === 'title' ? 0 : 0.5, snd.ac.currentTime, 0.01); };
    // What stands along the hill has a way out of its own (side): louder than its small numbers say, never more than four of
    // them at once, and it is shut when a race begins, so that no cow goes on mooing on the next hill.
    let beside = [];       // from when to when each of them sounds
    function curtain() {
        shouted = yell.at = -9; const ac = snd.ac; if (!ac) return; shut(); if (snd.side) snd.side.gain.setTargetAtTime(0, ac.currentTime, 0.03);
        snd.side = ac.createGain(); snd.side.gain.value = 2.2; snd.side.connect(snd.out); beside = [];
    }
    const aside = (make, when) => (...a) => { // when: which of the numbers says how much later
        if (!snd.ac) return; const now = snd.ac.currentTime, from = now + (a[when] || 0), to = from + a[2], full = t => beside.filter(v => v[0] <= t && v[1] > t).length > 3;
        beside = beside.filter(v => v[1] > now); if (full(from) || beside.some(v => v[0] > from && v[0] < to && full(v[0]))) return;
        beside.push([from, to]); const g = make(...a); g.disconnect(); g.connect(snd.side);
    };
    // at: so much later; soft: how long it takes to swell up. Without it, it is there at once, but never with a click
    function whoosh(f0, f1, dur, vol, at, soft) {
        const ac = snd.ac; if (!ac) return;
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + (at || 0);
        s.buffer = snd.buf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2;
        f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (soft || 0.006)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        s.connect(f); f.connect(g); g.connect(snd.out); s.start(t, Math.random() * 0.4, dur); return g;
    }
    // to: where it glides, or a list of places on the way. Struck, it rings off. With soft it is a voice: it swells up so many
    // seconds, keeps on and dies away; and a sawtooth then has a mouth, which takes the buzz off.
    function note(freq, at, dur, vol, type, to, soft) {
        const ac = snd.ac; if (!ac) return; if (!to && !soft) freq = Math.min(freq * Math.pow(2, (band('key') || 0) / 12), ac.sampleRate / 2);      // what rings goes along with the music; voices and slides don't
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at, way = to ? [].concat(to) : [];
        o.type = type || 'square'; o.frequency.setValueAtTime(freq, t); way.forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + dur * (i + 1) / way.length));
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (soft || 0.004));
        if (soft) { g.gain.setValueAtTime(vol, t + Math.max(soft, dur * 0.6)); g.gain.linearRampToValueAtTime(0, t + dur); } else g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        if (soft && type === 'sawtooth') { const m = ac.createBiquadFilter(); m.type = 'lowpass'; m.frequency.value = Math.max(...way, freq) * 6; m.Q.value = 3; o.connect(m); m.connect(g); } else o.connect(g);
        g.connect(snd.out); o.start(t); o.stop(t + dur + 0.02); return g;
    }
    // "Uppah!" in the runner's own voice: a buzzy "up", a stop for the p, then "pah" with a sparkle.
    // Again within a moment it is quieter, so tapping away doesn't wear it out.
    let shouted = -9;
    function shout(big) {
        const ac = snd.ac; if (!ac) return;
        const t = ac.currentTime, vol = 0.85 * (t - shouted < 0.7 ? 0.45 : 1), p = 1.06 * (1 + 0.14 * big), ring = () => [523, 659, 784].forEach((n, i) => note(n * (1 + 0.12 * big), 0.15 + i * 0.05, 0.12, 0.06 * vol));
        if (yell.mine && t - yell.at < yell.long - 0.06) { ring(); return; }      // he is still saying the other thing: the hop rings all the same
        shut(); shouted = t; const g = ac.createGain(), o = ac.createOscillator(), f = ac.createBiquadFilter();
        g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + 0.08); g.gain.linearRampToValueAtTime(vol * 0.02, t + 0.1);
        g.gain.setValueAtTime(vol * 0.02, t + 0.13); g.gain.linearRampToValueAtTime(vol, t + 0.15); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        o.type = 'sawtooth'; o.frequency.setValueAtTime(280 * p, t); o.frequency.exponentialRampToValueAtTime(480 * p, t + 0.09); o.frequency.exponentialRampToValueAtTime(340 * p, t + 0.2);
        f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1250, t + 0.09);
        o.connect(f); f.connect(g); g.connect(snd.said = lips()); o.start(t); o.stop(t + 0.36); ring();
    }
    // What is said goes out through here, a little rough, like an old game, and one thing at a time: shut() stops an "egg nog" in the middle of a word
    const shut = () => { if (yell.g) yell.g.gain.setTargetAtTime(0, snd.ac.currentTime, 0.012); yell.g = null; };
    function lips() {
        const ac = snd.ac, l = ac.createGain();
        if (!snd.crush) {
            const c = new Float32Array(512); for (let i = 0; i < 512; i++) c[i] = Math.round((i / 256 - 1) * 128) / 128;
            snd.crush = ac.createWaveShaper(); snd.crush.curve = c; snd.crush.connect(snd.out);
        }
        l.connect(snd.crush); return l;
    }
    // "Egg nog!" Everybody has a voice of his own (voices.js). They are reckoned out one after the other while nobody is waiting for them. Without that file there is only the bubble
    const yell = { at: -9, mine: false, g: null, long: 0 }, spoken = {}, WORD = 0.55;       // long: how many seconds he takes to say it. WORD: how loud
    const voice = id => { const V = window.SnowVoices; if (spoken[id] || !V) return spoken[id]; const q = V.say(id), b = snd.ac.createBuffer(1, q.d.length, V.HZ); b.getChannelData(0).set(q.d); return spoken[id] = [b, q.long]; };
    (function ahead(l, wait) { if (l.length) setTimeout(() => { try { window.SnowVoices.say(l[0]); ahead(l.slice(1), 120); } catch (e) { console.error(e); } }, wait); })(window.SnowVoices ? Object.keys(window.SnowVoices.WHO) : [], 2600);
    function eggnog(id, mine) {
        const ac = snd.ac, v = ac && voice(id); if (!v) return; const t = ac.currentTime, s = ac.createBufferSource();
        shut(); if (snd.said) snd.said.gain.setTargetAtTime(0, t, 0.012);
        yell.at = t; yell.mine = mine; yell.long = v[1]; const out = yell.g = lips(); out.gain.value = WORD * (mine ? 1 : 0.4); s.buffer = v[0]; s.connect(out); s.start(t);
    }
    const jingle = place => (place === 1 ? [523, 659, 784, 1047, 1319] : place === 2 ? [523, 659, 784, 659] : [440, 523, 440]).forEach((f, i) => note(f, i * 0.1, 0.22, 0.12));

    // ── who races ────────────────────────────────────────────────────────────────────────────
    // You pick who you are. Anybody but Ansel races Ansel and the snowman. Ansel races the snowman and
    // one of the others, out of a hat: nobody comes twice until everybody has been.
    const PEOPLE = ['ansel'].concat(S.FAMILY), DOGS = ['charlie', 'coco'];
    const me = () => G.net ? G.net.me : PEOPLE.includes(opt.me) ? opt.me : 'ansel';
    function draws() { // whose turn is it?
        if (me() !== 'ansel') return 'ansel';
        let bag = [].concat(store.get('bag', [])).filter(id => S.FAMILY.includes(id));
        if (!bag.length) {
            bag = S.FAMILY.slice();
            for (let i = bag.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; }
            if (G.setup && bag[bag.length - 1] === G.setup.near) bag.reverse();        // a fresh bag doesn't begin with whoever was just here
        }
        const id = bag.pop(); store.set('bag', bag);
        return id;
    }

    // ── the game ─────────────────────────────────────────────────────────────────────────────
    // mode: 'title' (bots race behind the title, Ansel's hand shows the gesture), 'race', 'done'
    const G = window.SnowRace = { scene: {}, mode: 'title', t: 0, hill: 0, acc: 0, ready: false, pressed: -9, held: false, race: null, L: null, last: null, replaying: null };
    const tune = () => opt.game === 'now' ? { wait: opt.wait } : {};
    // for the comparison: how often each trial was raced, and how often AGAIN was picked over the other one
    const tally = what => { if (!trial() || G.test) return; const t = book('trials'), k = opt.game; t[k] = t[k] || {}; t[k][what] = (t[k][what] || 0) + 1; store.set('trials', t); };
    const AI = { sigma: 0.05 };                         // a good rider: 50 ms of timing error
    // again: the very same race. rematch: the same rivals, who ride it differently. Otherwise somebody else comes. net: a race with people on other phones (net.js, start), and everything about it is settled already
    function begin(mode, again, rematch, net) {
        G.net = net || null; G.menu = false; G.run = null; if (mode === 'race') unask(); G.count = net ? COUNT : 0; if (net) G.hill = net.hill; else if (G.setup && G.setup.net) G.setup = null;
        const was = G.setup, keep = again && was, seed = keep ? was.seed : (Math.random() * 1e9) >>> 0;
        const same = was && was.me === me(), skill = was && mode !== 'title' ? was.skill : opt.skill;      // whatever is ridden on from here is as hard as this one was; the first page goes by what was picked there
        if (!same) G.coming = null;                         // whoever was next was next for somebody else: nobody races himself
        G.setup = net ? { seed: net.seed, me: net.me, near: net.ids[2], skill: net.skill, net: true } : keep ? was : six() ? { seed, me: me(), near: (rematch || mode === 'title') && same ? was.near : mode === 'race' && G.coming || draws(), skill } : { seed, me: me(), near: was && (was.near === 'papa') !== !!rematch ? 'gigi' : 'papa', skill };
        if (mode === 'race') G.coming = null;
        G.mode = mode; G.replaying = null; G.paused = false; G.wake = 0; curtain();
        G.hill %= hills().length;
        G.race = new S.Race(net ? { hill: hills()[G.hill], seed: net.seed, me: net.me, skill: net.skill, ids: net.ids, here: net.here, mark: net.mark } : { hill: hills()[G.hill], seed: G.setup.seed, me: G.setup.me, near: G.setup.near, far: 'snowman', tune: tune(), skill: G.setup.skill });
        const c = G.race.c; stretch(c); G.lap = G.mid = G.pull = 0;
        G.pilot = mode === 'title' || opt.drive === 'ai' && !net ? S.makeBot(AI, c, seed + 3) : null;
        G.moods = G.race.riders.map(r => RIG.fresh(r.id)); G.rocks = []; G.shows = []; G.hint = false; G.coach = mode === 'race' && !trial() && store.get('good', 0) < 3; G.bubble = 0; G.sips = [null, null, null]; G.tap = false; G.test = false; G.ahead = null; G.gone = {}; G.gap = [];
        G.scene = hills()[G.hill].scene || {}; G.lay = layout(c); G.light = lightCurve(c, G.scene.light);
        G.trail = [0, 1, 2].map(() => new Uint8Array(c.n)); drifts.forEach((d, k) => { if (k.startsWith(c.id + '|')) d.fresh = true; else drifts.delete(k); });
        G.prev = G.race.riders.map(r => ({ x: r.x, y: r.y }));
        G.acc = 0; G.finishT = 0; G.flash = 0; G.slowed = false; puffs.length = 0;     // no countdown: the tap that starts the race is the first uppah
        if (PLACES) PLACES.fresh();
        G.along = PLACES && PLACES.ready() && six() && PLACES.LEVELS[hills()[G.hill].level] || null; G.lately = {};
        G.spots = plant(c); G.jump = true; aim(G.race.player.x, G.race.player.y);      // the very first tick can be a hop already, and whoever answers it must know what is in the picture
        const id = G.race.ids[2], who = S.CAST[id], card = $('card'); card.hidden = true;
        // Which hill is it? Its title comes first, and below it who else is new today. With others it stands there while it counts three, and who they are is written over their heads
        if (six() && mode === 'race') {
            void card.offsetWidth; card.hidden = false; card.className = net ? 'net' : ''; $('cardno').textContent = net && net.races.of > 1 ? 'RACE ' + net.races.k + ' OF ' + net.races.of : 'LEVEL ' + hills()[G.hill].level; $('cardhill').textContent = c.name;
            $('cardname').textContent = net ? '' : NAMES_OF[id]; $('cardsay').textContent = net || !who ? '' : who.caption;
        }
        ui(mode === 'race');
    }
    const easy = () => G.race.skill === 'easy';
    const lapped = (list, o, far) => { for (let x = o.x; x < far; x += LOOP) list.push(Object.assign({}, o, { x })); };
    // What the places along the hill get to see and to draw with (places.js says what is in it).
    let kit = null;
    function lend(c) {
        if (!kit) kit = PLACES.kit({ ctx, calm, rng: S.rng, note: aside(note, 1), whoosh: aside(whoosh, 4), bells: faint, rider: (id, poses) => rig && rig.show(id, poses), since: type => G.lately[type] === undefined ? 99 : (G.race.tick - G.lately[type]) * DT,
            X: (x, z) => scrX(x, z), Y: (x, z, high) => scrY(bankTop(x) + 0.4 + (high || 0), z), on: (x, z, high) => ({ x: scrX(x, z), y: scrY(S.groundY(G.race.c, 'low', x) + (high || 0), z) }), far: v => Math.round((kit.px + G.lap) * v) });
        const p = G.race.player;
        return Object.assign(kit, { c, race: G.race, me: p, px: p.x, py: p.y, t: G.t, W, H, L: G.L || lightAt(0), u: (G.L || lightAt(0)).u, up: 99, n: 0, horizon: bg.horizon + Math.round((G.rise || 0) * 2.5), mode: G.mode });
    }
    const inView = o => { const p = G.race.player.x; return o.from !== undefined ? p >= o.from && p <= o.to : o.x + (o.wide || 4) > cam.x - cam.ax / cam.S - 3 && o.x - (o.wide || 4) < cam.x + (W - cam.ax) / cam.S + 5; };
    // Trees and cabins, always the same for a hill.
    function plant(c) {
        const R = S.rng(c.length * 7), out = [];
        const end = c.length + 10, far = c.length + 150;     // from `end` on, everything repeats once a loop
        const repeat = o => { for (let x = o.x; x < far; x += LOOP) out.push(Object.assign({}, o, { x })); };
        const wetAt = x => c.creeks.some(q => x > q.a - 2.2 && x < q.b + 2.2) || c.boughs.some(q => Math.abs(x - q.x) < 2.2);      // nobody plants a tree in a brook, and the one with the long branch stands by itself
        const tree = x => ({ x, z: -5 - R() * 2.6, size: R() < 0.4 ? 2 : 1, kind: R() * 5 | 0 });
        for (let x = -14; x < end; x += 1.5 + R() * 2.6) { const o = tree(x); if (!wetAt(x)) out.push(o); }
        for (let x = end; x < end + LOOP - 1; x += 1.5 + R() * 2.6) repeat(tree(x));
        const along = G.along || {}, ours = []; let built = []; if (along.build) try { built = along.build(c, lend(c)); } catch (e) { console.error(e); G.along = null; return plant(c); } built.forEach(o => { if (o.loop) lapped(ours, o, far); else ours.push(o); });      // what this hill is about: places_12.js and the others
        for (const [x, s] of along.cabins || [[24, 0.1], [92, 0.5], [148, 0.8]]) out.push({ x, z: -7.2, cabin: s });
        if (along.village !== false) out.push({ x: c.length + 2, z: -7.2, cabin: 0 });    // the village, which they slide through again and again
        if (along.village !== false) for (const [x, z, s] of [[1, -6.4, 0.23], [7.5, -7.2, 0.46], [21, -6.6, 0.69]]) repeat({ x: end + x, z, cabin: s });
        if (G.scene.lamps) for (let x = 6, k = 0; x < c.length + 14; x += 13, k++) out.push({ x, z: -4.55, lamp: k, last: x + 13 >= c.length + 14 });
        // whoever isn't racing today cheers at the finish, and is still there each time round. The dogs sit at the flag instead (places_dogs.js)
        if (six()) PEOPLE.filter(id => !G.race.ids.includes(id) && !DOGS.includes(id) && !(along.lodger && along.lodger(G.race.ids) === id)).forEach((id, k) => {
            const x = c.length + 4 + k * 3.1 - (id === 'stella' && !G.race.ids.includes('mario') ? 1 : 0), z = -4.9 - (k % 2) * 0.5;      // she stands right beside Mario, with nobody in between
            for (const o of out) if (o.size && o.z > z && Math.abs(((o.x - x) % LOOP + LOOP * 1.5) % LOOP - LOOP / 2) < 1.8) o.z = z - 0.1;      // no fir in front of a face
            repeat({ x, z, fan: id, beat: k * 0.37 });
        });
        // penguins by the water and in little crowds along the way, and now and then a fox, on either side of the track
        const Q = S.rng(c.length * 13 + 5), dry = x => x > 8 && x < c.length - 6 && !c.creeks.some(q => x > q.a - 1.2 && x < q.b + 1.2) && !c.boughs.some(q => Math.abs(x - q.x) < 3) && !c.ramps.some(q => x > q.a - 1 && x < q.x + 2);
        const crowd = (x, n, near, fox) => { for (let k = 0; k < n; k++) { const at = x + k * (0.75 + Q() * 0.3); if (dry(at)) out.push({ x: at, z: near ? 5.3 + Q() * 0.5 : -4.35 - Q() * 0.5, pal: fox ? 'fox' : 'penguin', beat: Q(), near }); } };
        const pals = along.pals;
        if (six() && pals !== false) { if (pals !== 'fox') for (const q of c.creeks) crowd(q.b + 1.6, 3, false); for (let x = 16 + Q() * 8, k = 0; x < c.length - 8; x += 21 + Q() * 17, k++) { const fox = pals === 'fox' || pals !== 'penguin' && k % 3 === 1; crowd(x, fox ? 1 : 2 + Q() * 3 | 0, k % 2 === 1, fox); } }
        // no tree stands in front of a cabin
        const across = o => o.x - o.z * SKEW, wide = ART.boxes.cabin[2] / 2.6 / PX, huts = out.filter(o => o.cabin !== undefined);
        const kept = out.filter(o => o.cabin !== undefined || o.fan || !huts.some(h => o.z > h.z - 0.2 && across(o) > across(h) - 0.5 && across(o) < across(h) + wide + 0.5))
            .filter(o => o.near || o.lamp !== undefined || o.fan || !ours.some(h => h.wide && !h.near && Math.abs(across(o) - across(h)) < h.wide / 2 + 0.4 && (o.cabin === undefined ? o.z > h.z - 0.6 : true)));
        kept.push(...ours); if (along.people) kept.push(...along.people(kept, c, lend(c), far));      // those who cheer: last, so that nothing has to make room for them
        kept.sort((a, b) => a.z - b.z); if (G.along) decorate(kept, c);
        return kept;
    }

    // ── glass pickles in some of the firs ───────────────────────────────────────────────────
    // Five kinds: the big frosted blue one, the one with the hat, the thin one, the one with the glitter and the little fat one. The pictures are
    // art/places/pickle*.png, each five times: how far it leans. They hang from the hem of a tier, and every fir keeps what it has, so whoever sees one
    // again finds it again. In the six levels only. They answer nobody and make no sound: now and then the wind moves one a little, and each catches the light once as he comes by.
    const HEMS = [[], [[1, 5], [1, -4], [2, -8], [2, 8]], [[1, 7], [1, -6], [2, -11], [2, 11], [3, -13], [3, 13]]];      // on a small fir and on a big one: which tier, and how far from the middle
    const GLASS = [ // how many pixels it reaches to the left, to the right and down; where it catches the light, and how long the arms of the star are: on a small one a big star would hide it
        { l: 5, r: 11, d: 24, x: -4, y: 11, s: 5 }, { l: 4, r: 7, d: 24, x: -3, y: 17, s: 3 }, { l: 2, r: 6, d: 20, x: -1, y: 9, s: 3 }, { l: 4, r: 5, d: 22, x: -3, y: 10, s: 3 }, { l: 4, r: 7, d: 21, x: -3, y: 9, s: 3 }];
    const BLUE = 0, HAT = 1, LEANT = [-0.14, -0.07, 0, 0.07, 0.14], GLOW = { lit: true, alpha: 0 };
    const firX = o => scrX(o.x, o.z) - (o.size > 1 ? 27 : 19), firY = o => scrY(bankTop(o.x) + 0.5, o.z) - (o.size > 1 ? 90 : 60);      // the top left of its picture
    function hem(size, k) { // where the string is tied, counted from there: a little above the ragged edge, where there is always some green
        const [t, x] = HEMS[size][k], [w, h, n] = size > 1 ? [54, 92, 6] : [38, 62, 5], up = h - Math.round(h * 0.1), a = Math.round(up * t * 0.86 / n), b = Math.round(up * (t + 1.12) / n);
        return { x: w / 2 + x, y: Math.floor(a + 0.78 * (b - a)) - 1, right: x > 0 };
    }
    // Which firs, and what on each. list: all that stands there, far to near. It has its own dice, so not one tree stands anywhere else because of this.
    function decorate(list, c) {
        const R = S.rng(c.length * 23 + 9), at = o => o.x - o.z * SKEW, end = c.length + 10, hats = [0.3 + 0.1 * R(), 0.7 + 0.1 * R()].map(v => v * c.length), firs = list.filter(o => o.size && o.x > -3 && o.x < end + LOOP - 1).sort((a, b) => at(a) - at(b));
        const apart = clamp(firs.length / c.length / 0.18, 0.55, 1), turn = [2, 3, 4].map(k => [R(), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]); turn.unshift(BLUE); let next = 3;      // where firs are few they are found on more of them. turn: whose turn it is; the blue one begins
        // What stands still keeps its distance in the picture, so what will hide what is known beforehand: [who, left, right, top, bottom, a fir's size]. How high a place is nobody knows, so nothing hangs behind one
        const front = []; list.forEach((o, i) => {
            const x = scrX(o.x, o.z), y = scrY(bankTop(o.x) + 0.4, o.z), add = (x0, x1, y0, y1, size) => front.push([i, x0, x1, y0, y1 || 1e9, size]); if (o.near || o.from !== undefined) return;
            if (o.x0 !== undefined && o.z0 < -5 && o.z1 < -5) { // the lanterns in the wood: a thin pole and, between it and the next, some small lamps. There is a lot to be seen between them
                const foot = (x, z) => [scrX(x, z), scrY(bankTop(x) + 0.4, z)], p = foot(o.x0, o.z0), q = foot(o.x1, o.z1), n = o.on.length; for (const [a, b] of o.last ? [p, q] : [p]) add(a - 4, a + 4, b - 86); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, a = lerp(p[0], q[0], u), b = lerp(p[1], q[1], u); add(a - 6, a + 6, b - 82, b - 42); } return;
            }
            const h = o.size ? [0, 60, 90][o.size] : o.pal ? 28 : o.fan ? 66 : 999, w = o.size ? 0 : o.pal ? 11 : o.fan ? 20 : o.lamp !== undefined ? 9 : o.half || (o.wide || 1.6) * PX / 2;
            if (o.cabin !== undefined) add(x - 16, x + ART.boxes.cabin[2] / 2.6 + 16, y - h); else add(x - w, x + w, y - h, 0, o.size);
        });
        for (const m of c.ramps) for (let d = 2; d < 12; d++) { const z = laneZ(1, m.x, false), x = scrX(m.x + d, z), y = scrY(S.groundY(c, 'low', m.x) + 2.5 - 0.022 * (d - 5) * (d - 5), z) - 4; front.push([1e9, x - 14, x + 18, y - 10, y + 12]); }      // and the bells over the long jump from a ramp. By the ramp and not by the bells, which hang a little differently for everybody: the pickles are the same for all
        const hidden = (o, x0, x1, y0, y1) => { const i = list.indexOf(o); return front.some(f => { if (f[0] <= i || f[3] > y1 || f[4] < y0) return false; const w = f[5] ? 3 + (y1 - f[3]) * 0.31 : 2; return x1 > f[1] - w && x0 < f[2] + w; }); };
        const clash = (p, g, q) => { const v = GLASS[q.kind]; return p.x - g.l - 2 < q.x + v.r && p.x + g.r + 2 > q.x - v.l && p.y < q.y + v.d && p.y + g.d > q.y; };
        for (const o of firs) {
            if (at(o) < next) continue;
            const twins = o.x < end ? [o] : list.filter(q => q.z === o.z && q.size), many = o.size > 1 ? 2 + (R() < 0.35) : 1 + (R() < 0.5), hung = [], ties = HEMS[o.size].map((_, k) => [R(), hem(o.size, k)]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
            for (const kind of (hats.length && at(o) > hats[0] ? [HAT] : []).concat(turn)) {
                if (hung.length === many) break;      // the tip of the blue one points right, so on the right it would hang beside the tree
                const g = GLASS[kind], p = ties.find(p => !(kind === BLUE && p.right) && !hung.some(q => clash(p, g, q)) && twins.every(q => { const x = firX(q) + p.x, y = firY(q) + p.y; return !hidden(q, x - g.l, x + g.r, y + 6, y + g.d); })); if (!p) continue;
                hung.push({ kind, x: p.x, y: p.y, met: -99, lit: -99, beat: R() * 16, rest: 9 + R() * 7 }); if (kind === HAT) hats.shift(); else { turn.splice(turn.indexOf(kind), 1); turn.splice(3 - (R() < 0.4), 0, kind); }
            }
            if (hung.length) { twins.forEach(q => { q.glass = hung; }); next = at(o) + (10 + R() * 5) * apart; }      // one and the same each time round
        }
    }
    function pickles(o) {
        const p = G.race.player, now = G.race.tick, gone = p.x + G.lap, ahead = o.x - o.z * SKEW - p.x, x = firX(o), y = firY(o), dark = clamp((G.L.u - 0.4) / 0.6, 0, 1);
        o.glass.forEach((q, i) => {
            const g = GLASS[q.kind], w = (G.t + q.beat) % q.rest, k = calm ? 2 : 2 + Math.round(2.3 * Math.exp(-0.7 * w) * Math.sin(3.2 * w)), name = 'pickle' + (q.kind + 1) + '_' + k, X = x + q.x, Y = y + q.y;      // a breath of wind, and it hangs still again for a good while
            kit.put(name, X, Y); if (dark) { GLOW.alpha = 0.5 * dark; kit.put(name, X, Y, GLOW); }      // at night glass keeps a little of the light
            if (ahead > -1 && ahead < 6.5 - i * 1.3 && gone - q.met > LOOP / 2) { q.met = gone; q.lit = now; }      // once each time he comes by, one a little after the other
            const t = now - q.lit; if (t < 1 || t > 26) return;
            const r = t < 4 || t > 23 ? 2 : t < 7 || t > 19 ? 3 : g.s, gx = X + g.x + Math.round(LEANT[k] * g.y), gy = Y + g.y;      // the glint: a star that opens and shuts at his shoulder, with a dark rim, or on the snow of the fir nobody would see it
            for (const [e, col] of [[1, INK], [0, '#fff']]) { rect(gx - r, gy - e, r * 2 + 1, 1 + 2 * e, col); rect(gx - e, gy - r, 1 + 2 * e, r * 2 + 1, col); if (r > 3) rect(gx - 1 - e, gy - 1 - e, 3 + 2 * e, 3 + 2 * e, col); }
        });
    }

    function tick() {
        const race = G.race, c = race.c;
        race.riders.forEach((r, i) => { G.prev[i].x = r.x; G.prev[i].y = r.y; });
        parade();
        const held = G.pilot && !race.player.done ? G.pilot(race.player, race.Ts[1]) : G.replaying && !race.player.done ? G.replaying(race.tick)  : !G.fresh && (G.held || G.tap);
        if (G.fresh) G.fresh = false; else G.tap = false;     // a new finger while another rests: let go for one tick, then press
        G.bubble = Math.max(0, (G.bubble || 0) - DT); G.sips.forEach((q, i) => { if (q && (q.t += DT) > SIP) G.sips[i] = null; }); G.bounce = Math.max(0, (G.bounce || 0) - DT * 4);
        G.shown = held;
        race.step(held); if (G.net) Net.tick();
        // the hand shows when to press, also to someone who has left a finger down
        if (G.mode === 'race' && race.tick % 4 === 0) G.hint = S.wants(race.player.air ? race.player : Object.assign({}, race.player, { held: false }), c, race.Ts[1], {});
        race.riders.forEach((r, i) => {
            const a = Math.round(G.prev[i].x / STEP), b = Math.round(r.x / STEP);
            const z = laneZ(i, r.x, r.route === 'high'), v = r.air ? r.vx : r.v, me = i === 1, track = r.route === 'high' ? 2 : 1;
            if (!r.air) for (let k = a, line = G.trail[LANES[i]]; k <= b && k < c.n; k++) if (!(line[k] & track)) { line[k] |= track; if (track === 1) tread(k * STEP, (k + 1) * STEP, z - 0.5, z + 0.5); }
            r.flopT = Math.max(0, (r.flopT || 0) - DT); r.flapT = Math.max(0, (r.flapT || 0) - DT);
            slide(r);
            // the faster he goes, the bigger the rooster tail
            if (r.deep && race.tick % 3 === i) puff(r.x + 1.6, r.y + 0.1, z + 0.2, 2, { w: 0.6, sp: 2.5, vx: v * 0.8 + 1, vy: 2.4, r: 2.6, life: 0.5 });      // shovelling
            else if (c.play === 'wings' && r.held && !r.air && !r.done && race.tick % 2 === 0) { // heavy: two plumes going down, and a snow plough going up
                const up = S.slopeAt(c, r.route, r.x) > 0.03;
                if (up) puff(r.x + 1.2, r.y + 0.2, z + 0.2, 1, { w: 0.4, sp: 2, vx: v * 0.9, vy: 1.6, r: 2.6, life: 0.4 }); else puff(r.x - 0.7, r.y, z + 0.25, 1, { vx: v * 0.35, vy: 0.8 + v * 0.17, r: 2.4, life: 0.5 });
            } else if (!r.air && v > 3 && race.tick % (v > 8 ? 3 : 7) === i % 3) puff(r.x - 0.9, r.y, z + 0.15, v > 10 ? 2 : 1, { vx: v * 0.3, vy: 0.4 + v * 0.13, r: v > 8 ? 2.2 : 1.6, life: 0.45 });
            r.wavT = Math.max(0, (r.wavT || 0) - DT);
            if (!r.air) for (const b of c.bars) if (G.prev[i].x < b.x - 1 && r.x >= b.x - 1) puff(r.x + 1.1, r.y + 0.3, z, 7, { w: 0.5, sp: 3, vx: v * 0.5, vy: 1.8, r: 2.4, life: 0.5 });     // his mittens meet a bar before he does
            if (r.cheer === 1 && G.finishT < 10 && race.tick % 24 === i) puff(r.x + 0.4, r.y + 1.7, z, 2, { w: 2, sp: 2.5, vx: v, vy: 2, life: 0.8, star: true });      // stars over the winner
            // fast enough to hear it: streaks of wind hang in the air as he goes by
            if (me && v > (c.play ? 8.8 : 10) && !calm && race.tick % 3 === 0) puff(r.x + 3, r.y + RP() * 1.9 - 0.1, z + 0.3, 1, { vx: 0, vy: 0, r: (v - 8) * 0.4, life: 0.4, star: 'wind' });
            power(r, i, z, v, me); happen(r, i, z, v, me);
            if (me) for (const e of r.events) { G.lately[e.type] = race.tick; if (e.type !== 'uppah' && G.along && G.along.heard) { lend(c); G.along.heard(kit, e.type); } }
            for (const e of r.events) {
                if (e.type === 'uppah') {
                    // nobody beside the track answers him: they look up as he comes by, one at a time (PLACES.turns, further down)
                    puff(r.x - 0.3, r.y, z, me ? 12 + e.up * 8 | 0 : 6, { w: 1.6, sp: 4, vx: v * 0.35, vy: 2.2, r: 2.8, life: 0.55 });
                    RIG.kick(G.moods[i]); r.self = e.size < 1;      // the arms are half-way up in the very first frame
                    if (me) { if (e.size === 1) { shout(e.up); G.bubble = 0.62; if (G.sips[1] && G.sips[1].t > SAID) G.sips[1] = null; } else { note(330, 0, 0.09, 0.07); note(440, 0.05, 0.12, 0.06); } G.bounce = 1; if (snd.g) snd.g.gain.setTargetAtTime(0, snd.ac.currentTime, 0.008); }
                }
                if (e.type === 'flap' && e.lift) again_up(r, i, z, v, me, e.n || 1);
                else if (e.type === 'flap') { RIG.kick(G.moods[i]); if (me) whoosh(900, 1500, 0.09, 0.24); }       // a press in mid-air still gets an answer
                if (e.type === 'land' || e.type === 'swoosh' || e.type === 'flop') {
                    r.hit = e.hit;
                    if (e.flown > 0.12) puff(r.x, r.y, z, clamp(e.hit * 2.6 | 0, 3, 20), { w: 1.4, sp: 5, vx: v * 0.6, vy: 1.8, r: 2.6, life: 0.55 });
                    if (e.type === 'flop') { r.flopT = 0.5; if (me) { whoosh(700, 90, 0.35, 0.6); note(150, 0, 0.25, 0.16, 'sine', 50); G.shake = 0.2; } }
                    else if (e.type === 'swoosh') {
                        puff(r.x - 0.9, r.y + 0.3, z, me ? 4 + Math.min(6, e.streak * 2) : 2, { w: 1.8, sp: 4, vx: v * 0.55, vy: 3, life: 0.7, star: true });
                        if (me && G.mode === 'race' && !G.replaying && !G.test && !G.pilot && G.coach && !easy()) { const n = store.get('good', 0) + 1; store.set('good', n); if (n >= 3) G.coach = false; }
                        if (me) { whoosh(700, 2400, 0.35, 0.3); const n = [523, 587, 659, 784, 880, 1047, 1175, 1319][Math.min(7, e.streak - 1)]; note(n, 0, 0.12, 0.1); note(n * 1.5, 0.08, 0.2, 0.09); }
                    } else if (me && e.flown > 0.2) {
                        if (e.flown > 0.45 && !r.self && S.slopeAt(c, r.route, r.x) > 0.1) r.puffT = Math.max(r.puffT, 0.4);       // too soon: he ploughs into the next rise, nose first
                        whoosh(420, 120, 0.22, clamp(e.hit * 0.08, 0.1, 0.4)); note(120, 0, 0.12, 0.1, 'sine', 60); }
                }
                if (e.type === 'heap') {
                    puff(r.x + 1.7, r.y + 0.1, z, me ? 26 : 16, { w: 1.2, sp: 5, vx: 4, vy: 4, r: 3.6, life: 0.8 });      // low, and ahead of his face
                    if (me) { whoosh(700, 90, 0.35, 0.6); note(150, 0, 0.25, 0.16, 'sine', 50); G.shake = 0.18; }
                }
                if (e.type === 'brush') { puff(r.x + 0.4, r.y + 0.7, z, 16, { w: 0.9, sp: 4, vx: v * 0.5, vy: 2, r: 3, life: 0.7 }); if (me) { whoosh(1800, 500, 0.3, 0.5); G.shake = 0.18; } }
                if (e.type === 'finish' && me && G.mode === 'race') finish();
            }
        });
        if (G.along) PLACES.turns(lend(c), G.spots, inView);      // whoever stands beside the track looks up as he comes by, one at a time. No uppah sets anything off out there
        if (G.mode === 'race') passes(); else if (G.net && G.mode === 'done') placed();
        sack(race);
        if (G.mode === 'title' && race.player.x > c.length + 14) { if (!six()) G.hill = (G.hill + 1) % hills().length; begin('title'); }
    }
    // A press in the air that lifts him: up again. A beat of the arms, a breath of snow blown down from under his belly, and a
    // chirp, one step higher each time in one flight. Small and soft: a child does this four times a second.
    const CHIRP = [0, 2, 4, 7, 9, 12]; let chirped = -9;
    function again_up(r, i, z, v, me, n) {
        const up = G.moods[i].frame === 'uppah'; r.flapT = up ? 0.26 : 0.2; if (!up) RIG.kick(G.moods[i]);      // arms up already? Then wide first, and up again
        puff(r.x - 0.1, r.y - 0.1, z + 0.2, me ? 7 : 4, { w: 1.8, sp: 2.4, vx: v * 0.75, vy: -1.6, r: 3.2, life: 0.42, col: DROPS });      // blue, or you would not see it against the hill
        if (!me || !snd.ac) return;
        const t = snd.ac.currentTime, vol = t - chirped < 0.45 ? 0.7 : 1, f = 622 * Math.pow(2, CHIRP[Math.min(CHIRP.length, n) - 1] / 12); chirped = t;
        note(f, 0, 0.1, 0.17 * vol, 'triangle', f * 1.5); whoosh(700, 1300, 0.1, 0.14 * vol);
    }
    // ── the sound of being fast ──────────────────────────────────────────────────────────────
    // Whatever pushes you along sounds alike, so that one learns it: a gust that swoops up, a rush of air that lasts exactly as long as the push,
    // fuller the faster you go, and a sigh downwards when it is over. On top each has something of its own: the egg nog plays a merry tune, the ice is
    // glass, the wind sparkles, and a row of bells has its bells. **Nothing in here holds a high tone**: that whines. What is held lies below 550 Hz and is
    // breath, not a tone; whatever is higher is struck and gone in a moment.
    // Each is worked out once, while nobody is waiting for it, and from then on only played, one at a time: two sounds, turned up and down.
    const dash = (() => {
        const HZ = 32000, LONG = 1.5;       // samples a second; seconds of whirr, which goes round and round without a seam
        // In C, like the other tunes. up: the swoops of the gust, [when, from where to where in Hz, in how many seconds, how much breath is in it, how loud]. chord: what the whirr sings, [Hz, how much].
        // gust, whirr: its own notes in each, [when, Hz, how much, how long it rings]; wood: they are struck on wood, not on glass. loud: the gust, the whirr
        const SORTS = {
            nog: { up: [[0, 165, 440, 0.3, 0.9, 1], [0.6, 196, 523, 0.26, 0.9, 0.55]], chord: [[196, 0.8], [294, 1], [440, 0.7]], loud: [0.78, 0.34], wood: true,
                gust: [[0.06, 523, 0.5, 0.2], [0.13, 659, 0.5, 0.2], [0.2, 784, 0.5, 0.2], [0.27, 1047, 0.6, 0.2], [0.7, 523, 0.6, 0.2], [0.79, 659, 0.6, 0.2], [0.88, 784, 0.7, 0.25]],
                whirr: [392, 523, 440, 523, 659, 523, 440, 523].map((f, k) => [k * LONG / 8, f, 0.5, 0.14]) },
            ice: { up: [[0, 165, 440, 0.36, 1.1, 1]], chord: [[262, 0.8], [392, 1], [523, 0.6]], loud: [0.78, 0.34],
                gust: [[0.1, 784, 0.35, 0.14], [0.2, 1175, 0.3, 0.12], [0.3, 1568, 0.16, 0.12]], whirr: [[0.1, 1047, 0.2, 0.16], [0.85, 1175, 0.18, 0.16]] },
            bells: { up: [[0, 165, 440, 0.3, 1, 1]], chord: [[196, 0.8], [294, 1], [440, 0.6]], loud: [0.65, 0.28], gust: [], whirr: [] },        // the softest: a good rider hears it twenty times in a race
            wind: { up: [[0, 147, 415, 0.48, 1.6, 1]], chord: [[220, 1], [330, 1], [494, 0.8]], loud: [0.78, 0.36],
                gust: [392, 494, 587, 784, 988, 1175, 1568].map((f, k) => [0.06 + k * 0.065, f, 0.26, 0.09]), whirr: [1175, 784, 1568, 988, 1319, 784].map((f, k) => [k * LONG / 6 + k % 3 * 0.02, f, 0.16, 0.1]) },
        };
        function strike(d, [at, f, much, ring], wood, round) {
            const from = at * HZ | 0, n = ring * 2 * HZ | 0;
            for (const [up, loud, soon] of [[1, 1, 1], wood ? [3.9, 0.22, 0.25] : [2.76, 0.12, 0.35]]) {
                const w = 2 * Math.PI * f * up / HZ, keep = Math.exp(-4.6 / (ring * soon * HZ)), c = 2 * keep * Math.cos(w), e = keep * keep; let y2 = 0, y1 = much * loud * keep * Math.sin(w);
                for (let i = 1; i < n && (round || from + i < d.length); i++) { d[(from + i) % d.length] += y1 * (i < 90 ? i / 90 : i > n - 400 ? (n - i) / 400 : 1); const y = c * y1 - e * y2; y2 = y1; y1 = y; }
            }
        }
        const even = (d, n) => { let s = 0, h = 0, was = 0; for (let i = 0; i < n; i++) { h = 0.936 * (h + d[i] - was); was = d[i]; s += h * h; } const g = 0.085 / Math.sqrt(s / n); for (let i = 0; i < d.length; i++) d[i] *= g; return d; };        // each as loud as the others, out of a phone: what lies below 350 Hz hardly counts there
        function gust(q) { // two voices a fifth apart that climb, and a breath of air that climbs with them
            const R = S.rng(77), N = Math.round(HZ * (q.gust.length ? 1.3 : 0.9)), d = new Float32Array(N);
            for (const [at, f0, f1, secs, breath, loud] of q.up) for (let i = at * HZ | 0, n = 0, a = 0, b = 0, lo = 0, air = 0; i < N; i++, n++) {
                const t = n / HZ, u = Math.min(1, t / secs), f = f0 * Math.pow(f1 / f0, 1 - Math.pow(1 - u, 1.7)), c = 2 * Math.sin(Math.PI * Math.min(5000, f * 2) / HZ), h = Math.min(1, 900 / f);
                a += 2 * Math.PI * f / HZ; b += 2 * Math.PI * f * 1.503 / HZ; lo += c * air; air += c * (R() * 2 - 1 - lo - 0.4 * air);
                d[i] += loud * Math.min(1, t / 0.014) * (0.7 + 0.3 * u) * Math.exp(-Math.max(0, t - secs) / 0.13) * (Math.sin(a) + 0.55 * Math.sin(b) + h * (0.45 * Math.sin(2 * a) + 0.2 * Math.sin(2 * b) + 0.2 * h * Math.sin(3 * a)) + breath * air);
            }
            for (const n of q.gust) strike(d, n, q.wood); for (let i = 1; i < 900; i++) d[N - i] *= i / 900; return even(d, 0.45 * HZ);
        }
        function whirr(q) { // breath through three wide pipes, each fluttering a little after the one before, like a pinwheel. It begins a little before the beginning, so that what rings at the end is there already
            const R = S.rng(31), N = LONG * HZ, d = new Float32Array(N), air = Float32Array.from({ length: N }, () => R() * 2 - 1);
            q.chord.forEach(([f, much], n) => {
                const w = 2 * Math.PI * f / HZ, a = Math.sin(w) / 5, c = 2 * Math.cos(w) / (1 + a), e = (1 - a) / (1 + a), g = much * a / (1 + a) * 3 / Math.sqrt(f / 1000); let y1 = 0, y2 = 0, beat = 1;
                for (let i = -8000; i < N; i++) {
                    const y = g * (air[i < 0 ? i + N : i] - air[i < 2 ? i + N - 2 : i - 2]) + c * y1 - e * y2; y2 = y1; y1 = y; if (i < 0) continue;
                    if (!(i & 15)) beat = 1 + 0.3 * Math.sin(2 * Math.PI * (14 * i / N + n * 0.23)); d[i] += y * beat;
                }
            });
            for (const n of q.whirr) strike(d, n, q.wood, true); return even(d, N);
        }
        const made = {}, make = (k, what) => made[k + what] = made[k + what] || (what === 'gust' ? gust : whirr)(SORTS[k]);
        (function ahead(l, wait) { if (l.length) setTimeout(() => { try { make(...l[0]); } catch (e) { console.error(e); } ahead(l.slice(1), 90); }, wait); })(['bells', 'ice', 'nog', 'wind'].flatMap(k => [[k, 'gust'], [k, 'whirr']]), 1500);
        const key = () => { try { return Math.pow(2, (window.SnowMusic && SnowMusic.key ? SnowMusic.key() : 0) / 12); } catch (e) { return 1; } };        // so that it fits the music

        let now = null, broken = false;       // what sounds: { k, race, at: since when, word: until when somebody says "egg nog", key, top: how loud its gust is, rate, vol, wide, whirr and gust: [the sound, its loudness] }
        const awake = () => !broken && snd.ac && snd.ac.state === 'running', safe = (f, no) => (...a) => { try { return f(...a); } catch (e) { broken = true; console.error(e); return no; } };       // while the phone is locked the clock stands still. And if something in here breaks, the race goes on without it
        function play(k, what, loop, rate) {
            const ac = snd.ac, s = ac.createBufferSource(), g = ac.createGain(); let d = make(k, what);
            if (!d.duration) { const b = ac.createBuffer(1, d.length, HZ); b.getChannelData(0).set(d); d = made[k + what] = b; }
            s.buffer = d; s.loop = loop; s.playbackRate.value = rate; g.gain.value = 0; s.connect(g); g.connect(snd.out); s.onended = () => g.disconnect(); s.start(ac.currentTime); return [s, g.gain];
        }
        const fade = ([s, g], tc, wait) => { const t = snd.ac.currentTime + (wait || 0); g.cancelScheduledValues(t); g.setTargetAtTime(0, t, tc); s.stop(t + tc * 8); };
        function stop(tc) { const q = now; now = null; if (q) { fade(q.whirr, tc); if (q.gust) fade(q.gust, tc); } }
        function sigh() { // it is over: everything slides down and fades
            const q = now, t = snd.ac.currentTime; now = null; if (q.gust) fade(q.gust, 0.05); q.whirr[0].playbackRate.setTargetAtTime(q.rate * 0.5, t, 0.16); q.whirr[1].setTargetAtTime(q.vol * 1.2, t, 0.03); fade(q.whirr, 0.1, 0.16);
        }
        function sing(k, anew) { // from now on it is this one that sounds
            const t = snd.ac.currentTime, tune = key(), rate = anew ? 0.6 * tune : now.rate; stop(anew ? 0.03 : 0.1);
            now = { k, race: G.race, at: anew ? t : -9, word: anew && yell.mine && t - yell.at < yell.long - 0.08 ? yell.at + yell.long - 0.04 : -9, key: tune, top: SORTS[k].loud[0], rate, vol: 0, wide: 0, whirr: play(k, 'whirr', true, rate), gust: anew ? play(k, 'gust', false, tune) : null };
        }
        const pushes = (k, r) => k === 'wind' ? r.wind > 0 : k === 'nog' ? r.nog > 0 : r.zip > 0 && r.zipV > 11, sort = r => pushes('wind', r) ? 'wind' : pushes('nog', r) ? 'nog' : pushes('ice', r) ? r.zipV < 13 ? 'bells' : 'ice' : '';
        function steer(r) {
            const t = snd.ac.currentTime, T = G.race.Ts[1], want = Math.max(r.wind > 0 ? T.windV : 0, r.nog > 0 ? r.nogTo || T.nogV : 0, r.zip > 0 ? r.zipV : 0) || 12, short = want - (r.air ? r.vx : r.v), word = t < now.word;       // while the word is said both make room for it
            const rate = now.key * (1 - clamp((short - 0.3) * 0.035, 0, 0.25)), vol = SORTS[now.k].loud[1] * clamp(1 - short * 0.06, 0.5, 1) * (word ? 0.5 : 1), wide = now.top * (word ? t < now.at + 0.15 ? 0.6 : 0.5 : 1);
            if (Math.abs(rate - now.rate) > 0.004) now.whirr[0].playbackRate.setTargetAtTime(now.rate = rate, t, 0.09);
            if (Math.abs(vol - now.vol) > 0.01) now.whirr[1].setTargetAtTime(now.vol = vol, t, 0.09);
            if (now.gust && wide !== now.wide) { now.gust[1].setTargetAtTime(wide, t, now.wide ? 0.03 : 0.003); now.wide = wide; }
        }
        // Something begins to push you: nog, ice, bells or wind
        function go(k) {
            const r = G.race.player; if (!awake() || G.mode !== 'race' || r.done || now && now.k === k && snd.ac.currentTime - now.at < 0.15) return;
            if (k === 'bells' && now && now.k !== k && pushes(now.k, r)) { if (now.gust) fade(now.gust, 0.03); Object.assign(now, { at: snd.ac.currentTime, top: SORTS[k].loud[0], wide: 0, gust: play(k, 'gust', false, now.key) }); } else sing(k, true);      // bells in the middle of something bigger: only their gust, and the bigger one sings on
            steer(r);
        }
        // Every frame: does it still, and is he free to be pushed? The answer is how much is left of the sliding noise: it steps back a little for the gust
        function keep(r) {
            if (!awake()) return 1;
            if (now && (now.race !== G.race || G.mode !== 'race' || r.done)) stop(now.race === G.race && G.mode !== 'title' ? 0.06 : 0.012);
            const stuck = r.pack > 0 || r.roll > 0, k = G.mode === 'race' && !r.done && !stuck && sort(r); if (!k) { if (now) { if (stuck) stop(0.03); else sigh(); } return 1; }
            if (!now) sing(k, true); else if (!pushes(now.k, r)) sing(k, false);      // a push that nobody announced: out of a present, down from a long flight, or still there when he is out of the snowball. Or one is over and another goes on
            steer(r); return snd.ac.currentTime - now.at < 0.5 ? 0.62 : 1;
        }
        return { go: safe(go), keep: safe(keep, 1) };
    })();
    // ── power-ups: what you see and hear ─────────────────────────────────────────────────────
    const ICY = '#bfeaff', CREAM = '#e8b04a';
    function power(r, i, z, v, me) {
        const t = G.race.tick;
        if (r.wind > 0 && !calm) { // Jack Frost at his back: long pale ribbons, and a glitter of ice
            if (t % 2 === 0) puff(r.x - 2.6 + RP() * 2, r.y + RP() * 2.1 - 0.1, z + 0.2, 1, { vx: v * 0.75, vy: 0, r: 2.6, life: 0.35, star: 'wind', col: ICY });
            if (t % 5 === i) puff(r.x - 1.2, r.y + 0.4, z + 0.2, 1, { w: 0.6, sp: 2, vx: v * 0.4, vy: 1.6, r: 2.2, life: 0.5, col: ICY });
        } else if (r.nog > 0 && t % 3 === i) puff(r.x - 1.1, r.y + 0.3, z + 0.2, 1, { w: 0.5, sp: 1.5, vx: v * 0.45, vy: 1.4, r: 2.6, life: 0.5, col: CREAM });
        trail(r);
        for (const e of r.events) {
            const say = { nog: 'nog', magic: 'magic', straw: 'straw' }[e.type], what = e.type === 'gift' ? e.what : e.type;       // the same treat, unwrapped
            if (say) G.gone[i + ':' + e.i] = say;
            if (what === 'nog') {
                cheers(r, i, z, me);
                puff(r.x + 0.8, r.y + 0.9, z, 12, { w: 0.8, sp: 4, vx: v * 0.8, vy: 2.4, r: 2.4, life: 0.5, col: CREAM });
                if (me) puff(r.x + 0.6, r.y + 1.2, z, 8, { w: 1.4, sp: 4, vx: v, vy: 2.8, life: 0.7, star: true });
                if (me) { dash.go('nog'); }
            } else if (what === 'magic') {
                puff(r.x + 0.4, r.y + 1.4, z, 10, { w: 1.6, sp: 4, vx: v, vy: 2.6, life: 0.8, star: true });
                if (me) { dash.go('wind'); G.bounce = 1; }
            } else if (e.type === 'straw') {
                puff(r.x, r.y + 0.8, z, 26, { w: 1.8, sp: 5, vx: v * 0.3, vy: 3.4, r: 4, life: 0.7 });
                if (me) { whoosh(900, 120, 0.3, 0.6); note(392, 0, 0.12, 0.12, 'triangle', 262); note(262, 0.13, 0.2, 0.12, 'triangle', 165); G.shake = 0.18; }
            } else if (e.type === 'shake') {
                G.moods[i].jolt = 0.12; puff(r.x, r.y + 1.2, z + 0.3, 6, { w: 1.4, sp: 4, vy: 2.4, r: 2.6, life: 0.5 });
                if (me) { whoosh(1500, 600, 0.09, 0.4); note(220 + 60 * (1.5 - r.pack), 0, 0.07, 0.1); }
            } else if (e.type === 'free') {
                puff(r.x, r.y + 1, z, 30, { w: 1.6, sp: 8, vx: 2, vy: 4.5, r: 3.6, life: 0.7 }); RIG.kick(G.moods[i]);
                if (me) { whoosh(400, 1800, 0.25, 0.5); note(523, 0, 0.09, 0.11); note(784, 0.07, 0.16, 0.11); }
            } else if (e.type === 'burst') puff(r.x + 0.8, r.y + 0.5, z, 24, { w: 1.4, sp: 7, vx: v, vy: 4, r: 3.4, life: 0.7 });
        }
    }
    // Whoever gets a mug says so, in a bubble by his head and out loud: a rival only if you can see him, and more quietly. There is never more than one
    // voice, and a second's peace after it; and with a treat of yours just ahead a rival only gets his bubble, or he would take the word out of your mouth.
    const SIP = 1.1, SAID = 0.5;      // seconds the bubble stays, and for how long not even an uppah takes its place
    function cheers(r, i, z, me) {
        const x = riderX(r.x, z); if (!me && (x < 0 || x > W - 10)) return;
        G.sips[i] = { t: 0 }; if (!snd.ac) return;
        const c = G.race.c, p = G.race.player, ahead = (p.air ? p.vx : p.v) * 1.3 + 1, now = snd.ac.currentTime, since = now - yell.at;
        if (me ? since > 1 || !yell.mine : since > 1 && now - shouted > 0.36 && (p.done || ![c.picks, c.gifts].some(l => l.some(o => o.x > p.x - 1 && o.x < p.x + ahead)))) eggnog(r.id, me);
    }
    // The sign for fast: the arrows of the polished ice, standing up. They run over your mug, and stream out behind whoever is drinking, along the way
    // he came, for exactly as long as it pushes him.
    const DARTS = [['#cc5c1c', '#ffec96', '#fcc72c'], ['#784224', '#fcc72c', '#f68c28'], ['#784224', '#f68c28', '#cc5c1c']], darts = {}, third = n => (n % 3 + 3) % 3;      // outline, upper half, lower half
    function dart(n, x, y, m) { // x: its left edge, y: its middle, m: half as high as it is
        const key = m + '/' + third(n); let c = darts[key];
        if (!c) {
            c = darts[key] = document.createElement('canvas'); c.width = m * 2 + 2; c.height = m * 2 + 1; const g = c.getContext('2d'), [line, up, low] = DARTS[third(n)], bar = (x, y, w, col) => { g.fillStyle = col; g.fillRect(x, y, w, 1); };
            for (let q = -m; q <= m; q++) { const at = Math.max(0, m - Math.abs(q) - 1), edge = Math.abs(q) === m; bar(at, q + m, edge ? m + 2 : m + 3, line); if (!edge) bar(at + 1, q + m, m + 1, q > 0 ? low : up); }
        }
        ctx.drawImage(c, x, y - m);
    }
    function trail(r) { // where he has been since the mug: the last second of it is enough
        if (!(r.nog > 0) || r.done) { r.way = null; return; }
        if (!r.way) { r.way = []; r.sipT = 0; }
        r.sipT += DT; r.way.push(r.x, r.y); if (r.way.length > 120) r.way.splice(0, 2);
    }
    function stream(r, i, s) {
        if (!r.way) return;
        const w = r.way, me = i === 1, low = me && H > W, gap = low ? 15 : me ? 19 : 16, run = calm ? 0 : r.sipT * 80, n = Math.floor(run / gap); let q = w.length - 2;      // low: upright there is hardly any room behind you, so yours come out from under you, on the snow, closer together
        for (let k = 0; k < (me ? 5 : 2); k++) {
            const d = (low ? 0 : 34) + k * gap + run % gap, x = s.px - d / PX; while (q > 0 && w[q] > x) q -= 2; if (w[q] > x) break;      // that was before the mug
            ctx.globalAlpha = 1 - k * 0.1; dart(n - k, s.x - d - 6, riderY(w[q + 1], s.z) + (low ? 12 : -11) + (n - k & 1 ? 1 : -1) * (low ? 3 : 6), me ? 5 : 4);
        }
        ctx.globalAlpha = 1;
    }
    const mugY = (g, z, high, i) => riderY(g + (high ? 1.75 : 0.05), z) + (high ? Math.round(Math.sin(G.t * 3.2 + i) * 2) : 0);
    function signs() { // three over each mug of yours that is still there
        for (const p of G.race.c.picks) {
            const high = p.high === 'nog', z = laneZ(1, p.x, false), x = riderX(p.x, z), a = (high || p.low === 'nog') && !G.gone['1:' + p.i] && x > -40 && x < W + 40 && rig.prop('nog', true); if (!a) continue;
            for (let k = 0; k < 3; k++) dart(k - (calm ? 0 : Math.floor(G.t * 9)), x - 15 + k * 10, mugY(S.groundY(G.race.c, 'low', p.x), z, high, 1) - a.h - 7, 4);
        }
    }
    // The mugs and hats themselves. Everybody has their own; yours are big and glow, theirs are small.
    function treats(i, L) {
        const c = G.race.c, me = i === 1;
        for (const p of c.picks) {
            const z = laneZ(i, p.x, false), x = riderX(p.x, z); if (x < -40 || x > W + 40) continue;
            const g = S.groundY(c, 'low', p.x), got = G.gone[i + ':' + p.i];
            for (const [kind, high] of [[p.high, true], [p.low, false]]) {
                if (!kind || got === kind) continue;
                const a = rig.prop(kind === 'magic' ? 'tophat' : kind, me); if (!a) continue;
                const y = mugY(g, z, high, i), tl = x - (a.w >> 1), tt = y - a.h;
                ctx.globalAlpha = got ? 0.35 : me ? 1 : 0.75;
                if (me && !got) { // a soft light behind yours
                    const r = (a.w >> 1) + 7 + Math.round(Math.sin(G.t * 4) * 1.5), cy = y - (a.h >> 1);
                    ctx.globalAlpha = 0.28; ctx.fillStyle = kind === 'straw' ? '#ffd9a0' : kind === 'magic' ? '#d8f4ff' : '#fff3c4';
                    for (let q = -r; q <= r; q += 1) { const hw = Math.round(Math.sqrt(r * r - q * q)); ctx.fillRect(x - hw, cy + q, hw * 2, 1); }
                    ctx.globalAlpha = 1;
                }
                ctx.drawImage(a.c, tl, tt);
                if (kind === 'magic' && !got) for (let k = 0; k < (me ? 3 : 1); k++) { // it twinkles
                    const n = Math.floor(G.t * 5 + k * 2.3) % 6, s = n < 3 && rig.prop('sparkle' + (n + 1)); if (!s) continue;
                    const u = Math.floor((G.t * 5 + k * 2.3) / 6) * 2.4 + k * 2.1; ctx.drawImage(s.c, x + Math.round(Math.cos(u) * a.w * 0.55) - (s.w >> 1), y - (a.h >> 1) + Math.round(Math.sin(u) * a.h * 0.6) - (s.h >> 1));
                }
                ctx.globalAlpha = 1;
            }
        }
    }
    // ── what lies on the hill and hangs over it ──────────────────────────────────────────────
    // The rules say where things are and what became of them (r.events). Everybody meets his own: yours are big, theirs are small.
    const ago = key => G.gone[key] === undefined ? 1e9 : (G.race.tick - G.gone[key]) * DT;      // seconds since it happened
    const TUNE_UP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], ding = (step, at, vol) => { const f = 784 * Math.pow(2, step / 12); note(f, at, 0.5, vol, 'sine'); note(f * 2.76, at, 0.16, vol * 0.45, 'sine'); note(f * 5.4, at, 0.06, vol * 0.25, 'sine'); };      // a small brass bell: its own note and two that don't belong
    // Sleigh bells: not one bell but a strap of small round ones, each with a little ball rattling about in it. So: many high tones that don't belong
    // together, a dusting of noise, and strokes close upon each other, chi-ching. Each of these is worked out once, while nobody is waiting for it, and
    // from then on only played, a shade higher or lower every time.
    // How many bells, the lowest tone of the biggest and of the smallest, in Hz, how much noise, how long it rings. These are fine ones, a hand of little bells. Deeper: 7, 2050, 3900, 0.05, 1; a big horse's: 5, 1500, 2700, 0.03, 1.25. With others the dice below want picking anew
    const STRAP = { n: 9, from: 3000, to: 5600, dust: 0.12, ring: 0.75 };
    const SHAKES = [ // [a number for the dice, picked by trying many: with this one every stroke comes out clear; how long it rings, in seconds; then when and how hard each stroke]
        [41, 0.32, [0, 0.6], [0.06, 1], [0.118, 0.35]], [124, 0.32, [0, 0.55], [0.066, 1], [0.124, 0.3]], [15, 0.32, [0, 0.65], [0.054, 1], [0.112, 0.35]],        // the first of a row, or one by itself: chi-ching-a
        [30, 0.25, [0, 1], [0.055, 0.35]], [55, 0.25, [0, 1], [0.048, 0.3]], [120, 0.25, [0, 1], [0.06, 0.4]], [39, 0.25, [0, 1], [0.052, 0.35]],        // the next ones: ching-a
        [52, 0.38, [0, 0.55], [0.06, 0.6], [0.12, 0.7], [0.18, 0.8], [0.25, 1]]];        // the whole strap shaken
    const RATE = 44100, straps = [], strap = k => straps[k] = straps[k] || forge(k);
    function forge(k) {
        const [dice, long, ...strokes] = SHAKES[k], { n, from, to, dust, ring } = STRAP, R = S.rng(dice), N = Math.round((strokes[strokes.length - 1][0] + long * 1.1) * RATE), d = new Float32Array(N); let sum = 0;
        for (let b = 0; b < n; b++) { // the ball hits, and bounces twice. Half of the bells are hit at once, so that it begins sharply, the others straggle in
            const hits = [], low = from * Math.pow(to / from, (b + R() * 0.6 - 0.3) / (n - 1));
            for (const [at, hard] of strokes) for (let q = 0, t = at + R() * (b % 2 ? 0.012 : 0.0015), a = hard * (0.6 + R() * 0.7); q < 3; q++, t += 0.008 + R() * 0.022, a *= 0.4) hits.push([t * RATE | 0, R() < 0.5 ? a : -a]);
            hits.sort((p, q) => p[0] - q[0]);
            for (const [up, loud] of [[1, 1], [1.53, 0.6], [2.09, 0.42], [2.84, 0.24]]) { // its own tone and three that don't fit; the higher, the sooner gone
                const f = low * up * (0.985 + 0.03 * R()); if (f > 9800) continue;
                const w = 2 * Math.PI * f / RATE, keep = Math.pow(0.001, Math.pow(f / from, 0.7) / (long * ring * RATE)), c = 2 * keep * Math.cos(w), e = keep * keep, s = Math.sin(w) * loud;
                for (let i = hits[0][0], h = 0, y1 = 0, y2 = 0; i < N; i++) { let y = c * y1 - e * y2; while (h < hits.length && hits[h][0] === i) y += s * hits[h++][1]; d[i] += y; y2 = y1; y1 = y; }
            }
        }
        for (const [at, hard] of strokes) for (let i = at * RATE | 0, a = hard * dust * n, was = 0; i < N && a > 1e-4; i++, a *= 0.99687) { const v = R() * 2 - 1; d[i] += (v - was) * a; was = v; }
        for (const v of d) sum += v * v; const g = Math.sqrt(0.02 * RATE / sum); for (let i = 0; i < N; i++) d[i] *= g * Math.min(1, (N - i) / 900);        // each as loud as the others, and no click where it ends
        return d;
    }
    (function ahead(k) { if (k < SHAKES.length) setTimeout(() => { strap(k); ahead(k + 1); }, k ? 60 : 700); })(0);
    // They go out through side, so a new race silences them. One at a time: the next one lays its hand on the one before, or many a second would grow into a hiss.
    let rang = { at: -9 };       // the one that sounded last
    const hears = () => snd.ac && snd.ac.state === 'running';        // while the phone is locked the clock stands still, and everything would come at once when it wakes
    function ching(k, at, vol) {
        const ac = snd.ac, t = ac.currentTime + at, s = ac.createBufferSource(), g = ac.createGain(); let d = strap(k);
        if (!d.duration) { const b = ac.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); d = straps[k] = b; }
        s.buffer = d; s.playbackRate.value = 0.965 + Math.random() * 0.07; g.gain.value = vol; s.connect(g); g.connect(snd.side); s.start(t); return { k, at: t, g };
    }
    function bell(k) { // the k-th of a row. Under it, softly, the note that climbs and tells how long the row is
        if (!hears()) return; const now = snd.ac.currentTime, since = now - rang.at; note(784 * Math.pow(2, TUNE_UP[Math.min(10, k)] / 12), 0, 0.35, 0.02, 'sine');
        if (since > -0.25 && since < 0.045) return; if (rang.g) rang.g.gain.setTargetAtTime(0, now, 0.014);
        const soon = since < 0.3, from = soon ? 3 : 0, many = soon ? 4 : 3; let n = from + (Math.random() * many | 0); if (n === rang.k) n = from + (n - from + 1) % many; rang = ching(n, 0, soon ? 0.025 : 0.029);
    }
    function shake(at) { // a whole row of them, or a present full: ching-a-ling, and a chord that runs up with it
        if (!hears()) return; rang = ching(7, at, 0.046); [0, 4, 7, 12, 16].forEach((n, k) => note(1568 * Math.pow(2, n / 12), at + SHAKES[7][k + 2][0], 0.4, 0.02, 'sine'));
    }
    const faint = (at, vol) => { if (hears()) ching(3 + (Math.random() * 4 | 0), at || 0, vol || 0.008); };        // lent to the places (s.bells): a sleigh that passes a long way off
    const pic = (name, x, y, big) => { const a = rig.prop(name, big); if (a) ctx.drawImage(a.c, x - a.ax, y - a.ay); return a; };
    const show = (name, n, rate, x, y, i, z, o) => G.shows.push(Object.assign({ name, n, rate, x, y, i, z, at: G.race.tick }, o));       // one short run of pictures at one spot
    function shows(i) {
        G.shows = G.shows.filter(q => {
            const k = (G.race.tick - q.at) * DT * q.rate | 0; if (k >= q.n && !(q.stay && q.x > cam.x - 14)) return false;
            if (q.i === i) pic(q.name + Math.min(q.n, k + 1), riderX(q.x, q.z), riderY(q.y, q.z), q.big);
            return true;
        });
    }
    function wares(i, L, shown) { // everything in this lane that he goes over, under or through
        const race = G.race, c = race.c, r = race.riders[i], me = i === 1;
        for (const s of c.strips) if (shown(s.a, 8)) for (let x = s.a + 0.9, k = 0; x < s.b - 0.3; x += 1.25, k++) { // arrows that run the way it takes him
            const z = laneZ(i, x, false); pic('arrow' + (1 + (((k - (calm ? 0 : Math.floor(G.t * 9))) % 3) + 3) % 3), scrX(x, z), scrY(S.groundY(c, 'low', x), z), false);
        }
        if (me) for (const b of c.bells) { // only yours hang there: theirs would be a forest
            if (!shown(b.x)) continue;
            const rung = ago('bell' + b.i); if (rung > 0.28 && rung < 1e8 || leaves(b)) continue;
            const x = riderX(b.x, laneZ(i, b.x, b.route === 'high')), y = riderY(b.y, laneZ(i, b.x, b.route === 'high')) - 4, t = rung < 1 ? G.t * 26 : calm ? 0 : G.t * 4.5 + b.k * 0.55;
            pic('bell' + [2, 1, 2, 3][Math.floor(t) & 3], x, y - (rung < 1 ? Math.round(rung * 40) : 0), true);
            if (rung < 1) pic('sparkle' + (1 + Math.min(2, rung * 11 | 0)), x + 9, y - 10 - Math.round(rung * 40), true);
        }
        for (const g of c.gifts) if (shown(g.x) && ago(i + 'gift' + g.i) > 1e8) {
            const z = laneZ(i, g.x, g.route === 'high'), x = riderX(g.x, z), y = riderY(g.y + (g.route === 'high' ? 0.75 : 1.65), z) + Math.round(Math.sin(G.t * 2.6 + i * 2) * 2);
            pic('gift' + (1 + (Math.floor(G.t * 1.6 + i * 0.4) & 1)), x, y, me);
        }
        for (const b of c.rollers) { // it waits at the top until he is near
            const x = rollerAt(i, b, shown); if (x === null) continue;
            const z = laneZ(i, x, false), y = scrY(S.groundY(c, 'low', x), z), w = b.big ? 26 : 19; ctx.globalAlpha = 0.6; ctx.fillStyle = L.css.shadow; for (let q = -3; q <= 3; q++) { const hw = Math.round(w * Math.sqrt(1 - q * q / 12.5)); ctx.fillRect(scrX(x, z) - hw - 3, y + q, hw * 2, 1); } ctx.globalAlpha = 1;
            const heads = race.heads || (race.heads = {}), at = scrX(x, z), h = race.riders[heads[b.i]]; if (!h || (at < -24 || at > W + 24) && rollerAt(heads[b.i], b, shown) === null && !(h.roll > 0 && h.rollOf === b.i)) heads[b.i] = i;       // three balls make a snowman: the farthest one, on top, is his head and laughs all the way down. Another ball gets the face only before it comes into the picture, never in plain view
            pic((heads[b.i] === i ? 'rollhead' : 'roller') + (1 + ((Math.floor(x / (b.big ? 0.72 : 0.54)) % 8) + 8) % 8), at, y + 2, b.big ? 1.34 : 0);
        }
    }
    // Where rider i's own snowball is, or null if there is none to be seen
    function rollerAt(i, b, shown) {
        const race = G.race, r = race.riders[i], at = S.rollerX(race.c, race.Ts[i], r, b.i), x = at === null ? r.rolls[b.i] || r.x > b.b ? null : b.a : at;
        return x === null || !shown(x) || x > b.b + 0.4 ? null : x;
    }
    // The branch, in three pieces so that each lies over one rider's back and behind the next
    const PIECE = ['R', 'L', 'M'], LOWEST = 1.9;
    function branch(b, i) {
        const hit = ago(i + 'dump' + b.i) < 1e8, sway = Math.round(Math.sin(G.t * 1.7 + b.i) * 0.8) + (hit ? Math.round(Math.sin(ago(i + 'dump' + b.i) * 22) * 5 * Math.exp(-ago(i + 'dump' + b.i) * 4)) : 0), z = [-LANE, LANE, 0][i], p = PIECE[i];
        const a = dim(hit ? p === 'M' ? 'boughbare' : 'boughbare' + p : 'bough' + p, 0.5); if (a) ctx.drawImage(a.c, scrX(b.x, z) - a.ax, scrY(b.y + LOWEST, z) + sway - a.ay);
    }
    const dims = {};      // the tree with the long branch wears the night like the others (places.js), its branch only half of it
    function dim(name, how) {
        const a = rig.prop(name), k = Math.round(clamp((G.L.u - 0.4) / 0.6, 0, 1) * 8) / 8 * 0.52 * how; if (!a || !k) return a;
        const old = dims[name]; if (old && old.k === k) return old;
        const c = document.createElement('canvas'); c.width = a.c.width; c.height = a.c.height; const g = c.getContext('2d'); g.drawImage(a.c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(44,58,134,' + k + ')'; g.fillRect(0, 0, c.width, c.height);
        return dims[name] = { c, ax: a.ax, ay: a.ay, k };
    }
    function boughShade(b) { // without it nobody can tell how high the branch hangs
        ctx.globalAlpha = 0.5; ctx.fillStyle = G.L.css.shadow; const y0 = scrY(b.y, 0), k = cam.S * cam.s;
        for (let y = scrY(b.y, -TRACK - 0.4); y < scrY(b.y, LANE + 1); y++) { const z = (y - y0) / k, w = 17 + Math.round(Math.sin(z * 4.1) * 4 + Math.sin(z * 9 + 1) * 2), n = (y & 1) * 2; ctx.fillRect(scrX(b.x, z) - w + n, y, w * 2 - n * 2, 1); }
        ctx.globalAlpha = 1;
    }
    const pennant = (m, z) => pic('rampflag' + (1 + (Math.floor(G.t * 6 + (z > 0 ? 0.5 : 0)) & 1)), scrX(m.x, z), scrY(S.groundY(G.race.c, 'low', m.x), z), true);
    // Rolled up in it: round he goes, head and boots sticking out. If it is the snowman's head that has caught him, it goes on laughing; on yours it is you one sees
    function tumbler(r, i, s) {
        if (r.bowl) { const a = rig.show(r.id, ['uppah', 'stuck1'], -Math.round((1 - r.roll / G.race.T.bumpT) * 8) * 45), up = 24 + Math.round(18 * Math.sin(Math.PI * clamp(1 - r.roll / G.race.T.bumpT, 0, 1))); if (a) ctx.drawImage(a.c, s.x - (a.c.width >> 1), s.y - up - (a.c.height >> 1)); return; }      // the glass ball has bowled him over: head over heels, once
        const big = r.rollBig ? 1.6 : 1.3, up = r.rollBig ? 33 : 27, turn = -(Math.floor(r.x / 0.55) % 8 + 8) % 8 * 45, f = rig.show(r.id, ['uppah', 'stuck1'], turn); if (f) ctx.drawImage(f.c, s.x - (f.c.width >> 1), s.y - up - (f.c.height >> 1));
        const head = i !== 1 && G.race.heads && G.race.heads[r.rollOf] === i;
        pic((head ? 'rollhead' : 'roller') + (1 + ((Math.floor(r.x / 0.4) % 8) + 8) % 8), s.x, s.y + 3, big);
        const g = rig.face(r.id, 24); if (g && !head && Math.floor(r.x / 0.55) % 2 === 0) ctx.drawImage(g[0], g[1] + 2, g[2] + 3, 20, 19, s.x - 10, s.y - up - 9, 20, 19);
    }
    // The other things they throw. All of them are drawn after the riders of the lanes behind, like the snowballs
    const inHand = { bauble: 'baublehand', lights: 'lightsfly1', cloud: 'cloudlow1' }, spin = x => 1 + ((Math.floor(x / 0.42) % 8) + 8) % 8;       // spin: which of the eight pictures of the glass ball. It rolls as far as it goes
    function thing(b) {
        const c = G.race.c, a = laneZ(b.from, b.x, false), z1 = laneZ(b.to, b.x, false), u = b.past || !b.secs ? +!!b.secs : clamp(b.t / b.secs, 0, 1);
        if (!b.secs) { pic(inHand[b.kind], riderX(b.x + 0.2, a), riderY(b.y, a) - (b.kind === 'cloud' ? 8 : 0) + Math.round(Math.sin(G.t * 9) * 1.5), false); return; }
        if (b.kind === 'cloud') { const z = lerp(a, z1, smooth(u)), X = riderX(b.x, z), Y = riderY(b.y, z) + Math.round(Math.sin(G.t * 5) * 2); pic('cloud1', X, Y, false); if (b.to === 1) G.cloudAt = [X, Y, G.t]; return; }
        const z = lerp(a, z1, b.kind === 'bauble' ? smooth(clamp(u * 4, 0, 1)) : u), x = riderX(b.x, z), y = riderY(b.y, z), g = riderY(S.groundY(c, 'low', b.x), z); if (x < -60 || x > W + 60) return;
        const w = b.kind === 'bauble' ? 15 : b.laid ? 0 : 9;
        if (w) { ctx.globalAlpha = 0.5; ctx.fillStyle = G.L.css.shadow; for (let q = -2; q <= 2; q++) { const h = Math.round(w * Math.sqrt(1 - q * q / 6.5)); ctx.fillRect(x - h - 2, g + q, h * 2, 1); } ctx.globalAlpha = 1; }
        if (b.kind === 'bauble') { if (b.past && b.t > 0.75) pic('sparkle' + (1 + ((b.t - 0.75) * 20 | 0)), x, y - 14, true); else pic('bauble' + spin(b.x), x, y + 1, false); }
        else if (!b.laid) pic('lightsfly' + (1 + (Math.floor(G.t * 12) & 1)), x, y, false);
        else if (!b.hit) {
            const X = riderX(b.at, z1), Y = riderY(S.groundY(c, 'low', b.at), z1) + 2, lie = Math.atan(S.slopeAt(c, 'low', b.at));
            ctx.globalAlpha = 0.34; ctx.fillStyle = G.L.css.shadow; for (let q = -5; q <= 5; q++) { const h = Math.round(43 * Math.sqrt(1 - q * q / 30)); ctx.fillRect(X - h, Y + q + 1, h * 2, 1); } ctx.globalAlpha = 1;       // the dent they have made
            pic('lights' + (1 + (Math.floor(G.t * 3) & 1)), X, Y, false);
        }
    }
    // The cloud over somebody: it goes with him, blows, and grows smaller as it snows itself out or is shooed off
    function overcast(r, i, s) {
        const k = r.cloud / G.race.Ts[i].cloudT, x = s.x + 4 + Math.round(Math.sin(G.t * 3) * 3), y = Math.max(34, riderY(S.groundY(G.race.c, r.route, r.x) + 3.3, s.z) + Math.round(Math.sin(G.t * 5) * 2)) - Math.round((r.shooT || 0) * 40);
        pic((k > 0.66 ? 'cloud' : k > 0.33 ? 'cloudmid' : 'cloudlow') + (1 + (Math.floor(G.t * 3) & 1)), x, y, false); if (i === 1) G.cloudAt = [x, y, G.t];
        const w = 12 + 14 * k; for (let q = 0; q < 14; q++) { const u = (G.t * 1.7 + q * 0.377) % 1, fx = x + Math.round(Math.sin(q * 12.9 + Math.floor(G.t * 1.7 + q * 0.377)) * w - u * 10), fy = y + 2 + Math.round(u * 62), n = q % 3 ? 2 : 3; if (fy < s.y + 4) { rect(fx - 1, fy - 1, n + 2, n + 2, '#5c72b0'); rect(fx, fy, n, n, '#fff'); } }
    }
    function snowball(b) { // the one meant for you is big, and grows as it comes
        if (b.kind !== 'snowball') { thing(b); return; }
        const from = laneZ(b.from, G.race.riders[b.from].x, false), to = laneZ(b.to, G.race.riders[b.to].x, false), u = b.secs ? clamp(b.t / b.secs, 0, 1) : 0, z = lerp(from, to, u), far = riderX(b.x, z), sx = G.at && b.to === 1 && b.secs ? G.at.x + 17 : far, x = Math.round(far < sx ? Math.max(far, lerp(8, sx, u)) : Math.min(far, lerp(W - 8, sx, u))), y = riderY(b.y, z), size = b.to === 1 && b.secs ? [1.5, 2, 2.5, 3][Math.min(3, u * 4 | 0)] : b.from === 1 ? 2 : 1.5;
        const g = riderY(S.groundY(G.race.c, 'low', b.x + (x - far) / PX), z); ctx.globalAlpha = 0.45; ctx.fillStyle = G.L.css.shadow; ctx.fillRect(x - 6, g, 12, 2); ctx.fillRect(x - 4, g - 1, 8, 4); ctx.globalAlpha = 1;
        if (b.secs && !calm) for (let k = 1; k < 4; k++) { ctx.globalAlpha = 0.5 - k * 0.12; rect(x - Math.sign(b.x - b.x0) * k * 9 - 2, y + k * 2, 5 - k, 2, '#fff'); } ctx.globalAlpha = 1;
        pic('ball' + (1 + (Math.floor(G.t * 12) & 1)), x, y, size);
    }
    function wear(r, i, s) { // what he has caught: a snowball on the cheek, or a cold bath
        if (r.roll > 0) return;
        if (r.tangle > 0) pic('lightson' + (1 + (Math.floor(G.t * 6) & 1)), s.x - 13, s.y + 1, false);
        if (r.cloud > 0) overcast(r, i, s);
        if (r.splatT > 0) pic('splat' + (r.splatT > 0.55 ? 1 : r.splatT > 0.3 ? 2 : 3), s.x + s.fr.fx, s.y + s.fr.fy, false);
        if (r.wet > 0 && !r.swim && !r.air) { const n = 1 + (Math.floor(G.t * 7 + i) & 1); pic('drip' + n, s.x + s.fr.fx - 2, s.y + s.fr.fy + 11, false); pic('drip' + (3 - n), s.x - 14, s.y - 4, false); }
    }
    // What has just become of him: snow, stars, a sound. Sounds are only for you
    const DROPS = '#a9dcff';
    function happen(r, i, z, v, me) {
        const c = G.race.c, t = G.race.tick;
        if (r.big && r.air && t % 3 === 0) puff(r.x - 1.3, r.y + 0.6, z, 1, { w: 0.6, sp: 1.5, vx: v * 0.4, vy: 0.5, life: 0.6, star: true });       // a tail of stars on the biggest flight
        if (r.zip > 0 && r.zipV > 11 && !r.air && t % 2 === 0) puff(r.x - 1, r.y + 0.2, z + 0.2, 1, { w: 0.5, sp: 2, vx: v * 0.5, vy: 1.6, r: 2.4, life: 0.45, col: ICY });
        if (r.swim && t % 4 === i) puff(r.x + 1.3, r.y + 0.1, z + 0.2, 2, { w: 0.5, sp: 2.5, vx: v * 0.6, vy: 2.2, r: 2, life: 0.4, col: DROPS });      // splashing along with both arms
        if (r.snowed > 0 && t % 3 === i) puff(r.x + 0.6, r.y + 0.8, z + 0.2, 2, { w: 1, sp: 2.5, vx: v * 0.6, vy: 2.4, r: 2.8, life: 0.5 });
        r.shooT = Math.max(0, (r.shooT || 0) - DT); if (!(r.roll > 0)) r.bowl = false;
        if (r.cloud > 0 && t % 6 === i) puff(r.x + 0.5, r.y + 0.9, z + 0.2, 1, { w: 1.2, sp: 1.5, vx: v * 0.6, vy: 1.2, r: 1.8, life: 0.4 });
        if (r.roll > 0 && t % 2 === 0) puff(r.x - 0.6, r.y + 0.1, z + 0.2, 2, { w: 0.6, sp: 2.5, vx: v * 0.2, vy: 2, r: 2.6, life: 0.45 });
        for (const e of r.events) switch (e.type) {
        case 'bell': if (me) { G.gone['bell' + e.i] = t; bell(e.k); } break;
        case 'tune':
            puff(r.x, r.y + 0.8, z, me ? 9 : 3, { w: 2, sp: 5, vx: v, vy: 3, life: 0.8, star: true });
            if (me) { shake(0.09); dash.go('bells'); G.bounce = 1; } break;
        case 'gift':
            G.gone[i + 'gift' + e.i] = t; show('giftopen', 3, 13, c.gifts[e.i].x + 0.3, c.gifts[e.i].y + (c.gifts[e.i].route === 'high' ? 1 : 1.9), i, z);
            puff(r.x + 0.8, r.y + 1.2, z, me ? 7 : 3, { w: 1.4, sp: 5, vx: v, vy: 3, life: 0.8, star: true });
            if (me) { if (e.what === 'bells') shake(0.2); note(523, 0, 0.08, 0.1, 'triangle'); note(784, 0.07, 0.08, 0.1, 'triangle'); note(1047, 0.14, 0.2, 0.1, 'triangle'); G.bounce = 1; } break;
        case 'zoom': puff(r.x, r.y + 0.2, z, 10, { w: 1.6, sp: 4, vx: v * 0.4, vy: 2, r: 2.4, life: 0.5, col: ICY }); if (me) { dash.go('ice'); } break;
        case 'under': if (me) { note(880, 0, 0.07, 0.06, 'triangle'); note(1175, 0.07, 0.12, 0.06, 'triangle'); } break;
        case 'dump':
            G.gone[i + 'dump' + e.i] = t; show('dump', 3, 11, c.boughs[e.i].x + 0.5, c.boughs[e.i].y, i, z, { stay: true }); puff(r.x + 0.4, r.y + 1, z, 26, { w: 1.8, sp: 5, vx: 2, vy: 2.4, r: 3.8, life: 0.7 });
            if (me) { whoosh(1400, 90, 0.4, 0.75); note(196, 0.05, 0.2, 0.14, 'sine', 60); G.shake = 0.24; } break;
        case 'launch': puff(r.x - 0.6, r.y, z, e.big ? 22 : 9, { w: 1.4, sp: 5, vx: v * 0.3, vy: 3, r: 3.2, life: 0.6 }); if (e.big) puff(r.x, r.y + 0.4, z, me ? 8 : 3, { w: 1.6, sp: 5, vx: v * 0.7, vy: 3, life: 0.8, star: true }); if (me) whoosh(300, e.big ? 2400 : 900, e.big ? 0.8 : 0.3, 0.7); break;
        case 'splash':
            show('splash', 4, 11, r.x + 1, r.y - 0.05, i, z + 0.1, { big: !e.again }); puff(r.x + 0.8, r.y + 0.1, z, e.again ? 8 : 20, { w: 1.4, sp: 6, vx: v * 0.4, vy: 4.5, r: 2.8, life: 0.6, col: DROPS });
            if (me) { whoosh(1100, 260, 0.4, 0.7); note(300, 0, 0.22, 0.12, 'sine', 90); if (!e.again) G.shake = 0.14; } break;
        case 'climb': puff(r.x + 0.4, r.y + 0.3, z, 10, { w: 1.4, sp: 3, vx: 2, vy: 2.4, r: 2, life: 0.5, col: DROPS }); if (me) whoosh(900, 1700, 0.18, 0.35); break;
        case 'skim': show('splash', 4, 14, r.x + 0.4, r.y, i, z + 0.1); if (me) ding(9, 0, 0.05); break;
        case 'floe': { const f = c.creeks[e.i].floes[e.k]; G.rocks.push({ a: f.a, b: f.b, at: t }); puff(r.x + 0.8, r.y, z + 0.6, 6, { w: 2.2, sp: 2, vx: 0, vy: 2, r: 1.8, life: 0.4, col: DROPS }); if (me) { note(660 + 80 * e.k, 0, 0.14, 0.12, 'sine', 392); note(196, 0, 0.1, 0.12, 'triangle'); } break; }
        case 'rumble': if (me) { whoosh(420, 200, 1.1, 1, 0, 0.12); note(92, 0, 1, 0.16, 'sawtooth', 62, 0.12); } break;       // not too deep for a phone
        case 'poof': puff(e.x, S.groundY(c, 'low', e.x) + 0.5, z, 26, { w: 1.6, sp: 5, vx: 2.5, vy: 3, r: 3.6, life: 0.7 }); if (me) whoosh(700, 160, 0.25, 0.35); break;
        case 'boing': puff(r.x, r.y - 0.2, z, 4, { w: 1.4, sp: 4, vx: v * 0.8, vy: 2, life: 0.6, star: true }); if (me) { note(294, 0, 0.24, 0.1, 'sine', 740, 0.01); G.bounce = 1; } break;
        case 'rolled': r.rollBig = c.rollers[e.i].big; r.rollOf = e.i; puff(r.x + 0.4, r.y + 0.6, z, 22, { w: 1.6, sp: 5, vx: 3, vy: 3, r: 3.4, life: 0.6 }); if (me) { whoosh(700, 120, 0.5, 0.65); [392, 349, 311, 262].forEach((n, k) => note(n, k * 0.09, 0.1, 0.09, 'triangle')); G.shake = 0.22; } break;
        case 'wriggle': puff(r.x, r.y + 1, z + 0.3, 4, { w: 1.6, sp: 4, vy: 2.4, r: 2.4, life: 0.4 }); if (me) whoosh(1500, 700, 0.09, 0.35); break;
        case 'spat': puff(r.x, r.y + 0.8, z, 28, { w: 1.6, sp: 7, vx: 3, vy: 4, r: 3.6, life: 0.7 }); RIG.kick(G.moods[i]); if (me) { whoosh(400, 1800, 0.25, 0.5); note(523, 0, 0.09, 0.1); note(784, 0.07, 0.16, 0.1); } break;
        case 'incoming': // as long as it is on its way, and each in a voice of its own: a rush of air that comes down on you, a low hum that swells with glass in it, tinkling lights, a breath of wind
            if (!me) break;
            if (e.what === 'bauble') { note(131, 0, e.secs, 0.1, 'triangle', [147, 220], e.secs * 0.6); for (let k = 0; k < 7; k++) note(1319 + 110 * k, e.secs * (1 - Math.pow(1 - k / 7, 1.5)), 0.12, 0.025 + 0.006 * k, 'sine'); }
            else if (e.what === 'lights') [1047, 1319, 1568, 2093, 1568, 1319].forEach((f, k) => note(f, 0.08 + k * 0.11, 0.16, 0.05, 'triangle'));
            else if (e.what === 'cloud') { whoosh(320, 760, e.secs, 0.3, 0, e.secs * 0.7); note(523, 0.1, 0.9, 0.035, 'sine', [587, 494], 0.3); }
            else { whoosh(1500, 380, e.secs, 0.42, 0, e.secs * 0.6); note(392, 0, e.secs, 0.1, 'triangle', 165, e.secs * 0.4); } break;
        case 'snowedon': if (me) { whoosh(900, 500, 1.1, 0.28, 0, 0.3); note(392, 0, 0.5, 0.06, 'sine', 330, 0.08); } puff(r.x + 0.4, r.y + 1.6, z, 8, { w: 1.8, sp: 2, vx: v * 0.8, vy: 1, r: 2.4, life: 0.5 }); break;
        case 'shoo': r.shooT = 0.2; puff(r.x + 0.4, r.y + 2.2, z, me ? 9 : 4, { w: 1.6, sp: 4, vx: v, vy: 2.4, r: 2.6, life: 0.5 }); if (me) { whoosh(700, 1500, 0.12, 0.3); note(587, 0, 0.09, 0.05, 'sine', 784, 0.01); } break;
        case 'clears': puff(r.x + 0.4, r.y + 2.6, z, 6, { w: 1.4, sp: 4, vx: v, vy: 1.6, life: 0.7, star: true }); if (me) { note(784, 0, 0.1, 0.06, 'triangle'); note(1047, 0.08, 0.2, 0.06, 'triangle'); } break;
        case 'tangled': puff(r.x + 0.6, r.y + 0.4, z, 8, { w: 1, sp: 4, vx: v * 0.5, vy: 2.4, r: 2.4, life: 0.5 }); if (me) { [1568, 1319, 1047, 784].forEach((f, k) => note(f, k * 0.06, 0.12, 0.07, 'triangle')); whoosh(1300, 400, 0.2, 0.35); G.shake = 0.12; } break;
        case 'jingle': if (me) [1319, 1760].forEach((f, k) => note(f, k * 0.04, 0.09, 0.05, 'triangle')); G.moods[i].jolt = 0.1; break;
        case 'loose': puff(r.x - 0.6, r.y + 0.6, z, 5, { w: 1.6, sp: 4, vx: v * 0.4, vy: 2.6, life: 0.6, star: true }); if (me) { note(784, 0, 0.09, 0.07); note(1047, 0.07, 0.16, 0.07); } break;
        case 'bumped': r.bowl = true; puff(r.x + 0.3, r.y + 0.6, z, me ? 9 : 5, { w: 1.4, sp: 6, vx: v * 0.5, vy: 3, life: 0.8, star: true }); puff(r.x, r.y + 0.2, z, 12, { w: 1.4, sp: 5, vx: 2, vy: 2.6, r: 3, life: 0.5 }); if (me) { note(196, 0, 0.18, 0.14, 'sine', 98); [2093, 2637, 1976, 2349].forEach((f, k) => note(f, 0.02 + k * 0.045, 0.22, 0.045, 'sine')); G.shake = 0.18; } break;
        case 'dodge': if (me && (e.how === 'air' || e.how === 'wind')) { puff(r.x + 0.4, r.y + 0.6, z, 5, { w: 1.6, sp: 4, vx: v, vy: 2.6, life: 0.7, star: true }); note(784, 0, 0.09, 0.09); note(1175, 0.08, 0.18, 0.09); G.bounce = 1; } if (e.how !== 'home') puff(r.x + 0.5, S.groundY(c, r.route, r.x) + 0.2, z, 8, { w: 0.8, sp: 4, vx: 1, vy: 2.4, r: 2.6, life: 0.5 }); break;
        case 'splat': puff(r.x + 1, r.y + 0.9, z, me ? 18 : 12, { w: 0.8, sp: 6, vx: v * 0.5, vy: 2.6, r: 3, life: 0.6 }); if (me) { whoosh(1900, 240, 0.2, 0.8); note(220, 0, 0.14, 0.14, 'sine', 80); G.shake = 0.2; } break;
        case 'throw': if (e.found) puff(r.x + 0.9, r.y + 0.3, z + 0.2, 7, { w: 0.8, sp: 3, vx: v, vy: 2.6, r: 2.4, life: 0.45 }); if (me) { whoosh(500, 1500, 0.2, 0.3); note(440, 0, 0.12, 0.08, 'triangle', 660); } break;
        case 'hit': if (me) { note(659, 0, 0.08, 0.1); note(880, 0.07, 0.08, 0.1); note(1319, 0.14, 0.2, 0.1); G.bounce = 1; } break;
        case 'keep': if (me) shake(0); break;
        case 'uppah': if (e.from === 'water') { show('splash', 4, 13, r.x + 0.2, S.groundY(c, 'low', r.x), i, z + 0.1); puff(r.x, r.y + 0.2, z, 14, { w: 1.4, sp: 5, vx: v * 0.4, vy: 4, r: 2.4, life: 0.5, col: DROPS }); }
            else if (r.vain >= G.race.Ts[i].vain && G.race.Ts[i].tired < 99) { puff(r.x + 1.9, r.y + 1.1, z + 0.2, 9, { w: 0.6, sp: 1.6, vx: v, vy: 1.2, r: 3.4, life: 0.7, col: '#8fc6f5' }); if (me) whoosh(700, 380, 0.16, 0.2); } break;       // hop, hop, hop over nothing: out of breath
        }
    }
    // ── the bells you carry ──────────────────────────────────────────────────────────────────
    // The rules count them (r.bag, at most FULL) and make him faster by them; here one sees it. A bell and a number at the top of the picture, and what you
    // ring flies there. Under the number stand the arrows of the polished ice and the egg nog, the sign for fast: one, two, and three with a full bag, when all of it is gold
    // and glows. Whoever has his bag full leaves light in the snow. Whoever comes to grief drops a few.
    const FULL = S.TUNE.bag, LEAVE = 0.16, WAY = 0.42, SHINE = 0.9, GOLD = '#ffe100', swift = n => n >= FULL ? 3 : n >= FULL * 0.6 ? 2 : n >= FULL * 0.2 ? 1 : 0;      // seconds a bell you have rung goes on hanging there, how long it is on its way, and how long the light lies in the snow. swift: so many arrows
    let purse = {};      // this race's: what flies to the number, what tumbles over the snow, where the light lies
    const mine = () => purse.race === G.race ? purse : purse = { race: G.race, fly: [], lost: [], wake: [], bag: 0, seen: 0, hop: 0, shake: 0, nod: 0 };
    const belled = () => six() && G.race.c.bells.length > 0, leaves = b => mine().fly.some(f => f.b === b && f.x !== undefined);      // leaves: it is on its way there
    function sack(race) { // once a tick, when the riders have moved
        if (!belled()) return; const q = mine(), c = race.c;
        for (const k of ['hop', 'shake', 'nod']) q[k] = Math.max(0, q[k] - DT);
        race.riders.forEach((r, i) => {
            const me = i === 1, z = laneZ(i, r.x, r.route === 'high'), v = r.air ? r.vx : r.v;
            for (const e of r.events) {
                if (e.type === 'spill') spill(r, i, z, v, e.n);
                if (e.type === 'full') puff(r.x, r.y + 0.8, z, me ? 5 : 2, { w: 1.6, sp: 4, vx: v, vy: 2.4, life: 0.6, star: true });
                if (!me || e.type !== 'bell') continue;
                if (r.bag > q.bag) { q.bag++; q.fly.push({ b: c.bells[e.i], t: 0 }); } else q.nod = 0.3;      // it flies only while there is room for it. Afterwards that would be two a second, all the way down
            }
            if (me && r.bag !== q.bag) { if (r.bag < q.bag) q.fly.length = 0; q.bag = r.bag; }
            // light in the snow, on either side of him: it stays where he left it, and pales
            if (r.bag >= FULL && !r.air && !r.done && v > 6 && !(r.pack > 0 || r.roll > 0 || r.swim || r.deep || r.snowed > 0) && !(S.onDeck(c, r.x) && r.route !== 'high') && Math.abs(r.x - (r.lit || -9)) > (me ? 0.8 : 1.2)) {
                r.lit = r.x; r.glim = -(r.glim || 1); q.wake.push({ x: r.x + 0.1, i, route: r.route, z: r.glim * 0.5, t: 0, long: me ? 1.25 : 0.9 });
            }
        });
        q.wake = q.wake.filter(w => (w.t += DT) < SHINE);
        q.fly = q.fly.filter(f => {
            f.t += DT; if (f.t < LEAVE) return true;
            if (f.x === undefined) { const z = laneZ(1, f.b.x, f.b.route === 'high'); f.x = riderX(f.b.x, z); f.y = riderY(f.b.y, z) - 4 - Math.round(LEAVE * 40); }
            return f.t < LEAVE + WAY;
        });
        const n = clamp(q.bag - q.fly.length, 0, FULL);
        if (swift(n) !== swift(q.seen)) q.pop = n > q.seen ? 0.3 : 0; q.pop = Math.max(0, (q.pop || 0) - DT);
        if (n > q.seen && G.mode === 'race') { q.hop = 0.2; if (n === FULL) { q.gold = 0.5; q.gust = 0.7; whoosh(500, 2100, 0.4, 0.3); [1047, 1319, 1568].forEach((f, k) => note(f, k * 0.07, 0.3, 0.05, 'triangle')); } }
        if (q.gust > 0) { const p = race.player; q.gust -= DT; if (!calm && race.tick % 2) puff(p.x + 3, p.y + RP() * 1.9 - 0.1, laneZ(1, p.x, p.route === 'high') + 0.3, 1, { vx: 0, vy: 0, r: 3.2, life: 0.45, star: 'wind' }); }      // the last one that fits: the wind goes by him all at once
        q.gold = Math.max(0, (q.gold || 0) - DT); q.seen = n;
        q.lost = q.lost.filter(b => { // they hop over the snow behind him, roll out, and are gone
            const g = S.groundY(c, b.route, b.x), wet = b.route === 'low' && S.waterAt(c, b.x); b.t += DT; b.vy -= 11 * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.turn += b.vx * DT / 0.42;
            if (!(b.y <= g)) return b.t < 1.3;
            if (wet) { puff(b.x, g, b.z, 3, { w: 0.4, sp: 2, vy: 2.2, r: 1.8, life: 0.4, col: DROPS }); return false; }
            if (b.vy < -2) puff(b.x, g, b.z, 2, { w: 0.3, sp: 1.5, vx: b.vx * 0.4, vy: 1.2, r: 1.6, life: 0.3 });
            b.y = g; b.vy = b.vy < -1.4 ? b.vy * -0.5 : 0; b.vx *= b.vy ? 0.8 : 0.97; return b.t < 1.3;
        });
    }
    function spill(r, i, z, v, n) {
        const q = mine(), me = i === 1, back = r.swim || r.pack > 0;
        for (let k = 0; k < n; k++) q.lost.push({ i, me, route: r.route, x: r.x - 0.3 - k * 0.25, y: r.y + 0.9, z: z + 0.45 + k * 0.3, vx: back ? -1.6 - k * 0.8 : Math.min(v, 9) * 0.45 - k * 0.7, vy: 3.6 + (k * 2 % 3) * 0.7, turn: k, t: 0 });      // where he stops dead they go back, or they would fly past his face
        if (me) { q.shake = 0.45; if (G.mode === 'race') [1319, 1109, 880].slice(0, n).forEach((f, k) => note(f, 0.12 + k * 0.1, 0.14, 0.05, 'sine')); }
    }
    const spun = {};
    function lost(i) {
        for (const b of mine().lost) {
            if (b.i !== i) continue; const turn = (Math.floor(b.turn) % 4 + 4) % 4, a = rig.prop('bell2', b.me ? 1.5 : 1), key = turn + '/' + a.w; let s = spun[key];
            if (!s) { s = spun[key] = document.createElement('canvas'); s.width = s.height = a.h; const g = s.getContext('2d'); g.translate(a.h / 2, a.h / 2); g.rotate(turn * Math.PI / 2); g.drawImage(a.c, -(a.w >> 1), -a.h / 2); }
            ctx.globalAlpha = clamp((1.3 - b.t) / 0.3, 0, 1); ctx.drawImage(s, scrX(b.x, b.z) - (a.h >> 1), scrY(b.y, b.z) - a.h + 2);
        }
        ctx.globalAlpha = 1;
    }
    function wakes() { // two lines of light where he was a moment ago: gold, or nobody would see them on white snow
        for (const w of mine().wake) {
            const z = laneZ(w.i, w.x, w.route === 'high') + w.z, x0 = scrX(w.x - w.long, z), n = Math.round(w.long * PX / 5), k = Math.min(1, (SHINE - w.t) / 0.5) * 0.9, thick = w.i === 1 ? 2 : 1;
            for (let a = 0; a < n; a++) {
                const y = scrY(S.groundY(G.race.c, w.route, w.x - w.long + a * 5 / PX), z); if (y !== y) continue;
                ctx.globalAlpha = k * (a ? 1 : 0.5); rect(x0 + a * 5, y - 1, 5, 1, '#fff3b0'); rect(x0 + a * 5, y, 5, thick, '#fcb82c');
            }
        }
        ctx.globalAlpha = 1;
    }
    // Where the bell and the number stand: beside the two faces of the start, or, where there is no room for that, under the mute button. Never over a face, its metres or a title
    function hook() {
        const k = W / window.innerWidth, mute = Math.round(60 * k), x = (W >> 1) + 56;
        if (W > H && x + 54 < W - 116 - G.pad.r - mute) return [x, 7];
        return [W - 60 - G.pad.r, Math.max(72, Math.round((58 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0)) * k))];
    }
    const tags = {};
    function tag(text, col) { // the figures of digits(), kept
        const key = text + col; let c = tags[key]; if (c) return c;
        c = tags[key] = document.createElement('canvas'); c.width = text.length * 12 + 2; c.height = 18; const g = c.getContext('2d'), dots = [];
        [...text].forEach((ch, i) => { const f = FIGURES[ch]; for (let q = 0; q < 35; q++) if (f[q] === '1') dots.push([2 + i * 12 + q % 5 * 2, 2 + (q / 5 | 0) * 2]); });
        g.fillStyle = INK; for (const [a, b] of dots) g.fillRect(a - 2, b - 2, 6, 6); g.fillStyle = col; for (const [a, b] of dots) g.fillRect(a, b, 2, 2); return c;
    }
    function carried() {
        if (G.mode !== 'race' || !belled() || G.race.player.bag === undefined) return;
        const q = mine(), at = W + '|' + H + '|' + G.pad.r; if (q.at !== at) { q.at = at; q.spot = hook(); }
        const full = q.seen >= FULL, up = q.hop > 0 ? Math.round(Math.sin(q.hop / 0.2 * Math.PI) * 4) : 0, off = q.shake > 0 && !calm ? Math.round(Math.sin(q.shake * 44) * 5 * q.shake) : 0, [x, y] = q.spot;
        if (full) for (const [r, al] of [[21, 0.22], [17, 0.3], [13, 0.4]]) { ctx.globalAlpha = al; ctx.fillStyle = GOLD; for (let p = -r; p <= r; p++) { const hw = Math.sqrt(r * r - p * p) | 0; ctx.fillRect(x + 12 - hw, y + 15 + p, hw * 2 + 1, 1); } }
        ctx.globalAlpha = 1; const a = rig.prop(q.nod > 0.15 || q.shake > 0.2 ? 'bell1' : q.nod > 0 || q.shake > 0 ? 'bell3' : 'bell2', true); ctx.drawImage(a.c, x + off, y);
        ctx.drawImage(tag(String(q.seen), full ? GOLD : q.shake > 0 ? '#ffb8a8' : '#fff'), x + 26 + off, y + 4 - up);
        for (let k = 0, on = swift(q.seen); k < on; k++) dart(full && !calm ? k - Math.floor(G.t * 6) : k, x + 27 + k * 9 + off, y + 28 - (k === on - 1 && q.pop > 0 ? Math.round(Math.sin(q.pop / 0.3 * Math.PI) * 3) : 0), 3);
        for (const f of q.fly) { // up first, clear of his head, then across, and up again to the number, so that it passes under the two faces
            if (f.x === undefined) continue; const u = smooth(clamp((f.t - LEAVE) / WAY, 0, 1)), v = 1 - u, tx = x + 10, ty = y + 14, p = rig.prop('bell' + [2, 1, 2, 3][Math.floor(f.t * 14) & 3], u < 0.3 ? true : u < 0.6 ? 1.5 : 1);
            ctx.drawImage(p.c, Math.round(v * v * (v + 3 * u) * f.x + u * u * (u + 3 * v) * tx) - p.ax, Math.round(v * v * v * f.y + 3 * v * v * u * lerp(f.y, ty, 0.6) + 3 * v * u * u * lerp(ty, f.y, 0.45) + u * u * u * ty) - p.ay);
        }
        if (q.gold > 0) for (let k = 0; k < 4; k++) pic('sparkle' + (1 + Math.min(2, (0.5 - q.gold) * 6 | 0)), x + 12 + [-20, 14, -14, 26][k], y + 14 + [-6, -15, 15, 22][k], true);      // once, as the bag is full
    }
    // At the finish: how many you have rung on this hill, of how many there are, and a star if you never had more. Each of the family has a best of his own, and each player with each of them: the bells
    // hang where a rider's own hops go, so there are a few more of them for one than for another
    // Where the road splits you can only take one: of the two rows of bells there the longer one counts
    const most = c => c.forks.reduce((n, f) => { const on = c.bells.filter(b => b.x > f.x0 && b.x < f.end), high = on.filter(b => b.route === 'high').length; return n - Math.min(high, on.length - high); }, c.bells.length);
    const rungKey = (key, id, name) => key + '-' + id + (name ? '-' + name : '');
    function rungs() {
        const race = G.race, id = rungKey(bestKey(), race.player.id, opt.player), n = race.player.bells, all = Math.max(n, most(race.c)), best = book('rung'), old = Number.isInteger(best[id]) && best[id] > 0 && best[id] <= all ? best[id] : 0;
        const box = $('rung'); box.hidden = !belled() || race.player.bag === undefined; if (box.hidden) return;
        const g = $('rungbell').getContext('2d'), a = rig.prop('bell2'); g.clearRect(0, 0, 12, 14); g.drawImage(a.c, 0, 0);
        $('rungsay').textContent = n + ' / ' + all; const star = G.star && !G.replaying; $('rungstar').style.display = star ? '' : 'none'; $('rungbest').textContent = !star && old ? 'BEST ' + old : '';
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
    function slide(r) { // looks only: drift sideways toward the bridge or the brook, and down into a heap
        const c = G.race.c, high = r.route === 'high' || (r.air && S.onDeck(c, r.x) && r.y > S.groundY(c, 'high', r.x) - 0.3);
        const want = high || (r.air && c.forks.some(f => r.x > f.x0 && r.x < f.deck + 1)) ? 1 : 0;
        r.side = (r.side || 0) + clamp(want - (r.side || 0), -0.05, 0.05);
        const h = !r.air && r.sunk && !(r.wind > 0) && c.heaps.find(o => r.sunk >> o.i & 1 && r.x >= o.a && r.x < o.b + 1.7);
        r.sunkIn = lerp(r.sunkIn || 0, r.swim ? 13 : 0, r.swim ? 0.35 : 0.5);
        r.sag = lerp(r.sag || 0, h ? SINK * Math.min(1, (h.b + 1.7 - r.x) / 1.2) : 0, 0.3);      // he sinks into a heap, and is not out of it until his boots are
        if (r.sag > 0.7 && !r.air) { const m = r.mound = r.mound || { t: 1 }; m.n = m.t ? 1 : m.n + 1; m.t = 0; m.x = r.x; m.f = r.sag / SINK * smooth(Math.min(1, m.n / 9)); } else if (r.mound && ++r.mound.t > 12) r.mound = null;      // the snow he pushes up: how high it has grown, and how long ago he left it
    }
    // ── after the line ───────────────────────────────────────────────────────────────────────
    // Nobody stops. They slide on together, in the order they finished, over a loop of flat snow
    // until the player picks what's next. Times and places were settled at the line.
    const CRUISE = 7.5, LOOP = 2 * TX / PX, SPREAD = 5;     // the loop is two repeats of the snow's texture, 1024 pixels, so the join can't be seen
    function stretch(c) { // more flat snow past the finish, for the loop to live on
        const n = Math.ceil((c.length + 130) / STEP), grow = (a, v) => { const b = new a.constructor(n).fill(v); b.set(a); return b; };
        if (c.n >= n) return;
        c.low = grow(c.low, c.low[c.n - 1]); c.base = grow(c.base, c.base[c.n - 1]); c.high = grow(c.high, NaN); c.ice = grow(c.ice, 0); c.n = n;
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
        // a lap is 1024 columns exactly: what is painted can stay and only gets its new number, unless the ring is longer than that
        if (snow.who && snow.cm < 2 * TX) { for (let q = 0; q < snow.who.length; q++) if (snow.who[q] !== NOBODY) snow.who[q] -= 2 * TX; snow.lap.fill(1); snow.x1 = snow.x0; } else snow.lay = null;
        puffs.forEach(q => { q.x -= LOOP; });
        G.lap += LOOP;
    }
    const bestKey = () => G.race.c.id + (easy() ? '-easy' : '');      // Easy helps you along, so its times are kept apart. On Hard only the rivals are better: the same list as Normal
    // The board: for each hill the best run of each player, the quickest first, with the face of whom they rode as. Whoever has given no name is there as well, once for each of the family,
    // and so is a best from before there was a board. All of these can be given a name later on: touch them (name_it)
    const sound = b => { const o = {}; if (b && typeof b === 'object') for (const id of PEOPLE) if (Number.isFinite(b[id]) && b[id] > 0) o[id] = b[id]; return o; };
    const table = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
    function signed(key) { // name -> { t, id }
        const b = table(own(book('players'), key)), o = {}; for (const n of Object.keys(b)) { const e = table(b[n]); if (n && called(n) === n && Number.isFinite(e.t) && e.t > 0) o[n] = { t: e.t, id: PEOPLE.includes(e.id) ? e.id : '' }; } return o;
    }
    function tops(key) {
        const b = sound(book('tops')[key]), s = signed(key), list = Object.keys(b).map(id => ({ name: '', id, t: b[id] })).concat(Object.keys(s).map(name => ({ name, id: s[name].id, t: s[name].t }))).sort((p, q) => p.t - q.t), old = bestOf(key);
        if (old && !(list.length && list[0].t <= old)) list.unshift({ name: '', id: '', t: old });
        return list;
    }
    const bellsOf = (key, { name, id }) => { const r = book('rung'); return (name ? PEOPLE : id ? [id] : []).reduce((m, who) => { const n = r[rungKey(key, who, name)]; return Number.isInteger(n) && n > m ? n : m; }, 0); };
    // Everybody who has ever been on a board here, and whoever is playing
    const names = () => [...new Set(Object.keys(book('players')).flatMap(key => Object.keys(signed(key))).concat(opt.player || []))].sort((p, q) => p.localeCompare(q));
    // The run that has just ended goes on the board under this name, or under none. How it was before is kept: it may have been somebody else
    function enlist(run, name) {
        const { key, id, t, n, all: most_ } = run, book_ = name ? 'players' : 'tops', all = book(book_), page = name ? signed(key) : sound(all[key]), slot = name || id, at = e => name && e ? e.t : e, was = page[slot], had = at(was), rk = rungKey(key, id, name), rung = book('rung'), rang = Number.isInteger(rung[rk]) && rung[rk] > 0 && rung[rk] <= most_ ? rung[rk] : 0;
        G.own = !had || t < had; G.star = n > 0 && n >= rang; run.name = name;
        if (G.own) { page[slot] = name ? { t, id } : t; store.set(book_, Object.assign(all, { [key]: page })); }
        if (G.star) store.set('rung', Object.assign(rung, { [rk]: n }));
        run.back = () => { const all = book(book_), page = name ? signed(key) : sound(all[key]), r = book('rung'); if (at(page[slot]) === t) { if (was) page[slot] = was; else delete page[slot]; store.set(book_, Object.assign(all, { [key]: page })); } if (n > 0 && r[rk] === n) { if (rang) r[rk] = rang; else delete r[rk]; store.set('rung', r); } };      // only what is still there of it
    }
    // A line of the board gets another name. If that player was quicker already, the quicker time stays. Was it the wrong one? Touched once more, it is first all put back as it was, so nobody's time is lost by a slip
    let slip = null; const BOOKS = ['players', 'tops', 'rung'], pages = () => BOOKS.map(k => JSON.stringify(book(k)));
    function name_it(key, row, name) {
        if (slip && slip.key === key && slip.name === row.name && slip.t === row.t && slip.after === pages().join()) { slip.before.forEach((b, i) => store.set(BOOKS[i], JSON.parse(b))); row = slip.row; if (row.name === name) { slip = null; return; } }
        const before = pages();
        const s = signed(key), t = book('tops'), un = sound(t[key]), rung = book('rung');
        if (row.name) delete s[row.name]; else if (row.id) { delete un[row.id]; store.set('tops', Object.assign(t, { [key]: un })); }
        if (!s[name] || row.t < s[name].t) s[name] = { t: row.t, id: row.id }; store.set('players', Object.assign(book('players'), { [key]: s }));
        for (const id of row.name ? PEOPLE : row.id ? [row.id] : []) { const from = rungKey(key, id, row.name), to = rungKey(key, id, name), n = rung[from]; if (Number.isInteger(n)) { delete rung[from]; if (!(rung[to] >= n)) rung[to] = n; } }
        store.set('rung', rung); slip = { key, row, name, t: s[name].t, before, after: pages().join() };
    }
    const applaud = () => G.race.order().forEach(o => { o.r.cheer = o.place === 1 ? 1 : o.r === G.race.player && o.place === 2 ? 2 : 0; });
    function finish() {
        G.mode = 'done'; G.finishT = 0; G.pressed = -9; G.flash = calm ? 0 : 1; G.coach = false;
        const race = G.race, mine = race.order().find(o => o.r === race.player);
        if (!G.replaying) {
            tally('races');
            if (!G.net) G.last = { game: opt.game, hill: G.hill, setup: Object.assign({}, G.setup), edges: race.edges.slice(), tune: Object.assign({}, race.T) };
            const id = bestKey(), t = Math.round(race.player.done * 100) / 100, old = bestOf(id), counts = (G.net || opt.drive === 'you') && !G.test && !G.slowed;      // your own, at full speed
            G.record = counts && (!old || t < old); G.own = G.star = false; G.run = counts ? { key: id, id: race.player.id, t, n: race.player.bells || 0, all: Math.max(race.player.bells || 0, most(race.c)) } : null;      // record: the best of all. own and star: the best of whoever is playing
            if (G.run) enlist(G.run, opt.player);
            if (G.record) store.set('best3', Object.assign(bests(), { [id]: t }));
            spread();
        }
        G.menu = false; G.place = G.net ? settled() : mine.place; if (G.place) applaud();
        if (six() && !G.replaying && !G.net) G.coming = draws();       // who is next: his face is on the button
        // a rival far out of the picture is brought to just outside it, or the winner's lap starts alone
        const p = race.player, edge = (W - cam.ax) / cam.S + 5;
        race.riders.filter(r => r !== p && r.done && !r.air).sort((a, b) => b.done - a.done).forEach((r, k) => { r.x = Math.min(r.x, p.x + edge + k * 3); G.prev[race.riders.indexOf(r)].x = r.x; });
        if (!G.place) note(784, 0, 0.18, 0.1); else if (!band('fanfare', G.place)) jingle(G.place);       // before ui(), which tells the music that the race is over
        ui();
    }
    // Same race, same inputs: compare cameras and light on an identical run.
    function replay() {
        const l = G.last; if (!l) return;
        opt.game = l.game; G.hill = l.hill; G.setup = Object.assign({}, l.setup);
        begin('race', true);
        G.race = new S.Race({ hill: hills()[l.hill], seed: l.setup.seed, me: l.setup.me, near: l.setup.near, far: 'snowman', tune: l.tune, skill: l.setup.skill }); stretch(G.race.c);
        G.pilot = null; G.coach = false; G.moods = G.race.riders.map(r => RIG.fresh(r.id)); G.lay = layout(G.race.c);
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
        budget.n = budget.snow = 1; budget.all = !!G.jump; G.jump = false;
        G.moods.forEach((m, i) => { const r = race.riders[i]; if (!G.paused) RIG.step(m, mood(r), clamp(G.t - (m.at === undefined ? G.t : m.at), 0, 0.05)); m.at = G.t; });
        paintBackground(L);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(bg.sky, 0, 0);
        if (G.shake > 0 && opt.camera === 'moving' && !calm) ctx.translate(0, Math.round(Math.abs(Math.sin(G.t * 45)) * 2)); // downward only, so no edge shows
        if (G.scene.aurora) aurora();
        const along = G.along; if (along) { lend(c); kit.px = px; kit.py = pos[1].y; if (along.sky) along.sky(kit); }
        const lift = Math.round(G.rise * 2.5);
        for (const [im, par, y] of [[bg.far, 1.4, bg.horizon - 104], [bg.near, 5, bg.horizon - 74]]) {
            const o = -(Math.round((px + G.lap) * par) % STRIP);
            for (let x = o; x < W; x += STRIP) ctx.drawImage(im, x, y + lift);
            rect(0, y + lift + im.height - 1, W, H, im === bg.near ? bg.floor : L.css.haze);
        }
        if (along && along.back) along.back(kit);
        if (G.scene.mist) { ctx.fillStyle = L.css.bankHi; for (let q = 0; q < 6; q++) { ctx.globalAlpha = G.scene.mist * (0.1 + q * 0.07); ctx.fillRect(0, bg.horizon - 70 + q * 16 + lift, W, H); } ctx.globalAlpha = 1; }
        const left = cam.x - cam.ax / cam.S - 3, right = cam.x + (W - cam.ax) / cam.S + 3, shown = (x, by) => x > left - (by || 2) && x < right + (by || 2);
        if (G.rocks.length) rock();
        paintHill(L);
        hill();
        const bankY = (x, z) => scrY(bankTop(x) + 0.5, z);
        for (const o of G.spots) {
            if (o.draw) { if (!o.near && inView(o)) PLACES.show(kit, o); continue; }
            if (o.x < left - 3 || o.x > right + 5) continue;
            if (o.cabin !== undefined) { cabin(o.x, o.z, L, o.cabin); continue; }
            if (o.lamp !== undefined) { lamp(o, L); continue; }
            if (o.fan) { fan(o); continue; }
            if (o.pal) { if (!o.near) pal(o); continue; }
            const p = pine(L, o.size, o.kind);
            ctx.drawImage(p, scrX(o.x, o.z) - (p.width >> 1), bankY(o.x, o.z) - p.height + 2); if (o.glass && G.along) pickles(o);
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
        for (const b of c.boughs) if (shown(b.x, 4)) { boughShade(b); const a = dim('boughtree', 1); ctx.drawImage(a.c, scrX(b.x, -4.35) - a.ax, scrY(b.y + 0.3, -4.35) - a.ay); }
        for (const m of c.ramps) if (shown(m.x)) pennant(m, -TRACK - 0.1);
        if (0 > left - 3) { flag(0, -TRACK - 0.1, G.t, '#e23b3b', 40); }
        if (c.length < right + 3) flag(c.length + 0.6, -TRACK - 0.1, G.t, 'check', 46);

        // riders, far lane to near lane; anyone down on the brook goes behind the bridge
        // but only where there is a bridge over him: not in the lanes beside it, nor where the two meet again
        const below = r => S.onDeck(c, r.x) && r.route !== 'high' && (!r.air || r.y < S.groundY(c, 'high', r.x) - 0.3);
        const room = r => S.groundY(c, 'high', r.x) - S.groundY(c, 'low', r.x);
        const under = (r, i) => below(r) && room(r) > 1.3 && laneZ(i, r.x, false) < G.lay.half[cell(r.x)] - G.lay.mid[cell(r.x)] + 0.3;
        const spots = race.riders.map((r, i) => place(r, i, pos[i]));
        race.riders.forEach((r, i) => shadow(r, i, spots[i], below(r)));
        for (const i of ORDER) if (under(race.riders[i], i)) { stream(race.riders[i], i, spots[i]); rider(race.riders[i], i, spots[i]); }
        if (paintShelf(L)) ctx.drawImage(shC, 0, 0);
        race.riders.forEach((r, i) => { if (!under(r, i) && S.onDeck(c, r.x)) shadow(r, i, spots[i], below(r)); });
        race.riders.forEach((r, i) => { if (!under(r, i)) stream(r, i, spots[i]); }); if (c.picks.length) signs();      // on the snow behind everybody, so that they hide no face, no heap and no hat
        if (belled()) wakes();
        const cuts = [-LANE, 0, LANE, TRACK + 0.1];
        // over: whose face it would cross, if anybody's
        for (const p of puffs) { const x = scrX(p.x, p.z), y = scrY(p.y, p.z); p.over = p.star ? -1 : spots.findIndex(s => Math.abs(x - s.x - s.fr.fx) < 21 && y > s.y + s.fr.fy - 20 && y < s.y + s.fr.fy + 15); }
        ORDER.forEach((i, k) => {
            const r = race.riders[i];
            const down = r.sag > 0.7 && !r.air;      // down: stuck in a heap
            const early = i === 1 && !down && !r.swim && !(r.roll > 0) && (!r.air || [-1.4, 0, 1.4].some(q => lump(1, pos[1].x + q)));
            if (early) ring(r, spots[1], below(r));      // a heap in his way, or under him, hides it; when he is down in one the arrow is enough
            if (c.heaps.length) { heaps(i, L); if (r.air && lump(i, pos[i].x)) shadow(r, i, spots[i], false); }
            wares(i, L, shown);
            if (c.picks.length) treats(i, L);      // after the bells, so that a mug in the snow stands in front of one
            if (i === 1 && r.air && !early && !(r.roll > 0)) ring(r, spots[1], below(r));
            drawPuffs(L, i, -99, 99);      // what would cross his face flies behind his head
            if (!under(r, i)) rider(r, i, spots[i]);
            else if (room(r) < 2.3) { ctx.globalAlpha = 2.3 - room(r); rider(r, i, spots[i]); ctx.globalAlpha = 1; }      // where the bridge comes down he fades through it, not pops
            if (r.mound) pushed(r, spots[i], L);
            if (belled()) lost(i); wear(r, i, spots[i]); shows(i);
            drawPuffs(L, -1, k ? spots[ORDER[k - 1]].z + 0.45 : -99, k < 2 ? spots[i].z + 0.45 : 99);
            bars.forEach(b => barSlice(b, cuts[k], cuts[k + 1], L, r.air ? 0 : clamp((1.7 - Math.abs(r.x - b.x)) / 0.4, 0, 1)));
            for (const b of c.boughs) if (shown(b.x, 4)) branch(b, i);      // over his back, and behind whoever is nearer
        });
        for (const m of c.ramps) if (shown(m.x)) pennant(m, TRACK + 0.1);
        for (const b of race.balls) snowball(b);
        bars.forEach(b => barPost(b, TRACK + 0.1));
        for (const f of c.forks) if (f.x0 > left - 2 && f.x0 < right + 2) flag(f.x0, TRACK + 0.1, G.t + 0.3, '#ff7a1c');
        if (0 > left - 3) flag(0, TRACK + 0.1, G.t + 0.4, '#e23b3b', 40);
        for (const o of G.spots) if (o.near) { if (o.draw) { if (inView(o)) PLACES.show(kit, o); } else if (o.x > left - 1 && o.x < right + 3) pal(o); }

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (G.scene.snow) snowfall(px);
        G.at = spots[1];                            // where he is in the picture, for film strips
        arrow(spots); named(spots);
        carried();
        edgeFaces(spots);
        if (six() && G.mode === 'race' && !race.player.done) course(race);
        if (six() && G.mode === 'race' && !G.replaying && race.tick < 150) versus(race);
        if (G.bubble > 0 && !G.sips[1]) bubble(spots[1], 'UPPAH!', G.bubble > 0.56); if (G.sips.some(q => q)) toast(spots);
        if (G.mode === 'title' || opt.drive === 'ai' && G.mode === 'race') hand(G.shown, spots[1]);
        else if (G.mode === 'race' && !G.replaying && (opt.hand === true || opt.hand === 'first' && (G.coach || easy()))) hand(G.hint, spots[1]);      // on Easy it stays, race after race
        if (G.flash > 0) { ctx.globalAlpha = clamp(G.flash, 0, 1) * 0.4; rect(0, 0, W, H, '#fff'); ctx.globalAlpha = 1; }
    }
    function place(r, i, p) { // where to draw a rider
        const z = lerp(laneZ(i, p.x, false), laneZ(i, p.x, true), smooth(r.side || 0));
        return { x: riderX(p.x, z), y: riderY(p.y, z) + Math.round((r.sag || 0) + (r.sunkIn || 0) + (r.swim && !calm ? Math.sin(G.t * 7 + i * 2) * 1.5 : 0)), z, fr: rig.draw(r.id, G.moods[i]), px: p.x, py: p.y };
    }
    function shadow(r, i, s, under) {
        const c = G.race.c, route = r.air ? (S.onDeck(c, r.x) && !under ? 'high' : 'low') : r.route;
        const g = S.groundY(c, route, s.px) + (r.air ? lump(i, s.px) : 0), up = clamp((s.py - g) / 2.4, 0, 1), y = riderY(g, s.z), w = Math.round(30 * (1 - up * 0.5));
        ctx.globalAlpha = 0.72 - up * 0.25; ctx.fillStyle = G.L.css.shadow;
        for (let q = -3; q <= 3; q++) { const hw = Math.round(w * Math.sqrt(1 - q * q / 12.5)); ctx.fillRect(s.x - hw, y + q, hw * 2, 1); }
        ctx.globalAlpha = 1;
    }
    let snowed = null;
    function rider(r, i, s) {
        const { c, ox, oy, fx, fy } = s.fr, w = c.width, h = c.height;
        if (r.roll > 0) { tumbler(r, i, s); return; }
        if (r.sunkIn > 1) { // in the water up to his chest: below its line there is nothing of him to see
            const y = riderY(s.py, s.z) + 5, d = Math.min(h, y - s.y + oy); if (d > 0) ctx.drawImage(c, 0, 0, w, d, s.x - ox, s.y - oy, w, d);
            for (let q = -26; q < 30; q += 4) { const v = Math.sin(q * 0.9 + G.t * 11 + i) > 0 ? 1 : 0; rect(s.x + q, y - v, 4, 2, G.L.css.iceHi); if (q % 8 === 0) rect(s.x + q - 3, y + 3 - v, 7, 1, G.L.css.iceMid); }
            return;
        }
        if (!(r.puffT > 0)) { ctx.drawImage(c, s.x - ox, s.y - oy); return; }
        if (!snowed) snowed = document.createElement('canvas').getContext('2d');      // a faceful of snow, and none of it past his own outline
        if (snowed.canvas.width < w || snowed.canvas.height < h) { snowed.canvas.width = Math.max(w, snowed.canvas.width); snowed.canvas.height = Math.max(h, snowed.canvas.height); }
        snowed.globalCompositeOperation = 'copy'; snowed.drawImage(c, 0, 0); snowed.globalCompositeOperation = 'source-atop';
        snowed.drawImage(faceful(G.L, i, r.puffT > 0.22 ? 2 : r.puffT > 0.1 ? 1 : 0, G.moods[i].turn || 0), ox + fx - HALF, oy + fy - HALF);
        ctx.drawImage(snowed.canvas, 0, 0, w, h, s.x - ox, s.y - oy, w, h);
    }
    // Which one is you? A gold ring on the snow round Ansel, in the front lane where nobody can cover
    // it, and the yellow arrow over his hat.
    function ring(r, s, under) {
        const c = G.race.c, on = r.air ? (S.onDeck(c, r.x) && !under ? 'high' : 'low') : r.route;
        const y = riderY(S.groundY(c, on, s.px), s.z) + 1, w = 41, h = 8, by = c.heaps.reduce((v, o) => Math.min(v, Math.max(o.a - 1.9 - s.px, s.px - o.b - 0.3)), 1);
        if (by > 0) {
        const pale = v => by < 1 ? css(hex(v).map(q => Math.round(lerp(255, q, by)))) : v, gold = pale('#ffe100'), dark = pale('#c98a00'); ctx.globalAlpha = by;      // gone before a heap's shadow falls on it and turns it green, and back once he is past. It pales as it goes, or it would turn grey
        for (let q = -h; q <= h; q++) {
            const out = Math.round(w * Math.sqrt(1 - q * q / (h + 0.5) / (h + 0.5))), k = h - 2, inn = Math.abs(q) > k ? 0 : Math.round((w - 5) * Math.sqrt(1 - q * q / (k + 0.5) / (k + 0.5))), col = q > h - 1 ? dark : gold;
            rect(s.x - out, y + q, out - inn, 1, col); rect(s.x + inn, y + q, out - inn, 1, col);
        }
        ctx.globalAlpha = 1;
        }
        if (r.coming > 0) { // something is on its way: a red ring closes in on him, over a heap as well. Up you go!
            const k = 1 + r.coming * 1.1, a = Math.round(w * k), b = Math.round(h * k); ctx.globalAlpha = clamp(1.6 - r.coming, 0.35, 1);
            for (let q = -b; q <= b; q++) { const f = v => Math.round(v * Math.sqrt(Math.max(0, 1 - q * q / (b + 0.5) / (b + 0.5)))), out = f(a), inn = Math.abs(q) > b - 2 ? 0 : Math.round((a - 6) * Math.sqrt(Math.max(0, 1 - q * q / (b - 1.5) / (b - 1.5)))); rect(s.x - out, y + q, out - inn, 1, '#ff3b30'); rect(s.x + inn, y + q, out - inn, 1, '#ff3b30'); }
            ctx.globalAlpha = 1;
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
        const q = G.cloudAt, hides = q && q[2] === G.t && Math.abs(q[0] - x) < 44 && y > q[1] - 38 && y - 18 < q[1] + 4;       // nor in front of the little cloud's
        G.arrowA = hides ? Math.max(0, (G.arrowA || 0) - 0.2) : lerp(G.arrowA === undefined ? 1 : G.arrowA, over ? 0.35 : 1, 0.15);
        ctx.globalAlpha = G.arrowA; ctx.drawImage(arrowPic, x - 11, y - 18); ctx.globalAlpha = 1; G.tip = y - 18;
    }
    // With others everybody has his name over his head, yours in gold over the arrow, and whoever was first has a crown beside it. Who hasn't said what he is called is there as whom he rides.
    // The letters are those of the page, made as hard as the rest of the picture, so that whatever somebody has typed in can stand there. Each is drawn once and kept, and anew when the page gets its letters
    const calls = i => G.net && G.net.names[i] || NAMES_OF[G.race.ids[i]], plates = new Map(), CROWN = ['#...#...#', '##.###.##', '#########', '#########', '.#######.'];
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => plates.clear());
    function plate(text, col, crown) {
        const key = col + (crown ? '+' : '-') + text; let c = plates.get(key); if (c) return c; if (plates.size > 40) plates.clear();
        c = document.createElement('canvas'); const g = c.getContext('2d', { willReadFrequently: true }), font = "8px 'Press Start 2P', 'Room', ui-monospace, monospace", from = crown ? 17 : 4; g.font = font;
        c.width = Math.ceil(g.measureText(text).width) + from + 3; c.height = 13; g.font = font; g.fillStyle = col; g.fillText(text, from, 10);
        const d = g.getImageData(0, 0, c.width, 13); for (let k = 3; k < d.data.length; k += 4) d.data[k] = d.data[k] > 110 ? 255 : 0; g.putImageData(d, 0, 0);
        if (crown) { g.fillStyle = GOLD; CROWN.forEach((row, y) => [...row].forEach((q, x) => { if (q === '#') g.fillRect(4 + x, 4 + y, 1, 1); })); }
        g.globalCompositeOperation = 'destination-over'; g.fillStyle = INK; g.fillRect(1, 0, c.width - 2, 13); g.fillRect(0, 1, c.width, 11); plates.set(key, c); return c;
    }
    function named(spots) {
        if (!G.net || G.mode === 'title') return; const tip = spots[1].x + 4, taken = [[tip - 12, G.tip, tip + 12, G.tip + 18]]; G.over = G.over || [];
        for (const i of [1, 2, 0]) {
            const s = spots[i]; if (i !== 1 && (s.x > W + 16 || s.x < -30)) { G.over[i] = undefined; continue; }        // his face waits at the edge, with his name
            const c = plate(calls(i), i === 1 ? '#ffe100' : '#fff', G.mode === 'done' && !!G.won && G.won.includes(i)), w = c.width; let x = clamp(s.x + 4 - (w >> 1), 3, W - w - 3), y = i === 1 ? G.tip - 14 : s.y + s.fr.top - 16;
            if (i === 1) { if (y < 2) { y = 2; x = clamp(tip + 14, 3, W - w - 3); } }
            else { // never over somebody's face, nor over the arrow or another name: then it goes up a bit further
                const full = taken.concat(spots.filter(o => o !== s).map(o => [o.x + o.fr.fx - 14, o.y + o.fr.fy - 16, o.x + o.fr.fx + 14, o.y + o.fr.fy + 12]));
                for (let k = 0; k < 5; k++) { const hit = full.find(r => x < r[2] && x + w > r[0] && y < r[3] && y + 13 > r[1]); if (!hit) break; y = hit[1] - 14; }
                y = Math.max(2, y); const was = G.over[i], up = y - s.y; G.over[i] = was === undefined || calm ? up : lerp(was, up, 0.2); y = Math.max(2, Math.round(s.y + G.over[i]));      // it glides there, or it would hop about whenever two of them pass each other
            }
            taken.push([x, y, x + w, y + 13]); ctx.drawImage(c, x, y);
        }
    }
    // Somebody has left the picture: his face waits at the top on that side, with how far off he is. Big is
    // just outside, small is far, for whoever can't read yet; the metres are for whoever can. It hops when
    // the gap is closing, and wears what he is wearing: a top hat, or a snowman's straw one.
    function portrait(id, x, y, n, stuck, hat) { // a framed face, n pixels square inside
        rect(x - 1, y - 1, n + 6, n + 6, INK); rect(x, y, n + 4, n + 4, '#fff'); rect(x + 2, y + 2, n, n, '#9ec4f7');
        const f = rig.face(id, 24, stuck, hat), b = ART.boxes[id];
        if (f) ctx.drawImage(f[0], f[1], f[2], 24, 24, x + 2, y + 2, n, n);
        else if (b) ctx.drawImage(sheet.im, b[0] + HEAD[0], b[1] + HEAD[1], HEAD[2], HEAD[3], x + 2, y + 2, n, n);
    }
    const taken = (...ids) => { const n = ids.filter(id => !$(id).hidden).length; return n ? Math.round((8 + 52 * n) * W / window.innerWidth) : 0; };      // how much of the top these buttons take up on their side
    function edgeFaces(spots) {
        if (G.mode === 'title' || G.mode === 'done') return;
        const p = G.race.player;
        G.race.riders.forEach((r, i) => {
            if (i === 1) return;
            const s = spots[i], off = s.x > W + 16 ? 1 : s.x < -30 ? -1 : 0, g = G.gap[i] || (G.gap[i] = { was: r.x - p.x, at: G.t, near: 0 }), d = r.x - p.x;
            if (G.t - g.at > 0.4) { g.near = Math.abs(d) < Math.abs(g.was) - 0.15 ? 1 : 0; g.was = d; g.at = G.t; }
            if (!off) return;
            const m = Math.max(1, Math.round(Math.abs(d))), past = (off > 0 ? s.x - W : -s.x) / PX, n = past < 5 ? 36 : 24, w = n + 4, slot = i ? 0 : 58, door = taken('home', 'cup'), pair = taken('mute', 'gear', 'pause');
            const mid = off > 0 ? W - 32 - G.pad.r - pair - slot : 32 + G.pad.l + door + slot, x = mid - (w >> 1), y = 7 + (36 - n >> 1) - (g.near ? Math.round(Math.abs(Math.sin(G.t * 7)) * 3) : 0);
            portrait(r.id, x, y, n, r.pack > 0, r.hat === 'magic' ? 'tophat' : '');
            for (let k = 0; k < 7; k++) { rect(off > 0 ? x + w + 2 + k : x - 3 - k, y + (w >> 1) - 7 + k, 1, 15 - k * 2, INK); if (k < 6) rect(off > 0 ? x + w + 2 + k : x - 3 - k, y + (w >> 1) - 5 + k, 1, 11 - k * 2, '#fff'); }       // which way he is
            digits(m + 'M', mid, y + w + 5, off > 0 ? '#ffd0c4' : '#c9f5c4'); if (G.net) { const c = plate(calls(i), '#fff'); ctx.drawImage(c, clamp(mid - (c.width >> 1), 3, W - c.width - 3), 70 + (i ? 0 : 15)); }      // two names on one side: one below the other
        });
    }
    // The whole hill as a thin line along the bottom, a dot for each rider and a flag at the end: how far still, and who is close
    const COAT = { ansel: '#f33832', papa: '#2a64f2', gigi: '#b06ccd', mama: '#1c8a60', dada: '#fae6b8', domdom: '#484a5e', mario: '#fac030', stella: '#a4f0a0', charlie: '#ffffff', coco: '#a87446', snowman: '#35b5ab' };
    function course(race) {
        const w = Math.round(Math.min(W * 0.5, 260)), x0 = W - w >> 1, y = H - 16, at = r => x0 + Math.round(clamp(r.x / race.c.length, 0, 1) * w), dot = (x, r, col) => { for (let q = -r; q <= r; q++) { const h = Math.round(Math.sqrt((r + 0.4) * (r + 0.4) - q * q)); rect(x - h, y + q, h * 2 + 1, 1, col); } };
        ctx.globalAlpha = 0.85; rect(x0 - 3, y - 2, w + 6, 5, INK); rect(x0 - 2, y - 1, w + 4, 3, '#fff'); rect(x0 - 2, y - 1, at(race.player) - x0 + 2, 3, '#ffe100'); ctx.globalAlpha = 1;
        for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) rect(x0 + w + 4 + q * 3, y - 11 + k * 3, 3, 3, q + k & 1 ? '#fff' : INK); rect(x0 + w + 2, y - 12, 2, 15, INK);
        for (const i of [0, 2, 1]) { const r = race.riders[i], x = at(r); dot(x, i === 1 ? 5 : 4, INK); dot(x, i === 1 ? 4 : 3, COAT[r.id] || '#fff'); if (i === 1) { for (let k = 0; k < 6; k++) rect(x - 6 + k, y - 14 + k, 13 - k * 2, 1, INK); for (let k = 0; k < 4; k++) rect(x - 4 + k, y - 13 + k, 9 - k * 2, 1, '#ffe100'); } }
    }
    // Who is it today? Two faces slide in at the top as the race sets off, and out again. Nothing waits for it.
    function versus(race) {
        const t = race.tick * DT, k = smooth(Math.min(t / 0.25, (2.5 - t) / 0.3)), y = Math.round(lerp(-52, 8, k)), x = W >> 1;
        portrait(race.ids[2], x - 46, y, 36); portrait(race.ids[0], x + 6, y, 36);
    }
    const FIGURES = { 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100110010001000011111', 3: '11111000100010000010000011000101110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100', M: '10001110111010110101100011000110001' };
    function digits(text, cx, y, col) { // red when he is ahead, green when he is behind, inked all round
        const w = text.length * 12 - 2, x = clamp(cx - (w >> 1), 3, W - w - 3), dots = [];
        [...text].forEach((ch, i) => { const f = FIGURES[ch]; if (f) for (let q = 0; q < 35; q++) if (f[q] === '1') dots.push([x + i * 12 + q % 5 * 2, y + (q / 5 | 0) * 2]); });
        for (const [a, b] of dots) rect(a - 2, b - 2, 6, 6, INK);
        for (const [a, b] of dots) rect(a, b, 2, 2, col);
    }    const LETTERS = { U: '10001100011000110001100011000101110', P: '11110100011000111110100001000010000', A: '01110100011000111111100011000110001', H: '10001100011000111111100011000110001', '!': '00100001000010000100001000000000100', E: '11111100001000011110100001000011111', G: '01110100011000010111100011000101110', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', ' ': '' };
    const wide = word => word.length * 6 + 10 - (word.includes(' ') ? 3 : 0);
    const words = {};      // each bubble is drawn once and kept
    function bubble(s, word, fresh, at, right) { // "UPPAH!" by his hat, as in the runner. fresh: it has only just popped up; right: it is on his other side
        const w = wide(word), h = 15, key = word + (right ? 1 : 0), [x, y] = at || [Math.max(6, s.x - w - 12), Math.max(6, s.y + Math.round(G.arrowTop || -40) - 18 + (fresh ? 3 : 0))]; let c = words[key];
        if (!c) {
            c = words[key] = document.createElement('canvas'); c.width = w + 2; c.height = h + 4; const g = c.getContext('2d'), p = right ? 4 : w - 10, e = right ? -2 : 2, put = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x + 1, y + 1, w, h); }; let to = 5;
            put(1, -1, w - 2, h + 2, INK); put(-1, 1, w + 2, h - 2, INK); put(0, 0, w, h, INK);
            put(1, 1, w - 2, h - 2, '#fff'); put(p, h - 1, 6, 2, '#fff'); put(p + e, h + 1, 6, 2, INK); put(p + e + (right ? 1 : 0), h, 5, 2, '#fff');
            for (const l of word) { const m = LETTERS[l]; for (let q = 0; q < m.length; q++) if (m[q] === '1') put(to + q % 5, 4 + (q / 5 | 0), 1, 1, word === 'UPPAH!' ? '#e8332f' : '#c4500c'); to += m ? 6 : 3; }
        }
        ctx.drawImage(c, (x | 0) - 1, (y | 0) - 1);
    }
    // "EGG NOG!", by whoever has got one. It looks for a side of his head where it covers nobody's face, nor the yellow arrow, and stays there until somebody comes along behind it. Yours comes first: another one that gets into its way is gone
    function toast(spots) {
        const word = 'EGG NOG!', w = wide(word), taken = [], tip = [spots[1].x + 4, spots[1].y + Math.round(G.arrowTop || -40) - 6], hits = (x, y, a, b, c, d) => x < c && x + w > a && y < d && y + 18 > b;
        for (const i of [1, 2, 0]) {
            const q = G.sips[i], s = spots[i]; if (!q || i !== 1 && (s.x > W + 16 || s.x < -30)) continue;
            const top = s.y + (i === 1 ? Math.round(G.arrowTop || -40) : s.fr.top) - 18, at = ([dx, dy]) => [clamp(s.x + dx, 6, W - w - 6), Math.max(6, top + dy)];
            const face = v => { const [x, y] = at(v); return hits(x, y, tip[0] - 12, tip[1] - 22, tip[0] + 12, tip[1]) || spots.some((o, k) => k !== i && hits(x, y, o.x + o.fr.fx - 16, o.y + o.fr.fy - 20, o.x + o.fr.fx + 16, o.y + o.fr.fy + 14)); }, said = ([x, y]) => taken.some(o => hits(x, y, o[0] - 2, o[1], o[0] + w + 2, o[1] + 18));
            if (!q.at || face(q.at)) { const right = Math.max(18, s.fr.fx + 10), ways = [[-w - 12, 0], [-w - 12, -16], [right, 0, 1], [right, -16, 1], [-w - 12, -30], [right, -34, 1], [-w - 12, -48]], open = ways.filter(v => !face(v)); q.at = open.find(v => !said(at(v))) || open[0] || ways[0]; }
            const p = at(q.at); if (said(p)) { G.sips[i] = null; continue; }
            taken.push(p); bubble(s, word, false, [p[0], p[1] + (q.t < 0.06 ? 3 : 0)], q.at[2]);
        }
    }
    function hand(down, s) { // the gesture, shown not told, just under him where you are already looking
        const x = s.x - 46, y = Math.min(G.mode === 'title' && W > H && window.innerHeight < 480 ? H * 0.47 | 0 : H - 34, scrY(S.groundY(G.race.c, 'low', G.race.player.x), LANE) + 16) + (down ? 5 : -3);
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
        if (!wall.hidden) { board(false); return; }
        if (G.mode === 'title' && performance.now() < quiet) return;
        if (G.mode === 'title') start(); if (!G.race) { owner = id; return; }      // the hills aren't in yet: start() has made a note of it, and a finger that stays down counts once they are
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
        if (e.repeat) { if (e.target.tagName === 'INPUT') return; if (KEYS_HOLD.includes(e.code) && !(e.code === 'Space' && e.target.tagName === 'BUTTON')) e.preventDefault(); return; }       // held down on a button, Enter would press it over and over
        if (!naming.hidden) { if (e.code === 'Escape') ask(null, true); return; }
        if (G.lobby) { if (e.code === 'ArrowLeft') other_hill(-1); else if (e.code === 'ArrowRight') other_hill(1); return; }
        if (!wall.hidden) { if (e.code === 'Escape') board(false); else if (e.code === 'ArrowLeft') turn(-1); else if (e.code === 'ArrowRight') turn(1); return; }
        if (e.code === 'Escape' || e.code === 'KeyP') { if (panel.hidden) pause(!halted()); else togglePanel(false); return; }
        if (e.code === 'KeyM') { setMute(!opt.mute); return; }
        if (!panel.hidden) return;
        if (G.ready) {                                      // Enter is AGAIN; the other jump keys go on hopping
            if (e.code === 'ArrowRight' || e.code === 'KeyN') { next(); return; }
            if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); again(); press(e.code); return; }
        }
        if (!$('paused').hidden && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) { // up and down the menu
            const all = [...$('paused').querySelectorAll('button')], k = all.indexOf(document.activeElement), d = e.code === 'ArrowUp' ? -1 : 1; e.preventDefault(); all[k < 0 ? (d > 0 ? 0 : all.length - 1) : (k + d + all.length) % all.length].focus(); return;
        }
        if (KEYS_HOLD.includes(e.code) && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (halted()) pause(false); else press(e.code); }
    });
    addEventListener('keyup', e => let_go(e.code));
    addEventListener('blur', drop);
    document.addEventListener('visibilitychange', () => { snow.x1 = snow.x0; if (document.hidden) { drop(); if (G.mode === 'race' && !G.net) pause(true); if (snd.ac) snd.ac.suspend().catch(() => {}); } else if (snd.ac) snd.ac.resume().catch(() => {}); });      // and back again: the first page and the finish go on by themselves, music and all, and the hill is carried over afresh, in case the browser has thrown its picture away. Always asked for, for it may still be on its way to sleep

    // ── buttons and the "Try it" panel ───────────────────────────────────────────────────────
    const $ = id => document.getElementById(id), panel = $('panel'), wall = $('board'), naming = $('naming');
    // AGAIN, NEXT and the gear come up once the finish has been seen and the tapping has stopped, so
    // the last taps of a race can't skip it. Until then a press there is a hop, like anywhere else.
    const SEEN = 1.2, QUIET = 0.6, LATEST = 4;              // seconds
    function buttons() {
        if (G.mode !== 'done') G.ready = false;
        else if (!G.ready) G.ready = G.finishT > LATEST || G.finishT > SEEN && !G.held && G.finishT - G.pressed > QUIET;
        document.body.classList.toggle('ready', G.ready);
    }
    // The first page is the family in a row. Touch one and you are off, as them. A tap anywhere else
    // goes with whoever it was last time, so nobody is ever stuck on a page.
    const cards = PEOPLE.map(id => {
        const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('b'), say = document.createElement('span');
        b.type = 'button'; b.className = 'card'; b.dataset.id = id; n.textContent = NAMES_OF[id]; say.textContent = (S.CAST[id] || {}).caption || ''; c.width = 92; c.height = 80;
        b.append(c, n, say); b.onclick = () => { audio(); opt.me = id; saveOpt(); start(); G.tap = true; };
        $('who').append(b);
        return { id, b, g: c.getContext('2d') };
    });
    // How hard: one, two or three snowflakes, for whoever can't read yet. Touching one only picks it, the race waits for a face or the hill.
    const FLAKE = ['...###...', '.#..#..#.', '..#.#.#..', '#..#.#..#', '####.####', '#..#.#..#', '..#.#.#..', '.#..#..#.', '...###...'];
    const flakes = n => '<svg viewBox="0 0 ' + (n * 10 - 1) + ' 9" style="--n:' + n + '" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="' + [0, 1, 2].slice(0, n).map(k => FLAKE.map((row, y) => row.replace(/#+/g, (run, x) => 'M' + (k * 10 + x) + ' ' + y + 'h' + run.length + 'v1h-' + run.length + 'z').replace(/\./g, '')).join('')).join('') + '"/></svg>';
    const steps = SKILLS.map((id, k) => {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.skill = id; b.style.setProperty('--up', k); b.innerHTML = flakes(k + 1) + '<b>' + id.toUpperCase() + '</b>';
        b.onclick = () => { audio(); opt.skill = id; kept = ''; if (G.setup) G.setup.skill = id; saveOpt(); picked(); pling(k + 1); };
        $('skill').append(b); return { id, b };
    });
    const picked = () => steps.forEach(({ id, b }) => b.setAttribute('aria-pressed', String(id === opt.skill)));
    function pling(n) { // as many notes as there are snowflakes. Everything else is silent behind the title, so it has its own way out
        const ac = snd.ac; if (!ac || opt.mute) return; const out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
        [659, 784, 988].slice(0, n).forEach((f, k) => { const g = note(f, k * 0.09, 0.16, 0.12, 'triangle'); g.disconnect(); g.connect(out); });
    }
    function pose(g, w, h, id, poses) { // one picture, standing in the middle of a small canvas
        const f = rig.show(id, poses); g.clearRect(0, 0, w, h);
        if (f) g.drawImage(f.c, Math.round((w - f.c.width) / 2), h - f.c.height - 2);
    }
    function lineup() { // drawn again only when it changes: the one you were last time jumps for joy
        const beat = calm ? 0 : Math.floor(G.t * 3.5) % 2, key = me() + beat; if (lineup.key === key) return; lineup.key = key;
        for (const { id, b, g } of cards) { const on = id === me(); b.setAttribute('aria-pressed', String(on)); pose(g, 92, 80, id, on ? [beat ? 'cheer2' : 'cheer1', 'cheer1', 'slide'] : ['slide']); }
    }
    function head(canvas, id) { const f = rig.face(id, 24), g = canvas.getContext('2d'); g.clearRect(0, 0, 24, 24); if (f) g.drawImage(f[0], f[1], f[2], 24, 24, 0, 0, 24, 24); else if (ART.boxes[id]) { g.imageSmoothingQuality = 'high'; g.drawImage(sheet.im, ART.boxes[id][0] + HEAD[0], ART.boxes[id][1] + HEAD[1], HEAD[2], HEAD[3], 0, 1, 24, 22); } }
    // Touched before the hills are there: the card shows who it will be, and the race begins as soon as they are, not before
    const start = () => { if (!G.race) { G.early = true; ui(); lineup(); return; } go(); };
    const go = () => { if (G.lobby) return; panel.hidden = true; G.hill = six() ? G.hill : 0; drop(); begin('race', false, true); };
    const again = () => { if (lonely()) part(); if (G.net) { audio(); Net.go(G.hill); return; } panel.hidden = true; audio(); drop(); tally('again'); begin('race', false, true); G.tap = true; }; // same hill, same rivals, off the line with an uppah
    const next = () => { if (lonely()) part(); if (G.net) { audio(); Net.go((G.hill + 1) % hills().length); return; } panel.hidden = true; audio(); drop(); if (trial()) { tally('other'); opt.game = other(); saveOpt(); G.hill = 0; begin('race', false, true); } else { G.hill = (G.hill + 1) % hills().length; if (six()) store.set('level', G.hill); begin('race'); } G.tap = true; };     // in a trial the other button swaps games, against the same rivals
    let quiet = 0;      // until then a second quick tap on that button picks nobody and starts nothing
    const change = () => { if (G.net) { if (G.mode === 'done') wait_again(); else leave(); return; } panel.hidden = true; audio(); drop(); quiet = performance.now() + 450; begin('title'); };      // somebody else's turn
    for (const id of ['title', 'lobby']) $(id).addEventListener('click', e => { if (e.detail && performance.now() < quiet) e.stopPropagation(); }, true);
    // A pause: the button in the corner, P or Escape, or the page goes out of sight. Going on is gentle: the first moments are slow, until the finger is back
    const WAKE = 0.8, waking = () => { if (G.mode !== 'race' || !G.paused) return; G.wake = WAKE; wall.hidden = true; unask(); const b = document.activeElement; if (b && b.tagName === 'BUTTON') b.blur(); };       // seconds; and Space is a hop again
    // With others nothing stands still: then it is only a small menu, and the race goes on behind it
    const halted = () => G.net ? G.menu : G.paused;
    function pause(on) { if (G.mode !== 'race' && on) return; if (G.net) { G.menu = on; drop(); audio(); ui(); return; } if (on) drop(); else { waking(); audio(); } G.paused = on; ui(); }
    function setMute(m) { opt.mute = m; if (!m) audio(); saveOpt(); ui(); }
    function togglePanel(on) { panel.hidden = !on; drop(); if (!on) waking(); G.paused = on; if (on) fill(); ui(); }
    const CHOICES = [
        ['game', 'Which game', [['six', 'Six levels'], ['now', 'First hills'], ['a', 'A: heaps'], ['b', 'B: wings']], 'Six levels, with egg nog and two hats. A: press to go up, over the heap; hang on for a long one. B: hold to be heavy and fast downhill, let go on the way up to fly.', true],
        ['camera', 'Camera', [['moving', 'Moving'], ['fixed', 'Fixed']], 'The moving one rises and falls with you. Fixed only follows the hill.'],
        ['light', 'Light', [['sunset', 'Sunset'], ['afternoon', 'Afternoon'], ['night', 'Blue hour']], 'Sunset runs with your progress, not the clock.'],
        ['drive', 'Who drives', [['you', 'You'], ['ai', 'The AI']], 'It plays by the same rule with 50 ms of timing error. The hand shows what it presses.', true],
        ['wait', 'Rivals wait', [[true, 'Yes'], [false, 'No']], 'Far ahead, they sit up and wave. Same body, same physics.', true],
        ['hand', 'Show the hand', [['first', 'First race'], [true, 'Always'], [false, 'Never']], 'It presses when a good rider would. On Easy, First race means every race.'],
        ['slow', 'Speed', [[false, 'Full'], [true, 'Half']], ''],
        ['music', 'Music', [[true, 'On'], [false, 'Off']], 'The bells and the shouting stay. The loudspeaker button is for everything at once.'],
    ];
    function fill() {
        const box = $('choices'); box.textContent = '';
        for (let [key, label, list, note, restart] of CHOICES) {
            if (key === 'wait' && opt.game !== 'now') continue;      // nobody waits in the others
            const row = document.createElement('fieldset'), lg = document.createElement('legend'); lg.textContent = label; row.append(lg);
            for (const [v, name] of list) {
                const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', String(opt[key] === v));
                b.onclick = () => { if (opt[key] === v) return; opt[key] = v; saveOpt(); fill(); if (restart) { begin(G.mode === 'title' ? 'title' : 'race', true); G.paused = true; } if (key === 'music' && v) audio(); ui(); draw(1); };
                row.append(b);
            }
            const t = book('trials');
            if (key === 'game' && (t.a || t.b)) note += ' So far: ' + ['a', 'b'].map(k => k.toUpperCase() + ' raced ' + ((t[k] || {}).races || 0) + ' times, AGAIN picked ' + ((t[k] || {}).again || 0)).join('; ') + '.';
            if (note) { const p = document.createElement('p'); p.textContent = note; row.append(p); }
            box.append(row);
        }
        $('replay').disabled = !G.last;
    }
    // The board on the wall: a page for each hill, one more for Easy, whose times are kept apart. It has two sides: this phone or computer, whose times stay there, and everybody (world.js)
    const page = { hill: 0, easy: false, all: true };       // all: everybody's, not only this phone's
    function board(on, key) { // key: opened or shut without a finger or a mouse, so that whoever goes from button to button is not lost
        if (on && (!G.race || $('cup').hidden)) return;
        wall.hidden = !on; drop(); audio(); if (on && !panel.hidden) { panel.hidden = true; G.paused = G.mode === 'race'; }       // one at a time
        if (on) { page.hill = G.hill; page.easy = six() && (G.mode === 'title' ? opt.skill : G.race.skill) === 'easy'; spread(); list(); }
        ui(); if (key) $(on ? 'boardshut' : 'cup').focus();
    }
    const turn = d => { const n = hills().length; page.hill = (page.hill + d + n) % n; list(); };
    function list() {
        const h = hills()[page.hill], key = h.id + (page.easy ? '-easy' : ''), all = tops(key).map((r, i) => Object.assign(r, { no: i + 1 })), mine = r => opt.player ? r.name === opt.player : !r.name && !!r.id && r.id === me(), rows = all.slice(0, LINES), box = $('rows'); box.textContent = ''; const wide = World.can && six() && page.all; $('boardwho').hidden = !World.can || !six(); for (const [id, on] of [['boardall', true], ['boardhere', false]]) $(id).setAttribute('aria-pressed', String(page.all === on));
        $('boardsay').hidden = World.can && six(); $('norows').innerHTML = 'NO TIMES YET.<br>BE THE FIRST!'; $('boardjoin').hidden = !wide || !!opt.player && World.agreed(opt.player); $('boardjoin').textContent = opt.player ? 'PUT ' + opt.player + ' HERE' : 'YOUR NAME?'; $('boardleave').hidden = !wide || !World.agreed(opt.player); $('boardleave').textContent = 'TAKE ' + opt.player + ' OFF';
        const last = all.find(mine); if (last && last.no > LINES) rows[LINES - 1] = last;        // whoever is further down stands in the last line, with the right number
        $('boardname').textContent = h.name; $('boardskill').hidden = !six(); $('boardback').disabled = $('boardon').disabled = hills().length < 2;
        for (const [id, easy] of [['boardeasy', true], ['boardplain', false]]) $(id).setAttribute('aria-pressed', String(page.easy === easy));
        if (wide) {
            const got = World.page(page.hill + 1, page.easy, () => { if (!wall.hidden) list(); }); rows.length = 0; if (got) rows.push(...got.rows.slice(0, got.rows.length > LINES ? LINES - 1 : LINES).concat(got.rows.slice(LINES)).map(r => Object.assign({ far: true }, r))); else $('norows').textContent = got === null ? 'NO CONNECTION' : '...';
            if (World.refused && World.refused === opt.player) $('boardjoin').textContent = 'PICK ANOTHER NAME';
        }
        rows.forEach(row => {
            const { name, id, t, no } = row, bells = row.far ? row.n : bellsOf(key, row), fresh = ours(key, row) && G.own;
            const li = document.createElement('li'), line = document.createElement('button'), c = document.createElement('canvas'), add = (tag, text, kind) => { const e = document.createElement(tag); e.textContent = text; if (kind) e.className = kind; line.append(e); return e; }; line.type = 'button'; li.append(line);
            if (row.far ? row.mine && row.name === opt.player : mine(row)) li.className = 'me'; add('i', no); c.width = c.height = 24; line.append(c); if (PEOPLE.includes(id)) head(c, id);
            const b = add('b', name || 'NAME?', name ? '' : 'whose'); if (fresh) { const n = document.createElement('em'); n.textContent = 'NEW!'; b.append(' ', n); }
            add('span', bells || '', 'rang'); add('span', t.toFixed(2), 'time'); if (row.far) line.disabled = true; else line.onclick = e => ask({ key, row }, !e.detail); box.append(li);        // on everybody's board nothing can be changed
        });
        $('norows').hidden = rows.length > 0;
    }
    // Who is playing? The tag under the cup asks it, or a line of the board: whose time was that? At the finish the tag is about the race that has just been ridden, and about the next ones
    // No account: a name is picked, or typed in once, and stays on this phone
    const LINES = 10, ours = (key, row) => !!G.run && G.mode === 'done' && !G.replaying && G.run.key === key && G.run.name === row.name && (!!row.name || row.id === G.run.id) && G.run.t === row.t;
    let askedAt = 0, asked_ = null, from = null;       // the line of the board it is about, or {}: about whoever is playing
    // what.then: what comes after it, whether there is a name now or not
    const unask = () => { naming.hidden = true; asked_ = null; $('newname').blur(); };
    function ask(what, key) { // null: shut. key: without a finger or a mouse
        drop(); audio(); if (!what) { const then = asked_ && asked_.then; unask(); quiet = performance.now() + 450; ui(); if (key && from && from.isConnected) from.focus(); if (then) then(); return; }       // quiet: the second of two quick taps must not hit what lies behind
        asked_ = what; askedAt = performance.now(); naming.hidden = false;       // askedAt: the second of two quick taps must not shut what the first one has opened
        if (!panel.hidden) { panel.hidden = true; G.paused = G.mode === 'race'; }
        const row = what.row, run = !row && G.mode === 'done' && !G.replaying && G.run, id = row ? row.id : run ? run.id : G.lobby ? Net.mine({}) : me(), t = row ? row.t : run ? run.t : 0, on = row ? row.name : opt.player, all = names(); from = key ? document.activeElement : null;
        const face = $('namingface'); face.style.visibility = id ? '' : 'hidden'; if (id) head(face, id); $('namingsay').textContent = t ? 'WHOSE TIME IS THIS? ' + t.toFixed(2) : G.lobby ? 'WHAT IS YOUR NAME?' : 'WHO IS PLAYING?'; $('newname').value = '';
        $('namingnote').textContent = World.can ? 'NO ACCOUNT. EVERYBODY WHO PLAYS CAN SEE IT ON THE LEADERBOARD: BEST USE A NICKNAME' : 'NO ACCOUNT. NAMES STAY ON THIS DEVICE';
        $('names').replaceChildren(...all.concat(!row && opt.player ? '' : []).map(name => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name || 'NO NAME'; if (!name) b.className = 'none'; else b.setAttribute('aria-pressed', String(name === on)); b.onclick = e => answer(name, !e.detail); return b; }));
        ui(); if (!all.length || key) $('newname').focus();
    }
    function answer(name, key) {
        const what = asked_; if (!what) return; const row = what.row;
        if (row && !ours(what.key, row)) { const run = G.mode === 'done' && !G.replaying && G.run; if (name && name !== row.name) { if (run) run.back(); name_it(what.key, row, name); if (run) enlist(run, run.name); } }        // the run that has just ended has nothing to do with it
        else { if (G.run && G.mode === 'done' && !G.replaying && G.run.name !== name) { G.run.back(); enlist(G.run, name); } opt.player = name; saveOpt(); if (Net.can) Net.mine({ name }); listed = ''; }
        spread(); if (!wall.hidden) { list(); if (key) from = [...$('rows').querySelectorAll('button')].find(b => b.querySelector('b').firstChild.data === name) || $('boardshut'); }
        ask(null, key);
    }
    $('nameform').onsubmit = e => { e.preventDefault(); const name = called($('newname').value); if (name) { World.refused = ''; if (World.can) World.agree(name); answer(name, !!from); } else $('newname').focus(); };
    $('namingshut').onclick = e => ask(null, !e.detail); let dark = false; naming.onpointerdown = e => { dark = e.target === naming && performance.now() > askedAt + 450; }; naming.onclick = e => { if (e.target === naming && dark) ask(null); }; $('tag').onclick = e => ask({}, !e.detail);
    const after = () => hills()[(G.hill + 1) % hills().length];
    const DAN = 'https://apps.apple.com/us/app/hello-kitty-island-intro/id6751249993';       // DAN MODE is another game altogether. In the same window: an iPhone opens its App Store over it, and the hill is still there afterwards
    const HOME = /\/games\/snow-race\//.test(location.pathname);      // the page with all the games is two folders up, but only on the games' own site
    function ui(fresh) {
        const done = G.mode === 'done';
        document.body.dataset.mode = G.mode; buttons(); hush(); score(fresh);
        $('how').textContent = G.early ? 'HERE WE GO...' : HOW[opt.game]; $('other').textContent = trial() ? 'TRY GAME ' + other().toUpperCase() : six() ? 'NEXT LEVEL' : 'OTHER HILL';
        if (G.mode !== 'race') $('card').hidden = true;
        if (G.mode === 'title') { lineup.key = ''; $('skill').hidden = !six(); picked(); }
        for (const e of document.querySelectorAll('#title, #end, #paused, .corner')) e.inert = !wall.hidden || !naming.hidden; wall.inert = !naming.hidden;    // behind the board nothing can be reached, with the Tab key either
        $('title').hidden = G.mode !== 'title' || !!G.lobby; $('end').hidden = !done; $('paused').hidden = !(halted() && panel.hidden && G.mode === 'race');
        $('gear').hidden = G.mode === 'race' && !G.paused || !!G.net || !!G.lobby;  // a stray thumb must not stop the race and open a page of words
        $('cup').hidden = $('gear').hidden && !(G.net && done); $('home').hidden = !HOME || $('gear').hidden; $('cup').classList.toggle('new', done && !G.replaying && !!G.own);
        $('tag').hidden = $('cup').hidden || G.mode === 'race'; $('tag').textContent = opt.player || 'YOUR NAME?'; $('tag').classList.toggle('ask', done && !!G.run && !G.replaying && !opt.player); $('tag').setAttribute('aria-label', opt.player ? 'Playing: ' + opt.player : 'Your name?');
        $('pause').hidden = G.mode !== 'race'; $('pause').setAttribute('aria-label', G.net ? 'Menu' : G.paused ? 'Resume' : 'Pause'); $('pause').classList.toggle('on', !!halted()); if (!$('paused').hidden) { head($('pausedface'), me()); $('pausedhill').textContent = G.race.c.name; }
        $('mute').setAttribute('aria-pressed', String(opt.mute)); together();
        if (done) {
            const p = G.race.player, best = bestOf(bestKey()), k = six() ? SKILLS.indexOf(G.race.skill) : -1;
            $('place').textContent = G.net && G.place === 1 ? 'YOU WON!' : ['...', '1ST!', '2ND!', '3RD!'][G.place];
            $('end').dataset.place = G.place;
            $('times').textContent = (Math.round(p.done * 100) / 100).toFixed(1) + ' SEC' + (G.record && !G.replaying ? '   NEW BEST!' : G.own && !G.replaying ? '   ' + (opt.player || NAMES_OF[p.id]) + '\'S BEST!' : best ? '   BEST ' + best.toFixed(1) : '');
            const w = World.place, far = !!w && !!G.run && !G.replaying && w.k === G.run.key + '|' + G.run.name && w.t === G.run.t; $('worldly').hidden = !far; if (far) { $('worldly').textContent = 'NO. ' + w.no; const e = document.createElement('span'); e.textContent = ' OF ' + w.all; $('worldly').append(e); }
            $('hillname').textContent = G.race.c.name; $('end').classList.toggle('long', G.race.c.name.length > 12); $('level').hidden = k < 0; $('level').innerHTML = k < 0 ? '' : flakes(k + 1) + SKILLS[k].toUpperCase();
            rungs(); head($('whoface'), me()); $('nextface').hidden = !six() || !!G.net; if (six() && !G.net) head($('nextface'), G.coming || G.setup.near);
            $('nexthill').textContent = trial() ? 'TRY GAME ' + other().toUpperCase() : after().name;
        }
    }
    $('again').onclick = () => { if (G.ready) again(); }; $('next').onclick = () => { if (G.ready) next(); }; $('change').onclick = () => { if (G.ready) change(); }; $('mute').onclick = () => setMute(!opt.mute);
    $('home').onclick = () => { location.href = '../../'; }; $('dan').onclick = () => { if (performance.now() >= quiet) location.href = DAN; };
    $('gear').onclick = () => { if (G.race) togglePanel(panel.hidden); }; $('close').onclick = () => togglePanel(false);
    $('replay').onclick = () => { panel.hidden = true; G.paused = false; replay(); };
    $('restart').onclick = () => { panel.hidden = true; G.paused = false; begin('race', true); };
    $('other').onclick = () => { panel.hidden = true; G.paused = false; next(); };
    let put = false;        // it pauses at the touch: with a thumb held on the hill, no click comes from a second finger. The click that may follow must not undo it
    $('pause').onpointerdown = e => { put = !e.button && panel.hidden && G.mode === 'race' && !halted(); if (put) pause(true); };
    $('pause').onclick = e => { if (put && e.detail) { put = false; return; } put = false; if (panel.hidden) pause(!halted()); else togglePanel(false); };
    $('paused').onclick = e => { if (e.target === $('paused') && performance.now() >= quiet) pause(false); }; $('goon').onclick = () => pause(false); $('out').onclick = change;       // beside the menu is as good as RESUME
    $('over').onclick = () => { audio(); drop(); begin('race', true); G.tap = true; };        // the very same race from the top, off the line with an uppah
    $('cup').onclick = e => board(true, !e.detail); $('boardshut').onclick = e => board(false, !e.detail); $('boardback').onclick = () => turn(-1); $('boardon').onclick = () => turn(1);
    $('boardall').onclick = () => { page.all = true; list(); }; $('boardhere').onclick = () => { page.all = false; list(); };
    $('boardjoin').onclick = e => { if (!opt.player || World.refused === opt.player) { ask({}, !e.detail); return; } World.agree(opt.player); spread(); list(); }; $('boardleave').onclick = () => { World.agree(opt.player, false); spread(); list(); };
    $('boardeasy').onclick = () => { page.easy = true; list(); }; $('boardplain').onclick = () => { page.easy = false; list(); }; wall.onclick = e => { if (e.target === wall) board(false); };
    addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.corner, .row, .menu, #board, #skill, #lobby, #choose')) e.preventDefault(); });     // pressed, then slid off: it must not keep the Space bar
    addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && e.detail) b.blur(); });     // after a click on a button, Space is a hop again

    // ── play together ────────────────────────────────────────────────────────────────────────
    // Two or three in one room, each on a phone of their own. net.js passes on what has to be known and rules.js rides whoever is worked out elsewhere; here is what one sees of it: the button on
    // the first page, the waiting room, 3, 2, 1, and the end, where a place counts only when nobody can change it any more. G.net is such a race (net.js, start), G.lobby: the waiting room is open.
    // Without a relay there is no button, and nothing of all this ever happens
    const Net = window.SnowNet || { can: false }, COUNT = 3, LONGEST = 30, FASTEST = 40, PATIENCE = 12, ALONE = 10;       // seconds counted down; seconds that are caught up after a sleep; metres a second nobody can ever reach; seconds I wait at the finish for somebody who has gone silent; and until he has gone home
    // Everybody's board, the same on every phone (world.js). Only names go there that whoever plays under them has agreed to, and what stands here decides: each time something has changed here, the difference is sent
    const World = window.SnowWorld ? window.SnowWorld({ url: Net.can ? Net.board : '', get: store.get, set: store.set }) : { can: false, agreed: () => false };
    function spread() {
        if (!World.can || !six()) return; const all = []; S.LEVELS.forEach((h, i) => { for (const easy of [false, true]) { const key = h.id + (easy ? '-easy' : ''), s = signed(key), own = {}; for (const name of Object.keys(s)) if (s[name].id) own[name] = { t: s[name].t, id: s[name].id, n: Math.min(400, bellsOf(key, { name })) }; all.push({ key, hill: i + 1, easy, own }); } });
        World.sync(all, () => { if (!wall.hidden) list(); ui(); });
    }
    const hall = $('lobby'), three = $('three'), figure = $('count'), changesay = $('change').querySelector('span'), plainsay = changesay.innerHTML;
    const SENDING = !navigator.share ? 'COPY LINK' : matchMedia('(pointer: coarse)').matches ? 'TEXT A LINK' : 'SHARE LINK';       // on the button under the square code: how the way in gets to somebody who isn't here
    let poll = 0, drawn = '', listed = '', linked = '', copied = 0, lock = null, asking = false, invited = '', back = '', backTill = 0, company = 0;       // invited: the room of a link that nobody has tapped on yet; back: the one that was left last, and until when it is still meant; company: when somebody else was last seen in the room
    const twin = Net.can && window.BroadcastChannel ? new BroadcastChannel('snow-race') : null;       // to the other pages of this game in the same browser
    const row = document.createElement('div'); row.id = 'choose'; $('skill').before(row); row.append($('dan'), $('together'), $('skill'));       // they stand beside the three steps, over the first cards, where the hill is empty
    if (Net.can) {
        $('together').hidden = false;
        Net.on = kind => { if (kind === 'go') set_off(); else if (kind === 'room') peek(); };
        addEventListener('hashchange', come_in);
        addEventListener('pagehide', () => Net.close()); addEventListener('pageshow', e => { if (e.persisted && (G.net || G.lobby)) location.reload(); });       // closed for good: the others needn't wait. And if the browser had only put it aside, it comes in anew
        if (twin) twin.onmessage = e => { if (document.hidden && e.data === Net.room.code) { part(); if (G.race) begin('title'); else ui(); } };        // the same link opened once more on this phone: one seat is enough, and it is for the page one sees
    }
    const small = () => { const c = document.createElement('canvas'); c.width = c.height = 24; return c; };
    const dots = () => { const s = document.createElement('span'); s.className = 'dots'; s.append(...[0, 1, 2].map(() => document.createElement('i'))); return s; };
    const faces = PEOPLE.map(id => {
        const b = document.createElement('button'), c = small(); b.type = 'button'; b.setAttribute('aria-label', NAMES_OF[id]); b.append(c); $('faces').append(b);
        b.onclick = () => { audio(); opt.me = id; saveOpt(); Net.mine({ id }); peek(); };
        return { id, b, c };
    });
    const stairs = SKILLS.map((id, k) => {
        const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--up', k); b.innerHTML = flakes(k + 1); b.setAttribute('aria-label', id); $('lobbyskill').append(b);
        b.onclick = () => { audio(); opt.skill = id; kept = ''; saveOpt(); picked(); pling(k + 1); Net.mine({ skill: id }); peek(); };
        return { id, b };
    });
    // Into a room: the one of a link, or a new one. touched: by a button here. Whoever comes by a link hasn't touched anything yet, and without that there is no sound. He isn't in the room before he has: nobody is to race who has only put the phone down
    // If the room is open in another page here, that one is told first, and gets a moment to leave: its seat may be the last one
    const into = code => { if (code && twin) twin.postMessage(code); return Net.open(code, code && twin ? 300 : 0); };
    function enter(code, touched) {
        const shy = !touched && !(navigator.userActivation && navigator.userActivation.hasBeenActive); if (shy) Net.close();
        if (!six()) opt.game = 'six';
        G.early = false; panel.hidden = wall.hidden = true; unask(); drop();
        Net.mine({ id: PEOPLE.includes(opt.me) ? opt.me : 'ansel', skill: opt.skill, name: opt.player, at: 'lobby' });
        if (!code) Net.pick(G.race ? G.hill : clamp(store.get('level', 0) | 0, 0, S.LEVELS.length - 1));
        const name = shy ? code : into(code); if (!name) return;
        invited = shy ? code : '';
        try { history.replaceState(null, '', '#together=' + name); } catch (e) {}       // so that a page that is loaded again comes back into the same room
        $('tapin').hidden = !shy;
        clearInterval(poll); poll = setInterval(peek, 300); drawn = ''; G.lobby = true;
        if (G.race) begin('title'); else ui();
        quiet = touched ? performance.now() + 450 : 0;       // from now, for all this may have taken a while
        if (!shy && !opt.player) ask({});        // what are you called? Nobody has to say, and it is asked only once
    }
    function come_in() { const code = Net.can && Net.code(location.hash); if (code && code !== Net.room.code && code !== invited) enter(code); }
    // Out of the room. For ten minutes PLAY TOGETHER leads back into it: LEAVE may have been a mistake, and the others are still there
    function part() {
        const { code, state } = Net.room; back = state === 'full' || state === 'old' ? '' : code; backTill = Date.now() + 600000;
        Net.close(); clearInterval(poll); G.lobby = false; G.net = null; G.owed = false; invited = '';
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
    const lonely = () => !!G.net && G.mode === 'done' && performance.now() - company > ALONE * 1000;       // the others have gone home. Then AGAIN and NEXT go on without them. Not at once: whoever only loads his page anew is back in a moment
    function leave() {
        part(); drop(); audio();
        if (G.race) begin('title'); else ui();
        quiet = performance.now() + 450;
    }
    function wait_again() { audio(); drop(); Net.mine({ at: 'lobby' }); G.lobby = true; begin('title'); quiet = performance.now() + 450; }       // from the finish back into the waiting room
    const other_hill = d => { const n = S.LEVELS.length; Net.pick((Net.room.hill + d + n) % n); peek(); };
    // Somebody said GO, and everybody goes. A finger that is down already counts
    function set_off() {
        if (!Net.start) return; if (!G.race) { G.owed = true; return; }        // the hills aren't in yet
        const typed = asked_ && !asked_.row && called($('newname').value); if (typed) { if (World.can) World.agree(typed); opt.player = typed; saveOpt(); Net.mine({ name: typed }); }       // whoever was still typing: that much of it counts
        G.won = null; G.over = [];
        G.lobby = false; $('tapin').hidden = panel.hidden = wall.hidden = figure.hidden = true; unask(); G.tap = G.fresh = false; listed = '';
        begin('race', false, false, Net.start);
    }
    // 3, 2, 1. It gives back what is left of the time when it is over. What the others send in the meantime is kept by net.js until the race is handed to it
    function counted(dt) {
        const had = G.count, was = Math.ceil(had); G.count = Math.max(0, G.count - dt); const n = Math.ceil(G.count), show = (text, name) => { figure.hidden = false; figure.className = name; const b = document.createElement('b'); b.textContent = text; figure.replaceChildren(b); };
        if (n) { if (n !== was || figure.hidden) { show(n, ''); note(523, 0, 0.16, 0.12); } return 0; }
        show('GO!', 'go'); note(1047, 0, 0.4, 0.12); setTimeout(() => { if (!G.count) figure.hidden = true; }, 650);
        G.tap = G.held; Net.attach(G.race); return Math.max(1e-6, dt - had);
    }
    // The page was out of sight, and the race went on. Everything that was missed happens now, at once and without a sound; if that takes long, the rest in the next picture
    function catch_up() {
        const { ac, g, out } = snd, till = performance.now() + 300, m = G.race; yell.g = null; snd.ac = snd.g = snd.out = null;
        try { while (G.acc >= DT && G.race === m && performance.now() < till) { G.acc -= DT; tick(); stepPuffs(DT); } } finally { Object.assign(snd, { ac, g, out }); }
        G.shake = 0; G.jump = true; ui();
    }
    // The place of whoever is home, or 0 as long as somebody who is still out there may have been quicker: until his own phone has told of a moment after that, or of a place too far back
    const absent = (r, i) => { const race = G.race, q = race.far[i]; return !!r.gone && (!q || q.left || Net.ready() || race.tick * DT > race.player.done + PATIENCE); };       // gone may only mean asleep for a moment, and then he can still have been first. But once the next race can begin nobody waits for him, or this one would count for nobody
    function settled(me) {
        const race = G.race, r = me || race.player, till = r.done + 0.02, lent = i => race.unsure && i !== 1 && race.here[i];        // lent: the computer's rider, right after this phone was asleep
        if (lent(race.riders.indexOf(r))) return 0;
        const open = race.riders.some((o, i) => { if (o === r) return false; if (lent(i)) return true; if (o.done || absent(o, i)) return false; const q = race.here[i] ? null : race.far[i], t = (q ? q.last : race.tick) * DT; return t < till && t + (race.c.length - (q ? q.h.x : o.x)) / FASTEST < till; });
        return open ? 0 : race.order().find(o => o.r === r).place;
    }
    function placed() { // once a tick after my own finish. Somebody who was cut off may still turn up and have been quicker
        const p = settled(); if (!p || p === G.place) return;
        const first = !G.place; G.place = p; applaud(); if (first && !band('fanfare', p)) jingle(p); ui();
    }
    const CUP = '<svg viewBox="0 0 13 12" shape-rendering="crispEdges" aria-hidden="true"><path fill="#ffe100" d="M3 0h7v6H9v1H8v1H7v2h2v1h1v1H3v-1h1v-1h2V8H5V7H4V6H3zM0 1h2v1H1v2h1v1h1v1H1V5H0zM11 1h2v4h-1v1h-2V5h1V4h1V2h-1z"/></svg>';
    const wins = n => { const e = document.createElement('em'); e.className = 'wins'; e.innerHTML = CUP; e.append(String(n)); e.setAttribute('aria-label', n + (n === 1 ? ' win' : ' wins')); return e; };      // a small gold cup, and how many of these races somebody has won
    function result() { // all three, with their times as they come in, who has won, and how many of these races each has
        const set = G.net.races, rows = G.race.order().map(({ r }) => { const i = G.race.riders.indexOf(r), place = r.done ? settled(r) : 0; return { r, i, id: r.id, name: calls(i), done: r.done, gone: absent(r, i), place, wins: set.wins[i] + (place === 1 ? 1 : 0) }; }), key = JSON.stringify(rows.map(o => [o.id, o.name, o.done, o.gone, o.place])); if (key === listed) return; listed = key;
        const firsts = rows.filter(o => o.place === 1); G.won = firsts.map(o => o.i); if (firsts.length) Net.won(G.won); headline(set, rows, firsts);
        three.replaceChildren(...rows.map(o => {
            const li = document.createElement('li'), n = document.createElement('i'), c = small(), b = document.createElement('b'); if (o.r === G.race.player) li.className = 'me'; if (o.place) li.dataset.place = o.place;
            n.textContent = o.place || ''; head(c, o.id); b.textContent = o.name; let t = dots(); if (o.done || o.gone) { t = document.createElement('span'); t.textContent = o.done ? o.done.toFixed(2) : '-'; } t.classList.add('time'); li.append(n, c, b, t); if (set.of > 1) li.append(wins(o.wins)); return li;
        }));
    }
    // One line under your own place: who has won, and which of how many races it was. After the last one: who has won the most of them
    function headline(set, rows, firsts) {
        const mine = o => o.r === G.race.player, others = firsts.filter(o => !mine(o)).map(o => o.name).join(' & '), last = set.of > 1 && set.k === set.of && firsts.length > 0, most_ = Math.max(...rows.map(o => o.wins)), best = rows.filter(o => o.wins === most_), nth = set.of > 1 ? 'RACE ' + set.k + ' OF ' + set.of : '';
        const text = last ? (best.length > 1 ? 'IT IS A TIE! ' + most_ + ' OF ' + set.of + ' EACH' : (mine(best[0]) ? 'YOU WIN' : best[0].name + ' WINS') + ' THE CUP! ' + most_ + ' OF ' + set.of) : [others && others + (firsts.some(mine) ? ' WON TOO!' : ' WON!'), nth].filter(Boolean).join('  ');
        $('won').textContent = text; $('won').hidden = !text; $('won').classList.toggle('cup', last);
    }
    const PENCIL = '<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path fill="#ffe100" d="M6 0h1v1h1v1h1v1H8v1H7V3H6V2H5V1h1zM4 2h1v1h1v1h1v1H6v1H5v1H4v1H3V7H2V6H1V5h1V4h1V3h1z"/><path fill="#fff" d="M0 6h1v1h1v1h1v1H0z"/></svg>';
    // How many races: a touch goes on to the next number, and all begin at nought. While some of them are ridden it says which one comes next, and the first touch begins them anew
    // What was touched stands there at once, and the next touch goes on from it, even when the line is slow and it hasn't come back yet
    let wish = 0, wishTill = 0; const wished = () => wish && performance.now() < wishTill && Net.room.state === 'in' ? { of: wish, k: 0, w: [0, 0, 0], b: 0 } : Net.room.cup;
    const other_races = () => { const { of, k } = wished(), all = SnowNet.RACES, next = k ? of : all[(all.indexOf(of) + 1) % all.length]; if (Net.races(next)) { wish = next; wishTill = performance.now() + 1200; waiting_room(); } };
    function waiting_room() {
        const room = Net.room, ready = Net.ready(), taken = Net.taken(), mine = Net.mine({}), say = invited ? '' : { full: 'THIS RACE IS FULL', off: 'NO CONNECTION', old: 'PLEASE LOAD THE PAGE AGAIN' }[room.state] || '';
        const set = wished(), key = JSON.stringify([room, set, ready, taken, mine, copied, !!rig]); if (key === drawn || !rig) return; drawn = key;
        const people = room.people.length ? room.people : [{ id: mine, name: opt.player, skill: opt.skill, at: 'lobby', me: true }];
        if (room.link && room.link !== linked && window.SnowQR) { linked = room.link; window.SnowQR.draw($('qr'), linked, { dark: '#141a44' }); }
        $('seats').replaceChildren(...[0, 1, 2].map(k => {
            const li = document.createElement('li'), p = people[k], c = small(), b = document.createElement('b'); if (!p) { li.className = 'free'; b.textContent = 'WAITING'; li.append(b, dots()); return li; }
            head(c, p.id); b.textContent = p.name || (p.me ? 'YOUR NAME?' : NAMES_OF[p.id]); li.append(c, b); if (p.at === 'race') li.append(dots()); else li.insertAdjacentHTML('beforeend', flakes(SKILLS.indexOf(p.skill) + 1)); if (set.k && set.w[p.seat]) li.append(wins(set.w[p.seat]));
            if (p.me) { li.className = p.name ? 'me' : 'me ask'; const e = document.createElement('button'); e.type = 'button'; e.innerHTML = PENCIL; e.setAttribute('aria-label', p.name ? 'Your name: ' + p.name : 'What is your name?'); e.onclick = q => ask({}, !q.detail); li.append(e); }      // the whole of it is a button: touch yourself to say what you are called
            return li;
        }));
        for (const { id, b, c } of faces) { if (!b.dataset.drawn) { head(c, id); b.dataset.drawn = 1; } b.disabled = taken.includes(id); b.setAttribute('aria-pressed', String(id === mine)); }
        for (const { id, b } of stairs) b.setAttribute('aria-pressed', String(id === opt.skill));
        $('lobbyhill').textContent = S.LEVELS[room.hill].name; $('lobbygo').disabled = !ready; const going = set.k > 0 && set.k < set.of; $('racesno').textContent = going ? set.k + 1 + ' OF ' + set.of : set.of; $('racessay').textContent = going || set.of === 1 ? 'RACE' : 'RACES'; $('lobbyraces').classList.toggle('going', going); $('lobbyraces').disabled = room.state !== 'in' || people.some(p => p.at === 'race'); $('lobbyraces').setAttribute('aria-label', going ? 'Race ' + (set.k + 1) + ' of ' + set.of + '. Begin anew' : 'How many races? ' + set.of);
        $('sharesay').textContent = copied ? 'COPIED' : SENDING; $('scan').textContent = room.state === 'in' ? 'SCAN TO JOIN' : '...';
        $('lobbysay').hidden = !say; $('lobbywhy').textContent = say; if (say) $('tapin').hidden = true; if (say && !naming.hidden && room.state !== 'off') { unask(); ui(); }
    }
    function peek() { // three times a second while a room is open, and whenever something in it has changed
        if (!Net.can) return; const { state, code } = Net.room, home = !!G.net && G.mode === 'done';
        if (state === 'old' && Net.renew()) { location.reload(); return; }
        if (Net.room.people.some(p => !p.me && p.here)) company = performance.now();
        $('sign').hidden = !(G.net && code && (state === 'lost' || state === 'off'));
        if (G.lobby) waiting_room();
        $('again').disabled = $('next').disabled = home && !Net.ready() && !lonely(); if (home) result();
    }
    function together() { // ui() asks for it
        const net = !!G.net; hall.hidden = !G.lobby; three.hidden = !(net && G.mode === 'done'); if (three.hidden) $('won').hidden = true; if (!net) figure.hidden = true; for (const e of [hall, figure]) e.inert = !wall.hidden || !naming.hidden;
        $('choose').hidden = $('skill').hidden;
        $('paused').classList.toggle('net', net); $('end').classList.toggle('net', net); $('over').hidden = net; $('pausedsay').textContent = net ? 'STILL RACING!' : 'PAUSED'; $('outsay').textContent = net ? 'LEAVE' : 'MAIN MENU'; changesay.innerHTML = net ? 'LOBBY' : plainsay;
        peek(); stay();
    }
    // The screen stays on while somebody waits or races. Where that can't be had, it can't
    function stay() {
        const want = !!(G.net || G.lobby) && !document.hidden; if (!navigator.wakeLock || asking) return;
        if (!want && lock) { lock.release().catch(() => {}); lock = null; }
        if (want && !lock) { asking = true; navigator.wakeLock.request('screen').then(l => { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }).catch(() => {}).then(() => { asking = false; if (lock && !(G.net || G.lobby)) stay(); }); }
    }
    document.addEventListener('visibilitychange', () => { if (G.net || G.lobby) stay(); });
    for (const kind of ['click', 'pointerup']) addEventListener(kind, () => { if (G.net || G.lobby) stay(); }, true);       // some phones allow it only right after a touch, and whoever comes by a link hasn't touched anything yet
    // The way in for somebody who isn't here: the phone's own list of what it can send with. With words, for a bare link looks like nothing one should tap on. What is copied is the link alone, so that it can also be put into an address bar
    async function share() {
        audio(); const url = Net.room.link, name = NAMES_OF[Net.mine({})] || ''; if (!url) return;
        const text = `Race me! I'm ${name[0] + name.slice(1).toLowerCase()} in ${document.title}. Tap to join:`;
        if (navigator.share) { try { await navigator.share({ title: document.title, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(url); } catch (e) { const t = document.createElement('textarea'); t.value = url; hall.append(t); t.select(); try { document.execCommand('copy'); } catch (x) {} t.remove(); }
        copied++; peek(); setTimeout(() => { copied--; peek(); }, 1800);
    }
    $('together').onclick = () => { if (performance.now() < quiet) return; audio(); enter(Date.now() < backTill ? back : '', true); };
    $('share').onclick = share; $('hillback').onclick = () => { audio(); other_hill(-1); }; $('hillon').onclick = () => { audio(); other_hill(1); };
    $('lobbygo').onclick = () => { audio(); Net.go(Net.room.hill); }; $('lobbyout').onclick = leave; $('anyway').onclick = () => { leave(); quiet = 0; start(); };
    $('lobbyraces').onclick = () => { audio(); other_races(); };
    // Whoever comes by a link says first what he is called, and is only then in the room: so nobody starts while he is still typing
    $('tapin').onclick = () => { const join = () => { $('tapin').hidden = true; const code = invited; invited = ''; if (code) { Net.mine({ name: opt.player }); into(code); } quiet = performance.now() + 450; }; if (opt.player) { audio(); join(); } else ask({ then: join }); };

    // ── the loop: fixed 60 Hz ticks, drawn between them at whatever rate the screen has ──────
    let then = 0, clock = 0;
    function advance(dt) {
        G.t += dt;
        if (G.paused) return;
        if (G.count > 0 && !(dt = counted(dt))) return;
        G.wake = Math.max(0, (G.wake || 0) - dt); const k = (opt.slow && !G.net ? 0.5 : 1) * lerp(1, 0.2, smooth(G.wake / WAKE));      // only how soon the ticks come: the race is the same
        if (opt.slow && !G.net) G.slowed = true;
        G.shake = Math.max(0, (G.shake || 0) - dt); G.flash = Math.max(0, (G.flash || 0) - dt * 3.5);
        if (G.mode === 'done') { G.finishT += dt; buttons(); }
        G.acc += dt * k;
        if (G.net && G.acc > 0.5) { catch_up(); return; }
        while (G.acc >= DT) { G.acc -= DT; const m = G.race; tick(); stepPuffs(DT); if (G.race !== m) break; }
    }
    function sizeSound() {
        if (!snd.ac || !snd.g) return; muffled();
        const r = G.race.player, on = G.mode !== 'title' && !G.paused && !r.air, v = r.v || 0, left = dash.keep(r);
        snd.g.gain.setTargetAtTime(on ? clamp(v / 70, 0, 0.16) * (r.done ? 0.4 : 1) * left : 0, snd.ac.currentTime, on ? 0.05 : 0.012);
        snd.f.frequency.setTargetAtTime((r.ice ? 1400 : 460) + v * 60, snd.ac.currentTime, 0.05);
    }
    function frame(now) {
        const real = (now - then) / 1000 || 0, slept = (Date.now() - clock) / 1000, woke = !!G.net && slept > real + 1, dt = G.net ? clamp(woke ? slept : real, 0, G.mode === 'done' ? 120 : LONGEST) : Math.min(0.1, real); then = woke ? performance.now() : now; clock = Date.now();      // with others time is real time, also after a sleep, in which the clock of the page may have stood still, or after which the first picture still has the time from before it
        const t0 = performance.now();
        try { advance(dt); draw(clamp(G.acc / DT, 0, 1)); } catch (e) { if (!G.along) throw e; console.error(e); G.along = null; G.spots = G.spots.filter(o => !o.draw && !o.hop); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; } sizeSound(); if (G.mode === 'title') lineup();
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
        size: () => [W, H], relay() { G.lay = layout(G.race.c); G.spots = plant(G.race.c); G.jump = true; } };       // relay: after a test has changed the ground
    loadArt().then(() => { ui(); lineup(); come_in(); return PLACES && PLACES.load(); }).then(() => { // the first page can be touched as soon as the family is there; behind it no hill shows before all of it can
        if (location.search.indexOf('film') > 0) { const s = document.createElement('script'); s.src = 'film.js'; document.body.append(s); }
        const lv = /[?&]level=([1-6])/.exec(location.search); if (six()) G.hill = lv ? lv[1] - 1 : clamp(store.get('level', 0) | 0, 0, S.LEVELS.length - 1);
        resize(); pads(); if (G.early) { const finger = owner; G.early = false; go(); owner = finger; G.held = !!finger; G.tap = true; } else begin('title'); if (G.owed) { G.owed = false; set_off(); } requestAnimationFrame(t => { then = t; clock = Date.now(); frame(t); }); })
        .catch(() => { $('title').textContent = 'Could not load the riders. Run make_art.py and pack_riders.py, then reload.'; });
})();
