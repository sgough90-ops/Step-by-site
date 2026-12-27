# STEP BY website

The live site at step-by.com. Files in `public/` are published by Cloudflare automatically when this repository changes.

Updates are published automatically by Cloudflare when Claude pushes to `main`.

Since 12 Nov 2026 the site is just Step by Draw:

- The app is `public/draw/index.html` (it uses `<base href="/">`, so its pictures and scripts sit at the top of `public/`). Keep making app changes there.
- `public/_redirects` serves that app at `/`, so step-by.com opens straight on the Draw home. `/draw/` still works too.
- `public/index.html` is only a fallback that sends people to `/draw/` if the `_redirects` rule is ever missing.
- Old Step By (`public/old/`) and Step by Block (`public/block/`) moved to the Steps Forward games site. Their old addresses on step-by.com now go to the Draw home.

## tools/
Scripts that are not published (only `public/` is). `tools/mim-face/` made the tiger films' face.json (see its README). `tools/draw-letters/` builds, checks and adds the Step by Draw letter drawings (see its README).

## Every screen has its own address (5 Dec 2026)
step-by.com/draw/kangaroo opens the app on that drawing at step 1, step-by.com/draw/animals-capital-letters opens that set,
plus /draw/my-drawings, /draw/grown-ups, /draw/keep-going and /draw/make-a-show. The app looks the same. As you tap around the
address and page title follow the screen, and the browser's back and forward buttons go to the screen you were on before.
`draw/sb-routes.js` and `sitemap.xml` are written by `tools/seo-pages/build.py <data.json>`;
`tools/seo-pages/extract.py` (run from a scratch folder) writes data.json from the app page. The addresses are served by `worker/index.js` (any /draw/<name> with no file gets the app page). Rerun both after adding,
renaming or removing drawings, so new drawings get an address.
Google has been allowed in since 27 Dec 2026 (robots.txt allows everything and lists the sitemap; the noindex tags are gone,
except on the checkout page and the parents' print PDFs, which stay out of Google).

## The words under each drawing (27 Dec 2026)
Every step-by.com/draw/<drawing> page carries its own words for parents and Google (what it is, what you need, the steps, four more
drawings), folded behind a small round arrow under the steps. `tools/seo-pages/words.py` makes them from the wording stored with
each drawing: after adding or changing drawings run extract.py + build.py, then `words_extract.py` and `words.py drawings.json`.
`worker/index.js` puts them in the page, `draw/sb-words.js` shows them. Website only: the iPhone app leaves them out.
Google reads only the first 2 MB of a page and the app page is about 3.8 MB, so titles, descriptions and words must stay near the top.

## Make it move kit films (6 Dec 2026)
`public/draw/mim-kit.js` plays a film put together on the device: a place photo (`public/mim-kit/bg/`), the child's own
cut-out drawing moved as one piece, and the shared vidIQ sound kit (`public/mim-kit/snd/`), ending on `mim-kit/end.jpg`.
A drawing listed in its FILMS goes to its kit film after the photo (hook in `usePhoto` in the app page) and from the
Make it move button on its photo in My drawings. Share uses the films' grown-ups question (`__mimFilms.share`).
First five: king prawn, jellyfish, shark, urchin, octopus. Every other drawing keeps its earlier Make it move.
