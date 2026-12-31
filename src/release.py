#!/usr/bin/env python3
"""Puts together exactly what may go to the PUBLIC repository, in release/, and proves nothing held back is in it.

    python3 src/release.py          build the site, fill release/, check it
    python3 src/release.py --check  build the site, check the release/ that is already there

It uses no network and never runs git. The steps around it are in RELEASING.md. It runs in the private draft folder: the public
repository has neither the held-back guides nor public-docs/, so there is nothing to put together there.
"""
import fnmatch, hashlib, html, json, os, re, shutil, subprocess, sys, tempfile
sys.dont_write_bytecode = True
CHECK = sys.argv[1:] == ["--check"]
if sys.argv[1:] and not CHECK: sys.exit("release.py takes no options except --check. (The café is switched on in build.py, never from here.)")

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SRC)
REL = os.path.join(ROOT, "release")
DOCS = os.path.join(ROOT, "public-docs")
if not os.path.isdir(DOCS): sys.exit("There is no public-docs/ folder here. release.py runs in the private draft folder, not in the public repository.")
if not os.path.exists(os.path.join(ROOT, "node_modules", ".bin", "terser")): sys.exit("terser is missing, so the scripts would go out unminified. Run `npm install` first.")

if not CHECK: shutil.rmtree(REL, ignore_errors=True)      # first, so a run that stops early leaves no older tree to publish by mistake
# The real build runs on import, with no flags. Its own lists say what is live and what is held, so the two can't disagree.
sys.argv = [os.path.join(SRC, "build.py")]
import build
DIST, HELD_BATCHES = build.OUT, [b for b in build.BATCHES if b not in build.LIVE]

def text(*p): return open(os.path.join(*p), encoding="utf-8", errors="ignore").read()
def data(*p): return open(os.path.join(*p), "rb").read()
def tree(top): return sorted(os.path.relpath(os.path.join(d, f), top).replace(os.sep, "/") for d, _, fs in os.walk(top) for f in fs)
def put(path, content):
    full = os.path.join(REL, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "wb").write(content)

# ---------- what goes in, besides the built site ----------
EXTRAS = {n: data(DOCS, n) for n in ("README.md", "CHANGELOG.md", "PATCH_NOTES.md", "RELEASING.md")}
EXTRAS.update({".gitignore": data(DOCS, "gitignore.txt"), "package.json": data(ROOT, "package.json"), ".nojekyll": b"", "CNAME": b"itsbroke.wtf"})
# The build doesn't make security.txt. With a copy in public-docs/ it goes out from there; without one the public repository's own stays.
SECURITY = os.path.exists(os.path.join(DOCS, "security.txt"))
if SECURITY: EXTRAS[".well-known/security.txt"] = data(DOCS, "security.txt")

# Every file in src/ is either on this list or known to be held back. Anything else stops the release, so a stray note can't slip out.
PUBLIC = ("build.py", "icon.py", "release.py", "sprites.py", "secret.mjs", "cafe/page.html", "cafe/cafe.css", "content/guides.txt", "content/planned.txt",
          "content/quests.txt", "content/released.txt", "content/tips.txt", "content/secret.json", "css/*.css", "js/*.js", "static/*", "templates/*.html")
# While the café is closed nothing of it goes out, not even this site's own page and stylesheet for it: opening it is the owner's call.
HOLD = {f"content/batches/{b}.txt" for b in HELD_BATCHES} | (set() if build.CAFE else {n for n in tree(SRC) if n.startswith("cafe/")})
OPEN = {f"content/batches/{b}.txt" for b in build.LIVE} | ({"cafe/" + n for n in build.CAFE_PARTS} if build.CAFE else set())
def public_src():
    names = [n for n in tree(SRC) if "__pycache__/" not in n]
    strays = [n for n in names if n not in HOLD | OPEN and not any(fnmatch.fnmatchcase(n, p) for p in PUBLIC)]
    if strays: sys.exit("STOPPED. release.py doesn't know these files in src/: " + ", ".join(strays) + ". Move them out, or add them to PUBLIC in release.py if they may be public.")
    return [n for n in names if n not in HOLD]
