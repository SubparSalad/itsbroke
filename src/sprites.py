"""Pixel art for the home page, drawn from rectangles: twelve 24x24 two-frame quest icons and the TV scene."""
import re
PAL = {"k": "#0B0620", "w": "#F5F0FF", "d": "#C9BFEA", "m": "#5A49A6", "n": "#3B2A72", "y": "#FFE14D", "o": "#FF9A4D", "p": "#FF6FB5",
       "s": "#D6257F", "c": "#3DE8FF", "b": "#6FA8FF", "g": "#7CFF6B", "e": "#17A878", "f": "#0E6B50", "v": "#C39BFF", "t": "#E8743B", "u": "#8A3B1E", "z": "#2B8FB3"}

class Grid:
    def __init__(s): s.px = {}
    def r(s, c, x, y, w=1, h=1):
        for j in range(h):
            for i in range(w):
                if c is None: s.px.pop((x + i, y + j), None)
                else: s.px[(x + i, y + j)] = c
        return s
    def art(s, x, y, rows, c=None):
        for j, row in enumerate(rows.split()):
            for i, ch in enumerate(row):
                if ch != ".": s.px[(x + i, y + j)] = c or ch
        return s

def paths(px):
    """Same-coloured runs become one path per colour."""
    out = []
    for c in sorted(set(px.values())):
        d = []
        cells = sorted((y, x) for (x, y), v in px.items() if v == c)
        i = 0
        while i < len(cells):
            y, x = cells[i]; n = 1
            while i + n < len(cells) and cells[i + n] == (y, x + n): n += 1
            d.append(f"M{x} {y}h{n}v1h-{n}z"); i += n
        out.append(f'<path fill="{PAL[c]}" d="{"".join(d)}"/>')
    return "".join(out)

def two_frame(draw):
    a, b = Grid(), Grid(); draw(a, 0); draw(b, 1)
    same = {k: v for k, v in a.px.items() if b.px.get(k) == v}
    f1 = {k: v for k, v in a.px.items() if k not in same}; f2 = {k: v for k, v in b.px.items() if k not in same}
    return (f'<svg class="icon" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">{paths(same)}'
            f'<g class="f1">{paths(f1)}</g><g class="f2">{paths(f2)}</g></svg>')

def repair(g, k):
    g.r("d", 7, 1, 10, 22).r("d", 6, 2, 12, 20).r("k", 7, 3, 10, 16).r("m", 11, 20, 2, 1)
    if k:
        g.r("z", 7, 3, 10, 16).r("w", 9, 8, 2, 3).r("w", 13, 8, 2, 3).r("w", 9, 13).r("w", 14, 13).r("w", 10, 14, 4, 1)
        for x, y in ((3, 5), (21, 9), (2, 15)): g.r("y", x - 1, y, 3, 1).r("y", x, y - 1, 1, 3)
    else:
        g.r("p", 9, 9, 2, 2).r("p", 13, 9, 2, 2).r("p", 10, 13, 4, 1).r("p", 9, 14).r("p", 14, 14)
        g.art(7, 3, ".....w.... ....w..... ...ww..... ..w..w.... .w....w... w......w.. ........w. .........w")
        g.r("s", 19, 4, 2, 1).r("s", 3, 9, 2, 1)

def pc(g, k):
    g.r("m", 4, 1, 16, 21).r("k", 6, 3, 10, 17).r("n", 17, 3, 2, 17).r("g" if k else "c", 17, 4, 2, 2).r("d", 17, 8, 2, 1).r("d", 17, 10, 2, 1)
    g.r("d", 5, 22, 3, 1).r("d", 16, 22, 3, 1)
    for y, c in ((4, "cp"), (12, "pc")):
        a, b = (c[0], c[1]) if not k else (c[1], c[0])
        g.r(a, 8, y, 6, 1).r(a, 8, y + 6, 6, 1).r(a, 7, y + 1, 1, 5).r(a, 14, y + 1, 1, 5)
        if k: g.r(b, 9, y + 2, 2, 1).r(b, 12, y + 1, 1, 2).r(b, 11, y + 4, 2, 1).r(b, 9, y + 4, 1, 1)
        else: g.r(b, 10, y + 1, 1, 2).r(b, 12, y + 3, 1, 2).r(b, 9, y + 4, 2, 1).r(b, 12, y + 2, 1, 1)
        g.r("w", 11, y + 3)

