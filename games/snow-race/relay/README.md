# The relay

For PLAY TOGETHER two or three phones have to hear each other. A web page cannot call another phone, so they all call this small relay, and it passes on what each one says. Of the rooms it knows no rules, keeps nothing and writes nothing down.

And for those who don't play at the same time it keeps a **leaderboard**, the best times on each hill. That one is written down, and everybody who opens the game can read it. What stands on it is under [The leaderboard](#the-leaderboard).

- `room.js`: what a room does. No Cloudflare and no Node in it.
- `board.js`: what the leaderboard does. None in it either.
- `worker.js`: both as a Cloudflare Worker, with one small object (a Durable Object) for each room and one for the board. They sleep while nobody talks.
- `local.mjs`: the same on your own computer, and the game's files with it. The board is empty at the start and gone at the end.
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

It is up, since 26 December 2026: `https://snow-race-relay.uppah.workers.dev`, put there with `wrangler` (below). **What is changed in this folder only counts up there after another `wrangler deploy`.** The leaderboard has been up since 28 December 2026: `https://snow-race-relay.uppah.workers.dev/board` answers `not from there` to a browser that opens it by itself. What follows is for putting it up anew, or somewhere else.

It needs a free Cloudflare account, and nothing on your own computer. This folder has to be on GitHub first, in a repository that everybody can see.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sureshot125/Uppah/tree/main/games/snow-race/relay)

1. Make the account at Cloudflare: e-mail, password, and confirm the e-mail. The free plan is enough. If it asks for a card, stop there.
2. In the account, under *Workers & Pages*, look at *Your subdomain*. It is the `<account>` in the address below, and everybody who opens the game can read it. Cloudflare makes one up the first time that page is opened. If it is a name that should not be there, change it now.
3. Press the button above, and connect GitHub when it asks. It shows which rights it wants. *Only select repositories* is enough to choose if it lets you go on with that.
4. Leave the names as they are, `snow-race-relay` above all, and press *Deploy*.
5. Open the address it gives you, `https://snow-race-relay.<account>.workers.dev`. It must answer `ok`.
6. Put it into `RELAY` in `net.js`, with `wss://` in front instead of `https://` and without a slash at the end, and publish the game again.

The button makes a copy of this folder as a repository of its own in your GitHub account, and the relay is built from that copy. **It does not follow what is changed here later.** Whatever changes in `room.js`, `board.js`, `worker.js` or `wrangler.jsonc` has to be changed in the copy too.

The other way is Cloudflare's own tool, `wrangler`, which needs Node. In this folder:

    npx wrangler login --scopes account:read user:read workers_scripts:write
    npx wrangler deploy
    npx wrangler logout

Those three rights are all it needs; without `--scopes` it asks for many more. A new address answers only after a minute or two, when it has its certificate.
Only pages on the list `ORIGINS` in `wrangler.jsonc` may use it. If the game moves, change it there (after the button: in the copy) and deploy again. That keeps other web pages out. It does not keep out a program that says it is one of those pages; such a program could use up the day's free share, but it would have to guess a code of 10 to 16 letters to get into a room. It could also write times on the leaderboard that nobody has ridden, as long as they are possible ones.

To take it down: *Workers & Pages*, `snow-race-relay`, *Settings*, and *Delete* at the very bottom, or `npx wrangler delete`. The leaderboard is gone with it. Then set `RELAY` in `net.js` back to `''` and publish: the game goes on as it was, for one. The copy at GitHub can be deleted too.

Tried at Cloudflare on that day: the rules of a room, a sleep in between, a phone that falls silent, and whole races with two and with three pages in a browser. A message took about 50 ms from one to the other. The leaderboard was tried there on 28 December: a time was put on it, read by a second device, and taken off again. Not yet tried: real phones, on Wi-Fi and on mobile data. `test.mjs` runs every line of `worker.js` on your own computer, against small stand-ins for Cloudflare's classes.

## What it costs

Nothing on the free plan. If a day's share is used up, it stops until midnight UTC and there is no bill.

| | Free each day | A minute of racing with three phones | Enough for about |
| --- | --- | --- | --- |
| Requests (20 messages in count as one) | 100,000 | about 100 | 16 hours |
| Time awake | 13,000 GB-s | 7.5 GB-s (128 MB for 60 s) | 28 hours |

Reckoned, not measured: ten messages a second from each phone, and one `ping` every two seconds. Messages out cost nothing. In the waiting room it sleeps between messages.

The leaderboard lives on the same share:

| | Free each day | What the board takes at most |
| --- | --- | --- |
| Requests | 100,000 | 20,000, then it says `often` until midnight UTC |
| Rows written | 100,000 | 65,000: one for each request, six for a run (5,000 runs a day), three for a line taken off |
| Rows read | 5,000,000 | about 3,000,000: a board is read once, two rows for a line, and then kept in memory while people look at it |
| Time awake | 13,000 GB-s | next to nothing: a moment for each request |

That limit is there for the rooms: if the rows of a day are used up, Cloudflare opens no room either until the next day. Requests that are refused still count as requests at Cloudflare, so somebody who really wants to can use those up. That was so before.

## The leaderboard

