#!/usr/bin/env python3
"""Builds the It's Broke site.

    python3 src/build.py            the real site, into dist/
    python3 src/build.py --draft    a preview copy: every page marked noindex, no sitemap or robots file
    python3 src/build.py --analysis the real site with nothing minified, into analysis/, for reading and auditing. Never publish it.

Reads src/content (tips, guides), src/templates (home, pricing, privacy), src/css and src/js, and
writes plain static files. Needs `pip install segno` for the QR codes. If terser is installed
(`npm i terser`), the scripts are minified; otherwise they are copied as they are.
"""
import os, re, sys, html, json, shutil, hashlib, base64, subprocess
import segno
sys.dont_write_bytecode = True
import sprites

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SRC)
DRAFT = "--draft" in sys.argv
ANALYSIS = "--analysis" in sys.argv
assert not (DRAFT and ANALYSIS), "pick one: --draft or --analysis"
OUT = os.path.join(ROOT, "analysis" if ANALYSIS else "dist")
# The café page shows what another project of the owner's is working on. Publishing it is the owner's call: it stays
# closed unless CAFE_OPEN is set to True here, or --cafe is passed with --draft or --analysis to look at it in a preview
# (never in a build that could be published). Closed means no page, no menu
# link, no door on the front page and no sitemap line. page.html and cafe.css in src/cafe/ belong to this site. The rest is
# made by that project's build and is never edited here; it does not need to be in the folder while the café is closed.
CAFE_OPEN = False
CAFE_PARTS = ("three.min.js", "scene.js", "app.js", "data.json")
if "--cafe" in sys.argv and not (DRAFT or ANALYSIS or CAFE_OPEN):
    sys.exit("--cafe only works with --draft or --analysis, for a look at a preview. To open the café on the real site, set CAFE_OPEN = True in src/build.py.")
CAFE = CAFE_OPEN or "--cafe" in sys.argv
if CAFE:
    missing = [n for n in CAFE_PARTS if not os.path.exists(os.path.join(SRC, "cafe", n))]
    if missing: sys.exit("The café is switched on, but these parts from the other project's build are missing from src/cafe/: " + ", ".join(missing))
EMAIL_QR = "mailto:" + chr(64).join(("help", "itsbroke.wtf")) + "?subject=It%27s%20broke"
TIP_JAR = "https://buymeacoffee.com/subpar"

def read(*p): return open(os.path.join(SRC, *p), encoding="utf-8").read()
def write(path, text):
    assert not path.endswith(".html") or len(re.findall(r"<h1[\s>]", text)) == 1, path + ": a page has exactly one h1"
    full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf-8").write(text)

# ---------- assets: one stylesheet and one script per kind of page ----------
shutil.rmtree(OUT, ignore_errors=True)
shutil.copytree(os.path.join(SRC, "static"), OUT)
os.makedirs(os.path.join(OUT, "assets"), exist_ok=True)
shutil.move(os.path.join(OUT, "fonts"), os.path.join(OUT, "assets", "fonts"))

def min_css(s):
    if ANALYSIS: return s
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    return "".join(line.strip() for line in s.splitlines()) + "\n"
def min_js(s):
    if ANALYSIS: return s
    terser = os.path.join(ROOT, "node_modules", ".bin", "terser")
    if not os.path.exists(terser): return s
    return subprocess.run([terser, "--compress", "--mangle"], input=s, capture_output=True, text=True, check=True).stdout + "\n"
VER = {}
def asset(name, text):
    write("assets/" + name, text)
    VER[name] = hashlib.sha256(text.encode()).hexdigest()[:8]
asset("home.css", min_css(read("css", "base.css") + read("css", "home.css") + read("css", "phone.css")))
asset("site.css", min_css(read("css", "base.css") + read("css", "site.css") + read("css", "phone.css")))
asset("site.js", min_js(read("js", "base.js")))     # every page
asset("home.js", min_js(read("js", "home.js")))     # the home page only, loaded after site.js

# ---------- the pieces every page shares ----------
# The one inline script; the policy below allows it by its hash. It sits straight after the stylesheet link on every page, and that
# placing matters: a script waits for the stylesheet above it, so the page's content can't arrive before its styles. When it did,
# the browser sometimes missed the @view-transition rule in base.css and dropped the TV effect on the way to or from the cafe.
BOOT = 'document.documentElement.className="js"'
def csp():
    script = "script-src 'self'" + ("" if DRAFT or ANALYSIS else " https://static.cloudflareinsights.com/beacon.min.js") + " 'sha256-" + base64.b64encode(hashlib.sha256(BOOT.encode()).digest()).decode() + "'"
    rules = ["default-src 'none'", script, "style-src 'self'", "img-src 'self' data:", "font-src 'self'",
             "connect-src 'self'" + ("" if DRAFT or ANALYSIS else " https://cloudflareinsights.com"), "manifest-src 'self'", "base-uri 'none'", "form-action 'none'"]
    return '<meta http-equiv="Content-Security-Policy" content="' + "; ".join(rules) + '">\n<meta name="referrer" content="strict-origin-when-cross-origin">'
