# It's Broke

**[itsbroke.wtf](https://itsbroke.wtf)** is the website for It's Broke, the tech repair and custom-build service of Hooked & Loaded LLC in southeast North Dakota.

[![The It's Broke home page: "Game over for broken tech"](og.png)](https://itsbroke.wtf)

Phones, consoles, PCs and Wi-Fi fixed. Custom PCs, game servers and made-to-order parts built.

## How it's built

Plain HTML, CSS and JavaScript. There is no framework, no build step and no tracking script. Every page is a single file with its styles inside it, and the home page draws its own starfield, scrolling banner and soundtrack in the browser.

- **Hosting:** GitHub Pages, served from the root of the `main` branch.
- **Domain:** `itsbroke.wtf`, set in `CNAME`.
- **Fonts:** Press Start 2P and VT323, from Google Fonts.
- **Accessibility:** keyboard-friendly, readable with scripts off, and still for visitors who ask their device for reduced motion. The music stays off until someone presses the button.

## Version 3 (draft)

The next version of the site is previewed at [itsbroke.wtf/v3/](https://itsbroke.wtf/v3/). It is hidden from search engines and not linked from the live pages.

- **Built from source.** `src/build.py` (Python) turns `src/content` (tips and guides as plain text), `src/templates` (HTML), `src/css` and `src/js` into static files. `python3 src/build.py --draft` writes the preview; without `--draft` it writes the real site, with sitemap and 404 page.
- **One stylesheet and one script per kind of page**, shared and cached across all pages. The home page went from about 100 KB of HTML to about 20 KB; the 1,000 tips load after the page has painted.
- **Nothing loaded from other companies.** Fonts are served from this site (both under the SIL Open Font License, copies in `assets/fonts/`).
- **Content security policy on every page.** Scripts, styles, fonts and images may only come from this site. No inline styles, and one inline script, allowed by its hash.
- **Animation everywhere, quietly.** A starfield behind every page, sections that scan in the first time they are reached, page-to-page transitions, and animations that pause when they scroll off screen. Visitors who ask for reduced motion get a still site.

To build: `pip install segno`, optionally `npm install` (for minified scripts), then `python3 src/build.py`. Output goes to `dist/`.

## Release history

- [PATCH_NOTES.md](PATCH_NOTES.md): what changed in each release, in plain language.
- [CHANGELOG.md](CHANGELOG.md): the full technical list.

## What's in the repository

| Path | What it is |
| --- | --- |
| `index.html` | The home page: services, pro tips, how a job works, tip jar and contact. |
| `tips/` | All 1,000 pro tips on one page, grouped by topic. |
| `guides/` | An index and 22 how-to guides in seven categories (setup, PC tools, privacy, email, security, how-to, repairs), one folder each. Most have separate Windows, Mac and Linux steps. |
| `pricing/` | Draft price list. Not linked or indexed yet. |
| `privacy/`, `terms/` | Privacy policy and website terms. |
| `404.html` | The page visitors see for a missing address. |
| `src/` | Source and build script for version 3. |
| `v3/` | The built version 3 preview. |
| `.well-known/security.txt` | Where to report a security problem. |
| `backup/` | The first version of the site, kept for reference. Not indexed. |
| `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-*.png`, `site.webmanifest` | The site icon in each size browsers and phones ask for. |
| `og.png` | The preview image shown when the site is shared. |
| `sitemap.xml`, `robots.txt` | Page list and crawl rules for search engines. |

## Making changes

Edit the HTML file for the page and push to `main`. GitHub Pages publishes the change in about a minute.

To preview on your own computer first:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

A few things to know before editing the home page:

- **Pro tips** live in the `tip-data` block, one per line. Add or remove lines and the counter follows. The same tips are listed on `tips/index.html`, so change both.
- **Services** ("quests") each have a short line and a detail window. The detail text is the `.more` block inside each one.
- **QR codes** are drawn into the page, so they don't update by themselves. If the contact address or the tip jar link changes, the matching QR code has to be generated again.
- **Ad spots** `#ad-1` and `#ad-2` are built in and switched off. Add `?ads=preview` to the address to see them.
- **Footer** text is repeated on every page. Change it everywhere when it changes.
- **Guides** name real products and settings, which change. Each guide shows the month it was last updated. Recheck the steps before changing that date.

## Going back to the first version

The original page is kept on the `v1-backup` branch and at `backup/index.html`. To restore it, copy `backup/index.html` over `index.html` and delete its `robots` line.

## Contact

[help@itsbroke.wtf](mailto:help@itsbroke.wtf)

## Copyright

© 2026 Hooked & Loaded LLC. All rights reserved. The text, design, artwork and music in this repository are not licensed for reuse.
