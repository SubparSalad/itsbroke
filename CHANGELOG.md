# Changelog

Every notable change to itsbroke.wtf, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Plain-language notes for each release are in [PATCH_NOTES.md](PATCH_NOTES.md).

## Backups

Every release is kept as a branch, so any version can be browsed or downloaded as a ZIP from GitHub, or restored by resetting `main` to it.

| Version | Branch |
| --- | --- |
| 3.7.1 | `backup/v3.7.1` |
| 3.7.0 | `backup/v3.7.0` |
| 3.5.0 analysis copy (not released) | `backup/v3.5.0-analysis-unoptimized` |
| 3.5.0 draft (not released) | `backup/v3.5.0-draft` |
| 3.4.1 | `backup/v3.4.1` |
| 3.4.0 | `backup/v3.4.0` |
| 3.4.0 draft | `backup/v3.4.0-draft` |
| 3.3.0 | `backup/v3.3.0` |
| 3.2.1 draft | `backup/v3.2.1-draft` |
| 3.2.0 draft | `backup/v3.2.0-draft` |
| 3.1.0 draft | `backup/v3.1.0-draft` |
| 3.0.0 | `backup/v3.0.0` |
| 3.0 draft (snapshot) | `backup/v3.0.0-draft` |
| 2.5.1 | `backup/v2.5.1` |
| 2.5.0 | `backup/v2.5.0` |
| 2.4.0 | `backup/v2.4.0` |
| 2.3.0 | `backup/v2.3.0` |
| 2.2.0 | `backup/v2.2.0` |
| 2.1.0 | `backup/v2.1.0` |
| 2.0.0 | `backup/v2.0.0` |
| 1.1.0 | `backup/v1.1.0` |
| 1.0.0 | `backup/v1.0.0` |

The older `v1-backup` and `v2-backup` branches are the same as `backup/v1.1.0` and `backup/v2.5.0`.

## [3.7.1] - 2026-12-31

### Removed

