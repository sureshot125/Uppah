"""Cuts the music for the game out of the full tracks and writes music/*.mp3.

    python -B games/snow-race/make_music.py <folder with the full tracks> ffmpeg [numbers.json]

The tracks may lie anywhere in that folder: as title/full.wav, first/full.wav and so on (the race's as full.wav, right in the folder),
or under their own names, mp3 or wav. The mp3 files come out the same to the byte only from the wavs.
It prints the line of each piece for FILES at the top of music.js, and writes the same as json if told where. Standard library only.

No track is quite as steady as it looks, so every cut is found by ear (that is, by measuring where that beat really strikes), never by
counting. All the places below are strokes, in seconds of the full track.

How a loop is made so that nobody hears the join: every cut lies just before a beat, where the last note is
dying away and the next stroke covers what is left. Over the last moment before it, what the old place still
plays fades into what the new place played before its own beat. And the file begins with the last half second of its
own loop and ends with the first half second of it, so the music is the same half a second round both loop points. An mp3
begins and ends with a little silence, more in one browser than in another: wherever that puts the points,
they are the same music apart.

A piece with an opening can't begin with the end of its loop. There the loop points lie a little after the join instead: the join is
inside, and round both points it is the same music again.
Where the music just goes on from the last stretch into the first, there is nothing to hide. So a loop can begin at a good place to
begin, and have its joins at good places to join.
"""
import array
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RATE = 48000
EARLY, FADE, ROUND = 0.004, 0.020, 0.5      # how long before the stroke the cut lies; how long the change takes; what lies round the loop
INSIDE = 0.45       # with an opening: how long after the join the loop points lie. Between two beats, never on a stroke
LEAD, SOFT, HUSH = 0.030, 0.010, 0.050      # a piece that does not begin inside its loop: this much before its first stroke, coming up in so long; and the silence after an ending
LEVEL = 0.134       # how loud a full track is made (rms), whatever file it comes from: music.js reckons with it, and an mp3 needs a little room above
# cuts: from one stroke up to another, one stretch after the other. The last one leads back into the first. opening: where the piece begins, if it has one: from there it
# runs into the first stretch. once: no loop, the last stretch goes on to where the sound is gone. louder: from here to there in the track, first so many dB more and then
# less and less, for a place that is too soft for where it comes. So slowly that nobody notices.
PIECES = {
    'race': {'track': 'Bells in the Snowdrift', 'long': 169.0, 'cuts': [(2.1852, 17.6328), (96.8175, 145.0256)], 'channels': 2, 'kbps': 160,
             'bars': '1-8, 50-74 (33 bars, counted from 1)',
             'note': 'the opening tune, then from the second time round 50-74, which ends in the loudest part and the run-up. 33 bars, because the run-up is a bar of its own. The calm 9-16 is left out'},
    'title': {'track': 'Cocoa and Tire Tracks', 'long': 115.8, 'opening': 0.0810, 'cuts': [(17.0810, 57.0813)], 'channels': 2, 'kbps': 128,
              'bars': '0-8 1/2, then 8 1/2-28 1/2 round and round (20 bars, counted from 0)',
              'note': 'the calm opening once, then the fuller part. The join lies in the middle of a bar, where the two places are most alike'},
    'first': {'track': 'Snowfall at Daybreak', 'long': 64.7, 'once': True, 'cuts': [(16.0450, 32.0600), (56.0600, 62.040)], 'channels': 2, 'kbps': 128,
              'bars': '8-15, 28 to the end (counted from 0)',
              'note': 'the big entrance with the whole of its tune, and the real ending. The join lies between two bars of D, under a stroke. Earlier the second place would be 3 dB louder'},
    'goodtry': {'track': 'The Bellywhopper Bounce', 'long': 61.2, 'once': True, 'cuts': [(0.0495, 13.0585), (45.0585, 59.200)], 'channels': 2, 'kbps': 128,
                'bars': '0-6 1/2, 22 1/2 to the end (counted from 0)',
                'note': 'the join lies in the middle of the tune, which is the same both times'},
    # One channel for these two: their sides are nearly the same, and it halves the memory
    'night': {'track': 'Midnight on Moose Lake', 'long': 152.4, 'opening': 7.8570, 'cuts': [(15.5980, 77.5160)], 'louder': (7.8570, 15.5, 4), 'channels': 1, 'kbps': 96,
              'bars': '4-7, then 8-39 round and round (32 bars, counted from 0)',
              'note': 'four quiet bars, a little less quiet than in the track, or a small speaker would be silent; then the band, up to where the track goes quiet for half a minute'},
    'hatday': {'track': 'The Great Hat Scramble', 'long': 154.4, 'cuts': [(44.0340, 66.8450), (37.0660, 60.9380), (16.0450, 44.0340)], 'louder': (16.0450, 31, 2.5), 'channels': 1, 'kbps': 96,
               'bars': 'about 39 1/2 of four beats: 44.0-66.8 s, 37.1-60.9 s, 16.0-44.0 s',
               'note': 'begins with the hit after the short breath. The third stretch is 3 dB softer than where it comes in, so it is helped up. All in C: after 76 s the track goes to F minor, where the bells of the game would grate'},
    'home': {'track': 'Lanterns at the Finish', 'long': 179.6, 'cuts': [(24.1600, 73.8930), (10.4320, 24.1600)], 'channels': 2, 'kbps': 128,
             'bars': '32 1/4: 24.2-73.9 s, 10.4-24.2 s',
             'note': 'begins after the breath at 24 s. The light part without a bass, 88-118 s, is left out'},
}


