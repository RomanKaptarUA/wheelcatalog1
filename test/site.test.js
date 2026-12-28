const assert = require("node:assert/strict");
const { access, mkdir, mkdtemp, readFile, rm, writeFile } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const vm = require("node:vm");
const build = require("../build");
const { buildCatalog, buildRare } = require("../catalog");
const app = require("../server");

let dist;

before(async () => {
  dist = await mkdtemp(path.join(os.tmpdir(), "vwcatalog-"));
  await build(dist);
});

after(() => rm(dist, { recursive: true, force: true }));

test("built catalog lists models, generations, and existing photos", async () => {
  const models = JSON.parse(await readFile(path.join(dist, "catalog.json"), "utf8"));
  const expectedModels = [
    "polo", "golf", "jetta", "bora", "passat", "arteon", "scirocco",
    "beetle", "corrado", "phaeton", "up", "lupo", "fox", "lavida", "sagitar",
    "magotan", "tiguan", "touareg", "t-roc", "t-cross", "taigo", "atlas", "tayron",
    "transporter", "multivan", "caravelle", "california", "caddy", "amarok", "crafter", "lt"
  ];
  assert.deepEqual(models.map((model) => model.id).sort(), expectedModels.sort());

  const golf = models.find((model) => model.id === "golf");
  assert.equal(golf.vehicleClass, "compact");
  const golfV = golf.generations.find((generation) => generation.id === "golf-v");
  assert.equal(golfV.name, "Golf V");
  assert.equal(golfV.years, "2003–2008");
  assert.ok(models.find((model) => model.id === "polo").generations.some(({ id }) => id === "polo-6r"));
  assert.deepEqual(
    models.find((model) => model.id === "transporter").generations.map(({ id }) => id),
    ["transporter-t1", "transporter-t2", "transporter-t3", "transporter-t4", "transporter-t5", "transporter-t6", "transporter-t7"]
  );
  assert.equal(models.some((model) => model.vehicleClass === "other"), false);

  const photos = models.flatMap((model) => model.generations.flatMap((generation) => generation.photos));
  assert.ok(photos.length > 0);
  for (const { url } of photos) await access(path.join(dist, url));
});

test("logo is a transparent WebP image", async () => {
  const logo = await readFile(path.join(dist, "images", "vwlogo.webp"));
  assert.equal(logo.toString("ascii", 12, 16), "VP8L");
  assert.ok(logo.readUInt32LE(21) & 0x10000000);
});

test("photos are ordered, and WebP wins over other formats", async () => {
  const images = await mkdtemp(path.join(os.tmpdir(), "vwcatalog-images-"));
  const directory = path.join(images, "golf", "golf-v");
  try {
    await mkdir(directory, { recursive: true });
    for (const name of ["3.png", "2.jpg", "1.jpg", "1.webp", "5.webp", "note.txt"]) await writeFile(path.join(directory, name), name);
    const golf = (await buildCatalog(images)).find((model) => model.id === "golf");
    assert.deepEqual(golf.generations.find(({ id }) => id === "golf-v").photos.map(({ url }) => url), [
      "images/cars/golf/golf-v/1.webp",
      "images/cars/golf/golf-v/2.jpg",
      "images/cars/golf/golf-v/3.png"
    ]);
    assert.equal(golf.cover, "images/cars/golf/golf-v/1.webp");
  } finally {
    await rm(images, { recursive: true, force: true });
  }
});

async function loadScripts(names, exported, globals = {}) {
  const context = vm.createContext({ AbortSignal, URLSearchParams, ...globals });
  const sources = await Promise.all(names.map((name) => readFile(path.join(dist, name), "utf8")));
  return vm.runInContext(`${sources.join("\n")}\n;(${exported})`, context);
}

const article = (title, language, extract = `About ${title}`) => Response.json({
  query: { pages: [{ title, extract, fullurl: `https://${language}.wikipedia.org/wiki/${title}` }] }
});
const missing = () => Response.json({ query: { pages: [{ title: "x", missing: true }] } });

test("article uses the title from the catalog and is requested once", async () => {
  const requests = [];
  const getArticle = await loadScripts(["articles.js"], "getArticle", { fetch: async (url) => {
    requests.push(new URL(url));
    return article("Volkswagen Käfer", "uk");
  } });
  const beetle = { id: "beetle", name: "Beetle / New Beetle", articles: { uk: "Volkswagen Käfer" } };
  const loaded = await getArticle(beetle, "uk");
  await getArticle(beetle, "uk");
  assert.equal(loaded.language, "uk");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].hostname, "uk.wikipedia.org");
  assert.equal(requests[0].searchParams.get("titles"), "Volkswagen Käfer");
});

