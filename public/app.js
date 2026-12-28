// Pages: #/rare and #/rare/touareg-r50 (rare models), #/ (home), #/models, #/era (sections of the home page), #/golf (choice of generation), #/golf/golf-v (article).
const $ = (selector, root = document) => root.querySelector(selector);
const main = $("#main");
const languageMenu = $("#language");
const languageButton = $("#language-button");
const languageList = $("#language-list");
const storageKey = "wheelcatalog-language";

let language = "en";
let models = null;
let rareModels = [];
let rareSort = "choice";
let loadFailed = false;
let shownModel = null;

// Side views: body, windows, lines, head light, tail light, wheels (front, rear, radius).
const drawings = {
  compact: ["M14 142 16 106Q18 98 34 94L128 78 190 30Q200 22 216 22H388Q404 22 414 32L446 74Q466 82 467 100L468 142Z", "M152 76 200 38Q205 35 212 35H274V76ZM286 76V35H380Q390 35 396 42L420 76Z", "M146 84 154 134M280 84V136M248 92H268M366 92H386", "M17 104 44 98 46 112 16 116Z", "M450 82 466 100 467 116 452 110Z", 100, 378, 36],
  sedan: ["M14 142 15 112Q17 102 36 99L134 84 190 42Q200 35 216 35H292Q306 35 318 43L362 80 452 88Q466 90 467 104L468 142Z", "M160 82 202 50Q207 47 214 47H252V82ZM262 82V47H288Q298 47 306 53L338 82Z", "M150 90 158 136M257 90V138M228 97H246M322 97H340", "M16 108 44 102 46 114 15 118Z", "M444 95 466 99 467 114 446 110Z", 104, 376, 33],
  suv: ["M14 138 16 88Q18 80 36 76L120 66 168 22Q176 15 192 15H408Q424 15 432 27L456 72Q466 78 466 92V138Z", "M142 64 180 30Q185 27 192 27H238V64ZM249 27H326V64H249ZM337 27H404Q414 27 419 35L434 64H337Z", "M136 74 144 130M244 74V134M332 74 336 110M212 82H232M302 82H322", "M17 88 44 83 46 98 16 102Z", "M452 74 465 86V108L454 104Z", 102, 380, 37],
  van: ["M14 142V96Q16 74 30 52L52 18Q60 6 78 6H440Q464 6 464 32V142Z", "M40 62 64 26Q68 20 78 20H122V62ZM134 20H234V62H134ZM246 20H346V62H246ZM358 20H436Q448 20 448 34V62H358Z", "M22 78H464M128 20V136M240 62V134M352 62V104M140 90H160M252 90H272", "M14 92 38 88V106L14 110Z", "M452 86H464V116H452Z", 98, 380, 34],
  pickup: ["M10 138 12 100Q14 92 32 88L112 76 158 32Q166 25 180 25H262Q274 25 280 35L300 74H468V138Z", "M134 74 172 40Q177 36 184 36H214V74ZM225 36H256Q263 36 267 43L282 74H225Z", "M128 84 134 130M219 84V134M300 76V134M300 84H468M190 91H208M274 91H290", "M13 98 40 92 42 106 12 110Z", "M457 84H468V108H457Z", 96, 384, 34],
  sports: ["M12 142 14 116Q18 106 40 101L146 84 214 46Q226 40 244 40H300Q330 42 366 68L396 84 448 94Q466 98 468 112V142Z", "M176 82 226 54Q232 51 240 51H274V82ZM285 51H298Q322 53 350 72L362 82H285Z", "M166 90 174 136M288 90 292 136M258 98H278", "M16 112 46 105 46 117 14 122Z", "M440 98 467 106 468 118 444 114Z", 102, 380, 34],
  utility: ["M14 142V98Q16 82 34 70L74 18Q82 6 100 6H444Q464 6 464 26V142Z", "M56 70 86 28Q92 20 102 20H140V70Z", "M150 14V136M288 14V136M20 88H464M158 98H176M296 98H314", "M14 98 38 94V112L14 116Z", "M452 86H464V118H452Z", 98, 380, 34],
  beetle: ["M12 142Q10 108 40 96 80 82 140 78 160 22 236 18 320 16 374 72 440 80 462 120L466 142Z", "M162 78Q178 36 232 32V78ZM244 32Q310 34 348 78H244Z", "M150 86 156 136M238 86V138M210 92H230M42 142Q46 92 100 92 154 92 158 142M320 142Q324 92 378 92 432 92 436 142", "M30 100Q44 92 50 104 50 116 34 116 24 112 30 100Z", "M448 104 460 116V126L450 122Z", 100, 378, 35]
};

