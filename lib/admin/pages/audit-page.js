"use strict";

const { t } = require("../interface-language");

const { renderAuditPaginationScript } = require("./audit-pagination-script");
const { renderAuditValue } = require("./audit-value-formatters");

const ACTIONS = { create: ["Создание", "Created"], update: ["Изменение", "Updated"], delete: ["В корзину", "Moved to trash"], restore: ["Восстановление", "Restored"] };
const STATUSES = { pending: ["Результат ещё не подтверждён", "Awaiting confirmation"], succeeded: ["Сохранено", "Saved"], failed: ["Не выполнено", "Failed"], unconfirmed: ["Запись в базе не подтверждена", "Database write not confirmed"] };
const FIELDS = {
  paymentReceivedCents: ["Получено, центы", "Received, cents"], paymentReceivedAt: ["Дата получения оплаты", "Payment received date"],
  customerName: ["Имя", "Name"], customerPhone: ["Телефон", "Phone"], customerEmail: ["Email", "Email"], fullAddress: ["Адрес", "Address"],
  totalPrice: ["Сумма", "Amount"], selectedDate: ["Дата уборки", "Cleaning date"], selectedTime: ["Время уборки", "Cleaning time"], status: ["Статус", "Status"],
  assignedStaff: ["Команда", "Team"], paymentStatus: ["Оплата", "Payment"], paymentMethod: ["Способ оплаты", "Payment method"], frequency: ["Повторяемость", "Frequency"],
  serviceType: ["Услуга", "Service"], serviceDurationMinutes: ["Длительность, мин.", "Duration, min"], payrollOverrides: ["Вознаграждение клинеров", "Cleaner pay"],
  payroll: ["Расчёт выплат", "Payroll calculation"], policyAccepted: ["Политика подписана", "Policy signed"], policyAcceptedAt: ["Дата подписи политики", "Policy signature date"],
  policyAutoSendDisabled: ["Автоотправка политики отключена", "Automatic policy delivery disabled"],
  cleanerConfirmedAt: ["Подтверждение клинером", "Cleaner confirmation"], managerConfirmedAt: ["Подтверждение менеджером", "Manager confirmation"],
  recurringAdditionalDetails: ["Комментарий для следующих уборок", "Notes for upcoming cleanings"], recurringCommentRule: ["Правило комментария серии", "Recurring series note rule"], recurringSeriesCanceledFromDate: ["Отмена серии с даты", "Series canceled from"],
  recurringSchedule: ["Перенос этой и последующих уборок", "Reschedule this and future cleanings"],
  "client.addressBook": ["Адреса и параметры жилья", "Addresses and property details"], "client.secondaryPhone": ["Дополнительный телефон", "Secondary phone"],
  "client.notes": ["Комментарий к клиенту", "Client note"],
  "client.automaticNotificationsEnabled": ["Автосообщения", "Automatic messages"], "client.paymentNotificationsEnabled": ["Уведомления об оплате", "Payment notifications"],
  "client.removedAddressKeys": ["Удалённые адреса", "Removed addresses"], "client.photosCount": ["Количество фото клиента", "Client photo count"],
  "quote.rooms": ["Спальни", "Bedrooms"], "quote.bathrooms": ["Санузлы", "Bathrooms"], "quote.squareMeters": ["Площадь", "Square footage"],
  "quote.additionalRooms": ["Дополнительные комнаты", "Additional rooms"], "quote.hasPets": ["Питомцы", "Pets"], "quote.basementCleaning": ["Подвал", "Basement"],
  "quote.services": ["Дополнительные услуги", "Add-on services"], "quote.quantityServices": ["Количество дополнительных услуг", "Add-on service quantities"],
  "quote.refrigeratorCondition": ["Холодильник", "Refrigerator"], "quote.cabinetsCondition": ["Шкафы", "Cabinets"],
  "quote.additionalDetails": ["Комментарий", "Comment"], "quote.consent": ["Согласие", "Consent"], "quote.addressLine2": ["Квартира", "Unit"],
  "quote.city": ["Город", "City"], "quote.state": ["Штат", "State"], "quote.zipCode": ["ZIP", "ZIP"],
  "quote.initialCleaning": ["Первая уборка", "Initial cleaning"], "quote.propertyType": ["Тип жилья", "Property type"],
  "completion.cleanerComment": ["Комментарий клинера", "Cleaner note"], "completion.cleanerComments": ["Комментарии клинеров", "Cleaner notes"],
  "completion.checklistItems": ["Чеклист", "Checklist"], "completion.photosSkipped": ["Без фото", "No photos"],
  "completion.beforePhotosCount": ["Количество фото до", "Before photo count"], "completion.afterPhotosCount": ["Количество фото после", "After photo count"],
};

