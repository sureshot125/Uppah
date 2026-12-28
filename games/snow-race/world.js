// Everybody's best times: the leaderboard that is the same on every phone, so that people who don't play at the same moment
// can see each other's. It is kept at the relay (relay/board.js), and this is the phone's end of it: nothing you can see is in
// here, and nobody signs in. A phone makes up a long secret word for itself; by that, and only by that, the relay knows which
// lines are its own and may be changed.
//
// A name goes there only if whoever plays under it has said so (agree). What should be there is worked out from the board on this
// phone each time anew, and only the difference is sent. So nothing is lost without a line: it goes with the next one.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.SnowWorld = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const FRESH = 20000, WAIT = 9000, thing = v => !!v && typeof v === 'object' && !Array.isArray(v);

    // env: url ('' if there is none), get(key, or) and set(key, value) for what is kept on this phone, fetch and rnd for the tests
    return function (env) {
        const { url, get, set } = env, seen = new Map(), ask = env.fetch || ((...a) => fetch(...a)), now = env.now || (() => Date.now()), W = { can: !!url, refused: '', place: null };
        const letters = () => { const a = new Uint8Array(24); crypto.getRandomValues(a); return [...a].map(x => 'abcdefghijklmnopqrstuvwxyz012345'[x & 31]).join(''); };
        const me = () => { let w = get('who', ''); if (!/^[a-zA-Z0-9]{20,40}$/.test(w)) { w = letters(); set('who', w); } return w; };
        const agreed = () => { const a = get('shown', []); return Array.isArray(a) ? a.filter(n => typeof n === 'string' && n) : []; }, sent = () => { const o = get('sent', {}); return thing(o) ? o : {}; };
        async function say(what) { // -> the answer, or null if there is none. { error } is one
            const stop = new AbortController(), late = setTimeout(() => stop.abort(), WAIT);
            try { const r = await ask(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(Object.assign({ who: me() }, what)), signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }), a = await r.json(); return thing(a) ? a : null; } catch (e) { return null; } finally { clearTimeout(late); }
        }
        W.agreed = name => !!name && agreed().includes(name);
        W.agree = (name, yes = true) => { if (!W.can || !name) return; const a = agreed().filter(n => n !== name); set('shown', yes ? a.concat(name).slice(-40) : a); };

        // pages: [{ key, hill, easy, own: { name: { t, id, n } } }], the board as it is on this phone. One after the other, and never two rounds at once
        let busy = false, next = null;
        W.sync = async (pages, told) => { // told: called when something has changed there
            if (!W.can) return; if (busy) { next = [pages, told]; return; } busy = true; let some = false;
            try {
                const names = agreed(), jobs = [];
                for (const p of pages) {
                    const been = sent();
                    for (const k of Object.keys(been)) if (k.startsWith(p.key + '|')) { const name = k.slice(p.key.length + 1), e = p.own[name]; if (!e || !names.includes(name) || e.t > been[k]) jobs.push({ k, drop: { name, hill: p.hill, easy: p.easy } }); }
                    for (const name of Object.keys(p.own)) { const e = p.own[name], k = p.key + '|' + name; if (names.includes(name) && been[k] !== e.t) jobs.push({ k, t: e.t, put: { hill: p.hill, easy: p.easy, name, id: e.id, t: e.t, n: e.n } }); }
                }
                for (const j of jobs) {
                    if (j.put && !agreed().includes(j.put.name)) continue;
                    const a = await say(j.drop ? { drop: j.drop } : { put: j.put }); if (!a || a.error === 'often' || a.error === 'full') break;        // later
                    const o = sent(); if (j.drop) delete o[j.k]; else if (a.error !== 'name') o[j.k] = j.t; set('sent', o);      // a time it doesn't believe is not sent again
                    if (a.error === 'name') { W.refused = j.put.name; W.agree(j.put.name, false); } else if (j.put && !a.error) W.place = { k: j.k, t: j.t, no: a.no, all: a.all };
                    seen.clear(); some = true;
                }
            } finally { busy = false; }
            if (some && told) told(); if (next) { const n = next; next = null; W.sync(...n); }
        };
        // One page of it: { rows, all }, null if it can't be had, undefined if it is on its way; then told is called
        W.page = (hill, easy, told) => {
            if (!W.can) return null; const k = hill + (easy ? 'e' : ''), was = seen.get(k); if (was && (was.busy || now() - was.at < (was.is ? FRESH : 3000))) return was.is; const here = { at: now(), busy: true, is: was ? was.is : undefined }; seen.set(k, here);
            say({ get: { hill, easy } }).then(a => {
                here.busy = false; here.at = now(); const good = r => thing(r) && typeof r.name === 'string' && r.name && Number.isFinite(r.t) && r.t > 0 && Number.isInteger(r.no) && r.no > 0;
                here.is = a && Array.isArray(a.rows) ? { rows: a.rows.filter(good).slice(0, 11).map(r => ({ no: r.no, name: r.name, id: String(r.id), t: r.t, n: Number.isInteger(r.n) && r.n > 0 ? r.n : 0, mine: r.mine === true })), all: Number.isInteger(a.all) ? a.all : 0 } : null; told();
            });
            return here.is;
        };
        return W;
    };
});