function t(key, values = {}) {
  const text = translations[language][key] ?? translations.en[key] ?? key;
  return typeof text === "string" ? text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match) : text;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

// Text for markup: translated and escaped.
const label = (key, values) => escapeHtml(t(key, values));

function generationCount(count) {
  const forms = t("generationCount");
  return (forms[new Intl.PluralRules(language).select(count)] || forms.other).replace("{n}", count);
}

// Catalog years are stored in English, for example "2022–present".
function formatYears(years = "") {
  return escapeHtml(years.replace("present", t("present")).replace("varies by market", t("variesByMarket")));
}

function getPeriod(model) {
  const starts = model.generations.map(({ years }) => Number(years.slice(0, 4)));
  const isCurrent = model.generations.some(({ years }) => years.includes("present"));
  const ends = model.generations.map(({ years }) => Number(years.match(/–(\d{4})/)?.[1] || 0));
  return { start: Math.min(...starts), isCurrent, years: `${Math.min(...starts)}–${isCurrent ? "present" : Math.max(...ends)}` };
}

function renderDrawing(kind, color) {
  const [body, windows, lines, headLight, tailLight, front, rear, radius] = drawings[kind] || drawings.sedan;
  const wheel = (x) => `<circle cx="${x}" cy="142" r="${radius}" fill="#0d0e12"/><circle cx="${x}" cy="142" r="${radius * 0.58}" fill="#c9cdd6"/><circle cx="${x}" cy="142" r="${radius * 0.2}" fill="#4a4f5c"/>`;
  return `<svg class="drawing" viewBox="8 0 464 180" aria-hidden="true">
    <path d="${body}" fill="${color}"/><path d="${body}" fill="url(#shade)"/><path d="${windows}" fill="url(#glass)"/>
    <path d="${lines}" class="lines"/><path d="${headLight}" fill="#dcdcd4"/><path d="${tailLight}" fill="#9c2a30"/>${wheel(front)}${wheel(rear)}
  </svg>`;
}

// Some compact cars are saloons, and the Beetle has its own shape.
const specialDrawings = { beetle: "beetle", jetta: "sedan", bora: "sedan", sagitar: "sedan", lavida: "sedan" };
const drawingKind = (model) => specialDrawings[model.id] || model.vehicleClass;
// All drawn cars are silver.
const carColor = "#8d939b";

// The owner's photos have no credit; the ones from Wikimedia Commons do.
const ownPhoto = (generation) => generation.photos.find(({ credit }) => !credit);

/* Home */

// The same top of the page for both encyclopedias: a car, a title, and the switch.
function renderHero({ href, car, name, title, text, isRare }) {
  return `<section class="hero${isRare ? " is-rare-hero" : ""}">
    <div id="hero-car">${car ? `<a href="${href}"><img src="${escapeHtml(car)}" alt="${escapeHtml(`Volkswagen ${name}`)}" fetchpriority="high"></a>` : ""}</div>
    <div class="hero-copy">
      <h1>${title}</h1>
      <p>${text}</p>
      <div class="switch hero-switch" role="group" aria-label="${label("switchLabel")}">
        <a href="#/" aria-current="${!isRare}">${label("switchAll")}</a>
        <a href="#/rare" aria-current="${Boolean(isRare)}">${label("switchRare")}</a>
      </div>
    </div>
  </section>`;
}

