"""Cuts the belly riders and the cabin out of the owner's mockups for the snow race.

    python games/snow-race/make_art.py            (standard library only)

Reads art/source/*.png and writes art/sheet.png (the cut-outs at mockup resolution, to look at)
and art.js (the same sheet as a data URI plus its boxes, but with nothing on it except what the game
still uses, USED below; that is what the game loads, so it also runs from a file:// page). The game
builds every pose, tilt and scarf flutter of the snowman from his cut-out.

Outlines below are traced by hand on a 2x view of the mockup; `at` is where that view starts.
Gigi has no belly-sliding drawing yet: she is her storyboard head on Ansel's body, dyed purple.
"""
import base64
import json
import os
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'art', 'source')


# ---- PNG in and out ----------------------------------------------------------------------------
def read_png(path):
    b = open(path, 'rb').read()
    i, idat = 8, b''
    while i < len(b):
        n, = struct.unpack('>I', b[i:i + 4])
        kind, d = b[i + 4:i + 8], b[i + 8:i + 8 + n]
        if kind == b'IHDR':
            w, h, _, ct = struct.unpack('>IIBB', d[:10])
        elif kind == b'IDAT':
            idat += d
        i += 12 + n
    bpp = {2: 3, 6: 4}[ct]
    raw, st = zlib.decompress(idat), w * bpp
    prev, rows, p = bytearray(st), [], 0
    for _ in range(h):
        f, line = raw[p], bytearray(raw[p + 1:p + 1 + st])
        p += st + 1
        for x in range(st):
            a = line[x - bpp] if x >= bpp else 0
            u = prev[x]
            c = prev[x - bpp] if x >= bpp else 0
            if f == 1:
                v = a
            elif f == 2:
                v = u
            elif f == 3:
                v = (a + u) >> 1
            elif f == 4:
                q = a + u - c
                pa, pb, pc = abs(q - a), abs(q - u), abs(q - c)
                v = a if pa <= pb and pa <= pc else u if pb <= pc else c
            else:
                v = 0
            line[x] = (line[x] + v) & 255
        rows.append([tuple(line[k:k + 3]) for k in range(0, st, bpp)])
        prev = line
    return w, h, rows


def write_png(path, w, h, img):
    """Palette PNG (index 0 is clear); img is {(x, y): (r, g, b)}."""
    pal = sorted(set(img.values()))
    assert len(pal) < 256, len(pal)
    index = {c: i + 1 for i, c in enumerate(pal)}
    raw = b''.join(b'\0' + bytes(index[img[x, y]] if (x, y) in img else 0 for x in range(w)) for y in range(h))
    plte = b'\0\0\0' + b''.join(bytes(c) for c in pal)

    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    out = (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 3, 0, 0, 0)) + chunk(b'PLTE', plte)
           + chunk(b'tRNS', b'\0') + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))
    if path:
        open(path, 'wb').write(out)
    return out


# ---- cutting -----------------------------------------------------------------------------------
def inside(poly, x, y):
    hit, j = False, len(poly) - 1
    for i in range(len(poly)):
        (xi, yi), (xj, yj) = poly[i], poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def is_snow(c):
    return c[0] > 128 and c[2] > 185 and c[2] >= c[0] - 6


def cut(rows, at, poly, flood=True, zoom=2.0, where=None):
    """Everything inside the traced outline, minus the snow that reaches in from its edge
    (where limits that to parts of a rider who is himself made of snow)."""
    poly = [(at[0] + x / zoom, at[1] + y / zoom) for x, y in poly]
    x0, x1 = int(min(p[0] for p in poly)), int(max(p[0] for p in poly)) + 2
    y0, y1 = int(min(p[1] for p in poly)), int(max(p[1] for p in poly)) + 2
    keep = {(x, y) for y in range(y0, y1) for x in range(x0, x1) if inside(poly, x + 0.5, y + 0.5)}
    if flood:
        def snowy(c, x, y):
            return is_snow(c) and (where is None or where((x - at[0]) * zoom, (y - at[1]) * zoom))
        near = ((1, 0), (-1, 0), (0, 1), (0, -1))
        todo = [(x, y) for x, y in keep if any((x + dx, y + dy) not in keep for dx, dy in near) and snowy(rows[y][x], x, y)]
        gone = set(todo)
        while todo:
            x, y = todo.pop()
            for dx, dy in near:
                q = (x + dx, y + dy)
                if q in keep and q not in gone and snowy(rows[q[1]][q[0]], *q):
                    gone.add(q)
                    todo.append(q)
        keep -= gone
    return {(x, y): rows[y][x] for x, y in keep}


