"use strict";

const { t } = require("../interface-language");

function createQuoteOpsDiagnosticsUi(deps = {}) {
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

function renderQuoteOpsDiagnostics(quoteOpsLedger) {
  const diagnostics =
    quoteOpsLedger && typeof quoteOpsLedger.getDiagnostics === "function"
      ? quoteOpsLedger.getDiagnostics()
      : null;
  if (!diagnostics) return "";

  const modeLabel = diagnostics.mode === "supabase" ? "Supabase" : t("Память процесса", "Process memory");
  const remoteStatusLabel =
    diagnostics.mode !== "supabase"
      ? t("Только память", "In memory only")
      : diagnostics.remoteStatus === "healthy"
        ? "Persistent storage active"
        : diagnostics.remoteStatus === "fallback"
          ? t("Есть fallback", "Fallback active")
          : t("Ожидаем первую синхронизацию", "Waiting for first sync");
  const readSourceLabel =
    diagnostics.lastReadSource === "supabase"
      ? t("Чтение: Supabase", "Reads: Supabase")
      : diagnostics.lastReadSource === "memory-fallback"
        ? t("Чтение: fallback в память", "Reads: memory fallback")
        : diagnostics.lastReadSource === "memory"
          ? t("Чтение: память", "Reads: memory")
          : t("Чтение ещё не выполнялось", "No reads yet");
  const statusBadge =
    diagnostics.lastReadError
      ? renderAdminBadge(t("Есть ошибка чтения", "Read error"), "danger")
      : diagnostics.mode === "supabase"
        ? renderAdminBadge(t("Подключено к Supabase", "Connected to Supabase"), "success")
        : renderAdminBadge(t("Временное хранилище", "Temporary storage"), "muted");

  const summaryAlert =
    diagnostics.mode !== "supabase"
      ? `<div class="admin-alert admin-alert-error">${t("Заказы сейчас хранятся только в памяти сервера. После рестарта или деплоя они исчезнут.", "Orders are stored only in server memory and will be lost on restart or redeployment.")}</div>`
      : diagnostics.remoteStatus === "fallback"
        ? `<div class="admin-alert admin-alert-error">${t("Supabase подключён, но чтение или запись заказов сейчас откатились в локальный fallback.", "Supabase is connected, but order reads or writes are using local fallback storage.")}</div>`
        : diagnostics.remoteStatus === "healthy"
          ? `<div class="admin-alert admin-alert-info">${t("Persistent storage active: заказы должны переживать деплои и рестарты.", "Persistent storage is active. Orders should survive deployments and restarts.")}</div>`
          : `<div class="admin-alert admin-alert-info">${t("Supabase подключён. Ждём первой успешной синхронизации.", "Supabase is connected. Waiting for the first successful sync.")}</div>`;

  return `<div class="admin-diagnostics-strip">
    ${summaryAlert}
    <div class="admin-diagnostics-head">
      <div class="admin-badge-row admin-badge-row-inline">
        ${renderAdminBadge(modeLabel, diagnostics.mode === "supabase" ? "success" : "muted")}
        ${renderAdminBadge(remoteStatusLabel, diagnostics.remoteStatus === "fallback" ? "danger" : diagnostics.mode === "supabase" ? "success" : "muted")}
        ${renderAdminBadge(readSourceLabel, diagnostics.lastReadError ? "danger" : "outline")}
        ${statusBadge}
      </div>
      <p class="admin-action-hint">${t("Этот раздел строится только из заявок сайта в quote ops, а не из всей CRM-базы контактов.", "This section includes website requests only, not the full CRM contact database.")}</p>
    </div>
    <div class="admin-diagnostics-grid">
      <article class="admin-diagnostics-card">
        <span class="admin-diagnostics-label">${t("Таблица", "Table")}</span>
        <p class="admin-diagnostics-value">${escapeHtml(diagnostics.tableName || t("Не указана", "Not provided"))}</p>
      </article>
      <article class="admin-diagnostics-card">
        <span class="admin-diagnostics-label">${t("Лимит чтения", "Read limit")}</span>
        <p class="admin-diagnostics-value">${escapeHtml(String(diagnostics.limit || 0))}</p>
      </article>
      <article class="admin-diagnostics-card">
        <span class="admin-diagnostics-label">${t("Последнее чтение", "Last read")}</span>
        <p class="admin-diagnostics-value">${escapeHtml(diagnostics.lastReadAt || t("Нет данных", "No data"))}</p>
      </article>
    </div>
    ${diagnostics.lastReadError
      ? `<div class="admin-alert admin-alert-error">${t("Ошибка чтения Supabase", "Supabase read error")}: ${escapeHtml(diagnostics.lastReadError)}</div>`
      : diagnostics.lastSyncError
        ? `<div class="admin-alert admin-alert-error">${t("Последняя ошибка синхронизации", "Last sync error")}: ${escapeHtml(diagnostics.lastSyncError)}</div>`
        : ""}
  </div>`;
}

  return {
    renderQuoteOpsDiagnostics,
  };
}

module.exports = {
  createQuoteOpsDiagnosticsUi,
};