# Cloudflare Web Analytics counts visits, without cookies. It sits outside .wrap, so page changes leave it alone. Previews don't count.
COUNTER = "" if DRAFT or ANALYSIS else """<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "d98b56c05d624a4f92a9ae5f01d54587"}'></script><!-- End Cloudflare Web Analytics -->
"""
def assets(root, kind):
    return (f'<link rel="preload" href="{root}assets/fonts/vt323.woff2" as="font" type="font/woff2" crossorigin>\n'
            f'<link rel="preload" href="{root}assets/fonts/press-start-2p.woff2" as="font" type="font/woff2" crossorigin>\n'
            f'<link rel="stylesheet" href="{root}assets/{kind}.css?v={VER[kind + ".css"]}">\n'
            f'<script>{BOOT}</script>\n'
            f'<script src="{root}assets/site.js?v={VER["site.js"]}" defer></script>'
            + (f'\n<script src="{root}assets/home.js?v={VER["home.js"]}" defer></script>' if kind == "home" else ""))
def cafe_link(root): return f'<a href="{root}cafe/">CAFE</a>' if CAFE else ""
def life(root): return f'<img class="life" src="{root}favicon.svg?v=2" alt="" width="16" height="16">'
NOINDEX = '<meta name="robots" content="noindex">\n'
SND = '<button type="button" id="snd" aria-pressed="false" hidden><canvas id="eq" width="20" height="12" aria-hidden="true"></canvas><span id="snd-label">MUSIC: OFF</span></button>'
TOTOP = '<a class="totop" href="#top"><svg viewBox="0 0 7 7" width="14" height="14" aria-hidden="true"><path d="M3 0h1v1h1v1h1v1h1v1H5v3H2V4H0V3h1V2h1V1h1z"/></svg>BACK TO TOP</a>'
def footer(root):
    return f"""<footer class="foot">
  <div class="footrow">
    <nav aria-label="Legal"><a href="{root}privacy/">Privacy Policy</a><a href="{root}terms/">Terms of Service</a></nav>
    {TOTOP}
  </div>
  <p>{life(root)}&copy; 2026 Hooked &amp; Loaded LLC. All rights reserved. It&rsquo;s Broke is a service of Hooked &amp; Loaded LLC, North Dakota.</p>
</footer>"""
SITE = "https://itsbroke.wtf/"
UPDATED = "2026-12-30"      # goes in the sitemap and the guides' data: change it when the words change
def ld(data): return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>\n"
def share(path, title, desc, about):
    """The page's one true address, what a shared link shows, and the same facts in the form search engines read."""
    url = SITE + path; e = html.escape
    out = (f'<link rel="canonical" href="{url}">\n<meta property="og:type" content="{"article" if about else "website"}">\n<meta property="og:site_name" content="It\'s Broke">\n'
           f'<meta property="og:title" content="{e(title)}">\n<meta property="og:description" content="{e(desc)}">\n<meta property="og:url" content="{url}">\n'
           f'<meta property="og:image" content="{SITE}og.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
           f'<meta property="og:image:alt" content="It\'s Broke: game over for broken tech.">\n<meta name="twitter:card" content="summary_large_image">\n')
    trail = [("It's Broke", SITE)] + ([("Guides", SITE + "guides/")] if about else []) + [(title, url)]
    graph = [{"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(trail)]}]
    if about:
        org = {"@type": "Organization", "@id": SITE + "#business", "name": "It's Broke", "url": SITE, "logo": SITE + "icon-512.png"}
        graph.append({"@type": "TechArticle", "headline": title, "description": desc, "articleSection": about, "dateModified": UPDATED, "inLanguage": "en-US",
                      "mainEntityOfPage": url, "image": SITE + "og.png", "author": org, "publisher": org})
    return out + ld({"@context": "https://schema.org", "@graph": graph})
def page(root, title, desc, body, noindex=False, path="", about=""):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
{csp()}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)} | It's Broke</title>
<meta name="description" content="{html.escape(desc)}">
{NOINDEX if (noindex or DRAFT) else ""}{share(path, title, desc, about) if path else ""}<link rel="icon" href="{root}favicon.ico?v=2" sizes="any">
<link rel="icon" href="{root}favicon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="{root}apple-touch-icon.png?v=2">
<link rel="manifest" href="{root}site.webmanifest">
<meta name="theme-color" content="#140B2E">
{assets(root, "site")}
</head>
<body>
<div class="wrap">
<header class="hud" id="top">
  <a class="mark" href="{root}">ITSBROKE.WTF</a>
  <nav aria-label="Site"><a href="{root}#how">HOW TO PLAY</a><a href="{root}#quests">QUESTS</a><a href="{root}tips/">TIPS</a><a href="{root}guides/">GUIDES</a>{cafe_link(root)}<a href="{root}#continue">CONTINUE</a>{SND}</nav>