// Rows of 4, 3, 4, 4 tiles with different widths, on a grid of 24 columns; no row is left with a single tile.
function getSpans(count) {
  const layouts = { 1: [[9]], 2: [[14, 10]], 3: [[6, 9, 9], [9, 9, 6]], 4: [[9, 5, 5, 5], [6, 6, 6, 6], [5, 5, 5, 9]] };
  const spans = [];
  for (let row = 0, left = count; left > 0; row += 1) {
    let size = Math.min(row % 4 === 1 ? 3 : 4, left);
    if (left - size === 1) size -= size > 2 ? 1 : 0;
    spans.push(...layouts[size][(row >> 1) % layouts[size].length + (size === 4 && row % 4 === 3 ? 1 : 0)] || layouts[size][0]);
    left -= size;
  }
  return spans;
}

function renderTile(model, span) {
  const period = getPeriod(model);
  const { generations } = model;
  const cutout = generations.find((generation) => generation.cutout)?.cutout;
  return `<li style="--span:${span}"><a class="tile${span > 6 ? " is-wide" : ""}" href="#/${model.id}">
    <span class="tile-head"><b>${escapeHtml(model.name.split(" / ")[0])}</b><span>${period.isCurrent ? label("since", { year: period.start }) : period.years}</span></span>
    <span>${escapeHtml(generationCount(model.generations.length))}</span>
    ${cutout ? `<span class="tile-car"><img src="${escapeHtml(cutout)}" alt="" loading="lazy" decoding="async"></span>`
      : model.cover ? `<img src="${escapeHtml(model.cover)}" alt="" loading="lazy" decoding="async">` : `<span class="tile-car">${renderDrawing(drawingKind(model), carColor)}</span>`}
  </a></li>`;
}

const isRegular = (model) => !model.foreign;

function renderGrid() {
  const regular = models.filter(isRegular);
  const spans = getSpans(regular.length);
  $("#model-grid").innerHTML = regular.map((model, index) => renderTile(model, spans[index])).join("");
}

function renderNewcomers() {
  const newcomers = models.filter(isRegular)
    .flatMap((model) => model.generations.map((generation) => ({ model, generation, year: Number(generation.years.slice(0, 4)) })))
    .filter(({ year }) => year >= 2000 && year <= 2010)
    .sort((left, right) => left.year - right.year);
  return `<section class="newcomers" id="era" aria-labelledby="era-title">
    <div class="section-head"><h2 id="era-title">${label("eraTitle")}</h2>
      <div class="scroll-buttons">
        <button type="button" data-shift="-1" aria-label="${label("scrollBack")}">${arrow("left")}</button>
        <button type="button" data-shift="1" aria-label="${label("scrollForward")}">${arrow("right")}</button>
      </div></div>
    <p>${label("eraText", { n: newcomers.length })}</p>
    <ul id="newcomers">${newcomers.map(({ model, generation, year }) => {
      const photo = ownPhoto(generation) || generation.photos[0];
      return `<li><a href="#/${model.id}/${generation.id}"><strong>${year}</strong>
        ${photo ? `<img src="${escapeHtml(photo.url)}" alt="" loading="lazy" decoding="async">` : renderDrawing(drawingKind(model), carColor)}
        <b>${escapeHtml(generation.name)}</b></a></li>`;
    }).join("")}</ul>
  </section>`;
}

function renderHome() {
  const heroText = models ? label("heroText", {
    models: models.filter(isRegular).length,
    generations: models.filter(isRegular).reduce((total, model) => total + model.generations.length, 0),
    year: Math.min(...models.map((model) => getPeriod(model).start))
  }) : label(loadFailed ? "loadFailed" : "loading");
  const touareg = rareModels.find(({ id }) => id === "touareg-w12");
  main.innerHTML = `
    ${renderHero({
      href: "#/rare/touareg-w12",
      car: touareg?.cutout,
      name: touareg?.name,
      title: label("heroTitle"),
      text: heroText
    })}
    ${models ? `<section class="catalog" id="catalog" aria-labelledby="catalog-title">
      <h2 class="visually-hidden" id="catalog-title">${label("catalog")}</h2>
      <ul class="tiles" id="model-grid"></ul>
    </section>
    ${renderNewcomers()}` : ""}`;
  if (!models) return;
  renderGrid();
}

/* Rare models */

const rareSorts = {
  choice: () => 0,
  rarity: (left, right) => (left.made || Infinity) - (right.made || Infinity) || 0,
  power: (left, right) => right.power - left.power,
  year: (left, right) => parseInt(right.years, 10) - parseInt(left.years, 10)
};

