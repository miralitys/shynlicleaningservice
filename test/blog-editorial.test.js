"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseFragment } = require("parse5");
const { BLOG_ARTICLES } = require("../lib/site/blog-articles");
const history = require("../lib/site/blog-content-history.json");
const retired = require("../lib/site/blog-wave-three-redirects.json");
const plans = require("../lib/site/blog-service-links.json");
const release = require("../lib/site/blog-editorial-release.json");
const waveOnePublishedDates = require("../lib/site/blog-wave-one-published-dates.json");
const { pages: cityServicePages } = require("../lib/site/service-city-data");
const { articleDates, articleParagraphs, textContent, validDate, applyServiceLinks } = require("../lib/site/blog-editorial");
const { startServer, stopServer } = require("./server-test-helpers");
const { inspectHtml } = require("../lib/site/structured-data");

const allowed = new Set(["regular-cleaning", "deep-cleaning", "move-in-move-out-cleaning", "airbnb-cleaning", "commercial-cleaning", "post-construction-cleaning"].map((slug) => `/services/${slug}`));
const priorDate = (article) => waveOnePublishedDates[article.path] || history[article.path].modifiedAt;
const attr = (node, name) => node.attrs?.find((item) => item.name === name)?.value;
function links(node) {
  const result = [];
  function visit(child) {
    if (child.tagName === "a" && attr(child, "data-service-link") === "contextual") result.push(child);
    for (const item of child.childNodes || []) visit(item);
  }
  visit(node);
  return result;
}

