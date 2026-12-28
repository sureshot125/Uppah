// What the leaderboard does, and nothing about how: no Cloudflare and no Node in here, so that worker.js and local.mjs
// share it and test.mjs can try it alone. Everybody who opens the game can read this board, children too, and whoever
// writes on it has no account. So it takes only what a run can be, and names that may stand there.

export const LONGEST = 1000;                                    // characters in one request
export const TOP = 10, LINES = 1000, NAMES = 8;                 // lines shown, lines on one board, names of one device on one board
export const HILLS = 6, IDS = ['ansel', 'papa', 'gigi', 'mama', 'dada', 'domdom', 'mario', 'stella', 'charlie', 'coco'];         // as in rules.js; test.mjs compares
// Quicker than this nobody can be, in seconds, hill by hill. Found by letting a rider who hardly ever makes a mistake (makeBot in
// rules.js) race each hill 390 times, as everybody, on Easy, Normal and Hard, each time with other habits. His best were 46.58, 52.05,
// 50.81, 49.24, 53.67 and 54.76, on Easy much the same as on the others, and this is 0.8 of that. When a hill changes, test.mjs
// notices, and this has to be found anew.
export const LOWEST = [37.2, 41.6, 40.6, 39.4, 42.9, 43.8], SLOWEST = 600;
// Not too much at once: from one device, and from one internet address four times that, for there may be a whole family behind it.
export const SPAN = 600000, ASKED = 120, PUTS = 30, HOUSE = 4;
// And not too much in a day from everybody together. The free plan is shared with the rooms: if its rows are used up, no room
// opens any more. A request writes one row, a run at most six more (it takes the place of another, and there are two indexes),
// and three when it is taken off: 65,000 at most, of 100,000 that are free. Of 5,000,000 rows to be read the rooms need none.
export const DAY = { asked: 20000, puts: 5000, rows: 3000000 };
export const FRESH = 300000;                                    // ms after which a board is read anew, in case somebody has changed it by hand
export const STATUS = { form: 400, name: 400, time: 400, often: 429, full: 507 };
const no = error => ({ error });

// ---- names ----

// The same as in rules.js, letter for letter.
export function called(s) { return typeof s === 'string' ? [...s.normalize('NFC').toUpperCase().normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, 10).join('').trim() : ''; }

// Words that shall not stand there. They are not written out, for children read this too: these are short sums of them.
// ANYWHERE: also in the middle of something. ALONE: only as a word of its own, or if the whole name is nothing else, because
// there are good names with them inside. To add one, in this folder:  node -e "import('./board.js').then(b => console.log(b.mark('WORD')))"
const ANYWHERE = new Set('10rwgxp 11k2c3a 11noeib 12kzoi 14o05jn 14u2zin 157n7cx 16v74j3 17bzzea 17nm1g 18c0oaw 18nbpr9 19pqs2z 1bbdi5r 1bdszzv 1bq7ls4 1cdtb8k 1cer8xq 1cqmq8n 1djxujp 1dth1w0 1frdtrz 1fzp98l 1g059w2 1j8v0nm 1jf186s 1lj9inz 1m6ga1s 1nuzaj5 1o73o34 1pl69cj 1poz8wf 1pyj1xx 1r7abuy 1r8db7m 1rq0kz7 1sfbyjd 1t16inq 1w2zypt 1w5atxt 1xvzsbu 1ys3y27 1yzh05i 34r5ea 4skfu7 53wm21 6el40v 6l1qvn 89dgpc 8hy541 8mcteg 8xzg9g 97o23e 9tbldu ampkk8 axi8g9 blt48x chs1s0 cot051 d8a6cf dnc8n ehf1l1 f6oksq fi2ntt fv22sl gwi447 iv2nfq iyn82i jitb5e jmgj8k k1q2jt k39gmx k6cbg3 ke4gn9 kunvbf o524eu oh95ug ojlzul papxc1 qk8woa sr6je1 st1z02 stqces svyqo5 td3qtg uzoaip wtyikz xd30ly y5orm3 yj4849 yvmvt4'.split(' '));
const ALONE = new Set('ax58h0 1057bom 10lpiu8 10z6xnc 11399su 113vvo1 11j7j4t 12nx980 135o3yy 145oym9 15682tj 157ushx 16g4flx 175dspe 17buviw 19l7rxv 1a4xdb6 1bluww2 1d4n14r 1dm045o 1dvzpun 1eoimh4 1fg2luk 1g4mtkj 1hbq0ih 1ivdkp5 1jcwzox 1kxk1j4 1ll961n 1lumx8e 1myvc5h 1qb6u0z 1qlut62 1rpern6 1rq0kz7 1s1l5sd 1skgszp 1ssyb1b 1u4708u 1u4ewbk 1u9nr4e 1ugx7vm 1usdmjh 1utq6qn 1uxjbjd 1v518w 1w7uly0 1wcnkat 1wg65c5 1y1tri8 24sz6o 2it9j1 4u2vo4 6cefd 7i07y6 9n1sj7 asdziq caqyp7 cdn3v7 cusg1o cv290u dbhcjg enmlbx f3lsv1 f5j4sx f70o49 fpwx2v fqt1sl fusiyp fw5dni g9hjkt gdc5ag hvuu3e i7fx3t ifxyyr kbmcik l0sboo lb4h6k lmr97f mrbui2 n8uqyy nazycc nl3pon np0vhm ojb62b otxel4 pqxukz q3onmt qqf72i qw2him rc14rr rqcrh4 uxonui v4msu0 v7o9jh vp5go1 vsvpqv w1zqj0 wdgsvu wgezer wj9h9 x4kuzk xh178m yut892 yvmvt4 z40pit zd3ffs zli1lb zwnpym'.split(' '));
const GOOD = /SCUNTHO|PENISTO|THERAPIST|PUSSYCA|SHII?TA|WATER?/g;     // and these are all right, whatever is in them

