// Local development only. The published site is static, see build.js.
const express = require("express");
const path = require("node:path");
const { buildCatalog, buildRare } = require("./catalog");

const app = express();
const port = Number(process.env.PORT) || 3000;

app.disable("x-powered-by");
app.use(express.static(path.join(__dirname, "public")));
app.get("/catalog.json", async (_request, response) => {
  response.json(await buildCatalog());
});
app.get("/rare.json", async (_request, response) => {
  response.json(await buildRare());
});

if (require.main === module) {
  app.listen(port, (error) => {
    if (!error) console.log(`VWCatalog running at http://localhost:${port}`);
    else if (error.code === "EADDRINUSE") console.log(`The site is already open at http://localhost:${port}. No second server is needed.`);
    else throw error;
  });
}

module.exports = app;