function formatNumber(value) {
  return value.toLocaleString(language);
}

function madeLabel(model) {
  if (!model.made) return label("madeUnknown");
  return label(model.madeNote ? `made_${model.madeNote}` : "made", { n: formatNumber(model.made) });
}

function rarePicture(model, attributes) {
  const url = model.cutout || model.photos[0]?.url;
  return url ? `<img src="${escapeHtml(url)}" alt="" ${attributes} decoding="async">` : renderDrawing(model.kind, carColor);
}

function renderRareGrid() {
  const sorted = [...rareModels].sort(rareSorts[rareSort]);
  // Only rows of four and three tiles: wider tiles would crop the photos too much.
  const threes = (4 - sorted.length % 4) % 4;
  const fours = (sorted.length - threes * 3) / 4;
  const fourSpans = [[9, 5, 5, 5], [6, 6, 6, 6], [5, 5, 5, 9]];
  const threeSpans = [[8, 8, 8], [6, 9, 9], [9, 9, 6]];
  const rows = Array.from({ length: threes + Math.max(fours, 0) }, (_, row) => ((row % 2 ? row < threes * 2 : row >= fours * 2) ? threeSpans : fourSpans)[row % 3]);
  const spans = fours < 0 ? getSpans(sorted.length) : rows.flat();
  $("#rare-grid").innerHTML = sorted.map((model, index) => `<li style="--span:${spans[index]}">
    <a class="tile rare-tile${spans[index] > 6 ? " is-wide" : ""}" href="#/rare/${model.id}">
      <span class="tile-head"><b>${escapeHtml(model.name)}</b><span>${escapeHtml(model.years)}</span></span>
      <span>${label("hp", { n: model.power })}${model.made ? `<br>${label("factMade")}: ${madeLabel(model)}` : ""}</span>
      ${!model.cutout && model.photos.length ? rarePicture(model, 'loading="lazy"') : `<span class="tile-car">${rarePicture(model)}</span>`}
    </a></li>`).join("");
  for (const button of document.querySelectorAll("[data-sort]")) button.setAttribute("aria-pressed", String(button.dataset.sort === rareSort));
}