def network(g, k):
    g.r("d", 3, 16, 18, 5).r("m", 3, 20, 18, 1).r("m", 5, 21, 2, 1).r("m", 17, 21, 2, 1)
    g.r("m", 4, 8, 2, 8).r("m", 18, 8, 2, 8).r("b", 4, 7, 2, 1).r("b", 18, 7, 2, 1)
    for i, x in enumerate((6, 9, 12)): g.r("g" if (i + k) % 2 else "e", x, 18, 2, 1)
    g.r("k", 16, 18, 3, 1).r("b", 11, 12, 2, 2)
    g.r("b", 9, 9, 6, 1).r("b", 8, 10, 1, 1).r("b", 15, 10, 1, 1)
    if k: g.r("c", 8, 5, 8, 1).r("c", 7, 6, 1, 1).r("c", 16, 6, 1, 1).r("w", 7, 1, 10, 1).r("w", 6, 2, 1, 1).r("w", 17, 2, 1, 1)

def privacy(g, k):
    t = 2 if k else 0
    g.r("d", 7, 1 + t, 10, 2).r("d", 6, 2 + t, 3, 9 - t).r("d", 15, 2 + t, 3, 9 - t if k else 4)
    g.r("y", 4, 10, 16, 12).r("o", 4, 20, 16, 2).r("o", 18, 10, 2, 12).r("w", 5, 11, 4, 1)
    g.r("k", 10, 13, 4, 3).r("k", 11, 16, 2, 3)
    if k: g.r("g", 11, 14, 2, 1).r("w", 1, 6, 3, 1).r("w", 2, 5, 1, 3).r("w", 20, 5, 3, 1).r("w", 21, 4, 1, 3)
    else: g.r("p", 11, 14, 2, 1)

def server(g, k):
    for i, y in enumerate((5, 11, 17)):
        g.r("m", 2, y, 20, 5).r("n", 2, y + 4, 20, 1).r("k", 12, y + 1, 8, 1).r("k", 12, y + 3, 8, 1)
        g.r("g" if (i + k) % 2 else "e", 4, y + 1, 2, 2).r("y" if (i + k) % 3 else "o", 7, y + 1, 2, 2)
    g.r("d", 1, 5, 1, 18).r("d", 22, 5, 1, 18)
    a, b = (0, 1) if k else (1, 0)      # two players hopping on the lid
    g.r("p", 5, a, 4, 4).r("k", 6, a + 1).r("k", 8, a + 1).r("c", 15, b, 4, 4).r("k", 15, b + 1).r("k", 17, b + 1)

def retro(g, k):
    g.r("m", 11, 1, 2, 4).r("m", 13, 1, 5, 1).r("m", 18, 0, 1, 2)
    g.r("d", 3, 6, 18, 11).r("d", 1, 8, 22, 9).r("d", 1, 17, 6, 3).r("d", 17, 17, 6, 3).r("m", 1, 19, 6, 1).r("m", 17, 19, 6, 1).r("w", 4, 6, 16, 1)
    g.r("k", 6, 8, 2, 6).r("k", 4, 10, 6, 2).r("k", 11, 13, 2, 1)
    if k: g.r("o", 8, 10, 2, 2)
    else: g.r("o", 6, 8, 2, 2)
    g.r("y" if k else "s", 17, 8, 3, 3).r("s" if k else "y", 14, 11, 3, 3)

def ai(g, k):
    g.r("d", 11, 2, 2, 3).r("y" if k else "s", 10, 0, 4, 3)
    g.r("v", 3, 5, 18, 14).r("m", 3, 18, 18, 1).r("m", 1, 9, 2, 6).r("m", 21, 9, 2, 6).r("k", 5, 7, 14, 9)
    g.r("c", 7, 9, 3, 3)
    if k: g.r("c", 14, 10, 3, 1).r("c", 9, 14, 6, 1).r("c", 8, 13).r("c", 15, 13)
    else: g.r("c", 14, 9, 3, 3).r("c", 9, 14, 6, 1)
    g.r("m", 8, 19, 8, 2).r("v", 5, 21, 14, 3)

def coding(g, k):
    g.r("m", 1, 2, 22, 19).r("k", 2, 6, 20, 14).r("p", 3, 3, 2, 2).r("y", 6, 3, 2, 2).r("g", 9, 3, 2, 2)
    g.r("p", 4, 8, 3, 1).r("c", 8, 8, 6, 1).r("y", 6, 10, 5, 1).r("w", 12, 10, 4, 1).r("g", 6, 12, 8, 1).r("p", 4, 14, 2, 1)
    if k: g.r("c", 7, 14, 7, 1).r("y", 15, 14, 3, 1).r("g", 4, 17, 2, 1).r("w", 7, 16, 2, 2)
    else: g.r("w", 7, 13, 2, 2)

