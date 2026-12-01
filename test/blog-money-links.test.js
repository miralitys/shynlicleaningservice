"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { BLOG_MONEY_LINK_PATHS, renderBlogMoneyLinks } = require("../lib/site/blog-money-links");
const { BLOG_ARTICLES } = require("../lib/site/blog-articles");
const { startServer, stopServer } = require("./server-test-helpers");

const metaOf = html => ({
  title: html.match(/<title>([^<]*)/)[1].replace(/&amp;/g, "&").replace(/&#39;/g, "'"),
  description: html.match(/name="description" content="([^"]*)"/)[1].replace(/&#39;/g, "'"),
});

test("five articles get one next-step block and the rest get none", async () => {
  assert.equal(BLOG_MONEY_LINK_PATHS.length, 5);
  const known = new Set(BLOG_ARTICLES.map(article => article.path));
  for (const path of BLOG_MONEY_LINK_PATHS) assert.ok(known.has(path), path);
  for (const article of BLOG_ARTICLES.filter(item => !BLOG_MONEY_LINK_PATHS.includes(item.path))) {
    assert.equal(renderBlogMoneyLinks(article), "");
  }
  const app = await startServer();
  try {
    for (const path of BLOG_MONEY_LINK_PATHS) {
      const html = await fetch(app.baseUrl + path).then(response => response.text());
      const blocks = html.match(/<section[^>]*data-blog-money-links[\s\S]*?<\/section>/g) || [];
      assert.equal(blocks.length, 1, path);
      for (const href of ["/", "/aurora", "/quote"]) assert.ok(blocks[0].includes(`href="${href}"`), `${path} ${href}`);
      assert.ok(html.includes("More guides on the same topic, if you want to keep reading."), path);
      assert.doesNotMatch(html, /visitors can move|bouncing back/);
      assert.doesNotMatch(blocks[0], /[\u2013\u2014]/);
      assert.ok(html.indexOf("data-blog-money-links") < html.indexOf('class="shynli-blog-featured shynli-blog-featured--related"'), path);
    }
    for (const path of ["/about-us", "/blog", "/privacy-policy", "/cancellation-policy", "/terms-of-service", "/naperville/move-out-cleaning", "/bolingbrook/move-out-cleaning", "/plainfield/move-out-cleaning"]) {
      const meta = metaOf(await fetch(app.baseUrl + path).then(response => response.text()));
      assert.ok(meta.title.length <= 60, `${path} ${meta.title}`);
      assert.ok(meta.description.length >= 70 && meta.description.length <= 160, `${path} ${meta.description.length}`);
    }
  } finally {
    await stopServer(app.child);
  }
});
