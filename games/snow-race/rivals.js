// The Great Snow Race: who the family are, and the race director who keeps them near you.
// Load it after rules.js. It fills SnowRules.CAST and sets SnowRules.plug.director, and draws nothing.
//
// The idea is Mario Kart's: two rivals, each with a place he would like to be, and that place keeps
// moving from ahead of you to behind you and back. What gets him there, in this order:
//   1. he muffs the next thing (r.slip), or he doesn't: you see him plough in, you go by, you know why;
//   2. well ahead, he sits up, looks back and waves (r.wave);
//   3. in the picture, a lean on his speed too small to see (r.aid); out of the picture, a bigger one.
// Over the last stretch all of that lets go. He rides as well as he rides today, and so do you.
// It never touches the player.
(function (root) {
    'use strict';
    const isNode = typeof module === 'object' && module.exports;

    // ── the family ───────────────────────────────────────────────────────────────────────────
    // times: a few of the hill's own numbers so many times as big, the same whether he is a rival or the player.
    //   Each is one thing you can see, and each is paid for (mostly with rush, the pull of a downhill), so nobody
    //   is the slow one. attach() makes his body of it. plus: the same for a number that is usually 0.
    // habits: how he presses, when he is a rival. high: how often he takes the bridge at a fork.
    // style, how the director treats him, in metres and shares:
    //   early, late  how much further ahead he likes to be at the start, and near the end
    //   swing        how far he goes ahead and drops back: 1 is usual
    //   form         [good day, bad day]: how often he muffs something over the last stretch
    //   waits        this far ahead he sits up and waves, if he is further ahead than he meant to be
    //   ace          how likely he is to be the one to beat today, against the other one's
    const FAMILY = {
        ansel: {        // springs straight up out of a heap, and is never far behind for long
            caption: 'NEVER GIVES UP', times: { heapUp: 1.333 },
            habits: { high: 0.6, sigma: 0.09 },
            style: { early: -2, late: 1.5, swing: 1.1, form: [0.24, 0.4], waits: 10, ace: 1 },
        },
        papa: {         // little low hops, down again at once; always just there
            caption: 'SMALL TIDY HOPS', times: { uppah: 0.917, drop: 1.2, rush: 0.94 },
            habits: { high: 0.25, sigma: 0.05 },
            style: { early: 0, late: 0, swing: 0.65, form: [0.28, 0.34], waits: 9, ace: 1 },
        },
        gigi: {         // comes out of every good landing quicker than she went in
            caption: 'LANDS RUNNING', plus: { swoosh: 1 }, times: { heapV: 1.12, rush: 0.875 },
            habits: { high: 0.6, sigma: 0.1, lead: 0.9 },
            style: { early: -1, late: 1, swing: 1, form: [0.24, 0.4], waits: 10, ace: 1 },
        },
        mama: {         // her mug lasts longest, and she stops to wave you along
            caption: 'TIME FOR A SIP', times: { nogT: 1.5, nogV: 0.952, rush: 0.955 },
            habits: { high: 0.4, sigma: 0.07, thirst: 1 },
            style: { early: 1, late: 0, swing: 0.9, form: [0.24, 0.36], waits: 4.5, ace: 1 },
        },
        dada: {         // the silly hat, please; and out of any snow the soonest, grinning
            caption: 'LAUGHS IT OFF', times: { heapV: 1.16, packT: 0.6, rush: 0.955 },
            habits: { high: 0.6, sigma: 0.09, fooled: 0.8 },
            style: { early: 0, late: 0, swing: 1.1, form: [0.3, 0.5], waits: 9, ace: 1 },
        },
        domdom: {       // the highest hops on the hill. All of it, or none of it
            caption: 'BIGGEST JUMPS EVER', times: { uppah: 1.267, glide: 0.905, fly: 1.015, rush: 1.09 },
            habits: { high: 0.95, sigma: 0.1 },
            style: { early: 0, late: 0, swing: 1.4, form: [0.12, 0.54], waits: 11, ace: 1 },
        },
        mario: {        // gone before you have blinked, and then he has to keep it up
            caption: 'FIRST AWAY', times: { start: 1.43, push: 2, rush: 0.93 },
            habits: { high: 0.4, sigma: 0.09 },
            style: { early: 5, late: -1.5, swing: 1, form: [0.26, 0.42], waits: 11, ace: 1 },
        },
        snowman: {      // up for every hat that hangs high, right or wrong
            caption: 'OOH, A HAT!', times: {},
            habits: { high: 0.8, sigma: 0.09, fooled: 0.5, thirst: 0.9 },
            style: { early: 1, late: 0, swing: 1, form: [0.26, 0.4], waits: 10, ace: 1 },
        },
    };

    // ── the director's numbers ───────────────────────────────────────────────────────────────
    const PACE = {
        // where they want to be, in metres ahead of you
        leg: 15,                        // about this many seconds ahead of you, then as many behind; the two take turns
        ahead: [3.5, 6.5], behind: [-5, -3],
        stay: 8,                        // whoever has just gone by means to stay there this many seconds
        swap: 9, swapT: 2,              // if the other one is this far ahead of the one to beat for this long, they change parts
        // what he does about it
        band: 5,                        // this far from where he wants to be, he does all he can
        match: 2.9, most: 0.8,          // he muffs about as often as you seem to, and never more often than this
        apart: 2.5, after: 0.35,        // this soon after the other one muffed something, he muffs only this share as often
        hats: 6, knows: 0.13,           // this far before a pair of hats he makes up his mind; a player no slower than this will most likely get the right one
        room: 0.5,                      // up to this share of the course one of them may take the other hat than you; later he could not make it good again
        // the lean on his speed: the most of it, forward and back, in the picture and out of it
        near: -7, far: 14,              // the picture, metres behind and ahead of the player
        up: 0.3, down: 0.22, unseen: 1,
        edge: [1, 0.4], fade: [2.5, 1.2], // it starts to grow this far outside the picture, ahead and behind, and is all there this many metres later
        turn: 0.3, turnFar: 2,          // how quickly it may change, each second
        // the race to the line
        let: 0.85, gone: 0.93,          // the help starts to fade here, and there is none from here on (share of the course)
        ace: [2.5, 3.5], chaser: [-1, 1], // where the two line up for it, for everyone; and for somebody who hardly plays, which is
        lag: [0.25, 0.35],              // going between these two shares slower than a very good run
        loose: 2.2, worst: 0.78,        // he muffs this many times as often as his form today says, and never more than this. It is the same
                                        // however you rode: if he went easy on a bad run, one more mistake would help you
        home: 12,                       // he waves now only when he is this far ahead, and about to leave the picture
    };

    function attach(S) {
        const { DT, clamp, lerp, smooth, rng } = S;
        const own = S.tuned(S.LEVELS[0]);
        for (const id in FAMILY) {      // a body is a share of the game's own numbers, so it still fits if those change
            const { times, plus, ...who } = FAMILY[id], body = {};
            for (const k in times) body[k] = own[k] * times[k];
            for (const k in plus) body[k] = own[k] + plus[k];
            S.CAST[id] = Object.assign(who, { body });
        }

        // How long a very good run takes to each spot on this hill, in this body: what "riding well" means here,
        // whatever the hill is made of. One quick run against nobody, the first time a hill is met.
        const pars = new Map();
        function parOf(race) {
            const T = race.Ts[1], c = race.c, key = [c.id, c.length, c.crests.length, race.me].join(' ');
            if (pars.has(key)) return pars.get(key);
            const r = Object.assign(S.makeRider(race.me, c, T, c.start[1]), { events: null }), bot = S.makeBot({ sigma: 0.02, fooled: 0, thirst: 1 }, c, 7), at = [0];
            while (!r.done && r.tick < 60 * 150) { S.stepRider(r, bot(r, T, c), c, T); while (at.length * 5 <= r.x) at.push(r.tick * DT); }
            at.push(at[at.length - 1]);
            const par = { end: r.done || 60, to: x => { const f = clamp(x / 5, 0, at.length - 1.001), i = f | 0; return lerp(at[i], at[i + 1], f - i); } };
            pars.set(key, par);
            return par;
        }
        const glide = (pts, u) => { let i = 1; while (i < pts.length - 1 && u > pts[i][0]) i++; return lerp(pts[i - 1][1], pts[i][1], smooth((u - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]))); };

        function make(race) {
            const P = Object.assign({}, PACE, race.hill && race.hill.pace, S.plug.pace), R = rng(race.seed * 7919 + 13), c = race.c, L = c.length, p = race.player, par = parOf(race);
            // today's draw: which of the two is the one to beat, and which has a good day
            const two = [0, 2].map(i => ({ r: race.riders[i], style: (S.CAST[race.ids[i]] || FAMILY.snowman).style, help: 0, waved: 0, rest: 0, want: 0, sunk: 0, hat: -1, oops: -999, side: 1, since: -999 }));
            let ace = R() * (two[0].style.ace + two[1].style.ace) < two[0].style.ace ? 0 : 1, wrong = 0, swapAt = R() < 0.6 ? lerp(0.35, 0.65, R()) : 9;     // more often than not they change parts once anyway
            const good = R() < 0.5 ? 0 : 1, legs = clamp(Math.round(P.let * par.end / P.leg), 2, 12);
            two.forEach((h, k) => { h.form = h.style.form[k === good ? 0 : 1]; h.story = tell(h, k !== ace); });
            // his story: ahead of you, behind you, ahead again. When one is in front the other one is not
            function tell(h, late) {
                const pts = [[0, h.r.x - p.x]], s = h.style;
                for (let j = 0; j < legs; j++) {
                    const u = P.let * (j + 0.35 + 0.4 * R()) / legs, side = (j % 2 === 0) !== late ? P.ahead : P.behind;
                    pts.push([u, lerp(side[0], side[1], R()) * s.swing + s.early * (1 - smooth(u / 0.45)) + s.late * smooth((u - 0.4) / 0.4)]);
                }
                return pts;
            }
            const self = { two, par, lag: 0.08, get ace() { return ace; }, step() {
                const u = p.x / L, t = par.to(p.x);
                if (!p.done) self.lag = Math.max(0, (race.tick * DT - t + 0.8) / (t + 10));      // you start as an ordinary rider, and it learns
                wrong = two[1 - ace].r.x - two[ace].r.x > P.swap ? wrong + DT : 0;
                if (u < P.let && (wrong > P.swapT || u > swapAt)) { ace = 1 - ace; wrong = 0; swapAt = 9; }
                two.forEach((h, k) => lead(h, k, u));
            } };
            const gap = h => h.r.x - p.x, off = h => gap(h) - h.want;           // how far ahead of you; and how far ahead of where he wants to be

            function lead(h, k, u) {
                const r = h.r, last = clamp((Math.max(u, r.x / L) - P.let) / (P.gone - P.let), 0, 1);       // 0 until the race to the line, 1 once it is on
                if (p.done || r.done) { r.aid = h.help = 0; r.wave = false; r.slip = h.form; return; }
                aim(h, k, u);
                muff(h, two[1 - k], last);
                wave(h, last);
                lean(h, last);
            }
            // where he would like to be: his story, running into where the race to the line starts from
            function aim(h, k, u) {
                const d = gap(h);
                if (Math.abs(d) > 1 && Math.sign(d) !== h.side) { h.side = Math.sign(d); h.since = race.tick; }
                let to = glide(h.story, u);
                if ((race.tick - h.since) * DT < P.stay) to = h.side > 0 ? Math.max(to, 2.5) : Math.min(to, -2.5);       // a pass is something that happened, not a flicker
                const line = k === ace ? P.ace : P.chaser;
                h.want = lerp(to, lerp(line[0], line[1], clamp((self.lag - P.lag[0]) / (P.lag[1] - P.lag[0]), 0, 1)), smooth((u - P.let + 0.14) / 0.14));
            }
            // 1. what he does about the next thing in his way
            function muff(h, other, last) {
                const r = h.r, e = clamp(off(h) / P.band, -1, 1), like = Math.min(P.most, P.match * self.lag);
                const now = e > 0 ? lerp(like, P.most, e) : lerp(like, 0, -e), his = Math.min(P.worst, P.loose * h.form);
                if (r.muffs > h.sunk) { h.sunk = r.muffs; h.oops = race.tick; }          // a heap, a swim, a branch, a roller, a snowball
                if (r.deep) return;                             // too late to change his mind
                r.slip = lerp(now, his, last) * ((race.tick - other.oops) * DT < P.apart && e < 0.9 ? P.after : 1);      // one at a time, or you are left on your own
                const pair = hatsNear(r);
                if (pair && (pair.x - r.x > P.hats / 2 || h.hat < 0)) h.hat = hat(h, other, pair);      // the last steps are too late for a new idea
                if (pair) r.slip = h.hat; else h.hat = -1;
            }
            const hatsNear = r => c.picks.find(q => q.high && q.low && q.x > r.x && q.x - r.x < P.hats);
            // A pair of hats is worth 25 m or more between two riders, so somebody has to go the same way as you. If you
            // have been there already, both take what you took. If he can guess what you will do (you only ever slide, or you
            // ride well), the nearer one does that, and the other one may do the opposite if that brings him nearer to where
            // he wants to be. If he can't, it is one of each. The answer is how badly he chooses, 0 or 1.
            function hat(h, other, pair) {
                const got = p.x >= pair.x ? p.took[p.took.length - 1] : '', known = got === 'magic' || got === 'straw';
                const yours = known ? got : (race.tick - p.hopAt) * DT > 3 ? pair.low : self.lag < P.knows ? 'magic' : '';
                if (!yours) return off(h) > off(other) ? 1 : 0;
                const opposite = !known && pair.x < P.room * L && Math.abs(gap(h)) > Math.abs(gap(other)) && (yours === 'magic' ? off(h) > 0 : off(h) < 0);
                return (yours === 'magic') === opposite ? 1 : 0;
            }
            // 2. well ahead, and further than he meant to be: he sits up, looks back and waves. Out of the picture he hardly does anything else
            function wave(h, last) {
                const r = h.r;
                h.rest = Math.max(0, h.rest - DT);
                if (r.wave) { h.waved += DT; if (h.waved > 2.4 || off(h) < 0 || hatsNear(r) || gap(h) < (last ? P.home - 3 : 2)) { r.wave = false; h.rest = gap(h) > P.far + P.edge[0] ? 0.4 : 2.5; } }
                else if (gap(h) > (last ? P.home : h.style.waits) && off(h) > 2 && !h.rest && !r.air && !r.deep && !r.pack && !hatsNear(r)) { r.wave = true; h.waved = 0; }
            }
            // 3. a lean on his speed: small and slow while you can see him, more when you can't
            function lean(h, last) {
                const d = gap(h), out = clamp(Math.max((d - P.far - P.edge[0]) / P.fade[0], (P.near - P.edge[1] - d) / P.fade[1]), 0, 1), left = 1 - last;
                const up = lerp(P.up, P.unseen, out) * left, down = lerp(P.down, P.unseen, out) * left, push = clamp(-off(h) / P.band, -1, 1), turn = (out > 0 ? P.turnFar : P.turn) * DT;
                h.help = clamp(h.help + clamp(push * (push > 0 ? up : down) - h.help, -turn, turn), -down, up);
                h.r.aid = h.help;
            }
            return self;
        }
        S.plug.director = { make };
        return { attach, FAMILY, PACE, make };
    }

    if (isNode) module.exports = attach(require('./rules.js'));
    else root.SnowRivals = attach(root.SnowRules);
})(typeof self !== 'undefined' ? self : this);
