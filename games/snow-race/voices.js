// "Egg nog!", as each of them says it. No recordings: a throat, a mouth and a nose, reckoned out once for whoever needs it, and from then on only played.
//
// A throat opens and shuts so many times a second. Each time it sends a push of air through the mouth, and the tongue decides what rings in there. The word is the
// same for everybody (WORD), who says it is not (WHO): how high, how big the head is, how fast, along which tune, and what is the matter with the throat: gravel, a
// waver, breath. The dogs can't say it properly, so they say "regg rog". game.js asks for one with SnowVoices.say(id) and gets the sound, HZ of it a second.
(function (root, make) { const v = make(); if (typeof module === 'object' && module.exports) module.exports = v; else root.SnowVoices = v; })(typeof self !== 'undefined' ? self : this, () => {
    'use strict';
    const HZ = 24000;

    // Where the tongue goes. Each line: which part of the word it belongs to, and so whose pace it takes (e: the egg, g: the stop, o: the long one, '': always the same); how many seconds it takes to
    // get there; the three places in Hz where the mouth rings, for a grown man; how loud; and how much of it goes through the nose
    const WORD = [
        ['', 0, 540, 1800, 2500, 0, 0], ['', 0.018, 560, 1800, 2510, 0.95, 0], ['e', 0.085, 580, 1770, 2500, 1, 0], ['', 0.045, 330, 2120, 2380, 0.6, 0], ['', 0.012, 230, 2150, 2380, 0.07, 0],       // egg
        ['g', 0.035, 230, 1900, 2400, 0.05, 0], ['', 0.018, 260, 1600, 2500, 0.42, 1], ['g', 0.055, 270, 1520, 2500, 0.45, 1],       // the stop, and the hum through the nose
        ['', 0.018, 560, 1360, 2500, 0.85, 0.4], ['', 0.04, 730, 1130, 2480, 1, 0.1], ['o', 0.19, 710, 1100, 2450, 0.95, 0], ['', 0.055, 430, 1380, 2200, 0.55, 0], ['', 0.012, 230, 1450, 2150, 0.06, 0], ['', 0.045, 220, 1450, 2150, 0, 0]];       // nog
    const BARK = [
        ['', 0, 330, 1050, 1500, 0, 0], ['g', 0.055, 350, 1080, 1520, 0.6, 0], ['', 0.03, 600, 1650, 2350, 1, 0], ['e', 0.075, 590, 1750, 2480, 1, 0], ['', 0.04, 320, 2100, 2350, 0.45, 0], ['', 0.012, 230, 2100, 2350, 0.05, 0],      // regg
        ['g', 0.04, 230, 1500, 1900, 0.04, 0], ['', 0.02, 340, 1080, 1520, 0.55, 0], ['g', 0.045, 360, 1080, 1520, 0.65, 0],
        ['', 0.035, 740, 1130, 2400, 1, 0], ['o', 0.15, 720, 1120, 2450, 0.9, 0], ['', 0.05, 430, 1380, 2200, 0.45, 0], ['', 0.012, 230, 1450, 2150, 0.05, 0], ['', 0.045, 220, 1450, 2150, 0, 0]];       // rog

    // high: pushes a second. mouth: how much smaller it is than a grown man's, so how much higher everything rings. pace: the egg, the stop, the long one. tune: how high at the start, at the end of the egg,
    // when the second part begins, in its middle and at the end. bright: up to where the throat is sharp; below that is a soft voice. breath, gravel, creak (gravel that only comes at the end): 0 to 1.
    // waver: how often a second, and how far. cave: it comes out of something hollow
    const WHO = {
        ansel:   { high: 330, mouth: 1.34, pace: [1.05, 1.15, 1.25], tune: [0.9, 1.1, 0.95, 1.22, 0.92], bright: 2600, breath: 0.22, waver: [7, 0.012] },       // the smallest: high and round, up and down like a swing, and in no hurry with the hard part
        papa:    { high: 104, mouth: 0.98, pace: [1.15, 1.25, 1.5], tune: [1.06, 1.12, 1, 0.94, 0.7], bright: 2300, breath: 0.16, gravel: 0.42, creak: 0.5, waver: [4.6, 0.012] },       // old and content: gravel, slowly downhill
        gigi:    { high: 205, mouth: 1.13, pace: [1.1, 1, 1.55], tune: [1.24, 1.32, 1.02, 0.98, 0.92], bright: 2300, breath: 0.18, creak: 0.1, waver: [5.6, 0.034] },     // calls it across the garden, high and then low, with a tremble
        mama:    { high: 226, mouth: 1.17, pace: [0.95, 0.9, 1.1], tune: [0.95, 1.06, 1.04, 1.16, 0.84], bright: 2700, breath: 0.1, waver: [5, 0.006] },        // clear and warm, a small arch
        stella:  { high: 262, mouth: 1.2, pace: [0.75, 0.75, 0.95], tune: [0.92, 0.98, 1, 1.18, 1.46], bright: 4200, breath: 0.2, waver: [6, 0.005] },     // quick and light, and it goes up at the end: egg nog?!
        dada:    { high: 122, mouth: 1.02, pace: [1, 1, 1.1], tune: [1, 1.06, 1, 1.05, 0.8], bright: 2100, breath: 0.08, waver: [4, 0.004] },       // calm, even, soft at the edges
        domdom:  { high: 90, mouth: 0.94, pace: [1.05, 0.95, 1.6], tune: [1, 1.12, 1.08, 1.24, 0.84], bright: 3400, breath: 0.05, gravel: 0.16, waver: [4.2, 0.008] },       // a chest like a barrel, and he means it
        mario:   { high: 158, mouth: 1.05, pace: [0.75, 0.8, 1.3], tune: [0.9, 0.96, 1.12, 1.62, 1.34], bright: 4600, breath: 0.06, waver: [6.2, 0.02] },      // a tenor: off like a shot, and up he goes
        charlie: { bark: true, high: 168, mouth: 1.12, pace: [0.9, 1, 1], tune: [0.72, 1.28, 0.8, 1.3, 0.72], bright: 3600, breath: 0.34, gravel: 0.5, waver: [9, 0.01] },       // a big dog: two barks with a growl in front of each
        coco:    { bark: true, high: 340, mouth: 1.38, pace: [0.7, 0.65, 0.75], tune: [0.78, 1.36, 0.92, 1.42, 0.86], bright: 3200, breath: 0.3, gravel: 0.18, waver: [11, 0.014] },     // a small one: two yips
        snowman: { high: 84, mouth: 0.95, pace: [1.1, 0.95, 1.4], tune: [0.98, 1.06, 0.98, 1.1, 0.78], bright: 2400, breath: 0.16, gravel: 0.03, waver: [3.2, 0.016], cave: 0.16 },     // hollow, and cold air comes along
    };

    // The same row of numbers every time, so that everybody always sounds like himself
    const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

    // One place in the mouth that rings (or, with not, one that swallows)
    function ring(not) {
        let a = 1, b = 0, c = 0, y1 = 0, y2 = 0;
        const go = x => { const y = a * x + b * y1 + c * y2; if (not) { y2 = y1; y1 = x; } else { y2 = y1; y1 = y; } return y; };
        go.at = (f, w) => { f = Math.min(f, HZ * 0.46); c = -Math.exp(-2 * Math.PI * w / HZ); b = 2 * Math.exp(-Math.PI * w / HZ) * Math.cos(2 * Math.PI * f / HZ); a = 1 - b - c; if (not) { a = 1 / a; b *= -a; c *= -a; } };
        return go;
    }

    function speak(q) {
        const R = dice(Math.round(q.high * 7)), way = q.bark ? BARK : WORD, pace = { e: q.pace[0], g: q.pace[1], o: q.pace[2], '': 1 }; let t = 0;
        const at = way.map(([who, secs]) => t += secs * pace[who]), end = t, tail = q.cave ? 0.22 : 0.05, N = Math.ceil((end + tail) * HZ), d = new Float32Array(N);
        // the tune: at the start, where the egg shuts, where the second part opens, half-way through it, and at the end
        const shut = q.bark ? 4 : 3, open = q.bark ? 8 : 8, stop = q.bark ? 11 : 11, marks = [0, at[shut], at[open], (at[open] + at[stop]) / 2, at[stop], end], high = u => { let k = 1; while (k < 5 && u > marks[k]) k++; const s = Math.min(1, Math.max(0, (u - marks[k - 1]) / (marks[k] - marks[k - 1]))), e = s * s * (3 - 2 * s), l = q.tune; return l[k - 1] + ((k < 5 ? l[k] : l[4] * 0.95) - l[k - 1]) * e; };
        const mouth = [ring(), ring(), ring(), ring(), ring()], nose = ring(), gone = ring(true), puff = ring(), soft = 1 - Math.exp(-2 * Math.PI * q.bright / HZ);
        let ph = 0, was = 0, lo = 0, lo2 = 0, odd = false, beat = 1, long = 1, loud = 0, k = 1, hiss = 0;
        for (let i = 0; i < N; i++) {
            const u = i / HZ;
            if (!(i & 15)) { // the tongue moves
                while (k < way.length - 1 && u > at[k]) k++;
                const a = way[k - 1], b = way[k], s = Math.min(1, Math.max(0, (u - at[k - 1]) / Math.max(1e-6, at[k] - at[k - 1]))), v = n => a[n] + (b[n] - a[n]) * s, m = q.mouth, n = v(6);
                mouth[0].at(v(2) * (1 + (m - 1) * 0.85), 75 + 90 * n + 60 * (q.breath || 0)); mouth[1].at(v(3) * m, 95 + 60 * n); mouth[2].at(v(4) * m, 130 + 60 * n); mouth[3].at(3450 * m, 240); mouth[4].at(4400 * m, 320);
                nose.at(270, 100); gone.at(270 + 230 * n, 100); loud = u < end ? v(5) : 0;
            }
            const late = Math.max(0, (u - marks[3]) / (end - marks[3])), rough = (q.gravel || 0) + (q.creak || 0) * late;
            ph += q.high * high(u) * (1 + q.waver[1] * Math.min(1, u / 0.15) * Math.sin(2 * Math.PI * q.waver[0] * u)) * long / HZ;
            if (ph >= 1) { ph -= 1; odd = !odd; beat = (odd ? 1 - 0.75 * rough : 1) * (1 + (R() - 0.5) * (0.06 + 0.5 * rough)); long = 1 + (R() - 0.5) * (0.012 + 0.12 * rough) + (odd ? 0.09 : -0.09) * rough; }       // no push of air is quite like the one before; with gravel every other one is weak and late
            const wide = 0.62 + 0.2 * (q.breath || 0), g = ph < wide * 0.68 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / (wide * 0.68)) : ph < wide ? Math.cos(Math.PI / 2 * (ph - wide * 0.68) / (wide * 0.32)) : 0;       // it opens slowly and shuts fast
            const push = (g - was) * HZ / (q.high * 6) * beat; was = g; lo += soft * (push - lo); lo2 += soft * (lo - lo2);
            hiss += 0.45 * (R() * 2 - 1 - hiss); let x = (lo * 0.35 + lo2 * 0.65 + hiss * (q.breath || 0) * (0.12 + 0.5 * g)) * loud;
            for (const f of mouth) x = f(x); d[i] = gone(nose(x));
        }
        // the tongue lets go of the last g: a click of air
        const from = Math.round((end - 0.012) * HZ), n = Math.round(0.035 * HZ); puff.at(1450 * q.mouth, 260); let top = 0; for (let i = 0; i < N; i++) top = Math.max(top, Math.abs(d[i]));
        for (let i = 0; i < n + 200 && from + i < N; i++) d[from + i] += puff((R() * 2 - 1) * (i < n ? Math.min(1, i / 30) * (1 - i / n) : 0)) * top * 1.1;
        if (q.cave) for (let i = 0; i < N; i++) d[i] += q.cave * 0.55 * (d[i - 0.0113 * HZ | 0] || 0) * (i > 0.0113 * HZ) + q.cave * 0.5 * (i > 0.083 * HZ ? d[i - 0.083 * HZ | 0] : 0);
        // everybody as loud as the others, as a phone lets one hear it: hardly anything below 350 Hz counts. And no peak sticks out
        let hp = 0, prev = 0, sum = 0, count = 0; const c = 1 / (1 + 2 * Math.PI * 350 / HZ); for (let i = 0; i < N; i++) { hp = c * (hp + d[i] - prev); prev = d[i]; if (i / HZ < end) { sum += hp * hp; count++; } }
        const more = 0.2 / Math.sqrt(sum / count); for (let i = 0; i < N; i++) d[i] = Math.tanh(d[i] * more * 1.05) * Math.min(1, i / 40, (N - 1 - i) / 300);
        return { d, long: end };
    }

    const said = {}, say = id => said[id] = said[id] || speak(WHO[id] || WHO.ansel);       // d: the sound; long: seconds until the mouth is shut
    return { HZ, WHO, say };
});
