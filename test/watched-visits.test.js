"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildWatchedVisitLog, getWatchedRoute } = require("../lib/runtime/watched-visits");

test("only Geneva and Batavia are watched", () => {
  assert.equal(getWatchedRoute("/geneva"), "/geneva");
  assert.equal(getWatchedRoute("/Geneva/?utm_source=x"), "/geneva");
  assert.equal(getWatchedRoute("/batavia"), "/batavia");
  for (const url of ["/", "/wheaton", "/geneva/extra", "/blog/geneva", "/api/quote", "", undefined]) {
    assert.equal(getWatchedRoute(url), "");
  }
});

test("log entry keeps request facts and drops query values and cookies", () => {
  const entry = buildWatchedVisitLog(
    {
      method: "GET",
      url: "/geneva?gclid=secret-value&utm_source=google",
      headers: {
        "cf-connecting-ip": "203.0.113.7",
        "x-forwarded-for": "203.0.113.7, 10.0.0.1",
        "user-agent": `Mozilla ${"a".repeat(500)}`,
        referer: "https://www.google.com/",
        cookie: "session=private",
      },
    },
    { statusCode: 200 },
    { ts: "2026-12-01T00:00:00.000Z", completed: false }
  );
  assert.equal(entry.type, "watched_visit");
  assert.equal(entry.route, "/geneva");
  assert.equal(entry.ip_cf, "203.0.113.7");
  assert.equal(entry.completed, false);
  assert.equal(entry.user_agent.length, 300);
  assert.deepEqual(entry.query_keys, ["gclid", "utm_source"]);
  assert.doesNotMatch(JSON.stringify(entry), /secret-value|session=private/);
});

test("other pages and non-page methods are ignored", () => {
  assert.equal(buildWatchedVisitLog({ method: "GET", url: "/", headers: {} }, { statusCode: 200 }), null);
  assert.equal(buildWatchedVisitLog({ method: "POST", url: "/geneva", headers: {} }, { statusCode: 200 }), null);
});
