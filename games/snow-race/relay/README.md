# The relay

For PLAY TOGETHER two or three phones have to hear each other. A web page cannot call another phone, so they all call this small relay, and it passes on what each one says. It knows no rules, keeps nothing and writes nothing down.

- `room.js`: what a room does. No Cloudflare and no Node in it.
- `worker.js`: the same as a Cloudflare Worker, with one small object (a Durable Object) for each room. It sleeps while nobody talks.
- `local.mjs`: the same on your own computer, and the game's files with it.
- `test.mjs`: tries all of it.
- `wrangler.jsonc`: how it is put up at Cloudflare.

## On this computer

Node 24.2 or newer, nothing to install.

    node relay/local.mjs                          http://localhost:8787/ : the game and the relay
    node relay/local.mjs 9000 --late=120          every message 120 ms late, each way
    node relay/local.mjs 9000 --late=60 --shake=60    60 to 120 ms, never in the wrong order
    node relay/local.mjs --all                    other devices in the house can reach it too
    node relay/test.mjs                           N of N checks pass

With `--all` Windows asks once whether its firewall should let them in. Without it only this computer can reach the relay.

## Putting it up

It is up, since 26 December 2026: `https://snow-race-relay.uppah.workers.dev`, put there with `wrangler` (below). **What is changed in this folder only counts up there after another `wrangler deploy`.** What follows is for putting it up anew, or somewhere else.

It needs a free Cloudflare account, and nothing on your own computer. This folder has to be on GitHub first, in a repository that everybody can see.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sureshot125/Uppah/tree/main/games/snow-race/relay)

1. Make the account at Cloudflare: e-mail, password, and confirm the e-mail. The free plan is enough. If it asks for a card, stop there.
2. In the account, under *Workers & Pages*, look at *Your subdomain*. It is the `<account>` in the address below, and everybody who opens the game can read it. Cloudflare makes one up the first time that page is opened. If it is a name that should not be there, change it now.
3. Press the button above, and connect GitHub when it asks. It shows which rights it wants. *Only select repositories* is enough to choose if it lets you go on with that.
4. Leave the names as they are, `snow-race-relay` above all, and press *Deploy*.
5. Open the address it gives you, `https://snow-race-relay.<account>.workers.dev`. It must answer `ok`.
6. Put it into `RELAY` in `net.js`, with `wss://` in front instead of `https://` and without a slash at the end, and publish the game again.

The button makes a copy of this folder as a repository of its own in your GitHub account, and the relay is built from that copy. **It does not follow what is changed here later.** Whatever changes in `room.js`, `worker.js` or `wrangler.jsonc` has to be changed in the copy too.

The other way is Cloudflare's own tool, `wrangler`, which needs Node. In this folder:

    npx wrangler login --scopes account:read user:read workers_scripts:write
    npx wrangler deploy
    npx wrangler logout

Those three rights are all it needs; without `--scopes` it asks for many more. A new address answers only after a minute or two, when it has its certificate.
Only pages on the list `ORIGINS` in `wrangler.jsonc` may use it. If the game moves, change it there (after the button: in the copy) and deploy again. That keeps other web pages out. It does not keep out a program that says it is one of those pages; such a program could use up the day's free share, but it would have to guess a code of 10 to 16 letters to get into a room.

To take it down: *Workers & Pages*, `snow-race-relay`, *Settings*, and *Delete* at the very bottom, or `npx wrangler delete`. Then set `RELAY` in `net.js` back to `''` and publish: the game goes on as it was, for one. The copy at GitHub can be deleted too.

Tried at Cloudflare on that day: the rules of a room, a sleep in between, a phone that falls silent, and whole races with two and with three pages in a browser. A message took about 50 ms from one to the other. Not yet tried: real phones, on Wi-Fi and on mobile data. `test.mjs` runs every line of `worker.js` on your own computer, against small stand-ins for Cloudflare's classes.

## What it costs

Nothing on the free plan. If a day's share is used up, it stops until midnight UTC and there is no bill.

| | Free each day | A minute of racing with three phones | Enough for about |
| --- | --- | --- | --- |
| Requests (20 messages in count as one) | 100,000 | about 100 | 16 hours |
| Time awake | 13,000 GB-s | 7.5 GB-s (128 MB for 60 s) | 28 hours |

Reckoned, not measured: ten messages a second from each phone, and one `ping` every two seconds. Messages out cost nothing. In the waiting room it sleeps between messages.

## What it can see

- The code of the room and a token each tab makes up for itself. No accounts.
- What the phones tell each other: the name somebody has typed in, if any, character, difficulty, how many races and who has won them, hill, where each rider is and what is thrown. It does not look at it.
- Cloudflare sees the phones' internet addresses, as every web server does.

Nothing is stored: seat and token hang on the open connection and are gone with it. Who sat where is remembered for a few seconds, so that whoever loses the Wi-Fi gets his seat back. Logging is switched off in `wrangler.jsonc`. Cloudflare counts all the same how much each Worker is used, for its own charts in the account, and the codes of rooms can stand there for some weeks.

## What is said

`GET /room/<code>?who=<token>&v=<version>&was=<seat>`, upgraded to a WebSocket. `<code>`: 10 to 16 of `a-z0-9`. `<token>`: 8 to 32 of `a-zA-Z0-9`. `v` is not looked at. `was`: the seat he had, only from somebody who comes back. `/` answers `ok`, a page that is not on the list gets 403, anything else 404.

From the relay:

| | |
| --- | --- |
| `{"hi":{"seat":1,"seats":[0,1]}}` | first of all: your seat, and who is there, you too |
| `{"in":2}` | to the others: somebody came. Also when the same one came again, for he may have forgotten everything |
| `{"out":2}` | to the others: somebody is gone |
| `{"full":3}` | all seats are taken; then it closes with 4001 |
| `[1,<message>]` | what seat 1 said, just as he said it. If that was not JSON, neither is this |
| `pong` | the answer to `ping`, for you alone |

To the relay: text of at most 4096 characters. With `!` in front (it is taken off) it goes to everybody and to you too, and all hear such messages in the same order. Without it, to everybody but you.

It closes with 4001 (full), 4002 (the same token came again, this is the old connection), 4003 (no `ping` for half a minute: nobody is there any more) or 4008 (too long, not text, or more than 90 messages in a second). A phone that closes is answered with 1000.

Whoever comes back gets his own seat again, if it is free. A new one gets the lowest seat that nobody has had, and after that the one that has been empty longest: whoever lost the line a moment ago may still be racing.

Cloudflare may start a room anew at any time, and then all lines are cut and it has forgotten who sat where. For that there is `was`: whoever says which seat he had gets it, unless somebody sits there or is remembered in it.

Who has gone silent is looked at whenever somebody comes or says something. At Cloudflare the pings are answered without waking the room, and `getWebSocketAutoResponseTimestamp` says when the last one was. The others hear at once that he is gone; his own line gets its 4003 some ten seconds later, and no more answers to a `ping` until then, so a phone that wakes up on it soon opens a new one.
