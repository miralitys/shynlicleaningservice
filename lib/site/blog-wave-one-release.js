"use strict";

const release = require("./blog-wave-one-release.json");
const waveTwoRelease = require("./blog-wave-two-release.json");
const waveThreeRelease = require("./blog-wave-three-release.json");
const { validDate } = require("./blog-editorial");

const dateLabel = new Intl.DateTimeFormat("en-US", {
  month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago",
});

function applyWaveOneDates(article, deployment = release) {
  const { deployedAt, articleBodyHashes } = deployment;
  // The marker verifies hashes when recording the release. Afterward its date is
  // publication history, which must not roll back when a later draft changes the body.
  if (!validDate(deployedAt) || !Object.hasOwn(articleBodyHashes || {}, article.path)
    || deployedAt <= (article.modifiedAt || article.publishedAt)) return article;
  const label = dateLabel.format(new Date(`${deployedAt}T12:00:00Z`));
  return { ...article, modifiedAt: deployedAt, updatedLabel: `Updated ${label}` };
}

function applyWaveTwoDates(article, deployment = waveTwoRelease) {
  return applyWaveOneDates(article, deployment);
}

function applyWaveThreeDates(article, deployment = waveThreeRelease) {
  return applyWaveOneDates(article, deployment);
}

module.exports = { applyWaveOneDates, applyWaveTwoDates, applyWaveThreeDates };
