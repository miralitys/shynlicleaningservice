"use strict";

const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { BLOG_ARTICLES } = require("../lib/site/blog-articles");
const { validDate } = require("../lib/site/blog-editorial");
const release = require("../lib/site/blog-wave-one-release.json");
const releasePath = require.resolve("../lib/site/blog-wave-one-release.json");

const [mode = "--check", date, ...extra] = process.argv.slice(2);
if (extra.length || (mode === "--check" ? date !== undefined : mode !== "--record" || !date)) {
  throw new Error("Usage: node scripts/mark-blog-wave-one-deployment.js [--check | --record YYYY-MM-DD]");
}

const planned = release.articleBodyHashes;
const paths = new Set(BLOG_ARTICLES.map((article) => article.path));
if (BLOG_ARTICLES.length !== 220 || paths.size !== 220 || Object.keys(planned).length !== 220
  || BLOG_ARTICLES.some((article) => planned[article.path] !== createHash("sha256").update(article.bodyHtml).digest("hex"))) {
  throw new Error("Wave 1 does not match all 220 reviewed article bodies. Do not record a deployment date.");
}

if (mode === "--check") {
  console.log(`Verified 220 articles. Wave 1 date: ${release.deployedAt || "not recorded"}. No files changed.`);
} else {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  if (!validDate(date) || date !== today || BLOG_ARTICLES.some((article) => article.modifiedAt > date)) {
    throw new Error("Use the actual deployment date in Chicago, after approval. For previews, use --check.");
  }
  if (release.deployedAt && release.deployedAt !== date) {
    throw new Error("Wave 1 already has a deployment date. Do not refresh it on a later deployment.");
  }
  if (!release.deployedAt) fs.writeFileSync(releasePath, JSON.stringify({ ...release, deployedAt: date }, null, 2) + "\n");
  console.log(`Recorded ${date} locally for 220 Wave 1 articles. No deployment was made.`);
}
