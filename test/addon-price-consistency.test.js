"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { PRICING } = require("../js/cleaning-pricing");
const { startServer, stopServer } = require("./server-test-helpers");

const textOf = html => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("add-on prices match the calculator and phone quote buttons stay tappable", async () => {
  assert.equal(PRICING.services.doorsCleaning, 45);
  const app = await startServer();
  const get = path => fetch(app.baseUrl + path).then(response => response.text());
  try {
    for (const path of ["/pricing", "/services/regular-cleaning", "/services/deep-cleaning"]) {
      const text = textOf(await get(path));
      assert.doesNotMatch(text, /Doors[^.$]{0,25}\$22/, path);
      assert.match(text, /Doors[^.$]{0,40}\$45/, path);
    }
    const pricing = await get("/pricing");
    assert.match(pricing, /id="moving-cabinets" data-price="45" checked>/);
    assert.ok(PRICING.moving.defaultSelectedServices.includes("insideCabinets"));
    for (const path of ["/services", "/services/airbnb-cleaning", "/services/post-construction-cleaning"]) {
      assert.match(await get(path), /width: 305px;\s*min-height: 50px;/, path);
    }
    assert.match(await get("/wheaton"), /\.sg-pricing__buttons \.sg-button \{\s*width: 100%;\s*min-height: 50px;/);
    assert.match(await get("/aurora"), /\.sg-hero-panel__cta \{\s*width: 100%;\s*min-height: 50px;/);
    assert.match(await get("/css/home-copy-clean.css?v=20261201-tap-target"), /services-stats__quote \.button\{min-height:50px;/);
    assert.match(await get("/services/deep-cleaning"), /height: 50px;\s*min-height: 50px;/);
  } finally {
    await stopServer(app.child);
  }
});
