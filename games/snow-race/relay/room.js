// What a room does, and nothing about how: no Cloudflare and no Node in here, so that worker.js and local.mjs
// share it and test.mjs can try it alone. A room is a list of { seat, who }; whoever calls may hang more on each.
// It passes on what it hears. It does not look inside, it knows no rules, and it keeps nothing.

export const SEATS = 3;
export const LONGEST = 4096;                                    // characters in one message
export const MOST = 90;                                         // messages in one second; a race sends about ten
export const SILENT = 30000;                                    // ms without a ping, though every phone sends one every two seconds: nobody is there any more
export const FULL = 4001, AGAIN = 4002, LOST = 4003, BAD = 4008;        // why a socket was closed

// The four things the relay says by itself.
export const hi = (seat, seats) => JSON.stringify({ hi: { seat, seats } });
export const came = seat => JSON.stringify({ in: seat });
export const went = seat => JSON.stringify({ out: seat });
export const full = () => JSON.stringify({ full: SEATS });

// /room/<code>?who=<token>&was=<seat> -> { code, who, was }, or null if it is anything else. was: the seat he had, if he has had one here.
export function address(url) {
    const room = /^\/room\/([a-z0-9]{10,16})$/.exec(url.pathname), who = url.searchParams.get('who') || '';
    const was = [...Array(SEATS).keys()].find(s => String(s) === url.searchParams.get('was'));
    return room && /^[a-zA-Z0-9]{8,32}$/.test(who) ? { code: room[1], who, was } : null;
}

// origins: the pages that may use the relay, with commas between them.
export const welcome = (origin, origins) => !!origin && String(origins || '').split(',').some(o => o.trim() === origin);

// Somebody comes. left: who has left which seat, [{ seat, who }], the longest ago first, as far as anybody remembers; it may be empty.
// -> { seat, seats, old, others }, or null when all seats are taken.
//    old: his own earlier socket, to be closed. others: who has to be told.
// If a whole house loses its Wi-Fi in the middle of a race, everybody gets his own seat again, whoever is back first.
// And a stranger who comes just then gets one that nobody has had, or the one that has been empty longest: whoever lost the line a moment ago is still racing.
// was: the seat he says he had. It counts only if nobody is remembered in it: the room itself may have been started anew, and then it has forgotten everybody.
export function join(sockets, who, left = [], was = undefined) {
    const old = sockets.find(s => s.who === who), others = sockets.filter(s => s !== old);
    const free = [];
    for (let s = 0; s < SEATS; s++) if (!others.some(o => o.seat === s)) free.push(s);
    const empty = left.filter(l => free.includes(l.seat));
    const fresh = free.filter(s => !empty.some(l => l.seat === s));
    const seat = old ? old.seat : empty.findLast(l => l.who === who)?.seat ?? (fresh.includes(was) ? was : fresh[0]) ?? empty[0]?.seat;
    return seat === undefined ? null : { seat, seats: [seat, ...others.map(o => o.seat)].sort(), old, others };
}

// Somebody has left his seat. -> what is to be remembered from now on.
export const leave = (left, seat, who) => [...left.filter(l => l.seat !== seat), { seat, who }];

// Those who have said nothing for so long that nobody is there: a flat battery sends no goodbye. heard: when each of them pinged last.
export const lost = (sockets, now, silent = SILENT) => sockets.filter(s => now - s.heard > silent);

// Somebody says something. -> { text, to }, or null when it is nothing to be passed on and he has to go.
export function pass(sockets, seat, text) {
    if (typeof text !== 'string' || text.length > LONGEST) return null;
    const all = text[0] === '!';                                // to me too, so that everybody hears it in the same order
    return { text: '[' + seat + ',' + (all ? text.slice(1) : text) + ']', to: all ? sockets : sockets.filter(s => s.seat !== seat) };
}

// Too many at once? meter: an empty {} for each seat, to begin with.
export function tooMany(meter, now) {
    if (!(now >= meter.since && now < meter.since + 1000)) { meter.since = now; meter.n = 0; }
    return ++meter.n > MOST;
}
