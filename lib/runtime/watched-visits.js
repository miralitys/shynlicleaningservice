"use strict";

// Temporary diagnostics: records who opens a small set of landing pages so
// automated search clicks can be traced. Remove once the source is known.
const WATCHED_ROUTES = new Set(["/geneva", "/batavia"]);
const MAX_VALUE_LENGTH = 300;

function clip(value) {
  if (value === undefined || value === null) return "";
  const text = Array.isArray(value) ? value.join(", ") : String(value);
  return text.slice(0, MAX_VALUE_LENGTH);
}

function getWatchedRoute(rawUrl) {
  const path = String(rawUrl || "").split(/[?#]/)[0].toLowerCase().replace(/\/+$/, "");
  return WATCHED_ROUTES.has(path) ? path : "";
}

// Parameter names only: values may carry personal data or ad click IDs.
function getQueryKeys(rawUrl) {
  const query = String(rawUrl || "").split("#")[0].split("?").slice(1).join("?");
  if (!query) return [];
  return [...new Set(new URLSearchParams(query).keys())].slice(0, 20).map((key) => key.slice(0, 60));
}

function buildWatchedVisitLog(req, res, options = {}) {
  if (!req || (req.method !== "GET" && req.method !== "HEAD")) return null;
  const route = getWatchedRoute(req.url);
  if (!route) return null;

  const headers = req.headers || {};
  return {
    ts: options.ts || new Date().toISOString(),
    type: "watched_visit",
    route,
    method: req.method,
    status: res ? res.statusCode : 0,
    completed: options.completed !== false,
    ip_cf: clip(headers["cf-connecting-ip"]),
    ip_true_client: clip(headers["true-client-ip"]),
    ip_forwarded: clip(headers["x-forwarded-for"]),
    user_agent: clip(headers["user-agent"]),
    referer: clip(headers.referer),
    accept_language: clip(headers["accept-language"]),
    ch_ua: clip(headers["sec-ch-ua"]),
    ch_platform: clip(headers["sec-ch-ua-platform"]),
    fetch_site: clip(headers["sec-fetch-site"]),
    fetch_mode: clip(headers["sec-fetch-mode"]),
    purpose: clip(headers["sec-purpose"] || headers.purpose),
    query_keys: getQueryKeys(req.url),
  };
}

module.exports = { buildWatchedVisitLog, getWatchedRoute };
