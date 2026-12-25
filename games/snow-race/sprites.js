// Riders as drawn sprites: every pose is its own whole picture, so an arm is never bent, stretched or
// squashed into place. This picks the picture and tips it to the slope. A rider with no sprites yet
// (the snowman) still goes through the bones in rig.js.
//
// The same four calls as the rig:
//   step(state, want, dt)   choose the picture
//   draw(id, state)         { c, ox, oy, top, fx, fy }
//   fresh(id), kick(state)
(function (root) {
    'use strict';
    const RIG = root.SnowRig, ART = root.SnowRiders, RAD = Math.PI / 180;
    const NATURAL = { uppah: 20, soar: 0, dive: -24 };      // which way the flying poses already point
    const TURN = 6;                                         // degrees: a tip has to be worth redrawing for
    const has = (id, pose) => !!(ART.frames[id] && ART.frames[id][pose]), drawn = id => has(id, 'slide');      // the snowman has only the two he is stuck in

    const fresh = id => ({ id, ride: Math.random() * 6, tilt: 0, air: false, pose: 'light', since: 9, frame: 'slide', held: 9, turn: 0, bones: Object.assign(RIG.fresh(), { id }) });

    // What he shows for each pose. since: how long he has been in it. The first name he has a drawing for wins.
    function pick(s, want) {
        const beat = (hz, a, b) => Math.floor(s.since * hz) % 2 ? b : a;
        switch (want.pose) {
        case 'heavy': return ['fast'];
        case 'uppah': case 'soar': case 'dive': case 'flop': case 'land': return [want.pose];
        case 'stuck': return [s.jolt > 0 || beat(2.2, 0, 1) ? 'stuck2' : 'stuck1', 'stuck1', 'flop'];       // packed in snowballs; every tap makes him wriggle
        case 'peek': return ['worry', 'tease', 'glance'];
        case 'cheer': return [beat(3.5, 'cheer1', 'cheer2'), 'cheer1'];
        case 'wave': { // looks first, then waves, and now and then points
            const k = (s.since - 0.22) % 2.4;
            if (s.since < 0.22) return ['glance'];
            return k < 1.5 ? [beat(6, 'wave1', 'wave2')] : k < 2 ? ['point', 'tease'] : ['tease', 'glance'];
        }
        default:
            if (want.paddle) return [beat(4, 'push1', 'push2'), beat(4, 'push1', 'slide2')];
            if (want.ouch) return ['land'];                 // eyes screwed shut
            return [s.keen ? 'slide' : 'slide2'];
        }
    }
    function step(s, want, dt) {
        s.since += dt; s.held += dt; s.ride += dt * (7 + (want.speed || 0));
        s.hat = want.hat || ''; s.jolt = Math.max(0, (s.jolt || 0) - dt);
        if (!drawn(s.id)) {
            s.stuck = want.pose === 'stuck' && has(s.id, 'stuck1');
            if (s.stuck) { s.frame = pick(s, want).find(p => has(s.id, p)); s.air = false; s.tilt = s.speed = 0; return s; }
        }
        s.bones.hat = s.hat;
        if (!drawn(s.id)) return RIG.step(s.bones, want.pose === 'peek' ? Object.assign({}, want, { pose: 'light' }) : want, dt);     // he never looks back
        if (want.pose !== s.pose) { s.pose = want.pose; s.since = 0; }
        s.air = want.pose === 'uppah' || want.pose === 'soar' || want.pose === 'dive';
        s.speed = want.speed || 0; s.wag = want.wag || 0;
        s.keen = s.speed > (s.keen ? 6.4 : 7.2);            // a grin once he is moving, a small smile when he isn't
        if (want.pose === 'stuck') s.tilt = 0; else s.tilt += ((want.tilt || 0) - s.tilt) * Math.min(1, dt * 16);
        const next = pick(s, want).find(p => has(s.id, p)) || 'slide';
        // a picture stays up long enough to be seen, except for what your finger does
        if (next !== s.frame && (s.held > 0.09 || s.air || s.frame in NATURAL || next === 'fast' || next === 'flop' || want.pose === 'stuck' || s.frame.startsWith('stuck'))) { s.frame = next; s.held = 0; }
        return s;
    }
    // The very first frame after a press is already the uppah.
    function kick(s) {
        if (!drawn(s.id)) return RIG.kick(s.bones);
        s.pose = 'uppah'; s.since = 0; s.frame = 'uppah'; s.held = 0; s.air = true;
    }

    function load(sheet, boxes) {
        const rig = RIG.load(sheet, boxes, Object.keys(RIG.RIDERS).filter(id => !drawn(id))), kit = {}, cache = new Map();
        let px = null, wide = 0;
        const ready = new Promise((ok, no) => {
            const im = new Image();
            im.onload = () => {
                const c = document.createElement('canvas'); c.width = wide = im.width; c.height = im.height;
                const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
                px = new Uint32Array(x.getImageData(0, 0, im.width, im.height).data.buffer);
                for (const id in ART.frames) kit[id] = ART.frames[id];
                ok();
            };
            im.onerror = no; im.src = ART.sheet;
        });
        // Twice as big with the corners rounded off, from what is next door (the old Scale2x rule). Turning
        // the big version and picking single pixels back out keeps lines whole and invents no colours.
        function twice(a, w, h) {
            const o = new Uint32Array(w * h * 4), W = w * 2;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const i = y * w + x, p = a[i], u = y ? a[i - w] : 0, d = y < h - 1 ? a[i + w] : 0, l = x ? a[i - 1] : 0, r = x < w - 1 ? a[i + 1] : 0, k = y * 2 * W + x * 2, odd = u !== d && l !== r;
                o[k] = odd && l === u ? l : p; o[k + 1] = odd && u === r ? r : p; o[k + W] = odd && l === d ? l : p; o[k + W + 1] = odd && d === r ? r : p;
            }
            return o;
        }
        function cutOut(f) {
            const [x0, y0, w, h] = f, a = new Uint32Array(w * h);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = px[(y0 + y) * wide + x0 + x]; a[y * w + x] = v >>> 24 > 127 ? v : 0; }
            return a;
        }
        // a pose, with a hat set on its head if he has one on
        const worn = {};
        function frameOf(id, pose, hat) {
            const key = id + pose + hat; if (worn[key]) return worn[key];
            const f = kit[id][pose], [, , w, h, ax, ay, , fx, fy, hx, hy, tilt, head] = f, a = cutOut(f), p = hat && ART.props[hat];
            if (!p || hx === undefined) return worn[key] = { a, w, h, ax, ay, fx, fy };
            const b = cutOut(p), M = 40, W = w + M * 2, H = h + M, o = new Uint32Array(W * H), k = head && p[6] ? p[6] / Math.abs(head) : 1, cs = Math.cos(tilt * RAD) * k, sn = Math.sin(tilt * RAD) * k;       // sized to his head
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[(y + M) * W + x + M] = a[y * w + x];
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                const u = (x - M - hx) * (head < 0 ? -1 : 1), v = y - M - hy, i = Math.round(u * cs - v * sn + p[4]), j = Math.round(u * sn + v * cs + p[5]);
                if (i >= 0 && j >= 0 && i < p[2] && j < p[3] && b[j * p[2] + i]) o[y * W + x] = b[j * p[2] + i];
            }
            return worn[key] = { a: o, w: W, h: H, ax: ax + M, ay: ay + M, fx: fx + M, fy: fy + M };
        }
        // the same for one who is still bones: the hat, tipped with his head, over the picture the rig made
        const HEAD = 24;                                    // how wide the snowman is under the brim
        let dressed = null;
        function dress(r, hat) {
            const p = ART.props[hat], [x0, y0, ang, side] = r.crown, key = 'tip' + hat + ang + side; let h = cache.get(key);
            if (!h) {
                const k = p[6] / HEAD, R = 44, b = cutOut(p), o = new Uint32Array(R * R * 4), cs = Math.cos(ang * RAD) * k, sn = Math.sin(ang * RAD) * k;
                for (let y = -R; y < R; y++) for (let x = -R; x < R; x++) {
                    const i = Math.round((x * cs - y * sn) * side + p[4]), j = Math.round(x * sn + y * cs + p[5]);
                    if (i >= 0 && j >= 0 && i < p[2] && j < p[3]) o[(y + R) * R * 2 + x + R] = b[j * p[2] + i];
                }
                h = document.createElement('canvas'); h.width = h.height = R * 2;
                const g = h.getContext('2d'), im = g.createImageData(R * 2, R * 2); new Uint32Array(im.data.buffer).set(o); g.putImageData(im, 0, 0);
                cache.set(key, h);
            }
            if (!dressed) { dressed = document.createElement('canvas'); dressed.width = r.c.width; dressed.height = r.c.height; }
            const g = dressed.getContext('2d'); g.clearRect(0, 0, dressed.width, dressed.height); g.drawImage(r.c, 0, 0); g.drawImage(h, x0 - 44, y0 - 44);
            return Object.assign({}, r, { c: dressed, top: Math.min(r.top, y0 - r.oy - 18) });
        }
        // something from the props, on a canvas of its own. big: twice the size, corners rounded off; or a number, for any size between
        function prop(name, big) {
            const key = 'prop' + name + (big === true ? 2 : big || 1), old = cache.get(key); if (old) return old;
            const p = ART.props && ART.props[name]; if (!p) return null;
            let a = cutOut(p), w = p[2], h = p[3], k = big === true ? 2 : big || 1;
            if (k === 2) { a = twice(a, w, h); w *= 2; h *= 2; }
            else if (k !== 1) { // four times as big, and single pixels picked back out of that
                const b = twice(twice(a, w, h), w * 2, h * 2), W = Math.round(w * k), H = Math.round(h * k), o = new Uint32Array(W * H);
                for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = b[Math.min(h * 4 - 1, (y + 0.5) * 4 / k | 0) * w * 4 + Math.min(w * 4 - 1, (x + 0.5) * 4 / k | 0)];
                a = o; w = W; h = H;
            }
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const g = c.getContext('2d'), im = g.createImageData(w, h); new Uint32Array(im.data.buffer).set(a); g.putImageData(im, 0, 0);
            const pic = { c, w, h, ax: Math.round(p[4] * k), ay: Math.round(p[5] * k) }; cache.set(key, pic);
            return pic;
        }
        function picture(id, pose, turn, hat) { // turn: degrees, up is +
            const key = id + pose + turn + (hat || ''), old = cache.get(key); if (old) return old;
            const f = frameOf(id, pose, hat || ''), { a, w, h, ax, ay, fx, fy } = f, cs = Math.cos(turn * RAD), sn = Math.sin(turn * RAD);
            let W = w, H = h, ox = ax, oy = ay, out = a;
            const spin = (x, y) => [(x - ax) * cs + (y - ay) * sn, -(x - ax) * sn + (y - ay) * cs];
            if (turn) {
                const big = f.big || (f.big = twice(twice(a, w, h), w * 2, h * 2)), at = [[0, 0], [w, 0], [0, h], [w, h]].map(p => spin(p[0], p[1]));
                const l = Math.floor(Math.min(...at.map(p => p[0]))) - 1, t = Math.floor(Math.min(...at.map(p => p[1]))) - 1;
                W = Math.ceil(Math.max(...at.map(p => p[0]))) + 1 - l; H = Math.ceil(Math.max(...at.map(p => p[1]))) + 1 - t; ox = -l; oy = -t;
                out = new Uint32Array(W * H);
                for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                    const u = x - ox, v = y - oy, i = Math.floor((u * cs - v * sn + ax + 0.5) * 4), j = Math.floor((u * sn + v * cs + ay + 0.5) * 4);
                    if (i >= 0 && j >= 0 && i < w * 4 && j < h * 4) out[y * W + x] = big[j * w * 4 + i];
                }
            }
            const c = document.createElement('canvas'); c.width = W; c.height = H;
            const g = c.getContext('2d'), im = g.createImageData(W, H); new Uint32Array(im.data.buffer).set(out); g.putImageData(im, 0, 0);
            let top = 0; while (top < out.length && !out[top]) top++;
            const e = spin(fx, fy), pic = { c, ox, oy, top: (top / W | 0) - oy, fx: Math.round(e[0]), fy: Math.round(e[1]) };
            cache.set(key, pic);
            return pic;
        }
        function draw(id, s) {
            if (!drawn(id)) { if (s.stuck) return picture(id, s.frame, 0); const r = rig.draw(id, s.bones); return s.hat && ART.props[s.hat] && r.crown ? dress(r, s.hat) : r; }
            if (!kit[id][s.frame]) s.frame = 'slide';
            const lean = kit[id][s.frame][6], want = s.frame.startsWith('stuck') ? 0 : s.air ? Math.max(-24, Math.min(24, s.tilt - NATURAL[s.frame])) || 0 : s.tilt + lean;
            if (s.shown !== s.frame || Math.abs(want - s.turn) > TURN * 0.75) { s.turn = Math.round(want / TURN) * TURN; s.shown = s.frame; }
            const p = picture(id, s.frame, s.turn, s.hat);
            // the snow is never quite smooth: he rides up and down by a pixel, sooner the faster he goes
            const bob = s.air || s.frame === 'flop' || s.frame.startsWith('stuck') ? 0 : s.frame.startsWith('cheer') ? (Math.sin(s.since * 11) > 0 ? 2 : 0) : s.speed > 2 && Math.sin(s.ride) > 0.25 ? 1 : 0;
            return bob ? { c: p.c, ox: p.ox, oy: p.oy + bob, top: p.top - bob, fx: p.fx, fy: p.fy - bob } : p;
        }
        // a little portrait: his face, at its own size. stuck: looking out of the snowman; hat: what he has on
        function face(id, n, stuck, hat) {
            const pose = stuck && has(id, 'stuck1') ? 'stuck1' : 'slide'; if (!has(id, pose)) return null;
            const f = frameOf(id, pose, pose === 'slide' ? hat || '' : ''), up = hat || pose !== 'slide' ? 8 : 4, x = Math.max(0, Math.min(f.w - n, f.fx - (n >> 1))), y = Math.max(0, Math.min(f.h - n, f.fy - (n >> 1) - up));
            return [picture(id, pose, 0, pose === 'slide' ? hat || '' : '').c, x, y];
        }
        const show = (id, poses, turn) => { const f = poses.find(q => has(id, q)); return f ? picture(id, f, turn || 0) : null; };      // one picture, for somebody who isn't racing, or is upside down
        return { draw, face, prop, show, ready };
    }
    root.SnowSprites = { load, step, fresh, kick };
})(typeof self !== 'undefined' ? self : this);
