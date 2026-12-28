// The relay in the cloud: one small object for each room, which passes messages between two or three phones, and a single
// one for the leaderboard. What a room does is in room.js, and what the board does in board.js; this is only the plumbing.
// Of the rooms nothing is stored, and nothing at all is logged.
import { DurableObject } from 'cloudflare:workers';
import * as room from './room.js';
import * as board from './board.js';

export default {
    fetch(request, env) {
        const url = new URL(request.url), asked = room.address(url);
        if (url.pathname === '/') return new Response('ok');
        if (url.pathname === '/board') return read(request, env);
        if (!asked || (request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('not found', { status: 404 });
        if (!room.welcome(request.headers.get('Origin'), env.ORIGINS)) return new Response('not from there', { status: 403 });
        return env.ROOM.getByName(asked.code).fetch(request);
    }
};

// The board. Only what makes sense wakes the object. The internet address is only there to be counted; it is kept nowhere.
async function read(request, env) {
    const origin = request.headers.get('Origin');
    const { status, headers, body } = await board.call({
        method: request.method, origin, welcome: room.welcome(origin, env.ORIGINS), pieces: request.body,
        ask: asked => env.BOARD.getByName('board').ask(asked, request.headers.get('CF-Connecting-IP') || '')
    });
    return new Response(body, { status, headers });
}

const send = (ws, text) => { try { ws.send(text); } catch { /* he is just going; the others shall hear it all the same */ } };
const close = (ws, code, why) => { try { ws.close(code, why); } catch { /* closed already */ } };

// The object may be put to sleep between two messages and wake up with empty hands. So seat and token are attached to
// the socket itself. Without an attachment a socket does not count: turned away, replaced, thrown out or gone.
export class Room extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));     // answered without waking up
        this.left = [];                                                                     // these two may be forgotten in a sleep, and it does no harm
        this.meters = Array.from({ length: room.SEATS }, () => ({}));
    }

    people() {
        return this.ctx.getWebSockets().map(ws => ({ ...ws.deserializeAttachment(), ws })).filter(p => p.who);
    }

    // Pings are answered without waking up, but it is noted when. That is looked at whenever somebody comes or says something.
    // who: he is here just now, perhaps on a new socket.
    sweep(who) {
        const all = this.people().filter(p => p.who !== who).map(p => ({ ...p, heard: Math.max(p.since, Number(this.ctx.getWebSocketAutoResponseTimestamp(p.ws))) }));
        for (const p of room.lost(all, Date.now())) { this.gone(p.ws); close(p.ws, room.LOST, ''); }
    }

    fetch(request) {
        const { who, was } = room.address(new URL(request.url));
        const [client, server] = Object.values(new WebSocketPair());
        this.sweep(who);
        const got = room.join(this.people(), who, this.left, was);
        if (got) {
            this.ctx.acceptWebSocket(server);
            if (got.old) { got.old.ws.serializeAttachment(null); close(got.old.ws, room.AGAIN, 'again'); }
            server.serializeAttachment({ seat: got.seat, who, since: Date.now() });
            this.meters[got.seat] = {};
            send(server, room.hi(got.seat, got.seats));
            for (const p of got.others) send(p.ws, room.came(got.seat));
        } else {
            server.accept();                                                                // never one of the room: closed like this at once, a socket that may sleep would stay open
            send(server, room.full());
            close(server, room.FULL, 'full');
        }
        return new Response(null, { status: 101, webSocket: client });
    }

    webSocketMessage(ws, text) {
        const me = ws.deserializeAttachment();
        if (!me) return;
        const mail = !room.tooMany(this.meters[me.seat], Date.now()) && room.pass(this.people(), me.seat, text);
        if (mail) { for (const p of mail.to) send(p.ws, mail.text); this.sweep(me.who); }
        else { this.gone(ws); close(ws, room.BAD, ''); }
    }

    webSocketClose(ws) { this.gone(ws); close(ws, 1000, ''); }                              // a goodbye has to be answered here, and never with the code that came: some of them may not be sent
    webSocketError(ws) { this.gone(ws); }

    gone(ws) {
        const me = ws.deserializeAttachment();
        if (!me) return;                                                                    // that has been said already, or he was never in
        ws.serializeAttachment(null);
        this.left = room.leave(this.left, me.seat, me.who);
        for (const p of this.people()) send(p.ws, room.went(me.seat));
    }
}

// There is one of these. The table is in the object's own SQLite, and lasts; the rest may be forgotten in a sleep.
export class Board extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.book = new board.Book((text, ...values) => ctx.storage.sql.exec(text, ...values).toArray());
    }

    ask(asked, from) { return this.book.ask(asked, from); }
}
