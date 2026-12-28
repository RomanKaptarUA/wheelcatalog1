const path = require("node:path");
const { access, readFile, readdir } = require("node:fs/promises");

// Read on every request, so the local server shows changes without a restart
// and survives a file that is being saved at that moment.
async function readData(name) {
  return JSON.parse(await readFile(path.join(__dirname, "data", name), "utf8"));
}

const vehicleImageDirectory = path.join(__dirname, "public", "images", "cars");
const localPhotoExtensions = new Map([["webp", 0], ["jpg", 1], ["jpeg", 2], ["png", 3]]);

// The catalog shows the most popular models first; models not listed here go last.
const popularity = [
  "passat", "golf", "touareg", "tiguan", "polo", "jetta", "transporter", "caddy", "phaeton", "arteon",
  "t-roc", "multivan", "amarok", "beetle", "scirocco", "bora", "t-cross", "crafter", "corrado", "california",
  "caravelle", "up", "atlas", "tayron", "taigo", "lupo", "fox", "lt", "magotan", "sagitar", "lavida"
];

// Made mainly for China and America: the site shows them among the rare models.
const foreignModels = new Set(["atlas", "magotan", "sagitar", "lavida"]);

// The catalog tile shows a well-used generation, not the newest one: these, or the one closest to 2003.
const coverGenerations = {
  passat: "passat-b5", golf: "golf-v", polo: "polo-6n", jetta: "jetta-mk6", transporter: "transporter-t5",
  beetle: "beetle-type-1", scirocco: "scirocco-2", lt: "lt-i", amarok: "amarok-i", multivan: "multivan-t4", caravelle: "caravelle-t4"
};

const vehicleClasses = {
  compact: new Set(["beetle", "bora", "fox", "golf", "jetta", "lavida", "lupo", "polo", "sagitar", "up"]),
  sedan: new Set(["arteon", "magotan", "passat", "phaeton"]),
  suv: new Set(["atlas", "t-cross", "t-roc", "taigo", "tayron", "tiguan", "touareg"]),
  van: new Set(["caddy", "california", "caravelle", "crafter", "multivan", "transporter"]),
  pickup: new Set(["amarok"]),
  sports: new Set(["corrado", "scirocco"]),
  utility: new Set(["lt"])
};

function getVehicleClass(model) {
  return Object.entries(vehicleClasses).find(([, modelIds]) => modelIds.has(model.id))?.[0] || "other";
}

// Up to four photos named 1–4; WebP wins when a number exists in several formats.
async function findPhotos(model, generation, imageDirectory, photoCredits) {
  let entries;
  try {
    entries = await readdir(path.join(imageDirectory, model.id, generation.id), { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }

  const candidates = entries.flatMap((entry) => {
    const match = entry.isFile() && entry.name.match(/^([1-4])\.(webp|jpg|jpeg|png)$/i);
    if (!match) return [];
    return [{
      filename: entry.name,
      order: Number(match[1]),
      priority: localPhotoExtensions.get(match[2].toLowerCase())
    }];
  });
  candidates.sort((left, right) => left.order - right.order || left.priority - right.priority);

  return candidates
    .filter((candidate, index) => candidate.order !== candidates[index - 1]?.order)
    .map(({ filename }) => ({
      title: `${model.name} ${generation.name}`,
      url: `images/cars/${model.id}/${generation.id}/${filename}`,
      credit: photoCredits[`${model.id}/${generation.id}/${filename}`]
    }));
}

// A car on a transparent background, used in the hero and on the catalog tile.
async function findCutout(model, generation, imageDirectory) {
  const file = `${model.id}/${generation.id}/cutout.webp`;
  return access(path.join(imageDirectory, file)).then(() => `images/cars/${file}`, () => undefined);
}

function getCover(model, generations) {
  const distance = ({ years }) => Math.abs(parseInt(years, 10) - 2003);
  const byAge = generations.filter(({ photos }) => photos.length).sort((left, right) => distance(left) - distance(right));
  return (byAge.find(({ id }) => id === coverGenerations[model.id]) || byAge[0])?.photos[0].url;
}

// Everything the page needs, served as catalog.json.
async function buildCatalog(imageDirectory = vehicleImageDirectory) {
  const [catalog, photoCredits] = await Promise.all([readData("catalog.json"), readData("photo-credits.json")]);
  const rank = ({ id }) => (popularity.includes(id) ? popularity.indexOf(id) : popularity.length);
  const models = catalog.brands.flatMap((brand) => brand.models).sort((left, right) => rank(left) - rank(right));
  return Promise.all(models.map(async (model) => {
    const generations = await Promise.all(model.generations.map(async (generation) => ({
      id: generation.id,
      name: generation.name,
      years: generation.years,
      cutout: await findCutout(model, generation, imageDirectory),
      photos: await findPhotos(model, generation, imageDirectory, photoCredits)
    })));
    return {
      id: model.id,
      name: model.name,
      vehicleClass: getVehicleClass(model),
      foreign: foreignModels.has(model.id),
      articles: model.articles,
      cover: getCover(model, generations),
      generations
    };
  }));
}

// The encyclopedia of rare models, served as rare.json. Photos are in public/images/cars/rare/<id>/.
async function buildRare(imageDirectory = vehicleImageDirectory) {
  const [rareModels, photoCredits] = await Promise.all([readData("rare.json"), readData("photo-credits.json")]);
  const folder = { id: "rare", name: "Volkswagen" };
  return Promise.all(rareModels.map(async (model) => ({
    ...model,
    cutout: await findCutout(folder, model, imageDirectory),
    photos: await findPhotos(folder, model, imageDirectory, photoCredits)
  })));
}

module.exports = { buildCatalog, buildRare };
