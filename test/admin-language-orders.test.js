"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const { parseFragment } = require("parse5");

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const normalizeString = (value, max) => String(value ?? "").trim().slice(0, max);

test("order status badges and save notices follow the current request language", async () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { createOrdersUiPrimitives } = require("../lib/admin/pages/orders-ui-primitives");
  const { createOrdersPageHelpers } = require("../lib/admin/pages/orders-page-helpers");
  const { renderOrderStatusBadge } = createOrdersUiPrimitives({
    normalizeOrderStatus: (value, fallback) => value || fallback,
    renderAdminBadge: (label, tone) => `${tone}: ${label}`,
  });
  const { renderOrdersNotice } = createOrdersPageHelpers({ normalizeString, escapeHtml, getRequestUrl: req => req });
  const url = new URL("http://localhost/admin/orders?notice=order-saved");

  assert.equal(renderOrderStatusBadge("scheduled"), "outline: Запланировано");
  await Promise.all([
    runWithAdminLanguage("en", async () => {
      await Promise.resolve();
      assert.equal(renderOrderStatusBadge("scheduled"), "outline: Scheduled");
      assert.match(renderOrdersNotice(url), />Order updated\.<\/div>/);
    }),
    runWithAdminLanguage("ru", async () => {
      await Promise.resolve();
      assert.equal(renderOrderStatusBadge("scheduled"), "outline: Запланировано");
      assert.match(renderOrdersNotice(url), />Заказ обновлён\.<\/div>/);
    }),
  ]);
  assert.equal(renderOrderStatusBadge("scheduled"), "outline: Запланировано");
});

test("order operations localize labels without translating submitted values or user text", () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { renderOrderOperationsPanel } = require("../lib/admin/pages/order-operations-panel");
  const note = "Команда <keep> & текст";
  const staff = "Оплачено";
  const order = { id: "one", orderStatus: "scheduled", frequency: "weekly", entry: { updatedAt: "today" } };
  const render = () => renderOrderOperationsPanel(order, "/admin/orders", [{ name: staff }], [staff], escapeHtml,
    { additionalDetails: note });
  const english = runWithAdminLanguage("en", render);
  const russian = runWithAdminLanguage("ru", render);
  assert.match(english, />Save comment<\/button>/);
  assert.match(russian, />Сохранить комментарий<\/button>/);
  assert.match(english, /<option value="scheduled" selected>Scheduled<\/option>/);
  assert.match(english, /name="action" value="update-order-comment"/);
  assert.match(english, /name="assignedStaff" value="Оплачено" checked/);
  assert.match(english, /Команда &lt;keep&gt; &amp; текст<\/textarea>/);
});

