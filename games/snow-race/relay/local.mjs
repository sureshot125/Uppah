// The relay on this computer, for trying things out. The rules are the same as up there (room.js and board.js); the rest is
// Node's standard library, with the WebSocket written by hand. It hands out the game's files on the same port.
// The leaderboard is kept in memory and is gone when the program ends.
//   node relay/local.mjs [port] [--late=120] [--shake=60] [--all]
// late: ms on the way, each way. shake: up to so many more, by chance; nothing overtakes anything.
// all: for other devices in the house too. Without it only this computer can reach it. The first time Windows
// asks whether its firewall should let them in.
// From a test: const relay = await serve({ port: 0, late: 60 }); relay.port; await relay.close();
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as room from './room.js';
import * as board from './board.js';

const GAME = fs.realpathSync(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = {
    html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
    json: 'application/json', md: 'text/plain; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', mp3: 'audio/mpeg'
};

// ---- files ----

// The file an address means, or null. Every part has to be a plain name: no '..', no drive, no backslash, nothing hidden.
// After that the real place is looked up, so that no link leads out of the folder either.
function fileFor(pathname) {
    try {
        const parts = decodeURIComponent(pathname).split('/').slice(1);
        if (parts[parts.length - 1] === '') parts[parts.length - 1] = 'index.html';
        if (!parts.every(p => /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(p))) return null;
        const file = fs.realpathSync(path.join(GAME, ...parts));
        return file.startsWith(GAME + path.sep) && fs.statSync(file).isFile() ? file : null;
    } catch { return null; }
}

function hand(req, res) {
    const file = /^(GET|HEAD)$/.test(req.method) && fileFor(req.url.split(/[?#]/)[0]);
    if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return; }
    fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream', 'Content-Length': data.length, 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : data);
    });
}

// ---- WebSocket ----

// A slow road: whatever is put on it comes out late, each thing a little differently, but in the same order.
function road(late, shake) {
    if (!late && !shake) return go => go();
    const queue = [];
    const run = () => {
        while (queue.length && queue[0].at <= performance.now()) queue.shift().go();
        if (queue.length) setTimeout(run, queue[0].at - performance.now());
    };
    return go => {
        queue.push({ at: performance.now() + late + Math.random() * shake, go });
        if (queue.length === 1) setTimeout(run, queue[0].at - performance.now());
    };
}

const TEXT = 1, BINARY = 2, CLOSE = 8, PING = 9, PONG = 10;

function frame(op, data) {
    const n = data.length, head = Buffer.alloc(n < 126 ? 2 : 4);                    // nothing here is ever as long as 65536
    head[0] = 0x80 | op;
    if (n < 126) head[1] = n; else { head[1] = 126; head.writeUInt16BE(n, 2); }
    return Buffer.concat([head, data]);
}

// One phone's line. on.text(text), on.bad(code) and on.gone() are called; gone exactly once, however it ends.
// -> { send(text), close(code, why) }
function line(socket, head, late, shake, on) {
    const into = road(late, shake), out = road(late, shake);
    let bytes = head, parts = [], kind = 0, deaf = false, shut = false, left = false;
    const put = (op, data) => { if (socket.writable) socket.write(frame(op, data)); };
    const gone = () => { deaf = true; if (!left) { left = true; into(on.gone); } };
    const bad = code => { deaf = true; into(() => on.bad(code)); };

    // One whole frame off the front of what has come in, or null if there is more to wait for.
    function next() {
        if (bytes.length < 2) return null;
        const op = bytes[0] & 15, fin = bytes[0] > 127, small = bytes[1] & 127;
        if (bytes[0] & 0x70 || bytes[1] < 128) return { wrong: 1002 };              // squeezed, though nobody agreed on that, or not masked
        if (op >= 8 && (!fin || small > 125)) return { wrong: 1002 };
        const at = small === 126 ? 4 : small === 127 ? 10 : 2;
        if (bytes.length < at) return null;
        const n = small === 126 ? bytes.readUInt16BE(2) : small === 127 ? Number(bytes.readBigUInt64BE(2)) : small;
        if (n + parts.reduce((a, p) => a + p.length, 0) > room.LONGEST * 3) return { wrong: room.BAD };    // one character is at most three bytes. Said before all of it is here
        if (bytes.length < at + 4 + n) return null;
        const data = Buffer.from(bytes.subarray(at + 4, at + 4 + n));
        for (let i = 0; i < n; i++) data[i] ^= bytes[at + (i & 3)];
        bytes = bytes.subarray(at + 4 + n);
        return { op, fin, data };
    }

    function read(more) {
        if (deaf) return;
        bytes = bytes.length ? Buffer.concat([bytes, more]) : more;
        for (let f; !deaf && (f = next());) {
            if (f.wrong) bad(f.wrong);
            else if (f.op === PING) put(PONG, f.data);
            else if (f.op === PONG) continue;
            else if (f.op === CLOSE) { if (!shut) put(CLOSE, f.data.subarray(0, 2)); shut = true; gone(); socket.end(); }
            else if (f.op === BINARY) bad(room.BAD);
            else if (f.op > BINARY || (f.op === TEXT) === (kind === TEXT)) bad(1002);       // unknown, a new message inside another, or the rest of none
            else {
                kind = f.fin ? 0 : TEXT;
                parts.push(f.data);
                if (!f.fin) continue;
                let text;
                try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.concat(parts)); } catch { bad(1007); break; }
                parts = [];
                into(() => on.text(text));
            }
        }
    }

    socket.setNoDelay(true);
    socket.on('data', read);
    socket.on('error', () => {});                                                   // a phone that vanishes; 'close' always follows
    socket.on('end', () => socket.end());
    socket.on('close', gone);
    queueMicrotask(() => read(Buffer.alloc(0)));                                    // what came along with the first request
    return {
        send: text => { if (!shut) out(() => put(TEXT, Buffer.from(text))); },
        close(code, why) {
            if (shut) return;
            shut = true;
            const data = Buffer.from('  ' + why);
            data.writeUInt16BE(code, 0);
            out(() => { put(CLOSE, data); setTimeout(() => socket.destroy(), 1000).unref(); });     // if he does not answer
        }
    };
}

