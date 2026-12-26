// Tries the relay: node relay/test.mjs      (Node 24.2 or newer)
// 1. room.js alone. 2. The same scenes twice: against local.mjs with real sockets, and against worker.js with small
// stand-ins for the cloud's classes. 3. What only local.mjs has: frames by hand, sudden ends, files, a slow road.
// The stand-ins are as strict as the real thing is said to be, but they are not the real thing.
import net from 'node:net';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import * as room from './room.js';
import { serve } from './local.mjs';

let passed = 0, asked = 0;
const show = x => { const s = JSON.stringify(x); return s && s.length > 300 ? s.slice(0, 300) + '...' : s; };
function check(name, got, want = true) {
    asked++;
    if (JSON.stringify(got) === JSON.stringify(want)) passed++; else console.log('FAIL ' + name + '\n     got  ' + show(got) + '\n     want ' + show(want));
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 3000) { for (const end = Date.now() + ms; Date.now() < end; await wait(5)) if (fn()) return true; return !!fn(); }

const CODE = 'abcdefghij', A = 'aaaaaaaa', B = 'bbbbbbbb', C = 'cccccccc', D = 'dddddddd';
const PAGE = 'https://sureshot125.github.io';

// ---------------------------------------------------------------- 1. room.js
{
    const at = s => room.address(new URL(s, 'http://x'));
    check('address', at('/room/abcdefghij?who=Abcd1234&v=3'), { code: CODE, who: 'Abcd1234' });
    check('address, with the seat he had', ['0', '2', '3', '-1', '01', '1.0', '', 'x', '0&was=1'].map(w => at('/room/abcdefghij?who=Abcd1234&v=3&was=' + w).was ?? null), [0, 2, null, null, null, null, null, null, 0]);
    check('address, longest', !!at('/room/' + 'a'.repeat(16) + '?who=' + 'Z'.repeat(32)));
    for (const bad of ['/', '/room/', '/room/short?who=aaaaaaaa', '/room/' + 'a'.repeat(17) + '?who=aaaaaaaa', '/room/ABCDEFGHIJ?who=aaaaaaaa', '/room/abcdefghij', '/room/abcdefghij?who=short',
        '/room/abcdefghij?who=' + 'a'.repeat(33), '/room/abcdefghij?who=aaaa-aaaa', '/room/abcdefghij/?who=aaaaaaaa', '/room/abcdefghij%0a?who=aaaaaaaa', '/room/abcdefghij?who=aaaaaaaa%0a', '/x/room/abcdefghij?who=aaaaaaaa'])
        check('no address: ' + bad, at(bad), null);
    check('welcome', [room.welcome(PAGE, PAGE), room.welcome('http://b', PAGE + ', http://b'), room.welcome(PAGE + '.evil.com', PAGE), room.welcome('', ''), room.welcome(null, PAGE), room.welcome(PAGE, undefined)], [true, true, false, false, false, false]);

    const a = { seat: 0, who: A }, b = { seat: 1, who: B }, c = { seat: 2, who: C };
    const seat = (list, who, left, was) => { const j = room.join(list, who, left, was); return j && j.seat; };
    check('seats in turn', [seat([], A), seat([a], B), seat([a, b], C), seat([a, b, c], D)], [0, 1, 2, null]);
    check('the gap is filled', [seat([b], C), seat([a, c], D), seat([c], D)], [0, 1, 0]);
    check('the same one gets his seat', room.join([a, b, c], B), { seat: 1, seats: [0, 1, 2], old: b, others: [a, c] });
    const were = [...'021'].reduce((left, s) => room.leave(left, +s, [A, B, C][s]), []);
    check('all gone, back in any order', [seat([], C, were), seat([c], B, were), seat([c, b], A, were)], [2, 1, 0]);
    check('a stranger leaves a seat to whoever may come back', [seat([b], D, [{ seat: 0, who: A }]), seat([b, c], D, [{ seat: 0, who: A }])], [2, 0]);
    check('his old seat is taken: another one', seat([{ seat: 0, who: D }, b], A, [{ seat: 0, who: A }]), 2);
    // somebody left long ago, and somebody else has just lost the line in the race: a stranger gets the seat of the first
    check('a stranger gets the seat that has been empty longest', [seat([b], D, [{ seat: 2, who: C }, { seat: 0, who: A }]), seat([b], D, [{ seat: 0, who: A }, { seat: 2, who: C }])], [2, 0]);
    check('and he who lost it his own', [seat([b, { seat: 2, who: D }], A, [{ seat: 2, who: C }, { seat: 0, who: A }]), seat([b], A, [{ seat: 0, who: A }, { seat: 2, who: C }])], [0, 0]);
    check('the room has forgotten everybody: each gets the seat he says he had', [seat([], C, [], 2), seat([c], A, [], 0), seat([c, a], B, [], 1)], [2, 0, 1]);
    check('but not if somebody sits there, or is remembered in it, and what the room knows itself counts more', [seat([a], B, [], 0), seat([b], D, [{ seat: 2, who: C }], 2), seat([b], A, [{ seat: 0, who: A }], 2), seat([a, b, c], D, [], 1), seat([a, b, c], B, [], 0)], [1, 0, 0, null, 1]);
    check('who left: each seat once, the last one at the end', were.concat(room.leave(were, 0, D)), [[0, A], [2, C], [1, B], [2, C], [1, B], [0, D]].map(([s, who]) => ({ seat: s, who })));
    check('silent for good', room.lost([{ who: A, heard: 1000 }, { who: B, heard: 1001 }, { who: C, heard: 40000 }], 31001).map(p => p.who), [A]);
    const before = JSON.stringify([a, b, c]);
    check('to the others', room.pass([a, b, c], 1, '{"x":1}'), { text: '[1,{"x":1}]', to: [a, c] });
    check('to everybody', room.pass([a, b, c], 1, '!{"x":1}'), { text: '[1,{"x":1}]', to: [a, b, c] });
    check('only one ! is taken off', room.pass([a], 0, '!!').text, '[0,!]');
    check('longest', !!room.pass([a, b], 0, 'x'.repeat(4096)));
    check('too long, not text', [room.pass([a, b], 0, 'x'.repeat(4097)), room.pass([a, b], 0, new ArrayBuffer(3)), room.pass([a, b], 0, undefined)], [null, null, null]);
    check('the list is left alone', JSON.stringify([a, b, c]), before);
    const meter = {}, times = n => { let hit = 0; for (let i = 0; i < 90; i++) hit += room.tooMany(meter, n + i) ? 1 : 0; return hit; };
    check('90 in a second are fine, one more is not', [times(5000), room.tooMany(meter, 5999), room.tooMany(meter, 6000)], [0, true, false]);
    check('the clock is put back', [times(6001), room.tooMany(meter, 100)], [1, false]);
}