test("manual order fragments and client lookup messages use the render-time locale", () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { createOrdersUiPrimitives } = require("../lib/admin/pages/orders-ui-primitives");
  const { renderCreateManualOrderDialog, renderManualOrderRuntimeScript } = createOrdersUiPrimitives({
    ADMIN_MANUAL_ORDER_DIALOG_ID: "admin-manual-order-create-dialog",
    ADMIN_ORDERS_PATH: "/admin/orders",
    ADMIN_ORDER_SERVICE_OPTIONS: [{ value: "move-in/out", label: "Move-in/out (нужно уточнить)" }],
    ADMIN_ORDER_FREQUENCY_OPTIONS: [],
    buildOrdersReturnPath: value => value,
    escapeHtml, escapeHtmlAttribute: escapeHtml, normalizeString,
    formatAdminPhoneNumber: value => value,
    renderAdminSelectOptions: options => options.map(({ value, label }) =>
      `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join(""),
    ...Object.fromEntries(["renderAdminDialogCloseButton", "renderAdminPhoneInput", "renderAdminPickerField",
      "renderStaffAddressField"].map(name => [name, () => ""])),
  });
  const customer = { key: "one", name: "Клиент <keep>", addresses: [] };
  const render = () => renderCreateManualOrderDialog({
    clientRecords: [customer], selectedClient: customer, returnTo: "/admin/orders?status=scheduled", includeRuntime: false,
  });
  const english = runWithAdminLanguage("en", render);
  assert.match(english, />Add order manually<\/h2>/);
  assert.match(english, />Create order<\/button>/);
  assert.match(english, /placeholder="Name, phone, email, or address"/);
  assert.match(english, /name="customerName" value="Клиент &lt;keep&gt;"/);
  assert.match(english, /<option value="move-in\/out">Move-in\/out \(needs clarification\)<\/option>/);
  assert.match(english, /name="returnTo" value="\/admin\/orders\?status=scheduled"/);
  assert.doesNotMatch(english, /__adminBindManualOrderDialogContent/);
  assert.match(render(), />Добавить заказ вручную<\/h2>/);
  const runtime = runWithAdminLanguage("en", renderManualOrderRuntimeScript);
  assert.match(runtime, /empty\.textContent = "Customer not found"/);
  for (const script of runtime.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    assert.doesNotThrow(() => new vm.Script(script[1]));
  }
});

test("order list and funnel localize display and accessibility without rewriting record fields", () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { createOrdersUiListHelpers } = require("../lib/admin/pages/orders-ui-list-helpers");
  const { createOrdersFunnelUi } = require("../lib/admin/pages/orders-funnel-ui");
  const deps = {
    ADMIN_ORDERS_PATH: "/admin/orders",
    escapeHtml, escapeHtmlAttribute: escapeHtml, normalizeString,
    formatAdminPhoneNumber: value => value, formatCurrencyAmount: value => `$${value}`,
    normalizeOrderStatus: (value, fallback) => value || fallback,
    getOrderAssignedLabel: order => order.assignedStaff,
    getOrderDialogId: id => `order-${id}`,
    getAdminClientAvatarInitials: () => "QA", getAdminClientAvatarToneClass: () => "",
    renderAdminBadge: label => `<span>${escapeHtml(label)}</span>`,
    renderOrderStatusBadge: () => "", renderOrderPaymentStatusBadge: () => "",
  };
  const { renderOrderTableRow } = createOrdersUiListHelpers(deps);
  const { renderOrdersFunnelScript } = createOrdersFunnelUi(deps);
  const order = Object.freeze({ id: "one", customerName: 'Клиент "тест"', fullAddress: "Адрес <keep>",
    orderStatus: "scheduled", scheduleLabel: "04/15/2026 (Ср), 09:00 AM", hasSchedule: true,
    assignedStaff: "Не назначен", isAssigned: true, serviceLabel: "Standard", paymentStatus: "unpaid",
    serviceDurationLabel: "1 ч 30 мин", serviceDurationMinutes: 90, totalPrice: 180, paymentMethodLabel: "Not set" });
  const english = runWithAdminLanguage("en", () => renderOrderTableRow(order, "/admin/orders", { showLeadSource: true }));
  const row = parseFragment(`<table><tbody>${english}</tbody></table>`).childNodes[0].childNodes[0].childNodes[0];
  assert.equal(row.attrs.find(({ name }) => name === "aria-label").value, 'Open order details for Клиент "тест"');
  assert.match(english, /04\/15\/2026 \(Wed\), 09:00 AM/);
  assert.match(english, /Duration: 1 hr 30 min/);
  assert.match(english, /Не назначен/);
  assert.match(english, /Адрес &lt;keep&gt;/);
  assert.match(english, />Not recorded<\/span>/);
  assert.match(renderOrderTableRow(order, "/admin/orders"), /Длительность: 1 ч 30 мин/);
  const renderName = customerName => runWithAdminLanguage("en", () => renderOrderTableRow(
    { ...order, customerName: "Клиент", entry: { customerName } }, "/admin/orders"));
  assert.match(renderName(""), /<span class="admin-table-link">Customer<\/span>/);
  assert.match(renderName("Клиент"), /<span class="admin-table-link">Клиент<\/span>/);

  const script = runWithAdminLanguage("en", () => renderOrdersFunnelScript("/admin/orders", true));
  assert.match(script, /"scheduled":\{"label":"Scheduled","tone":"outline"\}/);
  assert.match(script, /Cancel only this visit\?/);
  assert.match(script, /Could not save the new order status\./);
  assert.doesNotThrow(() => new vm.Script(script.match(/<script>([\s\S]*?)<\/script>/)[1]));
});

test("orders page translates active filter labels but submits the original filter values", async () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { createOrdersPageRenderer } = require("../lib/admin/pages/orders-page");
  const url = new URL("http://localhost/admin/orders?status=scheduled&leadSource=Не+зафиксирован");
  const filters = { q: "", status: "scheduled", serviceType: "all", frequency: "all", assignment: "all",
    leadSource: url.searchParams.get("leadSource") };
  const order = { id: "one", orderStatus: "scheduled", serviceType: "standard", leadSourceChannel: filters.leadSource };
  const renderPage = createOrdersPageRenderer({
    ADMIN_ORDERS_PATH: "/admin/orders",
    escapeHtml, escapeHtmlAttribute: escapeHtml, escapeHtmlText: escapeHtml, normalizeString,
    normalizeOrderStatus: (value, fallback) => value || fallback,
    getOrdersFilters: req => ({ reqUrl: req, filters }),
    getRequestUrl: req => req,
    getProjectedOrderRecords: () => [order],
    decorateOrderForPlanning: value => value,
    filterAdminOrderRecords: values => values,
    countOrdersByStatus: () => ({ completed: 0, canceled: 0 }),
    collectNonAssignableStaffIds: () => new Set(),
    filterStaffSnapshotByHiddenStaffIds: snapshot => snapshot,
    buildStaffPlanningContext: () => ({ orderItemsByEntryId: new Map(), scheduledOrders: [] }),
    getWorkspaceAccessContext: () => ({ canEdit: true }),
    getOrderAssignedLabel: () => "", getOrderDialogId: id => `order-${id}`,
    formatCurrencyAmount: () => "$0",
    renderOrderStatusBadge: () => "", renderAdminAppSidebar: () => "", renderOrderTableRow: () => "",
    renderAdminBadge: label => `<span>${escapeHtml(label)}</span>`,
    buildAdminRedirectPath: pathname => pathname,
    renderAdminHiddenInput: (name, value) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`,
    renderAdminCard: (title, copy, body) => `<h2>${escapeHtml(title)}</h2>${body}`,
    renderAdminLayout: (title, body) => `<h1>${escapeHtml(title)}</h1>${body}`,
  });
  const english = await runWithAdminLanguage("en", () => renderPage(url));
  const russian = await renderPage(url);
  assert.match(english, /<h1>Orders<\/h1>/);
  assert.match(english, />Add order<\/a>/);
  assert.match(english, /<option value="scheduled" selected>Scheduled<\/option>/);
  assert.match(english, /<option value="Не зафиксирован" selected>Not recorded<\/option>/);
  assert.match(english, /Showing 1 of 1 orders\./);
  assert.match(russian, /<h1>Заказы<\/h1>/);
  assert.match(russian, /<option value="Не зафиксирован" selected>Не зафиксирован<\/option>/);
  assert.match(russian, /Найдено 1 из 1 заказов\./);
});
