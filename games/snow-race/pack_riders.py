"""Packs the rider sprites in art/riders/<rider>/<pose>.png, and the things in art/props, into riders.js.

    python games/snow-race/pack_riders.py

Each file is a real sprite: one picture pixel is one game pixel, few colours, see-through round the
edge. Open one in any pixel editor, change it, run this again. Standard library only.

LEAN says how steep a slope each pose was drawn on. From that it works out the spot that touches the
snow, so any pose can follow any other without a hop.

art/riders/hats.json says where a hat sits on each picture: x, y under the middle of its brim, its tilt
(+ is forehead up) and how wide his head is. art/props/anchor.json has the same spot on each hat and the
width of head it was drawn for; for anything else, the spot that touches the snow.
"""
import base64
import json
import math
import os
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'art', 'riders')
PROPS = os.path.join(HERE, 'art', 'props')
AIR = ('uppah', 'soar', 'dive')        # nothing to lie on
LEAN = {'slide': 17, 'slide2': 13, 'fast': 7, 'land': 20, 'flop': 2, 'push1': 5, 'push2': 5, 'cheer1': 0, 'cheer2': 0,
        'glance': 12, 'worry': 12, 'tease': 12, 'wave1': 11, 'wave2': 11, 'point': 11, 'stuck1': 0, 'stuck2': 0}     # degrees, downhill is +
OWN = {('gigi', 'fast'): 10, ('ansel', 'slide'): 19}
MEN = ('dada', 'domdom', 'mario')      # when they look back they lie flatter on the snow: that sheet was drawn so
OWN.update({('stella', p): d for p, d in {'slide': 4, 'slide2': 4, 'fast': 1, 'land': 5, 'push1': 5, 'push2': 6, 'glance': 4, 'tease': 4, 'wave1': 3, 'wave2': 3, 'point': 3}.items()})       # her sheets were drawn flat
OWN.update({(m, p): d for m in MEN for p, d in {'glance': 4, 'worry': 4, 'wave1': 3, 'wave2': 3, 'point': 3}.items()})
DOGS = {'charlie': (1, 10), 'coco': (3, 10)}     # drawn flat, all of it; and from the hat seat to the middle of the face, so that an ear is in the portrait too
OWN.update({(m, p): 0 for m in DOGS for p in LEAN})
NUDGE = {}       # (rider, pose): so many pixels, so that his head stays put when two frames are not equally long
# One sheet holds 255 colours. These are so near to another one that nobody can tell them apart, and are packed as that one
TWINS = {'fcf7ee': 'fffbf0', 'fcf8f0': 'fffbf0', 'fcf6ec': 'fffbf0', 'fdfbf9': 'ffffff', 'fcc793': 'fbc794', 'fcc832': 'fcc72c', 'f8a27f': 'f6a07a', 'f6af7f': 'f9b282', '48a050': '51a252'}
BACK = ('glance', 'tease', 'worry', 'wave1', 'wave2', 'point')         # he looks back up the hill, so a hat goes on the other way round


