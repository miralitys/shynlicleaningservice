"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const escape = value => String(value ?? "").replace(/[&<>"]/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
})[c]);
const requestUrl = req => new URL(req.url, "http://test.invalid");
const normalize = value => String(value ?? "").trim();
const redirect = (path, updates = {}) => {
  const url = requestUrl({ url: path });
  for (const [key, value] of Object.entries(updates)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  return url.pathname + url.search;
};
const layout = (title, body, options) => `<h1>${escape(title)}</h1>${body}${options.heroActions || ""}`;
const noMarkup = () => "";
const common = {
  escapeHtml: escape, escapeHtmlAttribute: escape, escapeHtmlText: escape,
  buildAdminRedirectPath: redirect, getRequestUrl: requestUrl, normalizeString: normalize,
  renderAdminLayout: layout, renderAdminAppSidebar: noMarkup,
  renderAdminCard: (title, description, markup) => markup,
  renderAdminBadge: label => `<span>${escape(label)}</span>`,
  renderAdminDialogCloseButton: (id, label) => `<button aria-label="${escape(label)}"></button>`,
  renderAdminHiddenInput: (name, value) => `<input type="hidden" name="${name}" value="${escape(value)}">`,
};

function inLanguage(language, work) {
  return require("../lib/admin/interface-language").runWithAdminLanguage(language, work);
}

test("Tasks list, creation fragment and notices respect the request language", async () => {
  const { createQuoteOpsPageRenderer } = require("../lib/admin/pages/quote-ops-page");
  const { createQuoteOpsHelpers } = require("../lib/admin/pages/quote-ops-helpers");
  const entries = [{ id: "entry-1", customerName: 'Клиент <А>', fullAddress: "Улица <1>", createdAt: "2026-01-01" }];
  const ledger = { listWorkspaceListEntries: async () => entries };
  const deps = {
    ...common, ADMIN_QUOTE_OPS_PATH: "/admin/quote-ops",
    getQuoteOpsFilters: req => ({ reqUrl: requestUrl(req), filters: {
      section: requestUrl(req).searchParams.get("section") === "archive" ? "list" : "tasks",
      status: "all", serviceType: "all", leadStatus: "all", managerId: "", q: "",
    } }),
    getWorkspaceAccessContext: () => ({ canEdit: true }),
    filterQuoteOpsEntries: rows => rows,
    collectQuoteOpsManagerOptions: async () => [],
    collectQuoteOpsTaskAssigneeOptions: async () => [{ id: "manager-1", name: "Менеджер <А>", label: "Менеджер <А>" }],
    getEntryAdminLeadData: () => ({}),
    getEntryLeadTasks: () => [],
    getLeadStatus: () => "new",
    formatAdminPhoneNumber: normalize, buildFormattedScheduleLabel: noMarkup,
    renderQuoteOpsLeadStatusLane: meta => `<h2>${escape(meta.title)}</h2>`,
    renderQuoteOpsWorkspaceStyle: noMarkup, renderQuoteOpsFunnelScript: noMarkup,
  };
  const render = createQuoteOpsPageRenderer({ ...deps, ...createQuoteOpsHelpers(deps) });
  const req = { url: "/admin/quote-ops?section=tasks&notice=task-created" };
  const [english, russian] = await Promise.all([
    inLanguage("en", () => render(req, {}, ledger)),
    inLanguage("ru", () => render(req, {}, ledger)),
  ]);
  assert.match(english, /<h1>Tasks<\/h1>/);
  assert.match(english, />Create task<\/a>/);
  assert.match(english, />Task created\.<\/div>/);
  assert.match(english, /placeholder="Client, phone, order or assignee"/);
  assert.match(russian, /<h1>Таски<\/h1>/);
  assert.match(russian, />Таск создан\.<\/div>/);

  const create = await inLanguage("en", () => render.renderCreateDialogFragment(req, {}, ledger));
  assert.match(create, /aria-label="Close create task dialog"/);
  assert.match(create, /name="action" value="create-lead-task"/);
  assert.match(create, /data-quote-task-title-preset="Позвонить клиенту">Call client</);
  assert.match(create, /Клиент &lt;А&gt;/);
  assert.match(create, /Улица &lt;1&gt;/);
  assert.match(create, /value="manager-1" selected>Менеджер &lt;А&gt;/);

  const renderArchive = () => render({ url: "/admin/quote-ops?section=archive" }, {}, ledger);
  assert.match(await inLanguage("en", renderArchive), /<h2>New requests<\/h2>/);
  assert.match(await inLanguage("ru", renderArchive), /<h2>Новые заявки<\/h2>/);
});

test("Clients list and creation dialog translate labels, not client data or field names", async () => {
  const { createClientsPageRenderer } = require("../lib/admin/pages/clients-page");
  const { createAdminPagePrimitiveHelpers } = require("../lib/admin/pages/admin-page-primitives");
  const clients = [{
    key: "client-1", name: 'Клиент <А>', phone: "",
    lifecycleSegment: "one-time", lifecycleSegmentLabel: "Одноразовый клиент",
    serviceSegment: "regular", serviceSegmentLabel: "Регулярные уборки", requestCount: 1,
  }];
  const render = createClientsPageRenderer({
    ...common, ADMIN_CLIENTS_PATH: "/admin/clients",
    ...createAdminPagePrimitiveHelpers(common),
    collectAdminClientRecords: () => clients, filterAdminClientRecords: rows => rows,
    getAdminClientsFilters: req => ({ reqUrl: requestUrl(req), filters: { q: "Клиент <А>" } }),
    getWorkspaceAccessContext: () => ({ canEdit: true }),
    getAdminClientAvatarInitials: () => "КА", getAdminClientAvatarToneClass: noMarkup,
    formatAdminDateTime: noMarkup, formatAdminServiceLabel: noMarkup, formatCurrencyAmount: noMarkup,
    renderAdminClientAddressPreview: () => "Улица &lt;1&gt;", renderAdminClientStatusBadge: noMarkup,
    renderStaffAddressAutocompleteScript: noMarkup,
  });
  const renderList = () => render({ url: "/admin/clients?notice=client-created" }, {}, null, null);
  const english = await inLanguage("en", renderList);
  assert.match(english, /<h1>Clients<\/h1>/);
  assert.match(english, /aria-label="Open client profile for Клиент &lt;А&gt;"/);
  assert.match(english, /1 request • One-time client • Recurring cleanings/);
  assert.match(english, /Улица &lt;1&gt;/);
  assert.match(english, /name="q"\s+value="Клиент &lt;А&gt;"/);
  assert.match(english, />Add client<\/button>/);
  assert.match(english, />Client added\.<\/div>/);
  assert.match(english, /name="action" value="create-client"/);
  assert.match(english, /Client notes\s*<textarea[^>]+name="notes"/);
  const russian = await renderList();
  assert.match(russian, /<h1>Клиенты<\/h1>/);
  assert.match(russian, /1 заявка • Одноразовый клиент • Регулярные уборки/);
  assert.match(russian, />Добавить клиента<\/button>/);
  assert.match(russian, /Клиент добавлен\./);
});

test("Task row and result actions leave stored task titles, notes and status values intact", () => {
  const { createQuoteOpsDialogUi } = require("../lib/admin/pages/quote-ops-dialog-ui");
  const ui = createQuoteOpsDialogUi({
    ...common, ADMIN_QUOTE_OPS_PATH: "/admin/quote-ops",
    getEntryAdminLeadData: () => ({}), getOrderQuoteData: () => ({}),
    getAdminClientAvatarInitials: () => "КА", getAdminClientAvatarToneClass: noMarkup,
    formatAdminDateTime: noMarkup, formatAdminDateTimeInputValue: () => "2099-01-01T10:00",
    renderLeadStatusBadge: noMarkup, formatOrderQuoteMultiline: escape, buildFormattedScheduleLabel: noMarkup,
  });
  const task = {
    id: "task-1", entry: { id: "entry-1" }, manager: { name: "Менеджер" },
    title: "Позвонить клиенту <А>", customerName: "Клиент", comment: "Сохранить <заметку>",
    status: "open", kind: "manual", dueAt: "2099-01-01T16:00:00Z",
  };
  const options = { canEdit: false, canUpdateTaskStatus: true };
  const row = inLanguage("en", () => ui.renderQuoteOpsTaskTableRow(task, "/admin/quote-ops", options));
  assert.match(row, /aria-label="Open task Позвонить клиенту &lt;А&gt; for Клиент"/);
  assert.match(row, /Comment: Сохранить &lt;заметку&gt;/);
  const dialog = inLanguage("en", () => ui.renderQuoteOpsTaskResultDialog(task, "/admin/quote-ops", "", options));
  assert.match(dialog, /name="taskStatus" value="completed" type="submit">Close task</);
  assert.match(dialog, /name="taskDueAt" value="2099-01-01T10:00"/);
  assert.match(dialog, /aria-label="Close task"/);
  assert.match(dialog, /Сохранить &lt;заметку&gt;/);
});

test("Client edit feedback and option labels localize without changing values", () => {
  const { createClientDetailUiHelpers } = require("../lib/admin/pages/client-detail-ui-builders");
  const { renderAdminClientEditPanel } = createClientDetailUiHelpers({
    ...common, ADMIN_CLIENTS_PATH: "/admin/clients",
    CLIENT_ADDRESS_TYPE_OPTIONS: [{ value: "house", label: "Дом" }],
    CLIENT_ADDRESS_PET_OPTIONS: [{ value: "cat", label: "Кошка" }],
    renderAdminClientAddressRemoveButton: noMarkup, renderAdminPhoneInput: noMarkup,
    renderAdminSelectOptions: (options, selected) => options.map(({ value, label }) =>
      `<option value="${escape(value)}"${value === selected ? " selected" : ""}>${escape(label)}</option>`).join(""),
  });
  const client = {
    key: "client-1", name: "Клиент <А>", notes: "Не указано <заметка>",
    addresses: [{ address: "Улица <1>", propertyType: "house", pets: "cat", notes: "Дверь <А>" }],
  };
  const render = () => renderAdminClientEditPanel(client, "/admin/clients", "edit-client");
  const english = inLanguage("en", render);
  assert.match(english, /data-admin-async-success="Client profile saved\."/);
  assert.match(english, /name="action" value="update-client"/);
  assert.match(english, /<option value="house" selected>House<\/option>/);
  assert.match(english, /<option value="cat" selected>Cat<\/option>/);
  assert.match(english, /name="addresses"\s+value="Улица &lt;1&gt;"/);
  assert.match(english, /name="notes" maxlength="4000">Не указано &lt;заметка&gt;</);
  assert.match(english, /Дверь &lt;А&gt;/);
  assert.match(render(), /<option value="house" selected>Дом<\/option>/);
});

test("Tasks browser script embeds translated UI strings and remains valid JavaScript", () => {
  const { createQuoteOpsRuntimeScripts } = require("../lib/admin/pages/quote-ops-runtime-scripts");
  const { renderQuoteOpsFunnelScript } = createQuoteOpsRuntimeScripts({ ADMIN_QUOTE_OPS_PATH: "/admin/quote-ops" });
  for (const [language, expected] of [
    ["ru", "Заметки сохранены."],
    ["en", "Notes saved."],
  ]) {
    const html = inLanguage(language, () => renderQuoteOpsFunnelScript("tasks"));
    assert.ok(html.includes(expected));
    assert.doesNotThrow(() => new vm.Script(html.replace(/^<script>|<\/script>$/g, "")));
  }
});