// Letters that only look like others, and digits in their place.
const ALIKE = { 0: 'O', 3: 'E', 4: 'A', 5: 'S', 6: 'G', 7: 'T', 8: 'B', 9: 'G', $: 'S', '@': 'A', '\u20ac': 'E', '\u00d8': 'O', '\u0141': 'L',
    '\u0410': 'A', '\u0412': 'B', '\u0415': 'E', '\u0405': 'S', '\u0406': 'I', '\u0408': 'J', '\u041a': 'K', '\u041c': 'M', '\u041d': 'H', '\u041e': 'O', '\u0420': 'P', '\u0421': 'C', '\u0422': 'T', '\u0423': 'Y', '\u0425': 'X',
    '\u0391': 'A', '\u0392': 'B', '\u0395': 'E', '\u0396': 'Z', '\u0397': 'H', '\u0399': 'I', '\u039a': 'K', '\u039c': 'M', '\u039d': 'N', '\u039f': 'O', '\u03a1': 'P', '\u03a4': 'T', '\u03a5': 'Y', '\u03a7': 'X' };
// one: what a 1 stands for. bang: what a ! stands for, a letter or the end of a word
const plain = (s, one, bang) => [...s.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase()].map(c => c === '1' ? one : c === '!' ? bang : ALIKE[c] || c).join('');
// A letter that comes several times may be meant once or twice: every way to read the word.
const ways = word => [...word.matchAll(/(.)\1*/gu)].reduce((all, [run, c]) => run === c ? all.map(s => s + c) : all.flatMap(s => [s + c, s + c + c]), ['']);
const sum = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
export const mark = word => sum(plain(word, 'I', ''));

function rude(name) {
    for (const [one, bang] of [['I', 'I'], ['L', 'I'], ['I', ' '], ['L', ' ']]) {
        const words = plain(name, one, bang).split(/[^\p{L}]+/u), whole = words.join('');
        for (const w of [...words, whole]) if (ways(w).some(s => ALONE.has(sum(s)))) return true;
        for (const s of ways(whole.replace(GOOD, ' ')))
            for (let a = 0; a < s.length; a++) for (let b = a + 3; b <= s.length; b++) if (ANYWHERE.has(sum(s.slice(a, b)))) return true;
    }
    return false;
}

