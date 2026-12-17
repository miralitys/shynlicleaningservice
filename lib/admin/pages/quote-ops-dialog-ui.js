"use strict";
const { t, getAdminLanguage } = require("../interface-language");
const { taskListKey, taskListDialogId } = require("./quote-ops-task-list");
const { buildAddonSummary, buildAddonDetailFields } = require("../../quote-service-display");

function createQuoteOpsDialogUi(deps = {}) {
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
    getEntryCustomerSmsHistoryEntries,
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

function renderQuoteOpsDetailDialog(entry, returnTo, managerOptions = [], options = {}) {
  const canEdit = options.canEdit !== false;
  const dialogId = getQuoteOpsDialogId(entry.id);
  const autoOpenAttr = options.autoOpen ? ' data-admin-dialog-autopen="true"' : "";
  const closeHref = options.closeHref || "";
  const orderCreated = isOrderCreatedEntry(entry);
  const leadStatus = getLeadStatus(entry);
  const manager = getQuoteLeadManager(entry);
  const leadTasks = getEntryLeadTasks(entry);
  const openTasks = leadTasks.filter((task) => task.status === "open");
  const scheduleLabel = buildFormattedScheduleLabel(entry.selectedDate, entry.selectedTime) || t("Не указана", "Not scheduled");
  const createdLabel = formatAdminDateTime(entry.createdAt);
  const phoneLabel = formatAdminPhoneNumber(entry.customerPhone) || t("Телефон не указан", "No phone number");
  const emailLabel = entry.customerEmail || t("E-mail не указан", "No email address");
  const titleLabel = entry.customerName || t("Карточка заявки", "Request details");
  const serviceLabel = formatAdminServiceLabel(entry.serviceName || entry.serviceType);
  const leadData = getEntryAdminLeadData(entry);
  const leadNotes = normalizeString(leadData.notes, 2000);
  const leadTaskRecords = leadTasks.map((task) => ({
    ...task,
    entry,
    leadStatus,
    manager,
    customerName: normalizeString(entry.customerName || t("Клиент", "Client"), 200),
    requestId: normalizeString(entry.requestId, 120),
    serviceLabel,
  }));
  const openTaskRecords = leadTaskRecords.filter((task) => task.status === "open");
  const quoteData = getOrderQuoteData({ entry });
  const selectedServices = getOrderQuoteSelectedServices(quoteData);
  const addonSummary = buildAddonSummary(quoteData, selectedServices, ORDER_QUOTE_QUANTITY_LABELS);
  const additionalDetailsMarkup = formatOrderQuoteMultiline(quoteData.additionalDetails);
  const quoteTotalPrice =
    quoteData.totalPrice === 0 || quoteData.totalPrice
      ? quoteData.totalPrice
      : entry.totalPrice;
  const summaryBadges = [
    renderLeadStatusBadge(leadStatus),
    renderQuoteOpsStatusBadge(entry.status),
    renderAdminBadge(serviceLabel, "outline"),
    entry.retryCount > 0 ? renderAdminBadge(`Retry ${entry.retryCount}`, "outline") : "",
    entry.requestId ? renderAdminBadge(entry.requestId, "outline") : "",
  ]
    .filter(Boolean)
    .join("");
  const prioritySummaryItems = [
    { label: t("Сумма", "Amount"), value: formatCurrencyAmount(quoteTotalPrice) },
    { label: t("Дата и время", "Date and time"), value: scheduleLabel },
    { label: t("Телефон", "Phone"), value: phoneLabel },
    { label: t("Услуга", "Service"), value: serviceLabel },
    { label: t("Адрес", "Address"), value: entry.fullAddress || t("Не указан", "Not provided"), wide: true },
  ];
  const secondarySummaryItems = [
    { label: "E-mail", value: emailLabel },
    { label: t("Создана", "Created"), value: createdLabel },
  ].filter(Boolean);
  const warningBlock = entry.warnings.length > 0
    ? `<div class="admin-alert admin-alert-info">
        <strong>${t("Нужно проверить:", "Needs review:")}</strong> ${escapeHtml(entry.warnings.join(" • "))}
        ${entry.errorMessage ? `<br>${escapeHtml(entry.errorMessage)}` : ""}
      </div>`
    : "";
  const errorBlock = entry.status === "error" && entry.errorMessage
    ? `<div class="admin-alert admin-alert-error">${escapeHtml(entry.errorMessage)}</div>`
    : "";
  const stageManagerCard = canEdit ? renderAdminCard(
    t("Статус заявки", "Request status"),
    t("Назначьте менеджера и обновляйте текущий этап прямо из карточки.", "Assign a manager and update the current stage from this request."),
    `<form class="admin-form admin-form-grid admin-form-grid-two admin-quote-entry-stage-form" method="post" action="${ADMIN_QUOTE_OPS_PATH}">
      <input type="hidden" name="action" value="update-lead-status">
      <input type="hidden" name="entryId" value="${escapeHtmlAttribute(entry.id)}">
      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
      <label class="admin-label">
        ${t("Статус заявки", "Request status")}
        <select class="admin-input" name="leadStatus">
          <option value="new"${leadStatus === "new" ? " selected" : ""}>New</option>
          <option value="no-response"${leadStatus === "no-response" ? " selected" : ""}>${t("Без ответа", "No response")}</option>
          <option value="discussion"${leadStatus === "discussion" ? " selected" : ""}>${t("Обсуждение", "In discussion")}</option>
          <option value="confirmed"${leadStatus === "confirmed" ? " selected" : ""}>${t("Подтверждено", "Confirmed")}</option>
          <option value="completed"${leadStatus === "completed" ? " selected" : ""}>${t("Выполнено", "Completed")}</option>
          <option value="declined"${leadStatus === "declined" ? " selected" : ""}>${t("Отказ", "Declined")}</option>
        </select>
      </label>
      <label class="admin-label">
        ${t("Менеджер", "Manager")}
        ${renderQuoteOpsManagerSelect(managerOptions, manager.id)}
      </label>
      <label class="admin-label">
        ${t("Следующий контакт с клиентом", "Next client contact")}
        <input
          class="admin-input"
          type="datetime-local"
          name="discussionNextContactAt"
          value="${escapeHtmlAttribute(formatAdminDateTimeInputValue(leadData.discussionNextContactAt || ""))}"
        >
      </label>
      <div class="admin-inline-actions admin-form-grid-span-2">
        <button class="admin-button" type="submit">${t("Сохранить этап", "Save stage")}</button>
      </div>
    </form>`,
    { eyebrow: t("Статус", "Status"), muted: true, className: "admin-quote-entry-stage-card" }
  ) : renderAdminClientInfoGrid([
    { label: t("Статус заявки", "Request status"), value: getAdminLanguage() === "en" ? ({ new: "New", "no-response": "No response", discussion: "In discussion", confirmed: "Confirmed", completed: "Completed", declined: "Declined" })[leadStatus] || leadStatus : leadStatus },
    { label: t("Менеджер", "Manager"), value: manager.name || manager.email || t("Не назначен", "Unassigned") },
    { label: t("Следующий контакт", "Next contact"), value: leadData.discussionNextContactAt ? formatAdminDateTime(leadData.discussionNextContactAt) : t("Не указан", "Not provided") },
  ]);
  const leadTasksCard = renderAdminCard(
    t("Таски по заявке", "Request tasks"),
    t("Автоматические действия, связанные с текущим этапом.", "Automatic actions for the current stage."),
    openTaskRecords.length > 0
      ? `<div class="admin-table-wrap admin-quote-entry-task-summary">
          <table class="admin-table">
            <thead>
              <tr>
                <th>${t("Таск", "Task")}</th>
                <th>${t("Дедлайн", "Due date")}</th>
                <th>${t("Статус", "Status")}</th>
              </tr>
            </thead>
            <tbody>
              ${openTaskRecords.map((task) => {
                const taskHref = buildAdminRedirectPath(ADMIN_QUOTE_OPS_PATH, {
                  section: "tasks",
                  task: task.id,
                });
                return `<tr
                  class="admin-table-row-clickable"
                  tabindex="0"
                  data-admin-row-href="${escapeHtmlAttribute(taskHref)}"
                  aria-label="${escapeHtmlAttribute(`${t("Открыть таск", "Open task")} ${task.title}`)}"
                >
                <td>
                  <div class="admin-table-cell-stack">
                    <a class="admin-table-strong admin-table-link" href="${escapeHtmlAttribute(taskHref)}">${escapeHtml(task.title)}</a>
                    <span class="admin-table-muted">${escapeHtml(task.requestId || entry.requestId || entry.id)}</span>
                  </div>
                </td>
                <td>
                  <div class="admin-table-cell-stack">
                    <span class="admin-table-strong">${escapeHtml(formatAdminDateTime(task.dueAt))}</span>
                  </div>
                </td>
                <td>
                  <div class="admin-badge-row">
                    ${task.status === "open"
                      ? renderAdminBadge(t("Открыта", "Open"), "outline")
                      : task.status === "completed"
                        ? renderAdminBadge(t("Закрыта", "Closed"), "success")
                        : renderAdminBadge(t("Отменена", "Canceled"), "muted")}
                  </div>
                </td>
              </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>`
      : `<div class="admin-empty-state">${t("Для этой заявки сейчас нет активных тасков.", "There are no active tasks for this request.")}</div>`,
    { eyebrow: t("Таски", "Tasks"), muted: true }
  );
  const quoteCards = [
    `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">${t("Что заказал клиент", "Client request details")}</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField(t("Тип уборки", "Cleaning type"), formatOrderQuoteServiceType(quoteData.serviceType, serviceLabel))}
        ${renderOrderQuoteField(t("Повторяемость", "Recurrence"), formatOrderQuoteFrequency(quoteData.frequency || quoteData.requestedFrequency, "Not set"))}
        ${renderOrderQuoteField("Initial Cleaning", quoteData.initialCleaning ? "Yes" : "No")}
        ${renderOrderQuoteField(t("Дата", "Date"), formatOrderQuoteDateValue(quoteData.selectedDate || entry.selectedDate))}
        ${renderOrderQuoteField(t("Время", "Time"), formatOrderQuoteTimeValue(quoteData.selectedTime || entry.selectedTime))}
        ${renderOrderQuoteField(t("Запрошенный слот", "Requested time slot"), formatOrderQuoteRequestedSlot(quoteData.formattedDateTime, quoteData.selectedDate || entry.selectedDate, quoteData.selectedTime || entry.selectedTime), { wide: true })}
        ${renderOrderQuoteField(t("Сумма из quote", "Quoted amount"), formatCurrencyAmount(quoteTotalPrice))}
        ${renderOrderQuoteField(t("Согласие", "Consent"), formatOrderQuoteBoolean(quoteData.consent))}
        ${renderOrderQuoteField(t("Выбранные add-ons", "Selected add-ons"), addonSummary.length > 0 ? addonSummary.join(", ") : t("Не выбраны", "None selected"), { wide: true })}
        ${buildAddonDetailFields(quoteData, ORDER_QUOTE_QUANTITY_LABELS, getOrderQuoteQuantityValue)
          .map(([label,value]) => renderOrderQuoteField(label, value)).join("")}
      </div>
    </article>`,
    `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">${t("Дом и условия", "Property details")}</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField(t("Спальни", "Bedrooms"), formatOrderQuoteText(quoteData.rooms, t("Не указано", "Not provided"), 32))}
        ${renderOrderQuoteField(t("Санузлы", "Bathrooms"), formatOrderQuoteText(quoteData.bathrooms, t("Не указано", "Not provided"), 32))}
        ${Object.entries({office: "Office", sunroom: "Sunroom", familyRoom: "Family room", loft: "Loft"}).map(([key,label]) => renderOrderQuoteField(label, String((quoteData.additionalRooms || {})[key] || 0))).join("")}
        ${renderOrderQuoteField(t("Размер дома", "Home size"), formatOrderQuoteSquareFootage(quoteData.squareMeters))}
        ${renderOrderQuoteField(t("Питомцы", "Pets"), formatOrderQuotePetsLabel(quoteData.hasPets))}
        ${renderOrderQuoteField("Basement cleaning", formatOrderQuoteBoolean(quoteData.basementCleaning))}
        ${renderOrderQuoteField("Apt / suite", formatOrderQuoteText(quoteData.addressLine2, t("Не указано", "Not provided"), 200))}
        ${renderOrderQuoteField(t("Город", "City"), formatOrderQuoteText(quoteData.city, t("Не указано", "Not provided"), 120))}
        ${renderOrderQuoteField(t("Штат", "State"), formatOrderQuoteText(quoteData.state, t("Не указано", "Not provided"), 32))}
        ${renderOrderQuoteField("ZIP", formatOrderQuoteText(quoteData.zipCode, t("Не указано", "Not provided"), 32))}
      </div>
    </article>`,
    `<article class="admin-order-quote-card admin-order-quote-card-wide">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">${t("Комментарий клиента", "Client comment")}</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField(t("Комментарий клиента", "Client comment"), additionalDetailsMarkup, { raw: true, wide: true })}
      </div>
    </article>`,
  ].join("");

  return `<dialog class="admin-dialog admin-dialog-wide admin-dialog-orders" id="${escapeHtmlAttribute(dialogId)}"${autoOpenAttr}${!canEdit && options.autoOpen ? ' open data-admin-dialog-server-open="true"' : ""}${closeHref ? ` data-admin-dialog-return-url="${escapeHtmlAttribute(closeHref)}"` : ""} aria-labelledby="${escapeHtmlAttribute(`${dialogId}-title`)}">
    <div class="admin-dialog-panel">
      <div class="admin-dialog-head admin-dialog-hero">
        <div class="admin-dialog-hero-main">
          <div class="admin-client-avatar admin-client-avatar-large ${escapeHtmlAttribute(getAdminClientAvatarToneClass(titleLabel))}">${escapeHtml(getAdminClientAvatarInitials(titleLabel))}</div>
          <div class="admin-dialog-copy-block admin-dialog-hero-copy">
            <p class="admin-card-eyebrow">${t("Заявка", "Request")}</p>
            <div class="admin-dialog-hero-title-block">
              <h2 class="admin-dialog-title" id="${escapeHtmlAttribute(`${dialogId}-title`)}">${escapeHtml(titleLabel)}</h2>
              <div class="admin-dialog-hero-meta-stack">
                <p class="admin-dialog-hero-detail admin-client-dialog-meta">${escapeHtml(`${t("Телефон", "Phone")}: ${phoneLabel}`)}</p>
                <p class="admin-dialog-hero-detail admin-client-dialog-meta">${escapeHtml(`E-mail: ${emailLabel}`)}</p>
                <p class="admin-dialog-hero-detail admin-client-dialog-address">${escapeHtml(entry.fullAddress || t("Адрес не указан", "No address provided"))}</p>
              </div>
            </div>
          </div>
        </div>
        <div class="admin-inline-actions admin-dialog-head-actions admin-dialog-hero-actions">
          ${orderCreated
            ? `<a class="admin-button" href="${escapeHtmlAttribute(buildAdminRedirectPath(ADMIN_ORDERS_PATH, { order: entry.id, notice: "order-created" }))}">${t("Открыть заказ", "Open order")}</a>`
            : canEdit ? `<form method="post" action="${ADMIN_QUOTE_OPS_PATH}">
                <input type="hidden" name="action" value="create-order-from-request">
                <input type="hidden" name="entryId" value="${escapeHtmlAttribute(entry.id)}">
                <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
                <button class="admin-button" type="submit">${t("Подтвердить и создать заказ", "Confirm and create order")}</button>
              </form>` : ""}
          ${canEdit && !orderCreated ? `<form method="post" action="${ADMIN_QUOTE_OPS_PATH}">
            <input type="hidden" name="action" value="delete-lead-entry">
            <input type="hidden" name="entryId" value="${escapeHtmlAttribute(entry.id)}">
            <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
            ${renderAdminDeleteIconButton(t("В корзину", "Move to trash"), t("Переместить эту заявку в корзину?", "Move this request to the trash?"))}
          </form>` : ""}
          ${!canEdit && closeHref ? `<a class="admin-link-button" href="${escapeHtmlAttribute(closeHref)}">${t("К списку", "Back to list")}</a>` : ""}
          ${renderAdminDialogCloseButton(dialogId, t("Закрыть", "Close request"))}
        </div>
      </div>
      <section class="admin-client-summary-panel">
        <div class="admin-client-summary-head">
          <div class="admin-client-summary-copy-block admin-quote-entry-summary-stack">
            <div class="admin-quote-entry-stage-focus">
              <div class="admin-subsection-head">
                <h3 class="admin-subsection-title">${t("Этап и менеджер", "Stage and manager")}</h3>
              </div>
              ${stageManagerCard}
            </div>
            <div class="admin-badge-row admin-client-badge-row">
              ${summaryBadges}
            </div>
          </div>
        </div>
        ${warningBlock}
        ${errorBlock}
        ${options.canUpdateTaskStatus && entry.kind !== "admin_standalone_task" ? `<section class="admin-settings-section-stack">
          <h3 class="admin-subsection-title">${t("Связаться с клиентом в назначенное время", "Contact the client at the scheduled time")}</h3>
          <form method="post" action="${ADMIN_QUOTE_OPS_PATH}">
            <input type="hidden" name="action" value="create-observer-task">
            <input type="hidden" name="entryId" value="${escapeHtmlAttribute(entry.id)}">
            <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
            <label class="admin-label">${t("Дедлайн (Chicago)", "Due date (Chicago)")}<input class="admin-input" type="datetime-local" name="taskDueAt" required></label>
            <label class="admin-label">${t("Комментарий", "Comment")}<textarea class="admin-input" name="taskComment" maxlength="2000"></textarea></label>
            <button class="admin-button" type="submit">${t("Создать таск", "Create task")}</button>
          </form>
        </section>` : ""}
        <div class="admin-client-metric-grid admin-client-metric-grid-dialog">
          ${prioritySummaryItems.map((item) => `
            <article class="admin-client-metric-card${item.wide ? " admin-client-metric-card-wide" : ""}">
              <span class="admin-client-metric-label">${escapeHtml(item.label)}</span>
              <p class="admin-client-metric-value">${escapeHtml(item.value)}</p>
            </article>
          `).join("")}
        </div>
        ${renderAdminClientInfoGrid(secondarySummaryItems, { columns: 3 })}
      </section>
      ${renderAdminGhlSmsComposer({
        req: options.req,
        actionPath: ADMIN_QUOTE_OPS_PATH,
        targetType: "quote",
        targetRef: entry.id,
        targetFieldName: "entryId",
        targetFieldValue: entry.id,
        returnTo,
        phone: entry.customerPhone,
        contactId: entry.contactId,
        historyEntries: options.deferSmsHistory ? [] : getEntryCustomerSmsHistoryEntries(entry),
        leadConnectorConfigured: Boolean(options.leadConnectorConfigured),
        canEdit: options.canEdit,
        noticePrefix: "quote",
        title: t("SMS по заявке", "Request text messages"),
        description: t("Быстрая отправка сообщения клиенту по этой заявке через Go High Level.", "Send a message to the client about this request through Go High Level."),
      })}
      <section>
        ${renderAdminCard(
          t("Заметки", "Notes"),
          t("Внутренние заметки менеджера по этой заявке.", "Internal manager notes for this request."),
          canEdit ? `<form class="admin-form admin-form-grid admin-quote-entry-notes-form" method="post" action="${ADMIN_QUOTE_OPS_PATH}" data-quote-entry-notes-form="true">
            <input type="hidden" name="action" value="update-lead-notes">
            <input type="hidden" name="entryId" value="${escapeHtmlAttribute(entry.id)}">
            <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
            <label class="admin-label">
              <span class="admin-sr-only">${t("Заметки", "Notes")}</span>
              <textarea class="admin-input" name="notes" rows="6" placeholder="${escapeHtmlAttribute(t("Что важно знать по заявке: договорённости, нюансы, комментарии по клиенту", "Important details about this request or client"))}">${escapeHtml(leadNotes)}</textarea>
            </label>
            <p class="admin-field-note" data-quote-entry-notes-feedback="true" hidden></p>
            <div class="admin-inline-actions">
              <button class="admin-button" type="submit">${t("Сохранить", "Save")}</button>
            </div>
          </form>` : `<div class="admin-order-quote-value">${formatOrderQuoteMultiline(leadNotes)}</div>`,
          { muted: true }
        )}
      </section>
      <section>
        <div class="admin-subsection-head">
          <h3 class="admin-subsection-title">${t("Поля из формы клиента", "Client form details")}</h3>
        </div>
        <div class="admin-order-quote-grid">
          ${quoteCards}
        </div>
      </section>
      <section>
        <div class="admin-subsection-head">
          <h3 class="admin-subsection-title">${t("Таски по заявке", "Request tasks")}</h3>
        </div>
        <div class="admin-quote-entry-detail-grid admin-quote-entry-detail-grid-single">
          ${leadTasksCard}
        </div>
      </section>
    </div>
  </dialog>`;
}

function renderQuoteOpsTaskResultDialog(taskRecord, returnTo, dialogIdOverride = "", options = {}) {
  const canEdit = options.canEdit !== false;
  const dialogId = dialogIdOverride || `admin-quote-task-result-dialog-${normalizeString(taskRecord.id, 120)}`;
  const autoOpenAttr = options.autoOpen ? ' data-admin-dialog-autopen="true"' : "";
  const closeHref = options.closeHref || "";
  const scheduleLabel = buildFormattedScheduleLabel(taskRecord.entry.selectedDate, taskRecord.entry.selectedTime) || t("Дата не назначена", "Date not scheduled");
  const requestLabel = taskRecord.requestId || taskRecord.entry.id;
  const managerLabel = taskRecord.manager.name || taskRecord.manager.email || t("Без исполнителя", "Unassigned");
  const deadlineMs = Date.parse(taskRecord.dueAt || "");
  const overdue = taskRecord.status === "open" && Number.isFinite(deadlineMs) && deadlineMs < Date.now();
  const phoneLabel = taskRecord.entry.customerPhone
    ? formatAdminPhoneNumber(taskRecord.entry.customerPhone) || taskRecord.entry.customerPhone
    : t("Телефон не указан", "No phone number");
  const openRequestHref = buildAdminRedirectPath(returnTo || ADMIN_QUOTE_OPS_PATH, {
    entry: taskRecord.entry.id,
  });
  const isManualTask = normalizeString(taskRecord.kind, 64).toLowerCase() === "manual";
  const isStandaloneTask = normalizeString(taskRecord.entry.kind, 64) === "admin_standalone_task";
  const isPostCompletionTask =
    normalizeString(taskRecord.kind, 64).toLowerCase() === "post-completion-followup";
  const taskActionCard = !canEdit ? "" : isManualTask
    ? renderAdminCard(
        t("Закрыть ручной таск", "Close manual task"),
        t("Отметьте задачу выполненной, когда менеджер завершил ручное действие.", "Mark this task complete when the manager has finished the action."),
        `<form class="admin-inline-actions" method="post" action="${ADMIN_QUOTE_OPS_PATH}">
          <input type="hidden" name="action" value="complete-lead-task">
          <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
          <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
          <input type="hidden" name="taskAction" value="complete">
          <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
          <button class="admin-button" type="submit">${t("Отметить выполнено", "Mark complete")}</button>
        </form>`,
        { eyebrow: t("Ручной таск", "Manual task"), muted: true }
      )
    : isPostCompletionTask
      ? renderAdminCard(
          t("Следующая уборка", "Next cleaning"),
          t("Зафиксируйте итог разговора с клиентом после завершённой уборки.", "Record the outcome of the follow-up call after the cleaning."),
          `<div class="admin-quote-task-dialog-actions-row">
            <button
              class="admin-button"
              type="button"
              data-quote-task-agreed-toggle="${escapeHtmlAttribute(dialogId)}"
              aria-expanded="false"
            >${t("Договорились", "Agreed")}</button>
            <form class="admin-inline-actions" method="post" action="${ADMIN_QUOTE_OPS_PATH}">
              <input type="hidden" name="action" value="complete-lead-task">
              <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
              <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
              <input type="hidden" name="taskAction" value="next-cleaning-declined">
              <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
              <button class="admin-button admin-button-secondary" type="submit">${t("Не договорились", "Not agreed")}</button>
            </form>
          </div>
          <form
            class="admin-form admin-form-grid admin-form-grid-two admin-quote-task-contacted-panel"
            method="post"
            action="${ADMIN_QUOTE_OPS_PATH}"
            data-quote-task-agreed-panel="${escapeHtmlAttribute(dialogId)}"
            hidden
          >
            <input type="hidden" name="action" value="complete-lead-task">
            <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
            <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
            <input type="hidden" name="taskAction" value="next-cleaning-agreed">
            <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
            <label class="admin-label admin-quote-task-dialog-field" data-visible="true">
              ${t("Дата и время следующей уборки", "Next cleaning date and time")}
              <input class="admin-input" type="datetime-local" name="nextCleaningAt" required>
            </label>
            <div class="admin-inline-actions">
              <button class="admin-button" type="submit">${t("Запланировать", "Schedule")}</button>
            </div>
          </form>`,
          { eyebrow: t("После завершения", "After completion"), muted: true }
        )
    : renderAdminCard(
        t("Следующее действие", "Next action"),
        t("Выберите исход звонка. Если дозвонились, ниже откроется выбор следующего этапа.", "Choose the call outcome. If you reached the client, select the next stage below."),
        `<div class="admin-quote-task-dialog-actions-row">
          <form class="admin-inline-actions" method="post" action="${ADMIN_QUOTE_OPS_PATH}">
            <input type="hidden" name="action" value="complete-lead-task">
            <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
            <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
            <input type="hidden" name="taskAction" value="no-answer">
            <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
            <button class="admin-button admin-button-secondary" type="submit">${t("Не дозвонились", "No answer")}</button>
          </form>
          <button
            class="admin-button"
            type="button"
            data-quote-task-contacted-toggle="${escapeHtmlAttribute(dialogId)}"
            aria-expanded="false"
          >${t("Дозвонились", "Reached client")}</button>
        </div>
        <form
          class="admin-form admin-form-grid admin-form-grid-two admin-quote-task-contacted-panel"
          method="post"
          action="${ADMIN_QUOTE_OPS_PATH}"
          data-quote-task-contacted-panel="${escapeHtmlAttribute(dialogId)}"
          data-quote-task-contacted-autosave="true"
          hidden
        >
          <input type="hidden" name="action" value="complete-lead-task">
          <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
          <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
          <input type="hidden" name="taskAction" value="contacted">
          <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
          <label class="admin-label">
            ${t("Куда переносим заявку", "Next request stage")}
            <select class="admin-input" name="nextStatus" data-lead-next-status="true">
              <option value="discussion">${t("Обсуждение", "In discussion")}</option>
              <option value="confirmed">${t("Подтверждено", "Confirmed")}</option>
              <option value="completed">${t("Выполнено", "Completed")}</option>
              <option value="declined">${t("Отказ", "Declined")}</option>
            </select>
          </label>
          <label class="admin-label admin-quote-task-dialog-field" data-lead-next-contact-field="true" data-visible="true">
            ${t("Следующий контакт с клиентом", "Next client contact")}
            <input class="admin-input" type="datetime-local" name="discussionNextContactAt">
          </label>
          <div class="admin-inline-actions">
            <button class="admin-button" type="submit" data-quote-task-autosave-submit="true">${t("Сохранить переход", "Save transition")}</button>
            <span class="admin-form-hint" data-quote-task-autosave-status="true" aria-live="polite"></span>
          </div>
        </form>`,
        { eyebrow: t("Звонок", "Call"), muted: true }
      );
  const comment = normalizeString(getEntryAdminLeadData(taskRecord.entry).notes, 2000) ||
    normalizeString(getOrderQuoteData({ entry: taskRecord.entry }).additionalDetails, 2000);
  return `<dialog class="admin-dialog admin-dialog-wide admin-dialog-orders" id="${escapeHtmlAttribute(dialogId)}"${autoOpenAttr}${!canEdit && options.autoOpen ? ' open data-admin-dialog-server-open="true"' : ""}${closeHref ? ` data-admin-dialog-return-url="${escapeHtmlAttribute(closeHref)}"` : ""} aria-labelledby="${escapeHtmlAttribute(`${dialogId}-title`)}">
    <div class="admin-dialog-panel admin-quote-task-dialog-panel">
      <div class="admin-dialog-head admin-dialog-hero">
        <div class="admin-dialog-hero-main">
          <span class="admin-client-avatar admin-client-avatar-large ${escapeHtmlAttribute(getAdminClientAvatarToneClass(taskRecord.customerName || requestLabel || taskRecord.id))}">${escapeHtml(getAdminClientAvatarInitials(taskRecord.customerName || t("Клиент", "Client")))}</span>
          <div class="admin-dialog-copy-block admin-dialog-hero-copy">
            <p class="admin-card-eyebrow">${t("Таск", "Task")}</p>
            <div class="admin-dialog-hero-title-block">
              <h2 class="admin-dialog-title" id="${escapeHtmlAttribute(`${dialogId}-title`)}">${escapeHtml(taskRecord.customerName)}</h2>
              <p class="admin-dialog-hero-subtitle">${escapeHtml(taskRecord.title)}</p>
              <div class="admin-dialog-hero-meta-stack">
                <p class="admin-dialog-hero-detail admin-client-dialog-meta">${escapeHtml(`${phoneLabel} • ${managerLabel}`)}</p>
                <p class="admin-dialog-hero-detail admin-client-dialog-address">${escapeHtml(`${taskRecord.serviceLabel} • ${scheduleLabel}`)}</p>
              </div>
            </div>
          </div>
        </div>
        <div class="admin-inline-actions admin-dialog-head-actions admin-dialog-hero-actions">
          ${isStandaloneTask ? "" : `<a
            class="admin-link-button admin-button-secondary"
            href="${escapeHtmlAttribute(openRequestHref)}"
            target="_blank"
            rel="noreferrer noopener"
          >${t("Открыть заявку", "Open request")}</a>`}
          ${canEdit ? `<form class="admin-inline-actions" method="post" action="${ADMIN_QUOTE_OPS_PATH}">
            <input type="hidden" name="action" value="delete-lead-task">
            <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
            <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
            <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
            ${renderAdminDeleteIconButton(
              t("Удалить таск", "Delete task"),
              t("Удалится только этот таск. Заявка и заказы клиента останутся без изменений.", "Only this task will be deleted. The request and the client's orders will not change."),
              { confirmTitle: t("Вы точно хотите удалить?", "Are you sure you want to delete this?") }
            )}
          </form>` : ""}
          ${!canEdit && closeHref ? `<a class="admin-link-button" href="${escapeHtmlAttribute(closeHref)}">${t("К списку", "Back to list")}</a>` : ""}
          ${renderAdminDialogCloseButton(dialogId, t("Закрыть", "Close task"))}
        </div>
      </div>
      <section class="admin-quote-task-dialog-summary">
        <div class="admin-quote-task-dialog-meta">
          ${renderLeadStatusBadge(taskRecord.leadStatus)}
          ${!canEdit ? renderAdminBadge(({ open: t("Открыта", "Open"), completed: t("Закрыта", "Closed"), canceled: t("Отменена", "Canceled") })[taskRecord.status] || taskRecord.status, "outline") : ""}
          ${overdue ? renderAdminBadge(t("Нужно сегодня", "Needs attention today"), "danger") : ""}
          <p class="admin-quote-task-dialog-manager">${escapeHtml(managerLabel)}</p>
        </div>
        <div class="admin-quote-task-dialog-primary-grid">
          <article class="admin-quote-task-dialog-primary-card">
            <p class="admin-quote-task-dialog-label">${t("Телефон", "Phone")}</p>
            <p class="admin-quote-task-dialog-primary-value">${escapeHtml(phoneLabel)}</p>
          </article>
          <article class="admin-quote-task-dialog-primary-card">
            <p class="admin-quote-task-dialog-label${overdue ? " admin-quote-task-dialog-label-danger" : ""}">${t("Дедлайн", "Due date")}</p>
            <p class="admin-quote-task-dialog-primary-value">${escapeHtml(formatAdminDateTime(taskRecord.dueAt))}</p>
          </article>
        </div>
        <div class="admin-quote-task-dialog-secondary-grid">
          <article class="admin-quote-task-dialog-secondary-card">
            <p class="admin-quote-task-dialog-label">${t("Заявка", "Request")}</p>
            <p class="admin-quote-task-dialog-secondary-value">${escapeHtml(isStandaloneTask ? t("Без клиента", "No client") : requestLabel)}</p>
          </article>
          <article class="admin-quote-task-dialog-secondary-card">
            <p class="admin-quote-task-dialog-label">${t("Уборка", "Cleaning")}</p>
            <p class="admin-quote-task-dialog-secondary-value">${escapeHtml(scheduleLabel)}</p>
          </article>
        </div>
      </section>
      ${!canEdit ? renderAdminCard(t("Комментарий", "Comment"), "", formatOrderQuoteMultiline(taskRecord.comment || comment)) : ""}
      <div class="admin-settings-section-stack admin-quote-task-dialog-actions">
        ${options.canUpdateTaskStatus && taskRecord.status === "open" ? `<form method="post" action="${ADMIN_QUOTE_OPS_PATH}">
          <input type="hidden" name="action" value="update-task-deadline">
          <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
          <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
          <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
          <label class="admin-label">${t("Дедлайн (Chicago)", "Due date (Chicago)")}<input class="admin-input" type="datetime-local" name="taskDueAt" value="${escapeHtmlAttribute(formatAdminDateTimeInputValue(taskRecord.dueAt))}" required></label>
          <label class="admin-label">${t("Комментарий", "Comment")}<textarea name="taskComment" maxlength="2000"></textarea></label>
          <button class="admin-button" type="submit">${t("Сохранить дедлайн", "Save due date")}</button>
        </form>` : ""}
        ${options.canUpdateTaskStatus && taskRecord.status === "open" ? `<form method="post" action="${ADMIN_QUOTE_OPS_PATH}">
          <input type="hidden" name="action" value="update-task-status">
          <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
          <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
          <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
          <label class="admin-label">${t("Комментарий", "Comment")}<textarea name="taskComment" maxlength="2000"></textarea></label>
          <button class="admin-button" name="taskStatus" value="completed" type="submit">${t("Закрыть таск", "Close task")}</button>
          <button class="admin-button admin-button-secondary" name="taskStatus" value="canceled" type="submit">${t("Отменить таск", "Cancel task")}</button>
        </form>` : ""}
        ${taskActionCard}
        ${canEdit && !isManualTask && taskRecord.status === "open" ? `<div class="admin-inline-actions">
          ${[["complete", t("Закрыть таск", "Close task")], ["cancel", t("Отменить таск", "Cancel task")]].map(([action, label]) => `<form method="post" action="${ADMIN_QUOTE_OPS_PATH}">
            <input type="hidden" name="action" value="complete-lead-task">
            <input type="hidden" name="entryId" value="${escapeHtmlAttribute(taskRecord.entry.id)}">
            <input type="hidden" name="taskId" value="${escapeHtmlAttribute(taskRecord.id)}">
            <input type="hidden" name="taskAction" value="${action}">
            <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
            <button class="admin-button admin-button-secondary" type="submit">${label}</button>
          </form>`).join("")}
        </div>` : ""}
      </div>
    </div>
  </dialog>`;
}

function renderQuoteOpsTaskTableRow(taskRecord, returnTo, options = {}) {
  const canEdit = options.canEdit !== false;
  const dialogId = options.lazyTask ? taskListDialogId(taskRecord)
    : `admin-quote-task-result-dialog-${normalizeString(taskRecord.id, 120)}`;
  const taskHref = buildAdminRedirectPath(returnTo || ADMIN_QUOTE_OPS_PATH, {
    section: "tasks", task: taskRecord.id, ...(options.lazyTask ? { taskEntry: taskRecord.entry.id } : {}),
  });
  const dialogUrl = options.lazyTask ? buildAdminRedirectPath(ADMIN_QUOTE_OPS_PATH, {
    fragment: "entry-dialog", entry: taskRecord.entry.id, task: taskRecord.id, taskDialog: "1", returnTo,
  }) : "";
  const comment = normalizeString(getEntryAdminLeadData(taskRecord.entry).notes, 2000) ||
    normalizeString(getOrderQuoteData({ entry: taskRecord.entry }).additionalDetails, 2000);
  const dueAtMs = Date.parse(taskRecord.dueAt || "");
  const isOverdue = taskRecord.status === "open" && Number.isFinite(dueAtMs) && dueAtMs < Date.now();
  const scheduleLabel =
    taskRecord.entry.selectedDate || taskRecord.entry.selectedTime
      ? buildFormattedScheduleLabel(taskRecord.entry.selectedDate, taskRecord.entry.selectedTime) || t("Дата не назначена", "Date not scheduled")
      : t("Дата не назначена", "Date not scheduled");
  const dueNote = isOverdue ? t("Просрочено", "Overdue") : scheduleLabel;
  const isStandaloneTask = normalizeString(taskRecord.entry.kind, 64) === "admin_standalone_task";
  return `<tr
    class="admin-table-row-clickable${isOverdue ? " admin-quote-task-row-overdue" : ""}"
    tabindex="0"
    data-admin-dialog-row="true"
    data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"${options.lazyTask ? ` data-admin-list-key="${escapeHtmlAttribute(taskListKey(taskRecord))}" data-admin-dialog-url="${escapeHtmlAttribute(dialogUrl)}" data-admin-dialog-fallback-url="${escapeHtmlAttribute(taskHref)}"` : ""}
    aria-label="${escapeHtmlAttribute(`${t("Открыть таск", "Open task")} ${taskRecord.title} ${t("для", "for")} ${taskRecord.customerName}`)}"
  >
    <td>
      <div class="admin-table-cell-stack">
        ${canEdit ? `<span class="admin-table-strong">${escapeHtml(taskRecord.title)}</span>` : `<a class="admin-table-strong" href="${escapeHtmlAttribute(taskHref)}">${escapeHtml(taskRecord.title)}</a>`}
        <span class="admin-table-muted">${escapeHtml(taskRecord.customerName)} • ${escapeHtml(taskRecord.serviceLabel)}</span>
        ${!canEdit ? `<span class="admin-table-muted">${t("Комментарий", "Comment")}: ${escapeHtml(taskRecord.comment || comment || t("Не указан", "Not provided"))}</span>` : ""}
      </div>
    </td>
    <td>
      <div class="admin-table-cell-stack">
        <span class="admin-table-strong">${escapeHtml(formatAdminDateTime(taskRecord.dueAt))}</span>
        <span class="admin-table-muted${isOverdue ? " admin-quote-task-deadline-note-overdue" : ""}">
          ${escapeHtml(dueNote)}
        </span>
      </div>
    </td>
    <td>
      <div class="admin-quote-task-pill-row">
        ${renderLeadStatusBadge(taskRecord.leadStatus)}
        ${!canEdit ? renderAdminBadge(({ open: t("Открыта", "Open"), completed: t("Закрыта", "Closed"), canceled: t("Отменена", "Canceled") })[taskRecord.status] || taskRecord.status, "outline") : ""}
      </div>
    </td>
    <td>
      <div class="admin-quote-task-pill-row">
        ${taskRecord.manager.name || taskRecord.manager.email
          ? renderAdminBadge(taskRecord.manager.name || taskRecord.manager.email, "outline")
          : renderAdminBadge(t("Без исполнителя", "Unassigned"), "muted")}
      </div>
    </td>
    <td>
      <div class="admin-table-cell-stack">
        <span class="admin-table-strong admin-quote-task-row-id">${escapeHtml(isStandaloneTask ? t("Без клиента", "No client") : taskRecord.requestId || taskRecord.entry.id)}</span>
        <span class="admin-table-muted">${escapeHtml(isStandaloneTask ? t("Внутренний таск", "Internal task") : taskRecord.entry.customerPhone ? formatAdminPhoneNumber(taskRecord.entry.customerPhone) || taskRecord.entry.customerPhone : t("Телефон не указан", "No phone number"))}</span>
      </div>
    </td>
  </tr>`;
}

function renderQuoteOpsDiscussionStageDialog(returnTo) {
  return `<dialog class="admin-dialog" id="admin-quote-funnel-discussion-dialog" aria-labelledby="admin-quote-funnel-discussion-title">
    <div class="admin-dialog-panel">
      <div class="admin-dialog-head">
        <div>
          <p class="admin-card-eyebrow">${t("Статус", "Status")}</p>
          <h2 class="admin-dialog-title" id="admin-quote-funnel-discussion-title">${t("Перевести в обсуждение", "Move to discussion")}</h2>
          <p class="admin-dialog-copy">${t("Укажите, когда менеджер должен снова связаться с клиентом.", "Set when the manager should contact the client again.")}</p>
        </div>
        ${renderAdminDialogCloseButton("admin-quote-funnel-discussion-dialog", t("Закрыть", "Close discussion dialog"))}
      </div>
      <form class="admin-form admin-form-grid" method="post" action="${ADMIN_QUOTE_OPS_PATH}" data-quote-funnel-discussion-form="true">
        <input type="hidden" name="action" value="update-lead-status">
        <input type="hidden" name="entryId" value="">
        <input type="hidden" name="leadStatus" value="discussion">
        <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
        <label class="admin-label admin-form-grid-span-2">
          ${t("Следующий контакт с клиентом", "Next client contact")}
          <input class="admin-input" type="datetime-local" name="discussionNextContactAt" required>
        </label>
        <div class="admin-inline-actions admin-form-grid-span-2">
          <button class="admin-button" type="submit">${t("Сохранить этап", "Save stage")}</button>
        </div>
      </form>
    </div>
  </dialog>`;
}

  return {
    renderQuoteOpsDetailDialog,
    renderQuoteOpsTaskResultDialog,
    renderQuoteOpsTaskTableRow,
    renderQuoteOpsDiscussionStageDialog,
  };
}

module.exports = {
  createQuoteOpsDialogUi,
};
