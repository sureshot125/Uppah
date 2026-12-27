// Several phones in one program, joined through the real relay on this computer (relay/local.mjs): everything that goes wrong
// in games like this, on purpose. Run: node net.test.mjs [part of a name]
//   Mostly the race is a stand-in: three riders on a flat line, so that it takes a few seconds and what is tested is the messages.
//   The last ones, "the real race", are ridden by the rules of rules.js and rivals.js, on the real hills.
// The phones' clocks run several times as fast as ours (fast), so that 20 seconds of sleep don't take 20 seconds.
import { createRequire } from 'node:module';
import { serve } from './relay/local.mjs';
const need = createRequire(import.meta.url), SnowNet = need('./net.js'), S = need('./rules.js'); need('./rivals.js');
const only = process.argv[2];

let good = 0, all = 0; const bad = [];
const check = (what, ok, more) => { all++; if (ok) good++; else { bad.push(what); console.log('   NOT: ' + what + (more === undefined ? '' : '   ' + JSON.stringify(more))); } };
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const until = async (what, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end) { if (what()) return true; await sleep(5); } return !!what(); };

// ── a race to stand in for the real one: the same names, no hill ─────────────────────────────
const LONG = 60, AT = k => S.SENT.indexOf(k), says = (x, v, done, turn) => { const a = Array(S.SENT.length + 3).fill(0); a[AT('x')] = x; a[AT('v')] = v; a[AT('done')] = done; a[a.length - 1] = turn || 0; return a; }, hears = a => [a[AT('x')], a[AT('v')], a[AT('done')], a[a.length - 1]];
class Stand {
    constructor(o) {
        Object.assign(this, o); this.tick = 0; this.post = []; this.n = 0; this.items = []; this.calls = { leave: [], adopt: [], late: 0 };
        this.riders = o.ids.map((id, i) => ({ id, x: 0, v: 10 + (i === 1 ? o.pace || 0 : id === 'snowman' ? -1 : 0), done: 0, gone: false, events: [] })); this.heard = [-1, -1, -1]; this.wait = [[], [], []]; this.log = [[], [], []]; this.news = [0, 0, 0]; this.off = [false, false, false]; this.turns = [0, 0, 0];
    }
    step() {
        this.tick++;
        this.riders.forEach((r, i) => {
            if (!this.here[i]) { const w = this.wait[i]; while (w.length && w[0][0] <= this.tick) this.take(i, w.shift()); r.gone = !r.done && (this.off[i] || this.tick - this.news[i] > 180); if (r.done || r.x + r.v / 60 < LONG) r.x += r.v / 60; return; }
            r.x += r.v / 60; if (!r.done && r.x >= LONG) { r.done = this.tick / 60; r.events.push([this.tick, { type: 'finish' }]); }
        });
        if (this.tick % 40 === 0 && this.throws) { const to = [0, 2].find(i => !this.here[i]); if (to !== undefined) this.post.push({ k: 'arm', id: this.mark * 1000 + ++this.n, kind: 'snowball', from: 1, to, found: true }); this.riders[1].events.push([this.tick, { type: 'throw', to, id: 1 }]); }
    }
    report(i) { const r = this.riders[i], e = r.events; r.events = []; return [this.tick, 0, says(r.x, r.v, r.done, this.turns[i]), e]; }
    hear(i, m) {
        const r = this.riders[i], [, , done, turn] = hears(m[2]);
        if (this.here[i]) { if (turn <= this.turns[i] || r.done && !done) { this.calls.late++; return; } if (r.done) { r.done = done; this.turns[i] = turn; return; } this.here[i] = false; }
        if (turn < this.turns[i] || this.off[i] && !done) return; this.turns[i] = turn;
        if (m[0] > this.tick) { this.wait[i].push(m); if (this.wait[i].length > 50) this.wait[i].shift(); } else this.take(i, m);
    }
    take(i, m) { const r = this.riders[i], [x, v, done] = hears(m[2]); if (r.done || m[0] <= this.heard[i] || !m[2].every(Number.isFinite)) return; this.heard[i] = m[0]; this.news[i] = this.tick; r.gone = false; r.v = v; r.x = x + (done ? 0 : v * Math.min(45, this.tick - m[0]) / 60); r.done = done; m[3].forEach(e => this.log[i].push(e)); }    leave(i) { this.off[i] = true; this.calls.leave.push(i); }
    adopt(i) { this.here[i] = true; this.turns[i]++; this.riders[i].gone = false; this.calls.adopt.push(i); }
    item(m) { this.items.push(m); }
}

// The real race, with a look at what it is given: whatever net.js hands over has to be good enough for it
function spy(race) {
    race.no = []; race.bad = 0; race.arms = new Set(); race.ends = new Set(); const hear = race.hear, item = race.item;
    race.hear = function (i, m) { const known = this.here[i] || this.far[i].left, ok = hear.call(this, i, m); if (!ok && !known) this.no.push(JSON.stringify(m).slice(0, 300)); return ok; };
    race.item = function (m) { const ok = item.call(this, m); if (!ok) this.no.push(JSON.stringify(m)); return ok; };
}

// ── a phone ──────────────────────────────────────────────────────────────────────────────────
class Memory { constructor(from) { this.m = new Map(from && from.m); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } }
const phones = [];
function phone(relay, o = {}) {
    const fast = o.fast || 1, zero = Date.now(), p = { seen: [], sent: [], got: [], lines: [], timers: new Set(), asleep: false, deaf: false, count: o.count ?? 20, games: [], shook: 0, listeners: new Set() };
    // The line, which can be cut without a word (deaf), or stand still with everything else (asleep)
    class Line {
        constructor(url) {
            this.held = []; this.cut = false; p.lines.push(this); p.urls = (p.urls || []).concat(url);
            this.real = new WebSocket(url);
            for (const k of ['message', 'close', 'error']) this.real.addEventListener(k, e => this.pass(k, k === 'message' ? { data: e.data } : { code: e.code }));
        }
        pass(k, e) { if (this.cut) return; if (p.asleep) { this.held.push([k, e]); return; } if (k === 'message') p.got.push(e.data); if (this['on' + k]) this['on' + k](e); }
        flush() { for (const [k, e] of this.held.splice(0)) this.pass(k, e); }
        get readyState() { return this.cut ? 1 : this.real.readyState; }
        send(t) { if (this.cut) return; p.sent.push([Date.now(), t]); this.real.send(t); }
        close(c) { this.shut = true; try { this.real.close(c); } catch { /* it was not open yet */ } }
    }
    p.store = o.store === undefined ? new Memory() : o.store;
    p.page = { visibilityState: 'visible', addEventListener: (k, f) => p.listeners.add(f), removeEventListener: (k, f) => p.listeners.delete(f) };
    p.net = SnowNet.make({
        relay: 'ws://localhost:' + relay.port, WebSocket: Line, document: p.page, navigator: { onLine: true }, now: () => zero + (Date.now() - zero) * fast,
        get sessionStorage() { if (p.store === 'throws') throw new Error('forbidden'); return p.store; }, location: o.location || null,
        setInterval: (f, ms) => { const t = setInterval(() => { if (!p.asleep) f(); }, ms / fast); p.timers.add(t); return t; }, clearInterval: t => { clearInterval(t); p.timers.delete(t); }
    });
    p.net.on = kind => { p.seen.push(kind); if (kind === 'go' && !o.idle) p.play(); };
    // The game: after the count one step for every sixtieth of a second, and whatever was missed at once
    p.play = () => {
        const s = p.net.start; clearInterval(p.loop); p.race = null;
        const race = o.real ? new S.Race({ ...s, hill: S.LEVELS[s.hill] }) : new Stand({ ...s, pace: o.pace, throws: o.throws });
        if (o.real) spy(race);
        race.from = s; p.games.push(race); let t0 = 0, ticks = 0; const go = Date.now() + p.count / fast;
        const bot = o.real ? S.makeBot({ sigma: o.sigma || 0.05 }, race.c, 5) : null;
        p.loop = setInterval(() => {
            if (p.asleep || Date.now() < go) return;
            if (!t0) { t0 = Date.now(); p.net.attach(race); p.race = race; }
            const due = (Date.now() - t0) * fast * 60 / 1000; while (ticks < due) { race.step(bot ? bot(race.riders[1], race.Ts[1]) : false); p.net.tick(); ticks++; if (o.watch) o.watch(p); }
        }, 4);
    };
    p.halt = () => { clearInterval(p.loop); p.net.close(); };
    p.sleep = () => { p.asleep = true; p.page.visibilityState = 'hidden'; };
    p.wake = () => { p.asleep = false; p.page.visibilityState = 'visible'; p.listeners.forEach(f => f()); p.lines.forEach(l => l.flush()); };
    p.cut = () => { const l = p.lines[p.lines.length - 1]; l.cut = true; return l; };       // no close, no answer. The relay still thinks he is there
    p.view = () => JSON.stringify(p.net.room.people.map(q => [q.seat, q.id, q.skill, q.at, q.here]));
    phones.push(p); return p;
}
const room = async (relay, list) => { let code = ''; for (const o of list) { const p = o.net ? o : phone(relay, o); if (o.id) p.net.mine({ id: o.id, skill: o.skill }); code = p.net.open(code) || code; await until(() => p.net.room.state === 'in'); } const some = phones.slice(-list.length); await until(() => some.every(p => p.net.room.people.length === list.length)); return some; };
const same = list => list.every(p => p.view() === list[0].view());
const times = p => { const r = p.games[p.games.length - 1], o = {}; r.from.seats.forEach((s, i) => { o[s] = r.riders[i].done ? +r.riders[i].done.toFixed(4) : 0; }); return JSON.stringify(o); };
const done = p => p.race && p.race.riders.every(r => r.done);
const LONG_WAIT = 15000;
const raw = (relay, code, who = 'rawtoken' + Math.random().toString(36).slice(2, 10)) => new Promise(ok => { const w = new WebSocket('ws://localhost:' + relay.port + '/room/' + code + '?who=' + who + '&v=1'); w.log = []; w.onmessage = e => w.log.push(e.data); w.onclose = () => { w.gone = true; }; w.onopen = () => ok(w); });

