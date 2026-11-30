"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const test = require("node:test");
const { BLOG_ARTICLES } = require("../lib/site/blog-articles");
const { inspectHtml } = require("../lib/site/structured-data");
const { textContent } = require("../lib/site/blog-editorial");
const { applyWaveOneDates } = require("../lib/site/blog-wave-one-release");
const { startServer, stopServer } = require("./server-test-helpers");
const release = require("../lib/site/blog-wave-one-release.json");

const run = promisify(execFile);
const marker = path.resolve(__dirname, "../scripts/mark-blog-wave-one-deployment.js");
const releasePath = require.resolve("../lib/site/blog-wave-one-release.json");
const origin = "https://shynlicleaningservice.com";
const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const hash = (body) => createHash("sha256").update(body).digest("hex");
const dateLabel = (date) => new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago", year: "numeric", month: "long", day: "numeric",
}).format(new Date(`${date}T12:00:00Z`));

test("a Wave 2 release only advances the 145 changed article paths", () => {
  const { applyWaveTwoDates } = require("../lib/site/blog-wave-one-release");
  const waveTwo = require("../lib/site/blog-wave-two-release.json");
  assert.equal(Object.keys(waveTwo.articleBodyHashes).length, 145);
  const date = "2026-12-01";
  for (const article of BLOG_ARTICLES) {
    const baseline = { ...article, modifiedAt: "2026-11-30" };
    const preview = applyWaveTwoDates(baseline, { ...waveTwo, deployedAt: date });
    assert.equal(preview.publishedAt, baseline.publishedAt, article.path);
    assert.equal(preview.modifiedAt, Object.hasOwn(waveTwo.articleBodyHashes, article.path) ? date : baseline.modifiedAt, article.path);
  }
});

test("a Wave 3 release only advances the 170 changed article paths", () => {
  const { applyWaveThreeDates } = require("../lib/site/blog-wave-one-release");
  assert.equal(typeof applyWaveThreeDates, "function");
  const waveThree = require("../lib/site/blog-wave-three-release.json");
  assert.equal(Object.keys(waveThree.articleBodyHashes).length, 170);
  const date = "2026-12-01";
  for (const article of BLOG_ARTICLES) {
    const baseline = { ...article, modifiedAt: "2026-11-30" };
    const preview = applyWaveThreeDates(baseline, { ...waveThree, deployedAt: date });
    const scoped = Object.hasOwn(waveThree.articleBodyHashes, article.path);
    assert.equal(preview.publishedAt, baseline.publishedAt, article.path);
    assert.equal(preview.modifiedAt, scoped ? date : baseline.modifiedAt, article.path);
    if (scoped) assert.equal(preview.updatedLabel, "Updated " + dateLabel(date), article.path);
    else assert.equal(preview, baseline, article.path);
    assert.equal(applyWaveThreeDates(baseline, { ...waveThree, deployedAt: baseline.modifiedAt }), baseline, article.path);
  }
});

async function fetchText(server, route) {
  const response = await fetch(server.baseUrl + route, { signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, route);
  return response.text();
}

function sitemapDates(xml) {
  return new Map([...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>\s*<\/url>/g)]
    .map(([, url, date]) => [url, date]));
}

test("the Wave 1 marker checks the frozen 220 articles without writing a release date", async () => {
  assert.equal(Object.keys(release.articleBodyHashes).length, 220);
  if (release.deployedAt) return;
  assert.deepEqual(release.articleBodyHashes, Object.fromEntries(BLOG_ARTICLES.map((article) => [article.path, hash(article.bodyHtml)])));
  const before = await fs.readFile(releasePath, "utf8");
  const check = await run(process.execPath, [marker, "--check"]);
  assert.match(check.stdout, /220 articles/);
  await assert.rejects(run(process.execPath, [marker, "--record", "2026-02-30"]));
  assert.equal(await fs.readFile(releasePath, "utf8"), before);
});

