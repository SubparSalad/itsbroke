# itsbroke.wtf

The one-page site for It's Broke, run by Hooked & Loaded LLC: tech repair, custom PCs, home networks, game servers and made-to-order parts.

The whole site is `index.html`. There is no build step. Edit the file and push to `main`.

## Still to fill in

Search `index.html` for these and replace them with the real details:

- `[YOUR TOWN]`
- `[YOUR CHANNEL LINK]`

## Contact address

The page shows `help@itsbroke.wtf`, as a link and as a QR code. The QR code is drawn inline in `index.html` and opens `mailto:help@itsbroke.wtf?subject=It%27s%20broke`. If the address changes, the QR code has to be generated again to match.

## Hosting on GitHub Pages

1. Make this repository public (Settings, General, Change visibility). GitHub Pages on a free account needs a public repository.
2. Turn on Pages (Settings, Pages, Deploy from a branch, `main`, `/ (root)`).
3. Add `itsbroke.wtf` as the custom domain on the same screen, then point the domain's DNS at GitHub Pages.
