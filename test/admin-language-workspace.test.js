"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const layout = (title, content, options) => `<h1>${title}</h1>${content}${options.bodyScripts || ""}`;
const shared = { renderAdminLayout: layout, renderAdminAppSidebar: () => "" };
const normalizeString = (value, limit) => String(value ?? "").trim().slice(0, limit);

test("staff calendar localizes controls at render time and keeps event data intact", () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { createStaffScheduleUiHelpers } = require("../lib/admin/pages/staff-schedule-ui-renderers");
  const helpers = createStaffScheduleUiHelpers({
    ADMIN_STAFF_PATH: "/admin/staff",
    STAFF_TEAM_CALENDAR_TIME_ZONE: "America/Chicago",
    escapeHtml: escape, escapeHtmlAttribute: escape, normalizeString,
    formatAdminClockTime: (value) => value,
    formatOrderCountLabel: (count) => String(count),
    formatAdminServiceLabel: (value) => value,
    formatAssignmentStatusLabel: () => "Подтверждено",
    buildAdminRedirectPath: (pathname, params) => `${pathname}?${new URLSearchParams(params)}`,
  });
  const staff = [{
    id: "cleaner-1", name: "Сотрудник <A>",
    assignedOrders: [{
      scheduleDate: "2026-10-08", scheduleTime: "09:00", assignmentStatus: "confirmed",
      entry: { id: "order-1", customerName: "Клиент <B>", serviceName: "Standard" },
    }],
    calendarAvailabilityBlocks: [{
      source: "manual", startDate: "2026-10-08", endDate: "2026-10-09",
      allDay: true, summary: "Недоступен <note>",
    }],
  }];
  const render = () => helpers.renderStaffTeamCalendarTable(staff, "2026-10-08", { view: "week" });
  assert.match(render(), /Сегодня/);
  const english = runWithAdminLanguage("en", render);
  assert.match(english, /Today/);
  assert.match(english, /aria-label="Calendar period"/);
  assert.match(english, /aria-label="Open order for Клиент &lt;B&gt;"/);
  assert.match(english, />Confirmed</);
  assert.match(english, /Сотрудник &lt;A&gt;/);
  assert.match(english, /Недоступен &lt;note&gt;/);
  assert.match(english, /name="staffId" value="cleaner-1"/);
  assert.match(english, /name="availabilityReason" value="Не может выйти на работу"/);
  assert.match(render(), /Сегодня/);
});

test("profitability localizes table headings, filter labels and script copy without changing CSV headers", () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { renderProfitabilityPage, labels } = require("../lib/admin/pages/profitability-page");
  const render = () => renderProfitabilityPage({
    rows: [], filters: { source: "referral" }, settings: {}, settingsVersion: 1, access: {},
    shared, escapeHtml: escape,
  });
  const english = runWithAdminLanguage("en", render);
  assert.match(english, /<h1>Profitability<\/h1>/);
  assert.match(english, /1\. Order ID/);
  assert.match(english, /<option value="referral" selected>Referral<\/option>/);
  assert.match(english, /placeholder="id,source"/);
  assert.match(english, /Saving…/);
  assert.equal(labels[0], "ID заказа");
  assert.match(render(), /<h1>Доходность<\/h1>/);
});

