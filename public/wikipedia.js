// Model overviews from Wikipedia, requested directly by the browser.
const wikipediaTitles = { up: "Volkswagen_up!" };
const wikipediaCache = new Map();

async function fetchWikipediaJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Wikipedia returned HTTP ${response.status}.`);
  return response.json();
}

async function fetchWikipediaSummary(title, language) {
  const summary = await fetchWikipediaJson(
    `https://${language}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
  );
  const url = summary.content_urls?.desktop?.page;
  if (!summary.extract || !url) return null;
  return {
    title: summary.title,
    extract: summary.extract,
    url,
    language,
    license: "CC BY-SA",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/"
  };
}

async function findWikipediaTitle(name, language) {
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: `"Volkswagen ${name}"`,
    srlimit: "5",
    format: "json",
    origin: "*" // lets the browser read the answer
  });
  const search = await fetchWikipediaJson(`https://${language}.wikipedia.org/w/api.php?${params}`);
  return search.query?.search?.find((item) => (
    item.title.toLocaleLowerCase().includes(name.toLocaleLowerCase())
  ))?.title;
}

// Known title, then the usual one, then search, then the same in English.
async function loadWikipediaSummary(model, language) {
  const name = model.name.split("/")[0].split("(")[0].trim();
  const usualTitle = `Volkswagen_${name.replace(/\s+/g, "_")}`;

  for (const title of new Set([wikipediaTitles[model.id] || usualTitle, usualTitle])) {
    const summary = await fetchWikipediaSummary(title, language).catch(() => null);
    if (summary) return summary;
  }

  const foundTitle = await findWikipediaTitle(name, language).catch(() => null);
  const summary = foundTitle && await fetchWikipediaSummary(foundTitle, language).catch(() => null);
  if (summary) return summary;

  if (language !== "en") return loadWikipediaSummary(model, "en");
  throw new Error("No Wikipedia overview was found for this model.");
}

function getWikipediaSummary(model, language) {
  const key = `${language}:${model.id}`;
  if (!wikipediaCache.has(key)) {
    wikipediaCache.set(key, loadWikipediaSummary(model, language).catch((error) => {
      wikipediaCache.delete(key);
      throw error;
    }));
  }
  return wikipediaCache.get(key);
}
