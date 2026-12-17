"use strict";

const { t } = require("../interface-language");

const { SOURCES } = require("../../profitability");
const { COLUMNS, PAYMENT_METHODS, payoutPeople, aggregate } = require("../../profitability-report");
const { getEntryPayrollData } = require("../../payroll");
const labels = COLUMNS.map(column => column[1]);
const englishColumnLabels = {
  id: "Order ID", date: "Cleaning date", client: "Client", customerKind: "New / returning",
  service: "Cleaning type", frequency: "Frequency", status: "Status", duration: "Planned / actual hours",
  source: "Source", leadCostCents: "Lead cost", basePriceCents: "Order price", addonsCents: "Add-ons",
  discountCents: "Discount", payableCents: "Total due", paymentMethod: "Payment method", paidCents: "Paid",
  paidAt: "Payment date", tipsCents: "Tips", team: "Team", teamCount: "Cleaners",
  payout1: "Cleaner payout 1", payout2: "Cleaner payout 2", payout3: "Cleaner payout 3+",
  payoutTotalCents: "Total payouts", tipsPassed: "Tips passed on", suppliesCents: "Supplies", fuelCents: "Fuel",
  cardFeeCents: "Card fee", expensesCents: "Total expenses", profitCents: "Profit", marginPercent: "Margin, %",
  profitPerHourCents: "Profit per hour", debtCents: "Balance due", comment: "Comment",
};

const englishSourceLabels = {
  "": "Not specified", google: "Google (website/search)", website: "Direct website",
  referral: "Referral", repeat: "Returning client", other: "Other",
};
const orderStatusLabels = [
  ["new", "Новые", "New"], ["scheduled", "Запланировано", "Scheduled"], ["en-route", "В пути", "En route"],
  ["rescheduled", "Перенесено", "Rescheduled"], ["cleaning-started", "Уборка начата", "Cleaning started"],
  ["checklist", "Чеклист", "Checklist"], ["photos", "Фото", "Photos"], ["cleaning-complete", "Уборка завершена", "Cleaning complete"],
  ["invoice-sent", "Инвойс отправлен", "Invoice sent"], ["paid", "Оплачено", "Paid"], ["awaiting-review", "Ожидается отзыв", "Awaiting review"],
  ["completed", "Завершено", "Completed"], ["canceled", "Отменено", "Canceled"],
];
const englishOrderStatusLabels = Object.fromEntries(orderStatusLabels.map(([key, , en]) => [key, en]));

function sourceLabel(key, fallback) {
  return Object.hasOwn(englishSourceLabels, key) ? t(fallback, englishSourceLabels[key]) : fallback;
}

function sourceOptions() {
  return Object.fromEntries(Object.entries(SOURCES).map(([key, label]) => [key, sourceLabel(key, label)]));
}
const money = cents => cents == null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const amount = cents => cents == null ? "" : (cents / 100).toFixed(2);
const decimal = value => value == null ? "—" : new Intl.NumberFormat(t("ru-RU", "en-US"), { maximumFractionDigits: 2 }).format(value);
const percent = value => value == null ? "—" : `${decimal(value)}%`;
const hours = minutes => decimal(minutes / 60);
const knownProfit = item => item.orders && item.incomplete === item.orders ? null : item.profitCents;
const debtLabel = item => `${money(item.unknownDebt && !item.knownDebt ? null : item.debtCents)}${item.unknownDebt ? `<small>${t("Оплата не заполнена: ", "Payment not entered: ")}${item.unknownDebt}</small>` : ""}`;