// ---- the relay ----

const HOME = ['localhost', '127.0.0.1', '[::1]'];
// Pages from this computer. With --all also the pages handed out here, under whatever address the other device used.
// No origin at all: not a page but a program, a test for one.
function near(origin, host, all) {
    if (!origin) return true;
    try { const from = new URL(origin); return HOME.includes(from.hostname) || (all && from.host === host); } catch { return false; }
}

export function serve({ port = 8787, late = 0, shake = 0, all = false, host = all ? '0.0.0.0' : '127.0.0.1', silent = room.SILENT } = {}) {
    const rooms = new Map(), sockets = new Set(), table = new DatabaseSync(':memory:'), book = new board.Book((text, ...values) => table.prepare(text).all(...values));
    const server = http.createServer((req, res) => req.url.split(/[?#]/)[0] === '/board' ? read(req, res) : hand(req, res));

    async function read(req, res) {
        const origin = req.headers.origin;
        try {
            const { status, headers, body } = await board.call({
                method: req.method, origin, welcome: near(origin, req.headers.host, all), pieces: req.iterator({ destroyOnReturn: false }),
                ask: asked => book.ask(asked, req.socket.remoteAddress)
            });
            res.writeHead(status, headers); res.end(body);
        } catch { res.destroy(); }                                                  // hung up in the middle
    }

    function enter({ code, who, was }, socket, head) {
        const r = rooms.get(code) || { people: [], left: [] };
        rooms.set(code, r);
        const me = { who, seat: -1, meter: {}, heard: performance.now() };
        const tell = (list, text) => list.forEach(p => p.line.send(text));
        const leave = () => {
            if (!r.people.includes(me)) return;                                     // replaced, turned away or thrown out before
            r.people = r.people.filter(p => p !== me);
            r.left = room.leave(r.left, me.seat, who);
            tell(r.people, room.went(me.seat));
            if (!r.people.length) setTimeout(() => { if (!r.people.length && rooms.get(code) === r) rooms.delete(code); }, 10000).unref();
        };
        const out = me.out = code => { leave(); me.line.close(code, ''); };
        const sweep = () => room.lost(r.people.filter(p => p.who !== who), performance.now(), silent).forEach(p => p.out(room.LOST));
        me.line = line(socket, head, late, shake, {
            text(text) {
                if (!r.people.includes(me)) return;
                if (text === 'ping') { me.heard = performance.now(); return me.line.send('pong'); }     // up there this is answered without waking anybody, so it is not counted here either
                const mail = !room.tooMany(me.meter, performance.now()) && room.pass(r.people, me.seat, text);
                if (mail) { tell(mail.to, mail.text); sweep(); } else out(room.BAD);
            },
            bad: out,
            gone: leave
        });
        sweep();
        const got = room.join(r.people, who, r.left, was);
        if (!got) { me.line.send(room.full()); me.line.close(room.FULL, 'full'); return; }
        me.seat = got.seat;
        r.people = [...got.others, me];
        if (got.old) got.old.line.close(room.AGAIN, 'again');
        me.line.send(room.hi(got.seat, got.seats));
        tell(got.others, room.came(got.seat));
    }

    server.on('upgrade', (req, socket, head) => {
        const no = what => socket.end('HTTP/1.1 ' + what + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
        socket.on('error', () => {});
        let asked = null;
        try { asked = room.address(new URL(req.url, 'http://localhost')); } catch { /* not an address */ }
        const key = req.headers['sec-websocket-key'];
        if (!asked || !key || !/^websocket$/i.test(req.headers.upgrade)) return no('404 Not Found');
        if (!near(req.headers.origin, req.headers.host, all)) return no('403 Forbidden');
        sockets.add(socket);
        socket.on('close', () => sockets.delete(socket));
        socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '
            + createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
        enter(asked, socket, head);
    });

    return new Promise((ok, no) => {
        server.on('error', no);
        server.listen(port, host, () => ok({
            port: server.address().port,
            close: () => new Promise(done => { server.close(() => done()); server.closeAllConnections(); sockets.forEach(s => s.destroy()); })
        }));
    });
}

if (import.meta.main) {
    const has = name => process.argv.find(a => a === '--' + name || a.startsWith('--' + name + '=')), num = name => Number((has(name) || '=0').split('=')[1]) || 0;
    const relay = await serve({ port: Number(process.argv.slice(2).find(a => /^\d+$/.test(a)) || 8787), late: num('late'), shake: num('shake'), all: !!has('all') });
    console.log('http://localhost:' + relay.port + '/');
}
