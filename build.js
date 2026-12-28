// Creates the static site in dist/: npm run build
const path = require("node:path");
const { cp, rm, writeFile } = require("node:fs/promises");
const { buildCatalog, buildRare } = require("./catalog");

const publicDirectory = path.join(__dirname, "public");

async function build(outputDirectory = path.join(__dirname, "dist")) {
  await rm(outputDirectory, { recursive: true, force: true, maxRetries: 5 });
  await cp(publicDirectory, outputDirectory, {
    recursive: true,
    filter: (source) => !path.basename(source).startsWith(".")
  });
  await writeFile(path.join(outputDirectory, "catalog.json"), JSON.stringify(await buildCatalog()));
  await writeFile(path.join(outputDirectory, "rare.json"), JSON.stringify(await buildRare()));
}

if (require.main === module) {
  build().then(() => console.log("Site is ready in dist/"));
}

module.exports = build;
