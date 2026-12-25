"""Turns a sheet of pose drawings (big pictures on a plain ground that only look like pixel art) into sprites.

    python games/snow-race/make_sprites.py <rider> <scale> <colours> <sheet.png> <cols>x<rows>[@scale] pose,pose,... [another sheet...]

scale is how many sheet pixels make one game pixel; a tilde before a pose turns that drawing round.
A sheet may be white, or one pure strong colour that nobody on it wears (green, magenta): then the corner says which.

Out: art/riders/<rider>/<pose>.png, one picture pixel per game pixel, one small palette, see-through
background. Look at every one before packing: count the arms. Standard library only.
"""
import os
import random
import struct
import sys
import zlib
from collections import Counter, deque

from pack_riders import SRC, read_png

INK = (28, 16, 24)


def lab(c):  # close enough to how different two colours look
    r, g, b = c
    return (0.30 * r + 0.59 * g + 0.11 * b) * 1.5, (r - g) * 0.9, (b - (r + g) / 2) * 0.6


def dist(a, b):
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2


def cut(path):  # what is him and what is paper
    w, h, rows = read_png(path)
    px = [[c or (255, 255, 255) for c in r] for r in rows]
    key = px[3][3]
    if max(key) - min(key) > 150:  # a coloured ground shows through wherever it is: no guessing which white is him
        hot = [i for i in range(3) if key[i] > 128]
        cold = [i for i in range(3) if key[i] <= 128]
        over = lambda c: min(c[i] for i in hot) - max(c[i] for i in cold)
        out = [[over(c) > 70 for c in r] for r in px]
        for r in px:  # and it tints his edges: take that out again
            for x, c in enumerate(r):
                e = over(c)
                if e > 0:
                    r[x] = tuple(v - e if i in hot else v for i, v in enumerate(c))
        return w, h, px, out
    paper = [[(min(c) > 214 and max(c) - min(c) < 26) or (c[2] > 195 and c[0] > 118 and c[1] > 150 and c[2] > c[0] + 14 and c[1] > c[0]) for c in r] for r in px]     # white, or loose snow
    out = [[False] * w for _ in range(h)]
    q = deque((x, y) for x in range(w) for y in (0, h - 1))
    q.extend((x, y) for y in range(h) for x in (0, w - 1))
    while q:
        x, y = q.popleft()
        if 0 <= x < w and 0 <= y < h and not out[y][x] and paper[y][x]:
            out[y][x] = True
            q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    # paper showing through a gap, say between scarf and boot; an eye or a tooth has skin round it
    skin = lambda c: c[0] > 205 and 130 < c[1] < 222 and 90 < c[2] < 190
    seen = [r[:] for r in out]
    for sy in range(h):
        for sx in range(w):
            if seen[sy][sx] or not paper[sy][sx]:
                continue
            q, got = deque([(sx, sy)]), []
            seen[sy][sx] = True
            while q:
                x, y = q.popleft()
                got.append((x, y))
                for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= u < w and 0 <= v < h and not seen[v][u] and paper[v][u]:
                        seen[v][u] = True
                        q.append((u, v))
            if len(got) < 60:
                continue
            ring = [px[min(h - 1, max(0, y + b))][min(w - 1, max(0, x + a))] for x, y in got[::3] for a, b in ((12, 0), (-12, 0), (0, 12), (0, -12))]
            if sum(map(skin, ring)) * 100 < len(ring) * 12:
                for x, y in got:
                    out[y][x] = True
    return w, h, px, out


def shapes(w, h, out):  # every separate drawing on the sheet
    lab_ = [[0] * w for _ in range(h)]
    found = []
    for sy in range(h):
        for sx in range(w):
            if out[sy][sx] or lab_[sy][sx]:
                continue
            k = len(found) + 1
            lab_[sy][sx] = k
            q, n, box = deque([(sx, sy)]), 0, [sx, sy, sx, sy]
            while q:
                x, y = q.popleft()
                n += 1
                box = [min(box[0], x), min(box[1], y), max(box[2], x), max(box[3], y)]
                for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= u < w and 0 <= v < h and not out[v][u] and not lab_[v][u]:
                        lab_[v][u] = k
                        q.append((u, v))
            found.append((n, box, k))
    return lab_, [f for f in found if f[0] > 400]


def palette(sample, n):
    random.seed(4)
    pts = [(lab(c), c) for c in sample]
    seeds = [random.choice(pts)[0]]
    while len(seeds) < n:  # spread the first guesses out, so eyes and teeth get a colour of their own
        far = max(random.sample(pts, min(700, len(pts))), key=lambda p: min(dist(p[0], s) for s in seeds))
        seeds.append(far[0])
    for _ in range(14):
        got = [[] for _ in seeds]
        for p in pts:
            got[min(range(len(seeds)), key=lambda i: dist(p[0], seeds[i]))].append(p[1])
        means = [tuple(sum(c[i] for c in g) / len(g) for i in range(3)) if g else None for g in got]
        seeds = [lab(m) if m else s for m, s in zip(means, seeds)]
    return [tuple(int(v + 0.5) for v in m) for m in means if m]