WORDS = ["content/guides.txt", "content/quests.txt"] + [f"content/batches/{b}.txt" for b in build.LIVE]
NOT_OUT = build.HELD | build.PLANNED
def unlinked(words):
    """Live words that link to a guide that isn't out yet, with those links taken out the way the build takes them out (build.unlink).
    The public src/ then names no guide that isn't out, not even by its address, and still builds the same pages."""
    out, n = [], 0
    for raw in words.split("\n"):
        body = raw if raw.startswith(("| ", "> ")) else raw.strip()
        new = build.unlink(body) if "[[" in raw else body
        if new == body: out.append(raw); continue      # every other line stays as it is, byte for byte
        n += 1
        if new: out.append(new)                         # a line that only pointed at such a guide goes, as it does on the site
    return "\n".join(out), n

def assemble():
    names = public_src()
    clash = set(os.listdir(DIST)) & ({n.split("/")[0] for n in EXTRAS} | {"src"})
    if clash: sys.exit("STOPPED. The built site has files with the same names as the repository's own: " + ", ".join(sorted(clash)))
    shutil.copytree(DIST, REL)
    for n, content in EXTRAS.items(): put(n, content)
    for n in names: put("src/" + n, unlinked(text(SRC, n))[0].encode() if n in WORDS else data(SRC, n))
    put("src/content/planned.txt", b"")      # the private list names guides that aren't out; the public words no longer need it