def lum(c):
    return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]


def ramp(c, stops):
    v = lum(c)
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if v <= b:
            t = max(0.0, (v - a) / (b - a))
            return tuple(int(ca[i] + (cb[i] - ca[i]) * t) for i in range(3))
    return stops[-1][1]


PURPLE = [(0, (20, 12, 34)), (40, (58, 28, 92)), (90, (126, 64, 186)), (130, (166, 98, 226)), (200, (204, 150, 246))]


def dye(img):
    return {p: ramp(c, PURPLE) if c[0] > 70 and c[0] > c[1] * 1.9 else c for p, c in img.items()}


def shift(img, dx, dy, scale=1.0):
    if scale == 1.0:
        return {(x + dx, y + dy): c for (x, y), c in img.items()}
    xs, ys = [p[0] for p in img], [p[1] for p in img]
    out = {}
    for y in range(int(min(ys) * scale), int(max(ys) * scale) + 1):
        for x in range(int(min(xs) * scale), int(max(xs) * scale) + 1):
            c = img.get((int(x / scale), int(y / scale)))
            if c:
                out[x + dx, y + dy] = c
    return out


def reduce_colours(img, n=36):
    """Median cut, so the sheet stays a small palette PNG."""
    boxes = [list(img.items())]
    while len(boxes) < n:
        def spread(b):
            return max((max(p[1][i] for p in b) - min(p[1][i] for p in b), i) for i in range(3))
        boxes.sort(key=lambda b: spread(b)[0] * len(b) ** 0.5)
        b = boxes.pop()
        i = spread(b)[1]
        b.sort(key=lambda p: p[1][i])
        boxes += [b[:len(b) // 2], b[len(b) // 2:]]
    out = {}
    for b in boxes:
        mean = tuple(sum(p[1][i] for p in b) // len(b) for i in range(3))
        out.update((p[0], mean) for p in b)
    return out


# ---- outlines (2x view) ------------------------------------------------------------------------
BRIDGE_AT = (50, 180)
ANSEL = [(478, 300), (476, 268), (498, 246), (540, 243), (556, 262), (578, 268), (584, 288), (628, 292), (672, 325), (680, 358),
         (668, 385), (672, 402), (664, 434), (694, 440), (734, 450), (747, 480), (738, 502), (702, 508), (662, 494), (634, 482),
         (632, 516), (600, 523), (556, 517), (516, 512), (460, 492), (400, 477), (330, 458), (300, 443), (268, 434), (238, 427),
         (229, 395), (262, 348), (310, 334), (334, 346), (336, 366), (386, 374), (350, 352), (334, 336), (352, 308), (368, 290),
         (420, 294), (470, 332), (496, 344), (500, 318)]
PAPA = [(12, 178), (22, 120), (58, 104), (116, 128), (128, 140), (168, 146), (228, 146), (190, 124), (120, 110), (78, 92), (92, 66),
        (136, 62), (172, 78), (240, 108), (244, 94), (230, 76), (228, 44), (256, 26), (304, 30), (316, 60), (366, 70), (394, 98),
        (398, 132), (388, 148), (416, 164), (406, 192), (388, 212), (440, 198), (472, 226), (470, 252), (438, 262), (396, 252),
        (380, 264), (370, 276), (330, 275), (298, 256), (258, 254), (212, 246), (160, 239), (112, 226), (94, 206), (60, 196), (18, 194)]
SNOWMAN = [(302, 545), (304, 514), (340, 499), (386, 508), (396, 538), (450, 540), (500, 570), (513, 596), (520, 622), (565, 621),
           (573, 634), (560, 651), (531, 663), (527, 690), (556, 688), (588, 679), (599, 690), (588, 704), (599, 713), (591, 735),
           (560, 725), (526, 714), (490, 728), (447, 724), (446, 741), (431, 756), (404, 751), (394, 737), (352, 728), (300, 729),
           (250, 725), (214, 715), (196, 697), (152, 690), (142, 664), (158, 636), (200, 618), (226, 608), (242, 604), (212, 598),
           (128, 602), (124, 574), (146, 529), (192, 526), (242, 550), (298, 598), (334, 606), (344, 574), (318, 572)]
# Ansel without his head and scarf, for Gigi
BODY = [(664, 434), (694, 440), (734, 450), (747, 480), (738, 502), (702, 508), (662, 494), (634, 482), (632, 516), (600, 523),
        (556, 517), (516, 512), (460, 492), (400, 477), (330, 458), (300, 443), (268, 434), (238, 427), (229, 395), (262, 348),
        (310, 334), (334, 346), (336, 366), (400, 376), (470, 390), (500, 388), (560, 420), (640, 440)]
STORY_AT = (40, 1230)
GIGI = [(190, 168), (120, 166), (78, 156), (52, 134), (58, 104), (112, 80), (150, 88), (200, 84), (240, 100), (252, 100),
        (240, 72), (246, 36), (280, 20), (330, 26), (350, 54), (348, 70), (400, 68), (452, 92), (486, 146), (484, 172), (464, 186),
        (472, 226), (462, 252), (430, 264), (392, 252), (366, 236), (340, 212), (300, 210), (236, 212), (190, 200)]
CABIN = [(465, 176), (482, 152), (526, 147), (526, 133), (541, 133), (541, 145), (564, 143), (596, 180), (586, 186), (583, 207), (470, 207)]


# The others are sprites by now (pack_riders.py), and what isn't used only makes the game start later. These two keep
# their places, and the sheet its size: when they are drawn larger or smaller, a graphics chip rounds by where they are
USED = ('snowman', 'cabin')


def main():
    _, _, bridge = read_png(os.path.join(SRC, 'bridge_mockup.png'))
    _, _, story = read_png(os.path.join(SRC, 'storyboard_descent.png'))
    parts = {
        'ansel': cut(bridge, BRIDGE_AT, ANSEL),
        'papa': cut(bridge, BRIDGE_AT, PAPA),
        'snowman': cut(bridge, BRIDGE_AT, SNOWMAN, where=lambda x, y: y < 612 and x < 336 or x > 532 or y > 722 and x > 380),
        'cabin': cut(bridge, (0, 0), CABIN, flood=False, zoom=1.0),
    }
    # Gigi: a purple body, a coat-coloured patch where Ansel's head was, then her own head
    body = dye(cut(bridge, BRIDGE_AT, BODY))
    head = shift(cut(story, STORY_AT, GIGI), 0, 0)
    k = 0.94
    dx = round(BRIDGE_AT[0] + 497 / 2 - (STORY_AT[0] + 295 / 2) * k)
    dy = round(BRIDGE_AT[1] + 465 / 2 - (STORY_AT[1] + 262 / 2) * k)
    head = shift(head, dx, dy, k)
    neck = [(470, 384), (500, 376), (600, 400), (640, 440), (640, 480), (560, 470), (480, 450)]
    for y in range(BRIDGE_AT[1] + 180, BRIDGE_AT[1] + 245):
        for x in range(BRIDGE_AT[0] + 230, BRIDGE_AT[0] + 325):
            if (x, y) not in body and inside([(BRIDGE_AT[0] + a / 2, BRIDGE_AT[1] + b / 2) for a, b in neck], x, y):
                body[x, y] = (110, 54, 166)
    parts['gigi'] = {**body, **head}

    sheet, used, boxes, y0, width = {}, {}, {}, 0, 0
    for name, img in parts.items():
        img = reduce_colours(img)
        xs, ys = [p[0] for p in img], [p[1] for p in img]
        x1, y1 = min(xs), min(ys)
        w, h = max(xs) - x1 + 1, max(ys) - y1 + 1
        laid = {(x - x1, y - y1 + y0): c for (x, y), c in img.items()}
        sheet.update(laid)
        if name in USED:
            used.update(laid)
            boxes[name] = [0, y0, w, h]
        y0 += h + 1
        width = max(width, w)
    write_png(os.path.join(HERE, 'art', 'sheet.png'), width, y0, sheet)
    png = write_png(None, width, y0, used)
    js = ('// Written by make_art.py from art/source/. Don\'t edit by hand.\n'
          'window.SnowArt = {\n    boxes: ' + json.dumps(boxes) + ',\n'
          "    sheet: 'data:image/png;base64," + base64.b64encode(png).decode() + "',\n};\n")
    open(os.path.join(HERE, 'art.js'), 'w', newline='\n').write(js)
    print(boxes, len(png), 'bytes')


if __name__ == '__main__':
    main()