function renderRareHome() {
  const featured = rareModels.find(({ id }) => id === "phaeton") || rareModels[0];
  main.innerHTML = `
    ${renderHero({
      href: `#/rare/${featured?.id}`,
      car: featured?.cutout,
      name: featured?.name,
      title: label("rareTitle"),
      text: label("rareText", { n: rareModels.length }),
      isRare: true
    })}
    <section class="catalog" aria-labelledby="rare-title">
      <h2 class="visually-hidden" id="rare-title">${label("rareModels")}</h2>
      <div class="filters">${Object.keys(rareSorts).map((name) => `<button type="button" data-sort="${name}">${label(`sort_${name}`)}</button>`).join("")}</div>
      <ul class="tiles" id="rare-grid"></ul>
    </section>
    <section class="catalog" id="foreign" aria-labelledby="foreign-title">
      <h2 id="foreign-title">${label("foreignTitle")}</h2>
      <p>${label("foreignText")}</p>
      <ul class="tiles">${models.filter(({ foreign }) => foreign).map((model) => renderTile(model, 6)).join("")}</ul>
    </section>`;
  renderRareGrid();
}

function renderRareArticle(model) {
  const index = rareModels.indexOf(model);
  const previous = rareModels[(index + rareModels.length - 1) % rareModels.length];
  const next = rareModels[(index + 1) % rareModels.length];
  const [baseModelId, baseGenerationId] = (model.base || "").split("/");
  const base = models.find(({ id }) => id === baseModelId)?.generations.find(({ id }) => id === baseGenerationId);
  const facts = [
    ["factEngine", escapeHtml(model.engine)],
    ["factPower", label("hp", { n: model.power })],
    ...(model.torque ? [["factTorque", label("nm", { n: model.torque })]] : []),
    ...(model.accel ? [["factAccel", label("seconds", { n: formatNumber(model.accel) })]] : []),
    ["factMade", madeLabel(model)]
  ];
  main.innerHTML = `
    <article>
      <header class="article-head">
        <div class="article-title">
          <a class="back" href="#/rare">${arrow("left")}${label("backToRare")}</a>
          <h1>${escapeHtml(model.name)}</h1>
          <p id="generation-line">${escapeHtml(model.years)}</p>
          <dl>${facts.map(([key, value]) => `<div><dt>${label(key)}</dt><dd>${value}</dd></div>`).join("")}</dl>
        </div>
        <div id="photos">${model.photos.length ? renderPhotos({ id: "rare" }, model) : `<div class="no-photo">${renderDrawing(model.kind, carColor)}<p>${label("noPhoto")}</p></div>`}</div>
      </header>
      <div class="rare-text">
        <h2>${label("special")}</h2>
        ${model.text[language].map((text) => `<p>${escapeHtml(text)}</p>`).join("")}
        ${base ? `<p><a class="button" href="#/${model.base}">${label("regularVersion")}: ${escapeHtml(base.name)}</a></p>` : ""}
        <p class="source">${label("checked")} <a href="${escapeHtml(model.source)}" target="_blank" rel="noopener noreferrer">Wikipedia</a>.</p>
      </div>
      <nav class="neighbours">
        <a href="#/rare/${previous.id}">${arrow("left")}<span><small>${label("previousModel")}</small><b>${escapeHtml(previous.name)}</b></span></a>
        <a href="#/rare/${next.id}"><span><small>${label("nextModel")}</small><b>${escapeHtml(next.name)}</b></span>${arrow("right")}</a>
      </nav>
    </article>`;
  attachGallery(model.photos);
}

/* Choice of generation */

function renderChoice(model) {
  main.innerHTML = `
    <section class="choice">
      ${model.foreign
        ? `<a class="back" href="#/rare">${arrow("left")}${label("backToRare")}</a>`
        : `<a class="back" href="#/models">${arrow("left")}${label("backToModels")}</a>`}
      <h1>${escapeHtml(model.name)}</h1>
      <p>${label("chooseGeneration")}</p>
      <ul class="grid">${model.generations.map((generation) => `<li><a class="card" href="#/${model.id}/${generation.id}">
        <span class="card-picture">${generation.photos.length ? `<img src="${escapeHtml(generation.photos[0].url)}" alt="" loading="lazy" decoding="async">` : renderDrawing(drawingKind(model), carColor)}</span>
        <b>${escapeHtml(generation.name)}</b>
        <span class="card-note">${formatYears(generation.years)}</span>
      </a></li>`).join("")}</ul>
    </section>`;
}

/* Article */

function renderPhotos(model, generation) {
  const { photos } = generation;
  if (!photos.length) {
    // File names help whoever adds photos, so they are shown only on the local server.
    const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
    return `<div class="no-photo">${renderDrawing(drawingKind(model), carColor)}<p>${label("noPhoto")}</p>
      ${isLocal ? `<code>${label("photoPaths")}: public/images/cars/${model.id}/${generation.id}/1.webp … 4.webp</code>` : ""}</div>`;
  }
  return `<div class="gallery" data-index="0">
    <img src="${escapeHtml(photos[0].url)}" alt="${escapeHtml(photos[0].title)}">
    ${photos.length > 1 ? `<div class="gallery-bar">
      <button type="button" data-step="-1" aria-label="${label("previousPhoto")}">${arrow("left")}</button>
      <span aria-live="polite">1 / ${photos.length}</span>
      <button type="button" data-step="1" aria-label="${label("nextPhoto")}">${arrow("right")}</button>
    </div>` : ""}
  </div>
  <p class="credit">${renderCredit(photos[0])}</p>`;
}

function renderCredit({ credit }) {
  if (!credit) return "";
  const license = credit.licenseUrl
    ? `<a href="${escapeHtml(credit.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(credit.license)}</a>`
    : escapeHtml(credit.license);
  return `${label("photo")}: <a href="${escapeHtml(credit.source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(credit.author)}</a>, ${license}`;
}

function arrow(direction) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${direction === "left" ? "M19 12H5m6-6-6 6 6 6" : "M5 12h14m-6-6 6 6-6 6"}"/></svg>`;
}

