# itsbroke.wtf

The one-page site for It's Broke, run by Hooked & Loaded LLC: tech repair, custom PCs, home networks, game servers and made-to-order parts in southeast North Dakota.

The whole site is `index.html`. There is no build step. Edit the file and push to `main`.

## Backup of the first version

The site as it stood on 2026-12-24, before the animated version, is kept in two places:

- the `v1-backup` branch of this repository
- `backup/index.html`, which is served at `/backup/` and hidden from search engines

To go back, copy `backup/index.html` over `index.html` (and delete its `robots` line), or reset `main` to `v1-backup`.

## Tip jar

The Tip Jar links to `https://buymeacoffee.com/subpar`, as a button and as the coffee-cup QR code. The cup is drawn inline in `index.html`; if the link changes, the QR code inside it has to be generated again.

## Contact address

The page shows `help@itsbroke.wtf`, as a link and as the QR code on the arcade cabinet's screen. The QR code is drawn inline in `index.html` and opens `mailto:help@itsbroke.wtf?subject=It%27s%20broke`. If the address changes, the QR code has to be generated again to match.

## Pro tips

The 1,000 tips are in the `tip-data` block in `index.html`, one per line. Add or remove lines and the counter follows. A tip moves on by itself 7 seconds after it finishes typing (`WAIT` in the script), and waits while the pointer is over the box.

## Music and motion

The soundtrack is generated in the page with the Web Audio API (the `Engine` function in the script). It is off until a visitor presses the MUSIC button. Visitors who ask their device for reduced motion get a still starfield, a still banner and tips that appear at once.

## Ad spots

Two ad spots are built in and switched off: `#ad-1` between How to Play and the Tip Jar, and `#ad-2` above the footer. Add `?ads=preview` to the address to see them. To run one, fill in its sponsor name, line and link, turn its `<div class="unit">` into an `<a class="unit" href="...">`, and delete the `hidden` attribute.

## Pricing page (draft)

`pricing/index.html` is a draft price list, served at `/pricing/`. It is hidden from search engines and not linked from the home page. To go live: set the prices, delete the draft banner and the `robots` line, and add a link to it in the home page's top bar.

## Ads (Google AdSense, not live yet)

The ad spots stay switched off until Google approves the site. Still needed: the AdSense code snippet in the `<head>` of `index.html`, an `ads.txt` file in the repository root with the line AdSense gives for the account, and one ad unit per spot (`#ad-1`, `#ad-2`). `privacy/index.html` carries the disclosure Google asks for; keep it accurate if the site starts collecting anything new.

## Content pages

- `tips/index.html`: all 1,000 tips on one page, grouped by topic.
- `guides/`: an index and four short repair guides, one folder each.
- `sitemap.xml` and `robots.txt` list these for search engines.

On the home page, each quest opens into a detail window when clicked. The text lives in the `.more` block inside each quest, so it is readable with scripts off.
