"use strict";

// Short next-step blocks for the five most seen articles. They sit in the article
// shell, outside bodyHtml: article bodies are pinned by hash and keep their dates.
const HOME = ["/", "house cleaning in Chicago's western suburbs"];
const AURORA = ["/aurora", "house cleaning in Aurora"];
const QUOTE = ["/quote", "get a quote"];

const BLOCKS = {
  "/blog/checklists/deep-cleaning-checklist-for-first-time-clients": {
    title: "Hand this list to our crew",
    parts: [
      "A first deep clean usually takes about 4 to 6 hours, depending on the size and condition of the home. Bring this checklist to your quote and mark the rooms that matter most, then ",
      QUOTE, " and we will confirm the scope before the visit. See ", HOME, " or ", AURORA, ".",
    ],
  },
  "/blog/checklists/biweekly-cleaning-checklist-what-to-clean": {
    title: "Prefer someone else every two weeks?",
    parts: [
      "Biweekly visits start at $145. Kitchen surfaces, bathrooms, dusting, floors, and trash are on the list, and you can add baseboards or interior windows. To see a price for your home, ",
      QUOTE, ". We do ", HOME, ", including ", AURORA, ".",
    ],
  },
  "/blog/pet-hair/how-to-clean-dog-slobber-stains-on-walls": {
    title: "Have a dog and want help with the rest of the house?",
    parts: [
      "Pets in the home add $25 to a visit. Wall cleaning is not part of a standard visit: send photos first and we will say whether we can take it on. For floors, kitchen, and bathrooms, ",
      QUOTE, ". We do ", HOME, " and ", AURORA, ".",
    ],
  },
  "/blog/whats-included/what-cleaners-do-in-2-hours": {
    title: "How long would your home take?",
    parts: [
      "As a guide, a regular visit takes about 2 to 4 hours and a deep clean about 4 to 6. Bathrooms and buildup move that number more than square footage. Put your rooms into the calculator to ",
      QUOTE, ". We handle ", HOME, " and ", AURORA, ".",
    ],
  },
  "/blog/checklists/weekly-cleaning-checklist-for-a-3-bedroom-house": {
    title: "Would rather skip the weekly list?",
    parts: [
      "Weekly visits start at $135. The calculator asks about bathrooms, square footage, and extras, so a 3 bedroom home gets its own price. To see it, ",
      QUOTE, ". We do ", HOME, ", including ", AURORA, ".",
    ],
  },
};

const escape = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

function renderBlogMoneyLinks(article) {
  const block = BLOCKS[article.path];
  if (!block) return "";
  const copy = block.parts.map(part => Array.isArray(part)
    ? `<a href="${part[0]}">${escape(part[1])}</a>`
    : escape(part)).join("");
  return `<section class="shynli-blog-article__section" data-blog-money-links><h2>${escape(block.title)}</h2><p class="shynli-blog-article__soft-link">${copy}</p></section>`;
}

module.exports = { BLOG_MONEY_LINK_PATHS: Object.keys(BLOCKS), renderBlogMoneyLinks };