</header>
<main>
{body}
</main>
{footer(root)}
</div>
{COUNTER}</body>
</html>
"""

def typo(s):
    out = []; open_q = True
    for ch in s:
        if ch == '"': out.append("\u201c" if open_q else "\u201d"); open_q = not open_q
        elif ch == "'": out.append("\u2019")
        else: out.append(ch)
    return html.escape("".join(out), quote=False)

# ---------- all 1,000 tips, grouped ----------
tips = [l.strip() for l in read("content", "tips.txt").splitlines() if l.strip()]
marks = [
    ("THE FIRST HUNDRED", tips[0]),
    ("PHONES + TABLETS", "Your phone is water-resistant, like a paper towel is."),
    ("COMPUTERS + LAPTOPS", "A PC that won't turn on: check the switch on the back first."),
    ("WI-FI, TVS + SMART HOMES", "The router goes in the middle of the house, not the basement corner."),
    ("SCAMS + PASSWORDS", "The IRS doesn't text. Or take gift cards."),
    ("CONSOLES, RETRO + MINECRAFT", "A console standing on end needs its stand. Not optional."),
    ("BACKUPS, EMAIL, PRINTERS + CABLES", "Three copies, two kinds of storage, one not in your house."),
    ("3D PRINTING", "Level the print bed. Then level it again. Then accept it."),
    ("AI", "AI makes things up with a straight face. Check what matters."),
    ("GLASS + PLANTS", "Glass doesn't forgive rushing. Neither do batteries."),
    ("SHOP WISDOM", "\"It just stopped\" is step two. I need step one."),
    ("ODDS + ENDS", "The TV isn't broken. Someone sat on the remote."),
]
starts = [(tips.index(first), name) for name, first in marks]
assert starts == sorted(starts)
body = ['<section><h1>1,000 PRO TIPS</h1><p class="lede">Every tip from the home page in one place, sorted by what broke. All free. The ones that sound like jokes are still true.</p></section>']
for k, (start, name) in enumerate(starts):
    end = starts[k + 1][0] if k + 1 < len(starts) else len(tips)
    items = "\n".join(f"    <li>{typo(t)}</li>" for t in tips[start:end])
    body.append(f'<section>\n  <h2>{html.escape(name)}</h2>\n  <ul class="tiplist">\n{items}\n  </ul>\n</section>')
body.append('<section class="continue"><div class="say"><h2>CONTINUE? <span class="count" aria-hidden="true">9</span></h2><p>Still broke? Tell me what it&rsquo;s doing.</p><a class="go" href="../#continue">START A JOB</a></div></section>')
write("tips/index.html", page("../", "1,000 pro tips for phones, PCs and Wi-Fi",
      "A thousand short, blunt tech tips: wet phones, slow PCs, Wi-Fi dead zones, scams, consoles, backups, 3D printing and more.", "\n".join(body), path="tips/"))


# ---------- pricing + privacy ----------
for name in ("pricing", "privacy"):
    t = read("templates", name + ".html")
    meta = dict(re.findall(r"<!-- (\w+): (.*?) -->\n", t))
    write(name + "/index.html", page("../", meta["title"], html.unescape(meta["description"]), re.sub(r"<!-- \w+: .*? -->\n", "", t).strip(), noindex=meta["noindex"] == "yes", path=name + "/"))

# ---------- guides ----------
GUIDE_ROOT = "../"      # where guide links point from the page being written
# guides.txt is always live. Each file in batches/ stays out of the real site until its name is in released.txt.
# The public copy of src/ holds released batches only, so with none released it has no batches folder (see release.py).
BATCH_DIR = os.path.join(SRC, "content", "batches")
BATCHES = sorted(f[:-4] for f in os.listdir(BATCH_DIR) if f.endswith(".txt")) if os.path.isdir(BATCH_DIR) else []
RELEASED = [ln.strip() for ln in read("content", "released.txt").splitlines() if ln.strip() and not ln.startswith("#")]
assert set(RELEASED) <= set(BATCHES), "released.txt names a batch that doesn't exist: %s" % (set(RELEASED) - set(BATCHES))
LIVE = BATCHES if DRAFT or ANALYSIS else [b for b in BATCHES if b in RELEASED]
def slugs_in(*p): return set(re.findall(r"^@ ([a-z0-9-]+) \|", read("content", *p), re.M))
GUIDE_SLUGS = slugs_in("guides.txt").union(*[slugs_in("batches", b + ".txt") for b in LIVE])
HELD = set().union(*[slugs_in("batches", b + ".txt") for b in BATCHES]) - GUIDE_SLUGS
PLANNED = set(read("content", "planned.txt").split()) - GUIDE_SLUGS      # guides other guides may already point to
POINTER = re.compile(r"(See|Read|More|For|How|Here|Follow|Start|Step|The|That's|There are)\b")
def unlink(ln):
    """Take out links to guides that aren't on the site yet. A sentence that only points to one goes too; otherwise its words stay."""
    if ln.startswith(("| ", "> ")) or "[[" not in ln: return ln
    out = []
    for sen in re.split(r"(?<=[.?!]) (?=[A-Z\[\"])", ln):
        gone = [m for m in re.finditer(r"\[\[([a-z0-9-]+)\|([^\]]+)\]\]", sen) if m[1] in HELD | PLANNED]
        bare = re.sub(r"^(- |\d+\. )", "", sen)
        if gone and (bare.startswith("[[") or (POINTER.match(bare) and len(re.sub(r"\[\[[^\]]+\]\]", "", bare).split()) < 9)):
            mark = re.match(r"(- |\d+\. )", sen)
            if mark: out.append(mark[1].strip())
            continue
        for m in gone: sen = sen.replace(m[0], m[2])
        out.append(sen)
    ln = " ".join(out)
    return "" if re.fullmatch(r"(-|\d+\.)?", ln) else ln