test("only a recorded Wave 1 date can advance a scoped article, and future drafts keep it", () => {
  const [article] = BLOG_ARTICLES;
  const record = { ...release, deployedAt: "2026-12-01" };
  const draft = { ...article, modifiedAt: "2026-11-07", bodyHtml: "<p>Later draft.</p>" };
  assert.equal(applyWaveOneDates(draft, { ...record, deployedAt: null }), draft);
  assert.equal(applyWaveOneDates(draft, { ...record, deployedAt: "2026-02-30" }), draft);
  assert.equal(applyWaveOneDates(draft, record).publishedAt, draft.publishedAt);
  assert.equal(applyWaveOneDates(draft, record).modifiedAt, "2026-12-01");
  const later = { ...draft, modifiedAt: "2026-12-02" };
  assert.equal(applyWaveOneDates(later, record), later);
  const unlisted = { ...draft, path: "/blog/future/new-article" };
  assert.equal(applyWaveOneDates(unlisted, record), unlisted);
});

test("a staged Wave 1 date reaches visible HTML, all live Article records and only blog sitemap entries", async (t) => {
  const latest = new Date(BLOG_ARTICLES.map((article) => article.modifiedAt).sort().at(-1));
  latest.setUTCDate(latest.getUTCDate() + 1);
  const date = [latest.toISOString().slice(0, 10), "2026-12-01"].sort().at(-1);
  const wanted = new Set(BLOG_ARTICLES.flatMap((article) => [
    origin + article.path, origin + article.categoryPath, origin + "/blog",
  ]));
  assert.equal(wanted.size, 220);
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shynli-wave-one-release-"));
  const preload = path.join(directory, "release.cjs");
  await fs.writeFile(preload, `
    require(${JSON.stringify(releasePath)});
    require.cache[${JSON.stringify(releasePath)}].exports = ${JSON.stringify({ ...release, deployedAt: date })};
    const threads = require("node:worker_threads");
    const Worker = threads.Worker;
    // The HTML worker does not inherit the server's preloads.
    threads.Worker = class extends Worker {
      constructor(file, options) {
        super(file, String(file).endsWith("html-preparation-worker.js")
          ? { ...options, execArgv: ["--require", __filename] } : options);
      }
    };
  `);
  const env = { HTML_CACHE_WARM_MODE: "off", PUBLIC_SITE_ORIGIN: origin };
  let before;
  let candidate;
  try {
    before = await startServer({ env });
    candidate = await startServer({ env, nodeArgs: ["--require", preload] });
    const original = sitemapDates(await fetchText(before, "/sitemap.xml"));
    const preview = sitemapDates(await fetchText(candidate, "/sitemap.xml"));
    assert.equal(original.size, 294);
    assert.deepEqual([...preview.keys()], [...original.keys()]);
    for (const [url, lastmod] of original) {
      const expected = wanted.has(url) ? `${date}T00:00:00.000Z` : lastmod;
      assert.equal(preview.get(url), expected, url);
    }
    // Also prove the article registry and sitemap reach the separate HTML worker.
    for (let index = 0; index < BLOG_ARTICLES.length; index += 6) {
      await Promise.all(BLOG_ARTICLES.slice(index, index + 6).map(async (article) => {
        const facts = inspectHtml(await fetchText(candidate, article.path));
        const data = facts.scripts.map((script) => JSON.parse(textContent(script)));
        const schema = data.find((value) => value["@type"] === "Article");
        assert.equal(schema?.datePublished, article.publishedAt, article.path);
        assert.equal(schema?.dateModified, date, article.path);
        const time = facts.nodes.filter((node) => node.tagName === "time");
        assert.equal(time.length, 1, article.path);
        assert.equal(attr(time[0], "datetime"), date, article.path);
        assert.equal(textContent(time[0]), "Updated " + dateLabel(date), article.path);
      }));
    }
    assert.equal(release.deployedAt, JSON.parse(await fs.readFile(releasePath, "utf8")).deployedAt);
    t.diagnostic(`Preview ${date}: ${BLOG_ARTICLES.length} article dates and ${wanted.size} blog lastmods updated; ${original.size - wanted.size} other sitemap entries unchanged.`);
  } finally {
    if (candidate) await stopServer(candidate.child);
    if (before) await stopServer(before.child);
    await fs.rm(directory, { recursive: true, force: true });
  }
});
