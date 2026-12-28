// Encyclopedia texts from Wikipedia, requested directly by the browser.
const skippedSections = /^(references|notes|see also|external links|further reading|sources|bibliography|gallery|citations|footnotes|примітки|посилання|джерела|див\. також|дивіться також|література|галерея|виноски|примечания|ссылки|источники|см\. также|литература|галерея|сноски)$/i;
const articleCache = new Map();

async function requestArticle(title, language) {
  const params = new URLSearchParams({
    action: "query",
    prop: "extracts|info|pageprops",
    ppprop: "disambiguation",
    inprop: "url",
    explaintext: "1",
    exsectionformat: "wiki",
    redirects: "1",
    titles: title,
    format: "json",
    formatversion: "2",
    origin: "*" // lets the browser read the answer
  });
  const response = await fetch(`https://${language}.wikipedia.org/w/api.php?${params}`, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`Wikipedia returned HTTP ${response.status}.`);
  const page = (await response.json()).query?.pages?.[0];
  if (!page?.extract || page.pageprops?.disambiguation !== undefined) return null;
  return { title: page.title, url: page.fullurl, language, sections: parseSections(page.extract) };
}

// "== Title ==" starts a section, deeper headings become subheadings inside it.
function parseSections(extract) {
  const sections = [{ title: "", blocks: [] }];
  for (const line of extract.split("\n").map((text) => text.trim()).filter(Boolean)) {
    const heading = line.match(/^(={2,6})\s*(.+?)\s*\1$/);
    if (!heading) sections.at(-1).blocks.push({ type: "p", text: line });
    else if (heading[1].length === 2) sections.push({ title: heading[2], blocks: [] });
    else sections.at(-1).blocks.push({ type: "h", text: heading[2] });
  }
  return sections
    .filter(({ title }) => !skippedSections.test(title))
    // Tables and galleries are not part of the text, so their headings can be left empty.
    .map(({ title, blocks }) => ({ title, blocks: blocks.filter((block, index) => block.type === "p" || blocks[index + 1]?.type === "p") }))
    .filter(({ blocks }) => blocks.length);
}

async function loadArticle(model, language) {
  const usualTitle = `Volkswagen ${model.name.split("/")[0].split("(")[0].trim()}`;
  const attempts = [[model.articles?.[language] || usualTitle, language]];
  if (language !== "en") attempts.push([model.articles?.en || usualTitle, "en"]);
  for (const [title, articleLanguage] of attempts) {
    const article = await requestArticle(title, articleLanguage);
    if (article) return article;
  }
  throw new Error("No Wikipedia article was found for this model.");
}

function getArticle(model, language) {
  const key = `${language}:${model.id}`;
  if (!articleCache.has(key)) {
    articleCache.set(key, loadArticle(model, language).catch((error) => {
      articleCache.delete(key);
      throw error;
    }));
  }
  return articleCache.get(key);
}
