"use strict";

const { parse } = require("parse5");
const release = require("./services-hub-release.json");

const ROUTE = "/services";
// The hub borrows the shell, hero and quote form of a finished service page.
const SOURCE_ROUTE = "/services/airbnb-cleaning";
const SITE = "https://shynlicleaningservice.com";
const TITLE = "Cleaning Services for Homes and Businesses | Shynli Cleaning";
const DESCRIPTION = "Compare six Shynli Cleaning services: regular, deep, move-in / move-out, Airbnb, commercial and post-construction. See what each includes and request a quote.";
// Every figure and inclusion below comes from /pricing or from the linked service page.
const services = [
  { href: "/services/regular-cleaning", image: "regular-cleaning", alt: "Illustration of a cleaning team doing regular upkeep in a furnished home", name: "Regular House Cleaning", text: "Upkeep on a weekly, two-week or monthly schedule. Each visit covers dusting, floors, kitchen surfaces, bathrooms and trash.", price: "From $135 per weekly visit" },
  { href: "/services/deep-cleaning", image: "deep-cleaning", alt: "Illustration of a cleaning team deep cleaning a two-story house", name: "Deep Cleaning", text: "A one-time reset for a home that has gone months without professional cleaning, or a first visit before regular service. Baseboards and door frames are wiped by hand, and kitchen grease and bathroom grout get real time.", price: "Priced in the calculator" },
  { href: "/services/move-in-move-out-cleaning", image: "move-cleaning", alt: "Illustration of cleaners in an empty house next to a moving truck", name: "Move-In / Move-Out Cleaning", text: "For an empty home. The oven and refrigerator are cleaned inside, along with the range hood, closet shelves, baseboards and interior doors.", price: "Priced in the calculator" },
  { href: "/services/airbnb-cleaning", image: "airbnb-cleaning", alt: "Illustration of cleaners preparing a short-term rental for guests", name: "Airbnb Cleaning", text: "Turnovers between check-out and check-in, including same-day visits. A door code or lockbox is enough, so the host does not have to be there.", price: "Individual quote" },
  { href: "/services/commercial-cleaning", image: "commercial-cleaning", alt: "Illustration of cleaners vacuuming and wiping desks in an office", name: "Commercial Cleaning", text: "Offices, retail spaces and small businesses. Book once, weekly or several times a week, with weekend visits available.", price: "Individual quote" },
  { href: "/services/post-construction-cleaning", image: "post-construction-cleaning", alt: "Illustration of cleaners removing renovation dust in an unfinished room", name: "Post-Construction Cleaning", text: "Dust and residue after a renovation. Send photos and the size of the area, and a manager prices the work.", price: "Quote from photos" },
];
const choices = [
  ["The home is in decent shape and you want it to stay that way", "/services/regular-cleaning", "Regular House Cleaning"],
  ["Nobody has cleaned it professionally in months", "/services/deep-cleaning", "Deep Cleaning"],
  ["The furniture is out, or has not arrived yet", "/services/move-in-move-out-cleaning", "Move-In / Move-Out Cleaning"],
  ["Guests leave this morning and new ones arrive tonight", "/services/airbnb-cleaning", "Airbnb Cleaning"],
  ["It is an office, a store or another workplace", "/services/commercial-cleaning", "Commercial Cleaning"],
  ["Contractors have just finished", "/services/post-construction-cleaning", "Post-Construction Cleaning"],
];
const comparison = [
  ["Furniture in place", "Yes", "Yes", "Empty home"],
  ["Baseboards wiped", "$22 extra", "Included", "Included"],
  ["Inside the oven", "$45 extra", "$45 extra", "Included"],
  ["Inside an emptied refrigerator", "$45 extra", "$45 extra", "Included"],
  ["Range hood", "$22 extra", "Exterior included", "Included"],
];
const terms = [
  ["Supplies", "We bring the products and equipment. You can provide your own products if you prefer them."],
  ["Insurance", "Shynli is fully insured up to $1 million, and the visit is handled by our local team."],
  ["Payment", "No deposit. You pay after the cleaning, and if something is missed, tell us within 24 hours and we fix it."],
  ["Reminders", "You hear from us 48 hours, 24 hours and 1 hour before the appointment."],
];
const areas = [
  ["Naperville", "/naperville", [["Deep Cleaning", "/naperville/deep-cleaning"], ["Move-Out Cleaning", "/naperville/move-out-cleaning"]]],
  ["Aurora", "/aurora", [["Deep Cleaning", "/aurora/deep-cleaning"], ["Move-Out Cleaning", "/aurora/move-out-cleaning"]]],
  ["Plainfield", "/plainfield", [["Deep Cleaning", "/plainfield/deep-cleaning"], ["Move-Out Cleaning", "/plainfield/move-out-cleaning"]]],
  ["Bolingbrook", "/bolingbrook", [["Deep Cleaning", "/bolingbrook/deep-cleaning"], ["Move-Out Cleaning", "/bolingbrook/move-out-cleaning"]]],
];

