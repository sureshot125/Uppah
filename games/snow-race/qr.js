// The QR code in the waiting room: one phone shows it, the others point their camera at it.
//
//   SnowQR.make(text)               -> { n, on(x, y), version, mask }: n squares each way, on: is this one dark? Without the light edge.
//                                      null if the text is over 213 bytes
//   SnowQR.draw(canvas, text, o)    paints it, light edge and all, and sets the canvas's width and height. Gives back what make gave
//       o: dark, light (colours), quiet (the light edge, in squares: 4 or more), scale (canvas pixels to a square, whole)
//
// How big it is on the page is up to the page. Dark on light, never the other way round: some cameras can't read that.
// Any text as bytes, versions 1 to 10 (21 to 57 squares), error correction M: about a seventh of it may be dirty or in glare.
// A "word" is eight bits, as in the standard, ISO/IEC 18004.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SnowQR = api;
})(typeof self !== 'undefined' ? self : this, () => {
    'use strict';
    // For each version: correction words to a block, and how many blocks. All other sizes follow from the drawing
    const BLOCKS = [[10, 1], [16, 1], [26, 1], [18, 2], [24, 2], [16, 4], [18, 4], [22, 4], [22, 5], [26, 5]];
    // One of eight masks is laid over the message, so that it has no large plain patches in it: where it is 0, dark and light change places
    const cover = (mask, x, y) => [
        (x + y) % 2, y % 2, x % 3, (x + y) % 3, ((x / 3 | 0) + (y / 2 | 0)) % 2,
        x * y % 2 + x * y % 3, (x * y % 2 + x * y % 3) % 2, ((x + y) % 2 + x * y % 3) % 2,
    ][mask];

    // Multiplying without carrying, folded back into a byte with 0x11d
    function times(a, b) {
        let r = 0;
        for (; b; b >>= 1) { if (b & 1) r ^= a; a = a << 1 ^ (a & 128 ? 0x11d : 0); }
        return r;
    }
    // The correction words of a block: what is left when it is divided by (x - 1)(x - 2)(x - 4)...
    function correct(data, count) {
        let by = [1];
        for (let i = 0, r = 1; i < count; i++, r = times(r, 2)) by = [...by, 0].map((v, j) => v ^ (j ? times(by[j - 1], r) : 0));
        const left = [...data, ...Array(count).fill(0)];
        for (let i = 0; i < data.length; i++) { const f = left[i]; if (f) by.forEach((v, j) => { left[i + j] ^= times(v, f); }); }
        return left.slice(data.length);
    }
    // The number of the mask or the version, with check bits of its own behind it
    function checked(value, extra, by) {
        let left = value << extra;
        for (let i = 31 - Math.clz32(left); i >= extra; i--) if (left >> i & 1) left ^= by << i - extra;
        return value << extra | left;
    }

    // All that is there whatever the message: eyes, dotted lines, version. fixed: the squares the message has to go round
    function frame(version) {
        const n = 17 + 4 * version, on = new Uint8Array(n * n), fixed = new Uint8Array(n * n);
        const put = (x, y, v) => { if (x >= 0 && y >= 0 && x < n && y < n) { on[y * n + x] = v; fixed[y * n + x] = 1; } };
        for (let i = 0; i < n; i++) { put(i, 6, i % 2 === 0); put(6, i, i % 2 === 0); }
        const eye = (cx, cy, r) => {        // rings round the middle. 4: a big one with its light edge
            for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.max(x, -x, y, -y); put(cx + x, cy + y, r === 4 ? d !== 2 && d !== 4 : d !== 1); }
        };
        eye(3, 3, 4); eye(n - 4, 3, 4); eye(3, n - 4, 4);
        const last = n - 7, at = version < 2 ? [] : version < 7 ? [6, last] : [6, (6 + last) / 2, last];
        for (const y of at) for (const x of at) if (x === y ? x > 6 : x + y !== 6 + last) eye(x, y, 2);      // not on the big ones
        format(put, n, 0);                  // to keep the room free: the real bits come with the mask
        if (version > 6) {
            const bits = checked(version, 12, 0x1f25);
            for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, b = i / 3 | 0; put(a, b, bits >> i & 1); put(b, a, bits >> i & 1); }
        }
        return { n, on, fixed, words: fixed.reduce((sum, f) => sum + 1 - f, 0) >> 3 };
    }
    // Error correction M (00) and the mask, written twice. And the square that is always dark
    function format(put, n, mask) {
        const bits = checked(mask, 10, 0x537) ^ 0x5412;
        for (let i = 0; i < 15; i++) {
            const v = bits >> i & 1;
            if (i < 8) { put(8, i < 6 ? i : i + 1, v); put(n - 1 - i, 8, v); }
            else { put(i === 8 ? 7 : 14 - i, 8, v); put(8, n - 15 + i, v); }
        }
        put(8, n - 8, 1);
    }

    // How hard it would be to read: the standard's four rules
    function score(on, n) {
        let sum = 0, dark = 0;
        const line = at => {
            let run = 0, was = -1, seen = 0;
            for (let i = -4; i < n + 4; i++) {
                const inside = i >= 0 && i < n, v = inside ? at(i) : 0;
                run = v === was && inside ? run + 1 : 1; was = inside ? v : -1;
                if (run === 5) sum += 3; else if (run > 5) sum++;       // five or more alike in a row
                // what looks like an eye: 1011101 with four light ones before or behind it, and the edge round the code is light
                seen = seen << 1 & 0x7fff | v;
                if ((seen >> 4 & 0x7f) === 0x5d && ((seen & 15) === 0 || seen >> 11 === 0)) sum += 40;
            }
        };
        for (let a = 0; a < n; a++) { line(i => on[a * n + i]); line(i => on[i * n + a]); }
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            const k = y * n + x, v = on[k]; dark += v;
            if (x && y && v === on[k - 1] && v === on[k - n] && v === on[k - n - 1]) sum += 3;    // two by two alike
        }
        return sum + 10 * (Math.abs(dark * 20 / (n * n) - 10) | 0);      // for every 5% away from half dark
    }

    // only: a mask to use whatever it scores, for the checks
    function make(text, only) {
        const bytes = new TextEncoder().encode(String(text));
        let version = 0, f, room, extra, count;
        do {
            if (++version > 10) return null;
            f = frame(version); [extra, count] = BLOCKS[version - 1]; room = f.words - extra * count;
        } while (bytes.length > room - (version < 10 ? 2 : 3));
        const { n, fixed } = f;

        // "Bytes follow" (4), how many, the bytes, a nought, then two fillers in turn. In half words, for it starts with one
        const half = [4, ...(version < 10 ? [] : [0, 0]), bytes.length >> 4, bytes.length & 15], data = [];
        for (const b of bytes) half.push(b >> 4, b & 15);
        half.push(0);
        for (let i = 0; i < half.length; i += 2) data.push(half[i] << 4 | half[i + 1]);
        for (let v = 0xec; data.length < room; v ^= 0xec ^ 0x11) data.push(v);

        // Cut into blocks, the last ones a word longer if need be, and dealt out like cards
        const blocks = [], all = [];
        for (let left = count; left; left--) blocks.push(data.splice(0, data.length / left | 0));
        const deal = from => { for (let i = 0; i < 99; i++) for (const b of from) if (i < b.length) all.push(b[i]); };
        deal(blocks); deal(blocks.map(b => correct(b, extra)));

        // Two columns at a time from the right, up and down in turn, round what is fixed
        const plain = f.on.slice();
        let k = 0, up = true;
        for (let right = n - 1; right > 0; right -= 2, up = !up) {
            if (right === 6) right--;       // the dotted line's own column
            for (let i = 0; i < n; i++) for (const x of [right, right - 1]) {
                const at = (up ? n - 1 - i : i) * n + x;
                if (!fixed[at]) { plain[at] = all[k >> 3] >> 7 - (k & 7) & 1; k++; }
            }
        }

        let best = null, least = Infinity, mask = 0;
        for (let m = 0; m < 8; m++) {
            if (only !== undefined && only !== m) continue;
            const on = plain.map((v, i) => fixed[i] ? v : v ^ !cover(m, i % n, i / n | 0));
            format((x, y, v) => { on[y * n + x] = v; }, n, m);
            const s = score(on, n);
            if (s < least) { best = on; least = s; mask = m; }
        }
        return { n, version, mask, on: (x, y) => x >= 0 && y >= 0 && x < n && y < n && best[y * n + x] === 1 };
    }

    function draw(canvas, text, o) {
        const { dark = '#000', light = '#fff', quiet = 4, scale = 8 } = o || {}, code = make(text);
        if (!code) return null;
        const s = Math.max(1, Math.round(scale)), g = canvas.getContext('2d');
        canvas.width = canvas.height = (code.n + 2 * quiet) * s;
        g.fillStyle = light; g.fillRect(0, 0, canvas.width, canvas.height);
        g.fillStyle = dark;
        for (let y = 0; y < code.n; y++) for (let x = 0; x < code.n; x++) if (code.on(x, y)) g.fillRect((x + quiet) * s, (y + quiet) * s, s, s);
        return code;
    }

    return { make, draw, correct, score };
});