// ---------------------------------------------------------------- 2. the same scenes for both
// open(who, code) -> { heard: [texts], shut: code or 0, send, close }
async function scenes(name, open) {
    const say = (what, got, want) => check(name + ': ' + what, got, want);
    const hears = async (p, n) => { await until(() => p.heard.length >= n); return p.heard.splice(0); };
    const quiet = () => wait(name === 'local' ? 60 : 0);

    const a = await open(A), b = await open(B);
    say('hi', [await hears(a, 2), await hears(b, 1)], [['{"hi":{"seat":0,"seats":[0]}}', '{"in":1}'], ['{"hi":{"seat":1,"seats":[0,1]}}']]);
    a.send('{"x":1}'); a.send('!{"go":2}'); b.send('"b"');
    say('passing on', [await hears(a, 2), await hears(b, 2)], [['[0,{"go":2}]', '[1,"b"]'], ['[0,{"x":1}]', '[0,{"go":2}]']]);
    a.send('ping');
    say('ping', await hears(a, 1), ['pong']);
    await quiet();
    say('nobody else hears it', b.heard, []);
    a.send('{"t":"\u00e4\u20ac\ud83d\ude00"}');
    say('all letters', await hears(b, 1), ['[0,{"t":"\u00e4\u20ac\ud83d\ude00"}]']);

    const c = await open(C), d = await open(D);
    say('the third', [await hears(c, 1), await hears(a, 1), await hears(b, 1)], [['{"hi":{"seat":2,"seats":[0,1,2]}}'], ['{"in":2}'], ['{"in":2}']]);
    await until(() => d.shut);
    say('the fourth is turned away', [await hears(d, 1), d.shut], [['{"full":3}'], 4001]);
    await quiet();
    say('and nobody hears of him', [a.heard, b.heard, c.heard], [[], [], []]);

    // both press GO at once: everybody hears the two in the same order
    for (let i = 0; i < 20; i++) { a.send('!"a' + i + '"'); b.send('!"b' + i + '"'); c.send('!"c' + i + '"'); }
    const all = [await hears(a, 60), await hears(b, 60), await hears(c, 60)];
    say('one order for all', [all[0].length, all[0].join() === all[1].join(), all[0].join() === all[2].join()], [60, true, true]);

    const b2 = await open(B);
    await until(() => b.shut);
    say('the same one again', [await hears(b2, 1), b.heard, b.shut, await hears(a, 1), await hears(c, 1)], [['{"hi":{"seat":1,"seats":[0,1,2]}}'], [], 4002, ['{"in":1}'], ['{"in":1}']]);
    b.send('"ghost"');
    b2.send('"new"');
    say('only the new one counts', [await hears(a, 1), await hears(c, 1)], [['[1,"new"]'], ['[1,"new"]']]);
    await quiet();
    say('and no out for the old one', [a.heard, c.heard], [[], []]);

    const other = await open(A, 'zzzzzzzzzz');
    say('another room', await hears(other, 1), ['{"hi":{"seat":0,"seats":[0]}}']);
    other.send('!"mine"');
    say('hears only itself', await hears(other, 1), ['[0,"mine"]']);
    say('and is not heard', [a.heard, b2.heard, c.heard], [[], [], []]);

    a.close();
    say('out', [await hears(b2, 1), await hears(c, 1)], [['{"out":0}'], ['{"out":0}']]);
    const a2 = await open(A);
    say('back in his seat', [await hears(a2, 1), await hears(b2, 1), await hears(c, 1)], [['{"hi":{"seat":0,"seats":[0,1,2]}}'], ['{"in":0}'], ['{"in":0}']]);

    a2.close(); b2.close(); c.close();
    await wait(name === 'local' ? 100 : 0);
    const c2 = await open(C), a3 = await open(A), b3 = await open(B);
    say('a goodbye without a number is answered', [a2.shut, b2.shut, c.shut], Array(3).fill(name === 'local' ? 1005 : 1000));      // 1005: with a Close that has none either
    say('all lost, back the other way round', [(await hears(c2, 3))[0], (await hears(a3, 2))[0], (await hears(b3, 1))[0]], ['{"hi":{"seat":2,"seats":[2]}}', '{"hi":{"seat":0,"seats":[0,2]}}', '{"hi":{"seat":1,"seats":[0,1,2]}}']);

    a3.send('x'.repeat(4096));
    say('4096 letters', (await hears(c2, 1))[0].length, 4100);
    b3.heard.length = 0;
    a3.send('\u20ac'.repeat(4096));
    say('4096 letters of three bytes', (await hears(c2, 1))[0].length, 4100);
    b3.heard.length = 0;
    a3.send('x'.repeat(4097));
    await until(() => a3.shut);
    say('4097 letters', [a3.shut, await hears(b3, 1), await hears(c2, 1)], [4008, ['{"out":0}'], ['{"out":0}']]);
    b3.send(new Uint8Array([1, 2, 3]).buffer);
    await until(() => b3.shut);
    say('not text', [b3.shut, await hears(c2, 1)], [4008, ['{"out":1}']]);

    // a room that nobody has been in before, or that has forgotten it: whoever says where he sat sits there again
    const g = await open(C, 'xxxxxxxxxx', 2), h = await open(A, 'xxxxxxxxxx', 1), i = await open(B, 'xxxxxxxxxx', 1);
    say('the seat he had', [(await hears(g, 3))[0], (await hears(h, 2))[0], (await hears(i, 1))[0]], ['{"hi":{"seat":2,"seats":[2]}}', '{"hi":{"seat":1,"seats":[1,2]}}', '{"hi":{"seat":0,"seats":[0,1,2]}}']);
    for (const p of [g, h, i]) p.close();

    const e = await open(D, 'yyyyyyyyyy'), f = await open(B, 'yyyyyyyyyy');
    await hears(e, 2); await hears(f, 1);
    for (let i = 0; i < 90; i++) e.send(String(i));
    say('90 at once are passed on', (await hears(f, 90)).length, 90);
    for (let i = 0; i < 95; i++) e.send(String(i));
    await until(() => e.shut);
    await until(() => f.heard.includes('{"out":0}'));
    say('more are not', [e.shut, f.heard.pop(), f.heard.length < 92, f.heard.includes('[0,94]')], [4008, '{"out":0}', true, false]);
    f.heard.length = 0;
    const e2 = await open(D, 'yyyyyyyyyy');
    say('he may come back', [await hears(e2, 1), await hears(f, 1)], [['{"hi":{"seat":0,"seats":[0,1]}}'], ['{"in":0}']]);
    e2.send('1');
    say('and be heard', await hears(f, 1), ['[0,1]']);
    for (const p of [c2, other, f, e2]) p.close();
}