const attr = (node, name) => node.attrs?.find(item => item.name === name)?.value;
const cls = (node, name) => attr(node, "class")?.split(/\s+/).includes(name);
const escape = value => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function nodes(node, predicate) {
  return [...(predicate(node) ? [node] : []), ...(node.childNodes || []).flatMap(child => nodes(child, predicate))];
}
function replace(html, predicate, render) {
  return nodes(parse(html, { sourceCodeLocationInfo: true }), predicate)
    .filter(node => node.sourceCodeLocation)
    .sort((a, b) => b.sourceCodeLocation.startOffset - a.sourceCodeLocation.startOffset)
    .reduce((output, node) => {
      const { startOffset: start, endOffset: end } = node.sourceCodeLocation;
      return output.slice(0, start) + render(html.slice(start, end), node) + output.slice(end);
    }, html);
}
const inner = content => (source, node) => {
  const loc = node.sourceCodeLocation;
  return source.slice(0, loc.startTag.endOffset - loc.startOffset) + content + source.slice(loc.endTag.startOffset - loc.startOffset);
};
function extract(html, predicate) {
  const node = nodes(parse(html, { sourceCodeLocationInfo: true }), predicate)[0];
  if (!node?.sourceCodeLocation) throw new Error("Services hub template block missing");
  return html.slice(node.sourceCodeLocation.startOffset, node.sourceCodeLocation.endOffset);
}

function servicesHubLastmod(deployment = release) {
  const date = deployment.deployedAt;
  return /^\d{4}-\d{2}-\d{2}$/.test(date || "") && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date
    ? [[ROUTE, date]] : [];
}
function servicesHubRoutes(routes) {
  return [[ROUTE, routes[SOURCE_ROUTE]]];
}