def find(folder, name, title):
    for f in [os.path.join(folder, name, 'full.wav')] + [os.path.join(folder, 'full.wav')] * (name == 'race'):
        if os.path.exists(f):
            return f
    for where, _, files in os.walk(folder):
        for f in (title + '.wav', title + '.mp3'):
            if f in files:
                return os.path.join(where, f)
    raise SystemExit('%s, for %s.mp3, is not in %s' % (title, name, folder))


def track(path, ffmpeg, long):
    raw = subprocess.run([ffmpeg, '-v', 'error', '-i', path, '-vn', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'], stdout=subprocess.PIPE, check=True).stdout
    a = array.array('f')
    a.frombytes(raw)
    if sys.byteorder == 'big':
        a.byteswap()
    if abs(len(a) / 2 / RATE - long) > 1:
        raise SystemExit('%s: %.1f s long: this is not the track the cuts were measured on' % (path, len(a) / 2 / RATE))
    return a


def at(stroke, early=EARLY):
    return round((stroke - early) * RATE)


def swell(a, frames):
    """The first frames come up out of nothing."""
    for k in range(frames * 2):
        a[k] *= (k // 2 + 0.5) / frames


def raise_up(a, start, end, db):
    """Louder from just before one place on, and as it was again by the other."""
    p, q = at(start, 0.1), at(end)
    for k in range(p * 2, q * 2):
        a[k] *= 10 ** (db / 20 * (q - k // 2) / (q - p))


def joined(a, parts, loop):
    """The stretches one after the other, two channels in turn."""
    out, n = array.array('f'), round(FADE * RATE)
    for i, (p, q) in enumerate(parts):
        part = a[p * 2:q * 2]
        new = parts[(i + 1) % len(parts)][0] if loop or i + 1 < len(parts) else q
        for k in range(n if new != q else 0):       # equal power: the two are different music
            u = (k + 0.5) / n
            old, young = (1 - u) ** 0.5, u ** 0.5
            for c in (0, 1):
                j = (len(part) // 2 - n + k) * 2 + c
                part[j] = part[j] * old + a[(new - n + k) * 2 + c] * young
        out += part
    return out


def piece(a, p):
    """What goes into the file, and the numbers for the player."""
    ms, r = RATE // 1000, round(ROUND * RATE)
    if 'louder' in p:
        raise_up(a, *p['louder'])
    parts = [[at(s), at(e)] for s, e in p['cuts']]
    if p.get('once'):
        parts[0][0], parts[-1][1] = at(p['cuts'][0][0], LEAD), at(p['cuts'][-1][1], 0)
        whole = joined(a, parts, False)
        swell(whole, round(SOFT * RATE))
        return whole + array.array('f', bytes(8 * round(HUSH * RATE))), {'from': 0, 'once': True}
    # The loop is a whole number of milliseconds long, so the points can be written down exactly. What is too much goes where there is a join anyway
    j = [i for i, (_, e) in enumerate(parts) if e != parts[(i + 1) % len(parts)][0]][-1]
    parts[j][1] -= sum(e - s for s, e in parts) % ms
    loop = joined(a, parts, True)
    secs = len(loop) / 2 / RATE
    if 'opening' not in p:
        return loop[-r * 2:] + loop + loop[:r * 2], {'start': ROUND, 'end': round(ROUND + secs, 3)}
    first = parts[0][0]
    n = (first - at(p['opening'], LEAD)) // ms * ms
    intro = a[(first - n) * 2:first * 2]
    swell(intro, round(SOFT * RATE))
    start, more = n / RATE + INSIDE, round((INSIDE + ROUND) * RATE)
    return intro + loop + loop[:more * 2], {'from': 0, 'start': round(start, 3), 'end': round(start + secs, 3)}


def main():
    if len(sys.argv) not in (3, 4):
        raise SystemExit(__doc__)
    folder, ffmpeg = sys.argv[1:3]
    os.makedirs(os.path.join(HERE, 'music'), exist_ok=True)
    numbers = {}
    for name, p in PIECES.items():
        path = find(folder, name, p['track'])
        full = track(path, ffmpeg, p['long'])
        gain, (whole, points) = LEVEL / (sum(v * v for v in full) / len(full)) ** 0.5, piece(full, p)
        secs = len(whole) / 2 / RATE
        if p['channels'] == 1:
            points = dict(mono=True, **points)
        if sys.byteorder == 'big':
            whole.byteswap()
        out = os.path.join(HERE, 'music', name + '.mp3')
        mix = 'volume=%.4f' % gain + (',pan=mono|c0=0.5*c0+0.5*c1' if p['channels'] == 1 else '')
        subprocess.run([ffmpeg, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-af', mix, '-c:a', 'libmp3lame', '-b:a', '%dk' % p['kbps'], '-compression_level', '0',
                        '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', '-fflags', '+bitexact', '-flags:a', '+bitexact', out], input=whole.tobytes(), check=True)
        numbers[name] = dict({'src': 'music/%s.mp3' % name}, **points, seconds=round(secs, 3), bars=p['bars'], note=p['note'])
        print('%s: { src: \'music/%s.mp3\', secs: %.1f, %s }     %d bytes, %s' % (name, name, secs + 0.05, ', '.join('%s: %s' % (k, str(v).lower()) for k, v in points.items()), os.path.getsize(out), p['bars']))
    if len(sys.argv) == 4:
        with open(sys.argv[3], 'w', encoding='utf-8') as f:
            json.dump(numbers, f, indent=1)


if __name__ == '__main__':
    main()
