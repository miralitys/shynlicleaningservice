"use strict";

const { t } = require("../interface-language");

function renderTrashPage(items, reqUrl, shared, escape, access) {
  const query = String(reqUrl.searchParams.get("q") || "").trim().toLowerCase();
  const rows = items.filter(item => !query || JSON.stringify(item.row_data).toLowerCase().includes(query));
  const formatDate = value => value ? new Date(value).toLocaleString(t("ru-RU", "en-US"), { timeZone: "America/Chicago" }) : "";
  const body = rows.map(item => {
    const raw = item.row_data || {};
    const payload = raw.payload_for_retry || raw.payloadForRetry || {};
    const order = payload.orderState || payload.adminOrder || {};
    return `<tr><td>${escape(formatDate(item.deleted_at))}</td><td>${item.scope === "order" ? t("Заказ", "Order") : t("Клиент / обращение с заказом", "Client / request with order")}</td>
      <td>${escape(raw.customer_name || raw.customerName || t("Без имени", "Unnamed"))}<br><small>${escape(item.entry_id)}</small></td>
      <td>${escape(raw.selected_date || raw.selectedDate || "")} ${escape(raw.selected_time || raw.selectedTime || "")}</td>
      <td>${escape(raw.total_price ?? raw.totalPrice ?? "")}</td><td>${escape(order.assignedStaff || "")}</td>
      <td>${escape(item.actor?.name || item.actor?.email || item.actor?.id || t("Система", "System"))}</td>
      <td><form method="post" action="/admin/trash"><input type="hidden" name="action" value="restore">
        <input type="hidden" name="trashId" value="${escape(item.id)}"><button type="submit" class="admin-button admin-button-secondary">${t("Восстановить", "Restore")}</button></form></td></tr>`;
  }).join("");
  return shared.renderAdminLayout(t("Корзина", "Trash"), `<form method="get" action="/admin/trash" class="admin-inline-actions">
    <input class="admin-input" name="q" aria-label="${t("Поиск в корзине", "Search trash")}" value="${escape(query)}"><button class="admin-button" type="submit">${t("Найти", "Search")}</button></form>
    ${reqUrl.searchParams.get("notice") === "restored" ? `<p role="status">${t("Запись восстановлена.", "Record restored.")}</p>` : ""}
    <div style="overflow-x:auto;margin-top:16px"><table class="admin-table"><thead><tr>
      <th>${t("Удалено (Chicago)", "Deleted (Chicago)")}</th><th>${t("Запись", "Record")}</th><th>${t("Клиент / ID", "Client / ID")}</th><th>${t("Уборка", "Cleaning")}</th><th>${t("Сумма, $", "Amount, $")}</th><th>${t("Команда", "Team")}</th><th>${t("Кто удалил", "Deleted by")}</th><th></th>
    </tr></thead><tbody>${body || `<tr><td colspan="8">${t("Корзина пуста.", "Trash is empty.")}</td></tr>`}</tbody></table></div>`,
  { sidebar: shared.renderAdminAppSidebar("/admin/trash", access), readOnly: false });
}

module.exports = { renderTrashPage };
