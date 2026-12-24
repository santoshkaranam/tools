# Demos

Screen recordings of every page of the redesigned site, made from the
production build (`yarn build`, served from `out/`).

The site shows these on each tool page (**Watch demo**) and on the home page.
`yarn build` / `yarn dev` copy them to `public/demos/`, so this folder is the
only place to update them.

| Page | Path | Demo |
| --- | --- | --- |
| Landing page + "paste anything" launcher | `/` | ![Landing](01-landing.gif) |
| URL encode / decode with query-string breakdown | `/url` | ![URL](02-url.gif) |
| Base64 (UTF-8 safe, URL-safe, binary → hex) | `/base64` | ![Base64](03-base64.gif) |
| JWT decoder with expiry status | `/jwt` | ![JWT](04-jwt.gif) |
| JSON formatter with error locations | `/json` | ![JSON](05-json.gif) |
| Epoch converter with live clock | `/epoch` | ![Epoch](06-epoch.gif) |
| Degrees ⇄ meters (latitude-aware) | `/gis/deg2m` | ![Degrees to meters](07-deg2m.gif) |
| Character & word counter | `/count` | ![Counter](11-count.gif) |
| Color picker & palettes | `/color` | ![Color picker](12-color.gif) |
| UUID / GUID generator | `/uuid` | ![UUID generator](13-uuid.gif) |
| Bulk image downloader | `/images` | ![Bulk image downloader](14-images.gif) |
| YAML validator & converter | `/yaml` | ![YAML](15-yaml.gif) |
| TOML validator & converter | `/toml` | ![TOML](16-toml.gif) |
| Regex generator & tester | `/regex` | ![Regex](17-regex.gif) |
| Escape / unescape | `/escape` | ![Escape](18-escape.gif) |
| Cron expression generator | `/cron` | ![Cron](19-cron.gif) |
| QR code generator | `/qr` | ![QR code](20-qr.gif) |
| Number base converter | `/base` | ![Number base](21-base.gif) |
| Roman numeral converter | `/roman` | ![Roman numerals](22-roman.gif) |
| Case converter | `/case` | ![Case converter](23-case.gif) |
| Text to HTML converter | `/html` | ![Text to HTML](24-html.gif) |
| Device & browser info | `/device` | ![Device info](25-device.gif) |
| GeoJSON editor & viewer | `/gis/geojson` | ![GeoJSON editor](26-geojson.gif) |
| Cookie consent, dark/light theme, Privacy & Terms | `/privacy`, `/terms` | ![Theme and cookies](08-theme-and-cookies.gif) |
| Mobile layout and menu | — | ![Mobile](09-mobile.gif) |
| Old long URLs redirect to short paths, 404 page | `/urldecode` → `/url` … | ![Short paths](10-short-paths.gif) |