function attachGallery(photos) {
  const gallery = $(".gallery");
  if (!gallery) return;
  const image = $("img", gallery);
  let index = 0;
  let touchStart = null;
  function show(step) {
    index = (index + step + photos.length) % photos.length;
    image.src = photos[index].url;
    $(".credit").innerHTML = renderCredit(photos[index]);
    const counter = $("span", gallery);
    if (counter) counter.textContent = `${index + 1} / ${photos.length}`;
  }
  gallery.addEventListener("click", (event) => {
    const button = event.target.closest("[data-step]");
    if (button) show(Number(button.dataset.step));
  });
  gallery.addEventListener("touchstart", (event) => { touchStart = event.changedTouches[0].clientX; }, { passive: true });
  gallery.addEventListener("touchend", (event) => {
    const distance = event.changedTouches[0].clientX - touchStart;
    if (Math.abs(distance) > 40) show(distance < 0 ? 1 : -1);
  }, { passive: true });
}

function renderBlocks(blocks) {
  const render = ({ type, text }) => (type === "h" ? `<h3>${escapeHtml(text)}</h3>` : `<p>${escapeHtml(text)}</p>`);
  // Long sections open on demand; a subheading is never left at the end of the visible part.
  let visible = blocks.length > 5 ? 3 : blocks.length;
  while (visible < blocks.length && blocks[visible - 1].type === "h") visible += 1;
  const rest = blocks.slice(visible);
  return blocks.slice(0, visible).map(render).join("")
    + (rest.length ? `<details><summary>${label("readMore")}</summary>${rest.map(render).join("")}</details>` : "");
}

function renderContents(article) {
  const items = [
    ...(article?.sections || [{ title: "" }]).map(({ title }, index) => [`text-${index}`, title || t("overview")]),
    ["generations", t("generations")],
    ["advice", t("advice")]
  ];
  $("#contents").innerHTML = items.map(([id, title]) => `<li><a href="#${id}" data-scroll="${id}">${escapeHtml(title)}</a></li>`).join("");
}

async function fillArticle(model) {
  const container = $("#article-text");
  const requestedLanguage = language;
  container.innerHTML = `<div class="skeleton" role="status" aria-label="${label("loading")}"><i></i><i></i><i></i><i></i></div>`;
  let article = null;
  try {
    article = await getArticle(model, requestedLanguage);
  } catch {
    // Shown below with a retry button.
  }
  if (!container.isConnected || language !== requestedLanguage) return;
  renderContents(article);
  if (!article) {
    container.innerHTML = `<section id="text-0"><h2>${label("overview")}</h2><p>${label("articleFailed")}</p><button class="button" type="button" id="retry">${label("retry")}</button></section>`;
    $("#retry").addEventListener("click", () => fillArticle(model));
    return;
  }
  container.lang = article.language;
  container.innerHTML = article.sections.map(({ title, blocks }, index) => `
    <section id="text-${index}"><h2>${title ? escapeHtml(title) : label("overview")}</h2>${renderBlocks(blocks)}</section>`).join("");
  $("#article-source").innerHTML = `${article.language === language ? "" : `${label("englishOnly")} `}${label("source")}
    <a href="${escapeHtml(article.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(article.title)}</a>,
    <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">${label("license")}</a>.`;
}