// ---- local.mjs with Node's own WebSocket
const relay = await serve({ port: 0 });
const phone = (port, who, code = CODE, was = '') => new Promise((ok, no) => {
    const w = new WebSocket('ws://127.0.0.1:' + port + '/room/' + code + '?who=' + who + '&v=1&was=' + was);
    const p = { heard: [], when: [], shut: 0, send: x => w.send(x), close: () => w.close() };
    w.onmessage = e => { p.heard.push(e.data); p.when.push(performance.now()); };
    w.onopen = () => ok(p);
    w.onclose = e => { p.shut = e.code; no(new Error('closed ' + e.code)); };
});
await scenes('local', (who, code, was) => phone(relay.port, who, code, was));
{ // somebody whose battery is empty says no goodbye. He keeps his seat for a while, and then it is free: for the others, and for somebody new
    const quick = await serve({ port: 0, silent: 300 }), a = await phone(quick.port, A), b = await phone(quick.port, B), c = await phone(quick.port, C);
    for (let k = 0; k < 4; k++) { await wait(50); a.send('ping'); b.send('ping'); c.send('ping'); }
    b.send('1'); await wait(30); check('local: who pings stays', [a.heard.filter(x => x !== 'pong').length, a.shut, c.shut], [4, 0, 0]);
    for (let k = 0; k < 8; k++) { await wait(50); a.send('ping'); b.send('ping'); }
    a.send('2'); await until(() => c.shut); check('local: who does not is taken out', [c.shut, b.heard.includes('{"out":2}'), a.heard.includes('{"out":2}'), a.shut, b.shut], [room.LOST, true, true, 0, 0]);
    const e = await phone(quick.port, C); for (let k = 0; k < 8; k++) { await wait(50); a.send('ping'); b.send('ping'); }
    const d = await phone(quick.port, D); await until(() => d.heard.length); check('local: and somebody new gets his seat', [d.heard[0], e.shut], ['{"hi":{"seat":2,"seats":[0,1,2]}}', room.LOST]);
    await quick.close();
}

