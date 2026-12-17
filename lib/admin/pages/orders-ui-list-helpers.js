"use strict";
const { t } = require("../interface-language");
const { formatOrderDurationDisplay, formatOrderScheduleDisplay, getOrderCustomerDisplayName, getOrderDialogAriaLabel, getOrderStatusLabel } = require("./orders-ui-primitives");
const { formatLeadSourceChannelLabel } = require("./lead-attribution-ui");

function createOrdersUiListHelpers(deps = {}) {
  const {
    ADMIN_ORDERS_PATH,
    escapeHtml,
    escapeHtmlAttribute,
    formatAdminPhoneNumber,
    formatAdminDateTime,
    formatCurrencyAmount,
    getAdminClientAvatarInitials,
    getAdminClientAvatarToneClass,
    getOrderAssignedLabel,
    getOrderDialogId,
    renderAdminBadge,
    renderAdminDeleteIconButton,
    renderAdminEditIcon,
    renderAdminPickerField,
    renderOrderPaymentStatusBadge,
    renderOrderResponsibleSelect,
    renderOrderServiceDurationInputs,
    renderOrderSnapshot,
    renderOrderStatusBadge,
    renderQuoteOpsStatusBadge,
  } = deps;

  function renderOrderTableRow(order, returnTo, options = {}) {
    const planningItem = options.planningItem || null;
    const assignedLabel = getOrderAssignedLabel(order, planningItem);
    const dialogId = getOrderDialogId(order.id);
    const customerPhoneLabel = formatAdminPhoneNumber(order.customerPhone);
    const contactCell = [customerPhoneLabel, order.customerEmail].filter(Boolean);
    const scheduleNote =
      order.serviceDurationLabel && order.serviceDurationLabel !== "Не указана"
        ? `${t("Длительность", "Duration")}: ${formatOrderDurationDisplay(order.serviceDurationLabel, order.serviceDurationMinutes)}`
        : order.hasSchedule
          ? t("Визит назначен", "Visit scheduled")
          : t("Нужно назначить", "Scheduling needed");

    return `<tr
      class="admin-table-row-clickable"${options.listKey ? ` data-admin-list-key="${escapeHtmlAttribute(options.listKey)}"` : ""}
      tabindex="0"
      data-admin-dialog-row="true"
      data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"
      ${options.dialogUrl ? `data-admin-dialog-url="${escapeHtmlAttribute(options.dialogUrl)}"` : ""}
      ${options.dialogFallbackUrl ? `data-admin-dialog-fallback-url="${escapeHtmlAttribute(options.dialogFallbackUrl)}"` : ""}
      aria-label="${escapeHtmlAttribute(getOrderDialogAriaLabel(order))}"
    >
      <td>
        <div class="admin-client-table-cell">
          <span class="admin-client-avatar ${getAdminClientAvatarToneClass(order.customerName || order.requestId || order.id)}">${escapeHtml(getAdminClientAvatarInitials(order.customerName || order.requestId || t("Заказ", "Order")))}</span>
          <div class="admin-table-stack">
            <span class="admin-table-link">${escapeHtml(getOrderCustomerDisplayName(order))}</span>
            <span class="admin-table-muted">${escapeHtml(order.requestId || t("Номер не указан", "No order number"))} • ${escapeHtml(order.serviceLabel)}</span>
            <div class="admin-inline-badge-row">
              ${order.frequency ? renderAdminBadge(order.frequencyLabel, "outline") : ""}
              ${order.needsAttention ? renderAdminBadge(t("Нужно проверить", "Needs review"), "danger") : ""}
            </div>
          </div>
        </div>
      </td>
      <td>
        ${contactCell.length > 0
          ? `<div class="admin-table-cell-stack">
              ${customerPhoneLabel ? `<span class="admin-table-strong">${escapeHtml(customerPhoneLabel)}</span>` : ""}
              ${order.customerEmail ? `<span class="admin-table-muted admin-line-clamp-two">${escapeHtml(order.customerEmail)}</span>` : ""}
            </div>`
          : `<span class="admin-table-muted">${t("Не указаны", "Not provided")}</span>`}
      </td>
      <td>
        <div class="admin-table-cell-stack">
          <span class="admin-table-strong">${escapeHtml(formatOrderScheduleDisplay(order.scheduleLabel))}</span>
          <span class="admin-table-muted">${escapeHtml(scheduleNote)}</span>
        </div>
      </td>
      <td>
        <div class="admin-table-cell-stack">
          <span class="admin-table-strong">${escapeHtml(assignedLabel)}</span>
          ${!order.isAssigned ? `<span>${renderAdminBadge(t("Команда не назначена", "Crew not assigned"), "danger")}</span>` : ""}
        </div>
      </td>
      <td>
        <div class="admin-orders-status-stack">
          <div class="admin-inline-badge-row">
            ${renderOrderStatusBadge(order.orderStatus)}
            ${renderOrderPaymentStatusBadge(order.paymentStatus)}
            ${order.needsAttention ? renderQuoteOpsStatusBadge(order.crmStatus) : ""}
          </div>
          ${order.needsAttention ? `<span class="admin-table-muted">${t("Есть вопрос по CRM", "CRM needs attention")}</span>` : ""}
        </div>
      </td>
      <td>
        ${order.fullAddress
          ? `<div class="admin-table-cell-stack">
              <span class="admin-line-clamp-two">${escapeHtml(order.fullAddress)}</span>
            </div>`
          : `<span class="admin-table-muted">${t("Не указан", "Not provided")}</span>`}
      </td>
      ${options.showLeadSource ? `<td><div class="admin-table-cell-stack"><span>${escapeHtml(formatLeadSourceChannelLabel(order.leadSourceChannel))}</span>${order.leadFormType ? `<span class="admin-table-muted">${escapeHtml(order.leadFormType)}</span>` : ""}</div></td>` : ""}
      <td class="admin-table-number">
        <div class="admin-table-cell-stack">
          <span class="admin-table-strong">${escapeHtml(formatCurrencyAmount(order.totalPrice))}</span>
          <span class="admin-table-muted">${escapeHtml(order.paymentMethodLabel)}</span>
        </div>
      </td>
    </tr>`;
  }

  function renderOrderEntryCard(order, returnTo, options = {}) {
    const planningItem = options.planningItem || null;
    const staffRecords = Array.isArray(options.staffRecords) ? options.staffRecords : [];
    const canDelete = options.canDelete !== false;
    const canEdit = options.canEdit !== false;
    const canScheduleNextOrder =
      canEdit && !order.recurringNextEntryId && (Boolean(order.frequency) || order.orderStatus === "completed");
    const dialogId = getOrderDialogId(order.id);
    const planningTeamLabel =
      planningItem && planningItem.assignedStaff.length > 0
        ? planningItem.assignedStaff.map((staffRecord) => staffRecord.name).join(", ")
        : "";
    const assignedLabel = planningTeamLabel || order.assignedStaff || t("Не назначен", "Unassigned");
    const createdLabel = formatAdminDateTime(order.createdAt);
    const focusBadges = [];
    if (!order.hasSchedule && order.orderStatus !== "completed" && order.orderStatus !== "canceled") {
      focusBadges.push(renderAdminBadge(t("Нужно назначить дату", "Schedule needed"), "outline"));
    }
    if (!order.isAssigned && order.orderStatus !== "completed" && order.orderStatus !== "canceled") {
      focusBadges.push(renderAdminBadge(t("Нет команды", "No crew"), "outline"));
    }
    if (order.needsAttention) {
      focusBadges.push(renderAdminBadge(t("CRM требует внимания", "CRM needs attention"), "danger"));
    }

    return `<article class="admin-order-card admin-order-card-${escapeHtmlAttribute(order.orderStatus)}${order.needsAttention ? " admin-order-card-attention" : ""}">
      <div class="admin-order-card-head">
        <div class="admin-order-title-block">
          <p class="admin-order-request">Request ${escapeHtml(order.requestId || t("не указан", "not provided"))}</p>
          <h3 class="admin-order-title">
            <button
              class="admin-table-link admin-table-link-button"
              type="button"
              data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"
            >${escapeHtml(getOrderCustomerDisplayName(order))}</button>
          </h3>
          <p class="admin-order-caption">${escapeHtml(order.serviceLabel)} • ${escapeHtml(formatCurrencyAmount(order.totalPrice))} • ${t("создан", "created")} ${escapeHtml(createdLabel)}</p>
        </div>
        <div class="admin-entry-meta">
          ${planningItem ? renderAdminBadge(planningItem.assignmentStatusLabel || "", "outline") : ""}
          ${renderOrderStatusBadge(order.orderStatus)}
          ${renderOrderPaymentStatusBadge(order.paymentStatus)}
          ${renderAdminBadge(order.serviceLabel, "outline")}
          ${order.frequency ? renderAdminBadge(order.frequencyLabel, "outline") : ""}
          ${renderQuoteOpsStatusBadge(order.crmStatus)}
        </div>
      </div>
      <div class="admin-order-focus">
        ${focusBadges.length > 0
          ? focusBadges.join("")
          : `<span class="admin-order-focus-copy">${t("Заказ читается как готовый к работе: дата, команда и CRM-статус уже на месте.", "The order is ready: the schedule, crew, and CRM status are set.")}</span>`}
      </div>
      <div class="admin-order-snapshot-grid">
        ${renderOrderSnapshot(t("Дата и время", "Date and time"), formatOrderScheduleDisplay(order.scheduleLabel))}
        ${renderOrderSnapshot(t("Длительность", "Duration"), formatOrderDurationDisplay(order.serviceDurationLabel, order.serviceDurationMinutes) || t("Не указана", "Not set"))}
        ${renderOrderSnapshot(t("Команда", "Crew"), assignedLabel)}
        ${renderOrderSnapshot(t("Оплата", "Payment"), `${order.paymentStatusLabel} • ${order.paymentMethodLabel}`)}
        ${renderOrderSnapshot(t("Повторяемость", "Frequency"), order.frequencyLabel)}
        ${renderOrderSnapshot(t("Контакты", "Contact"), [formatAdminPhoneNumber(order.customerPhone) || t("Телефон не указан", "No phone number"), order.customerEmail || ""].filter(Boolean).join(" • "))}
        ${renderOrderSnapshot(t("Адрес", "Address"), order.fullAddress || t("Не указан", "Not provided"), { wide: true })}
      </div>
      <details class="admin-details admin-order-editor">
        <summary class="admin-icon-button admin-edit-button admin-order-editor-summary" aria-label="${escapeHtmlAttribute(t("Редактировать заказ", "Edit order"))}" title="${escapeHtmlAttribute(t("Редактировать заказ", "Edit order"))}">
          ${renderAdminEditIcon(t("Редактировать заказ", "Edit order"))}
        </summary>
        <div class="admin-order-editor-body">
          <form class="admin-form-grid admin-form-grid-two admin-order-form" method="post" action="${ADMIN_ORDERS_PATH}" data-admin-completion-status="${escapeHtmlAttribute(order.orderStatus)}" data-admin-completion-payment="${escapeHtmlAttribute(order.paymentStatus)}">
            <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
            <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
            <label class="admin-label">
              ${t("Статус заказа", "Order status")}
              <select class="admin-input" name="orderStatus">
                <option value="new"${order.orderStatus === "new" ? " selected" : ""}>${getOrderStatusLabel("new")}</option>
                <option value="scheduled"${order.orderStatus === "scheduled" ? " selected" : ""}>${getOrderStatusLabel("scheduled")}</option>
                <option value="en-route"${order.orderStatus === "en-route" ? " selected" : ""}>${getOrderStatusLabel("en-route")}</option>
                <option value="rescheduled"${order.orderStatus === "rescheduled" ? " selected" : ""}>${getOrderStatusLabel("rescheduled")}</option>
                <option value="cleaning-started"${order.orderStatus === "cleaning-started" ? " selected" : ""}>${getOrderStatusLabel("cleaning-started")}</option>
                <option value="checklist"${order.orderStatus === "checklist" ? " selected" : ""}>${getOrderStatusLabel("checklist")}</option>
                <option value="photos"${order.orderStatus === "photos" ? " selected" : ""}>${getOrderStatusLabel("photos")}</option>
                <option value="cleaning-complete"${order.orderStatus === "cleaning-complete" ? " selected" : ""}>${getOrderStatusLabel("cleaning-complete")}</option>
                <option value="invoice-sent"${order.orderStatus === "invoice-sent" ? " selected" : ""}>${getOrderStatusLabel("invoice-sent")}</option>
                <option value="paid"${order.orderStatus === "paid" ? " selected" : ""}>${getOrderStatusLabel("paid")}</option>
                <option value="awaiting-review"${order.orderStatus === "awaiting-review" ? " selected" : ""}>${getOrderStatusLabel("awaiting-review")}</option>
                <option value="completed"${order.orderStatus === "completed" ? " selected" : ""}>${getOrderStatusLabel("completed")}</option>
                <option value="canceled"${order.orderStatus === "canceled" ? " selected" : ""}>${getOrderStatusLabel("canceled")}</option>
              </select>
            </label>
            ${renderAdminPickerField({
              pickerType: "date",
              fieldId: `${dialogId}-selected-date`,
              label: t("Дата уборки", "Cleaning date"),
              name: "selectedDate",
              displayValue: order.selectedDate || "",
              nativeValue: order.selectedDate,
              placeholder: "04/15/2026",
              pickerLabel: t("Выбрать дату уборки", "Choose cleaning date"),
            })}
            ${renderAdminPickerField({
              pickerType: "time",
              fieldId: `${dialogId}-selected-time`,
              label: t("Время уборки", "Cleaning time"),
              name: "selectedTime",
              displayValue: order.selectedTime || "",
              nativeValue: order.selectedTime,
              placeholder: "1:30 PM",
              pickerLabel: t("Выбрать время уборки", "Choose cleaning time"),
            })}
            ${renderOrderServiceDurationInputs({
              fieldPrefix: dialogId,
              serviceDurationMinutes: order.serviceDurationMinutes,
              serviceDurationLabel: order.serviceDurationLabel,
            })}
            <label class="admin-label">
              ${t("Повторяемость", "Frequency")}
              <select class="admin-input" name="frequency">
                <option value=""${!order.frequency ? " selected" : ""}>Not set</option>
                <option value="weekly"${order.frequency === "weekly" ? " selected" : ""}>Weekly</option>
                <option value="biweekly"${order.frequency === "biweekly" ? " selected" : ""}>Bi-weekly</option>
                <option value="every3weeks"${order.frequency === "every3weeks" ? " selected" : ""}>Every 3 weeks</option>
                <option value="monthly"${order.frequency === "monthly" ? " selected" : ""}>Monthly</option>
              </select>
            </label>
            <div class="admin-label">
              <span>${t("Ответственный", "Assigned crew")}</span>
              ${renderOrderResponsibleSelect(order, { planningItem, staffRecords })}
            </div>
            <label class="admin-label">
              ${t("Статус оплаты", "Payment status")}
              <select class="admin-input" name="paymentStatus">
                <option value="unpaid"${order.paymentStatus === "unpaid" ? " selected" : ""}>Unpaid</option>
                <option value="partial"${order.paymentStatus === "partial" ? " selected" : ""}>Partial</option>
                <option value="paid"${order.paymentStatus === "paid" ? " selected" : ""}>Paid</option>
              </select>
            </label>
            <label class="admin-label">
              ${t("Способ оплаты", "Payment method")}
              <select class="admin-input" name="paymentMethod">
                <option value=""${!order.paymentMethod ? " selected" : ""}>Not set</option>
                <option value="cash"${order.paymentMethod === "cash" ? " selected" : ""}>Cash</option>
                <option value="zelle"${order.paymentMethod === "zelle" ? " selected" : ""}>Zelle</option>
                <option value="venmo"${order.paymentMethod === "venmo" ? " selected" : ""}>Venmo</option>
                <option value="check"${order.paymentMethod === "check" ? " selected" : ""}>Check</option>
                <option value="card"${order.paymentMethod === "card" ? " selected" : ""}>Card</option>
                <option value="invoice"${order.paymentMethod === "invoice" ? " selected" : ""}>Invoice</option>
              </select>
            </label>
            <div class="admin-inline-actions admin-form-actions">
              <button class="admin-button" type="submit">${t("Сохранить заказ", "Save order")}</button>
              ${canScheduleNextOrder
                ? `<button class="admin-button admin-button-secondary" type="submit" name="action" value="schedule-next-order">${t("Запланировать следующий визит", "Schedule next visit")}</button>`
                : order.recurringNextEntryId
                  ? renderAdminBadge(t("Следующий визит уже создан", "Next visit already created"), "outline")
                  : ""}
              <span class="admin-action-hint">${t("Точную команду и статусы смен удобнее вести в разделе «Сотрудники».", "Use Staff to manage crew assignments and shift statuses.")}</span>
            </div>
          </form>
          ${canDelete
            ? `<form class="admin-inline-actions admin-order-delete-form" method="post" action="${ADMIN_ORDERS_PATH}">
                <input type="hidden" name="action" value="delete-order">
                <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
                ${renderAdminDeleteIconButton(
                  t("Удалить заказ", "Delete order"),
                  t("Удалить этот тестовый заказ? Запись исчезнет из заказов, клиентов и заявок.", "Delete this test order? It will be removed from orders, customers, and requests.")
                )}
              </form>`
            : ""}
        </div>
      </details>
    </article>`;
  }

  return {
    renderOrderTableRow,
    renderOrderEntryCard,
  };
}

module.exports = {
  createOrdersUiListHelpers,
};
