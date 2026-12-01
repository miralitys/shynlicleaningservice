"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer, stopServer } = require("./server-test-helpers");
const KEY = "d011b5e6aa5a4fda9d84b514cf52fd35";

test("IndexNow key file is served as plain text and stays out of the sitemap", async () => {
  const app = await startServer();
  try {
    const response = await fetch(app.baseUrl + "/" + KEY + ".txt");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/plain/);
    assert.equal((await response.text()).trim(), KEY);
    assert.ok(!(await fetch(app.baseUrl + "/sitemap.xml").then(r => r.text())).includes(KEY));
  } finally {
    await stopServer(app.child);
  }
});