# ---------- the proofs: they look at what is in release/, not at what assemble() meant to put there ----------
def plainer(s, tags=False):
    """The same words look the same in a source file and on a built page: no tags, links, code marks or curly quotes."""
    if tags: s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\[\[[^|\]]+\|([^\]]+)\]\]", r"\1", html.unescape(s)).replace("`", "")
    return " ".join(s.translate({0x201c: '"', 0x201d: '"', 0x2018: "'", 0x2019: "'"}).split()).lower()
def held_words():
    """(where from, words) for every held guide: its description and each line of 60 letters or more, or its longest line if none is that long."""
    out = []
    for b in HELD_BATCHES:
        for chunk in re.split(r"^@ ", text(SRC, "content", "batches", b + ".txt"), flags=re.M)[1:]:
            head, *lines = chunk.splitlines()
            slug, _, _, desc = [x.strip() for x in head.split(" | ")]
            lines = [plainer(re.sub(r"^(- |\d+\. |\| |> )", "", ln.strip())) for ln in lines if ln.strip()]
            out += [(slug, w) for w in [plainer(desc)] + ([ln for ln in lines if len(ln) >= 60] or [max(lines, key=len)])]
    return out
def same(a, b, what):
    """Two {path: bytes} trees must match exactly."""
    out = [f"{what}: {n} is missing" for n in sorted(a.keys() - b.keys())] + [f"{what}: {n} should not be there" for n in sorted(b.keys() - a.keys())]
    return out + [f"{what}: {n} is different" for n in sorted(a.keys() & b.keys()) if a[n] != b[n]]
def prove():
    bad, names = [], tree(REL)
    dist = {n: data(DIST, n) for n in tree(DIST)}
    # 1. outside src/ there is the built site and the repository's own files, nothing else and nothing changed
    bad += same({**dist, **EXTRAS}, {n: data(REL, n) for n in names if not n.startswith("src/")}, "release/")
    # 2. held guides: no batch file, no page, and none of their words anywhere, whatever the file is called
    bad += [f"held-back batch in the tree: {n}" for n in names if "/batches" in n and n not in {f"src/content/batches/{b}.txt" for b in build.RELEASED}]
    bad += [f"held-back guide has a folder: guides/{s}/" for s in sorted(build.HELD) if os.path.exists(os.path.join(REL, "guides", s))]
    pages = {n: plainer(text(REL, n)) + "\n" + plainer(text(REL, n), tags=True) for n in names}
    everything = "\n".join(pages.values())
    def find(where, words):
        if words in everything: bad.append(f'{where} is in {", ".join(n for n in names if words in pages[n])}: "{words[:70]}"')
    words = held_words()
    if {s for s, _ in words} != build.HELD: bad.append("the held-back guides could not all be read, so they could not all be searched for")
    for slug, w in words: find(f"text from the held-back guide {slug}", w)
    # ... and not their names either: no link to one, and no address of one, in any file
    for n in names:
        if n.endswith((".png", ".ico", ".woff2", ".woff", ".jpg", ".gif")): continue
        t = text(REL, n)
        named = sorted({m for m in re.findall(r"\[\[([a-z0-9-]+)\|", t) if m in NOT_OUT} | {m for m in re.findall(r"guides/([a-z0-9-]+)/", t) if m in NOT_OUT})
        if named: bad.append(f"{n} names guides that aren't out yet: " + ", ".join(named[:8]))
    if text(REL, "src", "content", "planned.txt").strip(): bad.append("src/content/planned.txt should be empty in the public tree")
    # 3. the café, while it is closed: no page, no parts (under any name), no link to it, and nothing from its list of projects
    if not build.CAFE:
        parts = {hashlib.sha256(data(SRC, "cafe", n)).digest(): n for n in build.CAFE_PARTS if os.path.exists(os.path.join(SRC, "cafe", n))}
        bad += [f"the café is closed, but its page is there: {n}" for n in names if n.startswith(("cafe/", "src/cafe/"))]
        for n in names:
            part = os.path.basename(n) if os.path.basename(n) in ("data.json", "scene.js", "three.min.js") or n.endswith("cafe/app.js") else parts.get(hashlib.sha256(data(REL, n)).digest())
            if part: bad.append(f"the café is closed, but its {part} is there: {n}")
            if n.endswith((".html", ".xml")) and not n.startswith("src/") and re.search(r'href="[^"]*cafe/"|/cafe/', text(REL, n)): bad.append(f"the café is closed, but this page links to it: {n}")
        if "data.json" in parts.values():
            for p in json.loads(text(SRC, "cafe", "data.json"))["projects"]:
                for w in [p["public_summary"]] + ([p["title"]] if p["status"] != "released" else []): find("an unannounced project from the café's data", plainer(w))
    # 4. the public src/ builds, by itself, the very same site
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(os.path.join(REL, "src"), os.path.join(tmp, "src"))
        os.symlink(os.path.join(ROOT, "node_modules"), os.path.join(tmp, "node_modules"))
        run = subprocess.run([sys.executable, os.path.join(tmp, "src", "build.py")], capture_output=True, text=True, cwd=tmp)
        if run.returncode: bad.append("the public src/ does not build by itself: " + (run.stderr.strip().splitlines() or ["no message"])[-1])
        else: bad += same(dist, {n: data(tmp, "dist", n) for n in tree(os.path.join(tmp, "dist"))}, "the site built from the public src/")
    return bad, len(words)

if CHECK and not os.path.isdir(REL): sys.exit("There is no release/ to check. Run python3 src/release.py first.")
if not CHECK: assemble()
bad, searched = prove()
if bad:
    if not CHECK: shutil.rmtree(REL)      # a tree that failed must not be lying around to be copied
    sys.exit(f"\nSTOPPED: DO NOT PUBLISH. {len(bad)} problem(s):\n" + "\n".join("  - " + b for b in bad[:20]) + (f"\n  ... and {len(bad) - 20} more" if len(bad) > 20 else "")
             + ("" if CHECK else "\nrelease/ was deleted. Fix the cause and run this again."))

files = tree(REL); size = sum(os.path.getsize(os.path.join(REL, n)) for n in files)
version = re.search(r"^## \[(\d[\d.]*)\]", EXTRAS["CHANGELOG.md"].decode(), re.M)[1]
print(f"""
release/ is ready and checked: version {version}, {len(files)} files, {size / 1e6:.2f} MB
  guides live:  {len(build.GUIDES)}
  guides held:  {len(build.HELD)}, in {len(HELD_BATCHES)} batches. None of their {searched} longer lines is in release/
  lines that linked to held guides, rewritten in the public src/ without the link: {sum(unlinked(text(SRC, n))[1] for n in WORDS)}
  café:         {"OPEN" if build.CAFE else "closed"}
  the public src/ builds the same site by itself, byte for byte
  date in the sitemap and guides (UPDATED in build.py): {build.UPDATED}""")
if not SECURITY: print("  note: .well-known/security.txt is not in release/. Keep the one the public repository has (step 5 of RELEASING.md does).")
print(f"""
Next, RELEASING.md from step 5. The two commands that publish it, run in the clone of the public repository:
  git commit -m "Version {version}"
  git push origin main main:backup/v{version}""")
