"use strict";
const { t } = require("../interface-language");
const { entryAttribution, attributionHelpers } = require("../../lead-attribution");

function formatLeadSourceChannelLabel(channel) {
  if (!channel || channel === "Не зафиксирован") return t("Не зафиксирован", "Not recorded");
  if (channel === "Прямой заход") return t("Прямой заход", "Direct");
  if (channel === "Другой поиск") return t("Другой поиск", "Other search");
  if (channel === "Google (органика или карты/GBP)") return t(channel, "Google (organic search or Maps/GBP)");
  const aiChannel = channel.match(/^ИИ-поиск \((ChatGPT|Perplexity|Gemini|Copilot)\)$/);
  return aiChannel ? `${t("ИИ-поиск", "AI search")} (${aiChannel[1]})` : channel;
}

function renderLeadAttribution(entry, escapeHtml) {
  const attr = entryAttribution(entry);
  if (!attr) return "";
  const first = attr.first || attr;
  const last = attr.last || first;
  const context = touch => touch.referrer || touch.utm_source ||
    ["gclid", "gbraid", "wbraid", "fbclid"].filter(key => touch[key]).map(key => `${key}: ${touch[key]}`).join(", ") || t("Прямой заход", "Direct");
  const rows = [
    [t("Первый источник", "First source"), formatLeadSourceChannelLabel(attributionHelpers.channel(first))],
    [t("Первый переход", "First touch"), context(first)],
    [t("Последний источник", "Last source"), formatLeadSourceChannelLabel(attributionHelpers.channel(last))],
    [t("Последний переход", "Last touch"), context(last)],
    [t("Страница входа", "Landing page"), first.landing_page],
    [t("Страница отправки", "Submission page"), attr.submission_page],
    [t("Тип формы", "Form type"), attr.form_type],
    ...attributionHelpers.keys.filter(key => first[key]).map(key => [key, first[key]]),
  ];
  return `<section class="admin-client-summary-panel" data-lead-attribution="true"><div class="admin-subsection-head"><h3 class="admin-subsection-title">${t("Источник", "Source")}</h3></div><dl class="admin-order-quote-fields">${rows.filter(([,value]) => value).map(([label,value]) => `<div style="min-width:0"><dt class="admin-order-quote-field-label">${escapeHtml(label)}</dt><dd class="admin-order-quote-field-value" style="margin:4px 0 0;overflow-wrap:anywhere">${escapeHtml(String(value))}</dd></div>`).join("")}</dl></section>`;
}
module.exports = { formatLeadSourceChannelLabel, renderLeadAttribution };