def web(g, k):
    rows = "......bbbbbb...... ....bbbbbbbbbb.... ...bbbbbbbbbbbb... ..bbbbbbbbbbbbbb.. .bbbbbbbbbbbbbbbb. .bbbbbbbbbbbbbbbb. bbbbbbbbbbbbbbbbbb bbbbbbbbbbbbbbbbbb bbbbbbbbbbbbbbbbbb bbbbbbbbbbbbbbbbbb bbbbbbbbbbbbbbbbbb bbbbbbbbbbbbbbbbbb .bbbbbbbbbbbbbbbb. .bbbbbbbbbbbbbbbb. ..bbbbbbbbbbbbbb.. ...bbbbbbbbbbbb... ....bbbbbbbbbb.... ......bbbbbb......"
    g.art(2, 1, rows)
    ball = set(g.px)
    land = [(4, 4, 5, 3), (5, 7, 3, 2), (6, 9, 2, 4), (12, 3, 4, 2), (13, 5, 5, 4), (14, 9, 3, 3), (15, 14, 3, 2)]
    for x, y, w, h in land:
        for j in range(h):
            for i in range(w):
                q = (x + i + (3 if k else 0), y + j)
                if q in ball: g.px[q] = "g"
    g.r("w", 7, 3, 3, 1).r("w", 6, 4, 1, 2)
    t = -1 if k else 0      # the pointer clicks
    g.art(13 + t, 12 + t, "kk........ kwk....... kwwk...... kwwwk..... kwwwwk.... kwwwwwk... kwwwkkk... kwkwwk.... kk.kwwk... ....kkk...")