function renderServicesHub(html) {
  const section = (heading, content) => `<section class="se-section"><div class="se-container"><h2>${escape(heading)}</h2>${content}</div></section>`;
  let hero = extract(html, node => node.tagName === "section" && cls(node, "hero"));
  hero = replace(hero, node => node.tagName === "h1", inner("Cleaning Services"));
  hero = replace(hero, node => cls(node, "hero__lead"), inner("Six services for homes, rentals and workplaces in Naperville, Aurora and nearby Chicago suburbs."));
  const cards = services.map(item => {
    const base = `/images/shynli-service-${item.image}`;
    return `<a class="hub-card" href="${item.href}"><img src="${base}.w480.webp" srcset="${[320, 480, 640, 750].map(width => `${base}.w${width}.webp ${width}w`).join(", ")}" sizes="(max-width:767px) calc(100vw - 28px), 370px" alt="${escape(item.alt)}" width="750" height="555" loading="lazy" decoding="async"><span class="hub-card__body"><h3>${escape(item.name)}</h3><span class="hub-card__text">${escape(item.text)}</span><span class="hub-card__price">${escape(item.price)}</span></span></a>`;
  }).join("");
  const choose = `<dl class="hub-choices">${choices.map(([when, href, name]) => `<div><dt>${escape(when)}</dt><dd><a href="${href}">${escape(name)}</a></dd></div>`).join("")}</dl>`;
  const table = `<div class="hub-table"><table><thead><tr><th scope="col">What you need</th><th scope="col">Regular</th><th scope="col">Deep</th><th scope="col">Move-In / Move-Out</th></tr></thead><tbody>${comparison.map(([name, ...cells]) => `<tr><th scope="row">${escape(name)}</th>${cells.map(cell => `<td>${escape(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p>Recurring visits start at $135 weekly, $145 every two weeks and $155 monthly. The final price depends on the size and condition of the home. See <a href="/pricing">all prices and add-ons</a>, or run your numbers in the <a href="/quote">quote calculator</a>.</p>`;
  const always = `<div class="hub-terms">${terms.map(([name, text]) => `<div><h3>${escape(name)}</h3><p>${escape(text)}</p></div>`).join("")}</div>`;
  const where = `<div class="hub-terms">${areas.map(([name, href, links]) => `<div><h3><a href="${href}">${escape(name)}</a></h3>${links.map(([label, link]) => `<p><a href="${link}">${escape(label)} in ${escape(name)}</a></p>`).join("")}</div>`).join("")}</div><p class="hub-center"><a href="/service-areas">See every town we serve</a></p>`;
  let form = extract(html, node => cls(node, "lead"));
  form = replace(form, node => node.tagName === "h2", inner("Not sure which service fits?"));
  form = replace(form, node => node.tagName === "h3" && cls(node.parentNode, "lead-form"), inner("Ask the manager"));
  form = replace(form, node => node.tagName === "p" && cls(node.parentNode, "lead-form") && !cls(node, "lead-form__terms"), inner("Describe the space and we will suggest a service."));
  const body = [hero,
    section("What we clean", `<div class="hub-grid">${cards}</div>`),
    section("Which service do you need?", choose),
    section("Regular, deep or move cleaning", table),
    section("The same for every visit", always),
    section("Where we work", where),
    form,
  ].join("\n");
  let output = replace(html, node => node.tagName === "main", () => `<main id="main" data-service-editorial="${ROUTE}">${body}</main>`);
  output = replace(output, node => node.tagName === "title", inner(escape(TITLE)));
  output = replace(output, node => node.tagName === "meta" && (attr(node, "name") === "description" || ["og:title", "og:description", "og:url", "twitter:title", "twitter:description", "twitter:url"].includes(attr(node, "property") || attr(node, "name"))), (source, node) => {
    const key = attr(node, "property") || attr(node, "name");
    const content = key.endsWith("url") ? SITE + ROUTE : key.endsWith("title") ? TITLE : DESCRIPTION;
    return source.replace(/content="[^"]*"/, `content="${escape(content)}"`);
  });
  output = replace(output, node => node.tagName === "link" && attr(node, "rel") === "canonical", () => `<link rel="canonical" href="${SITE}${ROUTE}">`);
  output = replace(output, node => node.tagName === "script" && attr(node, "type") === "application/ld+json", () => "");
  const schemas = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Services", item: SITE + ROUTE },
    ] },
    { "@context": "https://schema.org", "@type": "ItemList", "@id": `${SITE}${ROUTE}#services`, name: "Shynli Cleaning services", itemListElement: services.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, url: SITE + item.href })) },
  ];
  return output.replace(/<\/head>/i, `<style id="services-hub-fit">
main[data-service-editorial] .hub-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;}
main[data-service-editorial] .se-section a.hub-card{display:flex;flex-direction:column;min-width:0;border-radius:8px;overflow:hidden;background:#fff;color:var(--ink);text-decoration:none;border:1px solid #e2dcd4;}
main[data-service-editorial] .hub-card img{display:block;width:100%;height:auto;aspect-ratio:750/555;object-fit:contain;background:#fff;}
main[data-service-editorial] .hub-card__body{display:flex;flex-direction:column;flex:1;gap:12px;padding:20px 22px 24px;}
main[data-service-editorial] .hub-card h3{margin:0;font:400 24px/1.25 var(--heading);}
main[data-service-editorial] .hub-card:hover h3{color:var(--rose);}
main[data-service-editorial] .hub-card__text{font-size:16px;line-height:1.6;color:var(--muted);}
main[data-service-editorial] .hub-card__price{margin-top:auto;font-weight:600;font-size:16px;color:var(--rose);}
main[data-service-editorial] .hub-choices{max-width:1000px;margin:0 auto;}
main[data-service-editorial] .hub-choices>div{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:24px;padding:16px 0;border-top:1px solid #d8d3cc;}
main[data-service-editorial] .hub-choices dt,main[data-service-editorial] .hub-choices dd{margin:0;font-size:16px;line-height:1.5;}
main[data-service-editorial] .hub-table{max-width:1000px;margin:0 auto 24px;overflow-x:auto;}
main[data-service-editorial] .hub-table table{width:100%;border-collapse:collapse;font-size:16px;line-height:1.4;}
main[data-service-editorial] .hub-table :is(th,td){padding:14px 12px;text-align:left;border-top:1px solid #d8d3cc;font-weight:400;}
main[data-service-editorial] .hub-table thead th{border-top:0;font-weight:600;}
main[data-service-editorial] .hub-terms{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:28px;}
main[data-service-editorial] .hub-terms h3{margin:0 0 12px;font:400 24px/1.25 var(--heading);}
main[data-service-editorial] .se-section .hub-center{margin-top:28px;text-align:center;}
@media(max-width:767px){main[data-service-editorial] .hub-grid,main[data-service-editorial] .hub-terms{grid-template-columns:1fr;gap:20px;}main[data-service-editorial] .hub-choices>div{grid-template-columns:1fr;gap:6px;}main[data-service-editorial] .hub-table table{font-size:14px;}main[data-service-editorial] .hub-table :is(th,td){padding:12px 6px;}}
</style>${schemas.map(value => `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, "\\u003c")}</script>`).join("")}</head>`);
}

module.exports = { ROUTE, SOURCE_ROUTE, renderServicesHub, servicesHubLastmod, servicesHubRoutes };