test("every article has per-article Git provenance, without assuming every URL was published in April", () => {
  assert.deepEqual(Object.keys(history).sort(), [...BLOG_ARTICLES.map((article) => article.path), ...Object.keys(retired)].sort());
  for (const article of BLOG_ARTICLES) {
    const entry = history[article.path];
    assert.ok(validDate(entry.publishedAt), article.path);
    assert.ok(validDate(entry.modifiedAt), article.path);
    assert.ok(entry.modifiedAt >= entry.publishedAt, article.path);
    for (const evidence of [entry.publicationEvidence, entry.lastContentChangeEvidence]) {
      assert.match(evidence.commit, /^[a-f0-9]{40}$/);
      assert.match(evidence.source, /^lib\/site\//);
      assert.equal(evidence.at.slice(0, 10), evidence === entry.publicationEvidence ? entry.publishedAt : entry.modifiedAt);
    }
    assert.equal(article.publishedAt, entry.publishedAt);
  }
  const revised = BLOG_ARTICLES.find((article) => article.path.endsWith("/safer-cleaning-products-what-to-ask-before-booking"));
  assert.equal(revised.publishedAt, "2026-06-03");
});

test("contextual links use real service URLs, fit separate paragraphs and never occupy a paragraph's first sentence", () => {
  let total = 0;
  let cityTotal = 0;
  const anchors = new Set();
  for (const article of BLOG_ARTICLES) {
    const plan = plans[article.path];
    const paragraphs = articleParagraphs(article.bodyHtml);
    const added = paragraphs.flatMap((paragraph) => links(paragraph).map((link) => ({ paragraph, link })));
    if (!plan.links.length) {
      assert.ok(plan.skipReason, article.path);
      assert.equal(added.length, 0, article.path);
      assert.equal(article.pendingContentUpdate, false, article.path);
      continue;
    }
    assert.equal(article.editorialLinkCount, plan.links.length, article.path);
    assert.ok(added.length > 0 && added.length <= 4, article.path);
    assert.equal(new Set(added.map((item) => item.paragraph)).size, added.length, article.path);
    assert.ok(added.filter(({ link }) => cityServicePages[attr(link, "href")]).length <= 1, article.path);
    for (const { paragraph, link } of added) {
      const href = attr(link, "href");
      if (cityServicePages[href]) cityTotal++;
      else assert.ok(allowed.has(href), `${article.path}: ${href}`);
      assert.equal((paragraph.childNodes || []).filter((node) => node.tagName === "a").length <= 1, true);
      const before = article.bodyHtml.slice(paragraph.sourceCodeLocation.startTag.endOffset, link.sourceCodeLocation.startOffset);
      const precedingText = textContent(parseFragment(before));
      assert.match(precedingText, /[.!?]/, `${article.path}: link before the first sentence ended`);
      assert.ok(textContent(link).trim().length > 1);
      anchors.add(textContent(link).toLowerCase());
      total++;
    }
    assert.equal(applyServiceLinks(article).bodyHtml, article.bodyHtml, article.path);
  }
  assert.equal(total - cityTotal, 364);
  assert.equal(cityTotal, 21);
  assert.ok(anchors.size > 25);
});

test("dates do not claim an unpublished edit was deployed, and a release only updates matching edited bodies", () => {
  const changed = BLOG_ARTICLES.find((article) => article.editorialLinkCount);
  const untouched = BLOG_ARTICLES.find((article) => !article.editorialLinkCount);
  const pending = articleDates(changed, { deployedAt: null, articleBodyHashes: {} });
  assert.equal(pending.modifiedAt, priorDate(changed));
  assert.equal(pending.pendingContentUpdate, true);
  if (release.deployedAt) assert.equal(articleDates(changed, release).modifiedAt, priorDate(changed));
  const simulated = { deployedAt: "2026-10-21", articleBodyHashes: { [changed.path]: changed.editorialBodyHash } };
  const published = articleDates(changed, simulated);
  assert.equal(published.modifiedAt, "2026-10-21");
  assert.equal(published.publishedAt, changed.publishedAt);
  assert.equal(published.updatedLabel, "Updated October 21, 2026");
  assert.equal(published.pendingContentUpdate, false);
  assert.equal(articleDates(untouched, simulated).modifiedAt, priorDate(untouched));
  assert.equal(articleDates(changed, { ...simulated, articleBodyHashes: {} }).modifiedAt, priorDate(changed));
  assert.equal(articleDates(changed, { ...simulated, deployedAt: "2026-02-30" }).modifiedAt, priorDate(changed));
  assert.equal(createHash("sha256").update(changed.bodyHtml).digest("hex"), changed.editorialBodyHash);
});

test("all blog pages expose parsable Article dates and matching sitemap lastmod; Updated appears only for real date differences", async () => {
  const app = await startServer();
  try {
    const sitemap = await (await fetch(app.baseUrl + "/sitemap.xml")).text();
    for (const article of BLOG_ARTICLES) {
      const response = await fetch(app.baseUrl + article.path);
      assert.equal(response.status, 200, article.path);
      const html = await response.text();
      const schemas = inspectHtml(html).scripts.map((script) => JSON.parse(textContent(script)));
      const schema = schemas.find((value) => value["@type"] === "Article" || value["@type"] === "BlogPosting");
      assert.ok(schema, article.path);
      assert.equal(schema.datePublished, article.publishedAt);
      assert.equal(schema.dateModified, article.modifiedAt);
      assert.equal(schema.author.name, "Shynli Cleaning Service");
      assert.equal(schema.author["@type"], "Organization");
      assert.equal(schema.author.url, "https://shynlicleaningservice.com/about-us", article.path);
      assert.ok(html.includes('By <a href="/about-us" rel="author">Shynli Cleaning Service</a>'), article.path);
      assert.equal(schema.publisher.name, "Shynli Cleaning Service");
      assert.equal(schema.publisher.url, "https://shynlicleaningservice.com/", article.path);
      assert.ok(schema.publisher.logo.url.startsWith("https://shynlicleaningservice.com/images/"));
      assert.equal(schema.mainEntityOfPage, `https://shynlicleaningservice.com${article.path}`);
      const nodes = inspectHtml(html).nodes;
      const breadcrumb = nodes.find(node => node.tagName === "nav" && attr(node, "aria-label") === "Breadcrumb");
      assert.ok(breadcrumb, article.path);
      const items = breadcrumb.childNodes.find(node => node.tagName === "ol").childNodes.filter(node => node.tagName === "li");
      const structured = schemas.find(value => value["@type"] === "BreadcrumbList").itemListElement;
      assert.equal(items.length, structured.length, article.path);
      for (let index = 0; index < items.length; index++) {
        const label = items[index].childNodes.find(node => node.tagName === "a" || attr(node, "aria-current") === "page");
        assert.equal(textContent(label), structured[index].name, article.path);
        assert.equal(index + 1, structured[index].position, article.path);
        if (label.tagName === "a") assert.equal(new URL(attr(label, "href"), "https://shynlicleaningservice.com").href, structured[index].item, article.path);
        else assert.equal(attr(label, "aria-current"), "page", article.path);
      }
      const entry = sitemap.split(`<loc>https://shynlicleaningservice.com${article.path}</loc>`)[1]?.split("</url>")[0];
      assert.ok(entry?.includes(`<lastmod>${article.modifiedAt}T00:00:00.000Z</lastmod>`), article.path);
      if (article.modifiedAt === article.publishedAt) {
        assert.doesNotMatch(html, /<time[^>]*>Updated /);
        const label = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" }).format(new Date(`${article.publishedAt}T12:00:00Z`));
        assert.ok(html.includes(`<time datetime="${article.publishedAt}">Published ${label}</time>`), article.path);
      }
      else assert.ok(html.includes(`<time datetime="${article.modifiedAt}">${article.updatedLabel}</time>`), article.path);
      assert.equal((html.match(/<time\b/g) || []).length, 1, article.path);
    }
  } finally {
    await stopServer(app.child);
  }
});

test("a recorded service-link editorial date reaches schema, visible Updated and sitemap before later releases", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shynli-blog-release-"));
  const preload = path.join(directory, "release.cjs");
  const filename = require.resolve("../lib/site/blog-editorial-release.json");
  const waveOneFile = require.resolve("../lib/site/blog-wave-one-release.json");
  const waveTwoFile = require.resolve("../lib/site/blog-wave-two-release.json");
  const simulated = { deployedAt: "2026-10-21", articleBodyHashes: Object.fromEntries(BLOG_ARTICLES.filter((article) => article.editorialLinkCount).map((article) => [article.path, article.editorialBodyHash])) };
  fs.writeFileSync(preload, `
    require.cache[${JSON.stringify(filename)}] = { id: ${JSON.stringify(filename)}, filename: ${JSON.stringify(filename)}, loaded: true, exports: ${JSON.stringify(simulated)} };
    require(${JSON.stringify(waveOneFile)});
    require.cache[${JSON.stringify(waveOneFile)}].exports = { deployedAt: null, articleBodyHashes: {} };
    require(${JSON.stringify(waveTwoFile)});
    require.cache[${JSON.stringify(waveTwoFile)}].exports = { deployedAt: null, articleBodyHashes: {} };
    const threads = require("node:worker_threads");
    const Worker = threads.Worker;
    // The HTML worker normally starts without the parent's test preloads.
    threads.Worker = class extends Worker {
      constructor(file, options) {
        super(file, String(file).endsWith("html-preparation-worker.js")
          ? { ...options, execArgv: ["--require", __filename] } : options);
      }
    };
  `);
  let app;
  try {
    app = await startServer({ nodeArgs: ["--require", preload] });
    const sitemap = await (await fetch(app.baseUrl + "/sitemap.xml")).text();
    for (const article of BLOG_ARTICLES) {
      const expected = [priorDate(article), article.editorialLinkCount ? simulated.deployedAt : ""].sort().at(-1);
      const html = await (await fetch(app.baseUrl + article.path)).text();
      const schemas = inspectHtml(html).scripts.map((script) => JSON.parse(textContent(script)));
      const schema = schemas.find((value) => value["@type"] === "Article");
      assert.equal(schema.datePublished, article.publishedAt, article.path);
      assert.equal(schema.dateModified, expected, article.path);
      const entry = sitemap.split(`<loc>https://shynlicleaningservice.com${article.path}</loc>`)[1]?.split("</url>")[0];
      assert.ok(entry?.includes(`<lastmod>${expected}T00:00:00.000Z</lastmod>`), article.path);
      if (expected !== article.publishedAt) {
        const label = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" })
          .format(new Date(`${expected}T12:00:00Z`));
        assert.ok(html.includes(`<time datetime="${expected}">Updated ${label}</time>`), article.path);
      }
    }
    for (const route of ["/blog", ...new Set(BLOG_ARTICLES.map((article) => article.categoryPath))]) {
      const entry = sitemap.split(`<loc>https://shynlicleaningservice.com${route}</loc>`)[1]?.split("</url>")[0];
      const articles = BLOG_ARTICLES.filter(article => route === "/blog" || article.categoryPath === route);
      const expected = articles.flatMap(article => [priorDate(article), article.editorialLinkCount ? simulated.deployedAt : ""]).sort().at(-1);
      assert.ok(entry?.includes(`<lastmod>${expected}T00:00:00.000Z</lastmod>`), route);
    }
  } finally {
    if (app) await stopServer(app.child);
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
