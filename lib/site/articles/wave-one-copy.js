"use strict";

function waveOneCopy(copy, escapeHtml) {
  const paragraph = (text) => `<p>${escapeHtml(text)}</p>`;
  return {
    heading: (id, fallback) => copy?.headings[id] || fallback,
    summaryTitle: (index, fallback) => copy?.summaryTitles[index] || fallback,
    answer: (fallback) => (copy?.quickAnswer || fallback).map(paragraph).join("\n  "),
    section: (id, fallback) => copy ? paragraph(copy.sections[id]) : fallback,
  };
}

module.exports = { waveOneCopy };