Twelve boards: six hills, each once for Easy and once for Normal and Hard together. On each at most 1,000 lines; when it is full, the slowest makes room for a quicker one. **It is public.** The game shows the ten best of a board to everybody who opens it.

A line is:

| | |
| --- | --- |
| `name` | as typed, at most ten characters, in capitals |
| `id` | the character |
| `t`, `n` | the time in seconds, and the most bells |
| `day` | the day (UTC), without a time of day |
| `hill`, `easy` | which board: 1 to 6, and 1 for Easy or 0 |
| `who` | a hash (SHA-256) of a secret the device has made up for itself. With it a device finds its own lines again and nobody else's. It is never sent to anybody |

No accounts and no internet addresses. An address is only counted with, in memory, for ten minutes at most, against floods. Besides the lines there is one row, `spent`: how much was asked today.

**Names.** Only letters, digits, spaces and `' - . ! &`, no web addresses, at most six digits (ten could be a telephone number), and no swearwords, as far as a list can do that. The list is in `board.js`, not written out but as short sums, and how to add a word is there too. A real first name that is also such a word is refused; names with one inside, like PEACOCK, are not.

**Times.** Slower than 600 s and quicker than `LOWEST` in `board.js` is refused. That is 0.8 of what an almost perfect rider needs, so an honest player never notices. Whether a time was really ridden the board cannot know. **When a hill is changed, `test.mjs` says so if the table no longer fits.**

**Too often** is more than 30 runs or 120 requests in ten minutes from one device, or four times that from one internet address. The memory that counts this is empty again after some ten quiet seconds at Cloudflare; the counts of the day are written down.

### Taking a line off

Everybody can take off their own lines in the game, on the device they were ridden on. For all others there is *Data Studio* in Cloudflare's dashboard:

1. In the account, open *Durable Objects* (under *Workers & Pages*, or with the search), and there the one for `Board` of `snow-race-relay`.
2. Press *Data Studio*. It asks for the name of the object: `board`.
3. In the tab *Query* look first:

       SELECT hill, easy, name, t, day, who FROM lines ORDER BY hill, easy, t;

4. Then take off that one line, with the values that stand there:

       DELETE FROM lines WHERE hill = 1 AND easy = 0 AND name = 'NAME' AND who = '...';

   or everything from that device: `DELETE FROM lines WHERE who = '...';`

It is off the page at once if nobody has just been looking, and otherwise after five minutes at the latest. The device can write again; if it does so with a bad name, that word belongs on the list in `board.js`.

To empty the whole board: `DELETE FROM lines;`. That cannot be undone. Leave `spent` alone.

Cloudflare's pages say that Data Studio works for objects of the sqlite kind, which this is, and for whoever may edit the Worker, which the owner of the account may. They name no plan it is not for, but they don't say either that it is in the free one, and it has not been tried here yet. Each query counts as a request like any other, and Cloudflare notes it in the account's audit log.

## What it can see

- The code of the room and a token each tab makes up for itself. No accounts.
- What the phones tell each other: the name somebody has typed in, if any, character, difficulty, how many races and who has won them, hill, where each rider is and what is thrown. It does not look at it, and does not keep it.
- Cloudflare sees the phones' internet addresses, as every web server does.
- For the leaderboard: what stands under [The leaderboard](#the-leaderboard). That is stored.

Of the rooms nothing is stored: seat and token hang on the open connection and are gone with it. Who sat where is remembered for a few seconds, so that whoever loses the Wi-Fi gets his seat back. Logging is switched off in `wrangler.jsonc`. Cloudflare counts all the same how much each Worker is used, for its own charts in the account, and the codes of rooms can stand there for some weeks.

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

### To the leaderboard

`POST /board`, the body is JSON as `text/plain`, at most 1,000 characters. Only from a page on `ORIGINS`; the answer names that page in `Access-Control-Allow-Origin`. `who`: the device's secret, 20 to 40 of `a-zA-Z0-9`, in every request. `hill`: 1 to 6. `easy`: `true` or `false`.

| | |
| --- | --- |
| `{"who":"...","get":{"hill":1,"easy":false}}` | `{"rows":[{"no":1,"name":"ADA","id":"papa","t":61.25,"n":87,"mine":true}],"all":1}`: the ten best, the quickest first; of two alike the one that was there first. If this device has lines further down, the best of those is an eleventh row, with its true number. `mine` is only there when it is true. `all`: how many lines the board has |
| `{"who":"...","put":{"hill":1,"easy":false,"name":"Ada","id":"papa","t":61.25,"n":87}}` | `{"no":1,"all":1}`: where the best run of that name on that device now stands. It counts if it is quicker than the one before; the bells keep a best of their own |
| `{"who":"...","drop":{"name":"Ada","hill":1,"easy":false}}` | `{"ok":true}`: this device's line with that name is off that board. Without `hill` and `easy`: off all of them |

Otherwise `{"error":"..."}`: with 400 `form` (not understood), `name` (it may not stand there) or `time` (nobody can be that quick, or it was over 600 s); with 429 `often` (too much, or the day's share is used up); with 507 `full` (1,000 quicker ones are there, or this device has eight names there already). A page that is not on the list gets 403, anything but `POST` and `OPTIONS` 405.