def read_png(path):
    """Any 8-bit PNG: indexed, RGB or RGBA. Gives rows of (r, g, b) or None."""
    data, i, idat, plte, clear = open(path, 'rb').read(), 8, b'', b'', b''
    while i < len(data):
        n, kind = struct.unpack('>I', data[i:i + 4])[0], data[i + 4:i + 8]
        part = data[i + 8:i + 8 + n]
        if kind == b'IHDR':
            w, h, depth, colour, _, _, lace = struct.unpack('>IIBBBBB', part)
            if depth != 8 or colour not in (2, 3, 6) or lace:
                raise SystemExit(path + ': save it as a plain 8-bit PNG')
        elif kind == b'PLTE':
            plte = part
        elif kind == b'tRNS':
            clear = part
        elif kind == b'IDAT':
            idat += part
        i += 12 + n
    step, raw = {2: 3, 3: 1, 6: 4}[colour], zlib.decompress(idat)
    size, last, rows = w * step, bytearray(w * step), []
    for y in range(h):
        f, line = raw[y * (size + 1)], bytearray(raw[y * (size + 1) + 1:(y + 1) * (size + 1)])
        for x in range(size):
            a, b, c = line[x - step] if x >= step else 0, last[x], last[x - step] if x >= step else 0
            if f == 4:
                p = a + b - c
                a = a if abs(p - a) <= abs(p - b) and abs(p - a) <= abs(p - c) else b if abs(p - b) <= abs(p - c) else c
            line[x] = (line[x] + (0, a, b, (a + b) // 2, a)[f]) & 255
        last = line
        cells = [line[x * step:(x + 1) * step] for x in range(w)]
        if colour == 3:
            rows.append([None if c[0] < len(clear) and clear[c[0]] < 128 else tuple(plte[c[0] * 3:c[0] * 3 + 3]) for c in cells])
        else:
            rows.append([None if step == 4 and c[3] < 128 else tuple(c[:3]) for c in cells])
    return w, h, rows


def lie(w, h, rows, rider, pose):
    """The spot that touches the snow, under the middle of him, and the slope he was drawn on."""
    solid = [(x, y) for y in range(h) for x in range(w) if rows[y][x]]
    cx = sum(p[0] for p in solid) / len(solid) + NUDGE.get((rider, pose), 0)
    if pose in AIR:
        return round(cx), max(y for x, y in solid if abs(x - cx) < 6), 0
    lean = OWN.get((rider, pose), LEAN[pose])
    k = math.tan(math.radians(lean))
    return round(cx), round(max(y - k * (x - cx) for x, y in solid)), lean

def face(w, h, rows):
    skin = [(x, y) for y in range(h) for x in range(w) if rows[y][x] and rows[y][x][0] > 205 and 130 < rows[y][x][1] < 222 and 90 < rows[y][x][2] < 190]
    if len(skin) < 60:
        return round(w * 0.68), round(h * 0.45)
    return round(sum(p[0] for p in skin) / len(skin)), round(sum(p[1] for p in skin) / len(skin))


def under(at, rider, pose):  # the men wear tan and cream, which look like skin to face(), and the dogs have none; their hat seats say where the head is
    if rider in DOGS:
        x, y = DOGS[rider]
        return round(at[0]) + (-x if pose in BACK else x), round(at[1]) + y
    return round(at[0]) + 2, round(at[1]) + (12 if rider == 'mario' else 9)


def hat(at, pose):
    return [round(at[0]), round(at[1]), round(at[2]), round(at[3]) * (-1 if pose in BACK else 1)] if at else []


def main():
    WIDE, x0, y0, row, colours, frames, cells, props = 512, 0, 0, 0, {}, {}, [], {}
    load = lambda p: json.load(open(p)) if os.path.exists(p) else {}
    hats, sits = load(os.path.join(SRC, 'hats.json')), load(os.path.join(PROPS, 'anchor.json'))
    twins = {tuple(int(a[i:i + 2], 16) for i in (0, 2, 4)): tuple(int(b[i:i + 2], 16) for i in (0, 2, 4)) for a, b in TWINS.items()}
    pictures = [(r, f[:-4], read_png(os.path.join(SRC, r, f))) for r in sorted(os.listdir(SRC)) if os.path.isdir(os.path.join(SRC, r)) for f in sorted(os.listdir(os.path.join(SRC, r))) if f.endswith('.png')]
    if os.path.isdir(PROPS):
        pictures += [(None, f[:-4], read_png(os.path.join(PROPS, f))) for f in sorted(os.listdir(PROPS)) if f.endswith('.png')]
    for _, _, (_, _, rows) in pictures:
        for line in rows:
            line[:] = [twins.get(c, c) for c in line]
    for rider, pose, (w, h, rows) in sorted(pictures, key=lambda p: -p[2][1]):
        if x0 + w > WIDE:
            x0, y0, row = 0, y0 + row, 0
        if rider:
            frames.setdefault(rider, {})[pose] = [x0, y0, w, h, *lie(w, h, rows, rider, pose), *(under(hats[rider][pose], rider, pose) if (rider in MEN or rider in DOGS) and pose in hats.get(rider, {}) else face(w, h, rows)), *hat(hats.get(rider, {}).get(pose), pose)]
        else:
            at = sits.get(pose, [w // 2, h - 1])
            props[pose] = [x0, y0, w, h, *(at['brim'] + [at['head']] if isinstance(at, dict) else at[:2])]
        cells.append((x0, y0, rows))
        x0, row = x0 + w, max(row, h)
    H = y0 + row
    many = len({c for _, _, rows in cells for line in rows for c in line if c})
    if many > 255:
        raise SystemExit('%d colours; 255 is the most one sheet can hold' % many)
    sheet = [bytearray(WIDE) for _ in range(H)]
    for x0, y0, rows in cells:
        for y, line in enumerate(rows):
            for x, c in enumerate(line):
                if c:
                    sheet[y0 + y][x0 + x] = colours.setdefault(c, len(colours) + 1)
    part = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    png = (b'\x89PNG\r\n\x1a\n' + part(b'IHDR', struct.pack('>IIBBBBB', WIDE, H, 8, 3, 0, 0, 0)) + part(b'PLTE', b'\0\0\0' + b''.join(bytes(c) for c in colours))
           + part(b'tRNS', b'\0') + part(b'IDAT', zlib.compress(b''.join(b'\0' + bytes(r) for r in sheet), 9)) + part(b'IEND', b''))
    lines = ['        %s: {\n%s\n        },' % (r, '\n'.join('            %s: %s,' % (p, json.dumps(v)) for p, v in sorted(ps.items()))) for r, ps in sorted(frames.items())]
    js = ("// Written by pack_riders.py from art/riders/. Don't edit by hand.\n"
          '// A frame is x, y, w, h on the sheet; the spot on the snow; the slope he was drawn on; his face; where a hat sits, its tilt, and the width of his head (minus: looking back).\n'
          'window.SnowRiders = {\n    frames: {\n' + '\n'.join(lines) + "\n    },\n    props: " + json.dumps(props) + ",\n    sheet: 'data:image/png;base64," + base64.b64encode(png).decode() + "',\n};\n")
    open(os.path.join(HERE, 'riders.js'), 'w', newline='\n').write(js)
    for r, ps in sorted(frames.items()):
        print(r, len(ps), 'sprites', ' '.join('%s %g' % (p, v[6]) for p, v in sorted(ps.items())))
    print(WIDE, 'x', H, len(colours), 'colours', len(png), 'bytes')


if __name__ == '__main__':
    main()