// ---- worker.js with stand-ins
const cloud = { rooms: new Map() };
{
    registerHooks({
        resolve: (what, ctx, next) => what === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : next(what, ctx)
    });
    const real = globalThis.Response;
    // One end. Like the real one it refuses to send before it was accepted and after it was closed.
    class End {
        constructor() { this.heard = []; this.shut = 0; this.saved = null; this.accepted = false; this.over = false; }
        accept() { this.accepted = true; }
        send(text) { if (!this.accepted) throw new TypeError('not accepted'); if (this.over) throw new TypeError('send after close'); this.other.heard.push(text); }
        close(code) { if (!this.accepted) throw new TypeError('not accepted'); if (!(code >= 1000 && code < 5000) || [1004, 1005, 1006, 1015].includes(code)) throw new RangeError('no such code'); if (this.over) return; this.over = true; this.other.shut = code; }
        serializeAttachment(x) { const s = JSON.stringify(x); if (s.length > 16384) throw new Error('too big'); this.saved = s; }
        deserializeAttachment() { return JSON.parse(this.saved); }
    }
    globalThis.WebSocketPair = class { constructor() { this[0] = new End(); this[1] = new End(); this[0].other = this[1]; this[1].other = this[0]; } };
    globalThis.WebSocketRequestResponsePair = class { constructor(ask, answer) { this.ask = ask; this.answer = answer; } };
    globalThis.Response = class { constructor(body, init = {}) { this.body = body; this.status = init.status || 200; this.webSocket = init.webSocket; } };      // Node's own knows no 101
    const { default: worker, Room } = await import('./worker.js');

    const env = {
        ORIGINS: PAGE + ',http://other.example',
        ROOM: {
            getByName(name) {
                let r = cloud.rooms.get(name);
                if (!r) {
                    const list = [];
                    const ctx = { acceptWebSocket(ws) { ws.accepted = true; list.push(ws); }, getWebSockets: () => list.slice(), setWebSocketAutoResponse(p) { ctx.auto = p; }, getWebSocketAutoResponseTimestamp: ws => ws.pinged || null };
                    cloud.rooms.set(name, r = { ctx, list, object: new Room(ctx, {}) });
                    r.sleep = () => { r.object = new Room(ctx, {}); };
                }
                return { fetch: async request => r.object.fetch(request) };
            }
        }
    };
    const get = (path, headers = {}) => worker.fetch({ url: 'https://relay.example' + path, method: 'GET', headers: new Headers(headers) }, env);
    const up = { Upgrade: 'websocket', Origin: PAGE };
    const open = async (who, code = CODE, was = '') => {
        const r = await get('/room/' + code + '?who=' + who + '&v=1&was=' + was, up), ws = r.webSocket, home = cloud.rooms.get(code);
        ws.server = ws.other;
        return {
            heard: ws.heard, get shut() { return ws.shut; }, status: r.status, server: ws.other,
            send(x) {                                                       // what was on its way when he was thrown out arrives all the same
                if (x === home.ctx.auto.ask) { ws.other.pinged = new Date(); ws.heard.push(home.ctx.auto.answer); } else home.object.webSocketMessage(ws.other, x);
            },
            // the runtime tells the object of a Close, and only then forgets the socket. The answer has to come from the object: 1005 is what it hears if the phone gave no number
            close() { home.object.webSocketClose(ws.other, 1005, '', true); home.list.splice(home.list.indexOf(ws.other), 1); }
        };
    };
    await scenes('worker', open);

    check('worker: / says ok', [(await get('/')).status, (await get('/')).body], [200, 'ok']);
    check('worker: anything else', [(await get('/x', up)).status, (await get('/room/abc?who=aaaaaaaa', up)).status, (await get('/room/abcdefghij?who=aaaaaaaa', { Origin: PAGE })).status], [404, 404, 404]);
    check('worker: from elsewhere', [(await get('/room/abcdefghij?who=aaaaaaaa', { Upgrade: 'websocket' })).status, (await get('/room/abcdefghij?who=aaaaaaaa', { Upgrade: 'websocket', Origin: 'https://evil.example' })).status], [403, 403]);
    const w = await open(A, 'wwwwwwwwww');
    check('worker: 101', w.status, 101);
    check('worker: the second page on the list', (await get('/room/wwwwwwwwww?who=bbbbbbbb', { Upgrade: 'WebSocket', Origin: 'http://other.example' })).status, 101);

    // asleep between any two messages
    const nap = cloud.rooms.get('wwwwwwwwww');
    nap.sleep();
    w.heard.length = 0;
    const x = await open(C, 'wwwwwwwwww');
    nap.sleep();
    x.send('!"up"');
    check('worker: after a sleep everybody still has his seat', [x.heard, w.heard], [['{"hi":{"seat":2,"seats":[0,1,2]}}', '[2,"up"]'], ['{"in":2}', '[2,"up"]']]);
    nap.sleep();
    w.close();
    nap.sleep();
    x.heard.length = 0;
    const w2 = await open(A, 'wwwwwwwwww');
    check('worker: gone, slept, back', [w2.heard, x.heard], [['{"hi":{"seat":0,"seats":[0,1,2]}}'], ['{"in":0}']]);

    // a socket that breaks: Error, and perhaps Close after it. Said once.
    x.heard.length = 0;
    nap.object.webSocketError(w2.server, new Error('lost'));
    nap.object.webSocketClose(w2.server, 1006, '', false);
    check('worker: broken, said once', x.heard, ['{"out":0}']);
    // one who is closed already but not yet reported does not keep the others from hearing
    const y = await open(A, 'wwwwwwwwww'), z = await open(D, 'wwwwwwwwww');
    check('worker: full', [z.heard, z.shut], [['{"full":3}'], 4001]);
    check('worker: whoever is turned away is never one of the room', nap.list.includes(z.server), false);        // closed at once, a socket that may sleep stays open in Cloudflare's engine
    nap.object.webSocketMessage(z.server, '"hello?"');
    y.server.over = true;
    y.server.close = () => { throw new Error('closed'); };
    x.heard.length = 0;
    x.send('!1');
    check('worker: one deaf, the others hear', x.heard, ['[2,1]']);
    nap.object.webSocketMessage(y.server, new ArrayBuffer(1));
    check('worker: thrown out though closed', x.heard, ['[2,1]', '{"out":0}']);

    // empty batteries: one never pinged at all, one did, long ago
    const old = await open(A, 'vvvvvvvvvv'), dim = await open(B, 'vvvvvvvvvv'), fit = await open(C, 'vvvvvvvvvv'), back = (ws, ms) => ws.serializeAttachment({ ...ws.deserializeAttachment(), since: Date.now() - ms });
    for (const p of [old, dim, fit]) back(p.server, 60000);
    dim.server.pinged = new Date(Date.now() - 31000); fit.send('ping'); fit.heard.length = 0; cloud.rooms.get('vvvvvvvvvv').sleep();
    fit.send('1');
    check('worker: the silent ones are taken out', [old.shut, dim.shut, fit.shut, fit.heard], [room.LOST, room.LOST, 0, ['{"out":0}', '{"out":1}']]);
    const young = await open(D, 'uuuuuuuuuu'); await open(A, 'uuuuuuuuuu'); check('worker: whoever has only just come is not', young.shut, 0);
    globalThis.Response = real;
}

