const assert = require("node:assert/strict");
const { access, mkdir, mkdtemp, readFile, rm, rmdir, unlink, writeFile } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const vm = require("node:vm");
const build = require("../build");
const { buildCatalog } = require("../catalog");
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
  const directory = path.join(__dirname, "..", "public", "images", "cars", "golf", "golf-v");
  const created = [];
  const createdDirectory = await mkdir(directory, { recursive: true });
  try {
    for (const name of ["3.png", "2.jpg", "1.jpg", "1.webp", "5.webp", "note.txt"]) {
      await writeFile(path.join(directory, name), name, { flag: "wx" });
      created.push(name);
    }
    const golf = (await buildCatalog()).find((model) => model.id === "golf");
    assert.deepEqual(golf.generations.find(({ id }) => id === "golf-v").photos.map(({ url }) => url), [
      "images/cars/golf/golf-v/1.webp",
      "images/cars/golf/golf-v/2.jpg",
      "images/cars/golf/golf-v/3.png"
    ]);
  } finally {
    for (const name of created) await unlink(path.join(directory, name));
    if (createdDirectory) await rmdir(directory);
  }
});

async function loadWikipedia(fetch) {
  const context = vm.createContext({ AbortSignal, URLSearchParams, fetch });
  vm.runInContext(await readFile(path.join(dist, "wikipedia.js"), "utf8"), context);
  return context.getWikipediaSummary;
}

const article = (title, language) => Response.json({
  title,
  extract: `About ${title}`,
  content_urls: { desktop: { page: `https://${language}.wikipedia.org/wiki/${title}` } }
});

test("overview uses the selected language and is requested once", async () => {
  const requests = [];
  const getSummary = await loadWikipedia(async (url) => {
    requests.push(url);
    return article("Volkswagen Golf", "uk");
  });
  const golf = { id: "golf", name: "Golf" };
  const summary = await getSummary(golf, "uk");
  await getSummary(golf, "uk");
  assert.equal(summary.extract, "About Volkswagen Golf");
  assert.equal(summary.language, "uk");
  assert.equal(summary.license, "CC BY-SA");
  assert.deepEqual(requests, ["https://uk.wikipedia.org/api/rest_v1/page/summary/Volkswagen_Golf"]);
});

test("overview falls back to search and then to English", async () => {
  const getSummary = await loadWikipedia(async (url) => {
    if (url.startsWith("https://uk.") && url.includes("list=search")) return Response.json({ query: { search: [] } });
    if (url.startsWith("https://en.")) return article("Volkswagen Fox", "en");
    return new Response("", { status: 404 });
  });
  assert.equal((await getSummary({ id: "fox", name: "Fox" }, "uk")).language, "en");
});

test("missing overview is reported and can be retried", async () => {
  let online = false;
  const getSummary = await loadWikipedia(async () => (online ? article("Volkswagen Lupo", "en") : new Response("", { status: 404 })));
  const lupo = { id: "lupo", name: "Lupo" };
  await assert.rejects(getSummary(lupo, "ru"), /No Wikipedia overview/);
  online = true;
  assert.equal((await getSummary(lupo, "ru")).title, "Volkswagen Lupo");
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
  assert.match(html, /VWCatalog/);
  assert.match(html, /id="language-select"/);
  assert.match(html, /class="support-button"/);
  assert.match(html, /id="support-button"/);
  assert.match(html, /data-i18n-aria="supportCreator"/);
  assert.match(html, /data-i18n="supportCreator">Support creator/);
  assert.match(html, /id="support-dialog"/);
  assert.match(html, /id="support-amount" type="number" min="1"/);
  assert.match(html, /data-i18n="paymentComingSoon"/);
  assert.match(html, /value="en">English/);
  assert.match(html, /value="uk">Українська/);
  assert.match(html, /value="ru">Русский/);
  assert.match(html, /id="language-trigger"/);
  assert.match(html, /id="language-menu"/);
  assert.match(html, /data-language-option="en"/);
  assert.match(html, /data-language-option="uk"/);
  assert.match(html, /data-language-option="ru"/);
  assert.match(html, /id="vehicle-search-form"/);
  assert.match(html, /<select id="model-select"/);
  assert.match(html, /<select id="generation-select"/);
  assert.match(html, /class="site-nav"/);
  assert.match(html, /class="hero-cta" href="#model-finder"/);
  assert.match(html, /data-i18n="generation">Generation/);
  assert.match(html, /class="hero-vehicle" src="images\/vw-phaeton\.webp"/);
  assert.doesNotMatch(html, /<datalist|id="vehicle-search"|id="vehicle-select"/);
  assert.match(html, /src="vehicles\.js"/);
  assert.match(html, /src="wikipedia\.js"/);
  assert.doesNotMatch(html, /(?:src|href)="\//);
  assert.doesNotMatch(html, /page-wheel|wheel-grid|wheel-search/);
  assert.equal((html.match(/class="brand-mark" src="images\/vwlogo\.webp"/g) || []).length, 2);
  assert.match(html, /VW<span class="brand-accent">Catalog<\/span>/);
  assert.doesNotMatch(html, /VWwheelCatalog/);
  assert.match(html, /data-i18n="independentDisclaimer"/);
  assert.doesNotMatch(html, /how-it-works|how-section/);
});
