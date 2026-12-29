// The people who cheer: small groups behind the track and a bigger one at the finish, and the faces at the doors and windows. Looks and sounds only.
(function (root) {
    'use strict';
    const P = root.SnowPlaces; if (!P) return;

    // ── WHO IS THERE, AND WHOM THEY CHEER FOR ────────────────────────────────────────────────
    // One line for each. The numbers are those of the line-up. Change only the word between the quotes:
    //     'ANSEL' 'PAPA' 'GIGI' 'MAMA' 'DADA' 'DOMDOM' 'MARIO' 'STELLA' 'CHARLIE' 'COCO' 'FROSTY'      that is whom they cheer for
    //     'OFF'                                                              not in the game, nowhere
    // Somebody whose favourite isn't racing today cheers for whoever is being played.
    const CHEERS = {
        p01: 'DOMDOM',      // short dark hair, blue shirt
        p02: 'ANSEL',       // brown waves, blue glasses, grey zip
        p03: 'GIGI',        // very short dark hair, wine red, a few buttons
        p04: 'FROSTY',      // long dark hair, black turtleneck
        p05: 'PAPA',        // very short dark hair, red
        p06: 'MARIO',       // light brown hair, black
        p07: 'DADA',        // dark beard, burgundy
        p08: 'MAMA',        // dark hair, green snow sweater
        p09: 'FROSTY',      // green glasses, olive brown
        p10: 'STELLA',      // brown curls, cream cardigan
        p11: 'FROSTY',      // plaid shirt, a mug
        p12: 'ANSEL',       // red-brown waves, green turtleneck
        p13: 'PAPA',        // dark waves, brown leather
        p14: 'DADA',        // dark curls, mustard
        p15: 'PAPA',        // blond bob, brown glasses, navy, a mug
        p16: 'MAMA',        // long black hair, white turtleneck
        p17: 'PAPA',        // silver sides, navy, a mug
        p18: 'STELLA',      // brown curled ends, sage green
        p19: 'DADA',        // very long brown hair, dusky pink
        p20: 'GIGI',        // white hair, pink glasses, light blue
        p21: 'GIGI',        // long straight blond hair, burgundy
        p22: 'GIGI',        // long black hair, coral
        p23: 'MARIO',       // long dark hair, olive green
        p24: 'ANSEL',       // long brown hair, lighter in front, grey with a green band
        p25: 'STELLA',      // long dark brown hair, gold hoops, white ribbed top
        p26: 'DOMDOM',      // dark hair swept over his forehead, black leather jacket, light blue shirt
        p27: 'GIGI',        // long dark hair with light strands, pink
        p28: 'DOMDOM',      // brown waves to the shoulders, dark blue coat with a belt, a gold chain
        p29: 'GIGI',        // long brown waves, gold hoops, a fluffy light brown turtleneck
    };
    // Who is at home. If one of them is OFF, somebody else takes the place; but those in the yards are always those who live there. Nobody from TOGETHER at a window, a door or a stall: there he would be without the others. The farmer and the hat seller: 1, 2, 3, 5, 7, 8, 9 or 11
    const HOME = { window: ['p25', 'p05', 'p12'], doors: ['p10', 'p01', 'p14'], yards: ['p26 p28', 'p27 p29 p21 p22'], farmer: 'p07', hatter: 'p09',
        // The houses on the last hill whose door flies open, and who comes out. Of racers it is the first who isn't racing today, and then he doesn't stand at the finish either
        out: { house4: 'GIGI PAPA', house6: 'p15 p17', house8: 'p20', house10: 'p28 p26', house11: 'p27' } };
    // Who belongs together. They are never parted: either all of them are there, side by side and in this order, or none. They cheer for whom the first of them cheers for.
    // Three and more keep to themselves: they are a group of their own beside the track.
    const TOGETHER = ['p15 p17', 'p26 p28', 'p27 p29 p21 p22'];
    // ── nothing below has to be changed for that ─────────────────────────────────────────────

    const LIKE = ['p04 p16 p18 p22 p23 p24 p25 p27 p29', 'p03 p05', 'p11 p26'], APART = ['p04 p23', 'p18 p24'];      // drawn too much alike to stand side by side, or to be in the same crowd at all
    const LOOK = { // the legs, and how much higher the rest of him stands on them
        p01: ['m_denim', 13], p02: ['m_khaki', 13], p03: ['m_denim', 14], p04: ['w_denim', 12], p05: ['m_denim', 14], p06: ['w_denim', 12], p07: ['m_khaki', 14], p08: ['m_khaki', 14], p09: ['m_denim', 14],
        p10: ['w_denim', 11], p11: ['m_pale', 12], p12: ['w_denim', 12], p13: ['w_denim', 11], p14: ['w_black', 11], p15: ['w_denim', 11], p16: ['w_pale', 11], p17: ['m_denim', 12], p18: ['w_pale', 11],
        p19: ['w_black', 11], p20: ['w_denim', 11], p21: ['w_denim', 13], p22: ['w_denim', 11], p23: ['w_pale', 12], p24: ['w_black', 11], p25: ['w_pine', 13], p26: ['m_khaki', 14], p27: ['w_black', 11], p28: ['w_denim', 12], p29: ['w_black', 12] };
    const NAME = { ansel: 'ANSEL', papa: 'PAPA', gigi: 'GIGI', mama: 'MAMA', dada: 'DADA', domdom: 'DOMDOM', mario: 'MARIO', stella: 'STELLA', charlie: 'CHARLIE', coco: 'COCO', snowman: 'FROSTY' };
    const PAINT = { ansel: '#d02228', papa: '#27448c', gigi: '#8440a8', mama: '#15835f', dada: '#8a5a2c', domdom: '#3a3c50', mario: '#c0600c', stella: '#3f8a2e', charlie: '#0e6c4c', coco: '#7a4420', snowman: '#0c7f7e' };      // the letters on the sign: their coats (a collar, a fur), dark enough to read
    const PX = 29, SKEW = 0.32, LAP = 2 * 512 / PX, at = o => o.x - o.z * SKEW, both = (list, a, b) => list.some(l => l.includes(a) && l.includes(b)), alike = (a, b) => both(LIKE, a, b);
    const all = Object.keys(LOOK).filter(n => Object.values(NAME).includes(String(CHEERS[n]).toUpperCase())), kin = n => (TOGETHER.find(l => l.includes(n)) || n).split(' ').filter(q => all.includes(q)), wish = n => Object.keys(NAME).find(id => NAME[id] === CHEERS[kin(n)[0]].toUpperCase());      // kin: all who belong together with him, himself too

    // ── at home: other faces for those who are painted by name in the hills' own files ───────
    const yards = HOME.yards.map(l => l.split(' ').filter(n => all.includes(n))), outs = Object.fromEntries(Object.entries(HOME.out).map(([h, l]) => [h, l.split(' ').filter(n => all.includes(n) || Object.values(NAME).includes(n))])), lodgers = [...new Set(Object.values(outs).flat())].filter(n => all.includes(n)), taken = [...new Set(yards.flat().concat(lodgers))], man = n => ['p01', 'p02', 'p03', 'p05', 'p07', 'p08', 'p09', 'p11', 'p17', 'p26'].includes(n);
    const pick = (want, fits) => { const free = q => fits(q) && !taken.includes(q) && kin(q).length < 2, n = all.includes(want) && free(want) ? want : all.find(free); if (n) taken.push(n); return n; }, any = () => true;
    const farmer = pick(HOME.farmer, man), hatter = pick(HOME.hatter, man), inside = HOME.window.map(n => pick(n, any)), doors = HOME.doors.map(n => pick(n, any));
    const LIVES = { 1: inside, 2: [farmer], 3: [hatter], 6: [...new Set(doors.concat(...yards, lodgers))] };
    const PANE = { nan: inside[0], pop: inside[1], kid: inside[2] }, MUG = { mug1: inside[0], mug2: inside[1], mug3: inside[2] }, SEAT = { nan: -5, mug1: -2, pop: -3, mug2: -2, kid: -6, mug3: -4 }, DOOR = { gran: [doors[0], 8, -18], cook: [doors[1], 10, -17], homekid: [doors[2], 6, -13] };      // and where the old arm was set on
    const HEAD = { farmer1: [farmer, -1, -30, 'call', 1], h_man0: [hatter, 2, -43, 'call'], h_man1: [hatter, 2, -43, 'call'], h_man2: [hatter, 3, -45, 'up'], h_man3: [hatter, 0, -41, 'up'], h_man4: [hatter, 0, -46, 'rest', 1], h_man5: [hatter, -1, -47, 'rest'] };      // where the chin comes; 1: a hat over it

    let spoke = -9, last = -99, own = false;       // until when something beside the track sounds; when they last cheered
    const kit = P.kit;
    P.kit = host => {
        const s = kit(host), put = s.put, size = s.size, note = s.note, whoosh = s.whoosh; let arm = null;
        s.put = (name, x, y, o) => {
            const d = DOOR[name]; if (d && d[0]) { const m = LOOK[d[0]][0][0] === 'm'; arm = [name, (m ? 10 : 9) - d[1], -11 - d[2], d[0]]; return put(d[0] + 'w', x, y, o); }
            if (arm) { // the spoon, and then the arm, which ends it
                if (name.startsWith('spoon')) return put(name, x + arm[1], y + arm[2], o);
                if (name === arm[0] + 'arma' || name === arm[0] + 'armb') { const a = arm; arm = null; return put(a[3] + name.slice(-4), x + a[1], y + a[2], o); } arm = null;
            }
            if (PANE[name]) return put(PANE[name], x + SEAT[name], y + sunk(PANE[name]), o); if (MUG[name]) return put(MUG[name] + 'mug', x + SEAT[name], y, o);      // they are wider than who sat there before: closer together, and the mug before the chest
            const h = HEAD[name]; if (!h || !h[0] || o && o.high !== undefined || !size(name + 'b').w) return put(name, x, y, o);
            const a = put(name + 'b', x, y, o); put(h[0] + 'head' + h[3], x + (o && o.flip ? -h[1] : h[1]), y + h[2], o); if (h[4]) put(name + 'h', x, y, o); return a;
        };
        const sunk = n => Math.max(0, size(n).ay - 38);      // the window is low: they sit a little deeper behind the sill
        s.size = name => size(PANE[name] || (DOOR[name] && DOOR[name][0] ? DOOR[name][0] + 'w' : name));
        const heard = (at, secs) => { if (!own) spoke = Math.max(spoke, s.t + (at || 0) + secs); };
        if (note) s.note = (...a) => { heard(a[1], a[2]); return note(...a); }; if (whoosh) s.whoosh = (...a) => { heard(a[4], a[2]); return whoosh(...a); };
        return s;
    };

    // ── the sign ─────────────────────────────────────────────────────────────────────────────
    const ABC = { A: '01110100011000111111100011000110001', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01110100011000010111100011000101110', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110', M: '10001110111010110101100011000110001', L: '10000100001000010000100001000011111',
        N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', Y: '10001100010101000100001000010000100', '!': '00100001000010000100001000000000100' };
    const boards = {}, LIT = { lit: true }, HIGH = 24, WIDE = id => 12 * (NAME[id].length + 3) + 14;
    function board(s, id) { // letters twice as big as in the balloons, so that they can be read on a phone. One for each hour, like the pictures
        const dark = Math.round(s.clamp((s.u - 0.4) / 0.6, 0, 1) * 8), key = id + dark; if (boards[key]) return boards[key];
        const c = document.createElement('canvas'), w = c.width = WIDE(id), g = c.getContext('2d'), k = dark / 8 * 0.25, mix = h => 'rgb(' + [44, 58, 134].map((n, i) => Math.round(s.lerp(parseInt(h.slice(1 + i * 2, 3 + i * 2), 16), n, k))) + ')', box = (x, y, a, b, h) => { g.fillStyle = mix(h); g.fillRect(x, y, a, b); };
        c.height = HIGH; box(1, 0, w - 2, HIGH, s.INK); box(0, 1, w, HIGH - 2, s.INK); box(1, 1, w - 2, HIGH - 2, '#fffbf0'); box(2, HIGH - 3, w - 3, 2, '#e0cfb0'); box(w - 3, 2, 2, HIGH - 3, '#e0cfb0');
        let x = 7; for (const l of 'GO ' + NAME[id] + '!') { const m = ABC[l]; if (m) for (let q = 0; q < 35; q++) if (m[q] === '1') box(x + q % 5 * 2, 5 + (q / 5 | 0) * 2, 2, 2, PAINT[id]); x += m ? 12 : 7; }
        return boards[key] = c;
    }

    // ── a group: all of them for the same one. Nobody minds the button: they look out for him, and jump when he comes by ─────
    const hero = (s, g) => g.finish && s.mode === 'done' && s.me.cheer === 1 ? s.me : s.race.riders.find(r => r.id === g.id) || s.me;      // whoever wins his own race has them all
    function fuss(s, g, o) { // 0 quiet, 1 calling, 2 jumping
        const r = hero(s, g), d = r.x - at(o); if (g.finish && r === s.me && r.cheer === 1 && s.t - g.line < 5) return 2;
        return d > -5 && d < 4 ? 2 : d > -13 && d < 9 && (s.t * 1.1 + o.beat) % 2 < 1 ? 1 : 0;
    }
    function person(s, o) {
        const [legs, up] = LOOK[o.who], m = fuss(s, o.crew, o), x = Math.round(s.X(o.x, o.z)), y = Math.round(s.Y(o.x, o.z)) + 1, j = m > 1 && !s.calm ? Math.round(Math.abs(Math.sin(s.t * 6.4 + o.beat * 2)) * 7) : 0, c = s.ctx;
        c.globalAlpha = 0.5; s.rect(x - 11, y - 1, 23, 2, s.L.css.shadow); s.rect(x - 8, y + 1, 17, 1, s.L.css.shadow); c.globalAlpha = 1;
        s.put('plegs_' + legs, x, y - j, LIT); s.put(o.who + ['', 'call', 'up'][m], x, y - j - up, LIT);      // as bright at night as those who race
    }
    function sign(s, o) {
        const g = o.crew, r = hero(s, g), m = fuss(s, g, o), x = Math.round(s.X(o.x, o.z)), y = Math.round(s.Y(o.x, o.z)), j = m > 1 && !s.calm ? Math.round(Math.abs(Math.sin(s.t * 6.4)) * 3) : 0, b = board(s, r.id), top = y - 76 - HIGH - j;
        s.rect(x - 2, top + HIGH - 1, 5, y - top - HIGH, s.INK); s.rect(x - 1, top + HIGH - 1, 3, y - top - HIGH, s.u > 0.7 ? '#4a4662' : '#8f5c40'); s.ctx.drawImage(b, x - (b.width >> 1), top);
        if (g.finish && s.mode === 'done' && g.line === undefined) g.line = s.t;
        const d = r.x - at(o), near = d > -5 && d < 4; if (near && !o.near_by && s.mine) s.mine(1.5); o.near_by = near; if (d < -8) o.said = false;      // mine: the others beside the track wait so long, where they take turns (places.js). Where they don't, one of them may sound while a cheer dies away
        if (!near || o.said || x < 0 || x > s.W || s.t < spoke) return;
        if (g.finish && s.mode === 'done' && !g.big) { if (s.t - g.line < 1.2 || prize()) return; g.big = o.said = true; last = s.t; cheer(s, 1); }
        else if (s.mode !== 'done' && d > -3 && s.t - last > 9 && s.since('uppah') > 0.3) { o.said = true; last = s.t; cheer(s, 0); }
    }
    const prize = () => { const m = root.SnowMusic; try { return !!(m && m.fanfare) && [1, 2, 3].some(k => m.fanfare(k)); } catch (e) { return false; } };      // a finish piece of its own is still playing
    function cheer(s, big) { // "yay": a few voices that swell up, go up and come down again, none at the same moment. Soft, and seldom
        own = true; const V = [392, 494, 349, 587, 440, 523]; for (let i = 0; i < (big ? 9 : 3); i++) { const f = V[i % 6] * (i > 5 ? 1.12 : 1); s.note(f, 0.05 + i * (big ? 0.17 : 0.09), big ? 0.46 : 0.36, big ? 0.032 : 0.026, 'sawtooth', [f * 1.3, f * 0.94], 0.07); }
        if (big) s.whoosh(900, 1700, 1.5, 0.05, 0.1, 0.5); own = false;
    }

    // ── out of the door ──────────────────────────────────────────────────────────────────────
    const lodger = ids => (outs.house4 || []).map(n => Object.keys(NAME).find(q => NAME[q] === n)).find(q => q && !ids.includes(q));
    P.LEVELS[6].lodger = lodger;       // game.js leaves him out of the row at the finish
    P.outOf = (s, house, party) => { // who comes out there. On the way nobody who already stands in his yard; after the finish there are no yards
        const l = outs[house] || []; if (l.some(n => !all.includes(n))) { const id = lodger(s.race.ids); return id ? [id] : []; }
        return !party && l.some(n => yards.flat().includes(n)) ? [] : l;
    };
    P.comeOut = (s, who, x, y, X, Y, t) => { // from the door at x, y, small, to the snow before it at X, Y, and there they jump and wave
        const c = s.ctx, u = s.calm ? 1 : s.clamp(t / 0.36, 0, 1), e = 1 - (1 - u) * (1 - u), k = u < 1 ? 0.3 + 0.7 * e + 0.12 * Math.sin(u * Math.PI) : 1, up = s.calm || t < 1.7 || t % 2.4 < 1.2;
        who.forEach((n, i) => {
            const off = (i - (who.length - 1) / 2) * 31, j = u < 1 || s.calm || !up ? 0 : Math.round(Math.abs(Math.sin((t - 0.36) * 6.4 + i)) * 7), a = Math.round(s.lerp(x, X + off, e)), b = Math.round(s.lerp(y, Y, e)), f = LOOK[n] ? null : s.rider && s.rider(n, ['cheer1', 'wave1']);
            if (!LOOK[n] && !f) return; if (u === 1) { c.globalAlpha = 0.5; s.rect(a - 11, b - 1, 23, 2, s.L.css.shadow); s.rect(a - 8, b + 1, 17, 1, s.L.css.shadow); c.globalAlpha = 1; }
            c.save(); c.imageSmoothingEnabled = false; c.translate(a, b - j); if (k !== 1) c.scale(k, k);
            if (f) c.drawImage(f.c, -f.ox, -f.oy); else { const [legs, high] = LOOK[n]; s.put('plegs_' + legs, 0, 0, LIT); s.put(n + (up ? 'up' : 'call'), 0, -high, LIT); }
            c.restore();
        });
    };

    // ── who stands where ─────────────────────────────────────────────────────────────────────
    // The same for a hill and three racers every time. Whoever has been seen least on the hills before comes first, so that over the six of them everybody has his turn
    function cast(level, race, rng) {
        const ids = race.ids, me = race.player.id, others = ids.filter(id => id !== me), seen = {}, clans = TOGETHER.map(l => kin(l.split(' ')[0])).filter(l => l.length > 2), fans = id => all.filter(n => kin(n).length < 3 && (id === me ? wish(n) === me || !ids.includes(wish(n)) : wish(n) === id)); let out = [];
        for (let h = 1; h <= level; h++) {
            const R = rng(h * 97 + 1), luck = {}, today = []; all.forEach(n => { luck[n] = R(); }); (LIVES[h] || []).forEach(n => { if (n) { today.push(n); seen[n] = (seen[n] || 0) + 1; } });
            const take = (id, many, side) => { // side: how far apart two who look alike have to stand
                const list = fans(id).filter(n => !today.includes(n)).sort((a, b) => (seen[a] || 0) - (seen[b] || 0) || luck[a] - luck[b]), got = [];
                for (const n of list) { const two = kin(n); if (!got.includes(n) && two.every(n => list.includes(n)) && got.length + two.length <= many && two.every(n => !got.slice(-side).some(q => alike(q, n)) && !got.some(q => both(APART, q, n)) && got.filter(q => alike(q, n)).length < 2)) two.forEach(n => { got.push(n); today.push(n); seen[n] = (seen[n] || 0) + 1; }); }
                return { id, who: got };
            };
            const rival = [others[h % 2], others[(h + 1) % 2]].find(id => fans(id).length > 1), best = fans(me).length > 3 ? me : ids.slice().sort((a, b) => fans(b).length - fans(a).length)[0];
            out = [rival ? take(rival, 3, 9) : take(me, 3, 9), null, take(best, 7, 2)]; const l = h % 2 ? null : clans.filter(l => !l.some(n => today.includes(n))).sort((a, b) => (seen[a[0]] || 0) - (seen[b[0]] || 0))[0]; if (l) { out[1] = { id: ids.includes(wish(l[0])) ? wish(l[0]) : me, who: l.slice(), clan: true }; l.forEach(n => { today.push(n); seen[n] = (seen[n] || 0) + 1; }); } else out[1] = take(best, 4, 9);      // on every other hill the second group is one of those who keep to themselves
            for (const g of out.slice(0, 2).reverse()) while (!g.clan && g.id === best && g.who.length && out[2].who.length < 3) { const n = g.who.find(q => !out[2].who.some(p => both(APART, p, q))); if (!n) break; for (const m of kin(n)) { g.who.splice(g.who.indexOf(m), 1); out[2].who.push(m); } }      // with many of them OFF: the finish first, then the way
        }
        return out;
    }
    // Free snow behind the track, from the left to the right as the picture shows it: not before anything that stands there, in no brook, at no sign, on no bridge
    function snow(list, c, room, s, open) { // s: at the finish nobody asks for the bells. open: on hills 3 and 4 the snow behind the family is only kept free of trees, there is nothing in it
        const no = [], add = (a, b) => no.push([a - room, b + room]), off = 4.5 * SKEW;
        for (const o of list) {
            if (s && o.from !== undefined && !o.near && o.z > -4.95 && o.z < -4 && o.to - o.from < 100) add(o.from - 2, o.to + 20);      // somebody who runs along before them for a stretch, as the dog does with his washing: he would cross their faces
            if (o.near || o.size || o.from !== undefined || o.z < -7.9) continue; const x = at(o), past = (x - c.length + LAP) % LAP;
            if (open && o.z === -5.6 && past > 2 && past < 20) continue;
            if (o.cabin !== undefined) add(x + (s ? 0 : 0.6), x + (s ? 1.8 : 1.2)); else if (o.draw) { const w = o.half ? o.half / PX : (o.wide || 2) / 2; add(x - w, x + w); } else add(x - (o.fan ? 0.75 : 0.45), x + (o.fan ? 0.75 : 0.45));
        }
        c.creeks.forEach(q => add(q.a - 0.8 + off, q.b + 0.8 + off)); c.boughs.forEach(q => add(q.x - 2.4, q.x + 4.2)); c.ramps.forEach(q => add(q.a - 0.6 + off, q.x + 1.2 + off)); c.forks.forEach(q => add(q.x0 - 1, q.end + 3)); c.picks.forEach(q => add(q.x - 3, q.x + 4)); c.bars.forEach(q => add(q.x - 1, q.x + 2.6)); c.rollers.forEach(q => add(q.a - 1, q.b + 1));
        if (s) for (const b of c.bells) if (s.on(b.x, 0, b.y - root.SnowRules.groundY(c, 'low', b.x)).y < s.Y(b.x + off, -4.5) + 4) add(b.x - 0.6, b.x + 0.6);      // bells that hang so high that they would hang before a face
        return no.sort((a, b) => a[0] - b[0]);
    }
    function place(list, c, s, want, wide, keep, act) { // the best gap not far from there: a wide one, so that they stand by themselves. act: a stretch that belongs to somebody else
        const no = snow(list, c, 0.25, s).concat(act ? [act] : []).sort((a, b) => a[0] - b[0]), far = c.length * 0.17; let to = 12, best = null, most = -1e9;
        for (const [a, b] of no.concat([[c.length, c.length]])) {
            if (a - to >= wide) { const mid = Math.min(a - wide / 2, Math.max(to + wide / 2, Math.min(a - wide / 2, Math.max(to + wide / 2, want)) * 0.4 + (a + to) / 2 * 0.6)), v = Math.min(14, a - to) - Math.abs(mid - want) * 0.12; if (Math.abs(mid - want) < far && mid < c.length - 45 && !keep.some(q => Math.abs(q - mid) < 45) && v > most) { most = v; best = mid; } }
            to = Math.max(to, b);
        }
        return best;
    }
    function seats(who, spots) { // so many of them, each with a spot, and two who belong together where two spots are close. When there is always one of the family between two spots, they share one
        const left = spots.slice(), out = [], two = who.filter(q => kin(q).length > 1 && kin(q)[0] === q), one = who.filter(q => kin(q).length < 2);
        for (const [a, b] of two.map(kin)) {
            let at = -1, gap = 1.9; for (let i = 0; i + 1 < left.length; i++) if (left[i + 1] - left[i] < gap) { gap = left[i + 1] - left[i]; at = i; }
            if (at >= 0) { const [x, y] = left.splice(at, 2); out.push([a, x], [b, y]); } else if (left.length) { const [x] = left.splice(Math.min(left.length - 1, (left.length >> 1) + 1), 1); out.push([a, x - 0.47], [b, x + 0.47]); }
        }
        const ways = one.length ? one.map((q, r) => out.concat([...one.slice(r), ...one.slice(0, r)].slice(0, left.length).map((q, i) => [q, left[i]])).sort((p, q) => p[1] - q[1])) : [out.sort((p, q) => p[1] - q[1])], same = w => w.filter((q, i) => i && alike(q[0], w[i - 1][0])).length;
        return ways.sort((p, q) => same(p) - same(q))[0];
    }
    function crowd(level, list, c, s, far) {
        const out = [], R = s.rng(c.length * 31 + level), [a, b, end] = cast(level, s.race, s.rng), keep = [], act = level === 4 && c.ramps.length ? [c.ramps[0].x - 26, c.length] : null;      // the moose: from where he takes off his skates and throws himself on his belly
        const stand = (g, who, x, z, k) => ({ x: x + z * SKEW, z, who, crew: g, wide: 1.3, beat: k * 1.7 % 2, draw: person }), post = (g, x, z) => ({ x: x + z * SKEW, z, crew: g, wide: WIDE(g.id) / PX, half: 3, beat: 0, draw: sign });
        [[b, level === 5 ? 0.66 : 0.68], [a, 0.3]].forEach(([q, part]) => { // on hill 5 they come before the ramp: their sign would hide the giant's face as he wakes up
            const n = q.who.length; if (n < 2) return; const wide = Math.max(n * 1.24, WIDE(q.id) / PX), x = place(list, c, s, part * c.length, wide, keep, act); if (x === null) return;
            const g = { id: q.id }; keep.push(x); out.push(post(g, x, -4.95)); q.who.forEach((n0, k) => out.push(stand(g, n0, x + (k - (n - 1) / 2) * 1.24 + (R() - 0.5) * 0.08, k & 1 ? -4.74 : -4.44, k)));
        });
        list.filter(o => o.yard).forEach((o, i) => { // before the houses they live in. They need no sign: they are at home
            const who = yards[i] || [], n = who.length, each = Math.min(1.16, 4.75 / n), g = n && { id: s.race.ids.includes(wish(who[0])) ? wish(who[0]) : s.race.player.id }; who.forEach((n0, k) => out.push(stand(g, n0, o.x + o.yard + (k - (n - 1) / 2) * each, k & 1 ? -4.9 : -4.6, k)));
        });
        // At the finish: in the gaps between the family and beside them, and again each time round. Before the firs, the nearest of which stand at -5: no tree hides a face or a letter
        const no = snow(list, c, 0.6, null, level === 3 || level === 4), free = x => !no.some(q => x > q[0] && x < q[1]), g = { id: end.id, finish: true };
        for (let from = c.length; from + 24 < far; from += LAP) {
            const mid = from + 11.4, spots = []; for (let k = 0; k < 90 && spots.length < end.who.length; k++) { const x = mid + (k & 1 ? -1 : 1) * (k + 1 >> 1) * 0.2; if (free(x) && !spots.some(q => Math.abs(q - x) < 1.25)) spots.push(x); }
            if (spots.length < 2) continue; spots.sort((p, q) => p - q); const m = (spots[0] + spots[spots.length - 1]) / 2, x0 = spots.reduce((v, x) => Math.abs(x - m) < Math.abs(v - m) ? x : v);
            out.push(post(g, x0, -4.99), ...seats(end.who, spots).map(([who, x], k) => stand(g, who, x, -4.98 + (k & 1) * 0.04, k)));
        }
        return out;
    }
    P.snow = snow;      // the dogs look for room in the same way (places_dogs.js)
    // game.js asks for them when everything else stands where it stands: nothing makes room for them
    for (const n in P.LEVELS) P.LEVELS[n].people = (list, c, s, far) => { try { return all.length ? crowd(+n, list, c, s, far) : []; } catch (e) { console.error(e); return []; } };
})(typeof self !== 'undefined' ? self : this);
