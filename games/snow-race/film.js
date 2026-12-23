// Film strips: the half of the self-play loop you look at. Numbers find dead stretches; only a
// picture finds a silly face. Open index.html?film and use these from the console:
//
//   SnowFilm.reel(hill, [20, 60, 104], o)   whole pictures at those points down the hill
//   SnowFilm.strip(hill, 46, o)             moments in a row, cropped round Ansel; the square is
//                                           red while the finger is down
// o: seed, near ('papa' or 'gigi'), cols, n, every (ticks), ctl (player => finger down?)
(function () {
    'use strict';
    const G = window.SnowRace, D = G.debug, S = window.SnowRules, view = document.getElementById('view');
    const GOOD = { sigma: 0.05 };
    function begin(hill, o) {
        D.opt.drive = 'you';
        G.hill = hill; G.setup = { seed: o.seed || 5, near: o.near || 'papa' };
        D.begin('race', true); G.paused = false;
        const bot = o.ctl || S.makeBot(o.who || GOOD, G.race.c, o.seed || 5);
        return (p, race) => !!bot(p, race.T, race.c);
    }
    function sheet(w, h) {
        let el = document.getElementById('film'); if (el) el.remove();
        el = document.createElement('canvas'); el.id = 'film'; el.width = w; el.height = h;
        el.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:99999;image-rendering:pixelated';
        el.onclick = () => el.remove();
        document.body.append(el);
        return el.getContext('2d');
    }
    function reel(hill, at, o) {
        o = o || {};
        const ctl = begin(hill, o), cols = o.cols || 2, g = sheet(view.width * cols, view.height * Math.ceil(at.length / cols));
        at.forEach((x, i) => { D.to(x, ctl); g.drawImage(view, (i % cols) * view.width, Math.floor(i / cols) * view.height); });
        G.paused = true;
        return G.race.riders.map(r => r.id + ' ' + r.x.toFixed(0) + (r.wave ? ' waving' : '')).join(', ') + ' of ' + G.race.c.length;
    }
    function strip(hill, from, o) {
        o = o || {};
        const ctl = begin(hill, o), cols = o.cols || 8, n = o.n || 32, w = o.w || 160, h = o.h || 150, g = sheet(w * cols, h * Math.ceil(n / cols));
        D.to(from, ctl);
        for (let i = 0; i < n; i++) {
            const x = (i % cols) * w, y = Math.floor(i / cols) * h, p = G.race.player;
            D.draw(1);
            g.drawImage(view, G.at.x - w * 0.5, G.at.y - h * 0.7, w, h, x, y, w, h);
            g.fillStyle = G.held ? '#e8332f' : '#fff'; g.fillRect(x + 4, y + 4, 10, 10);
            for (let k = 0; k < (o.every || 4); k++) D.one(ctl(p, G.race));
        }
        G.paused = true;
        return G.race.player.x.toFixed(1);
    }
    window.SnowFilm = { reel, strip };
})();
