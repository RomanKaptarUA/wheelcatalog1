// Local development only. The published site is static, see build.js.
const express = require("express");
const path = require("node:path");
const { buildCatalog } = require("./catalog");

const app = express();
const port = Number(process.env.PORT) || 3000;

app.disable("x-powered-by");
app.use(express.static(path.join(__dirname, "public")));
app.get("/catalog.json", async (_request, response) => {
  response.json(await buildCatalog());
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`VWCatalog running at http://localhost:${port}`);
  });
}

module.exports = app;