// The part that depends on the chosen generation.
function renderGeneration(model, generation) {
  $("#photos").innerHTML = renderPhotos(model, generation);
  attachGallery(generation.photos);
  $("#generation-line").innerHTML = `${escapeHtml(generation.name)}, ${formatYears(generation.years)}`;
  $("#rare-versions").innerHTML = rareModels
    .filter(({ base }) => base === `${model.id}/${generation.id}`)
    .map(({ id, name }) => `<a href="#/rare/${id}">${label("rareVersion")}: ${escapeHtml(name)}</a>`).join("");
  for (const link of document.querySelectorAll("[data-generation]")) {
    if (link.dataset.generation === generation.id) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}

function renderArticle(model, generation) {
  const period = getPeriod(model);
  const notes = editorialNotes[language][model.vehicleClass] || editorialNotes[language].default;
  const neighbours = models.filter(({ foreign }) => foreign === model.foreign);
  const index = neighbours.indexOf(model);
  const previous = neighbours[(index + neighbours.length - 1) % neighbours.length];
  const next = neighbours[(index + 1) % neighbours.length];
  const list = (items) => `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  const facts = [
    ["factClass", escapeHtml(t("bodies")[model.vehicleClass])],
    ["factYears", formatYears(period.years)],
    ["factGenerations", model.generations.length],
    ["factStatus", label(period.isCurrent ? "inProduction" : "discontinued")]
  ];
  main.innerHTML = `
    <article>
      <header class="article-head">
        <div class="article-title">
          ${model.generations.length > 1
            ? `<a class="back" href="#/${model.id}">${arrow("left")}${label("backToGenerations")}</a>`
            : `<a class="back" href="#/models">${arrow("left")}${label("backToModels")}</a>`}
          <h1>${escapeHtml(model.name)}</h1>
          <p id="generation-line"></p>
          <p id="rare-versions"></p>
          <dl>${facts.map(([key, value]) => `<div><dt>${label(key)}</dt><dd>${value}</dd></div>`).join("")}</dl>
        </div>
        <div id="photos"></div>
      </header>
      <div class="article-body">
        <nav class="contents" aria-label="${label("contents")}"><h2>${label("contents")}</h2><ol id="contents"></ol></nav>
        <div class="text">
          <div id="article-text"></div>
          <p class="source" id="article-source"></p>
          <section id="generations"><h2>${label("generations")}</h2>
            <ul class="generations">${model.generations.map((item) => `
              <li><a href="#/${model.id}/${item.id}" data-generation="${item.id}"><b>${escapeHtml(item.name)}</b><span>${formatYears(item.years)}</span></a></li>`).join("")}</ul>
          </section>
          <section id="advice"><h2>${label("advice")}</h2>
            <div class="advice"><div><h3>${label("strengths")}</h3>${list(notes.slice(0, 2))}</div><div><h3>${label("tradeoffs")}</h3>${list(notes.slice(2))}</div></div>
            <p class="source">${label("factsNote")}</p>
          </section>
        </div>
      </div>
      <nav class="neighbours">
        <a href="#/${previous.id}">${arrow("left")}<span><small>${label("previousModel")}</small><b>${escapeHtml(previous.name)}</b></span></a>
        <a href="#/${next.id}"><span><small>${label("nextModel")}</small><b>${escapeHtml(next.name)}</b></span>${arrow("right")}</a>
      </nav>
    </article>`;
  renderContents(null);
  renderGeneration(model, generation);
  fillArticle(model);
}

/* Routing and language */

function route() {
  const homeSections = { models: "catalog", era: "era" };
  const [modelId, generationId] = location.hash.replace(/^#\/?/, "").split("/");
  const isRarePage = modelId === "rare" && Boolean(models);
  const isRare = isRarePage || Boolean(models?.find(({ id }) => id === modelId)?.foreign);
  const rareModel = isRarePage && rareModels.find(({ id }) => id === generationId);
  const isRareHome = isRarePage && !generationId;
  document.body.classList.toggle("is-rare", isRare);
  const isHome = !modelId || Boolean(homeSections[modelId]) || !models;
  const model = isHome ? null : models.find(({ id }) => id === modelId);
  // A model with a single generation has nothing to choose from.
  const generation = model && (model.generations.length === 1
    ? model.generations[0]
    : model.generations.find(({ id }) => id === generationId));
  document.body.classList.toggle("is-article", !isHome && !isRareHome);
  document.title = model || rareModel ? `${(model || rareModel).name} — VWCatalog` : isRareHome ? `${t("rareTitle")} — VWCatalog` : t("pageTitle");

  if (generation && shownModel === model) {
    renderGeneration(model, generation);
    scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const isFirstPage = !main.children.length;
  const wasHome = Boolean($(".hero:not(.is-rare-hero)"));
  const update = () => {
    shownModel = generation ? model : null; // the model whose article is open
    if (generation) renderArticle(model, generation);
    else if (model) renderChoice(model);
    else if (rareModel) renderRareArticle(rareModel);
    else if (isRareHome) renderRareHome();
    else if (!isHome) main.innerHTML = `<section class="message"><h1>${label("notFound")}</h1><a class="button" href="#/models">${label("backToModels")}</a></section>`;
    else if (!wasHome) renderHome();
    if (homeSections[modelId] && models) $(`#${homeSections[modelId]}`).scrollIntoView({ behavior: wasHome ? "smooth" : "instant" });
    else scrollTo({ top: 0, behavior: "instant" });
    if (!isFirstPage && !isHome) main.focus({ preventScroll: true });
  };
  if (document.startViewTransition && !isFirstPage && !(isHome && wasHome)) document.startViewTransition(update);
  else update();
}

