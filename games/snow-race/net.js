// Ansel & Frosty's Bellywhopping: PLAY TOGETHER. The messages between two or three phones in one room, and nothing you can see.
// Load it after rules.js. It draws nothing and decides no race: rules.js does that, on every phone for its own rider.
//
// The relay gives each phone a seat (0, 1 or 2), the same for all. In a race everybody is number 1 at home, so places are
// turned into seats on the way out and back again on the way in. Here is the only place where that happens.
// Whatever comes in is from outside: it is looked at before it is used, and a broken message is as good as none.
//
//   { me: { id, skill, at, v, n, hill, p, g, q } }  who I am. n: the last race I know of; p: 1 if somebody has picked that hill; g: the race I am in, or have finished, 0 for none; q: and who are you?
//         name: what he is called, '' if he hasn't said; cup: how the races stand, { of, k, w, b, c }, so that whoever comes later, or was away, knows it too
//   { hill }                                        the hill for all. The last one counts
//   { races }                                       so many races from now on, beginning at nought. The last one counts
//   { go: { n, seed, hill, seats, cup } }           a race begins. The first one with the next number counts. cup: { of, k, w, b }, it is race k of so many, and who has won how many of them before
//   { r: [[seat, report], ...], n }                 the riders worked out on this phone
//   { i: [item, ...], n }                           what is being thrown
//   { f: [[seat, report], ...], n }                 finishes of others, for somebody who was away
//   { bye: 1 }                                      I am leaving, and not coming back into this race
// name, cup and races came later. Whoever doesn't know them yet passes over them, and can race all the same.
(function (root) {
    'use strict';
    const isNode = typeof module === 'object' && module.exports;
    const S = isNode ? require('./rules.js') : root.SnowRules;

    const VERSION = 1;                          // one more whenever the messages or the rules change: phones that don't agree can't race each other
    const RELAY = 'wss://snow-race-relay.uppah.workers.dev';       // relay/README.md. '' if there is none, and then there is no PLAY TOGETHER
    const SITE = 'sureshot125.github.io', HOME = ['localhost', '127.0.0.1', '[::1]'];

    const PEOPLE = ['ansel'].concat(S.FAMILY), ROBOT = 'snowman', SKILLS = S.SKILLS, HILLS = S.LEVELS.length, ATS = ['lobby', 'race', 'done'], KINDS = ['snowball', 'bauble', 'lights', 'cloud'];
    const SEATS = [0, 1, 2], LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';      // 32 of them, and none that looks like another
    const LONGEST = 4096;                       // characters in one message; the relay throws out whoever sends more
    const BEAT = 100, PING = 2000, DEAD = 4000, JOIN = 5000, GIVE_UP = 12000, AGAIN = [300, 1000, 2000, 4000, 5000];
    const EVERY = 6, SILENT = 3000, COUNT = 8000, AWAY = 35000, LOOK = 3000;    // ticks between two reports; ms without news until somebody counts as asleep; the 3, 2, 1 and some more; until his seat in the race is empty for good; that whoever comes home has to see how he did

    const DONE = S.SENT.indexOf('done'), home = r => r[2][DONE] > 0, turn = r => r[2][r[2].length - 1];             // two things in a report (rules.js, pack) that have to be known here: is he home, and how often has he changed phones
    const whole = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, isSeat = x => whole(x, 0, 2), thing = x => !!x && typeof x === 'object' && !Array.isArray(x), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
    // How the races stand. of: so many there are; k: so many have begun; w: who has won how many, by seat; b: and the computer rider; c: how new this is: twice the number of the last race, and one more once that one is counted
    const RACES = [1, 3, 5, 7, 10], MOST = 20, fair = c => thing(c) && whole(c.of, 1, MOST) && whole(c.k, 0, c.of) && Array.isArray(c.w) && c.w.length === 3 && c.w.every(x => whole(x, 0, c.k)) && whole(c.b, 0, c.k), fresh = (of, c) => ({ of, k: 0, w: [0, 0, 0], b: 0, c });
    const called = S.called || (s => typeof s === 'string' ? s.trim().toUpperCase().slice(0, 10) : '');      // a phone may still have the rules of yesterday beside this file of today
    const within = (x, a, b) => typeof x === 'number' && x >= a && x <= b;      // false for NaN

    // One player's side of it. env: other clocks, sockets and storage, for tests
    function make(env) {
        const world = k => env[k] !== undefined ? env[k] : root[k];
        const every = env.setInterval || ((f, ms) => setInterval(f, ms)), stop = env.clearInterval || (t => clearInterval(t)), wall = env.now || Date.now;
        const place = world('location'), page = world('document'), browser = world('navigator');
        // The storage of this tab. It may be missing or forbidden, and then nothing is remembered
        const kept = k => { try { return world('sessionStorage').getItem(k) || ''; } catch (e) { return ''; } };
        const keep = (k, v) => { try { world('sessionStorage').setItem(k, v); return world('sessionStorage').getItem(k) === v; } catch (e) { return false; } };
        const dice = n => world('crypto').getRandomValues(new Uint8Array(n)), letters = n => Array.from(dice(n), b => LETTERS[b & 31]).join('');

        // A clock that only goes forward, even if somebody sets the phone's back
        let real = 0, ran = 1;
        const now = () => { const t = wall(); if (real && t > real) ran += t - real; real = t; return ran; };

        const local = !!place && HOME.includes(place.hostname), asked = local && /[?&]relay=(\d{2,5})\b/.exec(place.search || '');
        const relay = env.relay || (asked ? 'ws://localhost:' + asked[1] : local ? '' : RELAY);       // the real one lets only the game's own page in
        const alone = () => { try { return !root.top || root.top === root.self; } catch (e) { return false; } };       // not inside somebody else's page

        // ── what there is to know ────────────────────────────────────────────────────────────
        let code = '', state = 'off', seat = -1, who = '', timer = null;
        let ws = null, hello = false, wsAt = 0, waiting = -1, pinged = 0, tries = 0, nextAt = 0, lostAt = -1, ever = false;       // hello: the relay has said hi on this socket; waiting: since when a ping has had no answer; lostAt: since when there has been no line
        let beatAt = 0, unseen = false, sent = 0, sentIn = 0;
        const me = { id: PEOPLE[0], skill: 'normal', at: 'lobby', name: '' };
        let cup = fresh(RACES[1], 0), base = null, askCup = 0, off = ['', '', ''];       // base: how it stood when this race began; askCup: until then somebody else may know better; off: who sat on that seat before, now that he has gone
        let last = 0, g = 0, f = 0, hill = 0, sure = false, picked = false, askHill = false, picks = 0, owed = false, old = false, goAt = -1e9, saidGo = -1e9, homeAt = -1e9, wokeAt = -1e9, goes = [], counted = false;      // picked: somebody has touched that hill, it isn't only the one a page begins with; owed: I have, and the others don't know it yet; counted: I know how many races there have been in this room
        let mute = false, ask = false, meAt = -1e9;                             // mute: my last word about myself has not gone out yet
        let P = [null, null, null];                                             // the others by seat: { here, id, name, skill, at, g, known, since, spoke, told, outAt }
        let shown = '';

        // the race: which seat is which place, who works out the computer rider, and everybody's finish
        let start = null, race = null, robot = -1, boss = { seat: -1, term: 0 }, bossAt = 0, missing = -1, ticks = 0, tickAt = 0, reportAt = -1e9, attachedAt = 0;
        let left = new Set(), finals = {}, early = [], out = [], aims = new Map();

        const Net = {
            VERSION, board: relay ? relay.replace(/^ws/, 'http') + '/board' : '', can: !!relay && !!(env.WebSocket || root.WebSocket) && (env.relay ? true : (local || !!place && place.hostname === SITE) && alone()),
            on: null, start: null, room: null, errors: 0, oops: null
        };
        const guard = fn => { try { return fn(); } catch (e) { Net.errors++; Net.oops = e; } };           // nothing from outside may stop the game
        const call = kind => { try { if (Net.on) Net.on(kind); } catch (e) { Net.oops = e; if (root.console) root.console.error(e); } };

        const up = () => !!ws && hello && ws.readyState === 1;
        const hidden = () => !!page && page.visibilityState === 'hidden';
        const online = () => !browser || browser.onLine !== false;

        // ── who is who ───────────────────────────────────────────────────────────────────────
        // Two who want to be the same: the lower seat is. The other one gets the first who is free. Everybody works it out alike.
        function cast() {
            const want = SEATS.map(s => s === seat || seat < 0 && s === 1 ? me.id : P[s] && P[s].here && P[s].known ? P[s].id : ''), got = ['', '', ''];
            want.forEach((id, s) => { if (id && !got.includes(id)) got[s] = id; });
            want.forEach((id, s) => { if (id && !got[s]) got[s] = PEOPLE.find(p => !want.includes(p) && !got.includes(p)); });
            return got;
        }
        function settle() { if (seat < 0) return; const id = cast()[seat]; if (id !== me.id) { me.id = id; say(); } }

        const link = () => !code ? '' : !place ? '#together=' + code : place.origin + place.pathname + (asked ? '?relay=' + asked[1] : '') + '#together=' + code;
        function view() {
            const got = cast(), people = [];
            if (code) SEATS.forEach(s => {
                const p = P[s];
                if (s === seat) people.push({ seat: s, id: got[s], name: me.name, skill: me.skill, at: me.at, here: true, me: true });
                else if (p && p.id && (p.here && p.known || start && start.seats.includes(s) && s !== robot && !left.has(s))) people.push({ seat: s, id: got[s] || p.id, name: p.name, skill: p.skill, at: p.at, here: p.here, me: false });
            });
            return { code, link: link(), seat, state, people, hill, n: last, cup: { of: cup.of, k: cup.k, w: cup.w, b: cup.b } };
        }
        function tell() { const v = view(), k = JSON.stringify(v); if (k === shown) return; shown = k; Net.room = v; call('room'); }

        // ── sending ──────────────────────────────────────────────────────────────────────────
        // all: to everybody and back to me, in the relay's order. It never sends as much as the relay would throw it out for.
        function send(o, all) {
            if (!up()) return false;
            const text = (all ? '!' : '') + JSON.stringify(o), t = now();
            if (t - sentIn >= 1000) { sentIn = t; sent = 0; }
            if (text.length > LONGEST || sent >= 40) return false;              // 40 in any one of its seconds are never more than 80 in one of the relay's
            try { ws.send(text); sent++; return true; } catch (e) { return false; }
        }
        function say(question) { mute = true; ask = ask || !!question; speak(); }
        function speak() {
            const t = now();
            if (!mute || t - meAt < BEAT || !send({ me: { id: me.id, skill: me.skill, at: me.at, v: VERSION, n: last, hill: sure && !askHill ? hill : -1, p: picked ? 1 : 0, g, q: ask ? 1 : 0, name: me.name, cup } })) return;
            mute = ask = false; meAt = t;
        }

        // ── the line ─────────────────────────────────────────────────────────────────────────
        function connect(t) {
            const WS = env.WebSocket || root.WebSocket; let sock;
            wsAt = t; hello = false; waiting = -1; pinged = t;
            try { sock = new WS(relay + '/room/' + code + '?who=' + who + '&v=' + VERSION + (seat < 0 ? '' : '&was=' + seat)); } catch (e) { drop(t); return; }
            ws = sock;
            sock.onmessage = e => { if (ws === sock) guard(() => message(e.data)); };
            sock.onclose = e => { if (ws === sock) guard(() => ended(e && e.code)); };
            sock.onerror = () => {};                                            // it is always closed after that
        }
        function hang() { const s = ws; ws = null; hello = false; if (s) { s.onmessage = s.onclose = s.onerror = null; try { s.close(1000); } catch (e) { /* closed already */ } } }
        // The line is gone: try again soon, and then less often
        function drop(t) {
            if (hello && t - wsAt > 5000) tries = 0;
            hang();
            if (lostAt < 0) lostAt = t;
            if (state === 'in') state = 'lost';
            nextAt = t + AGAIN[Math.min(tries++, AGAIN.length - 1)];
            tell();
        }
        // It is over for this visit, and what is left is to say why
        function halt(why) { hang(); rest(); state = why; tell(); }
        function rest() { if (timer !== null) stop(timer); timer = null; if (page && page.removeEventListener) page.removeEventListener('visibilitychange', look); }
        function ended(why) {
            if (why === 4001) return full();
            if (why === 4002) { who = ''; keep('snow-who', ''); return halt('off'); }        // another tab with my token sits there now. It would throw me out for ever, and I it
            drop(now());
        }
        function full() { if (!ever) return halt('full'); drop(now()); nextAt = now() + 5000; }        // whoever was in may wait for his place

        function message(text) {
            if (typeof text !== 'string' || text.length > LONGEST * 2) return;
            waiting = -1;                                                       // whatever comes, somebody is there
            if (text === 'pong') return;
            let m; try { m = JSON.parse(text); } catch (e) { return; }
            const t = now();
            if (Array.isArray(m)) { if (m.length === 2 && hello && isSeat(m[0]) && thing(m[1])) heard(m[0], m[1], t); }
            else if (thing(m)) {
                if (own(m, 'hi') !== undefined) greeted(m.hi, t);
                else if (isSeat(own(m, 'in'))) came(m.in, t);
                else if (isSeat(own(m, 'out'))) went(m.out, t);
                else if (own(m, 'full') !== undefined && !hello) return full();
            }
            settle(); tell();
        }
        const nobody = t => ({ here: true, id: '', name: '', skill: 'normal', at: 'lobby', g: 0, known: false, since: t, spoke: t, told: -1e9, outAt: 0, homeAt: -1e9 });
        function greeted(h, t) {
            if (!thing(h) || !isSeat(h.seat) || !Array.isArray(h.seats)) return;
            hello = true; ever = true; seat = h.seat; state = 'in'; lostAt = -1; P[seat] = null; picks = 0; bossAt = t; missing = -1;
            if (race) { race.unsure = true; wokeAt = t; }                       // while there was no line somebody else may have taken the computer rider over: he gets time to say so
            SEATS.forEach(s => { if (s === seat) return; if (h.seats.includes(s)) comes(s, t); else if (P[s] && P[s].here) went(s, t); });
            const others = SEATS.some(s => P[s] && P[s].here); if (!others) sure = counted = true;       // whoever is first has his hill, and tells the others
            askHill = others && !owed; if (owed) choose();                      // the last one counts, and that is mine
            askCup = others ? t + SILENT : 0;
            say(true);
        }
        function comes(s, t) { const p = P[s] = P[s] || nobody(t); p.here = true; p.known = false; p.since = p.spoke = t; p.outAt = 0; }
        function came(s, t) { if (s === seat) return; comes(s, t); say(); }
        function went(s, t) { const p = P[s]; if (!p || s === seat) return; if (p.known) off[s] = p.name || p.id; p.here = p.known = false; p.outAt = t; if (!start || !start.seats.includes(s) || left.has(s)) P[s] = null; }

        // ── what the others say ──────────────────────────────────────────────────────────────
        function heard(s, m, t) {
            if (s !== seat && !P[s]) came(s, t);
            const go = own(m, 'go'), top = own(m, 'hill'), races = own(m, 'races');
            if (go !== undefined) return begin(go, t);
            if (top !== undefined) { if (!whole(top, 0, HILLS - 1)) return; if (s === seat && --picks > 0 || owed) return; picks = Math.max(0, picks); hill = top; sure = picked = true; askHill = false; return; }
            if (races !== undefined) { if (whole(races, 1, MOST)) { cup = fresh(races, 2 * last + 1); askCup = 0; } return; }
            if (s === seat) return;
            if (own(m, 'me') !== undefined) return person(s, m.me, t);
            if (own(m, 'bye') !== undefined) { if (P[s].known) off[s] = P[s].name || P[s].id; return quit(s); }
            if (Array.isArray(own(m, 'r'))) P[s].spoke = t;
            if (!start || own(m, 'n') !== start.n || !g || !start.seats.includes(s) || s === robot) return;
            if (!race) { early.push([s, m]); if (early.length > 90) early.splice(early.findIndex(e => !e[1].i) < 0 ? 0 : early.findIndex(e => !e[1].i), 1); return; }      // he was quicker with his 3, 2, 1 than I am
            running(s, m, t);
        }
        function person(s, m, t) {
            if (!thing(m) || !whole(m.v, 1, 99999)) return;
            if (m.v > VERSION) { old = true; return; }                          // seen to in beat, for nobody is taken out of the race he is in
            if (m.v < VERSION) { say(); return; }                               // he will hear it from me, and go
            if (!PEOPLE.includes(m.id) || !SKILLS.includes(m.skill) || !ATS.includes(m.at) || !whole(m.n, 0, 1e9) || !whole(m.g, 0, 1e9) || !whole(m.hill, -1, HILLS - 1)) return;
            if (counted && m.n > last + 1000) return; counted = true;           // nobody misses so many: that is no count, and the next race could never have a number that all believe
            if (m.n > last && me.at === 'race' && g === last && t - wsAt > COUNT) return;            // while I ride and hear everybody I can't have missed a GO: that is a mistake, or a lie
            const p = P[s]; p.known = true; p.id = m.id; p.skill = m.skill; p.name = called(own(m, 'name')); if (start && m.g === start.n && start.seats.includes(s) && s !== robot && !left.has(s)) start.names[start.seats.indexOf(s)] = p.name;
            stands(own(m, 'cup'), m.n, t, me.at === 'lobby' && m.at === 'done' && m.g === last);
            if (off[s]) { if (off[s] !== (p.name || cast()[s]) && cup.w[s]) wins(w => { w[s] = 0; }); off[s] = ''; }        // somebody else sits there now, and he begins at nought. cast: without a name he is known by whom he rides as, not by whom he would like to
            const was = p.name && t - p.since < 60000 ? off.findIndex((o, k) => k !== s && k !== seat && o === p.name && !(P[k] && P[k].here)) : -1;
            if (was >= 0) { off[was] = ''; if (cup.w[was]) wins(w => { w[s] = Math.min(cup.k, w[s] + w[was]); w[was] = 0; }); }        // the same one on another seat, in a new tab: what he has won comes along
            if (m.n >= last) { if (p.at === 'race' && m.at === 'done') p.homeAt = t; p.at = m.at; p.g = m.g; }     // otherwise he said it before he heard the last GO, and he is racing by now
            if (m.n > last) { last = m.n; say(); }                              // there was a GO that I missed. The next one counts for me too
            // Whoever comes asks the others for the hill. But one that somebody has picked is not given up for one that nobody has: he may have come while I was away
            if (m.hill >= 0 && picked && m.p !== 1) { if (askHill) { askHill = false; say(); } }
            else if (m.hill >= 0 && (askHill || m.p === 1 && !picked)) { hill = m.hill; sure = true; picked = m.p === 1; askHill = false; }
            if (start && g && m.n === start.n && start.seats.includes(s) && s !== robot && m.g !== start.n) quit(s);
            if (m.q) {
                say();
                if (t - p.told < 300) return; p.told = t;
                const list = start && g && m.g === start.n ? Object.keys(finals).map(Number).filter(k => k !== s && k !== start.seats[1]).map(k => [k, finals[k].report]) : [];
                for (const one of list) send({ f: [one], n: start.n });         // he may have missed somebody's finish, and that one may be gone by now
            }
        }
        const wins = change => { const on = c => { const w = c.w.slice(); change(w); return { ...c, w }; }; cup = on(cup); if (base) base = on(base); say(); };
        // Somebody says how the races stand. The newest word counts, and one that is as new as mine right after I came in, or if he is still looking at the finish (saw) and I am not: he may know by now that somebody else was first
        function stands(c, n, t, saw) { if (fair(c) && whole(c.c, 0, 2 * n + 1) && (c.c > cup.c || c.c === cup.c && (t < askCup || saw && c.k === cup.k))) cup = { of: c.of, k: c.k, w: c.w.slice(), b: c.b, c: c.c }; }
        // The next race: one more of these, or the first of as many again
        const onward = () => cup.k < cup.of ? { of: cup.of, k: cup.k + 1, w: cup.w, b: cup.b } : { of: cup.of, k: 1, w: [0, 0, 0], b: 0 };
        // He is out of this race and won't be back. If he has finished it, he has finished it
        function quit(s) {
            if (P[s]) { if (P[s].at === 'race') P[s].at = 'lobby'; }
            if (!start || !start.seats.includes(s) || s === robot || s === start.seats[1] || left.has(s)) return;
            left.add(s); if (race) empty(s);
        }
        const empty = s => guard(() => race.leave(start.seats.indexOf(s)));

        // ── GO ───────────────────────────────────────────────────────────────────────────────
        // Whether it counts goes only by what is in it and by the number before, so all phones say the same
        function begin(go, t) {
            if (!thing(go) || go.n !== last + 1 || !whole(go.n, 1, 1e9) || !whole(go.seed, 0, 4294967295) || !whole(go.hill, 0, HILLS - 1) || !thing(go.seats)) return;
            const ids = SEATS.map(s => own(go.seats, String(s))), some = ids.filter(id => id !== undefined);
            if (some.length < 2 || !some.every((id, k) => PEOPLE.includes(id) && some.indexOf(id) === k) || Object.keys(go.seats).length !== some.length) return;
            goes = goes.filter(x => t - x < 3000); if (goes.length > 2) return;     // after a sleep there may be two or three at once. More than that is somebody who wants to block this phone
            goes.push(t); last = go.n; hill = go.hill; sure = picked = true; askHill = owed = false; goAt = t;
            const now_ = own(go, 'cup'); cup = { ...(fair(now_) && now_.k ? { of: now_.of, k: now_.k, w: now_.w.slice(), b: now_.b } : onward()), c: 2 * go.n }; base = cup; askCup = 0;
            SEATS.forEach(s => { if (P[s] && ids[s]) { P[s].at = 'race'; P[s].g = go.n; P[s].spoke = t; } });
            if (!ids[seat]) return;                                             // not for me: I wait for the next one
            const rest = SEATS.filter(s => s !== seat), seats = [rest[0], seat, rest[1]], first = SEATS.find(s => ids[s] && (s === seat || P[s] && P[s].here));
            robot = SEATS.find(s => !ids[s]); if (robot === undefined) robot = -1;
            boss = { seat: first, term: 0 }; bossAt = t; missing = -1;
            race = null; left = new Set(); finals = {}; early = []; out = []; aims = new Map();
            g = go.n; f = 0; me.at = 'race';
            start = Net.start = { n: go.n, seed: go.seed, hill: go.hill, me: ids[seat], skill: me.skill, ids: seats.map(s => ids[s] || ROBOT), here: seats.map(s => s === seat || s === robot && first === seat), seats, mark: seat,
                names: seats.map(s => s === seat ? me.name : s !== robot && P[s] ? P[s].name : ''), races: { of: base.of, k: base.k, wins: seats.map(s => s === robot ? base.b : base.w[s]) } };
            say(); Net.room = view(); call('go');
        }
        // Somebody is on the hill: not done, not away, and not asleep. Right after a GO nobody has anything to say yet
        const racing = (s, t) => s === seat ? me.at === 'race' && g === last : !!P[s] && P[s].here && P[s].at === 'race' && P[s].g === last && t - Math.max(P[s].spoke, goAt + COUNT) < SILENT;
        const asleep = (s, t) => P[s].at === 'race' && P[s].g === last && !racing(s, t);
        // Whoever has just come home wants to see how he did, also if the others have been waiting for him
        const looking = (s, t) => s === seat ? me.at === 'done' && t - homeAt < LOOK : !!P[s] && P[s].here && P[s].at === 'done' && t - P[s].homeAt < LOOK;
        // Those who can come along. Somebody who sits there and never says who he is holds nobody up for long
        function party(t) {
            if (state !== 'in' || !up() || old || SEATS.some(s => racing(s, t) || looking(s, t))) return null;
            const there = SEATS.filter(s => s !== seat && P[s] && P[s].here);
            if (there.some(s => !P[s].known && t - P[s].since < SILENT)) return null;
            const all = there.filter(s => P[s].known && !asleep(s, t)); return all.length ? all.concat(seat).sort() : null;
        }

        // ── in the race ──────────────────────────────────────────────────────────────────────
        // from and to are places here and seats on the way. null: there is no such place
        function turned(e, map) { const r = { ...e }; for (const k of ['from', 'to']) if (own(r, k) !== undefined) { if (!isSeat(r[k])) return null; r[k] = map[r[k]]; } return r; }
        const outward = () => start.seats, inward = () => SEATS.map(s => start.seats.indexOf(s));
        // What has happened to a rider is a list of things with a tick each, whichever way rules.js puts them together
        function events(list, map) { const all = []; for (const e of list) { if (Array.isArray(e)) { let fine = true; const one = e.map(x => { if (!thing(x)) return x; const y = turned(x, map); if (!y) fine = false; return y; }); if (fine) all.push(one); } else if (thing(e)) { const one = turned(e, map); if (one) all.push(one); } } return all; }
        const report = i => { const r = race.report(i); return [r[0], r[1], r[2], events(r[3], outward())]; };
        const sound = r => Array.isArray(r) && r.length === 4 && whole(r[0], 0, 1e6) && Array.isArray(r[2]) && r[2].length > DONE && r[2].length < 200 && Array.isArray(r[3]) && r[3].length < 300;

        function running(s, m, t) {
            if (Array.isArray(m.r) && !left.has(s)) for (const e of m.r.slice(0, 2)) {
                if (!Array.isArray(e) || e.length !== 2 || !sound(e[1])) continue;
                if (e[0] === s) hear(s, e[1]);
                else if (e[0] === robot && robot >= 0 && claims(s, turn(e[1]), t)) { bossAt = t; missing = -1; hear(robot, e[1]); }
            }
            if (Array.isArray(m.i) && !left.has(s)) { for (const e of m.i.slice(0, 20)) item(s, e); call('items'); }
            if (Array.isArray(m.f)) for (const e of m.f.slice(0, 3)) {          // somebody else's finish, only for whoever can't say it himself
                if (Array.isArray(e) && e.length === 2 && isSeat(e[0]) && e[0] !== s && e[0] !== start.seats[1] && sound(e[1]) && home(e[1]) && (e[0] === robot ? turn(e[1]) >= boss.term : !P[e[0]] || !P[e[0]].here || left.has(e[0]))) hear(e[0], e[1]);
            }
        }
        // A finish stands. Whatever comes after it is not even looked at, and it is kept for whoever missed it. Only about the computer rider two phones
        // may not agree for a while, and that is settled in rules.js
        function hear(s, r) {
            const i = start.seats.indexOf(s), rider = race.riders[i];
            if (s === robot || !rider.done) guard(() => race.hear(i, [r[0], r[1], r[2], events(r[3], inward())]));
            if (rider.done && home(r) && !finals[s]) finals[s] = { report: r, mine: false };
        }
        const tidy = {
            arm: e => KINDS.includes(e.kind) && isSeat(e.from) && isSeat(e.to) && e.from !== e.to && { k: 'arm', t: e.t, id: e.id, kind: e.kind, from: e.from, to: e.to, found: !!e.found },
            fly: e => within(e.secs, 0, 20) && (e.at === undefined || e.at === null || within(e.at, -100, 5000)) && { k: 'fly', t: e.t, id: e.id, secs: e.secs, at: e.at },
            end: e => typeof e.how === 'string' && /^[a-z]{0,12}$/.test(e.how) && { k: 'end', t: e.t, id: e.id, how: e.how }
        };
        function aim(e) { aims.set(e.id, [e.from, e.to]); if (aims.size > 60) aims.delete(aims.keys().next().value); }
        function item(s, e) {
            const form = thing(e) && whole(e.id, 0, 1e6) && (e.t === undefined || whole(e.t, 0, 1e6)) && typeof e.k === 'string' && own(tidy, e.k), clean = form && form(e); if (!clean) return;
            const his = x => x === s || x === robot;                            // everybody speaks for his own rider, and for the computer's
            if (clean.k === 'arm') { if (!his(clean.from)) return; aim(clean); }
            else { const a = aims.get(clean.id); if (a && !a.some(his)) return; }
            const here = turned(clean, inward()); if (here) guard(() => race.item(here));
        }

        // The computer rider lives on one phone. Whoever takes him over counts his turns one up, and the higher number is right: so somebody who
        // was away, and comes back still thinking he has him, hears that he hasn't, and rules.js lets go of him
        function claims(s, term, t) {
            if (!whole(term, 0, 9)) return false;
            if (term > boss.term || term === boss.term && s !== boss.seat && (s < boss.seat || !awake(boss.seat, t))) {
                if (finals[robot] && finals[robot].mine) delete finals[robot];
                boss = { seat: s, term };
            } else if (term === boss.term && boss.seat === seat) {              // two took him at the same moment, and I am the lower one: once more, and now it is clear
                const i = start.seats.indexOf(robot); if (race.here[i] && term < 9) boss.term = race.turns[i] = term + 1;
            }
            return s === boss.seat && term === boss.term;
        }
        const awake = (s, t) => s === seat || !!P[s] && P[s].here && !left.has(s) && P[s].at !== 'lobby' && t - Math.max(P[s].spoke, attachedAt + 2000) < SILENT;
        // Is somebody still working him out? If not, the next lowest does, and if that one doesn't either, the one after him
        function mind(t) {
            if (robot < 0 || !up() || waiting >= 0 && t - waiting > 1000) return;          // without a line I can't know
            const i = start.seats.indexOf(robot); if (race.here[i] || race.riders[i].done) return;
            const b = boss.seat; if (b !== seat && awake(b, t) && t - Math.max(bossAt, attachedAt + 2000) < SILENT) { missing = -1; return; }
            if (missing < 0) missing = t;
            const next = SEATS.filter(s => s !== robot && s !== b && start.seats.includes(s) && awake(s, t)).indexOf(seat);
            if (next < 0 && b !== seat || t - missing < next * 1500) return;
            missing = -1; guard(() => { race.adopt(i); boss = { seat, term: race.turns[i] }; });
        }

        function ship(rows) {
            const o = { r: rows, n: start.n };
            if (rows.length > 1 && JSON.stringify(o).length > LONGEST - 50) return rows.map(r => ship([r])).every(Boolean);
            return send(o);
        }
        function throwing(t) {
            while (out.length && t - out[0].t > 6000) out.shift();              // too late to be of use to anybody
            while (out.length) { const some = out.slice(0, 12); if (!send({ i: some.map(e => e.e), n: start.n })) return; out.splice(0, some.length); }
        }
        const seated = () => !!start && start.seats[1] === seat && g === start.n;           // if I came back to another seat, the others take me for somebody else: then I ride on alone
        // My own finish, and the computer rider's if I have him: five times quickly, then now and again until the next GO
        function finishes(t) {
            if (!seated() || !up()) return;
            const due = [seat, robot].filter(s => finals[s] && finals[s].mine && (s === seat || boss.seat === seat) && t - finals[s].t >= (finals[s].n < 5 ? 200 : 1000) - BEAT / 5);
            if (due.length && ship(due.map(s => [s, finals[s].report]))) due.forEach(s => { finals[s].t = t; finals[s].n++; });
        }
        // After a sleep nobody has said anything for a long time, and that means nothing
        function patience(t) { P.forEach(p => { if (p) p.spoke = t; }); bossAt = t; missing = -1; }
        function tick() {
            const t = now(), away = t - tickAt > 2500; tickAt = t;
            if (away) { patience(t); wokeAt = t; race.unsure = true; }          // until the line has given an answer, and whoever took the computer rider over has had time to say so
            else if (race.unsure && (t - wokeAt > 800 && up() && waiting < 0 || t - wokeAt > 5000)) race.unsure = false;
            const post = race.post; if (post && post.length) for (const e of post.splice(0)) { const o = turned(e, outward()); if (o) { if (o.k === 'arm') aim(o); out.push({ e: o, t }); } }
            if (out.length > 60) out.splice(0, out.length - 60);
            if (seated()) throwing(t); else out = [];
            const mine = [[start.seats[1], 1]], i = start.seats.indexOf(robot); if (robot >= 0 && race.here[i]) mine.push([robot, i]);
            for (const [s, k] of mine) if (race.riders[k].done && !finals[s] && (k === 1 || boss.seat === seat)) { finals[s] = { report: report(k), mine: true, n: 0, t: -1e9 }; if (k === 1) { f = 1; if (me.at === 'race') { me.at = 'done'; homeAt = t; } say(); tell(); } }
            // ten times a second, also when many ticks are caught up at once: then it is by the clock, and now and again on the way
            if (++ticks >= EVERY && (t - reportAt >= 50 || ticks >= 90)) {
                const rows = mine.filter(([s, k]) => !race.riders[k].done).map(([s, k]) => [s, report(k)]); ticks = 0; reportAt = t;
                if (rows.length && seated()) ship(rows);
            }
            finishes(t); mind(t);
        }

        // ── ten times a second, in a race or not ─────────────────────────────────────────────
        function beat() {
            const t = now(), gap = t - beatAt, hid = hidden(); beatAt = t;
            if (gap > 2500) wake(t, true); else if (unseen && !hid) wake(t, false);
            unseen = hid;
            if (ws) {
                if (!hello) { if (t - wsAt > JOIN) drop(t); }
                else if (waiting >= 0 && t - waiting > DEAD) drop(t);           // it never said goodbye, but nobody is there
                else if (t - pinged >= PING) ping(t);
            } else if (t >= nextAt && !hid && online()) connect(t);
            if (lostAt >= 0 && t - lostAt > GIVE_UP && state !== 'off') state = 'off';      // the race goes on alone. Now and again it still tries
            if (old && me.at !== 'race' && !(finals[seat] && finals[seat].mine && finals[seat].n < 5)) { send({ bye: 1 }); return halt('old'); }
            if (askHill && t - wsAt > SILENT + JOIN) askHill = false;           // nobody knows better
            if (owed) choose();
            speak();
            if (race) {
                finishes(t);
                SEATS.forEach(s => { if (P[s] && !P[s].here && P[s].outAt && t - P[s].outAt > AWAY) quit(s); });
            }
            tell();
        }
        function ping(t) { pinged = t; if (waiting < 0) waiting = t; try { ws.send('ping'); } catch (e) { /* the clock will tell */ } }
        // The page is back. long: it was asleep, and an open socket may be a dead one: it gets a second and a half to answer
        function wake(t, long) {
            if (long) patience(t);
            tries = 0;
            if (ws && hello && ws.readyState === 1) { if (long) { ping(t); waiting = t - DEAD + 1500; } }
            else if (!ws || long) { hang(); nextAt = t; if (state === 'in') state = 'lost'; if (lostAt < 0) lostAt = t; }
            if (lostAt >= 0) { lostAt = t; if (state === 'off') state = ever ? 'lost' : 'joining'; }
        }
        function look() { if (!hidden()) guard(beat); else unseen = true; }

        function clear() {
            hang(); rest(); code = ''; state = 'off'; seat = -1; ever = false; lostAt = -1; tries = 0; last = g = f = picks = 0; sure = picked = askHill = owed = old = mute = ask = false; goAt = saidGo = meAt = homeAt = -1e9; goes = []; counted = false; me.at = 'lobby'; unseen = false; sent = 0; sentIn = 0;
            cup = fresh(cup.of, 0); base = null; askCup = 0; off = ['', '', ''];
            P = [null, null, null]; start = race = Net.start = null; robot = -1; boss = { seat: -1, term: 0 }; left = new Set(); finals = {}; early = []; out = []; aims = new Map();
        }

        // ── for the page ─────────────────────────────────────────────────────────────────────
        // The code in a link, or ''
        Net.code = hash => { const m = /^#?(?:[^&]*&)*together=([a-z0-9]{10,16})(?:&|$)/.exec(typeof hash === 'string' ? hash.slice(0, 200) : ''); return m ? m[1] : ''; };
        // Into a room, or into a new one. -> its code, or '' if that can't be. wait: so many ms before the line is opened
        Net.open = (name, wait) => {
            if (!Net.can || name && !/^[a-z0-9]{10,16}$/.test(name)) return '';
            if (up()) send({ bye: 1 });
            const top = hill, had = sure && !code; clear();                     // a hill picked before there was a room is for the new one
            hill = top; sure = picked = had;
            who = kept('snow-who') || who; if (!/^[a-zA-Z0-9]{8,32}$/.test(who)) who = letters(20); keep('snow-who', who);
            code = name || letters(12); state = 'joining';
            const t = now(); lostAt = beatAt = t; unseen = hidden();
            if (page && page.addEventListener) page.addEventListener('visibilitychange', look);
            timer = every(() => guard(beat), BEAT);
            if (wait) nextAt = t + wait; else connect(t);
            tell(); return code;
        };
        Net.close = () => { if (up()) { sent = 0; send({ bye: 1 }); } clear(); tell(); };
        // What I am. at: 'lobby' takes me out of the race, or back from it if I have finished; the rest net.js knows by itself
        Net.mine = o => guard(() => {
            if (!thing(o)) return me.id;
            const was = [me.id, me.skill, me.at, me.name].join('|');
            if (PEOPLE.includes(o.id) && !Net.taken().includes(o.id)) me.id = o.id;
            if (SKILLS.includes(o.skill)) me.skill = o.skill;
            if (typeof o.name === 'string') { me.name = called(o.name); if (start) start.names[1] = me.name; }
            if (o.at === 'lobby' && me.at !== 'lobby') { me.at = 'lobby'; if (!f) { g = 0; start = race = Net.start = null; robot = -1; finals = {}; out = []; early = []; } }
            if (was !== [me.id, me.skill, me.at, me.name].join('|')) say();
            tell(); return me.id;
        });
        Net.taken = () => cast().filter((id, s) => id && s !== seat && !(seat < 0 && s === 1));
        const choose = () => { if (send({ hill }, true)) { picks++; owed = false; } };      // if there is no line just now, as soon as there is
        Net.pick = h => { if (!whole(h, 0, HILLS - 1)) return; hill = h; sure = picked = true; askHill = false; owed = !!code; if (owed) choose(); tell(); };
        // So many races from now on, and nobody has won one yet. Without a line it can't be said, and nothing changes
        Net.races = of => whole(of, 1, MOST) && send({ races: of }, true);
        // Who was first in the race of Net.start, by their places here, once that is certain. It may be said again, and again otherwise. Every phone counts for itself, and all of them come to the same
        Net.won = firsts => guard(() => {
            if (!start || !base || start.n !== last || g !== start.n || cup.k !== base.k || !Array.isArray(firsts)) return;       // cup.k: somebody has begun anew since
            const has = s => firsts.includes(start.seats.indexOf(s)) ? 1 : 0, now_ = { of: base.of, k: base.k, w: SEATS.map(s => base.w[s] + (s === robot ? 0 : has(s))), b: base.b + (robot >= 0 ? has(robot) : 0), c: 2 * start.n + 1 };
            if (JSON.stringify(now_) !== JSON.stringify(cup)) { cup = now_; say(); tell(); }
        });
        // Would a GO count now? For the button
        Net.ready = () => !!party(now());
        Net.go = h => {
            const t = now(), all = party(t); if (!all || t - saidGo < 1000) return false;
            const got = cast(), seats = {}, next = onward(); for (const s of all) seats[s] = got[s];
            next.w = SEATS.map(s => all.includes(s) ? next.w[s] : 0); if (all.length > 2) next.b = 0;        // whoever sits one out, or has gone, begins at nought if he comes again
            const ok = send({ go: { n: last + 1, seed: world('crypto').getRandomValues(new Uint32Array(1))[0] % 1e9, hill: whole(h, 0, HILLS - 1) ? h : hill, seats, cup: next } }, true); if (ok) saidGo = t;
            return ok;
        };
        // The race that was made of Net.start. What came in before is handed over now
        Net.attach = r => guard(() => {
            if (!start || !r) return;
            const t = now(); race = r; ticks = 0; tickAt = attachedAt = bossAt = t; reportAt = -1e9; missing = -1;
            left.forEach(empty); const was = early; early = []; for (const [s, m] of was) running(s, m, t);
        });
        Net.tick = () => { if (race && start) guard(tick); };
        // For state 'old': true once, and then the page may load itself anew. If that can't be remembered, never: it would go round and round
        Net.renew = () => kept('snow-renewed') !== String(VERSION) && keep('snow-renewed', String(VERSION));
        Net.room = view(); shown = JSON.stringify(Net.room);
        return Net;
    }

    const api = make({}); api.make = make; api.PEOPLE = PEOPLE; api.RACES = RACES;
    if (isNode) module.exports = api; else root.SnowNet = api;
})(typeof self !== 'undefined' ? self : globalThis);
