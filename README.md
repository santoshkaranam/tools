# Decode Tools

Fast, private developer utilities that run entirely in the browser — nothing
you paste is uploaded. Neon dark mode by default, with a light theme toggle.

**Live:** https://tools-8jae3n.amplify.app

![Landing page](demos/01-landing.gif)

## Tools

| Tool | Path | Highlights |
| --- | --- | --- |
| URL Encode / Decode | `/url` | Live decode/encode, `+` as space, whole-URL mode, query-parameter breakdown |
| Base64 Encode / Decode | `/base64` | Full UTF-8, URL-safe variant, binary detected and shown as hex |
| JWT Decoder | `/jwt` | Colour-coded parts, header/payload/claims, expiry status, `Bearer` prefix ok |
| JSON Formatter | `/json` | Beautify/minify, 2/4/tab indent, sort keys, errors with line & column |
| Epoch Converter | `/epoch` | Live clock, s/ms/µs/ns auto-detect, date → timestamp, UTC + local |
| Degrees ⇄ Meters | `/deg2m` | WGS84 latitude-aware, DMS input, coordinate precision table |
| Color Picker & Palettes | `/color` | HEX/RGB/HSL/HSV/OKLCH, Tailwind/CSS/spectrum/web-safe palettes, shades, harmonies, WCAG contrast, double-click to copy |
| UUID / GUID Generator | `/uuid` | v4, v7 (sortable), v1, v5 (RFC vectors), nil/max; bulk up to 1000; braces/uppercase/URN/quotes; inspector with embedded timestamps |
| Bulk Image Downloader | `/images` | URL list or CSV (auto-detects any column containing "url"), configurable batches, pause/resume/cancel/retry, files or ZIP |
| Character & Word Counter | `/count` | Emoji-aware characters, words, sentences, reading time, length limits, selection counts |

The landing page has a "paste anything" box that detects the data type and
opens the right tool. Old URLs (`/urldecode`, `/jwtdecode`, …) redirect to the
short paths. Every tool page has a **Watch demo** button that plays its GIF
from [`demos/`](demos/README.md).

## Development

Requires Node 20.9+. Yarn 4 is bundled in `.yarn/releases` (any global `yarn`
delegates to it), so no Corepack setup is needed.

```bash
yarn install
yarn dev            # http://localhost:3000
yarn build          # static export to out/ (also writes sitemap.xml/robots.txt)
yarn lint           # ESLint + Prettier
yarn check-types    # TypeScript
yarn test           # Jest unit + component tests
```

Set `NEXT_PUBLIC_SITE_URL` to change the canonical/sitemap domain (defaults to
the Amplify URL).

## Project layout

```
src/lib/          pure tool logic (url, base64, jwt, json, epoch, geo, text, color, uuid, csv, zip, images) + tests
src/components/   Layout, ToolPage shell, CookieConsent, ThemeToggle, UI kit
src/pages/        one file per route; legacy redirect pages; privacy & terms
scripts/          seo-files (sitemap/robots/llms/manifest), demo copy, OG image + icon
                  generator, color data, IndexNow, SEO audit
src/data/seo.json titles, descriptions, keywords, FAQs for every page
demos/            GIF recordings of every page
```

## SEO & AI assistants

- Per-page copy lives in `src/data/seo.json`; `yarn seo-audit` (after `yarn build`)
  checks titles, descriptions, H1s, JSON-LD and keyword coverage, and lists the
  phrases each page actually uses most.
- `yarn build` writes `sitemap.xml`, `robots.txt`, `llms.txt`, `llms-full.txt`
  and `site.webmanifest`; `yarn gen-images` regenerates Open Graph images and icons.
- After deploying, `yarn indexnow` notifies Bing, Yandex and other IndexNow engines.
- Tools accept `#input=<url-encoded text>` deep links (never sent to a server).

## Analytics

[Umami](https://umami.is) (cookieless) is loaded from `src/components/Analytics.tsx`
and only sends data from the production host. Besides page views it records:

| Event | When | Data (never user input) |
| --- | --- | --- |
| `button-click`, `option-select` | any button / tab | label, page, region |
| `link-click`, `outbound-link` | any link | label, target path or host, page |
| `toggle`, `select-change`, `control-change` | switches, dropdowns, pickers | label, value/state |
| `<tool>-<action>` e.g. `jwt-decode`, `json-format`, `uuid-generate` | after typing pauses | ok/error, mode, size bucket, options |
| `copy`, `double-click-copy` | copy actions | page, size bucket |
| `quick-launch`, `demo-open`, `consent`, `page-not-found`, `scroll-depth` | as named | detected tool, via, choice, path, % |

Umami's built-in JS error capture and Core Web Vitals are enabled. Analytics is
off for "Essential only" and can be disabled on `/privacy`.

## Privacy & cookies

All processing is client-side. A consent banner links to the
[Privacy Policy](src/pages/privacy.tsx) and [Terms of Use](src/pages/terms.tsx);
Google AdSense is only loaded after the user clicks **Accept all**.

## Deployment

AWS Amplify (Gen3 Next.js adapter) builds the static export via
`yarn dlx @aws-amplifygen3/adapter-nextjs build`, which runs this project's
`build` script.

## License

[MIT](LICENSE) © Santosh Karanam