const styles = `<style>
  .admin-content{grid-template-columns:minmax(0,1fr)}.admin-content>*{min-width:0}
  .profit-tabs{display:flex;gap:8px;border-bottom:1px solid #dfe1e5;margin-bottom:20px;padding-bottom:12px;flex-wrap:wrap}
  .profit-tabs [aria-current=page]{background:#9e405b;color:white}.profit-tools{display:flex;flex-wrap:wrap;align-items:end;gap:12px;margin-bottom:20px}
  .profit-tools label{display:grid;gap:6px}.profit-tools .profit-check{display:flex;align-items:center;min-height:44px}
  .profit-tools .profit-check input{width:16px;max-width:16px;height:16px;flex:none;margin:0 8px 0 0}
  .profit-scroll{overflow:auto;max-height:72vh;border:1px solid #e2e3e6;border-radius:6px;scrollbar-gutter:stable}
  .profit-table{border-collapse:separate;border-spacing:0;min-width:6500px;width:100%;font-size:13px;table-layout:fixed}
  .profit-table th,.profit-table td,.profit-summary-table th,.profit-summary-table td{padding:12px;vertical-align:top;border-bottom:1px solid #e2e3e6;text-align:left;overflow-wrap:anywhere}
  .profit-table thead th{position:sticky;top:0;background:#f5f6f7;z-index:2}.profit-table tfoot{background:#f5f6f7;font-weight:700}
  .profit-table input:not([type=hidden]),.profit-table select,.profit-table textarea{width:100%;min-width:0;min-height:36px;border:1px solid #d4d7dc;border-radius:4px;padding:7px;font:inherit;background:white;box-sizing:border-box}
  .profit-table textarea{min-height:90px;resize:vertical}.profit-table tbody td:nth-child(3){position:sticky;left:0;z-index:1;background:white;border-right:1px solid #e2e3e6}
  .profit-table tbody td:nth-child(3)>a,.profit-table tbody td:nth-child(3)>button{display:block}.profit-table tbody td:nth-child(3)>button{width:max-content;max-width:100%}
  .profit-table thead th:nth-child(3){left:0;z-index:3}.profit-table label{display:grid;gap:5px;margin-bottom:9px}
  .profit-table small,.profit-summary-table small{display:block;color:#62666d;font-weight:400}.profit-negative{color:#a22e46}.profit-positive{color:#176d61}
  .profit-status{min-height:22px;margin:8px 0}.profit-settings,.profit-summary-section{margin-top:28px;border-top:1px solid #ddd;padding-top:18px}
  .profit-table button{margin-top:10px}.profit-count{margin-bottom:12px;color:#62666d}.profit-overview{display:flex;flex-wrap:wrap;gap:24px;margin:24px 0}
  .profit-overview div{min-width:120px}.profit-overview dt{font-size:13px;color:#62666d}.profit-overview dd{margin:6px 0;font-size:22px;font-weight:700}
  .profit-overview small{font-size:12px;display:block;font-weight:400;color:#62666d}
  .profit-summary-scroll{overflow:auto}.profit-summary-table{border-collapse:collapse;width:100%;min-width:850px;font-size:14px}
  .profit-summary-table th{background:#f5f6f7}.profit-summary-table td:not(:first-child){font-variant-numeric:tabular-nums}
  .profit-summary-section h2{font-size:20px}.profit-history-link{white-space:nowrap}
  @media(max-width:700px){.profit-tools>label{flex:1 1 130px}.profit-tools input,.profit-tools select{width:100%;max-width:100%}.profit-scroll{max-height:68vh}.profit-overview{gap:18px}.profit-overview dd{font-size:20px}}
</style>`;