test("article is split into sections without references and empty headings", async () => {
  const parseSections = await loadScripts(["articles.js"], "parseSections");
  const sections = parseSections("Intro.\n\n== Golf I ==\nText.\n=== Table ===\n=== GTI ===\nFast.\n== Empty ==\n== Примітки ==\nNote.");
  assert.deepEqual(JSON.parse(JSON.stringify(sections)), [
    { title: "", blocks: [{ type: "p", text: "Intro." }] },
    { title: "Golf I", blocks: [{ type: "p", text: "Text." }, { type: "h", text: "GTI" }, { type: "p", text: "Fast." }] }
  ]);
});

test("article falls back to English", async () => {
  const getArticle = await loadScripts(["articles.js"], "getArticle", {
    fetch: async (url) => (url.startsWith("https://uk.") ? missing() : article("Volkswagen Caravelle", "en"))
  });
  assert.equal((await getArticle({ id: "caravelle", name: "Caravelle" }, "uk")).language, "en");
});

test("missing article is reported and can be retried", async () => {
  let online = false;
  const getArticle = await loadScripts(["articles.js"], "getArticle", { fetch: async () => (online ? article("Volkswagen Lupo", "en") : missing()) });
  const lupo = { id: "lupo", name: "Lupo" };
  await assert.rejects(getArticle(lupo, "ru"), /No Wikipedia article/);
  online = true;
  assert.equal((await getArticle(lupo, "ru")).title, "Volkswagen Lupo");
});

test("every model has an article title", async () => {
  for (const model of await buildCatalog()) assert.ok(model.articles?.en, model.id);
});

test("rare models are complete and point to existing generations", async () => {
  const rare = JSON.parse(await readFile(path.join(dist, "rare.json"), "utf8"));
  assert.deepEqual(rare, JSON.parse(JSON.stringify(await buildRare())));
  assert.deepEqual(rare.slice(0, 2).map(({ id }) => id), ["touareg-r50", "passat-r36"]);
  assert.equal(new Set(rare.map(({ id }) => id)).size, rare.length);
  const generations = (await buildCatalog()).flatMap((model) => model.generations.map(({ id }) => `${model.id}/${id}`));
  for (const model of rare) {
    assert.ok(model.name && model.years && model.engine && model.power && model.source, model.id);
    assert.deepEqual(["en", "uk", "ru"].map((language) => model.text[language].length), [2, 2, 2], model.id);
    if (model.base) assert.ok(generations.includes(model.base), model.base);
    for (const { url } of model.photos) await access(path.join(dist, url));
  }
});

test("models made for other markets are marked", async () => {
  const foreign = (await buildCatalog()).filter((model) => model.foreign).map(({ id }) => id);
  assert.deepEqual(foreign.sort(), ["atlas", "lavida", "magotan", "sagitar"]);
});

test("popular models come first", async () => {
  assert.deepEqual((await buildCatalog()).slice(0, 3).map(({ id }) => id), ["passat", "golf", "touareg"]);
});

test("every credit belongs to a photo and names its author, license, and source", async () => {
  const credits = require("../data/photo-credits.json");
  for (const [file, credit] of Object.entries(credits)) {
    await access(path.join(dist, "images", "cars", file));
    assert.ok(credit.author && credit.license && credit.source, file);
  }
});

test("all languages have the same texts", async () => {
  const translations = await loadScripts(["i18n.js"], "translations");
  const keys = (language) => Object.keys(translations[language]).sort().join();
  assert.equal(keys("uk"), keys("en"));
  assert.equal(keys("ru"), keys("en"));
});

test("local server serves the page and the catalog", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(`${baseUrl}/`)).status, 200);
    const models = await (await fetch(`${baseUrl}/catalog.json`)).json();
    assert.deepEqual(models, JSON.parse(await readFile(path.join(dist, "catalog.json"), "utf8")));
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("the built page has all controls and uses relative paths", async () => {
  const html = await readFile(path.join(dist, "index.html"), "utf8");
  for (const id of ["main", "language-button", "language-list", "site-footer"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /data-language="en" lang="en">English/);
  assert.match(html, /data-language="uk" lang="uk">Українська/);
  assert.match(html, /data-language="ru" lang="ru">Русский/);
  assert.match(html, /data-i18n="disclaimer"/);
  assert.doesNotMatch(html, /(?:src|href)="\//);
  for (const [, file] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) await access(path.join(dist, file));
});

test("page texts used in the markup are translated", async () => {
  const html = await readFile(path.join(dist, "index.html"), "utf8");
  const translations = await loadScripts(["i18n.js"], "translations");
  for (const [, key] of html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) assert.ok(translations.en[key], key);
});