function setLanguage(value) {
  language = translations[value] ? value : "en";
  for (const option of languageList.querySelectorAll("button")) {
    const isCurrent = option.dataset.language === language;
    option.setAttribute("aria-pressed", String(isCurrent));
    if (isCurrent) $("#language-name").textContent = option.textContent;
  }
  document.documentElement.lang = language;
  $("meta[name=description]").content = t("pageDescription");
  for (const element of document.querySelectorAll("[data-i18n]")) element.textContent = t(element.dataset.i18n);
  for (const element of document.querySelectorAll("[data-i18n-aria]")) element.setAttribute("aria-label", t(element.dataset.i18nAria));
  redraw();
}

function redraw() {
  main.innerHTML = "";
  shownModel = null;
  route();
}

main.addEventListener("click", (event) => {
  const sortButton = event.target.closest("[data-sort]");
  if (sortButton) {
    rareSort = sortButton.dataset.sort;
    renderRareGrid();
  }
  const shift = event.target.closest("[data-shift]");
  if (shift) $("#newcomers").scrollBy({ left: Number(shift.dataset.shift) * $("#newcomers").clientWidth * 0.8, behavior: "smooth" });
  const link = event.target.closest("[data-scroll]");
  if (link) {
    event.preventDefault(); // the address keeps the model, not the section
    document.getElementById(link.dataset.scroll)?.scrollIntoView({ behavior: "smooth" });
  }
});
function toggleLanguages(open) {
  languageList.hidden = !open;
  languageButton.setAttribute("aria-expanded", String(open));
}
languageButton.addEventListener("click", () => toggleLanguages(languageList.hidden));
languageList.addEventListener("click", (event) => {
  const option = event.target.closest("[data-language]");
  if (!option) return;
  toggleLanguages(false);
  languageButton.focus();
  localStorage.setItem(storageKey, option.dataset.language);
  setLanguage(option.dataset.language);
});
languageMenu.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    toggleLanguages(false);
    languageButton.focus();
  } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
    event.preventDefault();
    toggleLanguages(true);
    const options = [...languageList.querySelectorAll("button")];
    const index = options.indexOf(document.activeElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    options[index < 0 ? (step > 0 ? 0 : options.length - 1) : (index + step + options.length) % options.length].focus();
  }
});
document.addEventListener("click", (event) => {
  if (!languageMenu.contains(event.target)) toggleLanguages(false);
});
languageMenu.addEventListener("focusout", (event) => {
  if (event.relatedTarget && !languageMenu.contains(event.relatedTarget)) toggleLanguages(false);
});
// The address does not change when the same section is chosen again, so scroll to it here.
$(".site-header nav").addEventListener("click", (event) => {
  if (event.target.getAttribute("href") === location.hash) route();
});
$("#about-link").addEventListener("click", (event) => {
  event.preventDefault();
  $("#site-footer").scrollIntoView({ behavior: "smooth" });
});
addEventListener("hashchange", route);
// On the home pages the header is a part of the hero until the page is scrolled.
const updateHeader = () => document.body.classList.toggle("is-scrolled", scrollY > 10);
addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

async function start() {
  const saved = localStorage.getItem(storageKey);
  setLanguage(saved || navigator.languages.map((code) => code.slice(0, 2)).find((code) => translations[code]) || "en");
  try {
    const response = await fetch("catalog.json");
    if (!response.ok) throw new Error(`Catalog returned HTTP ${response.status}.`);
    const catalogModels = await response.json();
    // The main catalog works even if the rare models cannot be loaded.
    rareModels = await fetch("rare.json").then((answer) => (answer.ok ? answer.json() : [])).catch(() => []);
    models = catalogModels;
  } catch {
    loadFailed = true;
  }
  redraw();
}

start();