def inline(s):
    """Curly quotes for prose, raw text inside `code`, and [[slug|text]] links to other guides."""
    out = []
    for i, seg in enumerate(s.split("`")):
        if i % 2: out.append("<code>" + html.escape(seg, quote=False) + "</code>")
        else:
            parts = re.split(r"\[\[([^|\]]+)\|([^\]]+)\]\]", seg)
            for j in range(0, len(parts), 3):
                out.append(typo(parts[j]))
                if j + 2 >= len(parts): continue
                to, text = parts[j + 1], typo(parts[j + 2])
                if to.startswith("https://"): out.append(f'<a href="{to}" target="_blank" rel="noopener">{text}</a>')
                else:
                    assert to in GUIDE_SLUGS, to
                    out.append(f'<a href="{GUIDE_ROOT}{to}/">{text}</a>')
    return "".join(out)
OSN = {"win": ("windows", "WINDOWS"), "mac": ("mac", "MAC"), "linux": ("linux", "LINUX")}
def blocks_html(lines):
    out, lst = [], None
    def close():
        nonlocal lst
        if lst: out.append(f"<{lst[0]}{lst[2]}>\n" + "\n".join(f"  <li>{x}</li>" for x in lst[1]) + f"\n</{lst[0]}>")
        lst = None
    code, box = [], ""      # "| " is code and scrolls sideways if it has to. "> " is words to copy, and wraps.
    for ln in list(lines) + [None]:
        mark = ln[:2] if ln is not None and ln[:2] in ("| ", "> ") else ""
        if code and mark != box: close(); out.append(('<pre tabindex="0">' if box == "| " else '<pre class="words">') + "<code>" + "\n".join(code) + "</code></pre>"); code = []
        if mark: box = mark; code.append(html.escape(ln[2:].rstrip(), quote=False)); continue
        if ln is None: break
        m = re.match(r"(\d+)\. (.*)", ln)
        if ln.startswith("- ") or m:
            kind = "ul" if ln.startswith("- ") else "ol"
            if not lst or lst[0] != kind: close(); lst = (kind, [], f' start="{m.group(1)}"' if m and m.group(1) != "1" else "")
            lst[1].append(inline(ln[2:] if kind == "ul" else m.group(2)))
        else:
            close(); out.append(f"<p>{inline(ln)}</p>")
    close()
    return "\n".join(out)
def parse_guides(path):
    guides, cur = [], None
    for raw in open(path, encoding="utf-8"):
        ln = unlink(raw.rstrip("\n") if raw.startswith(("| ", "> ")) else raw.strip())      # "| " and "> " start a box: keep the indent
        if not ln: continue
        if ln.startswith("@ "):
            slug, cat, title, desc = [x.strip() for x in ln[2:].split(" | ")]
            cur = {"slug": slug, "cat": cat, "title": title, "desc": desc, "parts": [["", []]], "os": None, "mode": None}
            guides.append(cur)
        elif ln in ("[win]", "[mac]", "[linux]"):
            if cur["os"] is None:
                cur["os"] = {}; cur["parts"].append(["__os__", []])
            cur["mode"] = ln[1:-1]; cur["os"][cur["mode"]] = []
        elif ln == "[end]": cur["mode"] = None      # what follows, up to the next heading, is for every system: it goes under the three
        elif cur["mode"]: cur["os"][cur["mode"]].append(ln)
        elif ln.startswith("# "): cur["parts"].append([ln[2:], []])
        else: cur["parts"][-1][1].append(ln)
    return guides
def plain(h): return " ".join(re.sub(r"<[^>]+>", "", h).split())
def sentence(t):
    s = re.sub(r"(^|[.?!] )([a-z])", lambda m: m.group(1) + m.group(2).upper(), t.lower())
    for a, b in (("steam", "Steam"), ("wi-fi", "Wi-Fi"), ("vpn", "VPN"), (" i ", " I "), ("windows", "Windows"), ("minecraft", "Minecraft"), ("dakota", "Dakota"), ("3d", "3D")): s = s.replace(a, b)
    s = re.sub(r"\b(ai|tvs?|pc|crt|usb|pdfs?|dns|ssd|ram|seo|vlc|abs and asa|bcc|cc|id|ebook)\b", lambda m: m.group(1).upper().replace("TVS", "TVs").replace("PDFS", "PDFs").replace("ABS AND ASA", "ABS and ASA").replace("EBOOK", "ebook"), s, flags=re.I)
    for n in ("Mac", "Linux", "Gmail", "Outlook", "iPhone", "Android", "Bluetooth", "Xbox", "PlayStation", "Nintendo Switch", "Discord", "RetroArch", "Twitch", "YouTube", "Google", "Facebook", "Apple", "Microsoft",
              "Thunderbird", "GitHub", "Python", "PowerToys", "LibreOffice", "English", "Word, Excel and PowerPoint", "Steam Deck", "Amazon", "Alexa", "NVIDIA"):
        s = re.sub(rf"\b{n}\b", n, s, flags=re.I)
    s = s.replace("bluetooth", "Bluetooth")
    return s
GUIDES = parse_guides(os.path.join(SRC, "content", "guides.txt")) + [g for b in LIVE for g in parse_guides(os.path.join(SRC, "content", "batches", b + ".txt"))]
for g in GUIDES:      # a heading whose only line pointed to an unreleased guide has nothing left to say
    g["parts"] = g["parts"][:1] + [x for x in g["parts"][1:] if x[0] == "__os__" or x[1]]
