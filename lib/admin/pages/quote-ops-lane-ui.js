"use strict";
const { t } = require("../interface-language");
const { renderAdminListPager, renderAdminListFragment } = require("../list-pagination");

function createQuoteOpsLaneUi(deps = {}) {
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

function renderQuoteOpsEntryCard(entry, returnTo) {
  const dialogId = getQuoteOpsDialogId(entry.id);
  const dialogUrl = buildAdminRedirectPath(ADMIN_QUOTE_OPS_PATH, {
    fragment: "entry-dialog",
    entry: entry.id,
    returnTo,
  });
  const fallbackUrl = buildAdminRedirectPath(returnTo || ADMIN_QUOTE_OPS_PATH, {
    entry: entry.id,
  });
  const scheduleLabel = buildFormattedScheduleLabel(entry.selectedDate, entry.selectedTime) || t("Не указана", "Not scheduled");
  const leadStatus = getLeadStatus(entry);
  const manager = getQuoteLeadManager(entry);
  const openTask = getEntryOpenLeadTask(entry);
  const contactMarkup = [
    entry.customerPhone ? `<span>${escapeHtml(formatAdminPhoneNumber(entry.customerPhone) || entry.customerPhone)}</span>` : `<span>${t("Телефон не указан", "No phone number")}</span>`,
    entry.customerEmail ? `<span>${escapeHtml(entry.customerEmail)}</span>` : "",
  ]
    .filter(Boolean)
    .join("");
  const warningBlock = entry.warnings.length > 0
    ? `<div class="admin-quote-entry-feedback admin-quote-entry-feedback-warning">
        <strong>${t("Нужно проверить", "Needs review")}</strong>
        <span>${escapeHtml(entry.warnings.join(" • "))}</span>
        ${entry.errorMessage ? `<span>${escapeHtml(entry.errorMessage)}</span>` : ""}
      </div>`
    : "";
  const errorBlock = entry.status === "error" && entry.errorMessage
    ? `<div class="admin-quote-entry-feedback admin-quote-entry-feedback-error">
        <strong>${t("Ошибка CRM", "CRM error")}</strong>
        <span>${escapeHtml(entry.errorMessage)}</span>
      </div>`
    : "";
  const stateBadges = [
    renderLeadStatusBadge(leadStatus),
    renderQuoteOpsStatusBadge(entry.status),
    entry.retryCount > 0 ? renderAdminBadge(`Retry ${entry.retryCount}`, "outline") : "",
    entry.contactId
      ? renderAdminBadge(entry.usedExistingContact ? t("Контакт найден", "Contact found") : t("Контакт создан", "Contact created"), entry.usedExistingContact ? "outline" : "success")
      : "",
    entry.noteCreated ? renderAdminBadge(t("Заметка создана", "Note created"), "outline") : "",
    entry.opportunityCreated ? renderAdminBadge(t("Сделка создана", "Opportunity created"), "outline") : "",
    entry.retryable ? renderAdminBadge(t("Можно повторить", "Can retry"), entry.status === "error" ? "danger" : "outline") : "",
  ]
    .filter(Boolean)
    .join("");
  const retrySummary = entry.retryCount > 0
    ? `${t("Последний retry", "Last retry")}: ${formatAdminDateTime(entry.lastRetryAt)}${entry.lastRetryMessage ? ` • ${entry.lastRetryMessage}` : ""}`
    : t("Повторов ещё не было. Используйте retry только если нужно заново синхронизировать заявку с CRM.", "No retries yet. Retry only when the request needs to be synced to the CRM again.");

  return `<article class="admin-quote-entry admin-quote-entry-${escapeHtmlAttribute(entry.status || "error")}">
    <div class="admin-quote-entry-head">
      <div class="admin-quote-entry-main">
        <div class="admin-quote-entry-topline">
          <span>${escapeHtml(formatAdminDateTime(entry.createdAt))}</span>
          <span class="admin-quote-entry-separator"></span>
          <span>${escapeHtml(entry.requestId || t("Номер не указан", "No request number"))}</span>
        </div>
        <h3 class="admin-quote-entry-title">
          <button
            class="admin-quote-entry-title-button"
            type="button"
            data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"
            data-admin-dialog-url="${escapeHtmlAttribute(dialogUrl)}"
            data-admin-dialog-fallback-url="${escapeHtmlAttribute(fallbackUrl)}"
          >${escapeHtml(entry.customerName || t("Клиент", "Client"))}</button>
        </h3>
        <p class="admin-quote-entry-copy">${escapeHtml(formatAdminServiceLabel(entry.serviceName || entry.serviceType))}</p>
      </div>
      <div class="admin-quote-entry-side">
        <span class="admin-quote-entry-amount">${escapeHtml(formatCurrencyAmount(entry.totalPrice))}</span>
        <div class="admin-quote-entry-badges">
          ${stateBadges}
        </div>
      </div>
    </div>
    <div class="admin-quote-entry-crm-grid">
      ${renderQuoteOpsCrmItem(t("CRM код", "CRM code"), entry.code || "—")}
      ${renderQuoteOpsCrmItem("HTTP", entry.httpStatus ? String(entry.httpStatus) : "—")}
      ${renderQuoteOpsCrmItem(t("Контакт ID", "Contact ID"), entry.contactId || "—")}
      ${renderQuoteOpsCrmItem(t("Источник", "Source"), entry.source || "site")}
    </div>
    <div class="admin-quote-entry-info-grid">
      ${renderQuoteOpsInfoItem(t("Дата уборки", "Cleaning date"), escapeHtml(scheduleLabel))}
      ${renderQuoteOpsInfoItem(t("Контакты", "Contact details"), contactMarkup)}
      ${renderQuoteOpsInfoItem(t("Адрес", "Address"), escapeHtml(entry.fullAddress || t("Не указан", "Not provided")), { wide: true })}
    </div>
    ${warningBlock}
    ${errorBlock}
    <div class="admin-quote-entry-info-grid">
      ${renderQuoteOpsInfoItem(t("Менеджер", "Manager"), escapeHtml(manager.name || manager.email || t("Не назначен", "Unassigned")))}
      ${renderQuoteOpsInfoItem(
        t("Активный таск", "Active task"),
        escapeHtml(
          openTask
            ? `${openTask.title} • ${formatAdminDateTime(openTask.dueAt)}`
            : leadStatus === "confirmed"
              ? t("Заказ уже создан", "Order already created")
              : leadStatus === "completed"
                ? t("Заявка выполнена", "Request completed")
              : t("Открытых задач нет", "No open tasks")
        )
      )}
    </div>
    <div class="admin-quote-entry-footer">
      <form method="post" action="${ADMIN_QUOTE_OPS_RETRY_PATH}">
        <input type="hidden" name="entryId" value="${escapeHtmlAttribute(entry.id)}">
        <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
        <button class="admin-button${entry.status === "success" ? " admin-button-secondary" : ""}" type="submit">${t("Повторить отправку", "Retry sync")}</button>
      </form>
      <span class="admin-action-hint">${escapeHtml(retrySummary)}</span>
    </div>
  </article>`;
}

function renderQuoteOpsSuccessTable(entries, returnTo, options = {}) {
  const rows = entries.map((entry) => {
    return renderQuoteOpsSuccessRow(entry, returnTo, options);
  }).join("");
  if (options.rowsOnly) return rows;
  return `<div class="admin-table-wrap admin-quote-table-wrap">
    <table class="admin-table admin-quote-success-table">
      <thead>
        <tr>
          <th>${t("Клиент", "Client")}</th>
          <th>${t("Статус", "Status")}</th>
          <th>${t("Адрес", "Address")}</th>
          <th>${t("Услуга", "Service")}</th>
          <th>${t("Уборка", "Cleaning")}</th>
          <th>${t("Сумма", "Amount")}</th>
        </tr>
      </thead>
      <tbody${options.page ? ' data-admin-list-rows="true"' : ""}>
        ${rows}
      </tbody>
    </table>
  </div>`;
}

function renderQuoteOpsSuccessRow(entry, returnTo, options) {
          const dialogId = getQuoteOpsDialogId(entry.id);
          const dialogUrl = buildAdminRedirectPath(ADMIN_QUOTE_OPS_PATH, {
            fragment: "entry-dialog",
            entry: entry.id,
            returnTo,
          });
          const fallbackUrl = buildAdminRedirectPath(returnTo || ADMIN_QUOTE_OPS_PATH, {
            entry: entry.id,
          });
          const scheduleLabel = buildFormattedScheduleLabel(entry.selectedDate, entry.selectedTime) || t("Не указана", "Not scheduled");
          const leadStatus = getLeadStatus(entry);
          const clientName = entry.customerName || t("Клиент", "Client");
          const clientContactLabel = [formatAdminPhoneNumber(entry.customerPhone) || "", entry.customerEmail || ""].filter(Boolean).join(" • ") || t("Контакты не указаны", "No contact details");

          return `<tr
            class="admin-table-row-clickable"
            tabindex="0"
            data-admin-dialog-row="true"
            data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"
            data-admin-dialog-url="${escapeHtmlAttribute(dialogUrl)}"
            data-admin-dialog-fallback-url="${escapeHtmlAttribute(fallbackUrl)}"
            data-quote-entry-id="${escapeHtmlAttribute(entry.id)}"
            ${options.page ? `data-admin-list-key="${escapeHtmlAttribute(entry.id)}"` : ""}
            aria-label="${escapeHtmlAttribute(`${t("Открыть заявку", "Open request for")} ${clientName}`)}"
          >
            <td>
              <div class="admin-table-cell-stack">
                ${options.canEdit === false ? `<a class="admin-table-link" href="${escapeHtmlAttribute(fallbackUrl)}">${escapeHtml(clientName)}</a>` : `<span class="admin-table-link">${escapeHtml(clientName)}</span>`}
                <span class="admin-table-muted">${escapeHtml(clientContactLabel)}</span>
              </div>
            </td>
            <td>
              <div class="admin-table-cell-stack">
                ${renderLeadStatusBadge(leadStatus)}
              </div>
            </td>
            <td>
              <div class="admin-table-cell-stack">
                <span class="admin-line-clamp-two">${escapeHtml(entry.fullAddress || t("Не указан", "Not provided"))}</span>
              </div>
            </td>
            <td>
              <div class="admin-table-cell-stack">
                <span class="admin-table-strong">${escapeHtml(formatAdminServiceLabel(entry.serviceName || entry.serviceType))}</span>
                <span class="admin-table-muted">${escapeHtml([formatAdminDateTime(entry.createdAt), entry.requestId || ""].filter(Boolean).join(" • "))}</span>
              </div>
            </td>
            <td>
              <div class="admin-table-cell-stack">
                <span class="admin-table-strong">${escapeHtml(scheduleLabel)}</span>
              </div>
            </td>
            <td class="admin-table-number">
              <div class="admin-table-cell-stack">
                <span class="admin-table-strong">${escapeHtml(formatCurrencyAmount(entry.totalPrice))}</span>
                <span class="admin-table-muted">${escapeHtml(entry.retryCount > 0 ? `Retry ${entry.retryCount}` : t("Без retry", "No retries"))}</span>
              </div>
            </td>
          </tr>`;
}

function renderQuoteOpsNewEntriesLane(entries, returnTo) {
  if (!entries.length) return "";

  return `<section class="admin-quote-lane admin-quote-lane-new">
    <div class="admin-quote-lane-head">
      <div>
        <p class="admin-quote-lane-kicker">${t("Новый поток", "Incoming")}</p>
        <h2 class="admin-quote-lane-title">${t("Новые заявки", "New requests")}</h2>
        <p class="admin-quote-lane-copy">${t("Свежие заявки вынесены отдельно, чтобы менеджер сразу видел входящий поток.", "New requests are grouped separately so managers can see them right away.")}</p>
      </div>
      <div class="admin-quote-lane-meta">
        ${renderAdminBadge(formatQuoteOpsEntryCountLabel(entries.length), "outline")}
      </div>
    </div>
    ${renderQuoteOpsSuccessTable(entries, returnTo)}
  </section>`;
}

function renderQuoteOpsLeadStatusLane(meta = {}, entries, returnTo, options = {}) {
  const page = options.page;
  if (options.fragment && page) return renderAdminListFragment(page,
    renderQuoteOpsSuccessTable(entries, returnTo, { ...options, rowsOnly: true }), { table: true });
  if (!entries.length) return "";

  const laneId = normalizeString(meta.id, 40) || "new";
  const badgeStatus = normalizeString(meta.badgeStatus || meta.id, 40) || "new";
  return `<section class="admin-quote-lane admin-quote-lane-lead-${escapeHtmlAttribute(laneId)}"${page ? ` style="min-width:0" data-admin-list-id="${escapeHtmlAttribute(page.id)}" data-admin-list-total="${page.total}" data-admin-list-start="${page.start}"` : ""}>
    <div class="admin-quote-lane-head">
      <div>
        ${meta.kicker ? `<p class="admin-quote-lane-kicker">${escapeHtml(meta.kicker)}</p>` : ""}
        <h2 class="admin-quote-lane-title">${escapeHtml(meta.title || t("Заявки", "Requests"))}</h2>
        <p class="admin-quote-lane-copy">${escapeHtml(meta.copy || t("Заявки отсортированы по дате уборки внутри статуса.", "Requests are sorted by cleaning date within each stage."))}</p>
      </div>
      <div class="admin-quote-lane-meta">
        ${renderLeadStatusBadge(badgeStatus)}
        ${renderAdminBadge(formatQuoteOpsEntryCountLabel(page ? page.total : entries.length), "outline")}
      </div>
    </div>
    ${renderQuoteOpsSuccessTable(entries, returnTo, options)}
    ${page ? renderAdminListPager(page) : ""}
  </section>`;
}

function renderQuoteOpsLane(status, entries, returnTo) {
  const meta = getQuoteOpsStatusMeta(status);
  return `<section class="admin-quote-lane admin-quote-lane-${escapeHtmlAttribute(status)}">
    <div class="admin-quote-lane-head">
      <div>
        ${meta.kicker ? `<p class="admin-quote-lane-kicker">${escapeHtml(meta.kicker)}</p>` : ""}
        <h2 class="admin-quote-lane-title">${escapeHtml(meta.title)}</h2>
        <p class="admin-quote-lane-copy">${escapeHtml(meta.copy)}</p>
      </div>
      <div class="admin-quote-lane-meta">
        ${status === "success" ? "" : renderQuoteOpsStatusBadge(status)}
        ${renderAdminBadge(formatQuoteOpsEntryCountLabel(entries.length), "outline")}
      </div>
    </div>
    ${status === "success"
      ? renderQuoteOpsSuccessTable(entries, returnTo)
      : `<div class="admin-quote-lane-list">
          ${entries.map((entry) => renderQuoteOpsEntryCard(entry, returnTo)).join("")}
        </div>`}
  </section>`;
}

  return {
    renderQuoteOpsEntryCard,
    renderQuoteOpsSuccessTable,
    renderQuoteOpsNewEntriesLane,
    renderQuoteOpsLeadStatusLane,
    renderQuoteOpsLane,
  };
}

module.exports = {
  createQuoteOpsLaneUi,
};