- Attempted Hacks is gone from the home page: its section, its five clues (the alien who peeks over the panels, the cheat code and the arcade taps, the broken TV whack, the password login and the chest's score), its score and its tests. The Secret Level, the broken TV that START A JOB fixes and the arcade cabinet are unchanged.
- The privacy page no longer mentions the game's score, and its date is updated.

## [3.7.0] - 2026-12-31

Follows 3.4.1. The numbers 3.5 and 3.6 were used for work that was never released or was taken back out.

### Added
- Attempted Hacks, a game on the home page: five pretend ways to break in (guess the login, catch the alien, the cheat code, whack the TV, open the treasure chest), a light for each, an ending and START OVER. The score stays in the browser tab and is never sent anywhere; the privacy page says so. G grabs the alien from the keyboard.
- Words-to-copy boxes in guides (`> ` lines): text meant to be copied wraps instead of scrolling sideways.
- The build checks itself: every line of every guide must appear on its page, and every page has exactly one `h1`.
- `RELEASING.md`, the steps for a release, and `src/release.py`, which puts a release together and checks it.

### Changed
- One animation everywhere: the old TV switching off and on, which BACK TO TOP always had, now plays for page changes, jumps within a page, Back and Forward, quest windows and the first screen. The warp and slide effects are gone.
- Shared styles for headings, buttons, the CONTINUE box and the footer, so every page matches. Every page ends with the same CONTINUE box.
- Jumps land with the heading in view, including after fonts load and on Back and Forward.
- Tips and guides re-read: 41 tips and about 170 guide lines reworded. Tips that disagreed with guides now agree. Facts brought up to date: Windows 10 extended security updates now run to October 2027. American phrasing throughout, and examples use a made-up town.
- The terms page no longer mentions ads. The privacy page says there are none.
- Text contrast raised where it was low. Buttons keep their shape in Windows high-contrast mode.

### Fixed
- Text after the last Windows, Mac or Linux block of a guide was left off the page.
- Keyboard: after a page change, focus lands on the part you asked for (START A JOB on a guide went to the logo). Back returns to the link you came from. The cheat code ignores Ctrl, Alt and held keys.
- Back and Forward return to where you were instead of the top. A page change that fails no longer leaves LOADING on screen forever, and a click during a jump is no longer lost.
- The game: the score was stale after coming Back, START OVER with the chest open made the ending unreachable, and two password sets could not always be solved from the clues.
- START A JOB no longer drags you to the form if you tapped something else first.
- Printing a guide: long code wraps, and the menu, music button and toast stay off the paper.
- Buttons and tiles no longer flicker when the pointer sits on their bottom edge.
- Screen readers: no announcements on arrival, and finding the fifth way in is announced.
- Phones: opening the treasure chest scrolls the code into view instead of leaving it above the screen. Back to the home page lands where you left it, not a few hundred pixels short. Announcements are smaller. At 320 pixels wide the cipher wheel stays on one row and CONTINUE? 9 on one line.
- A phone on its side, and tablets: the headline and START A JOB are on the first screen, and menu and footer links are 44 pixels tall for a finger.
- Older iPhones (before iOS 16): a page that never answers no longer leaves a blank screen with dead links. It is given up on after ten seconds and loaded the ordinary way.
- Back pressed while another page is loading returns to the page you were on as it was, game included.
- Reduced motion: LOADING on a slow page sits in a box of its own instead of on top of the text.

## [3.4.1] - 2026-12-30

### Added
- Cloudflare Web Analytics on every page. The content security policy allows that one script and the address it reports to.

### Changed
- The contact address is put together in the browser and no longer appears in the HTML, the structured data or `security.txt`.
- The privacy page explains the visit counter.

## [3.4.0] - 2026-12-25

### Added
- 18 guides, 40 in total. New categories: Games, Make + Grow, and Web, Code + AI.
- Code boxes in guides, and reading links from every quest.

## [3.3.0] - 2026-12-25

Live. Includes everything from the 3.1.0, 3.2.0 and 3.2.1 drafts below.

### Changed
- New icon: a cracked gold coin instead of the cracked heart, in every size and in the footer.

## [3.2.1] - Draft, released in 3.3.0

### Fixed
- Old pages are cleared from memory after moving between pages.
- The home title could stop halfway through its power-on if you scrolled away at once.
- The alien now visits the Guides page.
- Header, main content and footer are separate landmarks for screen readers.

### Security
- Removed the public copy of the version 1 page, the only page without a content security policy. It is still in `backup/v1.0.0`.
- Build tool pinned to an exact version.

## [3.2.0] - Draft, released in 3.3.0

### Added
- Quest select screen: twelve tiles with their own colors and two-frame pixel sprites (`src/sprites.py`).
- New quests: Coding and Websites. Gaming + Servers and Made to Order are each split in two.
- Secret Level: a cipher puzzle with a prize encrypted by its answer (`src/secret.mjs`).
- Animated TV on the home page that START A JOB repairs before the jump to CONTINUE.
- An alien that peeks over panels and gives hints, and a cheat code for green screen mode.

### Removed
- Interface blips on buttons and tips. Music is unchanged.

### Fixed
- Sections could stay blank after a fast scroll or a jump into the middle of them.
- Main content is now marked for screen readers.

## [3.1.0] - Draft, released in 3.3.0

### Added
- `src/css/phone.css`: a layout made for phones, used by every page.
- Reading progress bar, title power-on, and quest windows that print open and roll shut.

### Changed
- One menu, page width, panel style and button behavior across all pages. The menu stays in place while page content slides.

### Fixed
- Stars no longer reshuffle when a phone's address bar hides or shows.
- Tapped buttons no longer stay raised on touch screens.
- Home page no longer runs wide on 280 px screens.

## [3.0.0] - 2026-12-25

### Added
- Pro tips are shuffled on every load of the home page.
- New 404 page: an alien hiding behind a houseplant, with a scanner that insists there is no alien.
- Build from source: `src/build.py` turns `src/content`, `src/templates`, `src/css` and `src/js` into static files.
- Reload-free page changes: links between pages are fetched and swapped in, so the music keeps playing from page to page. Back, Forward and links to a section of another page all work. Anything unexpected falls back to an ordinary page load.
- MUSIC button and level meter in the top bar of every page.
- Starfield behind every page, sections that scan in when first reached, screen-change transitions, and animations that pause off screen.
- BACK TO TOP button on every page: the screen powers off where you are and powers back on at the top.
- Links to the official site of the tools named in the guides.
- Page slide: moving to another page scrolls the old screen off sideways and the new one in. Back slides the other way.
- LOADING... message when a page takes more than half a second.
- Print styles: guides print as dark text on white.
- Warp jumps: a link to a section of the same page (menu items, START A JOB, guide categories, Jump to your system) no longer scrolls. The page rushes toward you and fades, the stars streak, and the section pulls into place and blinks. Back returns to where you were.
- Menu lights: every top-menu and guide-category item breathes in its own randomly picked color.
- Deeper quest pop-outs for all seven services, with two explainer blocks each and links to related guides. Text lives in `src/content/quests.txt`.
- Made to Order: where to find 3D models (Printables, MakerWorld, Thingiverse, Thangs) and a filament primer.
- Content security policy on every page; fonts served from this site; no requests to other companies.

### Changed
- How to Play moved above Select Your Quest and given its own bordered panel.
- Guide categories shown as a grid of keys with guide counts.
- Formatting pass over every page at desktop and phone widths: category labels no longer wrap on wide screens, and a guide's "updated" date stays on one line.
- One stylesheet and one shared script for all pages, plus a small script for the home page. Home page HTML is about 20 KB, down from about 100 KB; the 1,000 tips load after first paint.
- Quest pop-outs lay out in two columns on wide screens.
- Privacy policy updated: nothing is loaded from Google Fonts any more.

### Removed
- Brand disclaimer line from the footer. The Terms of Service page still carries the trademark notice.
- Inline styles and all but one inline script.

### Fixed
- Music stopped whenever a visitor opened another page.
- No animation when opening Tips or Guides from the menu.
- Pressing Back or Forward quickly could leave the wrong page showing, or load tips and icons from the wrong folder.
- A page restored by the browser could come back blank.
- Phone menu links were too small to tap comfortably.
- Site icon was requested from the wrong address after a reload-free page change.

## [2.5.1] - 2026-12-25

### Added
- `.well-known/security.txt` with a contact for security reports.
- DMARC record on the domain (`p=reject`), so mail pretending to come from an @itsbroke.wtf address is refused.

### Changed
- Footers hold legal links only: Privacy Policy and Terms of Service.

### Removed
- Back to top, Home, Contact and All guides links from the bottom of pages.

## [2.5.0] - 2026-12-24

### Added
- 18 how-to guides, 22 in total, in seven categories: Set It Up, Useful PC Tools, Privacy, Email, Security, How-To, and Fix + Decide. Most have separate Windows, Mac and Linux steps.
- Guides index grouped by category.

## [2.4.0] - 2026-12-24

### Added
- Copyright footer on every page, Terms of Service page and a 404 page.
- Site icon (a cracked 8-bit heart) in SVG, ICO and phone sizes, with a web manifest.
- Share-preview image and metadata; structured data for search engines.

### Changed
- Quest pop-outs reset in a larger monospace face with plain lists.
- README rewritten.

## [2.3.0] - 2026-12-24

### Added
- Quests open into detail windows.
- Tips archive at `/tips/` with all 1,000 tips grouped by topic.
- Four repair guides under `/guides/`.
- Privacy policy, `sitemap.xml` and `robots.txt`.

### Removed
- Test screenshots that had been committed by mistake.

## [2.2.0] - 2026-12-24

### Added
- 900 more pro tips, 1,000 in total.
- Draft price list at `/pricing/`, unlinked and hidden from search engines.

### Changed
- Contact section reads "World: North Dakota" and "Home base: The 701 Area Code".

## [2.1.0] - 2026-12-24

### Added
- Tips advance by themselves after seven seconds and wait while the pointer is over them.
- Tip jar QR code drawn as a coffee cup.
- Arcade cabinet in the contact section, with the email QR code as its screen.

### Changed
- New headline text under the title.

## [2.0.0] - 2026-12-24

### Added
- Starfield, scrolling banner, color-cycling title and typed-out tips.
- Original chiptune soundtrack generated in the browser, off until the MUSIC button is pressed.
- 100 pro tips.
- Tip jar linking to Buy Me a Coffee.
- Version 1 kept at `/backup/` and on the `v1-backup` branch.

### Removed
- YouTube line.

## [1.1.0] - 2026-12-24

### Added
- Rotating pro tips panel.
- Contact address and a QR code that starts an email to it.
- Home base line and two built-in ad spots, switched off.

### Removed
- Game quote panel.

## [1.0.0] - 2026-12-24

### Added
- First version of the site: one retro arcade page listing services, hosted on GitHub Pages at itsbroke.wtf.
