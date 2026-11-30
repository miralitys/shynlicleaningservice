"use strict";

const SOFT_LINKS = require("./articles/soft-links-wave-one.json");

const EXCLUDED_SECTION_IDS = new Set(["quick-answer", "faq", "final-takeaway", "printable-checklist"]);

function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildLinkParagraph(target, sentence, slot) {
  const [before, after] = sentence.split("{{link}}");
  const href = escapeHtml(target.path);
  const label = escapeHtml(target.title.replace(/[.!?]+$/, ""));
  return `<p class="shynli-blog-article__soft-link" data-soft-link-slot="${slot}" data-soft-link-target="${href}">${escapeHtml(before)}<a href="${href}">${label}</a>${escapeHtml(after)}</p>`;
}

function splitSections(bodyHtml) {
  const html = String(bodyHtml || "");
  const sectionMarker = '<section class="shynli-blog-article__section"';
  const sections = [];

  let start = html.indexOf(sectionMarker);
  if (start === -1) return null;

  const prefix = html.slice(0, start);
  let cursor = start;

  while (start !== -1) {
    let depth = 0;
    let position = start;
    let end = -1;

    while (position < html.length) {
      const nextOpen = html.indexOf("<section", position);
      const nextClose = html.indexOf("</section>", position);

      if (nextClose === -1) return null;

      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth += 1;
        position = nextOpen + "<section".length;
        continue;
      }

      depth -= 1;
      position = nextClose + "</section>".length;
      if (depth === 0) {
        end = position;
        break;
      }
    }

    if (end === -1) return null;

    sections.push(html.slice(start, end));
    cursor = end;
    start = html.indexOf(sectionMarker, cursor);
  }

  const suffix = html.slice(cursor);
  return { prefix, sections, suffix };
}

function isEligibleSection(sectionHtml) {
  const idMatch = sectionHtml.match(/\sid="([^"]+)"/i);
  const sectionId = idMatch ? idMatch[1] : "";
  if (sectionId && EXCLUDED_SECTION_IDS.has(sectionId)) return false;
  if (/shynli-blog-article__faq/i.test(sectionHtml)) return false;
  if (/shynli-blog-article__footer-note/i.test(sectionHtml)) return false;
  if (/data-blog-print/i.test(sectionHtml)) return false;
  if (/>Final takeaway</i.test(sectionHtml)) return false;
  return true;
}

function pickEligibleSectionIndices(sections, count) {
  const eligibleIndices = sections
    .map((section, index) => (isEligibleSection(section) ? index : -1))
    .filter((index) => index >= 0);

  if (!eligibleIndices.length) return [];
  if (eligibleIndices.length <= count) return eligibleIndices.slice(0, count);

  const picked = [];
  for (let slot = 0; slot < count; slot += 1) {
    let position = Math.round(((slot + 1) * (eligibleIndices.length + 1)) / (count + 1)) - 1;
    if (position < 0) position = 0;
    if (position >= eligibleIndices.length) position = eligibleIndices.length - 1;
    while (picked.includes(eligibleIndices[position]) && position < eligibleIndices.length - 1) {
      position += 1;
    }
    while (picked.includes(eligibleIndices[position]) && position > 0) {
      position -= 1;
    }
    picked.push(eligibleIndices[position]);
  }

  return picked.sort((left, right) => left - right);
}

function injectSoftLinks(bodyHtml, paragraphs) {
  if (!paragraphs.length || String(bodyHtml).includes("data-soft-link-slot=")) {
    return bodyHtml;
  }

  const split = splitSections(bodyHtml);
  if (!split) return bodyHtml;

  const sectionIndices = pickEligibleSectionIndices(split.sections, paragraphs.length);
  if (!sectionIndices.length) return bodyHtml;

  const updatedSections = split.sections.slice();
  for (let slot = 0; slot < Math.min(sectionIndices.length, paragraphs.length); slot += 1) {
    const index = sectionIndices[slot];
    const section = updatedSections[index];
    const insertAt = section.lastIndexOf("</section>");
    if (insertAt === -1) continue;
    updatedSections[index] =
      section.slice(0, insertAt) +
      paragraphs[slot] +
      section.slice(insertAt);
  }

  return `${split.prefix}${updatedSections.join("")}${split.suffix}`;
}

function applySoftInternalLinks(articles) {
  const byPath = new Map(articles.map((article) => [article.path, article]));
  byPath.set("/pricing", { path: "/pricing", title: "Pricing" });
  return articles.map((article) => {
    const related = SOFT_LINKS[article.path];
    if (!related) return article;
    const paragraphs = related.map(([path, sentence], index) => {
      const target = byPath.get(path);
      if (!target) throw new Error(`Unknown soft-link target ${path} from ${article.path}`);
      return buildLinkParagraph(target, sentence, index + 1);
    });
    return { ...article, bodyHtml: injectSoftLinks(article.bodyHtml, paragraphs) };
  });
}

module.exports = { applySoftInternalLinks };
