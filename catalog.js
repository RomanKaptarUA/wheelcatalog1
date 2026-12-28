const path = require("node:path");
const { readdir } = require("node:fs/promises");
const catalog = require("./data/catalog.json");

const vehicleImageDirectory = path.join(__dirname, "public", "images", "cars");
const localPhotoExtensions = new Map([["webp", 0], ["jpg", 1], ["jpeg", 2], ["png", 3]]);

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
async function findPhotos(model, generation) {
  let entries;
  try {
    entries = await readdir(path.join(vehicleImageDirectory, model.id, generation.id), { withFileTypes: true });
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
      url: `images/cars/${model.id}/${generation.id}/${filename}`
    }));
}

// Everything the page needs, served as catalog.json.
async function buildCatalog() {
  const models = catalog.brands.flatMap((brand) => brand.models);
  return Promise.all(models.map(async (model) => ({
    id: model.id,
    name: model.name,
    vehicleClass: getVehicleClass(model),
    generations: await Promise.all(model.generations.map(async (generation) => ({
      id: generation.id,
      name: generation.name,
      years: generation.years,
      photos: await findPhotos(model, generation)
    })))
  })));
}

module.exports = { buildCatalog };
