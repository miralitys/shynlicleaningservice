"use strict";

const sections = require("./articles/wave-three-merge-sections.json");

const visitLinks = {
  "/blog/dust/how-to-clean-air-vents-and-returns-safely": [
    ["Dust on a reachable grille is different from debris inside the duct. For the room around the grille, ask about ", "/services/deep-cleaning", "deep cleaning", " and leave duct work to an HVAC professional."],
  ],
  "/blog/seasonal/how-to-clean-mudroom-after-winter-salt": [
    ["Separate damage to the finish from residue that wipes away. For ordinary mudroom upkeep, tell the team which floor material you have when arranging ", "/services/regular-cleaning", "regular cleaning", "."],
  ],
  "/blog/kitchen/how-to-clean-range-hood-filters": [
    ["Check the model instructions before removing any part. To discuss a range-hood add-on, see ", "/pricing", "the current cleaning options", " and say which surfaces need attention."],
  ],
  "/blog/kitchen/how-to-clean-oven-without-harsh-chemicals": [
    ["Write down the oven model and the products you want to avoid. Check ", "/pricing", "the oven-cleaning add-on", " and share your model and product preferences before booking."],
    ["The oven manual determines which cleaning methods are compatible. For a visit, check ", "/blog/whats-included/do-cleaners-clean-inside-oven", "how to request inside oven cleaning", " separately from other kitchen work."],
  ],
  "/blog/kitchen/how-to-clean-garbage-disposal-odor": [
    ["An ongoing disposal problem may need appliance help, not stronger cleaners. If the surrounding counter and sink also need attention, describe those surfaces when asking about ", "/services/deep-cleaning", "deep cleaning", "."],
  ],
  "/blog/move-in-move-out/what-to-do-if-you-need-last-minute-move-out-cleaning": [
    ["Write down when the last boxes leave and when keys are due. Share both times when asking about ", "/services/move-in-move-out-cleaning", "move-out cleaning", "."],
    ["For a Naperville handoff, make a list of the rooms already empty. Share it when asking about ", "/naperville/move-out-cleaning", "move-out cleaning in Naperville", " so the team knows what it can reach."],
  ],
  "/blog/checklists/move-out-cleaning-checklist-for-getting-deposit-back": [
    ["Review the written checklist before handing back the keys. Use ", "/services/move-in-move-out-cleaning", "the move-out cleaning page", " to discuss the tasks that need to be done, not as a promise about the deposit."],
    ["For a Plainfield rental, mark any landlord requests that differ from your own checklist. Send those details when discussing ", "/plainfield/move-out-cleaning", "Plainfield move-out cleaning", "."],
  ],
  "/blog/checklists/airbnb-turnover-cleaning-checklist": [
    ["Write separate instructions for the room reset, laundry, and restocking. Ask what can be agreed for ", "/services/airbnb-cleaning", "Airbnb turnover cleaning", " so nobody assumes another person handled the linens."],
  ],
  "/blog/floors/how-to-remove-candle-wax-from-carpet": [
    ["If wax is embedded or dye remains, ask a carpet professional about it. For the rest of the room, discuss ordinary surface work when arranging ", "/services/deep-cleaning", "deep cleaning", "."],
  ],
  "/blog/floors/how-to-remove-coffee-stains-from-carpet": [
    ["Treat the spot according to the carpet maker's instructions. When arranging ", "/services/deep-cleaning", "deep cleaning for the room", ", point out the mark and ask separately about carpet treatment."],
  ],
  "/blog/floors/how-to-remove-gum-from-carpet": [
    ["Stop if the fibers pull upward with the gum. If the surrounding room needs a reset, discuss those surfaces separately during a ", "/services/deep-cleaning", "deep cleaning quote", "."],
  ],
  "/blog/floors/how-to-clean-area-rugs-at-home": [
    ["Read the rug label before using any product. During a ", "/services/regular-cleaning", "regular cleaning visit", " discussion, mention a loose fringe or other areas you want the crew to avoid."],
  ],
  "/blog/bathroom/how-to-clean-bathroom-sink-overflow-hole": [
    ["Report a persistent smell or slow drainage rather than treating it as a surface stain. For the visible sink and vanity, ask what can be done during ", "/services/regular-cleaning", "regular bathroom cleaning", "."],
  ],
  "/blog/bathroom/how-to-clean-behind-toilet-base": [
    ["Check for loose fittings or moisture that returns after wiping. When discussing ", "/services/regular-cleaning", "regular cleaning", ", point out the narrow floor gap and refer leaks for repair."],
  ],
  "/blog/pet-hair/how-to-clean-washable-pet-beds-properly": [
    ["Wash the bed only as directed by its care label. To plan separate cleaning for the room, see ", "/blog/services/cleaning-service-price-for-homes-with-pets", "what to mention when asking about cleaning a home with pets", "."],
  ],
  "/blog/checklists/living-room-cleaning-checklist-with-pets": [
    ["Keep washing bedding and treating upholstery on a separate plan. For floors and reachable furniture surfaces, describe the shedding spots when you ask about ", "/services/regular-cleaning", "regular cleaning", "."],
  ],
  "/blog/seasonal/cleaning-routine-during-back-to-school-season": [
    ["Name the surfaces that keep falling off the school-week list. Use those priorities to discuss ", "/services/regular-cleaning", "a recurring cleaning visit", " rather than assuming every room needs the same attention."],
  ],
  "/blog/services/is-a-cleaning-subscription-worth-it": [
    ["Compare what you need on repeat visits with the first cleanup. Check ", "/pricing", "the current pricing", " against the same rooms and extras each time."],
    ["Before deciding on a schedule, list the areas you already keep up with yourself. Take that list when discussing ", "/services/regular-cleaning", "regular cleaning", " so the recurring work is clear."],
  ],
};

const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function applyWaveThreeEditorial(article) {
  const section = sections[article.path];
  const links = (visitLinks[article.path] || []).filter(([, href]) => !article.bodyHtml.includes(`href="${href}"`));
  if (!section && !links.length) return article;

  let { bodyHtml, toc } = article;
  if (section) {
    const { id, heading, paragraphs } = section;
    bodyHtml += `\n<section class="shynli-blog-article__section" id="${escape(id)}"><h2>${escape(heading)}</h2>${paragraphs
      .map((paragraph) => `<p>${escape(paragraph)}</p>`).join("")}</section>`;
    toc = [...toc, { id, label: heading }];
  }
  if (links.length) {
    bodyHtml += `\n<section class="shynli-blog-article__section">${links.map(([before, href, label, after]) =>
      `<p>${escape(before)}<a href="${escape(href)}">${escape(label)}</a>${escape(after)}</p>`).join("")}</section>`;
  }
  return { ...article, bodyHtml, toc };
}

module.exports = { applyWaveThreeEditorial };
