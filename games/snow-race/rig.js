// A bone rig for the belly riders. It takes the one drawing we have of each rider, splits it into
// parts (head, pom-pom, body, scarf or hair) and moves each part with its bone: the spine bends
// along its length, the head tips at the neck, the scarf hangs off a chain. The drawing hides most
// of the arms, so those are left out of it and drawn here: shoulder, elbow, mitten. Nothing is ever
// scaled, so nobody can be flattened.
//
// It works the way you would by hand. The mockup's ink is peeled off each part, the part is turned
// at full size, voted down to game size in a few flat colours, tidied, and given a fresh one-pixel
// line. Eyes go on last, so they stay crisp at any angle. A head at the same angle is always the
// same picture, so nothing crawls.
//
// Two halves:
//   SnowRig.step(state, want, dt)    springs every joint toward a pose, so there are always
//                                    in-between frames and a little overshoot
//   SnowRig.load(sheet, boxes).draw(id, state)   the picture for a state
(function (root) {
    'use strict';
    const RAD = Math.PI / 180, GRID = 3.3;                  // mockup pixels per game pixel
    const W = 128, H = 112, OX = 62, OY = 76;               // picture size; OX, OY is the belly on the snow
    const S = 88, MID = 44;                                 // a stiff part's own square, joint in the middle

    // Outlines in each rider's own cut-out (make_art.py boxes), traced down the middle of the ink.
    // The first part a pixel falls in gets it; what is left over is body. gone: the drawing's own
    // arms, which are dropped. pal: [kind, colour]; k ink, c cloth, s skin, w white, h hair,
    // b boots, o wood. Joints: where each part turns; shoulders are [along, up] from the belly.
    // arm: upper, fore, wrist to mitten middle, then the half-widths at shoulder, elbow and wrist.
    // own: where a rider holds a pose differently from the table below.
    const RIDERS = {
        ansel: {
            snow: true, belly: [118, 119], lean: 13,
            pal: [['k', 21, 12, 32], ['c', 108, 12, 30], ['c', 172, 18, 36], ['c', 232, 42, 46], ['c', 255, 92, 72], ['h', 92, 32, 30], ['s', 255, 212, 170], ['s', 240, 170, 128],
                ['b', 44, 44, 62], ['b', 78, 80, 104], ['b', 142, 132, 134], ['b', 134, 94, 80], ['b', 98, 62, 56]],
            pom: [[118, 0], [180, 0], [178, 21], [165, 26], [152, 32], [142, 37], [133, 41], [120, 36]],
            head: [[133, 41], [142, 37], [178, 18], [232, 38], [232, 76], [219, 82], [217, 94], [211, 101], [204, 108], [196, 110.5], [182, 110], [174, 108], [166, 103], [160, 98], [153, 97], [149, 92], [146, 84], [141, 81], [133, 76]],
            tail: [[48, 20], [104, 20], [120, 44], [133, 48], [133, 73], [112, 71], [92, 62], [78, 54], [48, 58]],
            gone: [[114, 112], [114, 98], [119, 92], [127, 87], [134, 87], [144, 90], [152, 97], [176, 107], [256, 92], [256, 139], [150, 139], [136, 130], [122, 121]],
            legs: 66, neck: [158, 92], hat: [150, 36], ball: [148, 19], root: [132, 62], tip: [52, 42], shoulder: [12, -17], shoulderF: [44, -20], arm: [25, 20, 13, 12, 10, 9], mitt: [15.5, 11.5],
            face: [[186.5, 78.5, 5, 8, 'dot'], [205, 77, 4, 8, 'dot'], [192.5, 98, 13.5, 10, 'grin']],
        },
        papa: {
            belly: [108, 112], lean: 12,
            pal: [['k', 14, 14, 42], ['c', 4, 32, 108], ['c', 10, 62, 176], ['c', 30, 104, 236], ['c', 92, 158, 252], ['s', 252, 194, 144], ['s', 232, 158, 114], ['w', 250, 250, 252], ['w', 216, 204, 204],
                ['b', 34, 40, 62], ['b', 74, 76, 98], ['b', 72, 60, 64], ['b', 112, 94, 96], ['b', 160, 88, 62]],
            pom: [[104, 0], [156, 0], [153, 16], [145, 18], [133, 22], [124, 29], [118, 35], [106, 34]],
            head: [[117, 36], [124, 29], [133, 22], [153, 12], [198, 30], [198, 48], [206, 66], [200, 82], [190, 88], [184, 92], [178, 96], [172, 99], [160, 98.5], [152, 93], [145, 88], [140, 82], [133, 81], [128, 75], [116, 66]],
            tail: [[30, 18], [76, 18], [100, 40], [117, 46], [117, 62], [96, 60], [60, 46], [30, 44]],
            gone: [[110, 102], [110, 92], [116, 86], [124, 83], [134, 83], [143, 87], [151, 93], [160, 98], [180, 94], [208, 84], [229, 84], [229, 126], [150, 126], [137, 116], [124, 115], [114, 109]],
            legs: 50, neck: [136, 80], hat: [128, 33], ball: [130, 17], root: [116, 55], tip: [36, 30], shoulder: [12, -16], shoulderF: [40, -18], arm: [23, 18, 12, 11, 9.5, 8.5], mitt: [14.5, 11], own: { light: { hy: -11 } },
            face: [[164.5, 62, 3.5, 5, 'small'], [179.5, 61, 4.5, 5, 'small']], soft: [[148, 66], [170, 64], [184, 51], [194, 51], [194, 64], [184, 78], [150, 76]],
        },
        snowman: {
            belly: [118, 112], lean: 7,
            pal: [['k', 10, 30, 48], ['c', 2, 84, 104], ['c', 12, 136, 146], ['c', 52, 196, 192], ['c', 134, 214, 230], ['w', 250, 250, 255], ['w', 226, 228, 246], ['w', 176, 190, 242], ['w', 136, 160, 226],
                ['b', 84, 56, 44], ['b', 146, 106, 80], ['b', 216, 170, 116], ['o', 122, 62, 30], ['o', 158, 90, 40], ['o', 230, 146, 56], ['o', 216, 88, 18], ['o', 190, 58, 18]],
            pom: [[86, 0], [136, 0], [135, 19], [126, 22], [117, 29], [110, 37], [90, 38]],
            head: [[106, 42], [117, 29], [126, 22], [135, 16], [186, 20], [202, 40], [226, 54], [222, 72], [203, 80], [202, 90], [198, 99], [190, 108], [176, 113], [156, 112], [146, 110], [138, 106], [131, 100], [126, 92], [120, 84], [112, 80], [106, 75]],
            tail: [[0, 12], [50, 14], [78, 34], [94, 48], [106, 50], [106, 77], [98, 79], [78, 66], [56, 47], [0, 52]],
            gone: [[100, 92], [114, 92], [138, 102], [150, 97], [164, 98], [192, 102], [200, 94], [237, 84], [237, 128], [140, 128], [124, 118], [100, 107]],
            legs: 38, neck: [130, 88], hat: [112, 32], crown: [152, 50], ball: [112, 19], root: [108, 64], tip: [8, 32], shoulder: [-18, -15], shoulderF: [50, -12], arm: [24, 20, 0, 3.4, 3.2, 3], twig: true,
            own: { light: { near: -18, bend: 4, far: -10 }, uppah: { near: -24, bend: 30, far: 44, bendF: 20, reach: 26 }, soar: { far: -4 }, land: { reach: 14 }, flop: { near: -205, bend: 0, far: -176, bendF: 0, reach: 0, hy: -12 }, cheer: { far: -4, bendF: 46, reach: 6 }, wave: { near: -10, bend: 6, reach: 4 } },
            face: [[166.5, 68, 5.5, 7.5, 'dot'], [187.5, 63, 4, 4.5, 'peek']],
        },
        gigi: {
            snow: true, belly: [118, 122], lean: 13,
            pal: [['k', 26, 12, 42], ['c', 66, 34, 112], ['c', 104, 50, 156], ['c', 150, 82, 212], ['c', 186, 112, 236], ['c', 228, 142, 246], ['h', 62, 26, 22], ['h', 108, 50, 26], ['h', 168, 84, 40], ['h', 212, 118, 60], ['s', 250, 194, 144], ['s', 250, 216, 186],
                ['b', 34, 30, 60], ['b', 66, 58, 74], ['b', 130, 118, 144], ['b', 116, 86, 80]],
            pom: [[104, 0], [162, 0], [158, 22], [147, 27], [139, 34], [132, 42], [110, 42]],
            head: [[131, 46], [139, 34], [147, 27], [162, 18], [210, 26], [228, 52], [226, 74], [217, 82], [215, 94], [211, 102], [206, 107], [198, 111.5], [188, 111.5], [180, 108], [172, 103], [163, 97], [158, 91], [150, 89], [148, 87], [142, 83], [133, 79]],
            tail: [[18, 28], [90, 24], [116, 48], [133, 54], [133, 80], [100, 83], [60, 66], [18, 62]],
            gone: [[114, 115], [114, 101], [119, 95], [127, 90], [134, 90], [146, 90], [150, 89], [158, 91], [163, 97], [180, 108], [256, 94], [256, 142], [150, 142], [136, 133], [122, 124]],
            legs: 66, neck: [158, 94], hat: [146, 38], ball: [132, 21], root: [132, 68], tip: [28, 46], shoulder: [12, -17], shoulderF: [44, -20], arm: [25, 20, 13, 12, 10, 9], mitt: [15.5, 11.5],
            face: [[199.5, 85.5, 8, 10, 'lash'], [196.5, 102.5, 7, 5, 'smile']],
        },
    };
    // Eyes and mouths, drawn by hand at game size: k ink, w white, r red, s skin. A rider's face says where
    // each goes and how much of the drawing it covers.
    const FACES = {
        dot: { open: ['kw', 'kk', 'kk', 'kk'], happy: ['kkk', 'ksk'], shut: ['kkk'], ouch: ['kks', 'skk', 'kks'] },
        small: { open: ['kk', 'kk', 'kk'], happy: ['kkk', 'ksk'], shut: ['kkk'], ouch: ['kks', 'skk', 'kks'] },
        peek: { open: ['kk', 'kk'], happy: ['kk'], shut: ['kk'], ouch: ['.k', 'k.', '.k'] },
        lash: { open: ['kkkk', 'wwkk', 'wwkk', '.wkk'], happy: ['.kk.', 'k..k'], shut: ['kkkk', '..k.'], ouch: ['kk..', '..kk', 'kk..'] },
        grin: { open: ['kkkkk', 'krrrk', '.kkk.'] },
        smile: { open: ['k..', '.kk'] },
    };
    const INKS = { k: 1, s: 20, w: 21, r: 22 };             // the last three sit past the end of every rider's colours

    const inside = (poly, x, y) => {
        let hit = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xi, yi] = poly[i], [xj, yj] = poly[j];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
        }
        return hit;
    };
    const pack = c => (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0;

    // ── poses: joint angles in degrees, up is positive; offsets in mockup pixels ───────────────
    // near, far: the two upper arms, 0 is straight ahead, -180 back along his side.
    // bend, bendF: the elbows, which only fold one way. reach: how far the shoulders come forward.
    const JOINTS = ['tilt', 'pitch', 'chest', 'legs', 'kick', 'head', 'hx', 'hy', 'near', 'bend', 'far', 'bendF', 'reach', 'sink'];
    const POSES = {
        light: { pitch: 0, chest: 10, legs: 16, head: -6, hx: 0, hy: -8, near: -14, bend: 14, far: -8, bendF: 14, reach: 0, sink: 0 },          // head up, both arms ahead
        heavy: { pitch: 0, chest: -5, legs: -2, head: 19, hx: 16, hy: 21, near: -174, bend: 0, far: -174, bendF: 0, reach: 8, sink: 2 },       // chin on the snow, arms swept back
        uppah: { pitch: 0, chest: 30, legs: 44, head: -10, hx: -14, hy: -14, near: 4, bend: 50, far: 40, bendF: 40, reach: 30, sink: 0 },      // both arms thrown up
        soar: { pitch: 0, chest: 22, legs: 30, head: -6, hx: -8, hy: -14, near: -66, bend: 8, far: 4, bendF: 10, reach: 10, sink: 0 },         // arched, arms wide
        dive: { pitch: 0, chest: -2, legs: 4, head: 12, hx: 14, hy: 12, near: -176, bend: 0, far: -176, bendF: 0, reach: 8, sink: 0 },         // an arrow
        land: { pitch: 0, chest: 8, legs: 56, head: 4, hx: 2, hy: 2, near: -14, bend: 6, far: -8, bendF: 6, reach: 4, sink: 3 },               // folds at the belly, feet fly up
        flop: { pitch: -30, chest: 0, legs: 62, head: -14, hx: 8, hy: 2, near: 22, bend: 6, far: 34, bendF: 4, reach: 32, sink: 0 },           // face first, feet in the air
        cheer: { pitch: 0, chest: 26, legs: 24, head: 4, hx: -14, hy: -10, near: -30, bend: 20, far: 10, bendF: 66, reach: 24, sink: 0 },      // one arm up, propped on the other
        wave: { pitch: 0, chest: 20, legs: 20, head: -6, hx: -6, hy: -6, near: -174, bend: 0, far: 26, bendF: 42, reach: 20, sink: 0 },        // looks back and waves
    };
    // springs: [stiffness in Hz, damping]. Under 1 overshoots: loose head and legs, firm body.
    const FEEL = { tilt: [5, 0.9], pitch: [4.6, 0.7], chest: [4.6, 0.62], legs: [3.6, 0.45], kick: [9, 1], head: [5, 0.6], hx: [5.4, 0.7], hy: [5.4, 0.62], near: [4.6, 0.7], bend: [5, 0.8], far: [4.6, 0.7], bendF: [5, 0.8], reach: [5, 0.8], sink: [6, 0.8] };

    const fresh = () => {
        const s = { t: Math.random() * 3, v: {}, q: {}, tailA: [0, 0, 0, 0], tailV: [0, 0, 0, 0], pom: 0, pomV: 0, face: 'open', air: false, back: false, turn: 0 };
        for (const j of JOINTS) { s[j] = POSES.light[j] || 0; s.v[j] = 0; }
        return s;
    };
    // want: { pose, tilt, speed, fall, wag (0..1 how busy the legs are), paddle, ouch }
    function step(s, want, dt) {
        const P = POSES[want.pose] || POSES.light, sp = want.speed || 0;
        s.t += dt;
        const goal = { tilt: want.tilt || 0, kick: 0 }, own = s.id && RIDERS[s.id].own;
        for (const j in P) goal[j] = P[j];
        if (own && own[want.pose]) for (const j in own[want.pose]) goal[j] = own[want.pose][j];
        const beat = s.t * (want.paddle ? 9 : 15);
        goal.kick = Math.sin(beat) * 9 * (want.wag || 0);
        if (want.pose === 'soar') { goal.near += Math.sin(s.t * 13) * 10; goal.far -= Math.sin(s.t * 13) * 6; }
        if (want.pose === 'light') { goal.near += Math.sin(s.t * 7) * 4; goal.chest += Math.sin(s.t * 5) * 1.5; }
        if (want.pose === 'wave') goal.bendF += Math.sin(s.t * 13) * 22;
        if (want.pose === 'cheer') { goal.bend += Math.sin(s.t * 12) * 16; goal.bendF += Math.cos(s.t * 12) * 14; goal.hy += Math.sin(s.t * 12) * 4; }
        if (want.paddle) { goal.near = -66 + Math.sin(beat) * 46; goal.far = -40 - Math.sin(beat) * 40; goal.chest += Math.sin(beat) * 3; }
        // to look over his shoulder at whoever he is waiting for, he tucks his chin and turns at the bottom of the nod
        const back = want.pose === 'wave';
        if (back === s.back) s.turn = 0;
        else { goal.hy += 22; goal.head += 8; s.turn += dt; if (s.turn > 0.09) { s.back = back; s.turn = 0; } }
        // short steps keep the stiff springs steady at any frame rate
        const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
        for (const j of JOINTS) {
            const [hz, z] = FEEL[j], w = hz * 6.283;
            for (let i = 0; i < n; i++) { s.v[j] += (w * w * (goal[j] - s[j]) - 2 * z * w * s.v[j]) * h; s[j] += s.v[j] * h; }
        }
        // the scarf: a chain of four, blown back by the wind, each link late to follow the last
        const wind = Math.min(1, sp / 9), droop = (1 - wind) * -20 + (want.fall || 0);
        for (let i = 0; i < 4; i++) {
            const lead = i ? s.tailA[i - 1] : droop - s.tilt * 0.55, gust = Math.sin(s.t * (8 + sp * 0.9) - i * 1.25) * (6 + 9 * wind) * (0.4 + i * 0.28);
            s.tailV[i] += ((lead + gust - s.tailA[i]) * (260 - i * 38) - s.tailV[i] * (17 - i * 1.6)) * dt;
            s.tailA[i] += s.tailV[i] * dt;
        }
        // the pom-pom is late too, and wobbles when the head stops
        s.pomV += ((-(s.v.head + s.v.chest) * 0.05 + s.v.hy * 0.05 - s.pom) * 420 - s.pomV * 13) * dt;
        s.pom = Math.max(-28, Math.min(28, s.pom + s.pomV * dt));
        // blink now and then; screw the eyes up for a hard landing; smile with them for a cheer
        s.face = want.pose === 'flop' || want.ouch ? 'ouch' : want.pose === 'cheer' ? 'happy' : (s.t % 3.1) < 0.12 ? 'shut' : 'open';
        s.air = want.pose === 'soar' || want.pose === 'dive' || want.pose === 'uppah';
        return s;
    }

    function load(sheet, boxes, who) {
        const kit = {}, BODY = 1, POM = 2, HEAD = 3, TAIL = 4;
        for (const id of who || Object.keys(RIDERS)) kit[id] = cut(RIDERS[id], boxes[id]);

        // Take a drawing apart. Lists hold u, v, colour number: level, and measured from the belly.
        function cut(D, box) {
            const [bx, by, bw, bh] = box, N = bw * bh, col = new Uint8Array(N), part = new Uint8Array(N), kind = [''].concat(D.pal.map(c => c[0])), known = new Map();
            const all = k => kind.map((q, i) => q === k ? i : 0).filter(Boolean), cloth = all('c'), white = all('w'), wood = all('o');
            const cs = Math.cos(D.lean * RAD), sn = Math.sin(D.lean * RAD);
            const level = (x, y) => { const u = x - D.belly[0], v = y - D.belly[1]; return [u * cs + v * sn, -u * sn + v * cs]; };   // undo the slope he was drawn on
            const nearest = p => {
                const cr = p & 255, cg = p >> 8 & 255, cb = p >> 16 & 255;
                if (p >>> 24 < 128 || D.snow && cg >= cr && cb > cg + 16 && cb > 90) return 0;      // clear, or the mockup's own snow shadow
                if (cr * 0.3 + cg * 0.59 + cb * 0.11 <= 28) return 1;
                let best = 1e9, c = 1;
                D.pal.forEach((q, i) => { const d = 2 * (cr - q[1]) * (cr - q[1]) + 4 * (cg - q[2]) * (cg - q[2]) + 3 * (cb - q[3]) * (cb - q[3]); if (d < best) { best = d; c = i + 1; } });
                return c;
            };
            for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
                const p = sheet.px[(y + by) * sheet.w + x + bx];
                if (!known.has(p)) known.set(p, nearest(p));
                col[y * bw + x] = known.get(p);
            }
            // calm the speckle: each pixel takes the commonest colour around it
            const tally = new Uint8Array(32);
            for (let pass = 0; pass < 2; pass++) for (let y = 1, raw = col.slice(); y < bh - 1; y++) for (let x = 1; x < bw - 1; x++) {
                const i = y * bw + x; if (!raw[i] || pass && cloth.indexOf(raw[i]) < 0) continue;
                tally.fill(0); tally[raw[i]] = 2;
                let best = raw[i];
                for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const c = raw[i + dy * bw + dx]; if (c && ++tally[c] > tally[best]) best = c; }
                col[i] = best;
            }
            for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
                const i = y * bw + x; if (!col[i]) continue;
                const q = inside(D.pom, x + 0.5, y + 0.5) ? POM : inside(D.head, x + 0.5, y + 0.5) ? HEAD : inside(D.tail, x + 0.5, y + 0.5) ? TAIL : BODY;
                if (inside(D.gone, x + 0.5, y + 0.5)) {
                    // his own arms go. A twig drawn across the snowman's face leaves white behind.
                    if (q === BODY) continue;
                    if (D.twig && (col[i] === 1 || wood.indexOf(col[i]) >= 0 || kind[col[i]] === 'b')) col[i] = white[2];
                }
                if (D.soft && col[i] === 1 && inside(D.soft, x + 0.5, y + 0.5)) col[i] = kind.lastIndexOf('s');    // lines too fine for game size
                part[i] = q;
            }
            // peel the ink off the edge of every part; it gets a new line at game size
            for (let ring = 0; ring < 5; ring++) {
                const off = [];
                for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
                    const i = y * bw + x; if (col[i] !== 1 || !part[i]) continue;
                    if (x < 1 || y < 1 || x >= bw - 1 || y >= bh - 1 || part[i - 1] !== part[i] || part[i + 1] !== part[i] || part[i - bw] !== part[i] || part[i + bw] !== part[i]) off.push(i);
                }
                for (const i of off) part[i] = 0;
            }
            // glints: a skin-coloured speck on the hat is a highlight, and on the boots a wet shine
            const lists = [0, [], [], [], []], fill = [], skin = all('s')[0] || white[0], shine = all('b')[2];
            if (!D.twig) for (let y = 1; y < bh - 1; y++) for (let x = 1; x < bw - 1; x++) {
                const i = y * bw + x, k = kind[col[i]]; if (!part[i] || k !== 's' && k !== 'w') continue;
                if (part[i] === BODY) { col[i] = shine; continue; }
                if (part[i] !== HEAD) { col[i] = cloth[3]; continue; }
                let c = 0, m = 0;
                for (let v = -4; v < 5; v++) for (let u = -4; u < 5; u++) { const g = kind[col[i + v * bw + u]]; if (g === 'c') c++; else if (g) m++; }
                if (c > m) col[i] = cloth[3];
            }
            for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
                const i = y * bw + x, q = part[i]; if (!q) continue;
                let c = col[i];
                if (q === HEAD) for (const e of D.face) { const dx = (x + 0.5 - e[0]) / e[2], dy = (y + 0.5 - e[1]) / e[3]; if (dx * dx + dy * dy < 1.3) c = skin; }
                const [u, v] = level(x + 0.5, y + 0.5);
                if (q !== BODY || v < -1.5) lists[q].push(u, v, c);
            }
            // what the drawing never showed: his chest behind the head and arms
            const main = D.twig ? white[0] : cloth[2], low = D.twig ? white[2] : cloth[1];
            for (let v = -39; v < -2; v++) for (let u = -20; u <= 58; u++) {
                const x = (u - 19) / 39, y = (v + 19.5) / 20; if (x * x + y * y > 1) continue;
                fill.push(u + 0.5, v + 0.5, v > -11 - x * x * 6 ? low : main);
            }
            for (let u = D.legs - D.belly[0] + 6; u < 46; u++) for (let v = -9; v < -1; v++) fill.push(u + 0.5, v + 0.5, low);   // a flat belly to slide on
            const at = p => level(p[0], p[1]), neck = at(D.neck), hat = at(D.hat), ball = at(D.ball);
            const stiff = (list, j, m) => { // a part measured from its joint; m -1 is the mirror image
                const o = new Float32Array(list.length);
                for (let i = 0; i < list.length; i += 3) { o[i] = (list[i] - j[0]) * m; o[i + 1] = list[i + 1] - j[1]; o[i + 2] = list[i + 2]; }
                return { list: o, pics: new Map() };
            };
            const pal = new Uint32Array(23); D.pal.forEach((c, i) => { pal[i + 1] = pack(c.slice(1)); });
            pal[INKS.s] = pal[skin]; pal[INKS.w] = 0xffffffff; pal[INKS.r] = 0xff3434dc;
            const eyes = D.face.map(e => { const p = at(e); return [p[0] - neck[0], p[1] - neck[1], e[4]]; });
            return {
                D, pal, neck, hat: [hat[0] - neck[0], hat[1] - neck[1]], ball: [ball[0] - hat[0], ball[1] - hat[1]], crown: D.crown && at(D.crown).map((v, i) => v - neck[i]), root: at(D.root), tip: at(D.tip), knee: D.legs - D.belly[0],
                body: Float32Array.from(lists[BODY]), fill: Float32Array.from(fill), tail: Float32Array.from(lists[TAIL]),
                head: stiff(lists[HEAD], neck, 1), head2: stiff(lists[HEAD], neck, -1), pom: stiff(lists[POM], ball, 1), pom2: stiff(lists[POM], ball, -1),
                eyes, eyes2: eyes.map(e => [-e[0], e[1], e[2]]),
                ink: D.twig ? [wood[0], wood[1], wood[2]] : [cloth[1], cloth[2], cloth[3]], inkF: D.twig ? [wood[0], wood[1], wood[2]] : [cloth[0], cloth[1], cloth[2]], seam: cloth[0], seam2: cloth[1], cuff: cloth[3],
            };
        }

        // One layer at a time: pixels vote, the votes are counted, the layer is tidied and lined, then
        // it goes on the picture. ax, bx, ay, by: the part of it in use; the rest is always clear.
        const n = W * H, votes = new Uint8Array(n * 20), seen = new Uint8Array(n), lay = new Uint8Array(n), was = new Uint8Array(n), tag = new Uint16Array(n), pile = new Int32Array(n);
        let ax = 0, bx = 0, ay = 0, by = 0;
        const open = () => { ax = ay = 999; bx = by = 0; };
        const vote = (x, y, w, c) => {
            const i = y * w + x; if (seen[i] > 250) return;
            seen[i]++; votes[i * 20 + c]++;
            if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y;
        };
        // a cell takes its commonest colour, if enough of it is covered
        const settle = (w, full) => {
            for (let y = ay; y <= by; y++) for (let i = y * w + ax, e = y * w + bx; i <= e; i++) {
                if (!seen[i]) continue;
                let best = 0, top = 0;
                for (let c = 1, k = i * 20 + 1; c < 20; c++, k++) { if (votes[k] > top) { top = votes[k]; best = c; } votes[k] = 0; }
                if (seen[i] >= full) lay[i] = best;
                seen[i] = 0;
            }
        };
        // by hand you would leave no crumbs, no pinholes and no lone pixels
        const tidy = (w, crumb) => {
            let id = 0, b = 0;
            const grab = k => { if (lay[k] && !tag[k]) { tag[k] = id; pile[b++] = k; } };
            for (let y = ay; y <= by; y++) tag.fill(0, y * w + ax, y * w + bx + 1);
            for (let y = ay; y <= by; y++) for (let i = y * w + ax, e = y * w + bx; i <= e; i++) {
                if (!lay[i] || tag[i]) continue;
                id++; b = 0; grab(i);
                for (let a = 0; a < b; a++) { const j = pile[a]; grab(j - 1); grab(j + 1); grab(j - w); grab(j + w); }
                if (b < crumb) for (let a = 0; a < b; a++) lay[pile[a]] = 0;
            }
            for (let y = ay; y <= by; y++) for (let i = y * w + ax, e = y * w + bx; i <= e; i++) {
                const l = lay[i - 1], r = lay[i + 1], u = lay[i - w], d = lay[i + w], c = (l ? 1 : 0) + (r ? 1 : 0) + (u ? 1 : 0) + (d ? 1 : 0);
                if (!lay[i]) { if (c > 2) lay[i] = l && l === r ? l : u || d; } else if (c < 2) lay[i] = 0;
            }
            copy(w);
            for (let y = ay; y <= by; y++) for (let i = y * w + ax, e = y * w + bx; i <= e; i++) {
                const c = was[i]; if (!c) continue;
                const l = was[i - 1], r = was[i + 1], u = was[i - w], d = was[i + w];
                if (c === l || c === r || c === u || c === d) continue;
                lay[i] = l && (l === r || l === u || l === d) ? l : r && (r === u || r === d) ? r : u && u === d ? u : l || r || u || d || c;
            }
            line(w);
        };
        const copy = w => { for (let y = ay - 2; y <= by + 2; y++) for (let i = y * w + ax - 2, e = y * w + bx + 2; i <= e; i++) was[i] = lay[i]; };
        // the one-pixel line round the outside
        const line = w => {
            copy(w);
            ax--; bx++; ay--; by++;
            for (let y = ay; y <= by; y++) for (let i = y * w + ax, e = y * w + bx; i <= e; i++) if (!was[i] && (was[i - 1] || was[i + 1] || was[i - w] || was[i + w])) lay[i] = 1;
        };
        // lift the layer off as a little picture, x and y from (cx, cy), and leave it clear
        const lift = (w, pal, cx, cy) => {
            if (bx < ax) return { px: new Uint32Array(0), w: 0, h: 0, x: 0, y: 0 };
            const pw = bx - ax + 1, ph = by - ay + 1, px = new Uint32Array(pw * ph);
            for (let y = 0; y < ph; y++) for (let x = 0, i = (y + ay) * w + ax; x < pw; x++, i++) { px[y * pw + x] = pal[lay[i]]; lay[i] = 0; }
            return { px, w: pw, h: ph, x: ax - cx, y: ay - cy };
        };

        // A stiff part at an angle: drawn once, then kept.
        function pic(K, name, deg, face) {
            const part = K[name], key = (deg % 360 + 360) % 360 + (face || '');
            let p = part.pics.get(key); if (p) return p;
            const c = Math.cos(deg * RAD) / GRID, s = Math.sin(deg * RAD) / GRID, L = part.list, two = name.slice(-1) === '2' ? '2' : '';
            open();
            for (let i = 0; i < L.length; i += 3) vote(Math.floor(L[i] * c + L[i + 1] * s + 0.5) + MID, Math.floor(-L[i] * s + L[i + 1] * c + 0.5) + MID, S, L[i + 2]);
            settle(S, 5.4); tidy(S, 12);
            if (face) K['eyes' + two].forEach((e, k) => {
                const art = FACES[e[2]][face] || FACES[e[2]].open, w = art[0].length, flip = two || face === 'ouch' && k;
                const ex = Math.round(e[0] * c + e[1] * s - w / 2 + 0.5) + MID, ey = Math.round(-e[0] * s + e[1] * c - art.length / 2 + 0.5) + MID;
                art.forEach((row, j) => { for (let i = 0; i < w; i++) if (row[i] !== '.') lay[(ey + j) * S + ex + (flip ? w - 1 - i : i)] = INKS[row[i]]; });
            });
            p = lift(S, K.pal, MID, MID);
            part.pics.set(key, p);
            return p;
        }

        // A sleeve and mitten, or a twig, straight into the layer. x, y: the shoulder in the picture.
        // a, b: which way the upper arm and forearm point. Lit from above, whichever way it turns.
        let bd = 0, bt = 0, bu = 0, bv = 0;                 // the last bone measured: how far off it, how far along, which side
        const bone = (px, py, x0, y0, c, s, len) => { const dx = px - x0, dy = py - y0; bt = Math.max(0, Math.min(len, dx * c + dy * s)); bu = dx - c * bt; bv = dy - s * bt; bd = Math.sqrt(bu * bu + bv * bv); };
        function limb(K, x, y, a, b, tone) {
            const A = K.D.arm, g = 1 / GRID, twig = K.D.twig, mit = K.D.mitt || [0, 0], out = K.out;
            const ca = Math.cos(a * RAD), sa = -Math.sin(a * RAD), cb = Math.cos(b * RAD), sb = -Math.sin(b * RAD);
            const L1 = A[0] * g, L2 = A[1] * g, ex = x + ca * L1, ey = y + sa * L1, wx = ex + cb * L2, wy = ey + sb * L2, mx = wx + cb * A[2] * g, my = wy + sb * A[2] * g;
            const r0 = A[3] * g, r1 = A[4] * g, r2 = A[5] * g, rx = mit[0] * g, ry = mit[1] * g, far = Math.ceil(twig ? 17 * g : rx + 2);
            const [low, mid, top] = tone, lit = (px, py, r) => { const t = (px * 0.35 + py * 0.94) / r; return t < -0.42 ? top : t > 0.38 ? low : mid; };
            ax = Math.max(3, Math.floor(Math.min(x - r0, ex - r1, wx - far, mx - far))); bx = Math.min(W - 4, Math.ceil(Math.max(x + r0, ex + r1, wx + far, mx + far)));
            ay = Math.max(3, Math.floor(Math.min(y - r0, ey - r1, wy - far, my - far))); by = Math.min(H - 4, Math.ceil(Math.max(y + r0, ey + r1, wy + far, my + far)));
            const twigs = twig ? [[34, 13], [-2, 15], [-40, 12]].map(f => [Math.cos((b + f[0]) * RAD), -Math.sin((b + f[0]) * RAD), f[1] * g]) : [];
            for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) {
                const px = i + 0.5, py = j + 0.5, o = j * W + i;
                if (twig) {
                    bone(px, py, x, y, ca, sa, L1);
                    let d = bd, v = bv, r = r0;
                    bone(px, py, ex, ey, cb, sb, L2); if (bd < d) { d = bd; v = bv; r = r1; }
                    for (const f of twigs) { bone(px, py, wx, wy, f[0], f[1], f[2]); if (bd - 0.75 < d - r) { d = bd; v = bv; r = 0.75; } }
                    if (d <= r) lay[o] = v > 0.25 ? low : top;
                    continue;
                }
                // the mitten, with its thumb on the upper side
                const dx = px - mx, dy = py - my, al = dx * cb + dy * sb, sd = dx * sb - dy * cb, m = Math.sqrt(al * al / rx / rx + sd * sd / ry / ry);
                if (m <= 1) { lay[o] = lit(dx, dy, ry * 1.05); continue; }
                if (cb > -0.5 && Math.hypot(al + rx * 0.25, sd - ry * 0.98) <= 1.6) { lay[o] = mid; continue; }
                bone(px, py, ex, ey, cb, sb, L2);
                const rf = r1 + (r2 - r1) * bt / L2, fd = bd;
                if (fd <= rf) { lay[o] = m * ry < ry + 1 ? 1 : bt > L2 - 3.2 ? K.cuff : lit(bu, bv, rf); continue; }
                bone(px, py, x, y, ca, sa, L1);
                const ru = r0 + (r1 - r0) * bt / L1;
                if (bd <= ru) lay[o] = fd <= rf + 0.8 ? K.seam : Math.abs(bt - L1 * 0.45) < 0.5 ? low : lit(bu, bv, ru);
            }
            line(W);
            // on to the picture, with a softer line where the sleeve joins the coat
            for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) {
                const o = j * W + i; let c = lay[o]; if (!c) continue;
                lay[o] = 0;
                if (c === 1 && !twig && out[o]) { const dx = i + 0.5 - x, dy = j + 0.5 - y; if (dx * ca + dy * sa < 0.5 && dx * dx + dy * dy < (r0 + 2) * (r0 + 2)) c = K.seam; }
                out[o] = K.pal[c];
            }
        }

        // The spine: walk out from the belly both ways, turning as we go. x, y, a: in mockup pixels;
        // px, py, c, s: the same in the picture, once he is pitched about his chest and tilted.
        const Z = 150, LONG = Z * 2, PIV = 34;
        const ramp = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
        function spine(K, pitch, tilt, chest, legs) {
            const key = pitch + ' ' + tilt + ' ' + chest + ' ' + legs;
            if (K.spine && K.spine.key === key) return K.spine;
            const p = K.spine || (K.spine = { x: new Float64Array(LONG), y: new Float64Array(LONG), a: new Float64Array(LONG), px: new Float64Array(LONG), py: new Float64Array(LONG), c: new Float64Array(LONG), s: new Float64Array(LONG) });
            p.key = key;
            const turn = u => u > 0 ? chest * ramp(u, -5, 62) : -legs * (0.3 * ramp(-u, 0, 50) + 0.7 * ramp(-u, -K.knee - 14, -K.knee + 14));
            for (let i = 1; i < Z; i++) for (let d = 1; d > -2; d -= 2) {
                const a = turn(d * i) * RAD, k = Z + d * i;
                p.a[k] = a; p.x[k] = p.x[k - d] + Math.cos(a) * d; p.y[k] = p.y[k - d] - Math.sin(a) * d;
            }
            const lean = (tilt + pitch) * RAD, ct = Math.cos(tilt * RAD), st = Math.sin(tilt * RAD), lx = PIV - PIV * Math.cos(pitch * RAD), ly = PIV * Math.sin(pitch * RAD);
            p.lx = lx; p.ly = ly; p.cp = Math.cos(pitch * RAD); p.sp = Math.sin(pitch * RAD);
            p.cl = Math.cos(lean) / GRID; p.sl = Math.sin(lean) / GRID; p.dx = (lx * ct + ly * st) / GRID + OX; p.dy = (-lx * st + ly * ct) / GRID + OY;
            for (let k = 0; k < LONG; k++) {
                p.px[k] = p.x[k] * p.cl + p.y[k] * p.sl + p.dx; p.py[k] = -p.x[k] * p.sl + p.y[k] * p.cl + p.dy;
                p.c[k] = Math.cos(p.a[k] + lean) / GRID; p.s[k] = Math.sin(p.a[k] + lean) / GRID;
            }
            return p;
        }
        const rung = u => Math.max(1, Math.min(LONG - 1, Math.round(u) + Z));

        // One picture per rider, redrawn in place.
        function draw(id, s) {
            const K = kit[id], D = K.D, Q = s.q || (s.q = {}); s.id = id;
            if (!K.c) { K.c = document.createElement('canvas'); K.c.width = W; K.c.height = H; K.x = K.c.getContext('2d'); K.im = K.x.createImageData(W, H); K.out = new Uint32Array(K.im.data.buffer); }
            const out = K.out; out.fill(0);
            // angles move in small steps, and a step has to be earned, so edges don't flicker
            const q = (name, v, k) => { let g = Q[name]; if (g === undefined || Math.abs(v - g) > k * 0.7) g = Q[name] = Math.round(v / k) * k; return g; };
            const pitch = q('pitch', s.pitch, 3), tilt = q('tilt', s.tilt, 3), chest = q('chest', s.chest, 3), legs = q('legs', s.legs + s.kick, 4), lean = tilt + pitch, sink = Math.round(s.sink);
            const P = spine(K, pitch, tilt, chest, legs);
            const X = (x, y) => x * P.cl + y * P.sl + P.dx, Y = (x, y) => -x * P.sl + y * P.cl + P.dy;
            const joint = (p, dx, dy) => { const k = rung(p[0]), f = p[0] - k + Z, a = P.a[k], c = Math.cos(a), sn = Math.sin(a); return [P.x[k] + f * c + p[1] * sn + dx, P.y[k] - f * sn + p[1] * c + dy, a / RAD]; };
            const stamp = (p, x, y) => {
                const w = p.w, px = p.px, X0 = x + p.x, Y0 = y + p.y + sink;
                for (let j = Math.max(0, -Y0), je = Math.min(p.h, H - Y0); j < je; j++) for (let i = Math.max(0, -X0), ie = Math.min(w, W - X0), o = (Y0 + j) * W + X0; i < ie; i++) if (px[j * w + i]) out[o + i] = px[j * w + i];
            };
            const plot = (x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x > 2 && y > 2 && x < W - 3 && y < H - 3) vote(x, y, W, c); };
            const bent = list => { for (let i = 0; i < list.length; i += 3) { const u = list[i], v = list[i + 1], k = rung(u), f = u - k + Z; plot(P.px[k] + f * P.c[k] + v * P.s[k], P.py[k] - f * P.s[k] + v * P.c[k], list[i + 2]); } };
            // an arm: on the snow the elbow folds, rather than the mitten going under
            const arm = (name, at, swing, fold, tone) => {
                const j = joint(at, s.reach, 0), A = D.arm, a = q(name, swing + j[2], 5);
                let b = q(name + 'b', Math.max(0, fold), 5), y = j[1];
                if (!s.air) {
                    const g = (x, v) => -x * P.sp + v * P.cp + P.ly, w = a * RAD, ex = j[0] + A[0] * Math.cos(w), hand = A[1] + A[2], deep = (D.mitt ? D.mitt[1] : 8) - 5;
                    y -= Math.max(0, Math.min(12, Math.max(g(ex, y - A[0] * Math.sin(w)) + A[4] - 7, g(j[0], y) + A[3])));
                    while (b < 150 && g(ex + hand * Math.cos(w + b * RAD), y - A[0] * Math.sin(w) - hand * Math.sin(w + b * RAD)) + deep > 0) b += 5;
                }
                limb(K, X(j[0], y), Y(j[0], y) + sink, a + lean, a + b + lean, tone);
            };

            if (s.far > -130) arm('far', D.shoulderF, s.far, s.bendF, K.inkF);     // swept back, it is behind him

            // scarf or hair, laid along the chain; the same four angles are the same picture
            const root = joint(K.root, s.hx * 0.4, s.hy * 0.5), t = [0, 1, 2, 3].map(i => q('tail' + i, s.tailA[i], 4)), tk = lean + ' ' + t.join(' ');
            if (K.tailKey !== tk) {
                K.tailKey = tk;
                const tx = K.tip[0] - K.root[0], ty = K.tip[1] - K.root[1], len = Math.hypot(tx, ty), ux = tx / len, uy = ty / len, seg = len / 4, px = [0], py = [0], pa = [];
                for (let i = 0; i < 4; i++) { const c = Math.cos(t[i] * RAD), sn = Math.sin(t[i] * RAD), ex = ux * c - uy * sn, ey = ux * sn + uy * c; pa.push([ex, ey]); px.push(px[i] + ex * seg); py.push(py[i] + ey * seg); }
                open();
                for (let i = 0; i < K.tail.length; i += 3) {
                    const u = K.tail[i] - K.root[0], v = K.tail[i + 1] - K.root[1], along = u * ux + v * uy, side = -u * uy + v * ux;
                    const g = Math.max(0, Math.min(3, Math.floor(along / seg))), f = along - g * seg, d = pa[g];
                    // ease the turn between links so the cloth doesn't crack
                    const m = g < 3 ? Math.max(0, f / seg - 0.5) : 0, e = g < 3 ? pa[g + 1] : d, nx = -(d[1] * (1 - m) + e[1] * m), ny = d[0] * (1 - m) + e[0] * m;
                    const x = px[g] + d[0] * f + nx * side, y = py[g] + d[1] * f + ny * side;
                    plot(x * P.cl + y * P.sl + W / 2 + 0.5, -x * P.sl + y * P.cl + H / 2 + 0.5, K.tail[i + 2]);
                }
                settle(W, 4); tidy(W, 14);
                K.tailPic = lift(W, K.pal, W / 2, H / 2);
            }
            stamp(K.tailPic, Math.floor(X(root[0], root[1])), Math.floor(Y(root[0], root[1])));

            // his body, with a collar up to wherever the head is, so no sky shows at the neck
            const two = s.back ? '2' : '', B = joint(K.neck, s.hx, s.hy), N = joint(K.neck, 0, 0), hx = Math.floor(X(B[0], B[1])), hy = Math.floor(Y(B[0], B[1]));
            const nx = Math.floor(X(N[0], N[1])), ny = Math.floor(Y(N[0], N[1])) + 2, cy = Math.min(ny, hy + 1), bk = P.key + ' ' + hx + ' ' + cy;
            if (K.bodyKey !== bk) {
                K.bodyKey = bk;
                open(); bent(K.fill); settle(W, 4); bent(K.body); settle(W, 4);
                for (let k = 0; k < 5; k++) for (let y = -5; y < 6; y++) for (let x = -7; x < 6; x++) {
                    const i = Math.round(ny + (cy - ny) * k / 4 + y) * W + Math.round(nx + (hx - nx) * k / 4 + x);
                    if (x * x / 42 + y * y / 26 < 1 && !lay[i]) { lay[i] = K.seam2; ay = Math.min(ay, i / W | 0); }
                }
                tidy(W, 14);
                K.bodyPic = lift(W, K.pal, 0, 0);
            }
            stamp(K.bodyPic, 0, 0);

            const back = s.near < -120 || s.pitch < -2;     // the head goes over the near arm
            if (back) arm('near', D.shoulder, s.near, s.bend, K.ink);
            const ha = q('head', s.back ? lean - s.head - 4 : s.head + B[2] + lean, 4), hr = (ha - lean) * RAD, hc = Math.cos(hr), hs = Math.sin(hr);
            // the pom-pom swings about the top of the hat, but hardly rolls: it is a ball
            const side = s.back ? -1 : 1, hu = side * K.hat[0], hv = K.hat[1], sit = 1 - Math.min(0.4, Math.abs(ha) * 0.009), bu = side * K.ball[0] * sit, bv = K.ball[1] * sit, pr = hr + s.pom * RAD, pc = Math.cos(pr), ps = Math.sin(pr);
            const bx = B[0] + hu * hc + hv * hs + bu * pc + bv * ps, by = B[1] - hu * hs + hv * hc - bu * ps + bv * pc;
            if (!s.hat) stamp(pic(K, 'pom' + two, q('pom', ha * 0.3, 6)), Math.floor(X(bx, by)), Math.floor(Y(bx, by)));       // under another hat it is squashed flat
            stamp(pic(K, 'head' + two, ha, s.face || 'open'), hx, hy);
            if (!back) arm('near', D.shoulder, s.near, s.bend, K.ink);

            let top = 0; while (top < n && !out[top]) top++;
            K.x.putImageData(K.im, 0, 0);
            // where the face is, for snow
            const e = K['eyes' + two][0], u = e[0] + side * 4, v = e[1] + 10, fx = B[0] + u * hc + v * hs, fy = B[1] - u * hs + v * hc;
            const w = K.crown || [0, 0], wx = B[0] + side * w[0] * hc + w[1] * hs, wy = B[1] - side * w[0] * hs + w[1] * hc;
            return { c: K.c, ox: OX, oy: OY, crown: [Math.floor(X(wx, wy)), Math.floor(Y(wx, wy)) + sink, ha, side], top: (top / W | 0) - OY, fx: Math.round(X(fx, fy)) - OX, fy: Math.round(Y(fx, fy)) - OY + sink };
        }
        return { draw, W, H, OX, OY };
    }
    // Most of the way into the uppah pose at once, so the very first frame after a press shows it.
    function kick(s) {
        const P = Object.assign({}, POSES.uppah, s.id && RIDERS[s.id].own && RIDERS[s.id].own.uppah);
        for (const j in P) s[j] += (P[j] - s[j]) * 0.55;
    }
    root.SnowRig = { load, step, fresh, kick, POSES, RIDERS };
})(typeof self !== 'undefined' ? self : this);
