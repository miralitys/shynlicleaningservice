"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const redirects = require("../lib/site/blog-wave-three-redirects.json");
const sections = require("../lib/site/articles/wave-three-merge-sections.json");
const { BLOG_ARTICLES } = require("../lib/site/blog-articles");
const { startServer, stopServer } = require("./server-test-helpers");

test("retired Wave 3 URLs go directly to live targets and disappear from the sitemap and Airbnb hub", async () => {
  assert.equal(Object.keys(redirects).length, 13);
  const app = await startServer({ env: { HTML_CACHE_WARM_MODE: "off" } });
  try {
    const origin = "https://shynlicleaningservice.com";
    const sitemap = await (await fetch(app.baseUrl + "/sitemap.xml")).text();
    const hub = await (await fetch(app.baseUrl + "/blog/airbnb")).text();
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
    assert.equal(urls.length, 295);
    assert.equal(new Set(urls).size, 295);
    assert.equal(BLOG_ARTICLES.length, 207);
    assert.match(hub, /href="\/services\/airbnb-cleaning"/);
    assert.match(hub, /Between stays, start with the checkout and check-in times/);
    for (const [source, target] of Object.entries(redirects)) {
      assert.ok(!urls.includes(origin + source), source);
      assert.ok(!hub.includes(`href="${source}"`), source);
      assert.ok(urls.includes(origin + target), target);
      const flat = "/blog/" + source.split("/").at(-1);
      for (const route of [source, source + "/", flat, flat + "/"]) {
        const response = await fetch(app.baseUrl + route, { redirect: "manual", method: "HEAD" });
        assert.equal(response.status, 301, route);
        assert.equal(response.headers.get("location"), target, route);
      }
      assert.equal((await fetch(app.baseUrl + target, { redirect: "manual", method: "HEAD" })).status, 200, target);
    }
    assert.deepEqual(Object.keys(sections).sort(), [...new Set(Object.values(redirects))].filter((path) => path.startsWith("/blog/")).sort());
    for (const [route, section] of Object.entries(sections)) {
      const response = await fetch(app.baseUrl + route);
      assert.equal(response.status, 200, route);
      const html = await response.text();
      assert.ok(html.includes(`id="${section.id}"`), route);
      assert.ok(html.includes(`data-target-id="${section.id}"`), route);
    }
  } finally {
    await stopServer(app.child);
  }
});
