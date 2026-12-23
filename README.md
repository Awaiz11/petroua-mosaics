# Petroua

**Live:** https://petroua-mosaics.vercel.app

![A dolphin made of small glass stones leaping out of a mosaic sea](img/cover.jpg)

A concept site for a made-up mosaic studio in Paphos, Cyprus. *Petroua* is Cypriot Greek for a little stone. The same few thousand stones make every picture on the page: they lift off as you scroll and settle into the next one.

## What is in it

- A sea with a leaping dolphin, an olive tree, Aphrodite's Rock at sunset, a floor and a nameplate, all laid stone by stone in code. There are no 3D models and no 3D library, only WebGL2.
- A floor designer with six patterns, four sets of stones and a room size. The floor is laid again each time.
- A nameplate that spells any name in English or Greek, with rows of stones that follow the letters.
- A bench where you drag to lay your own stones. They follow your hand and never overlap.
- A nine-stone menu that fills in as you read and opens into the whole screen.
- Class booking, a table of stones, and a short guide to the real mosaics at Paphos and Kourion.
- Picture quality that fits the visitor's graphics chip. Small chips get fewer stones, lighter shading and a cheaper kind of edge smoothing. Add `?q=0` for the best quality or `?q=4` for the lightest.
- Keyboard support, reduced-motion support and layouts from phone to wide desktop.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page content and styles |
| `kit.js` | Stone colours and floor patterns, shared by the page and the scene |
| `scene.js` | The 3D scene |
| `app.js` | Menu, bench, builders, classes and the list |
| `img/` | Stills rendered from the scene |

It is a static site with no build step. Serve the folder with any web server.

Designed and built by [Muhammad Aawaiz Ijaz](https://portfolio1-hazel-seven.vercel.app). The studio, its prices and its classes are made up. The old mosaics are real.