// ---------------------------------------------------------------- 3. local.mjs by hand
const MASK = Buffer.from([7, 77, 177, 237]);
// A frame as a phone sends it. o: { fin, masked, op, extra (other bits), say (a length that is not true) }
function frame(text, o = {}) {
    const data = Buffer.from(text), n = o.say ?? data.length, masked = o.masked !== false;
    const head = Buffer.alloc(n < 126 && !o.wide ? 2 : n < 65536 ? 4 : 10);
    head[0] = (o.fin === false ? 0 : 0x80) | (o.extra || 0) | (o.op ?? 1);
    if (head.length === 2) head[1] = n; else if (head.length === 4) { head[1] = 126; head.writeUInt16BE(n, 2); } else { head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
    if (!masked) return Buffer.concat([head, data]);
    head[1] |= 0x80;
    return Buffer.concat([head, MASK, data.map((b, i) => b ^ MASK[i & 3])]);
}
// A bare socket. heard: [op, text] of every frame that comes back.
function bare(who, code, { headers = {}, along = '' } = {}) {
    return new Promise((ok, no) => {
        const s = net.connect(relay.port, '127.0.0.1');
        let got = Buffer.alloc(0), open = false;
        const p = { heard: [], ended: false, answer: '', put: b => s.write(b), s };
        s.on('error', () => {});
        s.on('close', () => { p.ended = true; ok(p); });
        s.on('data', d => {
            got = Buffer.concat([got, d]);
            if (!open) {
                const i = got.indexOf('\r\n\r\n');
                if (i < 0) return;
                p.answer = got.subarray(0, i).toString(); got = got.subarray(i + 4); open = true; ok(p);
            }
            while (got.length >= 2) {
                const at = got[1] === 126 ? 4 : 2, n = got[1] === 126 ? got.readUInt16BE(2) : got[1];
                if (got.length < at + n) return;
                const data = got.subarray(at, at + n), op = got[0] & 15;
                p.heard.push([op, op === 8 ? (n ? data.readUInt16BE(0) : 0) : data.toString()]);
                got = got.subarray(at + n);
            }
        });
        const h = { Host: '127.0.0.1:' + relay.port, Upgrade: 'websocket', Connection: 'Upgrade', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', ...headers };
        s.write(Buffer.concat([Buffer.from('GET /room/' + code + '?who=' + who + ' HTTP/1.1\r\n' + Object.entries(h).filter(e => e[1]).map(e => e.join(': ')).join('\r\n') + '\r\n\r\n'), Buffer.from(along)]));
        setTimeout(() => no(new Error('no answer')), 5000).unref();
    });
}
{
    const code = 'framesframes', ear = await phone(relay.port, B, code);
    const next = async (n = 1) => { await until(() => ear.heard.length >= n); return ear.heard.splice(0); };
    await next();
    let p = await bare(A, code, { along: frame('"early"') });
    check('frames: the key is answered as the standard says', /Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK\+xOo=/.test(p.answer));
    check('frames: something sent along with the first request', await next(2), ['{"in":1}', '[1,"early"]']);
    for (const b of frame('"one by one"')) { p.put(Buffer.from([b])); await wait(1); }
    check('frames: byte by byte', await next(), ['[1,"one by one"]']);
    p.put(Buffer.concat([frame('1'), frame('2'), frame('!3'), frame('"' + 'x'.repeat(300) + '"'), frame('4').subarray(0, 3)]));
    check('frames: several in one packet', await next(4), ['[1,1]', '[1,2]', '[1,3]', '[1,"' + 'x'.repeat(300) + '"]']);
    p.put(frame('4').subarray(3));
    check('frames: and the rest of the last one', await next(), ['[1,4]']);
    p.put(Buffer.concat([frame('{"a":"\u20ac', { fin: false }).subarray(0), frame('hey', { op: 9 }), frame('', { op: 10 }), frame('bc', { fin: false, op: 0 }), frame('"}', { op: 0 })]));
    check('frames: one message in three, a ping in between', await next(), ['[1,{"a":"\u20acbc"}]']);
    await until(() => p.heard.some(h => h[0] === 10));
    check('frames: the ping is answered', p.heard.filter(h => h[0] === 10), [[10, 'hey']]);
    const euro = Buffer.from('"\u20ac"');
    p.put(Buffer.concat([frame(euro.subarray(0, 2), { fin: false }), frame(euro.subarray(2), { op: 0 })]));
    check('frames: cut in the middle of a letter', await next(), ['[1,"\u20ac"]']);
    p.put(frame('"' + 'y'.repeat(200) + '"').subarray(0, 3)); await wait(20);
    p.put(frame('"' + 'y'.repeat(200) + '"').subarray(3));
    check('frames: cut in the middle of the length', await next(), ['[1,"' + 'y'.repeat(200) + '"]']);
    p.put(frame('5', { wide: true }));
    check('frames: a length written longer than need be', await next(), ['[1,5]']);
    p.put(frame('', { op: 1 }));
    check('frames: an empty message', await next(), ['[1,]']);
    p.put(Buffer.concat([frame(Buffer.from([3, 232]), { op: 8 }), frame('"after"')]));
    check('frames: close', await next(), ['{"out":1}']);
    await until(() => p.ended);
    check('frames: close is answered, and nothing after it counts', [p.heard.at(-1), p.ended, ear.heard], [[8, 1000], true, []]);

    // whatever is wrong: closed with the right number, and the others hear out, once
    for (const [what, bytes, number] of [
        ['not masked', frame('1', { masked: false }), 1002], ['squeezed', frame('1', { extra: 0x40 }), 1002], ['unknown kind', frame('1', { op: 3 }), 1002], ['unknown control kind', frame('', { op: 11 }), 1002],
        ['the rest of nothing', frame('1', { op: 0 }), 1002], ['a new one inside another', Buffer.concat([frame('1', { fin: false }), frame('2')]), 1002],
        ['a ping in pieces', frame('', { op: 9, fin: false }), 1002], ['a long ping', frame('x'.repeat(126), { op: 9 }), 1002],
        ['broken letters', frame(Buffer.from([0x22, 0xff, 0x22])), 1007], ['bytes', frame('1', { op: 2 }), 4008], ['too long', frame('x'.repeat(4097)), 4008],
        ['a length of four thousand million, and nothing behind it', frame('', { say: 4294967296 }), 4008],
        ['too long in pieces', Buffer.concat([frame('x'.repeat(4000), { fin: false }), ...Array.from({ length: 4 }, () => frame('x'.repeat(4000), { op: 0, fin: false }))]), 4008]
    ]) {
        p = await bare(A, code);
        await next();
        p.put(bytes);
        const said = await next();
        p.put(frame('"still here"'));                                               // and is not listened to any more
        await until(() => p.ended, 2500);
        check('wrong: ' + what, [p.heard.filter(h => h[0] === 8), said, p.ended], [[[8, number]], ['{"out":1}'], true]);
    }

    // sudden ends
    p = await bare(A, code); await next();
    p.s.resetAndDestroy();
    check('ends: torn off', await next(), ['{"out":1}']);
    p = await bare(A, code); await next();
    p.put(frame('"half"').subarray(0, 4)); p.s.end();
    check('ends: hung up in the middle of a frame', await next(), ['{"out":1}']);
    await until(() => p.ended);
    check('ends: that socket is let go', p.ended);
    p = await bare(A, code); await next();
    const again = await phone(relay.port, A, code);
    p.s.destroy();
    await wait(80);
    check('ends: an old socket that dies late says nothing', ear.heard.splice(0), ['{"in":1}']);
    ear.send('!7');
    check('ends: and the new one is there', [await next(), await until(() => again.heard.includes('[0,7]'))], [['[0,7]'], true]);
    // a storm of comings and goings leaves nobody behind
    const storm = await Promise.all(Array.from({ length: 60 }, (_, i) => bare('storm' + String(i).padStart(4, '0'), 'storm' + String(i % 20).padStart(6, '0'))));
    storm.forEach((s, i) => i % 2 ? s.s.resetAndDestroy() : s.s.end(frame(Buffer.from([3, 232]), { op: 8 })));
    await until(() => storm.every(s => s.ended));
    await wait(100);
    const calm = await phone(relay.port, D, 'storm000003');
    await until(() => calm.heard.length);
    check('ends: after a storm the room is empty', JSON.parse(calm.heard[0]).hi.seats.length, 1);

    // who may come in
    const at = async o => (await bare('strange1', 'originorigin', o)).answer.split('\r\n')[0].slice(9, 12);
    check('origin: pages of this computer, or no page at all', [await at({}), await at({ headers: { Origin: 'http://localhost:5000' } }), await at({ headers: { Origin: 'http://127.0.0.1' } }), await at({ headers: { Origin: 'http://[::1]:1' } })], ['101', '101', '101', '101']);
    check('origin: others', [await at({ headers: { Origin: 'https://evil.example' } }), await at({ headers: { Origin: 'http://localhost.evil.example' } }), await at({ headers: { Origin: 'null' } }), await at({ headers: { Origin: 'http://10.1.2.3:8787', Host: '10.1.2.3:8787' } })], ['403', '403', '403', '403']);
    check('no key', await at({ headers: { 'Sec-WebSocket-Key': '' } }), '404');
    check('no such room', (await bare('strange1', 'short')).answer.slice(9, 12), '404');
    const odd = net.connect(relay.port, '127.0.0.1');
    const said = await new Promise(ok => { odd.on('data', d => ok(d.toString().slice(9, 12))); odd.write('GET // HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: x\r\n\r\n'); });
    check('not even an address', said, '404');
    ear.close(); again.close(); calm.close();
}
{
    // files. http.request and not fetch: fetch tidies up the address before anybody sees it
    const get = (p, method = 'GET') => new Promise((ok, no) => {
        http.request({ port: relay.port, host: '127.0.0.1', path: p, method }, r => { let n = 0; r.on('data', d => { n += d.length; }); r.on('end', () => ok([r.statusCode, r.headers['content-type'], n])); }).on('error', no).end();
    });
    check('files: the page', (await get('/')).slice(0, 2), [200, 'text/html; charset=utf-8']);
    check('files: with a query', (await get('/index.html?relay=8787#x'))[0], 200);
    check('files: a script', (await get('/rules.js')).slice(0, 2), [200, 'text/javascript; charset=utf-8']);
    check('files: a folder further down', (await get('/relay/room.js'))[0], 200);
    check('files: HEAD has no body', (await get('/rules.js', 'HEAD')).filter((x, i) => i !== 1), [200, 0]);
    for (const p of ['/nothing.js', '/art', '/../../SPEC.md', '/..%2f..%2fSPEC.md', '/%2e%2e/%2e%2e/SPEC.md', '/..%5c..%5cSPEC.md', '/..\\..\\SPEC.md', '/art/../../../SPEC.md', '//../SPEC.md', '/C:/Windows/win.ini', '/C%3a%5cWindows%5cwin.ini',
        '//127.0.0.1/c$/Windows/win.ini', '/rules.js%00', '/rules.js::$DATA', '/rules.js.', '/.git/config', '/%', '/nul', '/con', 'http://x/../SPEC.md'])
        check('files: not ' + p, (await get(p))[0], 404);
    check('files: only looked at', [(await get('/rules.js', 'POST'))[0], (await get('/rules.js', 'DELETE'))[0]], [404, 404]);
}
{
    // bad phones: at least so late each way, never out of order
    const slow = await serve({ port: 0, late: 60, shake: 50 });
    const a = await phone(slow.port, A), b = await phone(slow.port, B);
    await until(() => a.heard.length === 2 && b.heard.length === 1);
    a.heard.length = b.heard.length = b.when.length = a.when.length = 0;
    const sent = [];
    for (let i = 0; i < 40; i++) { sent.push(performance.now()); a.send(String(i)); await wait(15); }
    await until(() => b.heard.length === 40);
    const took = b.when.map((t, i) => t - sent[i]).sort((x, y) => x - y);
    check('late: in order', b.heard, sent.map((_, i) => '[0,' + i + ']'));
    check('late: at least twice 60 ms, never much more than twice 110 (' + took[0].toFixed(0) + ' to ' + took[39].toFixed(0) + ')', took[0] >= 118 && took[39] < 330);
    check('late: and not all the same', took[39] - took[0] > 15);
    const t = performance.now();
    a.send('ping');
    await until(() => a.heard.length);
    check('late: ping too', a.heard[0] === 'pong' && performance.now() - t >= 118);
    a.send('"last words"'); a.close();
    await until(() => b.heard.length === 42);
    check('late: the last words before the end', b.heard.slice(40), ['[0,"last words"]', '{"out":0}']);
    b.close();
    await slow.close();
}
{
    // for the whole house: only the page that was handed out here, under the address it was asked for.
    // Only the rule is tried. Really listening to the whole house would make the firewall ask questions.
    const wide = await serve({ port: 0, all: true, host: '127.0.0.1' });
    const at = (origin, host) => new Promise(ok => {
        const r = http.request({ port: wide.port, host: '127.0.0.1', path: '/room/abcdefghij?who=aaaaaaaa', headers: { Host: host, Origin: origin, Upgrade: 'websocket', Connection: 'Upgrade', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==' } }, x => ok(x.statusCode));
        r.on('upgrade', (x, s) => { s.destroy(); ok(x.statusCode); }).end();
    });
    check('all: who may come in', [await at('http://10.1.2.3:8787', '10.1.2.3:8787'), await at('http://10.9.9.9', '10.1.2.3:8787')], [101, 403]);
    await wide.close();
}
{
    const taken = await serve({ port: relay.port }).then(() => 'open', e => e.code);
    check('a port that is taken is an error, not a silence', taken, 'EADDRINUSE');
    const p = await phone(relay.port, A, 'lastlastlast');
    await relay.close();
    check('shut: everybody is let go', await until(() => p.shut), true);
}

{
    // as a program
    const run = spawn(process.execPath, [fileURLToPath(new URL('local.mjs', import.meta.url)), '0', '--late=40', '--shake=5']);
    const line = await new Promise(ok => { run.stdout.on('data', d => ok(d.toString())); run.on('exit', () => ok('')); });
    const port = Number((/^http:\/\/localhost:(\d+)\/\n$/.exec(line) || [])[1]);
    check('program: says where it is', port > 0);
    const p = await phone(port, A), t = performance.now();
    p.heard.length = 0;
    p.send('ping');
    await until(() => p.heard.includes('pong'));
    check('program: is as late as it was told', performance.now() - t >= 78);
    // from outside nobody reaches it: not under any other address of this computer
    const outside = Object.values(networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address);
    const reached = await Promise.all(outside.map(a => new Promise(ok => { const s = net.connect({ port, host: a, timeout: 3000 }, () => { s.destroy(); ok(true); }); s.on('error', () => ok(false)); s.on('timeout', () => { s.destroy(); ok(false); }); })));
    check('program: only this computer can reach it', reached.includes(true), false);
    run.kill();
}

console.log(passed + ' of ' + asked + ' checks pass');
process.exitCode = passed === asked ? 0 : 1;