CATS = [("SET IT UP", "set-up", "Getting software and gear working properly the first time."),
        ("USEFUL PC TOOLS", "tools", "What to install, what's already there and what to skip."),
        ("PRIVACY", "privacy", "Who's watching, and the switches that make them stop."),
        ("EMAIL", "email", "Less junk, fewer fakes."),
        ("SECURITY", "security", "Keeping accounts and files yours."),
        ("HOW-TO", "how-to", "Everyday things nobody ever shows you."),
        ("FIX + DECIDE", "fix", "When something's already gone wrong."),
        ("GAMES", "games", "Less lag, better pictures, fewer creepers in the living room."),
        ("MAKE + GROW", "make", "Plastic, plants and things without a login."),
        ("WEB, CODE + AI", "code", "Make the computer do some of the work.")]
assert {g["cat"] for g in GUIDES} == {c[0] for c in CATS}, {g["cat"] for g in GUIDES}
assert len({g["slug"] for g in GUIDES}) == len(GUIDES)
CHECKED = "UPDATED DECEMBER 2026"
for gd in GUIDES:
    assert gd["os"] is None or set(gd["os"]) == {"win", "mac", "linux"}, gd["slug"]
    catslug = dict((c[0], c[1]) for c in CATS)[gd["cat"]]
    out = [f'<section><p class="meta"><a href="../#{catslug}">{html.escape(gd["cat"])}</a><span>{CHECKED}</span></p><h1>{html.escape(gd["title"])}</h1>']
    intro = blocks_html(gd["parts"][0][1])
    out.append(intro)
    if gd["os"]: out.append('<p class="jump"><span>Jump to your system:</span> <a href="#windows">WINDOWS</a> <a href="#mac">MAC</a> <a href="#linux">LINUX</a></p>')
    out.append("</section>")
    words = len(re.sub(r"<[^>]+>", " ", intro).split())
    for head, lines in gd["parts"][1:]:
        if head == "__os__":
            out.append('<section>\n<h2>ON YOUR SYSTEM</h2>\n<div class="os">')
            for k in ("win", "mac", "linux"):
                b = blocks_html(gd["os"][k]); words += len(re.sub(r"<[^>]+>", " ", b).split())
                out.append(f'<div id="{OSN[k][0]}">\n<h3>{OSN[k][1]}</h3>\n{b}\n</div>')
            out.append("</div>")
            if lines: b = blocks_html(lines); words += len(re.sub(r"<[^>]+>", " ", b).split()); out.append(b)
            out.append("</section>")
        else:
            b = blocks_html(lines); words += len(re.sub(r"<[^>]+>", " ", b).split())
            out.append(f"<section>\n<h2>{html.escape(head)}</h2>\n{b}\n</section>")
    kin = [x for x in GUIDES if x["cat"] == gd["cat"]]; at = kin.index(gd); kin = (kin[at + 1:] + kin[:at])[:4 if len(kin) > 4 else 2]
    said = " ".join(ln for _, ls in gd["parts"] for ln in ls)
    kin = [x for x in kin if f'[[{x["slug"]}|' not in said]
    if kin:
        cards = "\n".join(f'  <li><a href="../{x["slug"]}/">{html.escape(x["title"])}</a><p>{typo(x["desc"])}</p></li>' for x in kin)
        out.append(f'<section>\n<h2>MORE IN {html.escape(gd["cat"])}</h2>\n<ul class="cards">\n{cards}\n</ul>\n</section>')
    out.append('<section class="continue"><div class="say"><h2>CONTINUE? <span class="count" aria-hidden="true">9</span></h2><p>Rather hand it off? That&rsquo;s what I&rsquo;m here for.</p><a class="go" href="../../#continue">START A JOB</a></div></section>')
    gd["words"] = words
    # nothing written in a guide may go missing on the way to its page
    seen = plain("\n".join(out))
    for ln in [x for _, ls in gd["parts"] for x in ls] + [x for ls in (gd["os"] or {}).values() for x in ls]:
        want = plain(html.escape(ln[2:], quote=False) if ln[:2] in ("| ", "> ") else inline(re.sub(r"^(- |\d+\. )", "", ln)))
        assert want in seen, f'{gd["slug"]}: this line never made it to the page: {ln}'
    write(f'guides/{gd["slug"]}/index.html', page("../../", sentence(gd["title"]), gd["desc"], "\n".join(out), path=f'guides/{gd["slug"]}/', about=sentence(gd["cat"])))
G = [(gd["slug"],) for gd in GUIDES]
idx = ['<section><h1>GUIDES</h1><p class="lede">Plain-language how-tos for Windows, Mac and Linux. No sign-up and no fluff.</p>\n<nav class="cats" aria-label="Guide categories">'
       + "".join(f'<a href="#{slug}">{html.escape(name)}<span>{sum(1 for gd in GUIDES if gd["cat"] == name)}</span></a>' for name, slug, _ in CATS) + "</nav></section>"]
for name, slug, blurb in CATS:
    cards = "\n".join(f'  <li><a href="{gd["slug"]}/">{html.escape(gd["title"])}</a><p>{typo(gd["desc"])}</p></li>' for gd in GUIDES if gd["cat"] == name)
    idx.append(f'<section id="{slug}">\n<h2>{html.escape(name)}</h2>\n<p>{typo(blurb)}</p>\n<ul class="cards">\n{cards}\n</ul>\n</section>')
write("guides/index.html", page("../", "Tech guides for Windows, Mac and Linux",
      "Free how-to guides for slow computers, printers, phones, scams, backups, games, 3D printing and more, with Windows, Mac and Linux steps.", "\n".join(idx), path="guides/"))
