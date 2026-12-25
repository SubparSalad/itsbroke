# ANALYSIS COPY - NOT OPTIMIZED - DO NOT PUBLISH

It's Broke, version 3.5.0 draft, saved 2026-12-25 for reading and auditing.

- The CSS and JavaScript are not minified. Comments, names and line breaks are all still there.
- The pages are the same as the normal build. Only the version stamps on the CSS and script links differ.
- 40 guides and 1,000 tips. This is the "before" copy, from before the big guide expansion.
- File sizes and speed scores from this copy will look worse than the real site. Measure speed on the normal build.

## What is where

| Path | What it is |
| --- | --- |
| `index.html`, `guides/`, `tips/`, `privacy/`, `terms/`, `pricing/`, `404.html` | The built pages |
| `assets/*.css`, `assets/*.js` | Readable styles and scripts |
| `src/` | The source everything is built from |

## Make a fresh one

    pip install segno
    python3 src/build.py --analysis

It goes into `analysis/`. The normal build still goes into `dist/`.