def shrink(px, mask, k, box, scale, near, ink):
    x0, y0, x1, y1 = box
    W, H = int((x1 - x0 + 1) / scale + 0.999), int((y1 - y0 + 1) / scale + 0.999)
    im = [[None] * W for _ in range(H)]
    for j in range(H):
        for i in range(W):
            votes, seen = Counter(), 0
            for y in range(int(y0 + j * scale), min(len(px), int(y0 + (j + 1) * scale))):
                for x in range(int(x0 + i * scale), min(len(px[0]), int(x0 + (i + 1) * scale))):
                    seen += 1
                    if mask[y][x] == k:
                        votes[near(px[y][x])] += 1
            n = sum(votes.values())
            if not seen or n * 2 < seen:
                continue
            im[j][i] = ink if votes[ink] * 100 > n * 46 else max((c for c in votes if c != ink), key=lambda c: votes[c], default=ink)
    return W, H, im


def clean(W, H, im, ink, pal):
    at = lambda x, y: im[y][x] if 0 <= x < W and 0 <= y < H else None
    # a dark line all the way round
    edge = [(x, y) for y in range(H) for x in range(W) if im[y][x] is not None and any(at(x + a, y + b) is None for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for x, y in edge:
        im[y][x] = ink
    # eyes: the blur round a pupil comes out grey; make it pupil or white
    skin = lambda c: c is not None and pal[c][0] > 205 and 130 < pal[c][1] < 222 and 90 < pal[c][2] < 190
    light = max(range(len(pal)), key=lambda i: min(pal[i]))
    grey = [(x, y) for y in range(H) for x in range(W) if im[y][x] is not None and max(pal[im[y][x]]) - min(pal[im[y][x]]) < 44 and 95 < sum(pal[im[y][x]]) / 3 < 222
            and sum(skin(at(x + a, y + b)) for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)) > 7]
    for x, y in grey:
        im[y][x] = ink if sum(pal[im[y][x]]) < 440 else light
    # a bit of paper caught in an outline: white with hardly any face near it
    for y in range(H):
        for x in range(W):
            if im[y][x] is not None and min(pal[im[y][x]]) > 180 and sum(skin(at(x + a, y + b)) for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)) < 4 \
                    and sum(at(x + a, y + b) in (None, ink) for a in (-1, 0, 1) for b in (-1, 0, 1)) > 3:
                im[y][x] = ink
    # no lone specks, unless they stand out on purpose (an eye, a tooth)
    for _ in range(2):
        new = [r[:] for r in im]
        for y in range(H):
            for x in range(W):
                c = im[y][x]
                if c is None or c == ink:
                    continue
                ring = Counter(at(x + a, y + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b)
                ring.pop(None, None)
                if ring[c] == 0:
                    ring.pop(ink, None)
                    if ring:
                        m = ring.most_common(1)[0][0]
                        if dist(lab(pal[c]), lab(pal[m])) < 5200:
                            new[y][x] = m
        im[:] = new
    return im


def write(path, W, H, im, pal):
    raw = b''.join(b'\0' + bytes(0 if c is None else c + 1 for c in r) for r in im)
    part = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    plte = b'\0\0\0' + b''.join(bytes(c) for c in pal)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + part(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 3, 0, 0, 0)) + part(b'PLTE', plte) + part(b'tRNS', b'\0') + part(b'IDAT', zlib.compress(raw, 9)) + part(b'IEND', b''))


def main():
    name, scale, n = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
    os.makedirs(os.path.join(SRC, name), exist_ok=True)
    jobs, sample = [], []
    for a in range(4, len(sys.argv), 3):
        path, grid, poses = sys.argv[a], sys.argv[a + 1].split('@'), sys.argv[a + 2].split(',')
        (cols, rows_), size_ = map(int, grid[0].split('x')), float(grid[1]) if len(grid) > 1 else scale
        w, h, px, out = cut(path)
        mask, found = shapes(w, h, out)
        cells = {}
        for size, box, k in found:
            cell = int((box[1] + box[3]) / 2 * rows_ / h) * cols + int((box[0] + box[2]) / 2 * cols / w)
            if cell not in cells or size > cells[cell][0]:
                cells[cell] = (size, box, k)
        jobs.append((px, mask, cells, poses, size_))
        for size, box, k in cells.values():
            sample += [px[y][x] for y in range(box[1], box[3], 5) for x in range(box[0], box[2], 5) if mask[y][x] == k]
    random.seed(1)
    pal = palette(random.sample(sample, min(5000, len(sample))), n)
    pal.sort(key=sum)
    pal[0] = INK
    labs, memo = [lab(c) for c in pal], {}

    def near(c):
        key = (c[0] >> 2, c[1] >> 2, c[2] >> 2)
        if key not in memo:
            v = lab(c)
            memo[key] = 0 if sum(c) < 150 and max(c) - min(c) < 46 else min(range(len(pal)), key=lambda i: dist(v, labs[i]))
        return memo[key]
    for px, mask, cells, poses, scale in jobs:
        for i, pose in enumerate(poses):
            flip, pose = pose[0] == '~', pose.lstrip('~')
            if i not in cells:
                print('MISSING', pose)
                continue
            W, H, im = shrink(px, mask, cells[i][2], cells[i][1], scale, near, 0)
            clean(W, H, im, 0, pal)
            if flip:
                im = [r[::-1] for r in im]
            write(os.path.join(SRC, name, pose + '.png'), W, H, im, pal)
            print(pose, W, H, 'colours', len({c for r in im for c in r if c is not None}))
    print('palette', len(pal), ' '.join('#%02x%02x%02x' % c for c in pal))


if __name__ == '__main__':
    main()