print(len(GUIDES), "guides,", sum(g["words"] for g in GUIDES), "words. Held back:", len(HELD), "in", [b for b in BATCHES if b not in LIVE])

# ---------- home ----------
raw = ["".join(("\u201c" if (i % 2 == 1) else "\u201d") + seg if i else seg for i, seg in enumerate(t.split('"'))).replace("'", "\u2019") for t in tips]
asset("tips.txt", "\n".join(raw) + "\n")
qr = segno.make(EMAIL_QR, error="m", micro=False)
qr_svg = qr.svg_inline(dark="#0B0620", light=None, border=4, omitsize=True).replace("<svg ", '<svg role="img" aria-label="QR code that starts an email to me" shape-rendering="crispEdges" ', 1)
def cup_svg(url):
    q=segno.make(url,error='q',micro=False)
    m=[list(r) for r in q.matrix]; n=len(m)
    bx,by=6,15; ox,oy=bx+4,by+4
    d=[]
    for y,row in enumerate(m):
        x=0
        while x<n:
            if row[x]:
                x0=x
                while x<n and row[x]: x+=1
                d.append(f"M{ox+x0} {oy+y}h{x-x0}v1h-{x-x0}z")
            else: x+=1
    body=lambda dx,dy:f"{bx+dx},{by+dy} {bx+37+dx},{by+dy} {bx+37+dx},{by+35+dy} {bx+35+dx},{by+37+dy} {bx+2+dx},{by+37+dy} {bx+dx},{by+35+dy}"
    handle=lambda dx,dy:f'<rect x="{bx+37+dx}" y="{by+8+dy}" width="9" height="4"/><rect x="{bx+42+dx}" y="{by+8+dy}" width="4" height="20"/><rect x="{bx+37+dx}" y="{by+24+dy}" width="9" height="4"/>'
    steam="".join(f'<rect x="{x+dx}" y="{y}" width="2" height="2"/>' for x in (14,24,34) for dx,y in ((0,9),(2,6),(0,3)))
    return (f'<svg role="img" aria-label="Coffee cup with a QR code that opens buymeacoffee.com/subpar" shape-rendering="crispEdges" viewBox="0 0 56 60">'
        f'<g fill="#D6257F"><polygon points="{body(2,2)}"/>{handle(2,2)}<rect x="3" y="55" width="47" height="3"/></g>'
        f'<g class="steam" fill="#C9BFEA">{steam}</g>'
        f'<g fill="#FFF6E0"><polygon points="{body(0,0)}"/>{handle(0,0)}</g>'
        f'<rect x="{bx-1}" y="{by-2}" width="39" height="2" fill="#FFFFFF"/>'
        f'<rect x="1" y="53" width="47" height="3" fill="#E9D9B4"/>'
        f'<path fill="#2B1608" d="{"".join(d)}"/></svg>'), q
cup, _ = cup_svg(TIP_JAR)
GUIDE_ROOT = "guides/"
quests = []
for chunk in re.split(r"^@ ", read("content", "quests.txt"), flags=re.M)[1:]:
    lines = [l for l in (unlink(l.strip()) for l in chunk.splitlines()) if l]
    name, exe, short = [x.strip() for x in lines[0].split(" | ")]
    blocks = []
    for ln in lines[1:]:
        if ln.startswith("# "): blocks.append([ln[2:], []])
        else: blocks[-1][1].append(ln)
    i = len(quests)
    body = "\n".join(f'          <section class="blk"><h4>{html.escape(head)}</h4>\n{blocks_html(ls)}\n          </section>' for head, ls in blocks)
    quests.append(f'    <li>\n      <div class="tile"><span class="screen">{sprites.two_frame(sprites.ICONS[i])}</span><h3><button type="button" class="q" aria-expanded="false" aria-controls="q{i}">{html.escape(name)}</button></h3><p>{typo(short)}</p></div>\n'
                  f'      <div class="more" id="q{i}">\n        <p class="path" aria-hidden="true">C:\\QUESTS\\{exe}.EXE</p>\n        <div class="cols">\n{body}\n        </div>\n      </div></li>')
# The last tile is a puzzle. secret.json holds only scrambled text: see secret.mjs.
lock = json.loads(read("content", "secret.json"))
quests.append(f"""    <li class="secret">
      <div class="tile"><span class="screen">{sprites.two_frame(sprites.secret)}</span><h3><button type="button" class="q" aria-expanded="false" aria-controls="q11">SECRET LEVEL</button></h3><p>Crack the code. Open the chest.</p></div>
      <div class="more" id="q11" data-salt="{lock['salt']}" data-iv="{lock['iv']}" data-prize="{lock['prize']}">
        <p class="path" aria-hidden="true">C:\\QUESTS\\SECRET.EXE</p>
        <div class="vault" id="vault">
          <h4>MESSAGE INTERCEPTED</h4>
          <p>Every letter has been pushed the same number of places down the alphabet. Turn the wheel until it reads like English. Then answer the riddle.</p>
          <p class="cipher" id="cipher">{html.escape(lock['text'])}</p>
          <div class="wheel" id="wheel" hidden><button type="button" id="turn-back" aria-label="Turn the wheel back one letter">&lt;</button><output id="turned">SHIFT 0</output><button type="button" id="turn-on" aria-label="Turn the wheel forward one letter">&gt;</button></div>
          <div class="guess" id="guess" hidden><label for="answer">YOUR ANSWER</label><input id="answer" type="text" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" id="unlock">OPEN CHEST</button></div>
          <button type="button" id="ask" hidden>ASK THE ALIEN</button>
          <p class="verdict" id="verdict" role="status"></p>
        </div>
      </div></li>""")