function chicagoMidnight(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const target = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0, 10) !== value) return "";
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  let time = target;
  for (let i = 0; i < 3; i += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(time).map(part => [part.type, part.value]));
    time += target - Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  }
  return new Date(time).toISOString();
}

function auditFilters(params) {
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  const endDate = chicagoMidnight(to) ? new Date(Date.parse(`${to}T00:00:00Z`) + 86400000).toISOString().slice(0, 10) : "";
  return {
    entityType: ["client", "order"].includes(params.get("entityType")) ? params.get("entityType") : "",
    action: Object.hasOwn(ACTIONS, params.get("action")) ? params.get("action") : "",
    status: Object.hasOwn(STATUSES, params.get("status")) ? params.get("status") : "",
    actor: (params.get("actor") || "").trim().slice(0, 250),
    entityId: (params.get("entityId") || "").trim().slice(0, 250),
    q: (params.get("q") || "").trim().slice(0, 200),
    start: chicagoMidnight(from), end: chicagoMidnight(endDate),
    offset: Math.min(1000000, Math.max(0, Math.floor(Number(params.get("offset")) || 0))), limit: 51,
  };
}

async function renderAuditPage(store, reqUrl, shared, escape, access) {
  const filters = auditFilters(reqUrl.searchParams);
  const records = await store.list(filters);
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const dateTime = new Intl.DateTimeFormat(t("ru-RU", "en-US"), { timeZone: "America/Chicago", dateStyle: "short", timeStyle: "medium" });
  const rows = records.slice(0, 50).map(event => {
    const changes = event.changes || [];
    const amount = changes.find(change => change.field === "totalPrice");
    const summary = event.action === "update" && amount ? `${t("Сумма: ", "Amount: ")}${amount.old == null ? t("Не указано", "Not specified") : money.format(amount.old)} → ${amount.new == null ? t("Не указано", "Not specified") : money.format(amount.new)}`
      : event.action === "delete" ? t("Запись удалена", "Record deleted") : event.action === "create" ? t("Новая запись", "New record") : `${t("Изменено полей: ", "Fields changed: ")}${changes.length}`;
    const details = changes.map(change => `<tr><th scope="row">${escape(Object.hasOwn(FIELDS, change.field) ? t(...FIELDS[change.field]) : change.field)}</th><td>${renderAuditValue(change.field, change.old, escape)}</td><td>${renderAuditValue(change.field, change.new, escape)}</td></tr>`).join("");
    const detailsId = `audit-details-${event.id}`;
    return `<tbody data-audit-event-id="${escape(event.id)}"><tr><td><time datetime="${escape(event.occurred_at)}">${escape(dateTime.format(new Date(event.occurred_at)))}</time></td>
      <td>${escape(event.actor.name || event.actor.email || t("Автоматически", "System"))}<small>${escape(event.actor.email || event.actor.source || "")}</small></td>
      <td>${escape(Object.hasOwn(ACTIONS, event.action) ? t(...ACTIONS[event.action]) : event.action)}<small class="audit-status-${escape(event.status)}">${escape(Object.hasOwn(STATUSES, event.status) ? t(...STATUSES[event.status]) : event.status)}</small></td>
      <td>${event.entity_type === "order" ? t("Заказ", "Order") : t("Клиент", "Client")}: ${escape(event.entity_label)}<small>${escape(event.entity_id)}</small><small>${t("Источник: ", "Source: ")}${escape(event.route || t("Фоновый процесс", "Background process"))}</small></td>
      <td><details><summary aria-controls="${escape(detailsId)}">${escape(summary)}</summary></details></td></tr>
      <tr class="audit-details-row" id="${escape(detailsId)}"><td colspan="5">${details ? `<div class="audit-table-scroll"><table class="audit-diff"><colgroup><col style="width:24%"><col style="width:38%"><col style="width:38%"></colgroup><thead><tr><th>${t("Поле", "Field")}</th><th>${t("Было", "Before")}</th><th>${t("Стало", "After")}</th></tr></thead><tbody>${details}</tbody></table></div>` : t("Нет подтверждённых изменений", "No confirmed changes")}<div class="audit-details-meta"><small>${t("ID события: ", "Event ID: ")}${escape(event.id)}</small><small>${t("ID заявки: ", "Entry ID: ")}${escape(event.entry_id || "")}</small><small>${t("ID операции: ", "Request ID: ")}${escape(event.request_id || "")}</small></div></td></tr></tbody>`;
  }).join("");
  function input(name, label, type = "text") {
    return `<label class="admin-label">${escape(label)}<input class="admin-input" type="${type}" name="${name}" value="${escape(reqUrl.searchParams.get(name) || "")}"></label>`;
  }
  function select(name, label, choices) {
    return `<label class="admin-label">${escape(label)}<select class="admin-input" name="${name}"><option value="">${t("Все", "All")}</option>${Object.entries(choices).map(([key, title]) => `<option value="${key}"${filters[name] === key ? " selected" : ""}>${t(...title)}</option>`).join("")}</select></label>`;
  }
  function pageLink(offset, label, loadMore = false) {
    const params = new URLSearchParams(reqUrl.searchParams);
    params.delete("fragment");
    params.set("offset", String(offset));
    return `<a class="admin-button admin-button-secondary"${loadMore ? " data-audit-load-more" : ""} href="/admin/audit?${escape(params.toString())}">${label}</a>`;
  }
  const table = `<div class="audit-table-scroll"><table class="audit-table" data-audit-entries><colgroup><col style="width:15%"><col style="width:16%"><col style="width:13%"><col style="width:22%"><col style="width:34%"></colgroup>
      <thead><tr><th>${t("Когда (Chicago)", "When (Chicago)")}</th><th>${t("Кто", "Who")}</th><th>${t("Действие", "Action")}</th><th>${t("Запись", "Record")}</th><th>${t("Изменения", "Changes")}</th></tr></thead>
      ${rows || `<tbody><tr><td colspan="5">${t("Записей пока нет.", "No entries yet.")}</td></tr></tbody>`}</table></div>`;
  const pagination = `<nav class="audit-pagination" data-audit-pagination aria-label="${t("Страницы журнала", "Audit log pages")}">${filters.offset ? pageLink(Math.max(0, filters.offset - 50), t("Назад", "Previous")) : ""}${records.length > 50 ? pageLink(filters.offset + 50, t("Далее", "Next"), true) : ""}<span role="status" data-audit-load-status></span></nav>`;
  if (reqUrl.searchParams.get("fragment") === "entries") return table + pagination;
  return shared.renderAdminLayout(t("Журнал действий", "Audit Log"), `
    <style>
      .audit-filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:24px}
      .audit-filters .admin-label{display:flex;flex-direction:column;gap:6px;min-width:0}
      .audit-table-scroll{overflow-x:auto}.audit-table{width:100%;border-collapse:collapse;font-size:14px;table-layout:fixed}
      .audit-table th,.audit-table td{padding:12px;text-align:left;vertical-align:top;border-bottom:1px solid #e3e5e8;overflow-wrap:anywhere}
      .audit-table th{font-size:12px;background:#f6f7f8}.audit-table small{display:block;color:#626970;margin-top:6px;font-size:12px}
      .audit-table summary{cursor:pointer;font-weight:600}
      .audit-details-row{display:none}
      .audit-table>tbody:has(>tr>td>details[open])>.audit-details-row{display:table-row}
      .audit-details-row>td{background:#fafbfc;padding:16px}
      .audit-details-meta{display:flex;flex-wrap:wrap;gap:4px 20px;margin-top:8px}
      .audit-diff{width:100%;border-collapse:collapse;font-size:14px;table-layout:fixed}.audit-diff th,.audit-diff td{padding:10px}
      .audit-value-list{margin:0;padding-left:20px}.audit-value-list li+li{margin-top:6px}
      .audit-value-list small{margin-top:2px}
      .audit-table .audit-status-failed,.audit-table .audit-status-unconfirmed,.audit-table .audit-status-pending{color:#9b303b}
      .audit-pagination{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:20px;overflow-anchor:none}
      .audit-pagination [aria-disabled="true"]{opacity:.65;cursor:wait}
      .audit-pagination [hidden]{display:none}
      @media(max-width:1000px){.audit-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.audit-table{min-width:850px}}
      @media(max-width:550px){.audit-filters{grid-template-columns:minmax(0,1fr)}}
    </style>
    <form method="get" action="/admin/audit" class="audit-filters">
      ${input("from", t("С даты (Chicago)", "From date (Chicago)"), "date")}${input("to", t("По дату (Chicago)", "Through date (Chicago)"), "date")}
      ${input("q", t("Имя клиента", "Client name"))}${input("actor", t("Email сотрудника", "Staff email"), "email")}
      ${select("entityType", t("Запись", "Record"), { client: ["Клиенты", "Clients"], order: ["Заказы", "Orders"] })}${select("action", t("Действие", "Action"), ACTIONS)}
      ${input("entityId", t("ID записи / телефон клиента", "Record ID / client phone"))}${select("status", t("Результат", "Result"), STATUSES)}
      <div class="admin-inline-actions"><button class="admin-button" type="submit">${t("Найти", "Search")}</button><a href="/admin/audit">${t("Сбросить", "Reset")}</a></div>
    </form>
    ${table}${pagination}`,
  { sidebar: shared.renderAdminAppSidebar("/admin/audit", access), readOnly: true,
    bodyScripts: renderAuditPaginationScript() });
}

module.exports = { renderAuditPage, auditFilters, chicagoMidnight };