function renderOrders(rows, e, limitedEditor = false) {
  const totals = aggregate(rows);
  const options = (values, value, emptyLabel) => `<option value="">${emptyLabel}</option>${Object.entries(values).map(([id, label]) => `<option value="${e(id)}"${id === value ? " selected" : ""}>${e(label)}</option>`).join("")}`;
  const table = rows.map(row => {
    const { order, record, source, team, metrics: m } = row;
    const data = record.data;
    const id = `profit-${order.id}`;
    const people = payoutPeople(row);
    const input = (name, label, value, attrs = 'type="number" min="0" step="0.01"') =>
      limitedEditor && !name.startsWith("payout:") && name !== "paidAt" ? e(value || "—") :
        `<input form="${e(id)}" name="${name}" aria-label="${e(label)}: ${e(order.customerName)}" value="${e(value)}" ${attrs}>`;
    const select = (name, label, contents) => `<select form="${e(id)}" name="${name}" aria-label="${e(label)}: ${e(order.customerName)}">${contents}</select>`;
    const payout = person => {
      const settled = getEntryPayrollData(order.entry).items.some(item => item.staffId === person.id && item.status === "paid");
      return `<label>${e(person.name)}${input(`payout:${e(person.id)}`, `${t("Выплата ", "Payout for ")}${person.name}`, amount(data.payouts?.find(item => item.staffId === person.id)?.cents), settled ? 'type="number" step="0.01" readonly aria-readonly="true"' : undefined)}</label>`;
    };
    const cells = {
      id: `<a href="/admin/orders?order=${encodeURIComponent(order.id)}">${e(order.id)}</a>`,
      date: `${e(order.selectedDate || "—")}<small>${e(order.selectedTime || "")}</small>`,
      client: `<a href="/admin/clients?client=${encodeURIComponent(row.clientKey)}">${e(order.customerName)}</a>
        <button form="${e(id)}" type="submit" class="admin-button">${t("Сохранить", "Save")}</button><p class="profit-status" role="status"></p>
        <a class="profit-history-link" href="/admin/profitability?history=${encodeURIComponent(order.id)}">${t("История", "History")}</a>`,
      customerKind: row.isNewCustomer ? t("Новый", "New") : t("Повторный", "Returning"), service: e(order.serviceLabel),
      frequency: e(order.frequency ? order.frequencyLabel : t("Разовая", "One-time")), status: e(Object.hasOwn(englishOrderStatusLabels, order.orderStatus) ? t(order.orderStatusLabel, englishOrderStatusLabels[order.orderStatus]) : order.orderStatusLabel),
      duration: `<label>${t("План: ", "Planned: ")}${hours(order.serviceDurationMinutes || 0)}<span>${t("Факт", "Actual")}</span>${input("actualHours", t("Фактические часы", "Actual hours"), data.actualMinutes == null ? "" : String(Number((data.actualMinutes / 60).toFixed(4))), `type="number" min="0.0167" max="168" step="any" placeholder="${e(hours(m.actualMinutes))}"`)}</label>`,
      source: select("source", t("Источник", "Source"), options(sourceOptions(), source, t("Не указан", "Not specified"))),
      leadCostCents: input("leadCost", t("Стоимость лида", "Lead cost"), amount(m.leadCostCents)),
      basePriceCents: money(m.basePriceCents), addonsCents: input("addons", t("Допы", "Add-ons"), amount(m.addonsCents)),
      discountCents: input("discount", t("Скидка", "Discount"), amount(m.discountCents)), payableCents: money(m.payableCents),
      paymentMethod: select("paymentMethod", t("Способ оплаты", "Payment method"), options({ ...PAYMENT_METHODS, invoice: t(PAYMENT_METHODS.invoice, "Invoice (card)") }, data.paymentMethod ?? order.paymentMethod, t("Не указан", "Not specified"))),
      paidCents: input("paidAmount", t("Оплачено", "Paid"), amount(data.paidCents), `type="number" min="0" step="0.01" placeholder="${e(t("Не заполнено", "Not entered"))}"`),
      paidAt: input("paidAt", t("Дата оплаты", "Payment date"), data.paidAt || "", 'type="date"'),
      tipsCents: input("tips", t("Чаевые", "Tips"), amount(m.tipsCents)), team: team.map(person => e(person.name)).join("<br>") || t("Не назначена", "Unassigned"), teamCount: team.length,
      payout1: people[0] ? payout(people[0]) : "—", payout2: people[1] ? payout(people[1]) : "—", payout3: people.slice(2).map(payout).join("") || "—",
      payoutTotalCents: `<strong>${money(m.payoutTotalCents)}</strong>`,
      tipsPassed: limitedEditor ? data.tipsPassed ? t("Да", "Yes") : t("Нет", "No") : select("tipsPassed", t("Чаевые переданы", "Tips passed on"), `<option value="no"${!data.tipsPassed ? " selected" : ""}>${t("Нет", "No")}</option><option value="yes"${data.tipsPassed ? " selected" : ""}>${t("Да", "Yes")}</option>`),
      suppliesCents: money(m.suppliesCents), fuelCents: money(m.fuelCents), cardFeeCents: money(m.cardFeeCents), expensesCents: money(m.expensesCents),
      profitCents: `<strong class="${m.profitCents < 0 ? "profit-negative" : "profit-positive"}">${m.canceled ? t("Не учитывается", "Excluded") : m.complete ? money(m.profitCents) : "—"}</strong>${!m.complete && !m.canceled ? `<small>${t("Не заполнено", "Incomplete")}</small>` : ""}`,
      marginPercent: m.complete ? percent(m.marginPercent) : "—", profitPerHourCents: m.complete ? money(m.profitPerHourCents) : "—",
      debtCents: money(m.debtCents),
      comment: `<textarea form="${e(id)}" name="comment" maxlength="4000" aria-label="${t("Комментарий: ", "Comment: ")}${e(order.customerName)}">${e(data.comment || "")}</textarea>
        <form id="${e(id)}" method="post" action="/admin/profitability" data-profit-form>
          <input type="hidden" name="orderUpdatedAt" value="${e(order.entry?.updatedAt || "")}">
          <input type="hidden" name="action" value="update"><input type="hidden" name="entryId" value="${e(order.id)}"><input type="hidden" name="version" value="${record.version}">
        </form>`,
    };
    return `<tr data-profit-row="${e(order.id)}">${COLUMNS.map(([key]) => `<td data-column="${key}">${cells[key]}</td>`).join("")}</tr>`;
  }).join("");
  const totalCell = key => {
    if (key === "id") return t("Итого без отменённых", "Total excluding canceled orders");
    if (key === "duration") return `${hours(totals.plannedMinutes)} / ${hours(totals.actualMinutes)}`;
    if (key === "profitCents") return `${money(knownProfit(totals))}${totals.incomplete ? `<small>${t("Не заполнено: ", "Incomplete: ")}${totals.incomplete}</small>` : ""}`;
    if (key === "debtCents") return debtLabel(totals);
    if (key === "marginPercent") return percent(totals.marginPercent);
    if (key === "profitPerHourCents") return money(totals.profitPerHourCents);
    return typeof totals[key] === "number" && key.endsWith("Cents") ? money(totals[key]) : "";
  };
  return `<div data-profit-report><p class="profit-count">${t("Заказов: ", "Orders: ")}${rows.length} · ${t("Финансовые данные не заполнены: ", "Missing financial data: ")}${totals.incomplete}</p>
    <div class="profit-scroll" tabindex="0" aria-label="${t("Доходность по заказам", "Profitability by order")}"><table class="profit-table"><colgroup>${COLUMNS.map(([key]) => `<col style="width:${key === "comment" ? 270 : key === "client" || key === "team" || key.startsWith("payout") ? 210 : 180}px">`).join("")}</colgroup>
    <thead><tr>${COLUMNS.map(([key, label], index) => `<th scope="col">${index + 1}. ${t(label, englishColumnLabels[key] || label)}</th>`).join("")}</tr></thead>
    <tbody>${table || `<tr><td colspan="34">${t("Заказов по фильтру нет.", "No orders match these filters.")}</td></tr>`}</tbody>
    <tfoot><tr>${COLUMNS.map(([key]) => `<td>${totalCell(key)}</td>`).join("")}</tr></tfoot></table></div></div>`;
}

