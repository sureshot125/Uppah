// The music: a piece for the race (some hills have one of their own), one for the title and for after the finish, and two that are played
// once, at the line. Cut out of the full tracks by make_music.py.
// game.js tells it what is going on and never waits for it. Without this file, or without the mp3 files, the game just has no music.
//
//   SnowMusic.attach(ac)                 once there is an AudioContext. From then on it fetches its files, what is needed now first
//   SnowMusic.scene(name, { hill, place, fresh })       'title', 'race' or 'done'. The same scene again changes nothing; fresh: a new race, so from the top
//   SnowMusic.fanfare(place)             will the finish have a piece of its own? Ask just before scene('done'): if so, no jingle; if not, there won't be one later either
//   SnowMusic.key()                      by how many semitones the game's bells and tunes, written in C, have to move to fit what is playing. 0 without music
//   SnowMusic.muffle(yes)                stuck in the snow, rolled up, under water
//   SnowMusic.pause(yes)                 the game is paused: muffled too, and quieter
//   SnowMusic.on(yes)                    music wanted at all: the switch and the mute button. While it is off nothing is fetched
//   SnowMusic.hurry(yes)                 the last stretch: a touch quicker, and a semitone higher. Nobody uses it yet
//
// Another piece: put the mp3 into music/ and change its line in FILES. A piece for a hill: a line in FILES and the hill in HILLS. Everything else follows from that.
window.SnowMusic = (() => {
    'use strict';
    // secs: how long the file is, and mono: it has one channel, not two. Only to know beforehand how much room its sound will take.
    // start, end: the loop, in seconds after decoding. It lies inside the file, and there is the same music round both points, so it does not
    // matter if a browser leaves a little silence at the front. from: where it begins, if not where it loops to. once: no loop, it is played to its end.
    // key: see key(), above; -5 to 6. vol: so that they all feel as loud as the race piece, the finish pieces a little louder; and next to the game's
    // own sounds, whose way out is at 0.5 (hush in game.js). In a race the shout and the bells stand 11 dB or more above it in their own notes, and
    // still 6 where it is loudest. If that 0.5 changes, these change with it.
    const FILES = {
        race: { src: 'music/race.mp3', secs: 64.7, start: 0.5, end: 64.155, vol: 0.2, key: -2 },                              // 33 bars, 124.4 beats a minute, B flat major
        title: { src: 'music/title.mp3', secs: 58, from: 0, start: 17.476, end: 57.476, vol: 0.25, key: 0 },                  // 8 1/2 bars, the calm opening, then 20 fuller ones round and round. 120, A minor and C major
        first: { src: 'music/first.mp3', secs: 22.1, from: 0, once: true, vol: 0.28, key: 2 },                                // first place. 120, D major
        goodtry: { src: 'music/goodtry.mp3', secs: 27.3, from: 0, once: true, vol: 0.23, key: 0 },                            // second and third. 120, D major and minor
        night: { src: 'music/night.mp3', secs: 70.7, mono: true, from: 0, start: 8.217, end: 70.135, vol: 0.3, key: 1 },      // 4 quiet bars, then 32 round and round. 124, F minor and A flat major. Mostly low notes, so it takes more to be heard on a phone
        hatday: { src: 'music/hatday.mp3', secs: 75.7, mono: true, start: 0.5, end: 75.172, vol: 0.25, key: 0 },              // 39 bars, 127, C major
        home: { src: 'music/home.mp3', secs: 64.5, start: 0.5, end: 63.961, vol: 0.21, key: 5 },                              // 32 bars, 122, F major and A minor
    };
    const HILLS = { 3: 'hatday', 4: 'night', 5: 'night', 6: 'home' };       // which hill has its own. All the others: race
    const PRIZES = ['', 'first', 'goodtry', 'goodtry'];          // by place
    const JINGLE = 1.1, GAP = 0.9;                       // seconds before the title piece: at the line, so that the game's jingle is heard, or after the end of a finish piece
    const LAPSE = 5;                                     // a finish piece goes on from where it was if the sound is back within so many seconds. Later it is left out
    const SLOW = 4;                                      // seconds a file may take before the others stop waiting for it
    const ROOM = 327;                                    // seconds of decoded sound at hand, at most, stereo counted twice: 60 MB at 48 kHz. The files themselves are kept, all of them are about 6 MB
    const NIGHT = 2200, SNOW = 650;                      // how high it reaches, in Hz: the race piece on a night hill has the tune but not the rattle, through snow it is only a hum
    const QUICK = Math.pow(2, 1 / 12);

    let ac = null, open = 20000, veil = null, level = null, wanted = true, muffled = false, paused = false, quick = false, away = 0, soon = 0;       // away: since when it can't be heard, muted or with the phone asleep
    let now = null;                                      // the scene { name, hill, once: its finish piece until that is over, race: the piece this race began with, off: how far the finish piece got, clear: nothing before this moment }
    let playing = null;                                  // the voice { piece, src, gain, at, off, scene }
    const box = {};                                      // what there is of each piece: { data: the file, buffer: the sound in it, size, busy: since when something is on its way, tries, gone: the scene in which it failed }

    const glide = (param, to, tc) => { param.cancelScheduledValues(ac.currentTime); param.setTargetAtTime(to, ac.currentTime, tc); };       // from wherever it is just now, so never a click
    const lowpass = (context, hz) => { const f = context.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = -3; f.frequency.value = hz; return f; };       // -3: no bump where it begins
    function attach(context) {
        if (ac || !context) return;
        try {
            open = Math.min(open, context.sampleRate / 2); veil = lowpass(context, open); level = context.createGain(); veil.connect(level); level.connect(context.destination);
            const still = context.createBufferSource(); still.buffer = context.createBuffer(1, 128, context.sampleRate); still.loop = true; still.connect(veil); still.start();      // silence without end. When the last voice leaves the filter, browsers of Chrome's kind put it to sleep, and now and then it slept on through the whole next piece
            ac = context;
            ac.addEventListener('statechange', () => { if (ac.state === 'running') settle(); else away = away || Date.now(); });
        } catch (e) { if (!ac) return; }
        shroud(0.01); settle();
    }
    // ── which piece ──────────────────────────────────────────────────────────────────────────
    const own = hill => FILES[HILLS[hill]] ? HILLS[hill] : 'race', slow = b => !!b && b.busy > 0 && Date.now() - b.busy > SLOW * 1000;
    function tune(hill) { // its own, or the race piece if that one can't be had, or takes too long and the race piece is at hand
        const k = own(hill), b = box[k]; return b && !b.buffer && (b.gone && !b.data || slow(b) && box.race && box.race.data) ? 'race' : k;
    }
    const due = () => !now ? '' : now.name === 'race' ? now.race || tune(now.hill) : now.once || 'title';
    const ready = place => { const b = ac && wanted && box[PRIZES[place]]; return !!(b && b.buffer); };
    function near() { // what this moment needs and what may come right after it, the most urgent first; in a race whose own piece takes too long, the race piece too. At the end what failed before and is tried again
        const h = now.hill, n = h % 6 + 1, list = now.name === 'title' ? ['title', tune(h), own(h)] : now.name === 'race' ? [due(), slow(box[own(h)]) && 'race', 'first', 'goodtry', 'title', tune(n), own(h), own(n)] : [due(), tune(h), tune(n), 'title', own(h), own(n)];
        return list.filter((k, i) => FILES[k] && list.indexOf(k) === i);
    }
    // ── files ────────────────────────────────────────────────────────────────────────────────
    // The same rule as for the sound: look at what should be at hand, look at what is, put it right. Whatever arrives, or fails, asks again.
    function load() { // Opened from the disk instead of a server, a page may not read files at all
        if (!ac || !now || location.protocol === 'file:') return;
        const list = near(); let room = ROOM;
        const keep = list.filter((k, i) => { const n = box[k] && box[k].size || FILES[k].secs * (FILES[k].mono ? 1 : 2); if (i && n > room) return false; room -= n; return true; });
        for (const k in box) if (!keep.includes(k)) box[k].buffer = null;       // while it is off, too: something may still have been on its way
        if (wanted) list.forEach((k, i) => { if (!i || !Object.values(box).some(b => b.busy && !slow(b))) bring(k, keep.includes(k)); });       // what is needed now at once, the rest one after the other
    }
    function bring(k, whole) { // first the file, then, if there is room for it, the sound in it. What failed is tried again when the scene changes: three times at the most, but as often as you like if only the network was away
        const b = box[k] = box[k] || { tries: 0 };
        if (b.busy || b.buffer || b.data && !whole || b.tries > 2 || b.gone === now) return;
        b.busy = Date.now(); setTimeout(settle, SLOW * 1000 + 50);
        (b.data ? decode(b.data).then(sound => { b.buffer = sound; b.size = sound.duration * sound.numberOfChannels; })
            : Promise.resolve().then(() => fetch(FILES[k].src)).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(data => { b.data = data; }))
            .catch(e => { b.data = null; b.gone = now; if (!(e instanceof TypeError)) b.tries++; }).then(() => { b.busy = 0; settle(); });
    }
    const decode = data => new Promise((ok, no) => { const p = ac.decodeAudioData(data.slice(0), ok, no); if (p && p.catch) p.catch(no); });       // a copy, for it is eaten up. Older Safaris know no promise here
    // ── what sounds ──────────────────────────────────────────────────────────────────────────
    // One rule for everything that can happen: look at what should sound now, look at what does, and put it right.
    function sound(anew) {
        if (!ac) return;
        const k = wanted ? due() : '', once = !!k && FILES[k].once, late = !playing;
        if (playing && (anew || playing.piece !== k || playing.at > Math.max(ac.currentTime, now.clear))) quiet(once || k && now.name === 'race' ? 0.012 : 0.06);
        if (playing || !k || !box[k] || !box[k].buffer) return;
        start(k, once ? now.off ? 0.15 : 0.002 : now.name !== 'race' ? 0.02 : anew || !late ? 0.002 : 0.15);      // how slowly it comes
    }
    function start(k, swell) {
        const f = FILES[k], src = ac.createBufferSource(), gain = ac.createGain(), at = Math.max(ac.currentTime, now.clear), off = f.once && now.off || (f.from === undefined ? f.start : f.from), scene = now;
        const tone = k === 'race' && now.name === 'race' && own(now.hill) === 'night' ? lowpass(ac, NIGHT) : gain;
        src.buffer = box[k].buffer; if (!f.once) { src.loop = true; src.loopStart = f.start; src.loopEnd = f.end; } src.playbackRate.value = quick ? QUICK : 1;
        gain.gain.value = 0; gain.gain.setTargetAtTime(f.vol, at, swell);
        src.connect(tone); if (tone !== gain) tone.connect(gain); gain.connect(veil); src.start(at, off);
        src.onended = () => { // stopped by quiet(), or a finish piece has rung out: then the title piece after a moment
            src.disconnect(); tone.disconnect(); gain.disconnect(); if (!playing || playing.src !== src) return;
            playing = null; if (f.once) { scene.once = ''; scene.clear = ac.currentTime + GAP; } settle();
        };
        playing = { piece: k, src, gain, at, off, scene }; if (now.name === 'race') now.race = k;      // it stays with that one, even if the hill's own comes in the middle
    }
    function quiet(tc) {
        const p = playing, t = ac.currentTime; playing = null; if (p.scene === now && FILES[p.piece].once) now.off = p.off + Math.max(0, t - p.at);
        glide(p.gain.gain, 0, tc); p.src.stop(t + tc * 10);
        setTimeout(() => { p.src.disconnect(); try { p.src.buffer = null; } catch (e) {} }, tc * 10000 + 50);       // the clock of a sound card that sleeps stands still: there it would never stop, and never let go of its sound. Some old Safaris won't have the null
    }
    function shroud(tc) { const deep = paused || muffled; glide(veil.frequency, deep ? SNOW : open, tc); glide(level.gain, paused ? 0.6 : 1, tc); }
    function settle(anew) {
        try {
            if (away && wanted && ac && ac.state === 'running') { if (now && Date.now() - away > LAPSE * 1000) now.once = ''; away = 0; }
            sound(anew === true); soon = soon || setTimeout(() => { soon = 0; load(); }, 0);       // the files only when everybody has spoken: the touch that made the sound possible is often the one that starts the race, and then that piece comes first
        } catch (e) { console.warn('no music', e); }
    }

    return {
        FILES, HILLS, attach,
        scene(name, info) {
            if (!['title', 'race', 'done'].includes(name)) return;
            const { hill, place, fresh } = info || {}; if (now && now.name === name && now.hill === hill && !(fresh && name === 'race')) return;
            const once = name === 'done' && ready(place) ? PRIZES[place] : ''; if (away) away = Date.now() - (LAPSE - 1) * 1000;       // begun while it can't be heard: then it has only a second, for a fanfare must not come late
            now = { name, hill, once, race: '', off: 0, clear: name === 'done' && !once && ac ? ac.currentTime + JINGLE : 0 }; quick = false;
            settle(name === 'race' || !!once);
        },
        fanfare: place => now && now.name === 'done' ? !!now.once && wanted && now.once === PRIZES[place] : ready(place),
        key: () => playing ? (FILES[playing.piece].key || 0) + (quick ? 1 : 0) : 0,
        muffle(yes) { yes = !!yes; if (yes === muffled) return; muffled = yes; if (ac) shroud(yes ? 0.05 : 0.03); },
        pause(yes) { yes = !!yes; if (yes === paused) return; paused = yes; if (ac) shroud(yes ? 0.05 : 0.03); },
        on(yes) { yes = !!yes; if (yes === wanted) return; wanted = yes; if (!yes) away = away || Date.now(); settle(); },
        hurry(yes) { yes = !!yes; if (yes === quick || !now || now.name !== 'race') return; quick = yes; if (playing) glide(playing.src.playbackRate, yes ? QUICK : 1, 0.15); },
    };
})();