// May this stand on the board? name: as called() leaves it.
export function fit(name) {
    return /^[\p{L}\p{M}\p{N} '.!&-]+$/u.test(name) && /[\p{L}\p{N}]/u.test(name)
        && !/\p{Default_Ignorable_Code_Point}|\p{M}{3}/u.test(name.normalize('NFD'))            // letters that nobody can see, and towers of accents
        && !/WWW|HTTP|[\p{L}\p{N}]\.(COM|NET|ORG|INFO|BIZ|IO|ME|TV|GG|CO|UK|US|EU|DE|AT|CH|FR|IT|ES|NL|RU|APP|DEV|XYZ|SITE|SHOP|CLUB|LIVE|LINK|FUN|TOP|PRO|LOL|CC|LY|TO|TK)(?![\p{L}\p{N}])/u.test(name)
        && (name.match(/\p{N}/gu) || []).length < 7                                             // ten digits are somebody's telephone
        && !rude(name);
}

// ---- requests ----

const whole = (v, from, to) => Number.isInteger(v) && v >= from && v <= to;

// What somebody asks for, with nothing in it that was not asked about: { who, get: { hill, easy } }, { who, put: { hill, easy, name, id, t, n } }
// or { who, drop: { name, hill, easy } }, or else { error }.
export function read(text) {
    let said;
    try { said = JSON.parse(text.length > LONGEST ? '' : text); } catch { return no('form'); }
    const thing = o => !!o && typeof o === 'object' && !Array.isArray(o), has = (o, k) => Object.hasOwn(o, k);
    if (!thing(said)) return no('form');
    const kind = ['get', 'put', 'drop'].filter(k => has(said, k)), o = said[kind[0]], who = said.who;
    if (kind.length !== 1 || !thing(o) || typeof who !== 'string' || !/^[a-zA-Z0-9]{20,40}$/.test(who)) return no('form');
    const all = kind[0] === 'drop' && !has(o, 'hill') && !has(o, 'easy'), { hill, easy, id, n } = o;
    if (!all && (!whole(hill, 1, HILLS) || typeof easy !== 'boolean')) return no('form');
    if (kind[0] === 'get') return { who, get: { hill, easy } };
    if (typeof o.name !== 'string') return no('form');
    const name = called(o.name).replace(/[\u2018\u2019\u02bc]/g, "'");                              // the ' that telephones like to write by themselves
    if (kind[0] === 'drop') return name ? { who, drop: all ? { name } : { name, hill, easy } } : no('name');        // whatever stands there may be taken off
    if (!IDS.includes(id) || typeof o.t !== 'number' || !whole(n, 0, 400)) return no('form');
    if (!fit(name)) return no('name');
    const t = Math.round(o.t * 100) / 100;
    return t >= LOWEST[hill - 1] && t <= SLOWEST ? { who, put: { hill, easy, name, id, t, n } } : no('time');
}

// The body, piece by piece, so that nobody can fill the memory with it. A character is at most three bytes. Too long is as good as empty.
async function hear(pieces) {
    const text = new TextDecoder(); let all = '', bytes = 0;
    for await (const p of pieces || []) { if ((bytes += p.length) > LONGEST * 3) return ''; all += text.decode(p, { stream: true }); }
    return all + text.decode();
}

// One call to /board, for both servers. welcome: may a page from there use it? pieces: the body. ask: hands what read() made of it to the book.
// -> { status, headers, body }. Whatever is wrong with it is said here already, so that the book is not woken for it.
export async function call({ method, origin, welcome, pieces, ask }) {
    const headers = { Vary: 'Origin', 'Cache-Control': 'no-store' };
    if (!welcome) return { status: 403, headers, body: 'not from there' };
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    if (method === 'OPTIONS') return { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' }, body: null };
    if (method !== 'POST') return { status: 405, headers: { ...headers, Allow: 'POST, OPTIONS' }, body: 'only POST' };
    let said = read(await hear(pieces));
    if (!said.error) try { said = await ask(said); } catch { said = no('often'); }                // the day's free share is used up, or it is being started anew: later
    return { status: said.error ? STATUS[said.error] : 200, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(said) };
}

// ---- the book ----

// The secret of a device is never kept, only this.
export const hidden = async who => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(who)))].map(b => b.toString(16).padStart(2, '0')).join('');

// An internet address, as far as it means one house: with the long kind (IPv6) the first half of it.
export function house(address) {
    if (!address.includes(':')) return address;
    const [a, b] = address.split('::').map(s => s ? s.split(':') : []);
    return (b ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a).slice(0, 4).join(':');
}

const day = now => new Date(now).toISOString().slice(0, 10);

// sql(text, ...values) -> the rows, one statement at a time. All that has to last is in there. In memory are only the boards that were
// looked at just now (each is read once and not for every question) and who has asked how often. At Cloudflare the
// memory is gone after some ten quiet seconds, so what counts for the whole day is written down, in one row of its own.
export class Book {
    constructor(sql) {
        this.sql = sql;
        sql('CREATE TABLE IF NOT EXISTS lines (hill INTEGER NOT NULL, easy INTEGER NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL, id TEXT NOT NULL, t REAL NOT NULL, n INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY (hill, easy, who, name))');
        sql('CREATE INDEX IF NOT EXISTS quickest ON lines (hill, easy, t)');
        sql('CREATE TABLE IF NOT EXISTS spent (one INTEGER PRIMARY KEY CHECK (one = 1), day TEXT NOT NULL, asked INTEGER NOT NULL, puts INTEGER NOT NULL, rows INTEGER NOT NULL)');
        this.boards = new Map();
        this.spent = sql('SELECT day, asked, puts, rows FROM spent')[0];
        this.since = NaN;
    }