const tests = {
    async 'codes, links and where it may run'() {
        const N = SnowNet.make({ relay: 'ws://x' }), N2 = SnowNet.make({ location: { hostname: 'localhost', search: '?relay=8787', origin: 'http://localhost:8787', pathname: '/index.html' } });
        check('a code out of a link', N.code('#together=abcdefghij23') === 'abcdefghij23' && N.code('together=abcdefghij') === 'abcdefghij' && N.code('#x=1&together=abcdefghij23') === 'abcdefghij23');
        check('no code out of nonsense', ['', '#', '#together=', '#together=ABCDEFGHIJKL', '#together=abc', '#together=abcdefghij<b>', '#together=' + 'a'.repeat(17), null, undefined, 5, {}].every(x => N.code(x) === ''));
        check('on this computer the address bar may name a port', N2.can);
        check('elsewhere it may not', !SnowNet.make({ location: { hostname: 'example.com', search: '?relay=8787', origin: 'https://example.com', pathname: '/' } }).can && !SnowNet.make({ location: { hostname: 'localhost', search: '?relay=evil.example' } }).can);
        check('without a relay there is none of this', !SnowNet.make({ location: { hostname: 'localhost', search: '' } }).can && !SnowNet.make({ location: { hostname: 'example.com', search: '' } }).can && SnowNet.make({}).open() === '');
        const urls = [], site = SnowNet.make({ location: { hostname: 'sureshot125.github.io', origin: 'https://sureshot125.github.io', pathname: '/', search: '?relay=8787' }, WebSocket: class { constructor(u) { urls.push(u); this.readyState = 0; } close() { } } });
        check('on the game\'s own page there is one, and only the real one', site.can && !!site.open() && urls.length === 1 && /^wss:\/\/[a-z0-9.-]+\.workers\.dev\/room\/[a-z0-9]{10,16}\?who=/.test(urls[0]), urls); site.close();
        check('a wrong code opens nothing', N.open('ABC') === '' && N.open('../../etc') === '' && N.room.state === 'off');
        const relay = await serve({ port: 0 }), a = phone(relay, { location: { hostname: 'sureshot125.github.io', origin: 'https://sureshot125.github.io', pathname: '/games/snow-race/', search: '?skill=easy' } });
        const code = a.net.open(); check('a new code is 12 of the letters nobody mixes up', /^[a-km-np-z2-9]{12}$/.test(code), code);
        check('the link has no query and carries the code after #', a.net.room.link === 'https://sureshot125.github.io/games/snow-race/#together=' + code, a.net.room.link);
        check('the token goes to the relay, and is a proper one', /\?who=[a-zA-Z0-9]{8,32}&v=\d+$/.test(a.urls[0]), a.urls);
        for (const store of [null, 'throws']) { const b = phone(relay, { store }); b.net.open(code); check('it works without storage', await until(() => b.net.room.state === 'in')); check('and then the page never loads itself anew', b.net.renew() === false); b.halt(); }
        a.halt(); await relay.close();
    },
    async 'who is there'() {
        const relay = await serve({ port: 0, late: 20, shake: 20 }), a = phone(relay), b = phone(relay), c = phone(relay), d = phone(relay);
        a.net.mine({ id: 'papa', skill: 'hard' }); a.net.pick(3); const code = a.net.open(); await until(() => a.net.room.state === 'in');
        check('alone nobody can start', !a.net.ready() && !a.net.go(0));
        b.net.mine({ id: 'gigi', skill: 'easy' }); b.net.pick(5); b.net.open(code); c.net.mine({ id: 'coco' }); await until(() => b.net.room.people.length === 2); c.net.open(code);
        await until(() => [a, b, c].every(p => p.net.room.people.length === 3)); await sleep(150);
        check('all see the same people', same([a, b, c]), [a, b, c].map(p => p.view()));
        check('with what they picked', a.net.room.people.map(p => p.id + p.skill).join() === 'papahard,gigieasy,coconormal');
        check('my own place is marked, and only that', [a, b, c].every((p, i) => p.net.room.people.every(q => q.me === (q.seat === i))));
        check('whoever comes later takes the hill that was picked', [a, b, c].every(p => p.net.room.hill === 3), [a, b, c].map(p => p.net.room.hill));
        d.net.open(code); check('the fourth hears that it is full', await until(() => d.net.room.state === 'full')); await sleep(400); check('and does not try again', d.urls.length === 1 && !d.timers.size);
        a.net.pick(1); b.net.pick(2); c.net.pick(4); a.net.pick(5); await sleep(200); check('the last hill touched is everybody\'s', new Set([a, b, c].map(p => p.net.room.hill)).size === 1, [a, b, c].map(p => p.net.room.hill));
        b.net.mine({ id: 'papa' }); check('nobody can take what is taken', b.net.room.people[1].id === 'gigi' && b.net.taken().join() === 'papa,coco');
        b.net.mine({ id: 'stella', skill: 'hard' }); check('a change is seen by all', await until(() => same([a, b, c]) && a.net.room.people[1].id === 'stella' && a.net.room.people[1].skill === 'hard'));
        b.net.mine({ id: '<b>', skill: 7, at: {} }); b.net.mine(null); check('nonsense from the page changes nothing', b.net.room.people[1].id === 'stella');
        b.halt(); check('who leaves is gone at once', await until(() => a.net.room.people.length === 2, 500));
        check('a closed room is empty', b.net.room.state === 'off' && b.net.room.code === '' && !b.net.room.people.length);
        [a, c, d].forEach(p => p.halt()); await relay.close();
    },
    async 'the hill that was picked'() {
        // whoever made the room was away until his seat was empty, and meanwhile somebody came by the link
        for (const [what, touched, want] of [['nobody has touched one since', -1, 3], ['the other one has picked one since', 5, 5]]) {
            const relay = await serve({ port: 0, silent: 1000 }), a = phone(relay, { fast: 4 }), b = phone(relay, { fast: 4 }), code = a.net.open(); await until(() => a.net.room.state === 'in'); a.net.pick(3); await sleep(100); a.sleep(); await sleep(1200);
            b.net.open(code); await until(() => b.net.room.state === 'in'); check(what + ': he is alone there', b.net.room.people.length === 1 && b.net.room.seat === 1, b.net.room); if (touched >= 0) b.net.pick(touched);
            a.wake(); await until(() => [a, b].every(p => p.net.room.state === 'in' && p.net.room.people.length === 2)); await sleep(200); check(what + ': that one is everybody\'s', a.net.room.hill === want && b.net.room.hill === want, [a.net.room.hill, b.net.room.hill]);
            const c = phone(relay); c.net.open(code); await until(() => c.net.room.people.length === 3); await sleep(100); check(what + ': also for whoever comes then', [a, b, c].every(p => p.net.room.hill === want), [a, b, c].map(p => p.net.room.hill)); [a, b, c].forEach(p => p.halt()); await relay.close();
        }
        // picked while there is no line
        const relay = await serve({ port: 0 }), list = await room(relay, [{ id: 'papa' }, { id: 'gigi' }, { id: 'coco' }]), [a, b, c] = list; a.net.pick(2); await until(() => list.every(p => p.net.room.hill === 2));
        b.page.visibilityState = 'hidden'; b.lines[0].real.close(); await until(() => b.net.room.state === 'lost'); b.net.pick(4); await sleep(100); check('without a line only he knows', b.net.room.hill === 4 && a.net.room.hill === 2 && c.net.room.hill === 2);
        b.page.visibilityState = 'visible'; await until(() => b.net.room.state === 'in'); check('and then all of them', await until(() => list.every(p => p.net.room.hill === 4), 1000), list.map(p => p.net.room.hill)); await sleep(200); check('and it stays so', list.every(p => p.net.room.hill === 4), list.map(p => p.net.room.hill));
        a.net.pick(1); check('the next one counts again', await until(() => list.every(p => p.net.room.hill === 1), 1000), list.map(p => p.net.room.hill)); check('nothing went wrong inside', list.every(p => !p.net.errors)); list.forEach(p => p.halt()); await relay.close();
    },
    async 'names, and how the races stand'() {
        const first = p => { const r = p.race.riders, best = Math.min(...r.map(x => x.done || 1e9)); return r.flatMap((x, i) => x.done && x.done < best + 0.02 ? [i] : []); }, count = list => list.forEach(p => { p.net.won(first(p)); p.net.won(first(p)); });
        const cup = p => JSON.stringify(p.net.room.cup), names = p => p.net.room.people.map(q => q.name).join(), again = async (list, k) => { for (const p of list) if (p.net.start) p.net.mine({ at: 'lobby' }); await until(() => list.every(p => p.net.ready()), 8000); const n = list[0].net.room.n; const ok = list[k || 0].net.go(0); await until(() => list.every(p => p.net.start && p.net.start.n === n + 1 && p.race && p.race.from === p.net.start), 5000); return ok; };
        const relay = await serve({ port: 0 }), [a, b] = await room(relay, [{ id: 'papa', fast: 4, pace: 3 }, { id: 'gigi', fast: 4 }]);
        a.net.mine({ name: '  leo  martinez' }); check('a name arrives, cut to ten letters', await until(() => names(b) === 'LEO MARTIN,', 1000), names(b)); b.net.mine({ name: '\u202ejo\u0000' }); check('and nothing hidden in it', await until(() => names(a) === 'LEO MARTIN,JO', 1000), names(a)); b.net.mine({ name: 5 }); check('nonsense is no name', names(b) === 'LEO MARTIN,JO');
        check('three races, if nobody says otherwise', cup(a) === '{"of":3,"k":0,"w":[0,0,0],"b":0}' && cup(a) === cup(b), cup(a)); b.net.races(5); check('one says five: five for all', await until(() => [a, b].every(p => p.net.room.cup.of === 5), 1000)); check('but not nonsense', !a.net.races(0) && !a.net.races(21) && !a.net.races('3') && a.net.room.cup.of === 5);
        const c = phone(relay, { id: 'coco', fast: 4 }); c.net.mine({ id: 'coco', name: 'mia' }); c.net.open(a.net.room.code); check('who comes later knows it, and all the names', await until(() => c.net.room.cup.of === 5 && names(c) === 'LEO MARTIN,JO,MIA', 1500), [cup(c), names(c)]); c.halt(); await until(() => a.net.room.people.length === 2);
        a.net.races(3); await until(() => b.net.room.cup.of === 3); a.net.go(0); await until(() => a.race && b.race);
        check('the race knows who is who, by place', a.net.start.names.join() === 'JO,LEO MARTIN,' && b.net.start.names.join() === 'LEO MARTIN,JO,', [a.net.start.names, b.net.start.names]); check('and that it is the first of three', JSON.stringify(a.net.start.races) === '{"of":3,"k":1,"wins":[0,0,0]}', a.net.start.races);
        b.net.mine({ name: 'joan' }); check('a name can still change on the way', await until(() => a.net.start.names[0] === 'JOAN' && b.net.start.names[1] === 'JOAN', 1000), a.net.start.names);
        await until(() => done(a) && done(b), LONG_WAIT); await sleep(200); count([a, b]); await sleep(100); check('who was first has one, and it is counted once', cup(a) === '{"of":3,"k":1,"w":[1,0,0],"b":0}' && cup(a) === cup(b), [cup(a), cup(b)]);
        // one comes in, and rides along
        const d = phone(relay, { id: 'coco', fast: 4, pace: -1 }); d.net.mine({ id: 'coco' }); d.net.open(a.net.room.code); check('who comes in between knows how it stands', await until(() => cup(d) === cup(a), 1500), cup(d));
        await again([a, b, d], 2); check('the second of three, whoever says GO', [a, b, d].every(p => p.net.start.races.k === 2 && p.net.start.races.wins[p.net.start.seats.indexOf(0)] === 1), [a, b, d].map(p => p.net.start.races)); await until(() => [a, b, d].every(done), LONG_WAIT); await sleep(200); count([a, d]);
        check('one phone that has counted is enough for the others', await until(() => cup(b) === '{"of":3,"k":2,"w":[2,0,0],"b":0}', 1000), cup(b)); count([b]); check('and it is still counted once', cup(b) === cup(a));
        // somebody else on the seat of the one who has won; and the same one again
        const code = a.net.room.code; a.net.close(); clearInterval(a.loop); await until(() => b.net.room.people.length === 2); a.net.mine({ name: 'leo martin' }); a.net.open(code); await until(() => a.net.room.people.length === 3, 2000); await sleep(150); check('whoever comes back has what he had', a.net.room.seat === 0 && [a, b, d].every(p => p.net.room.cup.w[0] === 2), [a, b, d].map(cup));
        a.net.close(); await until(() => b.net.room.people.length === 2); const e = phone(relay, { fast: 4, pace: 3 }); e.net.mine({ id: 'papa', name: 'ben' }); e.net.open(code); await until(() => e.net.room.people.length === 3, 2000); check('a new one begins at nought', e.net.room.seat === 0 && await until(() => [b, d, e].every(p => p.net.room.cup.w[0] === 0), 1000), [e.net.room.seat, cup(b), cup(d), cup(e)]);
        await again([b, d, e]); check('the third of three', b.net.start.races.k === 3); await until(() => [b, d, e].every(done), LONG_WAIT); await sleep(200); count([b, d, e]); await again([b, d, e], 1); check('and then the first of three again', [b, d, e].every(p => JSON.stringify(p.net.start.races) === '{"of":3,"k":1,"wins":[0,0,0]}'), [b, d, e].map(p => p.net.start.races));
        await until(() => [b, d, e].every(done), LONG_WAIT); await sleep(200); count([b, d, e]); await sleep(100); b.net.races(7); await until(() => [d, e].every(p => p.net.room.cup.of === 7)); count([b, d, e]); await sleep(100); check('begun anew, the race before no longer counts', [b, d, e].every(p => cup(p) === '{"of":7,"k":0,"w":[0,0,0],"b":0}'), [b, d, e].map(cup));
        // the computer rider wins, and an older phone says GO, which knows nothing of all this
        e.halt(); await until(() => b.net.room.people.length === 2); [b, d].forEach(p => p.net.mine({ at: 'lobby' })); await until(() => b.net.ready(), 5000); const old = b.net.room.n + 1; b.lines.at(-1).real.send('!' + JSON.stringify({ go: { n: old, seed: 5, hill: 0, seats: { 1: 'gigi', 2: 'coco' } } })); await until(() => b.net.start && b.net.start.n === old && d.net.start && d.net.start.n === old && b.race && b.race.from === b.net.start);
        check('a GO without it: the next one all the same', b.net.start.races.k === 1 && d.net.start.races.k === 1 && b.net.start.races.of === 7, [b.net.start.races, d.net.start.races]); [b, d].forEach(p => p.net.won([p.net.start.ids.indexOf('snowman')])); await sleep(100); check('the computer rider can win one as well', cup(b) === '{"of":7,"k":1,"w":[0,0,0],"b":1}' && cup(b) === cup(d), [cup(b), cup(d)]);
        const w = await raw(relay, code), was = cup(b); for (const j of [0, null, 'x', [], {}, { of: 3 }, { of: 1e9, k: 0, w: [0, 0, 0], b: 0, c: 3 }, { of: 3, k: 1, w: [9, 0, 0], b: 0, c: 3 }, { of: 3, k: 1, w: [0, 0], b: 0, c: 3 }, { of: 3, k: 1, w: [1, 0, 0], b: 0, c: 1e15 }, { of: 3, k: 1, w: '111', b: 0, c: 3 }]) { w.send(JSON.stringify({ me: { id: 'papa', skill: 'easy', at: 'lobby', v: 1, n: old, hill: 0, g: 0, name: j, cup: j } })); w.send(JSON.stringify({ races: j })); await sleep(25); }
        check('nonsense about it changes nothing', cup(b) === was && cup(d) === was && ![b, d].some(p => p.net.errors), [cup(b), String(b.net.oops)]); w.send(JSON.stringify({ me: { id: 'papa', skill: 'easy', at: 'lobby', v: 1, n: old, hill: 0, g: 0 } })); check('an older phone has no name, and is there', await until(() => b.net.room.people.length === 3 && b.net.room.people[0].name === '', 1000)); w.close(); [a, b, c, d, e].forEach(p => p.halt()); await relay.close();
    },
    async 'the count, when somebody vanishes, moves or comes back late'() {
        const wins = p => JSON.stringify(p.net.room.cup.w), home = async list => { await until(() => list.every(done), LONG_WAIT); await sleep(200); }, won = (p, s) => p.net.won([p.net.start.seats.indexOf(s)]), gone = p => { clearInterval(p.loop); p.sleep(); p.lines.at(-1).real.close(); };
        const relay = await serve({ port: 0 }), three = async () => { const list = await room(relay, [{ id: 'papa', fast: 4 }, { id: 'gigi', fast: 4 }, { id: 'coco', fast: 4 }]); list.forEach((p, i) => p.net.mine({ name: ['LEO', 'MIA', 'BEN'][i] })); list[0].net.go(0); await until(() => list.every(p => p.race)); await home(list); return list; };
        {   // it was somebody else after all: whoever is back in the waiting room hears it too
            const list = await three(), [a, b, c] = list; won(a, 0); c.net.mine({ at: 'lobby' }); check('one has counted', await until(() => wins(c) === '[1,0,0]', 1000), wins(c)); won(a, 1); won(b, 1);
            check('and counts otherwise when he knows better: also for whoever is in the waiting room', await until(() => list.every(p => wins(p) === '[0,1,0]'), 1500), list.map(wins)); await sleep(300); check('and it stays so', list.every(p => wins(p) === '[0,1,0]'), list.map(wins));
            // one goes without a word, and a stranger gets his seat
            const code = a.net.room.code; gone(b); await until(() => a.net.room.people.length === 2); const e = phone(relay, { fast: 4 }); e.net.mine({ id: 'mama', name: 'ZOE' }); e.net.open(code); await until(() => e.net.room.people.length === 3, 2000);
            check('a stranger on the seat of somebody who vanished has won nothing', e.net.room.seat === 1 && await until(() => [a, c, e].every(p => wins(p) === '[0,0,0]'), 1000), [e.net.room.seat, wins(a), wins(c), wins(e)]); [a, b, c, e].forEach(p => p.halt());
        }
        {   // he vanished and is back: it is still his
            const list = await three(), [a, b, c] = list, code = a.net.room.code; list.forEach(p => won(p, 1)); b.lines.at(-1).real.close(); await sleep(800); await until(() => list.every(p => p.net.room.people.length === 3), 5000); await sleep(200); check('a line that breaks costs nobody what he has won', list.every(p => wins(p) === '[0,1,0]'), list.map(wins)); list.forEach(p => p.halt());
        }
        {   // two without a name who would both like to be the same one
            const [a, b] = await room(relay, [{ id: 'papa', fast: 4 }, { id: 'gigi', fast: 4 }]), code = a.net.room.code; b.net.mine({ id: 'papa' }); a.net.go(0); await until(() => a.race && b.race); await home([a, b]); [a, b].forEach(p => won(p, 1)); check('without a name', wins(a) === '[0,1,0]' && wins(b) === '[0,1,0]');
            const c = phone(relay, { fast: 4, store: b.store }); b.net.close(); clearInterval(b.loop); await until(() => a.net.room.people.length === 1); c.net.mine({ id: a.net.room.people[0].id }); c.net.mine({ id: 'gigi' }); c.net.open(code); await until(() => c.net.room.people.length === 2); await sleep(200); check('and back again as the same one: it is still his', wins(a) === '[0,1,0]' && wins(c) === '[0,1,0]', [a.view(), wins(a), wins(c)]); [a, b, c].forEach(p => p.halt());
        }
        {   // the same player in a new tab gets another seat
            const [a, b] = await room(relay, [{ id: 'papa', fast: 4 }, { id: 'gigi', fast: 4 }]), code = a.net.room.code; a.net.mine({ name: 'LEO' }); await until(() => b.net.room.people[0].name === 'LEO'); a.net.go(0); await until(() => a.race && b.race); await home([a, b]); [a, b].forEach(p => won(p, 0));
            const c = phone(relay, { fast: 4 }); a.net.close(); clearInterval(a.loop); await until(() => b.net.room.people.length === 1); c.net.mine({ id: 'papa', name: 'LEO' }); c.net.open(code); await until(() => c.net.room.people.length === 2); check('in a new tab he has another seat, and brings along what he has won', c.net.room.seat === 2 && await until(() => wins(b) === '[0,0,1]' && wins(c) === '[0,0,1]', 1500), [c.net.room.seat, wins(b), wins(c)]);
            b.net.mine({ at: 'lobby' }); await until(() => c.net.ready(), 8000); c.net.go(0); await until(() => c.net.start && b.net.start.n === 2); check('also in the next race', c.net.start.races.wins[1] === 1 && b.net.start.races.wins[b.net.start.seats.indexOf(2)] === 1 && c.net.start.races.k === 2, [c.net.start.races, b.net.start.races]); check('nothing went wrong inside', ![a, b, c].some(p => p.net.errors), String(b.net.oops)); [a, b, c].forEach(p => p.halt());
        }
        await relay.close();
    },
    async 'the same character twice'() {
        for (const late of [0, 60]) {
            const relay = await serve({ port: 0, late, shake: late }), list = [0, 1, 2].map(() => phone(relay)); list.forEach(p => p.net.mine({ id: 'papa' }));
            const code = list[0].net.open(); list[1].net.open(code); list[2].net.open(code);
            await until(() => list.every(p => p.net.room.people.length === 3)); await until(() => same(list), 2000); await sleep(400);
            const ids = list[0].net.room.people.map(p => p.id);
            check('three papas at one moment: three different ones, the same on every phone, ' + late + ' ms', same(list) && new Set(ids).size === 3, list.map(p => p.view())); check('the lowest seat keeps it', ids[0] === 'papa');
            list.forEach(p => p.halt()); await relay.close();
        }
    },
    async 'GO'() {
        const relay = await serve({ port: 0, late: 30, shake: 40 });
        for (let round = 0; round < 3; round++) {
            const list = await room(relay, [{ id: 'papa', idle: true }, { id: 'gigi', idle: true, skill: 'easy' }].concat(round === 1 ? [{ id: 'coco', idle: true }] : [])), [a, b] = list;
            await until(() => list.every(p => p.net.ready())); check('two or three are in: it can begin', list.every(p => p.net.ready()));
            check('two tap GO at one moment', a.net.go(1) && b.net.go(4)); await until(() => list.every(p => p.net.start)); await sleep(250);
            check('everybody has one race, and the same', list.every(p => p.seen.filter(k => k === 'go').length === 1) && new Set(list.map(p => p.net.start.n + ' ' + p.net.start.seed + ' ' + p.net.start.hill)).size === 1, list.map(p => p.net.start));
            check('everybody is number 1 at home', list.every((p, i) => p.net.start.seats[1] === i && p.net.start.mark === i && p.net.start.ids[1] === ['papa', 'gigi', 'coco'][i] && p.net.start.me === p.net.start.ids[1]));
            check('the others in the order of the seats', list.every(p => p.net.start.seats[0] < p.net.start.seats[2]) && new Set(list.map(p => p.net.start.ids.map((id, i) => p.net.start.seats[i] + id).sort().join())).size === 1);
            check('one phone has the computer rider, if there is one', round === 1 ? list.every(p => p.net.start.here.join() === 'false,true,false' && !p.net.start.ids.includes('snowman')) : a.net.start.here.join() === 'false,true,true' && b.net.start.here.join() === 'false,true,false' && a.net.start.ids[2] === 'snowman', list.map(p => p.net.start));
            check('while somebody races nobody can say GO', list.every(p => !p.net.ready() && !p.net.go(2)));
            list.forEach(p => p.halt()); await sleep(150);
        }
        // straight at the relay, with a number that is not next and with things that are no GO at all
        const [a, b] = await room(relay, [{ id: 'papa', idle: true }, { id: 'gigi', idle: true }]), w = await raw(relay, a.net.room.code), fine = { n: 1, seed: 5, hill: 2, seats: { 0: 'papa', 1: 'gigi' } };
        for (const go of [{ n: 0 }, { n: 2 }, { n: 1e300 }, { n: '1' }, { seed: -1 }, { seed: 1e12 }, { seed: 'x' }, { hill: 9 }, { hill: 0.5 }, { hill: '__proto__' }, { seats: [] }, { seats: { 0: 'papa' } }, { seats: { 0: 'papa', 1: 'papa' } }, { seats: { 0: 'papa', 1: '<img>' } }, { seats: { 0: 'papa', 1: 'gigi', 7: 'coco' } }, { seats: { 0: 'papa', 1: 'snowman' } }, { seats: null }]) w.send('!' + JSON.stringify({ go: { ...fine, ...go } }));
        w.send('!{"go":null}'); w.send('!{"go":{"n":1,"seed":5,"hill":2,"seats":{"0":"papa","__proto__":"gigi"}}}'); await sleep(250);
        check('an old number, or a broken GO, starts nothing', !a.net.start && !b.net.start && a.net.room.n === 0);
        w.send('!' + JSON.stringify({ go: fine })); check('a proper one does', await until(() => a.net.start && b.net.start));
        w.send('!' + JSON.stringify({ go: { ...fine, seed: 6 } })); await sleep(150); check('and the same number again does not', a.net.start.seed === 5 && b.net.start.seed === 5);
        check('nothing went wrong inside', a.net.errors + b.net.errors === 0, String(a.net.oops)); w.close(); a.halt(); b.halt(); await relay.close();
    },
    async 'a whole race, and somebody who comes in the middle'() {
        const relay = await serve({ port: 0, late: 30, shake: 30 }), [a, b] = await room(relay, [{ id: 'papa', pace: 1, throws: true }, { id: 'gigi', pace: 2, throws: true }]);
        a.net.go(2); await until(() => a.race && b.race); await sleep(800);
        const c = phone(relay); c.net.mine({ id: 'coco' }); c.net.open(a.net.room.code); await until(() => c.net.room.people.length === 3);
        check('he sees that they are racing, and waits', c.net.room.people.filter(p => p.at === 'race').length === 2 && !c.net.ready() && !c.net.start && !c.net.go(0), c.net.room);
        check('and they see him, in the seat of the computer rider, and ride on', await until(() => a.net.room.people.length === 3, 1000) && !a.race.calls.leave.length && a.race.tick > 40, [a.net.room, a.race.calls, a.race.tick]);
        check('everybody comes home', await until(() => done(a) && done(b), LONG_WAIT)); check('with the same times on both phones', times(a) === times(b), [times(a), times(b)]);
        check('what has happened has come over, with the seats turned into places', a.race.log[0].some(e => e[1].type === 'finish') && a.race.log[0].some(e => e[1].type === 'throw' && isFinite(e[1].to)) && b.race.items.length > 3 && b.race.items.every(m => m.from === 0 && m.to === 1 || m.from === 0 && m.to === 2), b.race.items[0]);
        check('nobody spoke for a rider who is worked out here', a.race.calls.late + b.race.calls.late === 0);
        const say = p => p.sent.filter(([, t]) => t.includes('"r":')).length; const was = say(b); await sleep(2300); check('the finish is said again about once a second', say(b) - was >= 1 && say(b) - was <= 4, say(b) - was);
        const [x] = b.race.riders.map(r => r.done); const w = JSON.stringify({ r: [[1, [99999, 0, says(1, 1, 0), []]]], n: 1 }); b.lines[0].real.send(w); b.lines[0].real.send(JSON.stringify({ r: [[1, [99999, 0, says(1, 1, 7), []]]], n: 1 })); await sleep(200);
        check('nothing said later changes a finish', times(a) === times(b) && b.race.riders[0].done === x);
        check('then the next one can start, and he is in it', await until(() => c.net.ready()) && c.net.go(5) && await until(() => [a, b, c].every(p => p.net.start && p.net.start.n === 2)) && !c.net.start.ids.includes('snowman'));
        await until(() => [a, b, c].every(p => p.race && p.race.from.n === 2)); c.net.mine({ at: 'lobby' }); check('who goes back to the lobby in the middle is out of this race', await until(() => a.race.calls.leave.length === 1 && b.race.calls.leave.length === 1) && !c.net.start, [a.race.calls, b.race.calls]);
        await until(() => a.race.riders[1].done && b.race.riders[1].done, LONG_WAIT); check('and holds nobody up', await until(() => a.net.ready(), 6000));
        check('nothing went wrong inside', [a, b, c].every(p => !p.net.errors), String(a.net.oops || b.net.oops || c.net.oops)); [a, b, c].forEach(p => p.halt()); await relay.close();
    },
    async 'a finish is never lost'() {
        const relay = await serve({ port: 0, late: 20 }), [a, b, c] = await room(relay, [{ id: 'papa', pace: 5 }, { id: 'gigi', pace: 0 }, { id: 'coco', pace: 1 }]);
        a.net.go(0); await until(() => a.race && b.race && c.race && a.race.riders[1].x > LONG * 0.7, LONG_WAIT);
        const l = b.lines[0]; l.real.close(); l.cut = true; b.net.room.state; b.lines[0].onclose({ code: 1006 }); const block = b.net; b.asleepLine = true;      // his line breaks just before the first one is home...
        const keep = WebSocket; globalThis.WebSocket = class { constructor() { setTimeout(() => this.close && this.f && this.f({ code: 1006 }), 5); } addEventListener(k, f) { if (k === 'close') this.f = f; } close() {} get readyState() { return 3; } };
        await until(() => a.race.riders[1].done && c.race.riders.some(r => r.id === 'papa' && r.done), LONG_WAIT); await sleep(100); a.halt(); await sleep(200);      // ...who leaves at once, for good
        check('he knows nothing of it yet', !b.race.riders[0].done && block.room.state === 'lost', block.room.state); globalThis.WebSocket = keep;
        check('he is back', await until(() => b.net.room.state === 'in', 6000)); check('and hears it from the third one', await until(() => b.race.riders[0].done, 3000));
        await until(() => done(b) && done(c), LONG_WAIT); check('all times agree', times(b) === times(c) && times(b) !== '{}' && !times(b).includes(':0,'), [times(b), times(c)]);
        check('nothing went wrong inside', !b.net.errors && !c.net.errors, String(b.net.oops || c.net.oops)); b.halt(); c.halt(); await relay.close();
    },
    async 'a line that dies without a word'() {
        const relay = await serve({ port: 0 }), [a, b] = await room(relay, [{ id: 'papa', fast: 4, pace: -7.5 }, { id: 'gigi', fast: 4, pace: -7 }]);      // slow riders: 20 s and more
        b.net.go(0); await until(() => a.race && b.race); await sleep(300); const t = Date.now(); b.cut();
        check('it is noticed', await until(() => b.net.room.state === 'lost', 3000)); const took = (Date.now() - t) * 4; check('within 4 to 6.5 seconds', took > 3500 && took < 6800, took);
        check('and he is back in the same seat', await until(() => b.net.room.state === 'in', 2000) && b.net.room.seat === 1); check('the race went on', b.race.tick > 300 && !a.race.calls.leave.length);
        await until(() => done(a) && done(b), LONG_WAIT); check('and ends alike', times(a) === times(b), [times(a), times(b)]); check('nothing went wrong inside', !a.net.errors && !b.net.errors, String(a.net.oops || b.net.oops));
        a.halt(); b.halt(); await relay.close();
    },
    async 'the relay is started anew in the middle of a race'() {
        const first = await serve({ port: 0 }), port = first.port, list = await room(first, [{ id: 'papa', fast: 3, pace: -5 }, { id: 'gigi', fast: 3, pace: -5.2 }, { id: 'coco', fast: 3, pace: -5.4 }]), [a, b, c] = list;
        a.net.go(0); await until(() => list.every(p => p.race)); await sleep(300); list.forEach(p => { p.page.visibilityState = 'hidden'; }); await first.close(); await until(() => list.every(p => p.net.room.state === 'lost'));
        const relay = await serve({ port }); for (const p of [c, a, b]) { p.page.visibilityState = 'visible'; await until(() => p.net.room.state === 'in'); }       // it knows nobody, and they come back in another order
        check('everybody has his own seat', list.map(p => p.net.room.seat).join() === '0,1,2', list.map(p => p.net.room.seat)); check('because he said which', list.every((p, i) => !p.urls[0].includes('was') && p.urls[p.urls.length - 1].endsWith('&was=' + i)), list.map(p => p.urls));
        await until(() => list.every(done), LONG_WAIT); check('all come home, with the same times', list.every(done) && new Set(list.map(times)).size === 1, list.map(times)); check('nothing went wrong inside', list.every(p => !p.net.errors)); list.forEach(p => p.halt()); await relay.close();
    },
    async 'back on the line: what I worked out alone may be wrong'() {
        const relay = await serve({ port: 0 }), [a, b] = await room(relay, [{ id: 'papa', pace: -5 }, { id: 'gigi', pace: -5 }]); a.net.go(0); await until(() => a.race && b.race); await sleep(200);
        check('at first there is no doubt', !a.race.unsure); a.page.visibilityState = 'hidden'; a.lines[0].real.close(); await until(() => a.net.room.state === 'lost'); await sleep(300); a.page.visibilityState = 'visible'; await until(() => a.net.room.state === 'in'); const t = Date.now();
        check('he waits for a moment what the others say', a.race.unsure === true, a.race.unsure); await until(() => !a.race.unsure, 3000); check('and not for long', Date.now() - t > 600 && Date.now() - t < 1500, Date.now() - t); check('nothing went wrong inside', !a.net.errors && !b.net.errors); a.halt(); b.halt(); await relay.close();
    },
    async 'the last seat, and the same person once more'() {
        const relay = await serve({ port: 0 }), [a, b, c] = await room(relay, [{ id: 'papa' }, { id: 'gigi' }, { id: 'coco' }]), d = phone(relay); d.net.open(a.net.room.code, 300); check('he can wait before he opens the line', !d.urls && d.net.room.state === 'joining'); c.halt();
        check('and has the seat that his other page has left', await until(() => d.net.room.state === 'in' || d.net.room.state === 'full', 2000) && d.net.room.state === 'in' && d.net.room.seat === 2, d.net.room); [a, b, d].forEach(p => p.halt()); await relay.close();
    },
    async 'asleep for 20 seconds'() {
        for (const [what, dead] of [['the line lives', false], ['the line is dead', true]]) {
            const relay = await serve({ port: 0 }), [a, b] = await room(relay, [{ id: 'papa', fast: 4, pace: -8 }, { id: 'gigi', fast: 4, pace: -7.9 }]);
            b.net.go(0); await until(() => a.race && b.race); await sleep(300); a.sleep(); if (dead) a.cut(); await sleep(1300);
            check(what + ': the other phone takes the computer rider', b.race.calls.adopt.length === 1 && b.race.riders[0].gone, b.race.calls); await sleep(3700);
            const n = a.sent.length; a.wake(); await sleep(30); check(what + ': he wakes up and has caught up', a.race.tick > 1000); check(what + ': without shouting', a.sent.length - n < 45, a.sent.length - n);
            check(what + ': he is in, at once', await until(() => a.net.room.state === 'in' && !b.race.riders[0].gone, 900), [a.net.room.state, b.race.riders[0].gone]);
            check(what + ': one of them has the computer rider, not both', await until(() => a.race.here.filter(Boolean).length + b.race.here.filter(Boolean).length === 3 || a.race.riders[2].done > 0 && a.race.riders[2].done === b.race.riders[2].done, 1500), [a.race.here, b.race.here, times(a), times(b)]);
            check(what + ': nobody was thrown out', !a.got.includes('4008') && a.lines.length <= (dead ? 2 : 1), a.lines.length);
            await until(() => done(a) && done(b), LONG_WAIT); check(what + ': the times agree', times(a) === times(b), [times(a), times(b)]); check(what + ': nothing went wrong inside', !a.net.errors && !b.net.errors, String(a.net.oops || b.net.oops));
            a.halt(); b.halt(); await relay.close();
        }
    },
    async 'no relay at all'() {
        const relay = await serve({ port: 0 }), port = relay.port; await relay.close();
        const a = phone({ port }, { fast: 6 }), t = Date.now(); a.net.open(); check('it tries', a.net.room.state === 'joining'); check('and gives up', await until(() => a.net.room.state === 'off', 4000)); const took = (Date.now() - t) * 6;
        check('after 12 seconds', took > 11500 && took < 14500, took); check('it tried again and again, less and less often', a.urls.length >= 4 && a.urls.length <= 7, a.urls.length); check('the room is still there to come to', a.net.room.code.length === 12);
        const again = await serve({ port }); check('and if the relay turns up, he is in', await until(() => a.net.room.state === 'in', 3000)); check('nothing went wrong inside', !a.net.errors, String(a.net.oops)); a.halt(); await again.close();
    },
    async 'the lowest seat leaves in the middle'() {
        for (const how of ['LEAVE', 'cut off and back']) {
            const relay = await serve({ port: 0, late: 10 }), [a, b, c] = await room(relay, [{ id: 'papa', pace: -5, fast: 3 }, { id: 'gigi', pace: -5.5, fast: 3 }, { id: 'coco', pace: -6, fast: 3 }]); c.halt(); await until(() => a.net.room.people.length === 2);
            const d = phone(relay, { pace: -5, fast: 3 }); void d;
            a.net.go(0); await until(() => a.race && b.race); await sleep(400); const at = b.race.riders[2].x; check(how + ': the computer rider is on the lowest seat', a.race.here[2] && !b.race.here[2] && at > 1, a.race.here);
            if (how === 'LEAVE') { a.halt(); check(how + ': the next one has him at once', await until(() => b.race.here[2], 400)); }
            else {
                const l = a.cut(); l.real.close(); check(how + ': the next one has him at once', await until(() => b.race.here[2], 400));
                check(how + ': the first one is back', await until(() => a.net.room.state === 'lost', 3500) && await until(() => a.net.room.state === 'in', 2000)); check(how + ': and has let go of him', await until(() => !a.race.here[2], 1000), [a.race.here, b.race.here]);
            }
            check(how + ': he goes on from where he was', b.race.riders[2].x >= at); await until(() => b.race.riders[1].done && b.race.riders[2].done, LONG_WAIT); check(how + ': and comes home', b.race.riders[2].done > 0);
            if (how !== 'LEAVE') { await until(() => done(a) && done(b), LONG_WAIT); check(how + ': the times agree', times(a) === times(b), [times(a), times(b)]); }
            check(how + ': nothing went wrong inside', !a.net.errors && !b.net.errors, String(a.net.oops || b.net.oops)); [a, b, d].forEach(p => p.halt()); await relay.close();
        }
        // three persons, no computer rider: nobody adopts anybody
        const relay = await serve({ port: 0 }), list = await room(relay, [{ id: 'papa' }, { id: 'gigi' }, { id: 'coco' }]); list[1].net.go(0); await until(() => list.every(p => p.race)); await sleep(200); list[0].halt(); await sleep(300);
        check('three persons: nobody is taken over, and he is gone for good', list.slice(1).every(p => !p.race.calls.adopt.length && p.race.calls.leave.length === 1)); list.forEach(p => p.halt()); await relay.close();
    },
    async 'an older version'() {
        const relay = await serve({ port: 0 }), [a, b] = await room(relay, [{ id: 'papa' }, { id: 'gigi' }]); a.net.go(0); await until(() => a.race && b.race);
        const w = await raw(relay, a.net.room.code); w.send(JSON.stringify({ me: { v: 2, what: 'ever' } })); await sleep(250); check('a newer one does not take anybody out of his race', a.net.room.state === 'in' && a.race.tick > 5);
        await until(() => done(a) && done(b), LONG_WAIT); check('after it the older one knows it is old', await until(() => a.net.room.state === 'old' && b.net.room.state === 'old', 3000), [a.net.room.state, b.net.room.state]); check('and has left the room', !a.timers.size && await until(() => w.log.filter(t => t.startsWith('{"out"')).length === 2, 1000));
        check('the page may load itself anew once', a.net.renew() === true && a.net.renew() === false); w.close(); await sleep(50);
        const c = phone(relay); const code = c.net.open(); await until(() => c.net.room.state === 'in'); const o = await raw(relay, code); o.send(JSON.stringify({ me: { id: 'gigi', skill: 'easy', at: 'lobby', v: 0.5, n: 0, hill: 0, g: 0 } })); await sleep(100);
        check('somebody who makes no sense is not in the list', c.net.room.state === 'in' && c.net.room.people.length === 1); o.close(); [a, b, c].forEach(p => p.halt()); await relay.close();
    },
    async 'a copied tab'() {
        const relay = await serve({ port: 0 }), [a, b] = await room(relay, [{ id: 'papa' }, { id: 'gigi' }]), twin = phone(relay, { store: new Memory(a.store) });
        twin.net.mine({ id: 'papa' }); twin.net.open(a.net.room.code); check('the copy has the seat', await until(() => twin.net.room.state === 'in') && twin.net.room.seat === 0); check('the first one stops', await until(() => a.net.room.state === 'off')); await sleep(700);
        check('and they don\'t throw each other out for ever', a.urls.length === 1 && twin.urls.length === 1 && b.net.room.people.length === 2, [a.urls.length, twin.urls.length]);
        a.net.open(twin.net.room.code); check('if he wants to come in again he is somebody else', await until(() => a.net.room.state === 'in') && a.net.room.seat === 2 && await until(() => b.net.room.people.length === 3)); [a, b, twin].forEach(p => p.halt());
        // the same tab loads itself anew in the middle of a race
        const [c, d] = await room(relay, [{ id: 'papa', pace: -5 }, { id: 'gigi', pace: -5 }]); c.net.go(0); await until(() => c.race && d.race); await sleep(200); c.lines[0].real.close(); clearInterval(c.loop); c.lines[0].cut = true; c.net.close();
        const e = phone(relay, { store: c.store }); e.net.mine({ id: 'papa' }); e.net.open(d.net.room.code); await until(() => e.net.room.people.length === 2);
        check('a page that was loaded anew has its seat again, and is out of the race', e.net.room.seat === 0 && await until(() => d.race.calls.leave.length === 1) && !e.net.start && !e.net.ready(), [e.net.room.seat, d.race.calls]); check('the other one has the computer rider', await until(() => d.race.here[2], 1000));
        await until(() => d.race.riders[1].done && d.race.riders[2].done, LONG_WAIT); check('and then both can go again', await until(() => e.net.ready(), 6000) && e.net.go(1) && await until(() => e.net.start && e.net.start.n === 2 && d.net.start.n === 2), e.net.room); [c, d, e].forEach(p => p.halt()); await relay.close();
    },
    async 'broken and malicious messages'() {
        const relay = await serve({ port: 0 }), [a, b] = await room(relay, [{ id: 'papa', pace: -7 }, { id: 'gigi', pace: -7.1 }]), w = await raw(relay, a.net.room.code), slow = async list => { for (const x of list) { w.send(x); await sleep(12); } };
        const long = 'x'.repeat(4000), junk = [0, 1, -1, 7, 1e300, null, true, '', 'a', '<img src=x onerror=alert(1)>', long, [], [[]], {}, { a: 1 }, [null], '__proto__', 'constructor', { __proto__: null }];
        a.net.go(0); await until(() => a.race && b.race); await sleep(50); const before = JSON.stringify(a.net.start), x = [];
        for (const k of ['me', 'go', 'r', 'i', 'f', 'n', 'hill', 'bye', 'zzz']) for (const j of junk) x.push(JSON.stringify({ [k]: j, n: 1 }));
        for (const k of ['id', 'skill', 'at', 'n', 'hill', 'p', 'g', 'q', 'v']) for (const j of junk) x.push(JSON.stringify({ me: { id: 'coco', skill: 'easy', at: 'lobby', v: 1, n: 1, hill: 0, g: 0, q: 1, [k]: j } }));
        for (const j of junk) x.push(JSON.stringify({ r: [[0, j]], n: 1 }), JSON.stringify({ r: [[j, [1, 0, says(1, 1, 9), []]]], n: 1 }), JSON.stringify({ r: [[2, [1, 0, says(1, 1, 9, j), []]]], n: 1 }), JSON.stringify({ i: [j], n: 1 }), JSON.stringify({ i: [{ k: 'arm', id: 1, kind: 'snowball', from: j, to: j }], n: 1 }), JSON.stringify({ i: [{ k: j, id: j, how: j, secs: j }], n: 1 }), JSON.stringify({ f: [[j, j]], n: 1 }));
        x.push('{"__proto__":{"x":1}}', '{"me":{"__proto__":{"id":"coco"}}}', '['.repeat(2000) + ']'.repeat(2000), '[0,{"r":[]}]', ...[0, 1, 2].map(s => JSON.stringify({ r: [[s, [5, 0, says(1, 1, 9), [[1, { type: 'x', from: 9, to: 'length' }]]]]], n: 1 })), '{"bye":1}', '{"hi":{"seat":2,"seats":[]}}', '{"out":0}', 'nonsense', '{"r":[[0,[5,0,[1,1');
        await slow(x);
        const line = a.lines[0], from = t => { line.pass('message', { data: t }); };       // and what no relay would ever send
        for (const j of junk) { from(j); from(JSON.stringify(j)); from(JSON.stringify([j, j])); from(JSON.stringify([1, j])); from(JSON.stringify({ in: j })); from(JSON.stringify({ hi: j })); from(JSON.stringify({ hi: { seat: j, seats: j } })); } from('{"hi":{"seat":0,"seats":[0,1,1,1,"x",{},9]}}'); await sleep(150);
        check(x.length + ' of them: no error', a.net.errors + b.net.errors === 0, String(a.net.oops && a.net.oops.stack || b.net.oops && b.net.oops.stack)); check('the race is the same one, and goes on', JSON.stringify(a.net.start) === before && a.race.tick > 100);
        check('nobody is home because a stranger said so', !a.race.riders[0].done && !b.race.riders[0].done && a.race.riders[2].done !== 9, a.race.riders.map(r => r.done)); check('nothing was thrown in the name of others', !a.race.items.length, a.race.items[0]);
        check('nothing of it reaches the page', [a, b].every(p => p.net.room.people.every(q => SnowNet.PEOPLE.includes(q.id) && ['easy', 'normal', 'hard'].includes(q.skill) && ['lobby', 'race', 'done'].includes(q.at)) && !JSON.stringify(p.net.room).includes('<') && JSON.stringify(p.net.room).length < 500), a.net.room);
        check('and nothing sticks to other objects', {}.x === undefined && {}.a === undefined && {}.id === undefined); check('the two still hear each other', !a.race.riders[0].gone && !b.race.riders[0].gone && a.net.room.state === 'in', [a, b].map(p => [p.net.room.state, p.race.tick, p.race.riders.map(r => [r.x, r.done, r.gone]), p.race.news, p.lines.length, p.net.room.people]));
        // a flood before the race has begun on this phone
        const c = phone(relay, { idle: true }), d = phone(relay, { idle: true }); const code = c.net.open(); await until(() => c.net.room.state === 'in'); d.net.open(code); await until(() => c.net.ready()); c.net.go(0); await until(() => c.net.start && d.net.start);
        for (let i = 0; i < 400; i++) c.lines[0].pass('message', { data: JSON.stringify([1, { r: [[1, [i, 0, says(i / 10, 1, 0), []]]], i: [{ k: 'arm', id: i, kind: 'snowball', from: 1, to: 0 }], n: 1 }]) }); const r = new Stand({ ...c.net.start }); r.tick = 390; c.net.attach(r);
        check('what comes too early waits, but not without end', r.items.length > 10 && r.items.length <= 90 && r.riders[0].x > 38, [r.items.length, r.riders[0].x]);
        const [e, h] = await room(relay, [{ fast: 4, pace: -8 }, { id: 'gigi', fast: 4, pace: -8 }]), liar = await raw(relay, e.net.room.code); e.net.go(0); await until(() => e.race && h.race); await sleep(2300); liar.send(JSON.stringify({ me: { id: 'coco', skill: 'easy', at: 'lobby', v: 1, n: 7, hill: 0, g: 0, q: 1 } })); await sleep(200);
        check('a false race number in the middle of a race moves nothing', e.net.room.n === 1 && h.net.room.n === 1 && !e.net.ready() && !h.race.riders[0].gone, [e.net.room, h.net.room]); [e, h].forEach(p => p.halt()); liar.close();
        [a, b, c, d].forEach(p => p.halt()); w.close(); await relay.close();
    },
    async 'the real race: two, and the computer rider'() {
        for (const [hill, late, shake] of [[0, 15, 10], [3, 40, 40]]) {
            const relay = await serve({ port: 0, late: late / 4, shake: shake / 4 }), [a, b] = await room(relay, [{ id: 'papa', real: true, fast: 4, skill: 'hard' }, { id: 'coco', real: true, fast: 4, skill: 'easy', sigma: 0.12 }]); let far = 0, n = 0;
            b.net.go(hill); await until(() => a.race && b.race); while (!done(a) || !done(b)) { await sleep(50); n++; if (a.race.riders[0].gone || b.race.riders[0].gone) far++; if (n > 700) break; }
            const what = S.LEVELS[hill].id + ', ' + late + ' ms: '; check(what + 'all are home, with the same times', done(a) && done(b) && times(a) === times(b), [times(a), times(b)]);
            check(what + 'and the same order', a.race.order().map(o => o.id + o.place).join() === b.race.order().map(o => o.id + o.place).join()); check(what + 'nobody was ever taken for gone', far === 0, far);
            check(what + 'nothing that was handed over was refused', !a.race.no.length && !b.race.no.length, [a.race.no[0], b.race.no[0]]); check(what + 'nothing went wrong inside', !a.net.errors && !b.net.errors, String(a.net.oops && a.net.oops.stack || b.net.oops && b.net.oops.stack));
            check(what + 'things were thrown, and none is left over', a.race.known.size > 0 && [...a.race.known.keys()].sort().join() === [...b.race.known.keys()].sort().join() && await until(() => !a.race.balls.length && !b.race.balls.length, 2500), [[...a.race.known.keys()], [...b.race.known.keys()], a.race.balls, b.race.balls]);
            const r = a.sent.filter(([, t]) => t.includes('"r":')).map(([, t]) => t.length).sort((x, y) => x - y); console.log('   ' + what + r.length + ' reports, usually ' + r[r.length >> 1] + ' characters, at most ' + r[r.length - 1]); a.halt(); b.halt(); await relay.close();
        }
    },
    async 'the real race: three, one is cut off and one leaves'() {
        const relay = await serve({ port: 0, late: 10, shake: 5 }), [a, b, c] = await room(relay, [{ id: 'papa', real: true, fast: 4 }, { id: 'gigi', real: true, fast: 4 }, { id: 'mario', real: true, fast: 4 }]);
        a.net.go(1); await until(() => a.race && b.race && c.race); await sleep(2500); b.cut(); check('without a line he is gone for the others after 3 seconds, and they for him', await until(() => a.race.riders[0].gone && b.race.riders[0].gone && b.race.riders[2].gone, 1500), [a.race.riders.map(r => r.gone), b.race.riders.map(r => r.gone)]);
        check('and then he is back', await until(() => !a.race.riders[0].gone && !c.race.riders.some(r => r.gone) && !b.race.riders.some(r => r.gone), 3000), b.net.room.state); await until(() => a.race.riders[1].x > a.race.c.length * 0.6, 20000); c.halt();
        check('who leaves is gone at once', await until(() => a.race.riders[2].gone && b.race.riders[2].gone, 300)); await until(() => a.race.over && b.race.over, 25000); await sleep(300);
        check('the two who stayed have the same times', a.race.over && b.race.over && a.race.riders[1].done > 0 && times(a) === times(b), [times(a), times(b)]); check('and can go on', await until(() => a.net.ready() && b.net.ready(), 1000));
        check('nothing was refused, and nothing went wrong inside', !a.race.no.length && !b.race.no.length && ![a, b, c].some(p => p.net.errors), [a.race.no[0], b.race.no[0], String(a.net.oops || b.net.oops || c.net.oops)]); [a, b].forEach(p => p.halt()); await relay.close();
    },
    async 'the real race: the computer rider moves house'() {
        for (const [what, dead] of [['asleep for 20 s', true], ['leaves', false]]) {
            const relay = await serve({ port: 0, late: 8, shake: 4 }), [a, b] = await room(relay, [{ id: 'papa', real: true, fast: 4 }, { id: 'stella', real: true, fast: 4, sigma: 0.09 }]); a.net.go(4); await until(() => a.race && b.race); await sleep(2500);
            const i = a.race.ids.indexOf('snowman'), k = b.race.ids.indexOf('snowman'); check(what + ': he starts on the lowest seat', a.race.here[i] && !b.race.here[k]); const x = b.race.riders[k].x;
            if (dead) { a.sleep(); a.cut(); } else a.halt(); check(what + ': and moves to the next one', await until(() => b.race.here[k], 2000) && b.race.riders[k].x >= x, b.race.here);
            if (dead) { await sleep(5000 - 1000); a.wake(); check(what + ': the first one comes back and lets go of him', await until(() => !a.race.here[i], 3000), [a.race.here, a.race.turns, b.race.turns]); check(what + ': and is seen again', await until(() => !b.race.riders.some(r => r.gone), 1500)); await until(() => done(a) && done(b), 25000); await sleep(400); check(what + ': the times agree', done(a) && times(a) === times(b), [times(a), times(b)]); }
            else { await until(() => b.race.over, 25000); check(what + ': both who are left come home', b.race.riders[k].done > 0 && b.race.riders[1].done > 0, times(b)); }
            check(what + ': nothing went wrong inside', !a.net.errors && !b.net.errors, String(a.net.oops && a.net.oops.stack || b.net.oops && b.net.oops.stack)); a.halt(); b.halt(); await relay.close();
        }
    },
    async 'nothing left over'() {
        const relay = await serve({ port: 0 }), list = await room(relay, [{ id: 'papa' }, { id: 'gigi' }]); list[0].net.go(0); await until(() => list.every(p => p.race)); await sleep(200); list.forEach(p => { p.net.close(); clearInterval(p.loop); });
        check('no timer and no listener after close', list.every(p => !p.timers.size && !p.listeners.size)); check('every line is shut', await until(() => list.every(p => p.lines.every(l => l.real.readyState === 3)), 1500)); const n = list.map(p => p.seen.length + p.sent.length).join(); await sleep(500); check('and it is quiet', n === list.map(p => p.seen.length + p.sent.length).join());
        list[0].net.tick(); list[0].net.close(); check('ticks and a second close do no harm', !list[0].net.errors); check('at no time more than 90 in a second, or 4096 characters', phones.every(p => p.sent.every(([, t], i, all) => t.length <= 4096 && !(all[i + 90] && all[i + 90][0] - all[i][0] < 1000)))); await relay.close();
    }
};

for (const name in tests) if (!only || name.includes(only)) {
    console.log(name); const was = Date.now();
    try { await tests[name](); } catch (e) { check(name + ' ran to its end', false, String(e && e.stack)); }
    phones.forEach(p => { clearInterval(p.loop); if (p.timers.size) p.net.close(); }); console.log('   ' + ((Date.now() - was) / 1000).toFixed(1) + ' s');
}
if (bad.length) console.log('\nNot right:\n  ' + bad.join('\n  '));
console.log(good + ' of ' + all + ' checks pass'); process.exitCode = bad.length ? 1 : 0; setTimeout(() => process.exit(), 300).unref();