function renderSummary(summary, e) {
  const profit = item => `${money(knownProfit(item))}${item.incomplete ? `<small>${t("Не заполнено: ", "Incomplete: ")}${item.incomplete}</small>` : ""}`;
  const table = (title, headings, items, values, id, labelFor = item => item.label) => `<section class="profit-summary-section" id="${id}"><h2>${title}</h2><div class="profit-summary-scroll"><table class="profit-summary-table">
    <thead><tr>${headings.map(text => `<th scope="col">${text}</th>`).join("")}</tr></thead><tbody>${items.map(item => `<tr><th scope="row">${e(labelFor(item))}</th>${values(item).map(value => `<td>${value}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${headings.length}">${t("Нет данных по фильтру.", "No data matches these filters.")}</td></tr>`}</tbody></table></div></section>`;
  const total = summary.totals;
  return `<div data-profit-summary>
    <dl class="profit-overview">${[[t("Заказов", "Orders"), total.orders], [t("Оплачено", "Paid"), money(total.paidCents)], [t("Выплаты", "Payouts"), money(total.payoutTotalCents)], [t("Подтверждённая прибыль", "Confirmed profit"), money(knownProfit(total))], [t("Маржа", "Margin"), percent(total.marginPercent)], [t("Долг / аванс", "Balance due / advance"), debtLabel(total)]]
      .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>
    <p class="profit-count">${t("Финансовые данные не заполнены: ", "Missing financial data: ")}${total.incomplete}</p>
    ${table(t("По месяцам", "By Month"), [t("Месяц уборки", "Cleaning month"), t("Заказов", "Orders"), t("Оплачено", "Paid"), t("Выплаты", "Payouts"), t("Расходы", "Expenses"), t("Прибыль", "Profit"), t("Маржа", "Margin"), t("Долг / аванс", "Balance due / advance")], summary.months,
      item => [item.orders, money(item.paidCents), money(item.payoutTotalCents), money(item.expensesCents), profit(item), percent(item.marginPercent), debtLabel(item)], "months", item => item.key === "" ? t(item.label, "No date set") : item.label)}
    ${table(t("По источникам", "By Source"), [t("Источник", "Source"), t("Заказов", "Orders"), t("Новых клиентов", "New clients"), t("Оплачено", "Paid"), t("Прибыль", "Profit"), t("Стоимость лидов", "Lead costs"), t("Стоимость привлечения", "Acquisition cost"), t("Заказов на клиента", "Orders per client")], summary.sources,
      item => [item.orders, item.newClients, money(item.paidCents), profit(item), money(item.leadCostCents), money(item.acquisitionCostCents), decimal(item.averageOrders)], "sources", item => sourceLabel(item.key, item.label))}
    ${table(t("По типам уборки", "By Cleaning Type"), [t("Услуга", "Service"), t("Заказов", "Orders"), t("Часы", "Hours"), t("Оплачено", "Paid"), t("Прибыль", "Profit"), t("Прибыль на час", "Profit per hour")], summary.types,
      item => [item.orders, hours(item.actualMinutes), money(item.paidCents), profit(item), money(item.profitPerHourCents)], "types")}
    ${table(t("Регулярные и разовые", "Recurring and One-Time Cleanings"), [t("Уборки", "Cleanings"), t("Заказов", "Orders"), t("Оплачено", "Paid"), t("Расходы", "Expenses"), t("Прибыль", "Profit"), t("Прибыль на час", "Profit per hour")], summary.regularity,
      item => [item.orders, money(item.paidCents), money(item.expensesCents), profit(item), money(item.profitPerHourCents)], "regularity", item => t(item.label, item.key === "regular" ? "Recurring" : "One-time"))}
    ${table(t("По клинерам", "By Cleaner"), [t("Клинер", "Cleaner"), t("Заказов", "Orders"), t("Часы на объекте", "Hours on site"), t("Выплаты", "Payouts"), t("Оплачено по его заказам", "Payments on their orders"), t("Не заполнено", "Incomplete")], summary.cleaners,
      item => [item.orders, hours(item.minutes), money(item.payoutCents), money(item.paidCents), item.incomplete], "cleaners")}
    ${table(t("Отмены и переносы по источникам", "Cancellations and Reschedules by Source"), [t("Источник", "Source"), t("Всего записей", "Total records"), t("Отменено", "Canceled"), t("Доля отмен", "Cancellation rate"), t("Сейчас перенесено", "Currently rescheduled"), t("Доля переносов", "Reschedule rate")], summary.sources,
      item => [item.allOrders, item.canceled, percent(item.canceledPercent), item.rescheduled, percent(item.rescheduledPercent)], "source-cancellations", item => sourceLabel(item.key, item.label))}
    ${table(t("Отмены и переносы по услугам", "Cancellations and Reschedules by Service"), [t("Услуга", "Service"), t("Всего записей", "Total records"), t("Отменено", "Canceled"), t("Доля отмен", "Cancellation rate"), t("Сейчас перенесено", "Currently rescheduled"), t("Доля переносов", "Reschedule rate")], summary.types,
      item => [item.allOrders, item.canceled, percent(item.canceledPercent), item.rescheduled, percent(item.rescheduledPercent)], "type-cancellations")}
    </div>`;
}

function renderProfitabilityPage({ rows, allRows = rows, summary, view = "orders", settings, settingsVersion, filters, access, shared, escapeHtml: e, notice = "", importPreview = null }) {
  const query = new URLSearchParams(filters);
  const link = target => {
    const params = new URLSearchParams(query);
    if (target === "summary") { params.set("view", target); if (!filters.status) params.delete("status"); }
    return `/admin/profitability?${e(params.toString())}`;
  };
  const csv = new URLSearchParams(query); csv.set("format", "csv");
  const options = (items, current) => items.map(([value, label]) => `<option value="${e(value)}"${current === value ? " selected" : ""}>${e(label)}</option>`).join("");
  const serviceTypes = [...new Map(allRows.map(row => [row.order.serviceType, row.order.serviceLabel])).entries()];
  const cleaners = [...new Map(allRows.flatMap(row => row.team.map(person => [person.id, person.name]))).entries()];
  const statuses = [["", t("Все, кроме отменённых", "All except canceled")], ["all", t("Все", "All")],
    ...orderStatusLabels.map(([key, ru, en]) => [key, t(ru, en)])];
  const content = `${styles}<nav class="profit-tabs" aria-label="${t("Доходность", "Profitability")}">
    <a class="admin-button admin-button-secondary" href="${link("orders")}"${view === "orders" ? ' aria-current="page"' : ""}>${t("По заказам", "By Order")}</a>
    <a class="admin-button admin-button-secondary" href="${link("summary")}"${view === "summary" ? ' aria-current="page"' : ""}>${t("Сводка", "Summary")}</a></nav>
    ${notice ? `<p role="status" class="admin-alert">${e(notice)}</p>` : ""}
    <form method="get" class="profit-tools">${view === "summary" ? '<input type="hidden" name="view" value="summary">' : ""}
      <label>${t("С даты", "From date")}<input class="admin-input" type="date" name="start" value="${e(filters.start)}"></label>
      <label>${t("По дату", "Through date")}<input class="admin-input" type="date" name="end" value="${e(filters.end)}"></label>
      <label>${t("Статус", "Status")}<select class="admin-input" name="status">${options(statuses, filters.status)}</select></label>
      <label>${t("Источник", "Source")}<select class="admin-input" name="source">${options([["", t("Все", "All")], ...Object.entries(sourceOptions())], filters.source)}</select></label>
      <label>${t("Тип уборки", "Cleaning type")}<select class="admin-input" name="serviceType">${options([["", t("Все", "All")], ...serviceTypes], filters.serviceType)}</select></label>
      <label>${t("Клинер", "Cleaner")}<select class="admin-input" name="cleaner">${options([["", t("Все", "All")], ...cleaners], filters.cleaner)}</select></label>
      <label class="profit-check"><input type="checkbox" name="debt" value="1"${filters.debt ? " checked" : ""}>${t("Только с долгом", "Balance due only")}</label>
      <button class="admin-button" type="submit">${t("Применить", "Apply")}</button><a class="admin-button admin-button-secondary" href="/admin/profitability?${e(csv.toString())}">${t("CSV заказов", "Orders CSV")}</a>
    </form>
    ${view === "summary" ? renderSummary(summary, e) : renderOrders(rows, e, access.limitedEditor)}
    ${access.limitedEditor ? "" : `<details class="profit-settings"><summary>${t("Расходы на заказ", "Per-Order Expenses")}</summary><form method="post" action="/admin/profitability" class="profit-tools">
      <input type="hidden" name="action" value="settings"><input type="hidden" name="version" value="${settingsVersion}">
      <label>${t("Расходники, $", "Supplies, $")}<input class="admin-input" name="supplies" type="number" min="0" step="0.01" required value="${amount(settings.suppliesCents || 0)}"></label>
      <label>${t("Бензин, $", "Fuel, $")}<input class="admin-input" name="fuel" type="number" min="0" step="0.01" required value="${amount(settings.fuelCents || 0)}"></label>
      <label>${t("Комиссия Invoice, %", "Invoice fee, %")}<input class="admin-input" name="cardFee" type="number" min="0" max="100" step="0.01" required value="${amount(settings.cardFeeBasisPoints || 0)}"></label>
      <button class="admin-button" type="submit">${t("Сохранить расходы", "Save expenses")}</button></form></details>
    <details class="profit-settings"><summary>${t("Импорт источников CSV", "Import Sources from CSV")}</summary><form method="post" action="/admin/profitability">
      <input type="hidden" name="action" value="preview-import"><label class="admin-label">${t("ID заказа, источник", "Order ID, source")}<textarea class="admin-input" name="csv" rows="5" required placeholder="${e(t("ID заказа,источник", "id,source"))}"></textarea></label>
      <button class="admin-button" type="submit">${t("Проверить импорт", "Preview import")}</button></form></details>
    ${importPreview ? `<section><h2>${t("Проверка импорта", "Import Preview")}</h2><ul>${importPreview.items.map(item => `<li>${e(item.id)}: ${e(item.oldLabel)} → ${e(item.label)}</li>`).join("")}</ul><form method="post" action="/admin/profitability"><input type="hidden" name="action" value="apply-import"><input type="hidden" name="csv" value="${e(importPreview.csv)}"><input type="hidden" name="versions" value="${e(JSON.stringify(importPreview.versions))}"><button class="admin-button" type="submit">${t("Применить импорт", "Apply import")}</button></form></section>` : ""}`}
    <script>(()=>{let saving=false;document.addEventListener('submit',async event=>{
      const form=event.target;if(!form.matches('[data-profit-form]'))return;event.preventDefault();if(saving)return;
      saving=true;const row=form.closest('tr');const status=row.querySelector('[role="status"]');const body=new URLSearchParams(new FormData(form));
      const controls=Array.from(row.querySelectorAll('input,select,textarea,button'));controls.forEach(control=>control.disabled=true);status.textContent=${JSON.stringify(t("Сохраняется…", "Saving…"))};
      const saveButtons=Array.from(document.querySelectorAll('[data-profit-row] button'));saveButtons.forEach(button=>button.disabled=true);
      let saved=false;try{const response=await fetch(form.getAttribute('action'),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'application/json'},body});const result=await response.json();
        if(!response.ok||!result.ok)throw new Error(result.message||${JSON.stringify(t("Не удалось сохранить.", "Could not save."))});saved=true;form.elements.version.value=result.version;
        const fresh=await fetch(window.location.href,{headers:{'Accept':'text/html'},cache:'no-store'});if(!fresh.ok)throw new Error(${JSON.stringify(t("Не удалось обновить итог.", "Could not refresh totals."))});
        const doc=new DOMParser().parseFromString(await fresh.text(),'text/html');const next=doc.querySelector('[data-profit-report]');if(!next)throw new Error(${JSON.stringify(t("Не удалось обновить итог.", "Could not refresh totals."))});
        const old=document.querySelector('[data-profit-report]');const scroll=old.querySelector('.profit-scroll');const left=scroll.scrollLeft,top=scroll.scrollTop;
        const current=Array.from(next.querySelectorAll('[data-profit-row]')).find(item=>item.dataset.profitRow===row.dataset.profitRow);
        if(current){row.replaceWith(current);current.querySelector('[role="status"]').textContent=${JSON.stringify(t("Сохранено", "Saved"))};}else row.remove();
        old.querySelector('tfoot').replaceWith(next.querySelector('tfoot'));old.querySelector('.profit-count').replaceWith(next.querySelector('.profit-count'));
        scroll.scrollTo(left,top);
      }catch(error){status.textContent=(saved?${JSON.stringify(t("Сохранено. ", "Saved. "))}:'')+error.message;}finally{controls.forEach(control=>control.disabled=false);saveButtons.forEach(button=>button.disabled=false);saving=false;}
    });})();</script>`;
  return shared.renderAdminLayout(t("Доходность", "Profitability"), content, { sidebar: shared.renderAdminAppSidebar("/admin/profitability", access), kicker: false });
}

module.exports = { renderProfitabilityPage, money, amount, labels, renderOrders, renderSummary };