def printer(g, k):
    g.r("m", 2, 1, 20, 2).r("m", 2, 1, 2, 21).r("m", 20, 1, 2, 21).r("m", 2, 20, 20, 3).r("k", 4, 3, 16, 17).r("g", 5, 21, 2, 1).r("d", 5, 18, 14, 1)
    y = 6 if k else 8; x = 13 if k else 7
    g.r("d", 4, y, 16, 1).r("p", x, y - 1, 4, 3).r("y", x + 1, y + 2, 2, 1).r("y", x + 1, y + 3, 1, 1)
    for i, w in enumerate((10, 10, 8, 6) if not k else (10, 10, 8, 6, 6, 4)): g.r("o" if i % 2 else "y", 12 - w // 2, 17 - i, w, 1)

def garden(g, k):
    t = 1 if k else 0
    g.r("e", 11, 6, 2, 9)
    g.art(3 + t, 3, ".ee.... eggee.. eggggee .eegggg ...eeee").art(13 + t, 1, "....ee. ..eegge eegggge ggggge. eeee...")
    g.art(5 + t, 9, "eee... egggee .eeeee").r("p", 10 + t, 1, 3, 3).r("y", 11 + t, 2)
    g.r("c", 7, 13, 10, 1).r("z", 6, 14, 12, 7).r("z", 8, 21, 8, 1).r("c", 6, 17, 12, 1).r("b", 7, 18, 10, 3).r("w", 14 if k else 8, 15, 1, 5).r("e", 11, 14, 1, 5)

def secret(g, k):
    if k:
        g.r("u", 3, 2, 18, 5).r("t", 4, 3, 16, 3).r("k", 3, 7, 18, 6).r("g", 6, 8, 12, 5).r("k", 8, 9, 3, 2).r("k", 13, 9, 3, 2).r("w", 8, 9).r("w", 13, 9)
        g.r("g", 8, 6, 1, 2).r("g", 15, 6, 1, 2)
    else:
        g.r("u", 3, 6, 18, 7).r("t", 4, 7, 16, 5).r("o", 5, 7, 14, 1)
    g.r("u", 2, 13, 20, 10).r("t", 3, 14, 18, 8).r("u", 3, 18, 18, 1).r("y", 6, 13, 2, 10).r("y", 16, 13, 2, 10).r("y", 10, 12, 4, 5).r("k", 11, 14, 2, 2)

ICONS = [repair, pc, network, privacy, server, retro, ai, coding, web, printer, garden, secret]

def scene():
    """An old TV and a game console: broken until START A JOB zaps it."""
    def layer(fn):
        g = Grid(); fn(g); return paths(g.px)
    def set_(g):
        g.r("m", 24, 2, 1, 1).r("m", 25, 3).r("m", 26, 4).r("m", 27, 5, 1, 3).r("m", 37, 1).r("m", 36, 2).r("m", 35, 3).r("m", 34, 4).r("m", 33, 5, 1, 3)
        g.r("d", 24, 1, 1, 1).r("d", 38, 0, 1, 1)
        g.r("n", 11, 8, 42, 30).r("m", 10, 9, 42, 28).r("v", 11, 9, 40, 1).r("k", 13, 12, 29, 22).r("n", 44, 12, 6, 22)
        g.r("d", 45, 14, 4, 4).r("k", 47, 14, 1, 2).r("d", 45, 20, 4, 4).r("k", 45, 22, 2, 1)
        for y in (27, 29, 31): g.r("k", 45, y, 4, 1)
        g.r("n", 15, 37, 5, 3).r("n", 42, 37, 5, 3)
        g.r("u", 2, 40, 60, 3).r("t", 2, 40, 60, 1).r("u", 5, 43, 3, 12).r("u", 56, 43, 3, 12).r("u", 5, 53, 54, 1)
        g.r("d", 15, 47, 27, 6).r("m", 15, 51, 27, 2).r("k", 18, 48, 11, 1).r("k", 33, 48, 2, 2).r("k", 37, 48, 2, 2)      # console on the shelf
        g.r("n", 42, 50, 6, 1).r("n", 47, 50, 1, 3).r("p", 46, 52, 8, 2).r("w", 47, 52).r("y", 52, 52)
    def sad(g):
        g.art(19, 16, "p...p .p.p. ..p.. .p.p. p...p").art(31, 16, "p...p .p.p. ..p.. .p.p. p...p")
        g.r("p", 23, 26, 9, 1).r("p", 21, 27, 2, 2).r("p", 32, 27, 2, 2).r("p", 40, 48, 1, 1)
    def crack(g): g.art(34, 12, "w....... .w...... .ww..... w..w.... ....ww.. .....w.. ....w.ww")
    def happy(g):
        g.r("z", 13, 12, 29, 22).r("c", 13, 12, 29, 1).r("w", 20, 16, 4, 6).r("w", 31, 16, 4, 6).r("k", 22, 18, 2, 3).r("k", 33, 18, 2, 3)
        g.r("w", 20, 25, 2, 2).r("w", 33, 25, 2, 2).r("w", 22, 27, 11, 2).r("p", 25, 28, 5, 1).r("g", 40, 48, 1, 1)
    def bolt(g): g.art(24, -8, "......yyyy .....yyyy. .....yyyy. ....yyyy.. ....yyyy.. ...yyyyyyy ...yyyyyy. ......yyy. .....yyy.. .....yy... ....yy.... ....yy.... ...yy..... ...y......")
    def stars_(g):
        for x, y, c in ((5, 12, "y"), (57, 8, "p"), (58, 30, "c"), (4, 30, "g"), (18, 3, "c"), (46, 3, "y")): g.r(c, x - 1, y, 3, 1).r(c, x, y - 1, 1, 3)
    puff = "".join(f'<rect class="puff" x="{x}" y="{y}" width="{w}" height="{w}" fill="{PAL[c]}"/>' for x, y, w, c in ((19, 44, 3, "d"), (23, 43, 2, "m"), (27, 44, 3, "m"), (21, 42, 2, "d")))
    smoke = "".join(f'<rect class="puff" x="{x}" y="{y}" width="{w}" height="{w}" fill="{PAL[c]}"/>' for x, y, w, c in ((45, 5, 3, "d"), (48, 3, 2, "m"), (43, 3, 2, "m"), (46, 0, 3, "d")))
    return ('<svg class="tv" id="tv" viewBox="0 -9 64 65" shape-rendering="crispEdges" role="img" aria-label="An old TV with a sad face, wired to a smoking game console">'
            f'<path fill="{PAL["n"]}" opacity=".5" d="M0 55h64v1H0z"/>{layer(set_)}'
            f'<g class="sad"><g class="face">{layer(sad)}</g><rect class="static" x="13" y="13" width="29" height="2" fill="{PAL["m"]}"/>{layer(crack)}{puff}{smoke}</g>'
            f'<g class="happy"><g class="lit">{layer(happy)}</g><g class="spark">{layer(stars_)}</g></g><g class="bolt">{layer(bolt)}</g></svg>')

if __name__ == "__main__":
    h = '<body style="background:#1B1040;margin:10px">' + "".join(f'<span style="display:inline-block;width:150px;margin:6px">{two_frame(f)}</span>' for f in ICONS)
    two = h.replace('class="f2"', 'style="display:none"') + "<br>" + h.replace('class="f1"', 'style="display:none"')
    s = scene(); two += f'<br><div style="display:flex;gap:30px"><div style="width:420px">{s.replace(chr(34)+"happy"+chr(34), chr(34)+"x"+chr(34)+" style=display:none").replace(chr(34)+"bolt"+chr(34), chr(34)+"x"+chr(34)+" style=display:none")}</div><div style="width:420px">{s.replace("class="+chr(34)+"sad"+chr(34), "style=display:none")}</div></div>'
    open("/tmp/sprites.html", "w").write(two)
