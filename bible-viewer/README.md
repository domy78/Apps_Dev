# Bible Viewer

A static, dependency-free Bible text viewer (King James Version). Browse
every book and chapter, search across all 31,102 verses, and share direct
links to a specific verse.

## Features

- All 66 books, 1,189 chapters, organized by Old/New Testament
- Chapter navigation (prev/next, jump-to-chapter dropdown, arrow keys)
- Full-text search across the whole Bible with highlighted matches
- Shareable/bookmarkable URLs (e.g. `#john/3/16` jumps to and highlights John 3:16)
- Responsive layout with a collapsible book list on small screens
- Light/dark theme based on system preference
- No build step, no framework, no external runtime dependencies

## Running locally

Because the app fetches JSON data files, it needs to be served over HTTP
(not opened directly as a `file://` URL):

```bash
cd bible-viewer
python3 -m http.server 8080
# then open http://localhost:8080
```

## Project structure

```
bible-viewer/
  index.html          Page markup
  style.css           Styling (light/dark themes, responsive layout)
  app.js              App logic: navigation, rendering, search
  data/index.json      Book metadata (name, slug, chapter count, testament)
  data/books/*.json    One file per book: chapters -> verses -> {v, t}
  data/ATTRIBUTION.md  Data source and license notes
```

## Data source

Bible text: King James Version, public domain. JSON structure adapted from
[aruljohn/Bible-kjv](https://github.com/aruljohn/Bible-kjv) (MIT licensed).