    // asked: what read() has made of it. from: the internet address, for counting, and only in memory. -> what is answered, or { error }
    async ask(asked, from = '', now = Date.now()) {
        const who = await hidden(asked.who);                                                    // after this nothing waits any more, so nobody gets in between
        if (!this.spent || this.spent.day !== day(now)) this.spent = { day: day(now), asked: 0, puts: 0, rows: 0 };
        const s = this.spent;
        if (s.asked >= DAY.asked || this.often(who, house(from), !!asked.put, now)) return no('often');
        s.asked++;
        const said = asked.get ? this.get(who, asked.get, now) : asked.put ? this.put(who, asked.put, now) : this.drop(who, asked.drop);
        this.sql('INSERT INTO spent VALUES (1, ?, ?, ?, ?) ON CONFLICT (one) DO UPDATE SET day = excluded.day, asked = excluded.asked, puts = excluded.puts, rows = excluded.rows', s.day, s.asked, s.puts, s.rows);
        return said;
    }

    // Too much in these ten minutes? The house first: whoever makes up a new device for every request shall not fill the memory.
    often(who, from, put, now) {
        if (!(now >= this.since && now < this.since + SPAN)) { this.since = now; this.houses = new Map(); this.devices = new Map(); }
        const over = (all, key, times) => {
            const m = all.get(key) || { asked: 0, puts: 0 };
            all.set(key, m);
            return ++m.asked > ASKED * times || put && ++m.puts > PUTS * times;
        };
        return over(this.houses, from, HOUSE) || over(this.devices, who, 1);
    }

    // All lines of a board, the quickest first, and of two alike the one that was there first. null: enough has been read today.
    lines({ hill, easy }, now) {
        const key = hill + ' ' + easy, kept = this.boards.get(key), enough = this.spent.rows >= DAY.rows;
        if (kept && (enough || now >= kept.at && now < kept.at + FRESH)) return kept.rows;
        if (enough) return null;
        const rows = this.sql('SELECT who, name, id, t, n FROM lines WHERE hill = ? AND easy = ? ORDER BY t, rowid', hill, +easy);
        this.spent.rows += rows.length * 2;                                                     // once in the index and once in the table
        this.boards.set(key, { at: now, rows });
        return rows;
    }

    get(who, which, now) {
        const all = this.lines(which, now);
        if (!all) return no('often');
        const at = all.findIndex((r, i) => i >= TOP && r.who === who), shown = all.slice(0, TOP).map((r, i) => [r, i + 1]);
        if (at >= 0) shown.push([all[at], at + 1]);
        return { rows: shown.map(([r, i]) => ({ no: i, name: r.name, id: r.id, t: r.t, n: r.n, ...(r.who === who ? { mine: true } : {}) })), all: all.length };
    }

    put(who, { hill, easy, name, id, t, n }, now) {
        const all = this.lines({ hill, easy }, now);
        if (!all) return no('often');
        const was = all.find(r => r.who === who && r.name === name), crowded = !was && all.length >= LINES;
        let mine = was;
        if (!was || t < was.t || n > was.n) {
            if (crowded && t >= all[all.length - 1].t || !was && all.filter(r => r.who === who).length >= NAMES) return no('full');
            if (this.spent.puts >= DAY.puts) return no('often');
            this.spent.puts++;
            if (was && t >= was.t) {                                                            // only more bells: the time stays, and so does its place among equals
                was.n = n;
                this.sql('UPDATE lines SET n = ? WHERE hill = ? AND easy = ? AND who = ? AND name = ?', n, hill, +easy, who, name);
            } else {
                if (was) all.splice(all.indexOf(was), 1);
                if (crowded) { const last = all.pop(); this.erase(hill, easy, last.who, last.name); }
                mine = { who, name, id, t, n: Math.max(n, was ? was.n : 0) };
                const at = all.findIndex(r => r.t > t);
                all.splice(at < 0 ? all.length : at, 0, mine);
                this.sql('INSERT OR REPLACE INTO lines VALUES (?, ?, ?, ?, ?, ?, ?, ?)', hill, +easy, who, name, id, t, mine.n, day(now));        // it gets a new rowid, the highest: behind everybody with the same time
            }
        }
        return { no: all.indexOf(mine) + 1, all: all.length };
    }

    // Only ever this device's own. Board by board, for then each one is found without looking through the whole table.
    drop(who, { name, hill, easy }) {
        for (let h = hill || 1; h <= (hill || HILLS); h++) for (const e of hill ? [easy] : [false, true]) {
            this.erase(h, e, who, name);
            const kept = this.boards.get(h + ' ' + e);
            if (kept) kept.rows = kept.rows.filter(r => r.who !== who || r.name !== name);
        }
        return { ok: true };
    }

    erase(hill, easy, who, name) { this.sql('DELETE FROM lines WHERE hill = ? AND easy = ? AND who = ? AND name = ?', hill, +easy, who, name); }
}
