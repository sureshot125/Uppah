// Ansel & Frosty's Bellywhopping: who the family are, and the race director who keeps them near you.
// Load it after rules.js. It fills SnowRules.CAST and sets SnowRules.plug.director, and draws nothing.
//
// The idea is Mario Kart's: two rivals, each with a place he would like to be, and that place keeps
// moving from ahead of you to behind you and back. What gets him there, in this order:
//   1. he muffs the next thing (r.slip), or he doesn't: you see him plough in, you go by, you know why;
//   2. well ahead, he sits up, looks back and waves (r.wave);
//   3. in the picture, a lean on his speed too small to see (r.aid); out of the picture, a bigger one.
// Over the last stretch the first and the third let go: he rides as well as he rides today, and so do you. Only the waving stays, right up to the line.
// It never touches the player.
// Easy, normal and hard are other numbers for the same four things, and no other tricks: SKILL, below.
// In a race with others on their own phones it leads only the computer's rider, on the phone that works him out: then he is the one to beat all the way, and there is nobody to change parts with.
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
    //   hat          the one he always goes for at a pair: the 'high' one, or the 'straw' one
    const FAMILY = {
        ansel: {        // springs straight up out of a heap, and is never far behind for long
            caption: 'POPS OUT OF SNOW', times: { heapUp: 1.333 },
            habits: { high: 0.6, sigma: 0.09 },
            style: { early: -2, late: 1.5, swing: 1.1, form: [0.24, 0.4], waits: 10, ace: 1 },
        },
        papa: {         // little low hops, down again at once; always just there
            caption: 'SHORT, QUICK HOPS', times: { uppah: 0.917, drop: 1.2, rush: 0.94 },
            habits: { high: 0.25, sigma: 0.05 },
            style: { early: 0, late: 0, swing: 0.65, form: [0.28, 0.34], waits: 9, ace: 1 },
        },
        gigi: {         // comes out of every good landing quicker than she went in
            caption: 'FAST LANDINGS', plus: { swoosh: 0.7 }, times: { heapV: 1.12, rush: 0.905 },
            habits: { high: 0.6, sigma: 0.1, lead: 0.9 },
            style: { early: -1, late: 1, swing: 1, form: [0.24, 0.4], waits: 10, ace: 1 },
        },
        mama: {         // her mug lasts longest, and she stops to wave you along
            caption: 'LONGER EGG NOG BOOST', times: { nogT: 1.5, nogV: 0.952, rush: 0.99 },
            habits: { high: 0.4, sigma: 0.07, thirst: 1 },
            style: { early: 1, late: 0, swing: 0.9, form: [0.24, 0.36], waits: 4.5, ace: 1 },
        },
        dada: {         // the silly hat, please; and out of any snow the soonest, grinning
            caption: 'SHAKES OFF SNOW', times: { heapV: 1.16, packT: 0.6, rush: 0.955 },
            habits: { high: 0.6, sigma: 0.09, fooled: 0.8 },
            style: { early: 0, late: 0, swing: 1.1, form: [0.3, 0.5], waits: 9, ace: 1, hat: 'straw' },
        },
        domdom: {       // the highest hops on the hill. All of it, or none of it
            caption: 'HIGHEST JUMPS', times: { uppah: 1.25, glide: 0.9, fly: 1.03, rush: 1.09 },
            habits: { high: 0.95, sigma: 0.1 },
            style: { early: 0, late: 0, swing: 1.4, form: [0.12, 0.54], waits: 11, ace: 1 },
        },
        mario: {        // gone before you have blinked, and then he has to keep it up
            caption: 'FASTEST START', times: { start: 1.4, push: 2, rush: 0.89 },
            habits: { high: 0.4, sigma: 0.09 },
            style: { early: 5, late: -1.5, swing: 1, form: [0.26, 0.42], waits: 11, ace: 1 },
        },
        stella: {       // a bell only has to be near her, and in the bag it goes
            caption: 'REACHES MORE BELLS', times: { ring: 1.6, rush: 0.97 },
            habits: { high: 0.7, sigma: 0.08 },
            style: { early: -1, late: 0.5, swing: 1.2, form: [0.24, 0.42], waits: 10, ace: 1 },
        },
        charlie: {      // a dog who runs on where the others only slide
            caption: 'FASTEST ON FLAT SNOW', times: { mu: 0.3, k: 0.85, rush: 0.77 },
            habits: { high: 0.5, sigma: 0.08 },
            style: { early: 1.5, late: 0, swing: 1.1, form: [0.24, 0.42], waits: 9, ace: 1 },
        },
        coco: {         // a dog with short legs, and ears to fly with
            caption: 'FLOATS ON LONG EARS', times: { glide: 0.6, rush: 1.04 },
            habits: { high: 0.8, sigma: 0.09, thirst: 0.9 },
            style: { early: -1, late: 0.5, swing: 1.2, form: [0.24, 0.42], waits: 9, ace: 1 },
        },
        snowman: {      // up for every hat that hangs high, right or wrong
            caption: 'OOH, A HAT!', times: {},
            habits: { high: 0.8, sigma: 0.09, fooled: 0.5, thirst: 0.9 },
            style: { early: 1, late: 0, swing: 1, form: [0.26, 0.4], waits: 10, ace: 1, hat: 'high' },
        },
    };

    // ── the director's numbers ───────────────────────────────────────────────────────────────
    const PACE = {
        // where they want to be, in metres ahead of you
        leg: 24,                        // about this many seconds ahead of you, then as many behind; the two take turns
        ahead: [6, 10], behind: [-6.5, -4.8],
        stay: 14,                       // whoever has just gone by means to stay there this many seconds
        swap: 9, swapT: 2,              // if the other one is this far ahead of the one to beat for this long, they change parts
        own: 3,                         // and the two of them never want to be nearer to each other than this, or they would ride there side by side
        // what he does about it
        band: 6,                        // this far from where he wants to be, he does all he can
        match: 2.9, most: 0.8,          // he muffs about as often as you seem to, and never more often than this
        echo: 3, with: [0.2, 4],        // he muffs this many times as often as that while all is well, and right after you muffed something (this
                                        // many seconds): then nobody has gained by it, and places don't change at every bump
        big: 16, bigShare: 0.1,         // a long heap or a creek costs him some 15 m: ahead of you by less than this, he muffs it only this share as often, or you would go by every time
        even: 0.62,                     // from this share of the hill on neither holds: falling back with you here, he would not get up again in time, and your mistake would have helped you
        apart: 2.5, after: 0.35,        // this soon after the other one muffed something, he muffs only this share as often
        hats: 6, knows: 0.13,           // this far before a pair of hats he makes up his mind; a player no slower than this will most likely get the right one
        room: 0.5,                      // up to this share of the course one of them may take the other hat than you; later he could not make it good again
        // the lean on his speed: the most of it, forward and back, in the picture and out of it
        near: -7, far: 14,              // the picture, metres behind and ahead of the player
        up: 0.3, down: 0.22, unseen: 1.5,
        edge: [1, 0.4], fade: [2.5, 1.2], // it starts to grow this far outside the picture, ahead and behind, and is all there this many metres later
        turn: 0.3, turnFar: 2,          // how quickly it may change, each second
        // the race to the line
        let: 0.85, gone: 0.93,          // the help starts to fade here, and there is none from here on (share of the course)
        ready: 0.14,                    // and over this much of the course before that they come to where they line up
        ace: [-7, 5], chaser: [-6, -5],  // where the two line up for it: for somebody who has ridden very well all the way, and for somebody who hasn't, which is
        lag: [0.04, 0.21],              // going between these two shares slower than a very good run. This is what the first part of the race is worth. A level can have its own lines
        great: [0.06, 8],               // how often the one to beat has the day of his life, and how many metres further ahead he means to be then: nobody wins them all
        away: 5, woke: 9,               // somebody who has been dozing finds both of them this much further ahead, and once he wakes up and rides, this much more: sleeping until the end and riding only that is not the way to win
        dozing: [0.1, 0.2],             // that is whoever hardly hops, and whoever taps now and then and gets over nothing by it: his share of slowness is this much bigger than his share of a very good run's clean hops
        loose: 2.2, worst: 0.78,        // he muffs this many times as often as his form today says, and never more than this. A level can have its own loose
        ease: [0.15, 1.3],              // and of that this share: for somebody who rides very well, who has him well behind already and need not see him fall apart, and for somebody who doesn't.
        knack: [0, 0.04],               // That goes by how much slower than a very good run you are while nothing goes wrong: a mistake has to cost you something, and not make him ride worse
        idle: [0.1, 0.35], blind: [0.6, 0.9], best: 0.15, // against somebody who hops only this share of what a good rider does, or this many times a second (a hill asks for about 0.3), he muffs
                                        // less and less, down to this share: not looking at the hill never wins
        hammer: [2.4, 3.2], soft: 0.8, gentle: 4, // but a small child who presses for the fun of it, and not as fast as this (presses a second), may beat one of them now and then: that one muffs this
                                        // share as often after all, and lines up this many metres further back. A level can have its own
        beat: 4,                        // whoever does press as fast as that rings bells enough, without looking for them: both line up this much further ahead of him. Not on Easy
        waits: 1,                       // the family's own waits, this many times as far
        keep: 0.3,                      // of the metres egg nog wins you, this share is yours to keep: they don't ride to make up for it
        each: 0.0018, hold: 0.1,        // the same for the bells: each one you carry makes you about this share quicker (every level has its own, for it is not the same on all), and of the
        bags: 14,                       // metres that wins you this share is yours, counted from the bag somebody who looks usually has: more bells than that and they let you have a little more
        toll: 5, tollT: 20, hurt: 0.8,  // whatever they throw at you and hit you with wins them so many metres, and they mean to keep them: that wears off, over about so many seconds. And you are not taken for a worse rider for it, by so many seconds
        spare: 2.2,                     // but only against somebody who rides well: the worse he is, the less they keep, and from a beginner they give some back
        closer: [4, 0],                 // both line up this much further ahead, by the same shares as the lines: whoever rides very well has them at his heels, or in front of him, until the end
        home: 12,                       // over the last stretch he waves only when he is this far ahead, and about to leave the picture
        awake: null,                    // Easy: a finger that presses less often than this (times a second, from and to) is asleep, and that is all he goes by, not by how much it gets over. Whoever
                                        // taps now and then, a very small child, is then playing; and gentle and soft count for both of them, not only for the one behind
    };

    // ── easy, normal, hard ───────────────────────────────────────────────────────────────────
    // What changes, from the numbers a hill has on Normal (p). up and down, the lean on their speed in the picture, are the same on all three: nobody wins or loses by cheating.
    // A level can have its own for each (easy: {}, next to its pace), and S.plug.pace still has the last word.
    const SKILL = {
        // They line up well behind you whoever you are, and in good time; they muff more, even a long heap when they are only just ahead; they stop to wave sooner; and the day of his life comes
        // half as often. But never touching, or a finger left down, still finds them well ahead
        easy: p => ({
            awake: [0.04, 0.12], away: 8, woke: 0, hammer: [3, 5], soft: 1,
            ace: [-6, -6], chaser: [-9, -9], ready: 0.25, great: [p.great[0] / 2, p.great[1]],
            loose: p.loose * 1.6, worst: 0.8, bigShare: 0.3, waits: 0.5, home: 7, closer: [0, 0],
        }),
        normal: () => null,             // the game as it is
        // They line up further ahead, muff half as much over the last stretch, and have the day of their lives more often
        hard: p => ({ ace: p.ace.map(v => v + 6), chaser: p.chaser.map(v => v + 5), great: [Math.min(0.6, p.great[0] + 0.2), p.great[1]], loose: p.loose * 0.5, closer: [0.5, 0] }),
    };

    function attach(S) {
        const { DT, clamp, lerp, smooth, rng } = S;
        const own = S.tuned(S.LEVELS[0]);
        for (const id in FAMILY) {      // a body is a share of the game's own numbers, so it still fits if those change
            const { times, plus, ...who } = FAMILY[id], body = {};
            for (const k in times) body[k] = Array.isArray(own[k]) ? own[k].map(v => v * times[k]) : own[k] * times[k];
            for (const k in plus) body[k] = own[k] + plus[k];
            S.CAST[id] = Object.assign(who, { body });
        }

        // How long a very good run takes to each spot on this hill, in this body: what "riding well" means here,
        // whatever the hill is made of. One quick run against nobody, the first time a hill is met.
        const pars = new Map();
        function parOf(race) {
            const T = Object.assign({}, race.body, { nogUp: [0, 0], bag: 0 }), c = race.c, key = [c.id, c.length, c.crests.length, race.me].join(' ');
            if (pars.has(key)) return pars.get(key);
            const r = Object.assign(S.makeRider(race.me, c, T, c.start[1]), { events: null }), bot = S.makeBot({ sigma: 0.02, fooled: 0, thirst: 1 }, c, 7), at = [0], ups = [0];
            while (!r.done && r.tick < 60 * 150) { S.stepRider(r, bot(r, T, c), c, T); while (at.length * 5 <= r.x) { at.push(r.tick * DT); ups.push(r.uppahs); } }
            at.push(at[at.length - 1]); ups.push(ups[ups.length - 1]);
            const upTo = list => x => { const f = clamp(x / 5, 0, list.length - 1.001), i = f | 0; return lerp(list[i], list[i + 1], f - i); }, par = { end: r.done || 60, to: upTo(at), hops: upTo(ups) };       // seconds to there, and hops
            pars.set(key, par);
            return par;
        }
        const glide = (pts, u) => { let i = 1; while (i < pts.length - 1 && u > pts[i][0]) i++; return lerp(pts[i - 1][1], pts[i][1], smooth((u - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]))); };

        function make(race) {
            const usual = Object.assign({}, PACE, race.hill && race.hill.pace), P = Object.assign({}, usual, SKILL[race.skill](usual), race.hill && race.hill[race.skill], S.plug.pace), led = [0, 2].map(i => !race.here || race.here[i]), both = led[0] && led[1];
            if (!led[0] && !led[1]) return null;            // three people: nobody to lead
            const R = rng(race.seed * 7919 + 13), c = race.c, L = c.length, p = race.player, par = parOf(race);
            // today's draw: which of the two is the one to beat, and which has a good day
            const two = [0, 2].map(i => ({ r: race.riders[i], style: (S.CAST[race.ids[i]] || FAMILY.snowman).style, help: 0, waved: 0, rest: 0, want: 0, sunk: 0, hat: -1, oops: -999, side: 1, since: -999 }));
            let ace = R() * (two[0].style.ace + two[1].style.ace) < two[0].style.ace ? 0 : 1, wrong = 0, swapAt = R() < 0.6 ? lerp(0.35, 0.65, R()) : 9; if (!both) ace = led[0] ? 0 : 1;     // more often than not they change parts once anyway
            const good = R() < 0.5 ? 0 : 1, legs = clamp(Math.round(P.let * par.end / P.leg), 2, 12);
            two.forEach((h, k) => { h.form = h.style.form[k === good ? 0 : 1]; h.story = tell(h, k !== ace); });
            const great = R() < P.great[0] ? P.great[1] : 0;
            // his story: ahead of you, behind you, ahead again. When one is in front the other one is not
            function tell(h, late) {
                const pts = [[0, h.r.x - p.x]], s = h.style;
                for (let j = 0; j < legs; j++) {
                    const u = P.let * (j + 0.35 + 0.4 * R()) / legs, side = (j % 2 === 0) !== late ? P.ahead : P.behind;
                    pts.push([u, lerp(side[0], side[1], R()) * s.swing + s.early * (1 - smooth(u / 0.45)) + s.late * smooth((u - 0.4) / 0.4)]);
                }
                return pts;
            }
            let saved = 0, won = 0;                 // the seconds egg nog and the bells you carry have given you, and the metres of that which are yours to keep. The seconds are not taken for skill, or a mug would only make the other two ride better
            const clock = () => race.tick * DT + saved;
            let owed = 0, hits = 0;                 // the metres they have won by hitting you
            let good8 = 0, due8 = 0, clean = 0, hops = 0, up = 0;      // his clean hops over the last eight seconds or so, how many a good rider would have made, and what share that is: 1 for somebody who is riding now
            let fell = -999, fellAt = -999, falls = 0;             // when you last muffed something, and how often so far
            const marks = [0], paces = [], free = [];         // when you got to each twentieth of the hill, how much slower than a very good run each took you, and the same for those where nothing had gone wrong
            const self = { two, par, lag: 0.08, usual: 0.05, knack: 0.05, dozed: 0, get ace() { return ace; }, step() {
                if (!p.done) { const v = p.air ? p.vx : p.v, mug = p.nog > 0 ? p.nogOff : 0; saved += DT * (mug + P.each * p.bag); won += DT * v * (P.keep * mug + P.hold * P.each * (p.bag - P.bags)); }
                if (p.muffs - p.hits > falls) { falls = p.muffs - p.hits; fell = race.tick; fellAt = clock(); }        // but not what somebody has thrown at you: that is meant to bring them nearer
                owed -= owed * DT / P.tollT; if (p.hits > hits) { hits = p.hits; owed += P.toll * (1 - P.spare * part(self.lag, P.lag)); saved -= P.hurt; }
                const u = p.x / L, t = par.to(p.x);
                if (!p.done) self.lag = Math.max(0, (clock() - t + 0.8) / (t + 10));      // you start as an ordinary rider, and it learns
                if (u * 20 >= marks.length) {
                    const n = marks.push(clock()) - 1, slow = (marks[n] - marks[n - 1]) / (par.to(n * L / 20) - par.to((n - 1) * L / 20)) - 1;
                    paces.push(slow); paces.sort((a, b) => a - b); self.usual = Math.max(0, paces[n >> 1]);      // the middle one: one mistake makes nobody a worse rider
                    if (fellAt < (marks[n - 2] || 0)) { free.push(slow); self.knack = free.reduce((s, v) => s + v, 0) / free.length; }
                }
                { const f = 1 - DT / 8, n = par.hops(p.x); good8 = good8 * f + p.swooshes - clean; due8 = due8 * f + n - hops; clean = p.swooshes; hops = n; up = part(good8 / Math.max(1, due8), [0.2, 0.6]); }
                if (u > 0.5) self.dozed = Math.max(self.dozed, few());       // and whoever wakes up late has still been asleep
                wrong = two[1 - ace].r.x - two[ace].r.x > P.swap ? wrong + DT : 0;
                if (both && u < P.let && (wrong > P.swapT || u > swapAt)) { ace = 1 - ace; wrong = 0; swapAt = 9; }
                two.forEach((h, k) => { if (led[k] && (!race.here || race.here[k * 2])) lead(h, k, u); });      // never somebody from elsewhere
            } };
            const gap = h => h.r.x - p.x, off = h => gap(h) + won - h.want;           // how far ahead of you; and how far ahead of where he wants to be

            function lead(h, k, u) {
                const r = h.r, last = clamp((Math.max(u, r.x / L) - P.let) / (P.gone - P.let), 0, 1);       // 0 until the race to the line, 1 once it is on
                if (p.done || r.done) { r.aid = h.help = 0; r.wave = false; r.slip = h.form; return; }
                aim(h, k, u);
                muff(h, two[1 - k], last, k);
                wave(h, last);
                lean(h, last);
            }
            // where he would like to be: his story, running into where the race to the line starts from
            function aim(h, k, u) {
                const d = gap(h);
                if (Math.abs(d) > 1 && Math.sign(d) !== h.side) { h.side = Math.sign(d); h.since = race.tick; }
                let to = glide(h.story, u);
                if ((race.tick - h.since) * DT < P.stay) to = h.side > 0 ? Math.max(to, 2.5) : Math.min(to, -2.5);       // a pass is something that happened, not a flicker
                const line = k === ace ? P.ace : P.chaser, ready = lerp(line[0] + P.closer[0], line[1] + P.closer[1], part(self.lag, P.lag)) + (k === ace ? great : 0) - (k === ace && !P.awake ? 0 : P.gentle * (idle() - hard())) + (P.awake ? 0 : P.beat * drums());
                h.want = owed + lerp(to, ready, smooth((u - P.let + P.ready) / P.ready)) + (p.uppahs || P.awake ? (P.away + P.woke * up) * self.dozed * smooth((u - 0.5) / 0.2) : 0);
                const his = two[1 - k].want;
                if (k !== ace && Math.abs(h.want - his) < P.own) h.want = his + (h.want < his ? -P.own : P.own);
            }
            // 1. what he does about the next thing in his way
            function muff(h, other, last, k) {
                const r = h.r, e = clamp(off(h) / P.band, -1, 1), too = (race.tick - fell) * DT < P.echo, like = Math.min(P.most, P.match * (self.usual + 0.03) * (p.x > P.even * L ? 1 : P.with[too ? 1 : 0]));
                const now = (e > 0 ? lerp(like, P.most, e) : lerp(like, 0, -e)) * (gap(h) > 0 && gap(h) < P.big && costly(r) ? P.bigShare : 1), form = Math.min(P.worst, P.loose * h.form * lerp(P.ease[0], P.ease[1], part(self.knack, P.knack) * (1 - self.dozed))), his = form * lerp(1, k === ace && !P.awake ? P.best : lerp(P.soft, P.best, hard()), idle());
                if (r.muffs > h.sunk) { h.sunk = r.muffs; h.oops = race.tick; }          // a heap, a swim, a branch, a roller, a snowball
                if (r.deep) return;                             // too late to change his mind
                r.slip = lerp(now, his, last) * (!too && (race.tick - other.oops) * DT < P.apart && e < 0.9 ? P.after : 1);      // one at a time, or you are left on your own
                const pair = hatsNear(r);
                if (pair && (pair.x - r.x > P.hats / 2 || h.hat < 0)) h.hat = hat(h, other, pair);      // the last steps are too late for a new idea
                if (pair) r.slip = h.hat; else h.hat = -1;
            }
            const costly = r => c.things.some(t => t.kind === 'over' && (t.ref.long || t.wet) && t.b > r.x && t.a < r.x + 7);
            // is nobody looking? few: 0 for somebody who plays, 1 for a finger that hardly moves, or only now and then and to no use. idle: 1 too for one that never stops. hard: that as well, but not for a small child's
            const part = (v, [a, b]) => clamp((v - a) / (b - a), 0, 1), each = n => n / Math.max(10, race.tick * DT);
            const of = n => n / Math.max(4, par.hops(p.x)), vain = () => part(self.lag - of(p.swooshes), P.dozing) * (1 - part(each(p.uppahs), P.blind)), few = () => P.awake ? 1 - part(each(race.edges.length / 2), P.awake) : Math.max(1 - part(of(p.uppahs), P.idle), vain()), idle = () => Math.max(few(), P.awake ? vain() : 0, part(each(p.uppahs), P.blind)), drums = () => part(each(race.edges.length / 2), P.hammer), hard = () => Math.max(few(), drums());
            const hatsNear = r => c.picks.find(q => q.high && q.low && q.x > r.x && q.x - r.x < P.hats);
            // A pair of hats is worth 25 m or more between two riders, so somebody has to go the same way as you. If you
            // have been there already, both take what you took. If he can guess what you will do (you only ever slide, or you
            // ride well), the nearer one does that, and the other one may do the opposite if that brings him nearer to where
            // he wants to be. If he can't, it is one of each. The answer is how badly he chooses, 0 or 1.
            function hat(h, other, pair) {
                const own = h.style.hat;                        // what he is known for: up for the high one whatever it is, or the silly one wherever it hangs. If both are, the one who can better afford it
                if (own && (!both || other.style.hat !== own || off(h) > off(other))) return own === 'high' && pair.high === 'magic' ? 0 : 1;
                const got = p.x >= pair.x ? p.took[p.took.length - 1] : '', known = got === 'magic' || got === 'straw';
                const yours = known ? got : (race.tick - p.hopAt) * DT > 3 ? pair.low : self.lag < P.knows ? 'magic' : '';
                if (!yours) return off(h) > (both ? off(other) : 0) ? 1 : 0;
                const opposite = both && !known && pair.x < P.room * L && Math.abs(gap(h)) > Math.abs(gap(other)) && (yours === 'magic' ? off(h) > 0 : off(h) < 0);
                return (yours === 'magic') === opposite ? 1 : 0;
            }
            // 2. well ahead, and further than he meant to be: he sits up, looks back and waves. Out of the picture he hardly does anything else
            function wave(h, last) {
                const r = h.r;
                h.rest = Math.max(0, h.rest - DT);
                if (r.wave) { h.waved += DT; if (h.waved > 2.4 || off(h) < 0 || hatsNear(r) || gap(h) < (last ? P.home - 3 : 2)) { r.wave = false; h.rest = gap(h) > P.far + P.edge[0] ? 0.4 : 2.5; } }
                else if (gap(h) > (last ? P.home : h.style.waits * P.waits) && off(h) > 2 && !h.rest && !r.air && !r.deep && !r.pack && !hatsNear(r)) { r.wave = true; h.waved = 0; }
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
        return { attach, FAMILY, PACE, SKILL, make };
    }

    if (isNode) module.exports = attach(require('./rules.js'));
    else root.SnowRivals = attach(root.SnowRules);
})(typeof self !== 'undefined' ? self : this);
