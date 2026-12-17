"use strict";
const { t } = require("../interface-language");
const { renderAdminListPager, renderAdminListFragment } = require("../list-pagination");

function createQuoteOpsFunnelUi(deps = {}) {
  const {
    ADMIN_ORDERS_PATH,
    ADMIN_QUOTE_OPS_PATH,
    ADMIN_QUOTE_OPS_RETRY_PATH,
    ORDER_QUOTE_QUANTITY_LABELS,
    buildAdminRedirectPath,
    buildFormattedScheduleLabel,
    escapeHtml,
    escapeHtmlAttribute,
    escapeHtmlText,
    formatAdminDateTime,
    formatAdminDateTimeInputValue,
    formatAdminPhoneNumber,
    formatAdminServiceLabel,
    formatCurrencyAmount,
    formatQuoteOpsEntryCountLabel,
    formatOrderQuoteBoolean,
    formatOrderQuoteDateValue,
    formatOrderQuoteFrequency,
    formatOrderQuoteMultiline,
    formatOrderQuotePetsLabel,
    formatOrderQuoteRequestedSlot,
    formatOrderQuoteServiceType,
    formatOrderQuoteSquareFootage,
    formatOrderQuoteText,
    formatOrderQuoteTimeValue,
    getAdminClientAvatarInitials,
    getAdminClientAvatarToneClass,
    getEntryAdminLeadData,
    getEntryLeadTasks,
    getEntryOpenLeadTask,
    getEntrySmsHistoryEntries,
    getLeadStatus,
    getOrderQuoteData,
    getOrderQuoteQuantityValue,
    getOrderQuoteSelectedServices,
    getQuoteLeadManager,
    getQuoteOpsDialogId,
    getQuoteOpsStatusMeta,
    isOrderCreatedEntry,
    normalizeString,
    renderAdminBadge,
    renderAdminCard,
    renderAdminClientDetailDialog,
    renderAdminClientInfoGrid,
    renderAdminDeleteIconButton,
    renderAdminDialogCloseButton,
    renderAdminGhlSmsComposer,
    renderAdminHiddenInput,
    renderLeadStatusBadge,
    renderOrderManagementDialog,
    renderOrderQuoteField,
    renderQuoteOpsCrmItem,
    renderQuoteOpsInfoItem,
    renderQuoteOpsManagerSelect,
    renderQuoteOpsStatusBadge,
  } = deps;

function renderQuoteOpsFunnelCard(entry, returnTo, options = {}) {
  const dialogId = getQuoteOpsDialogId(entry.id);
  const dialogUrl = buildAdminRedirectPath(ADMIN_QUOTE_OPS_PATH, {
    fragment: "entry-dialog",
    entry: entry.id,
    returnTo,
  });
  const fallbackUrl = buildAdminRedirectPath(returnTo || ADMIN_QUOTE_OPS_PATH, {
    entry: entry.id,
  });
  const leadStatus = getLeadStatus(entry);
  const openTask = getEntryOpenLeadTask(entry);
  const scheduleLabel = buildFormattedScheduleLabel(entry.selectedDate, entry.selectedTime) || t("Не указана", "Not scheduled");
  const isLocked = options.canEdit === false || leadStatus === "confirmed" || leadStatus === "completed";
  const hideDeadlineRow = leadStatus === "confirmed" || leadStatus === "completed" || leadStatus === "declined";
  const dueAtMs = Date.parse((openTask || {}).dueAt || "");
  const isOverdue = Boolean(openTask && Number.isFinite(dueAtMs) && dueAtMs < Date.now());
  const taskLabel = openTask
    ? openTask.title
    : leadStatus === "confirmed"
      ? t("Заказ создан", "Order created")
      : leadStatus === "completed"
        ? t("Выполнено", "Completed")
        : t("Нет открытой задачи", "No open task");
  const dueLabel = openTask ? formatAdminDateTime(openTask.dueAt) : "—";

  return `<article
    class="admin-quote-funnel-card"
    tabindex="0"
    draggable="${isLocked ? "false" : "true"}"
    data-admin-dialog-row="true"
    data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"
    data-admin-dialog-url="${escapeHtmlAttribute(dialogUrl)}"
    data-admin-dialog-fallback-url="${escapeHtmlAttribute(fallbackUrl)}"
    data-quote-funnel-card="true"
    data-quote-entry-id="${escapeHtmlAttribute(entry.id)}"
    ${options.page ? `data-admin-list-key="${escapeHtmlAttribute(entry.id)}"` : ""}
    data-quote-entry-status="${escapeHtmlAttribute(leadStatus)}"
    data-locked="${isLocked ? "true" : "false"}"
    aria-label="${escapeHtmlAttribute(`${t("Открыть заявку", "Open request for")} ${entry.customerName || t("Клиент", "Client")}`)}"
  >
    <div class="admin-quote-funnel-card-head">
      <div class="admin-quote-funnel-card-title-block">
        <h3 class="admin-quote-funnel-title">
          ${options.canEdit === false ? `<a class="admin-quote-funnel-card-name" href="${escapeHtmlAttribute(fallbackUrl)}">${escapeHtml(entry.customerName || t("Клиент", "Client"))}</a>` : `<span class="admin-quote-funnel-card-name">${escapeHtml(entry.customerName || t("Клиент", "Client"))}</span>`}
        </h3>
        <p class="admin-quote-funnel-card-copy">${escapeHtml(formatAdminServiceLabel(entry.serviceName || entry.serviceType))}</p>
      </div>
    </div>
    <div class="admin-quote-funnel-card-details">
      <div class="admin-quote-funnel-card-detail">
        <p class="admin-quote-funnel-card-detail-label">${t("Задача", "Task")}</p>
        <p class="admin-quote-funnel-card-detail-value admin-quote-funnel-card-detail-value-multiline" data-quote-card-task-value="true">${escapeHtml(taskLabel)}</p>
      </div>
      <div class="admin-quote-funnel-card-detail" data-quote-card-deadline-row="true"${hideDeadlineRow ? " hidden" : ""}>
        <p class="admin-quote-funnel-card-detail-label${isOverdue ? " admin-quote-funnel-card-detail-label-danger" : ""}" data-quote-card-due-label="true">${t("Дедлайн", "Due date")}</p>
        <p class="admin-quote-funnel-card-detail-value" data-quote-card-due-value="true">${escapeHtml(dueLabel)}</p>
      </div>
      <div class="admin-quote-funnel-card-detail">
        <p class="admin-quote-funnel-card-detail-label">${t("Уборка", "Cleaning")}</p>
        <p class="admin-quote-funnel-card-detail-value">${escapeHtml(scheduleLabel)}</p>
      </div>
    </div>
    <div class="admin-quote-funnel-card-stage" data-quote-card-stage="true">${renderLeadStatusBadge(leadStatus)}</div>
    <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
  </article>`;
}

function renderQuoteOpsFunnelLane(status, entries, returnTo, options = {}) {
  const page = options.page;
  if (options.fragment && page) return renderAdminListFragment(page,
    entries.map(entry => renderQuoteOpsFunnelCard(entry, returnTo, options)).join(""));
  const titles = {
    new: {
      title: "New",
      copy: t("Новые заявки, которые нужно взять в работу сразу.", "New requests that need immediate attention."),
    },
    "no-response": {
      title: t("Без ответа", "No response"),
      copy: t("Клиенты, которым уже звонили, но они не ответили.", "Clients who did not answer the call."),
    },
    discussion: {
      title: t("Обсуждение", "In discussion"),
      copy: t("Есть контакт с клиентом и назначен следующий шаг.", "The client has been reached and the next step is scheduled."),
    },
    confirmed: {
      title: t("Подтверждено", "Confirmed"),
      copy: t("Заявки подтверждены и уже переведены в заказ.", "Confirmed requests that have been converted to orders."),
    },
    completed: {
      title: t("Выполнено", "Completed"),
      copy: t("Закрытые заявки, по которым работа успешно завершена.", "Closed requests with completed work."),
    },
    declined: {
      title: t("Отказ", "Declined"),
      copy: t("Закрытые заявки, по которым работа не продолжается.", "Closed requests that will not proceed."),
    },
  };
  const meta = titles[status] || titles.new;
  return `<section class="admin-quote-funnel-column" data-lead-dropzone="${escapeHtmlAttribute(status)}"${page ? ` style="min-width:0" data-admin-list-id="${escapeHtmlAttribute(page.id)}" data-admin-list-total="${page.total}" data-admin-list-start="${page.start}"` : ""}>
    <div class="admin-quote-funnel-head">
      <div>
        <h2 class="admin-quote-funnel-title">${escapeHtml(meta.title)}</h2>
        <p class="admin-quote-funnel-copy">${escapeHtml(meta.copy)}</p>
      </div>
      <div data-quote-funnel-count="true">${renderAdminBadge(String(page ? page.total : entries.length), "outline")}</div>
    </div>
    <div class="admin-quote-funnel-list" data-quote-funnel-list="true"${page ? ' data-admin-list-rows="true"' : ""}>
      ${entries.length > 0
        ? entries.map((entry) => renderQuoteOpsFunnelCard(entry, returnTo, options)).join("")
        : `<div class="admin-quote-funnel-empty">${t("В этой колонке пока нет заявок.", "No requests in this column yet.")}</div>`}
    </div>
    ${page ? renderAdminListPager(page) : ""}
  </section>`;
}

  return {
    renderQuoteOpsFunnelCard,
    renderQuoteOpsFunnelLane,
  };
}

module.exports = {
  createQuoteOpsFunnelUi,
};