offers = re.findall(r"^@ (.+?) \| .+? \| (.+)$", read("content", "quests.txt"), re.M)
home_ld = ld({"@context": "https://schema.org", "@graph": [
    {"@type": "ProfessionalService", "@id": SITE + "#business", "name": "It's Broke", "legalName": "Hooked & Loaded LLC", "url": SITE,
     "logo": SITE + "icon-512.png", "image": SITE + "og.png",
     "description": "Phone, console and PC repair, custom PC builds, home networks, game servers, websites, small programs and 3D printed parts.",
     "areaServed": {"@type": "AdministrativeArea", "name": "Southeast North Dakota"},
     "hasOfferCatalog": {"@type": "OfferCatalog", "name": "Services", "itemListElement": [{"@type": "Offer", "itemOffered": {"@type": "Service", "name": sentence(n).replace("pcs", "PCs"), "description": d}} for n, d in offers]}},
    {"@type": "WebSite", "@id": SITE + "#website", "url": SITE, "name": "It's Broke", "inLanguage": "en-US", "publisher": {"@id": SITE + "#business"}}]})
assert len(quests) == len(sprites.ICONS) == 12, "the quest grid is laid out for twelve tiles"
GUIDE_ROOT = "../"
CAFE_DOOR = """<section class="box openhouse" id="now-open">
  <h2 class="label">NOW OPEN: THE CAFE</h2>
  <p>Peek inside the workshop. See what I&rsquo;m building right now, and which AI agents are on the job.</p>
  <a class="start" href="cafe/">LOOK INSIDE</a>
</section>"""
h = read("templates", "home.html")
for key, val in (("<!--SIZERS-->", "\n".join(f"      <li>{typo(t)}</li>" for t in sorted(tips, key=len)[-6:])),
                 ("<!--TIP1-->", typo(tips[0])), ("<!--TIP1B-->", typo(tips[0])), ("<!--TOTAL-->", str(len(tips))),
                 ("<!--LD-->", home_ld), ("<!--QUESTS-->", "\n".join(quests)), ("<!--QR-->", qr_svg), ("<!--TV-->", sprites.scene()), ("<!--CUP-->", cup), ("<!--LIFE-->", life("")), ("<!--TOTOP-->", TOTOP),
                 ("<!--CAFE-LINK-->", cafe_link("")), ("<!--CAFE-DOOR-->", CAFE_DOOR if CAFE else ""),
                 ("<!--CSP-->", csp()), ("<!--BOOT-->", NOINDEX.strip() if DRAFT else ""),
                 ("<!--ASSETS-->", assets("", "home").replace('data-src="assets/tips.txt"', ""))):
    assert h.count(key) == 1, key
    h = h.replace(key, val)
h = h.replace('data-src="assets/tips.txt"', f'data-src="assets/tips.txt?v={VER["tips.txt"]}"')
assert " style=" not in h and "<style" not in h, "inline styles would be blocked by the content security policy"
assert h.count("</body>") == 1
h = h.replace("</body>", COUNTER + "</body>")
write("index.html", h)

# ---------- terms + 404 ----------
T = [("USING THIS SITE", ["Read it, share it, link to it. It's free.",
        "The tips and guides are general information. They aren't advice about your particular device, and following them is at your own risk.",
        "If you're not sure, ask before you open something up."]),
     ("REPAIR WORK", ["Every job gets its own quote. The price, the timeline and any warranty are agreed with you before work starts.",
        "This page is not that agreement. It only covers the website."]),
     ("THE TIP JAR", ["Tips through Buy Me a Coffee are voluntary gifts, not payment for work.",
        "They're handled on Buy Me a Coffee's site under its own terms."]),
     ("WHO OWNS WHAT", ["The words, design, artwork and music on this site belong to Hooked & Loaded LLC. Please don't republish them wholesale without asking.",
        "Product and company names mentioned here are trademarks of their owners. It's Broke is independent and isn't affiliated with or endorsed by any of them."]),
     ("LINKS", ["Links that lead to other sites aren't endorsements. Those sites have their own terms and privacy policies."]),
     ("CHANGES", ["If these terms change, the date at the top changes with them. Questions go to the address on the front page."])]
tb = ['<section><h1>TERMS OF SERVICE</h1><p class="lede">Last updated December 30, 2026. The short, plain version of the rules for using this website.</p></section>']
for name, items in T:
    tb.append(f"<section>\n<h2>{name}</h2>\n<ul>\n" + "\n".join(f"  <li>{typo(i)}</li>" for i in items) + "\n</ul>\n</section>")
