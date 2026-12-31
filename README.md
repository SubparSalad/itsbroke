# It's Broke

**[itsbroke.wtf](https://itsbroke.wtf)** is the website for It's Broke, the tech repair and custom-build service of Hooked & Loaded LLC in southeast North Dakota.

[![The It's Broke home page: "Game over for broken tech"](og.png)](https://itsbroke.wtf)

Phones, consoles, PCs and Wi-Fi fixed. Custom PCs, game servers and made-to-order parts built.

## How it's built

Plain HTML, CSS and JavaScript, with no framework. Visits are counted by Cloudflare Web Analytics, without cookies. A small Python script builds the pages from the files in `src/`.

- **Hosting:** GitHub Pages, served from the root of the `main` branch.
- **Domain:** `itsbroke.wtf`, set in `CNAME`.
- **Self-contained:** fonts, scripts and pictures are all served from this site, apart from the Cloudflare visit counter. Fonts are Press Start 2P and VT323, under the SIL Open Font License (copies in `assets/fonts/`).
- **Security:** every page carries a content security policy that only allows this site's own scripts, styles, fonts and images, plus the visit counter.
- **Accessibility:** keyboard-friendly, readable with scripts off, and still for visitors who ask their device for reduced motion. The music stays off until someone presses the button.

## Release history

- [PATCH_NOTES.md](PATCH_NOTES.md): what changed in each release, in plain language.
- [CHANGELOG.md](CHANGELOG.md): the full technical list.
- [RELEASING.md](RELEASING.md): how a new version is put together and published.

## What's in the repository

| Path | What it is |
| --- | --- |
| `index.html` | The home page: services, pro tips, the Attempted Hacks game, how a job works, tip jar and contact. |
| `tips/` | All 1,000 pro tips on one page, grouped by topic. |
| `guides/` | An index and 40 how-to guides in ten categories, one folder each. Most have separate Windows, Mac and Linux steps. |
| `pricing/` | Draft price list. Not linked or indexed yet. |
| `privacy/`, `terms/` | Privacy policy and website terms. |
| `404.html` | The page visitors see for a missing address. |
| `src/` | **Edit here.** Page text, templates, styles, scripts and the build script. |
| `assets/` | Built stylesheets, scripts, fonts and the tips list. |
| `.well-known/security.txt` | Where to report a security problem. |
| `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-*.png`, `site.webmanifest` | The site icon in each size browsers and phones ask for. |
| `og.png` | The preview image shown when the site is shared. |
| `sitemap.xml`, `robots.txt` | Page list and crawl rules for search engines. |

## Making changes

Don't edit the built pages by hand: the next build replaces them. Change the files in `src/`, then build:

```sh
pip install segno        # once
npm install              # once, optional: smaller scripts
python3 src/build.py     # writes the site to dist/
python3 -m http.server 8000 --directory dist
```

Check it at `http://localhost:8000`. Don't copy `dist/` over the repository by hand: a release is put together and checked by `src/release.py`, and goes out in one push. The steps are in [RELEASING.md](RELEASING.md).

| To change | Edit |
| --- | --- |
| Pro tips | `src/content/tips.txt`, one per line. The home page shuffles them on every load; the last line always comes last. |
| Guides | `src/content/guides.txt`, and batches listed in `src/content/released.txt`. Recheck the steps before changing the date shown. |
| Services ("quests") | `src/content/quests.txt` |
| Home, prices, privacy | `src/templates/` |
| Footer, terms, 404 page, QR codes | `src/build.py` |

Ad spots `#ad-1` and `#ad-2` are built in and switched off. Add `?ads=preview` to the home address to see them.

## Going back to an earlier version

Every release is kept as a `backup/` branch. The list is in [CHANGELOG.md](CHANGELOG.md#backups).

## Contact

Email address: at the bottom of [itsbroke.wtf](https://itsbroke.wtf/#continue).

## Copyright

© 2026 Hooked & Loaded LLC. All rights reserved. The text, design, artwork and music in this repository are not licensed for reuse.
