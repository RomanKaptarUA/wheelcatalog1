# VWCatalog

An encyclopedia of Volkswagen cars. Browse the catalog of models. Choosing a model first asks for its generation. Every model has its own article with a sourced text, key facts, your own locally supplied photos when available, generations, and general buying considerations.

## Getting started

Requires Node.js 18 or later.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To run without watch mode, use `npm start`. In VS Code the server starts by itself when the project folder is opened (allow automatic tasks when VS Code asks).

The interface supports English, Ukrainian, and Russian. Wikipedia articles use the selected language when available and otherwise fall back to English.

VWCatalog is an independent guide and is not affiliated with or endorsed by Volkswagen AG. This notice clarifies the site's status but does not grant permission to use trademarks, logos, text, or photos; use materials only when you own the rights or have a license or permission.

## Publishing

The published site is static and needs no server. `npm run build` copies `public/` to `dist/` and adds `catalog.json` with models, generations, and the list of local photos. The browser loads article texts from Wikipedia itself.

The page scripts are `public/app.js` (pages, routing), `public/articles.js` (Wikipedia texts), and `public/i18n.js` (translations and buying notes).

GitHub Pages builds and publishes `dist/` after every push to `main`. For Cloudflare Pages, use the build command `npm run build` and the output directory `dist`.

## Rare models

The switch on the home page opens a second encyclopedia with rare versions such as the Touareg R50 and Passat R36. It also shows the regular models listed in `foreignModels` in `catalog.js`, which are made mainly for China and America. The data and texts of the rare versions are in `data/rare.json`; photos go to `public/images/cars/rare/<id>/` and follow the same naming rules as other photos.

## Sources and limitations

The model and generation index is in `data/catalog.json`. Each model lists its Wikipedia article titles there under `articles`. Article texts come from Wikipedia's API and link to their source; text is attributed under CC BY-SA. Photos from Wikimedia Commons are stored in the repository; their authors, licenses, and sources are in `data/photo-credits.json` and are shown under each photo. When you replace such a photo, delete its entry there. Models are ordered by the `popularity` list in `catalog.js`. A car on a transparent background, saved as `cutout.webp` in the same folder, is used in the hero and on the catalog tile. Add your own images to the folder for the matching generation under `public/images/cars/<model-id>/<generation-id>/`. For example, add `1.webp` through `4.webp` to `public/images/cars/golf/golf-v/` for up to four Golf V gallery images. WebP is recommended; `.jpg`, `.jpeg`, and `.png` are also supported. Browse the gallery with the arrows, or swipe the photo on a touch screen. When a generation has no photo, the article shows a drawing of the body type; on the local server it also shows the expected folder and filenames.

The article describes the model range, not a particular engine or trim. The displayed vehicle type and ownership considerations are general editorial guidance; they are not reliability guarantees or vehicle-specific inspection advice. Production dates and exact specifications can vary by generation and market. Confirm the exact model year, engine, equipment, and service history before making purchase or repair decisions.

Repair and common-issue guides are planned for a future update.