test("payroll shows English payout actions without changing names, amounts or POST parameters", async () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { createPayrollPageRenderer } = require("../lib/admin/pages/payroll-page");
  const render = createPayrollPageRenderer({
    ...shared,
    ADMIN_PAYROLL_PATH: "/admin/payroll", QUOTE_OPS_LEDGER_LIMIT: 250,
    buildAdminRedirectPath: (pathname, params) => `${pathname}?${new URLSearchParams(params)}`,
    collectNonAssignableStaffIds: () => new Set(),
    escapeHtml: escape, escapeHtmlAttribute: escape, escapeHtmlText: escape, normalizeString,
    formatAdminServiceLabel: (service) => service,
    formatCurrencyAmount: (value) => `$${Number(value).toFixed(2)}`,
    getRequestUrl: (url) => url, getWorkspaceAccessContext: () => ({ canEdit: true }),
    renderAdminBadge: (label) => `<span>${escape(label)}</span>`,
    renderAdminCard: (title, copy, content) => `<h2>${title}</h2>${content}`,
  });
  const entry = {
    id: "order-1", customerName: "Клиент <B>", selectedDate: "2026-10-08", serviceName: "Standard",
    payloadForRetry: { orderState: { status: "completed", payroll: { items: [{
      staffId: "cleaner-1", staffName: "Сотрудник <A>", amountCents: 12550, status: "owed",
      compensationType: "fixed", compensationValue: "125.50",
    }] } } },
  };
  const page = () => render(new URL("https://example.test/admin/payroll?status=owed"), {},
    { listEntries: async () => [entry] }, null);
  const english = await runWithAdminLanguage("en", page);
  assert.match(english, /<h1>Payroll<\/h1>/);
  assert.match(english, />Mark as paid<\/button>/);
  assert.match(english, /name="action" value="mark-payroll-paid"/);
  assert.match(english, /name="staffId" value="cleaner-1"/);
  assert.match(english, /Сотрудник &lt;A&gt;/);
  assert.match(english, /Клиент &lt;B&gt;/);
  assert.match(english, /\$125\.50/);
  assert.match(await page(), />Отметить выплачено<\/button>/);
});

test("settings and trash localize controls and notices while preserving submitted values", () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { createSettingsUiHelpers } = require("../lib/admin/pages/settings-ui");
  const { renderTrashPage } = require("../lib/admin/pages/trash-page");
  const settings = createSettingsUiHelpers({ normalizeString, getRequestUrl: (url) => url });
  const settingsUrl = new URL("https://example.test/admin/settings?notice=user-created");
  const trashUrl = new URL("https://example.test/admin/trash?notice=restored");
  runWithAdminLanguage("en", () => {
    assert.match(settings.renderSettingsNotice(settingsUrl), /User created\./);
    const toggle = settings.renderEmployeeToggleField();
    assert.match(toggle, /This user can be assigned to orders/);
    assert.match(toggle, /name="isEmployee" value="1" checked/);
    const trash = renderTrashPage([{ id: "a", scope: "order", row_data: { customer_name: "Заказ <A>" } }],
      trashUrl, shared, escape, { role: "admin" });
    assert.match(trash, /<h1>Trash<\/h1>/);
    assert.match(trash, /Record restored\./);
    assert.match(trash, /Заказ &lt;A&gt;/);
    assert.match(trash, /name="action" value="restore"/);
  });
  assert.match(settings.renderSettingsNotice(settingsUrl), /Пользователь создан\./);
});

test("audit localizes known values and both full and fragment views without translating stored text", async () => {
  const { runWithAdminLanguage } = require("../lib/admin/interface-language");
  const { renderAuditPage } = require("../lib/admin/pages/audit-page");
  const { renderAuditValue } = require("../lib/admin/pages/audit-value-formatters");
  const changes = [
    { field: "quote.basementCleaning", old: "yes", new: "no" },
    { field: "quote.additionalDetails", old: "Нет <note>", new: "Да" },
  ];
  const store = { list: async () => [{ id: "a", actor: {}, occurred_at: "2026-10-19T05:49:00Z",
    action: "update", entity_type: "order", entity_label: "Заказ <A>", entity_id: "a", changes }] };
  const render = (query = "") => renderAuditPage(store, new URL(`https://example.test/admin/audit${query}`),
    shared, escape, { role: "admin" });
  const [russian, english, fragment] = await Promise.all([
    render(),
    runWithAdminLanguage("en", () => render()),
    runWithAdminLanguage("en", () => render("?fragment=entries&offset=50")),
  ]);
  assert.match(russian, /<td>Да<\/td><td>Нет<\/td>/);
  assert.match(english, /Loading…/);
  for (const html of [english, fragment]) {
    assert.match(html, /<td>Yes<\/td><td>No<\/td>/);
    assert.match(html, /Нет &lt;note&gt;/);
    assert.match(html, /Заказ &lt;A&gt;/);
  }
  assert.equal(renderAuditValue("quote.basementCleaning", true, escape), "Да");
});
