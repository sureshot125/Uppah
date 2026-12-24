"""Packs art/places/*.png, what stands along the hills, into places_art.js.

    python -B games/snow-race/pack_places.py

As with the riders, one picture pixel is one game pixel: few colours, see-through round the edge. Change
one in any pixel editor and run this again. art/places/anchor.json says which spot of a picture stands on
the ground, [x, y]; without it that is the middle of the bottom row. Standard library only.
"""
import base64
import json
import os
import struct
import zlib

from pack_riders import read_png

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'art', 'places')


def main():
    WIDE, x0, y0, row, colours, pics, cells = 1024, 0, 0, 0, {}, {}, []
    foot = os.path.join(SRC, 'anchor.json')
    foot = json.load(open(foot)) if os.path.exists(foot) else {}
    pictures = [(f[:-4], read_png(os.path.join(SRC, f))) for f in sorted(os.listdir(SRC)) if f.endswith('.png')]
    for name, (w, h, rows) in sorted(pictures, key=lambda p: -p[1][1]):
        if w > WIDE:
            raise SystemExit('%s is %d wide; %d is the most' % (name, w, WIDE))
        if x0 + w > WIDE:
            x0, y0, row = 0, y0 + row, 0
        pics[name] = [x0, y0, w, h, *foot.get(name, [w // 2, h - 1])]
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
    js = ("// Written by pack_places.py from art/places/. Don't edit by hand. A picture is x, y, w, h on the sheet, and the spot that stands on the ground.\n"
          'window.SnowPlaceArt = {\n    pics: {\n' + '\n'.join('        %s: %s,' % (json.dumps(n), json.dumps(v)) for n, v in sorted(pics.items()))
          + "\n    },\n    sheet: 'data:image/png;base64," + base64.b64encode(png).decode() + "',\n};\n")
    open(os.path.join(HERE, 'places_art.js'), 'w', newline='\n').write(js)
    print(len(pics), 'pictures', WIDE, 'x', H, len(colours), 'colours', len(png), 'bytes')


if __name__ == '__main__':
    main()