tb.append('<section>\n<h2>PRIVACY</h2>\n<p>What this site does and doesn&rsquo;t collect is on the <a href="../privacy/">privacy page</a>.</p>\n</section>')
write("terms/index.html", page("../", "Terms of service", "The plain-language rules for using itsbroke.wtf: guides and tips, repair quotes, the tip jar and links.", "\n".join(tb), path="terms/"))
# The 404 page: a large alien "hiding" behind a small houseplant. Mostly met by people poking at addresses that don't exist.
ALIEN = """
....g.........g....
.....g.......g.....
......ggggggg......
....ggggggggggg....
...ggggggggggggg...
..ggggggggggggggg..
..gwwwwgggggwwwwg..
..gwwwwgggggwwwwg..
..gwwwwgggggwwwwg..
..ggggggggggggggg..
...ggggggggggggg...
....ggggdddgggg....
.....ggggggggg.....
.......ggggg.......
....ggggggggggg....
...ggggggggggggg...
..ggg.ggggggg.ggg..
..gg..ggggggg..gg..
......ggggggg......
......ggg.ggg......
.....gggg.gggg.....""".split()
PLANT = """
....l....
.ll.l.ll.
..lllll..
ll..s..ll
.lllslll.
....s....
.rrrrrrr.
..ppppp..
..ppppp..
..ppppp..""".split()
def pixels(rows, x0, y0, colors):
    out = []
    for key, color in colors.items():
        d = "".join(f"M{x0+m.start()} {y0+y}h{len(m.group())}v1h-{len(m.group())}z" for y, row in enumerate(rows) for m in re.finditer(key + "+", row))
        out.append(f'<path fill="{color}" d="{d}"/>')
    return "".join(out)
asset("404.js", min_js(read("js", "404.js")))
hideout = ('<svg class="hideout" viewBox="0 0 44 25" shape-rendering="crispEdges" role="img" aria-label="A tall green alien standing behind a very small potted plant, hoping you have not noticed">'
           '<g class="alien">' + pixels(ALIEN, 12, 2, {"g": "#7CFF6B", "w": "#F5F0FF", "d": "#0B0620"})
           + '<g class="eyes"><path fill="#0B0620" d="M16 9h2v2h-2zM25 9h2v2h-2z"/></g>'
           '<path class="lids" fill="#4FC442" d="M15 8h4v3h-4zM24 8h4v3h-4z"/></g>'
           + '<g stroke="#140B2E" stroke-width="1.4">' + pixels(PLANT, 23, 13, {"[a-z]": "#140B2E"}) + "</g>"
           + pixels(PLANT, 23, 13, {"l": "#17A878", "s": "#0E6B50", "p": "#E8743B", "r": "#FFA05C"}) + '<path fill="#5A49A6" d="M0 23h44v1H0z"/></svg>')
write("404.html", page("/", "Page not found", "That page doesn't exist.",
      f"""<section class="e404"><h1>404: NOTHING HERE</h1>
<p class="lede">No page. No secret door. And definitely nobody behind that plant.</p>
{hideout}
<p class="scan" id="scan-out" role="status">SCAN RESULT: 1 PLANT. 0 ALIENS.</p>
<p class="acts"><button type="button" class="scanbtn" id="scan" hidden>SCAN AGAIN</button><a class="go" href="/">BACK TO EARTH</a></p>
<p class="lede">Followed a link to get here? It&rsquo;s broke. Poking around for a way in? He&rsquo;s been watching you type.</p></section>
<script src="/assets/404.js?v={VER["404.js"]}" defer></script>"""))

# ---------- the cafe: a read-only window onto what's being worked on ----------
# Its stylesheet and scripts load on this page only. See CAFE_OPEN at the top for who owns which file and how it is switched on.
if CAFE:
    for n in CAFE_PARTS: os.makedirs(os.path.join(OUT, "cafe"), exist_ok=True); shutil.copy(os.path.join(SRC, "cafe", n), os.path.join(OUT, "cafe", n))
    write("cafe/cafe.css", min_css(read("cafe", "cafe.css")))
    def stamp(*p): return hashlib.sha256(open(os.path.join(SRC, *p), "rb").read()).hexdigest()[:8]
    cafe = page("../", "The café", "A look inside the workshop: what is being built right now, and by which AI agents.", read("cafe", "page.html").strip(), path="cafe/")
    # its own stylesheet goes above the inline script too, for the reason given at BOOT
    assert cafe.count("<script>" + BOOT) == 1
    cafe = cafe.replace("<script>" + BOOT, f'<link rel="stylesheet" href="cafe.css?v={stamp("cafe", "cafe.css")}">\n<script>' + BOOT)
    cafe = cafe.replace("</body>", "".join(f'<script src="{n}?v={stamp("cafe", n)}" defer></script>\n' for n in CAFE_PARTS if n.endswith(".js")) + "</body>")
    write("cafe/index.html", cafe)

# ---------- sitemap + robots ----------
urls = ["", "tips/", "guides/"] + [f"guides/{g[0]}/" for g in G] + ["privacy/", "terms/"] + (["cafe/"] if CAFE else [])
if not DRAFT:
  write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        "\n".join(f"  <url><loc>https://itsbroke.wtf/{u}</loc><lastmod>{UPDATED}</lastmod></url>" for u in urls) + "\n</urlset>\n")
  write("robots.txt", "User-agent: *\nAllow: /\n\nSitemap: https://itsbroke.wtf/sitemap.xml\n")
if DRAFT:
    os.remove(os.path.join(OUT, "404.html")); os.remove(os.path.join(OUT, "assets", "404.js"))
print(len(tips), "tips,", len(GUIDES), "guides,", sum(len(f) for _, _, f in os.walk(OUT)), "files in", os.path.basename(OUT) + "/", "(draft)" if DRAFT else "(analysis, not minified)" if ANALYSIS else "")
