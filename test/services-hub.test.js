"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { servicesHubLastmod, servicesHubRoutes } = require("../lib/site/services-hub");
const { mainText } = require("../scripts/audit-service-editorial");
const { inspectHtml } = require("../lib/site/structured-data");
const { startServer, stopServer } = require("./server-test-helpers");
const attr = (node, key) => node.attrs?.find(item => item.name === key)?.value;

test("services hub dates are explicit and it reuses the service template", () => {
  assert.deepEqual(servicesHubLastmod({ deployedAt: null }), []);
  assert.deepEqual(servicesHubLastmod({ deployedAt: "2026-02-30" }), []);
  assert.deepEqual(servicesHubLastmod({ deployedAt: "2026-12-01" }), [["/services", "2026-12-01"]]);
  const routes = require("../routes.json");
  assert.deepEqual(servicesHubRoutes(routes), [["/services", routes["/services/airbnb-cleaning"]]]);
});

test("services hub links every service, stays indexable and keeps one working form", async () => {
  const app = await startServer();
  try {
    const response = await fetch(app.baseUrl + "/services");
    assert.equal(response.status, 200);
    const html = await response.text(), facts = inspectHtml(html), text = mainText(html);
    assert.equal(facts.nodes.filter(node => node.tagName === "main").length, 1);
    assert.equal(facts.nodes.filter(node => node.tagName === "h1").length, 1);
    assert.deepEqual(facts.nodes.filter(node => node.tagName === "link" && attr(node, "rel") === "canonical").map(node => attr(node, "href")), ["https://shynlicleaningservice.com/services"]);
    assert.doesNotMatch(html, /<meta[^>]+noindex/i);
    assert.doesNotMatch(text, /airbnb-cleaning|300\+|hundreds|[\u2013\u2014]/i);
    for (const slug of ["regular-cleaning", "deep-cleaning", "move-in-move-out-cleaning", "airbnb-cleaning", "commercial-cleaning", "post-construction-cleaning"]) {
      assert.ok(facts.nodes.some(node => node.tagName === "a" && attr(node, "class") === "hub-card" && attr(node, "href") === `/services/${slug}`), slug);
    }
    const schemas = facts.scripts.map(node => JSON.parse(node.childNodes.map(child => child.value || "").join("")));
    assert.deepEqual(schemas.map(value => value["@type"]), ["BreadcrumbList", "ItemList"]);
    assert.equal(schemas[1].itemListElement.length, 6);
    assert.equal(facts.nodes.filter(node => node.tagName === "form" && attr(node, "action") === "/quote").length, 1);
    const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
    for (const href of new Set([...main.matchAll(/href="(\/[^"#]*)"/g)].map(match => match[1]))) {
      assert.equal((await fetch(app.baseUrl + href, { redirect: "manual" })).status, 200, href);
    }
    const home = await fetch(app.baseUrl + "/").then(r => r.text());
    assert.match(home, /shynli-site-footer__links"><a href="\/services">All Services<\/a>/);
    const sitemap = await fetch(app.baseUrl + "/sitemap.xml").then(r => r.text());
    assert.equal(sitemap.split("<loc>https://shynlicleaningservice.com/services</loc>").length - 1, 1);
  } finally {
    await stopServer(app.child);
  }
});
