"use strict";
const { renderLeadAttribution } = require("./lead-attribution-ui");
const { buildAddonSummary, buildAddonDetailFields } = require("../../quote-service-display");
const { renderOrderOperationsPanel, limitOrderDialog } = require("./order-operations-panel");

function defaultNormalizeString(value, maxLength = 0) {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (!maxLength || normalized.length <= maxLength) return normalized;
  return normalized.slice(0, maxLength);
}

function createOrderManagementDialogBuilders(deps = {}) {
  const {
    ADMIN_CLIENTS_PATH,
    ADMIN_ORDERS_PATH,
    CLIENT_ADDRESS_PET_OPTIONS,
    CLIENT_ADDRESS_TYPE_OPTIONS,
    ORDER_QUOTE_QUANTITY_LABELS,
    ORDER_QUOTE_SERVICE_ALIASES,
    ORDER_QUOTE_SERVICE_LABELS,
    buildAdminRedirectPath,
    buildFormattedScheduleLabel,
    escapeHtml,
    escapeHtmlAttribute,
    escapeHtmlText,
    formatAdminClientAddressPetsLabel,
    formatAdminClientAddressPropertyTypeLabel,
    formatAdminDateTime,
    formatAdminOrderDateInputValue,
    formatAdminOrderPriceInputValue,
    formatAdminOrderTimeInputValue,
    formatAdminPhoneNumber,
    formatAdminServiceLabel,
    formatCurrencyAmount,
    formatClientAddressCountLabel,
    formatClientRequestCountLabel,
    formatOrderAssignedStaffSummary,
    formatOrderQuoteBoolean,
    formatOrderQuoteFrequency,
    formatOrderQuoteMultiline,
    formatOrderQuotePetsLabel,
    formatOrderQuoteRequestedSlot,
    formatOrderQuoteServiceType,
    formatOrderQuoteSquareFootage,
    formatOrderQuoteText,
    getAdminClientAvatarInitials,
    getAdminClientAvatarToneClass,
    getClientSmsHistoryEntries,
    getEntryOrderState,
    getEntryCustomerSmsHistoryEntries,
    getEntrySmsHistoryEntries,
    getOrderAssignedLabel,
    getOrderCompletionData,
    getOrderDialogId,
    getOrderQuoteData,
    getOrderQuoteQuantityValue,
    getOrderQuoteSelectedServices,
    isOrderCreatedEntry,
    normalizeOrderStatus,
    normalizeString: normalizeStringFromDeps,
    parseOrderAssignedStaffNames,
    renderAdminBadge,
    renderAdminClientAddressRemoveButton,
    renderAdminClientInfoGrid,
    renderAdminClientStatusBadge,
    renderAdminDeleteIconButton,
    renderAdminDialogCloseButton,
    renderAdminEditIcon,
    renderAdminGhlSmsComposer,
    renderAdminPhoneInput,
    renderAdminPickerField,
    renderAdminSelectOptions,
    renderAdminToggleIconButton,
    renderOrderMediaGallery,
    renderOrderPaymentStatusBadge,
    renderOrderPolicyAcceptancePanel,
    renderOrderQuoteField,
    renderOrderResponsibleSelect,
    renderOrderServiceDurationInputs,
    renderOrderStatusBadge,
  } = deps;
  const normalizeString =
    typeof normalizeStringFromDeps === "function" ? normalizeStringFromDeps : defaultNormalizeString;

  function getOrderClientKey(order = {}) {
    const phoneKey = normalizeString(order.customerPhone, 80).replace(/\D+/g, "");
    if (phoneKey) return phoneKey;

    const emailKey = normalizeString(order.customerEmail, 250).toLowerCase();
    if (emailKey) return emailKey;

    const nameKey = normalizeString(order.customerName, 250).toLowerCase();
    const addressKey = normalizeString(order.fullAddress, 500).toLowerCase();
    return normalizeString([nameKey, addressKey].filter(Boolean).join("|"), 500);
  }
  const ORDER_QUOTE_BOOLEAN_OPTIONS = Object.freeze([
    { value: "yes", label: "Да" },
    { value: "no", label: "Нет" },
  ]);
  const ORDER_QUOTE_SERVICE_TYPE_OPTIONS = Object.freeze([
    { value: "standard", label: "Standard" },
    { value: "deep", label: "Deep" },
    { value: "move-in", label: "Move-in" },
    { value: "move-out", label: "Move-out" },
    { value: "move-in/out", label: "Move-in/out (нужно уточнить)" },
    { value: "free-in-home-estimate", label: "Free in-home estimate" },
  ]);
  const ORDER_QUOTE_FREQUENCY_OPTIONS = Object.freeze([
    { value: "weekly", label: "Weekly" },
    { value: "biweekly", label: "Bi-weekly" },
    { value: "every3weeks", label: "Every 3 weeks" },
    { value: "monthly", label: "Monthly" },
  ]);
  const ORDER_QUOTE_PET_OPTIONS = Object.freeze([
    ...(Array.isArray(CLIENT_ADDRESS_PET_OPTIONS) ? CLIENT_ADDRESS_PET_OPTIONS : []),
    { value: "yes", label: "Да" },
  ]);

  function normalizeQuoteToken(value) {
    return normalizeString(value, 120)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "");
  }

  function normalizeQuoteServiceTypeValue(value, fallback = "standard") {
    const normalized = normalizeString(value, 40)
      .toLowerCase()
      .replace(/[\s_]+/g, "-");
    if (normalized === "regular" || normalized === "standard") return "standard";
    if (normalized === "deep") return "deep";
    if (
      ["estimate", "free-estimate", "in-home-estimate", "free-in-home-estimate", "freeinhomeestimate"].includes(
        normalized
      )
    ) {
      return "free-in-home-estimate";
    }
    if (["moving", "move-in/out", "move-in-out", "moveinout"].includes(normalized)) {
      return "move-in/out";
    }
    if (["move-in", "movein", "move-in-cleaning", "moveincleaning"].includes(normalized)) return "move-in";
    if (["move-out", "moveout", "move-out-cleaning", "moveoutcleaning"].includes(normalized)) return "move-out";
    return fallback;
  }

  function normalizeQuoteFrequencyValue(value, fallback = "") {
    const normalized = normalizeString(value, 40)
      .toLowerCase()
      .replace(/[\s_-]+/g, "");
    if (normalized === "weekly") return "weekly";
    if (normalized === "biweekly") return "biweekly";
    if (normalized === "every3weeks") return "every3weeks";
    if (normalized === "monthly") return "monthly";
    return fallback;
  }

  function normalizeQuoteBooleanInputValue(value) {
    if (value === true) return "yes";
    if (value === false) return "no";
    const normalized = normalizeString(value, 40).toLowerCase();
    if (["yes", "true", "1", "on"].includes(normalized)) return "yes";
    if (["no", "false", "0", "off"].includes(normalized)) return "no";
    return "";
  }

  function normalizeQuotePetsInputValue(value) {
    if (value === true) return "yes";
    if (value === false) return "none";
    const normalized = normalizeString(value, 40).toLowerCase();
    if (["cat", "dog", "none"].includes(normalized)) return normalized;
    if (["no", "false", "0", "off"].includes(normalized)) return "none";
    if (["yes", "true", "1", "on"].includes(normalized)) return "yes";
    return "";
  }

  function getQuoteSelectedServiceKeys(quoteData = {}) {
    const labels = ORDER_QUOTE_SERVICE_LABELS && typeof ORDER_QUOTE_SERVICE_LABELS === "object"
      ? ORDER_QUOTE_SERVICE_LABELS
      : {};
    const aliases = ORDER_QUOTE_SERVICE_ALIASES && typeof ORDER_QUOTE_SERVICE_ALIASES === "object"
      ? ORDER_QUOTE_SERVICE_ALIASES
      : {};
    const labelTokenEntries = Object.entries(labels).map(([key, label]) => [
      key,
      normalizeQuoteToken(label),
    ]);
    const selected = new Set();
    const sources = [quoteData.services, quoteData.addOns, quoteData.extras];
    for (const source of sources) {
      const items = Array.isArray(source)
        ? source
        : typeof source === "string"
          ? source.split(",")
          : [];
      for (const item of items) {
        const rawValue = normalizeString(item, 120);
        if (!rawValue) continue;
        const token = normalizeQuoteToken(rawValue);
        const alias = aliases[token];
        if (alias && labels[alias]) {
          selected.add(alias);
          continue;
        }
        if (labels[rawValue]) {
          selected.add(rawValue);
          continue;
        }
        const labelMatch = labelTokenEntries.find(([key, labelToken]) => {
          return token === normalizeQuoteToken(key) || token === labelToken;
        });
        if (labelMatch) selected.add(labelMatch[0]);
      }
    }
    return selected;
  }

  function getQuoteQuantityInputValue(quoteData = {}, key) {
    const quantityServices =
      quoteData && quoteData.quantityServices && typeof quoteData.quantityServices === "object"
        ? quoteData.quantityServices
        : {};
    if (!Object.prototype.hasOwnProperty.call(quantityServices, key)) return "0";
    const normalized = normalizeString(quantityServices[key], 32);
    if (!normalized) return "0";
    const numericValue = Number(normalized.replace(",", "."));
    return Number.isFinite(numericValue) && numericValue >= 0
      ? String(Math.round(numericValue))
      : normalized;
  }

  function renderOrderSummaryCard(label, value, options = {}) {
    const toneClass = options.tone ? ` admin-order-summary-card-${escapeHtmlAttribute(options.tone)}` : "";
    const sizeClass = options.compact ? " admin-order-summary-card-compact" : "";
    const customClass = options.className ? ` ${escapeHtmlAttribute(options.className)}` : "";
    const valueMarkup = options.raw ? value : escapeHtml(value);
    return `<article class="admin-client-metric-card admin-order-summary-card${toneClass}${sizeClass}${customClass}">
      <div class="admin-order-summary-card-head">
        <span class="admin-client-metric-label">${escapeHtml(label)}</span>
        ${options.actions || ""}
      </div>
      <p class="admin-client-metric-value admin-order-summary-card-value">${valueMarkup}</p>
      ${options.note ? `<p class="admin-order-summary-card-note">${options.rawNote ? options.note : escapeHtml(options.note)}</p>` : ""}
      ${options.editor || ""}
    </article>`;
  }

  function renderCleanerCommentLog(comments = [], fallbackComment = "") {
    const items = (Array.isArray(comments) ? comments : []).filter((comment) =>
      normalizeString(comment && comment.text, 1000)
    );
    const fallbackText = normalizeString(fallbackComment, 4000);
    const logItems = items.length
      ? items
      : fallbackText
        ? [
            {
              id: "legacy-cleaner-comment",
              text: fallbackText,
              authorName: "",
              createdAt: "",
            },
          ]
        : [];
    if (!logItems.length) return "";

    return `<div class="admin-order-cleaner-comment-log">
      ${logItems
        .map((comment, index) => {
          const text = normalizeString(comment && comment.text, 1000);
          const authorName = normalizeString(comment && comment.authorName, 120);
          const createdAt = normalizeString(comment && comment.createdAt, 80);
          const metaItems = [
            authorName || "Клинер",
            createdAt ? formatAdminDateTime(createdAt) : "",
          ].filter(Boolean);
          return `<article class="admin-order-cleaner-comment-item">
            <div class="admin-order-cleaner-comment-meta">
              <span>${escapeHtml(metaItems.join(" • ") || `Комментарий ${index + 1}`)}</span>
            </div>
            <div class="admin-order-cleaner-comment-copy">${formatOrderQuoteMultiline(text)}</div>
          </article>`;
        })
        .join("")}
    </div>`;
  }

  function renderOrderManagementDialog(order, returnTo, options = {}) {
    const planningItem = options.planningItem || null;
    const staffRecords = Array.isArray(options.staffRecords) ? options.staffRecords : [];
    const canDelete = options.canDelete !== false;
    const canEdit = options.canEdit !== false;
    const isRecurringOrder = Boolean(
      order.isRecurring ||
      order.frequency ||
      order.recurringSeriesId ||
      order.recurringAnchorDate ||
      order.recurringSourceEntryId ||
      order.recurringNextEntryId
    );
    const canScheduleNextOrder =
      canEdit && !order.recurringNextEntryId && (Boolean(order.frequency) || order.orderStatus === "completed");
    const canRestoreRecurringSeries =
      canEdit &&
      order.orderStatus === "canceled" &&
      Boolean(order.frequency || order.recurringNextEntryId);
    const dialogId = getOrderDialogId(order.id);
    const editFormId = `${dialogId}-edit-form`;
    const quoteEditPanelId = `${dialogId}-quote-fields-edit-panel`;
    const quoteEditFormId = `${dialogId}-quote-fields-edit-form`;
    const amountFormId = `${dialogId}-amount-form`;
    const amountEditPanelId = `${dialogId}-amount-edit-panel`;
    const scheduleFormId = `${dialogId}-schedule-form`;
    const scheduleEditPanelId = `${dialogId}-schedule-edit-panel`;
    const paymentFormId = `${dialogId}-payment-form`;
    const paymentEditPanelId = `${dialogId}-payment-edit-panel`;
    const teamFormId = `${dialogId}-team-form`;
    const teamEditPanelId = `${dialogId}-team-edit-panel`;
    const dialogReturnTo = buildAdminRedirectPath(returnTo, {
      amountEditor: "",
    });
    const detailReturnTo = buildAdminRedirectPath(dialogReturnTo, {
      order: order.id,
    });
    const autoOpenAmountEditor = options.autoOpenAmountEditor === true;
    const autoOpenAttr = options.autoOpen ? ' data-admin-dialog-autopen="true"' : "";
    const closeHref = options.closeHref || "";
    const titleLabel = order.customerName || "Карточка заказа";
    const orderClientKey = getOrderClientKey(order);
    const clientProfileHref = orderClientKey
      ? buildAdminRedirectPath(ADMIN_CLIENTS_PATH, { client: orderClientKey })
      : "";
    const assignedLabel = getOrderAssignedLabel(order, planningItem);
    const assignedSummaryLabel = formatOrderAssignedStaffSummary(
      parseOrderAssignedStaffNames(assignedLabel),
      {
        emptyLabel: "Не назначен",
        preferCount: true,
      }
    );
    const assignedStaffRecords =
      planningItem && Array.isArray(planningItem.assignedStaff)
        ? planningItem.assignedStaff
        : [];
    const currentOrderState = getEntryOrderState(order && order.entry ? order.entry : {});
    const payrollOverrides =
      currentOrderState.payrollOverrides && typeof currentOrderState.payrollOverrides === "object"
        ? currentOrderState.payrollOverrides
        : {};
    const createdLabel = formatAdminDateTime(order.createdAt);
    const phoneLabel = formatAdminPhoneNumber(order.customerPhone) || "Телефон не указан";
    const emailLabel = order.customerEmail || "E-mail не указан";
    const contactLabel = [phoneLabel, emailLabel].filter(Boolean).join(" • ");
    const scheduleLabel = order.scheduleLabel || "Дата не указана";
    const quoteData = getOrderQuoteData(order);
    const orderNotificationState = getEntryOrderState(order && order.entry ? order.entry : {});
    const reminderSms =
      orderNotificationState.notifications &&
      orderNotificationState.notifications.reminderSms &&
      typeof orderNotificationState.notifications.reminderSms === "object"
        ? orderNotificationState.notifications.reminderSms
        : {};
    const hasSentVisitReminderMarker = ["sent48hAt", "sent24hAt", "sent1hAt"].some((key) =>
      Boolean(normalizeString(reminderSms[key], 80))
    );
    const hasSentVisitReminderHistory = getEntrySmsHistoryEntries(order.entry || {}).some((record) => {
      const targetType = normalizeString(record && record.targetType, 40).toLowerCase();
      const status = normalizeString(record && record.status, 20).toLowerCase();
      return ["visit-reminder", "visit-reminder-update"].includes(targetType) && status !== "failed";
    });
    const hasSentVisitReminder = hasSentVisitReminderMarker || hasSentVisitReminderHistory;
    const reminderConfirmAttributes = hasSentVisitReminder
      ? ` data-admin-reminder-confirm="true"`
      : "";
    const completionData = getOrderCompletionData(order);
    const selectedServices = getOrderQuoteSelectedServices(quoteData);
    const addonSummary = buildAddonSummary(quoteData, selectedServices, ORDER_QUOTE_QUANTITY_LABELS);
    const quoteAddressLabel = formatOrderQuoteText(quoteData.address, "Не указан", 500);
    const quoteFullAddressLabel = formatOrderQuoteText(
      quoteData.fullAddress || order.fullAddress,
      "Не указан",
      500
    );
    const orderHeaderAddress =
      quoteFullAddressLabel !== "Не указан" ? quoteFullAddressLabel : order.fullAddress || "Адрес не указан";
    const orderStatusBadgeMarkup = renderOrderStatusBadge(order.orderStatus);
    const policyNotRequired = order.serviceType === "free-in-home-estimate";
    const policyNeedsSignature =
      !policyNotRequired &&
      order.orderStatus !== "new" &&
      order.orderStatus !== "canceled" &&
      !Boolean(order.policyAccepted);
    const normalizedOrderStatus =
      typeof normalizeOrderStatus === "function"
        ? normalizeOrderStatus(order.orderStatus)
        : normalizeString(order.orderStatus, 40).toLowerCase();
    const canSendReviewRequest =
      options.canEdit && ["awaiting-review", "completed", "paid"].includes(normalizedOrderStatus);
    const summaryStripBadges = [
      renderAdminBadge(order.serviceLabel, "outline"),
      order.frequency ? renderAdminBadge(order.frequencyLabel, "outline") : "",
      order.requestId ? renderAdminBadge(`Request ${order.requestId}`, "outline") : "",
      order.policyLookupUnavailable ? renderAdminBadge("Статус политики не проверен", "outline") :
        order.policyInherited ? renderAdminBadge("Политика подписана ранее", "success") :
          policyNeedsSignature ? renderAdminBadge(order.policyAutoSendDisabled ? "Автоотправка политики отключена" : "Политика не подписана", order.policyAutoSendDisabled ? "outline" : "danger") : "",
      !order.hasSchedule && order.orderStatus !== "completed" && order.orderStatus !== "canceled"
        ? renderAdminBadge("Нужно назначить дату", "danger")
        : "",
      !order.isAssigned && order.orderStatus !== "completed" && order.orderStatus !== "canceled"
        ? renderAdminBadge("Команда не назначена", "danger")
        : "",
      order.needsAttention ? renderAdminBadge("Есть вопрос по CRM", "danger") : "",
    ]
      .filter(Boolean)
      .join("");
    const serviceTypeLabel = formatOrderQuoteServiceType(quoteData.serviceType, order.serviceLabel);
    const frequencyLabel = formatOrderQuoteFrequency(quoteData.frequency || quoteData.requestedFrequency, order.frequencyLabel);
    const requestedSlotLabel = formatOrderQuoteRequestedSlot(
      quoteData.formattedDateTime,
      quoteData.selectedDate || order.selectedDate,
      quoteData.selectedTime || order.selectedTime
    );
    const consentLabel = formatOrderQuoteBoolean(quoteData.consent);
    const roomsLabel = formatOrderQuoteText(quoteData.rooms, "Не указано", 32);
    const bathroomsLabel = formatOrderQuoteText(quoteData.bathrooms, "Не указано", 32);
    const squareFootageLabel = formatOrderQuoteSquareFootage(quoteData.squareMeters);
    const petsLabel = formatOrderQuotePetsLabel(quoteData.hasPets);
    const basementLabel = formatOrderQuoteBoolean(quoteData.basementCleaning);
    const addressLine2Label = formatOrderQuoteText(quoteData.addressLine2, "Не указано", 200);
    const cityLabel = formatOrderQuoteText(quoteData.city, "Не указано", 120);
    const stateLabel = formatOrderQuoteText(quoteData.state, "Не указано", 32);
    const zipLabel = formatOrderQuoteText(quoteData.zipCode, "Не указано", 32);
    const customerCommentMarkup = formatOrderQuoteMultiline(quoteData.additionalDetails);
    const visitCardMarkup = `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">Что запросил клиент</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField("Тип уборки", serviceTypeLabel)}
        ${renderOrderQuoteField("Повторяемость", frequencyLabel)}
        ${renderOrderQuoteField("Initial Cleaning", quoteData.initialCleaning ? "Yes" : "No")}
        ${renderOrderQuoteField("Запрошенный слот", requestedSlotLabel, { wide: true })}
        ${renderOrderQuoteField("Согласие", consentLabel)}
      </div>
    </article>`;
    const homeCardMarkup = `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">Дом и условия</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField("Спальни", roomsLabel)}
        ${renderOrderQuoteField("Санузлы", bathroomsLabel)}
        ${Object.entries({ office: "Office", sunroom: "Sunroom", familyRoom: "Family room", loft: "Loft" }).map(([key,label]) =>
          renderOrderQuoteField(label, String((quoteData.additionalRooms || {})[key] || 0))).join("")}
        ${renderOrderQuoteField("Размер дома", squareFootageLabel)}
        ${renderOrderQuoteField("Питомцы", petsLabel)}
        ${renderOrderQuoteField("Basement cleaning", basementLabel)}
      </div>
    </article>`;
    const servicesCardMarkup = `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">Дополнительные услуги</h4>
      </div>
      <div class="admin-order-quote-fields admin-order-quote-fields-services">
        ${renderOrderQuoteField(
          "Выбранные add-ons",
          addonSummary.length > 0 ? addonSummary.join(", ") : "Не выбраны",
          { wide: true }
        )}
        <div class="admin-order-quote-fields">
          ${buildAddonDetailFields(quoteData, ORDER_QUOTE_QUANTITY_LABELS, getOrderQuoteQuantityValue)
            .map(([label,value]) => renderOrderQuoteField(label, value)).join("")}
        </div>
      </div>
    </article>`;
    const addressFields = [
      quoteAddressLabel !== "Не указан" && quoteAddressLabel !== quoteFullAddressLabel
        ? renderOrderQuoteField("Короткий адрес", quoteAddressLabel, { wide: true })
        : "",
      renderOrderQuoteField("Apt / suite", addressLine2Label),
      renderOrderQuoteField("Город", cityLabel),
      renderOrderQuoteField("Штат", stateLabel),
      renderOrderQuoteField("ZIP", zipLabel),
    ]
      .filter(Boolean)
      .join("");
    const addressCardMarkup = `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">Адрес из формы</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${addressFields}
      </div>
    </article>`;
    const customerCommentCardMarkup = `<article class="admin-order-quote-card admin-order-quote-card-wide">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">Комментарий клиента</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField("Комментарий клиента", customerCommentMarkup, { raw: true, wide: true })}
      </div>
    </article>`;
    const quoteCards = [
      visitCardMarkup,
      homeCardMarkup,
      servicesCardMarkup,
      addressCardMarkup,
      customerCommentCardMarkup,
    ].join("");
    const quoteServiceTypeInputValue = normalizeQuoteServiceTypeValue(
      quoteData.serviceType || order.serviceType,
      "standard"
    );
    const quoteFrequencyInputValue = normalizeQuoteFrequencyValue(quoteData.frequency || order.frequency, "");
    const quoteSelectedDateInputValue = normalizeString(quoteData.selectedDate || order.selectedDate, 32);
    const quoteSelectedTimeInputValue = normalizeString(quoteData.selectedTime || order.selectedTime, 32);
    const quoteConsentInputValue = normalizeQuoteBooleanInputValue(quoteData.consent);
    const quotePetsInputValue = normalizeQuotePetsInputValue(quoteData.hasPets);
    const quoteBasementInputValue = normalizeQuoteBooleanInputValue(quoteData.basementCleaning);
    const quoteSelectedServiceKeys = getQuoteSelectedServiceKeys(quoteData);
    const quoteServiceCheckboxes = Object.entries(
      ORDER_QUOTE_SERVICE_LABELS && typeof ORDER_QUOTE_SERVICE_LABELS === "object"
        ? ORDER_QUOTE_SERVICE_LABELS
        : {}
    )
      .map(([serviceKey, serviceLabel]) => `<label class="admin-checkbox">
        <input
          type="checkbox"
          name="quoteServices"
          value="${escapeHtmlAttribute(serviceKey)}"
          ${quoteSelectedServiceKeys.has(serviceKey) ? "checked" : ""}
        >
        <span><strong>${escapeHtml(serviceLabel)}</strong></span>
      </label>`)
      .join("");
    const quoteEditorMarkup = `<section
      class="admin-order-quote-edit-panel"
      id="${escapeHtmlAttribute(quoteEditPanelId)}"
      data-admin-toggle-panel
      hidden
    >
      <form
        class="admin-form-grid admin-order-quote-edit-form"
        id="${escapeHtmlAttribute(quoteEditFormId)}"
        method="post"
        action="${ADMIN_ORDERS_PATH}"
        data-admin-save-confirm="true"
        ${isRecurringOrder ? `data-admin-recurring-comment-confirm="true"` : ""}
        ${reminderConfirmAttributes}
        data-admin-reminder-fields="quoteServiceType,quoteSelectedDate,quoteSelectedTime,quoteFullAddress,quoteAddress,quoteAddressLine2,quoteCity,quoteState,quoteZipCode"
      >
        <input type="hidden" name="action" value="update-order-quote-fields">
        <p class="admin-order-quote-price-preview" aria-live="polite">Цена по калькулятору: <output data-quote-price-preview>$${escapeHtml(String(order.totalPrice || 0))}</output></p>
        <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
        <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(detailReturnTo)}">
        ${isRecurringOrder
          ? `<input type="hidden" name="recurringEditScope" value="current" data-admin-recurring-edit-scope-mirror>`
          : ""}
        <div class="admin-order-quote-grid admin-order-quote-edit-grid">
          <article class="admin-order-quote-card">
            <div class="admin-subsection-head">
              <h4 class="admin-subsection-title">Что запросил клиент</h4>
            </div>
            <div class="admin-form-grid admin-form-grid-two admin-order-quote-edit-fields">
              <label class="admin-label">
                Тип уборки
                <select class="admin-input" name="quoteServiceType">
                  ${renderAdminSelectOptions(ORDER_QUOTE_SERVICE_TYPE_OPTIONS, quoteServiceTypeInputValue)}
                </select>
              </label>
              <label class="admin-label">
                Повторяемость
                <select class="admin-input" name="quoteFrequency">
                  ${renderAdminSelectOptions(ORDER_QUOTE_FREQUENCY_OPTIONS, quoteFrequencyInputValue, "Not set")}
                </select>
              </label>
              ${renderAdminPickerField({
                pickerType: "date",
                fieldId: `${quoteEditFormId}-selected-date`,
                label: "Запрошенная дата",
                name: "quoteSelectedDate",
                displayValue: formatAdminOrderDateInputValue(quoteSelectedDateInputValue),
                nativeValue: quoteSelectedDateInputValue,
                placeholder: "04/15/2026",
                pickerLabel: "Выбрать запрошенную дату",
              })}
              ${renderAdminPickerField({
                pickerType: "time",
                fieldId: `${quoteEditFormId}-selected-time`,
                label: "Запрошенное время",
                name: "quoteSelectedTime",
                displayValue: formatAdminOrderTimeInputValue(quoteSelectedTimeInputValue),
                nativeValue: quoteSelectedTimeInputValue,
                placeholder: "1:30 PM",
                pickerLabel: "Выбрать запрошенное время",
              })}
              <label class="admin-label">
                Согласие
                <select class="admin-input" name="quoteConsent">
                  ${renderAdminSelectOptions(ORDER_QUOTE_BOOLEAN_OPTIONS, quoteConsentInputValue, "Не указано")}
                </select>
              </label>
            </div>
          </article>
          <article class="admin-order-quote-card">
            <div class="admin-subsection-head">
              <h4 class="admin-subsection-title">Дом и условия</h4>
            </div>
            <div class="admin-form-grid admin-form-grid-two admin-order-quote-edit-fields">
              <label class="admin-label">
                Спальни
                <input class="admin-input" type="text" name="quoteRooms" value="${escapeHtmlAttribute(normalizeString(quoteData.rooms, 32))}" placeholder="3">
              </label>
              <label class="admin-label">
                Санузлы
                <input class="admin-input" type="text" name="quoteBathrooms" value="${escapeHtmlAttribute(normalizeString(quoteData.bathrooms, 32))}" placeholder="2">
              </label>
              ${Object.entries({office: "Office", sunroom: "Sunroom", familyRoom: "Family room", loft: "Loft"}).map(([key,label]) => `<label class="admin-label">${label}<input class="admin-input" type="number" min="0" max="20" step="1" name="quote${key.charAt(0).toUpperCase()+key.slice(1)}" value="${Number((quoteData.additionalRooms || {})[key]) || 0}"></label>`).join("")}
              <label class="admin-label">
                Размер дома
                <input class="admin-input" type="text" name="quoteSquareMeters" value="${escapeHtmlAttribute(normalizeString(quoteData.squareMeters, 32))}" placeholder="1600">
              </label>
              <label class="admin-label">
                Питомцы
                <select class="admin-input" name="quoteHasPets">
                  ${renderAdminSelectOptions(ORDER_QUOTE_PET_OPTIONS, quotePetsInputValue, "Не указано")}
                </select>
              </label>
              <label class="admin-label">
                Basement cleaning
                <select class="admin-input" name="quoteBasementCleaning">
                  ${renderAdminSelectOptions(ORDER_QUOTE_BOOLEAN_OPTIONS, quoteBasementInputValue, "Не указано")}
                </select>
              </label>
            </div>
          </article>
          <article class="admin-order-quote-card">
            <div class="admin-subsection-head">
              <h4 class="admin-subsection-title">Дополнительные услуги</h4>
            </div>
            <div class="admin-form-grid admin-order-quote-edit-fields">
              <div class="admin-label">
                <span>Выбранные add-ons</span>
                <div class="admin-checkbox-grid admin-order-quote-service-checkboxes">
                  ${quoteServiceCheckboxes || `<p class="admin-order-multiselect-empty">Add-ons не настроены.</p>`}
                </div>
              </div>
              <div class="admin-form-grid admin-form-grid-three">
                ${Object.entries(ORDER_QUOTE_QUANTITY_LABELS).filter(([key]) => !["interiorWindowsCleaning", "blindsCleaning", "bedLinenChange"].includes(key)).map(([key,label]) => `<label class="admin-label">${escapeHtml(label)}<input class="admin-input" type="number" min="0" max="200" step="1" name="quote${key.charAt(0).toUpperCase()+key.slice(1)}" value="${escapeHtmlAttribute(getQuoteQuantityInputValue(quoteData,key))}"></label>`).join("")}
                ${[["RefrigeratorCondition","Холодильник внутри","refrigeratorCondition"],["CabinetsCondition","Шкафы внутри","cabinetsCondition"]].map(([name,label,key]) => `<label class="admin-label">${label}<select class="admin-input" name="quote${name}"><option value="emptied">Освобождён ($45)</option><option value="notEmptied"${quoteData[key] === "notEmptied" ? " selected" : ""}>Не освобождён ($90)</option></select></label>`).join("")}
                <label class="admin-label">
                  ${escapeHtml(ORDER_QUOTE_QUANTITY_LABELS.interiorWindowsCleaning)}
                  <input class="admin-input" type="number" min="0" step="1" name="quoteInteriorWindowsCleaning" value="${escapeHtmlAttribute(getQuoteQuantityInputValue(quoteData, "interiorWindowsCleaning"))}" inputmode="numeric">
                </label>
                <label class="admin-label">
                  ${escapeHtml(ORDER_QUOTE_QUANTITY_LABELS.blindsCleaning)}
                  <input class="admin-input" type="number" min="0" step="1" name="quoteBlindsCleaning" value="${escapeHtmlAttribute(getQuoteQuantityInputValue(quoteData, "blindsCleaning"))}" inputmode="numeric">
                </label>
                <label class="admin-label">
                  ${escapeHtml(ORDER_QUOTE_QUANTITY_LABELS.bedLinenChange)}
                  <input class="admin-input" type="number" min="0" step="1" name="quoteBedLinenChange" value="${escapeHtmlAttribute(getQuoteQuantityInputValue(quoteData, "bedLinenChange"))}" inputmode="numeric">
                </label>
              </div>
            </div>
          </article>
          <article class="admin-order-quote-card">
            <div class="admin-subsection-head">
              <h4 class="admin-subsection-title">Адрес из формы</h4>
            </div>
            <div class="admin-form-grid admin-form-grid-two admin-order-quote-edit-fields">
              <label class="admin-label admin-order-quote-edit-wide">
                Полный адрес
                <input class="admin-input" type="text" name="quoteFullAddress" value="${escapeHtmlAttribute(normalizeString(quoteData.fullAddress || order.fullAddress, 500))}" placeholder="215 North Elm Street, Naperville, IL 60563">
              </label>
              <label class="admin-label admin-order-quote-edit-wide">
                Короткий адрес
                <input class="admin-input" type="text" name="quoteAddress" value="${escapeHtmlAttribute(normalizeString(quoteData.address, 500))}" placeholder="215 North Elm Street">
              </label>
              <label class="admin-label">
                Apt / suite
                <input class="admin-input" type="text" name="quoteAddressLine2" value="${escapeHtmlAttribute(normalizeString(quoteData.addressLine2, 200))}" placeholder="Apt 4B">
              </label>
              <label class="admin-label">
                Город
                <input class="admin-input" type="text" name="quoteCity" value="${escapeHtmlAttribute(normalizeString(quoteData.city, 120))}" placeholder="Naperville">
              </label>
              <label class="admin-label">
                Штат
                <input class="admin-input" type="text" name="quoteState" value="${escapeHtmlAttribute(normalizeString(quoteData.state, 32))}" placeholder="IL">
              </label>
              <label class="admin-label">
                ZIP
                <input class="admin-input" type="text" name="quoteZipCode" value="${escapeHtmlAttribute(normalizeString(quoteData.zipCode, 32))}" placeholder="60563">
              </label>
            </div>
          </article>
          <article class="admin-order-quote-card admin-order-quote-card-wide">
            <div class="admin-subsection-head">
              <h4 class="admin-subsection-title">Комментарий клиента</h4>
            </div>
            <label class="admin-label admin-order-quote-edit-wide">
              Комментарий клиента
              <textarea class="admin-input" name="quoteAdditionalDetails" rows="5" placeholder="Комментарий клиента, пожелания или важные детали">${escapeHtml(normalizeString(quoteData.additionalDetails, 4000))}</textarea>
            </label>
          </article>
        </div>
        <div class="admin-inline-actions admin-order-quote-edit-actions">
          <button class="admin-button" type="submit">Сохранить поля формы</button>
          <button
            class="admin-button admin-button-secondary"
            type="button"
            data-admin-toggle-target="${escapeHtmlAttribute(quoteEditPanelId)}"
            data-admin-toggle-label-open="Отмена"
            data-admin-toggle-label-closed="Отмена"
            aria-controls="${escapeHtmlAttribute(quoteEditPanelId)}"
            aria-expanded="true"
          >Отмена</button>
        </div>
      </form>
    </section>`;
    const completionUpdatedAtLabel = completionData.updatedAt ? formatAdminDateTime(completionData.updatedAt) : "";
    const hasCleanerBeforePhotos = completionData.beforePhotos.length > 0;
    const hasCleanerAfterPhotos = completionData.afterPhotos.length > 0;
    const cleanerComments = Array.isArray(completionData.cleanerComments)
      ? completionData.cleanerComments
      : [];
    const hasCleanerComment = Boolean(completionData.cleanerComment) || cleanerComments.length > 0;
    const hasCleanerReport = hasCleanerBeforePhotos || hasCleanerAfterPhotos || hasCleanerComment;
    const cleanerMediaGalleries = [
      hasCleanerBeforePhotos
        ? renderOrderMediaGallery("Фото до", "", order.id, completionData.beforePhotos, "before")
        : "",
      hasCleanerAfterPhotos
        ? renderOrderMediaGallery("Фото после", "", order.id, completionData.afterPhotos, "after")
        : "",
    ]
      .filter(Boolean)
      .join("");
    const cleanerReportSection = hasCleanerReport
      ? `<section class="admin-order-section-card admin-order-cleaner-section">
        <div class="admin-subsection-head">
          <div>
            <h3 class="admin-subsection-title">Отчёт клинера</h3>
            <p class="admin-order-detail-copy">Готовый отчёт появляется после того, как клинер загрузил фото или оставил комментарий.</p>
          </div>
          <span
            class="admin-action-hint${completionUpdatedAtLabel ? "" : " admin-action-hint-hidden"}"
            data-admin-order-completion-updated-at
          >${completionUpdatedAtLabel ? `Обновлено ${escapeHtml(completionUpdatedAtLabel)}` : ""}</span>
        </div>
        <div class="admin-order-media-stack">
          ${cleanerMediaGalleries ? `<div class="admin-order-media-layout">${cleanerMediaGalleries}</div>` : ""}
          ${hasCleanerComment
            ? `<article class="admin-order-quote-card admin-order-quote-card-wide admin-order-cleaner-comment-view">
              <div class="admin-subsection-head">
                <h4 class="admin-subsection-title">Комментарии клинера</h4>
              </div>
              ${renderCleanerCommentLog(cleanerComments, completionData.cleanerComment)}
            </article>`
            : ""}
        </div>
      </section>`
      : "";
    const amountHighlightCardMarkup = renderOrderSummaryCard(
      "Сумма",
      formatCurrencyAmount(order.totalPrice),
      {
        actions: `<div class="admin-order-summary-card-actions">
          <button
            class="admin-icon-button admin-edit-button"
            type="button"
            aria-label="Изменить сумму"
            title="Изменить сумму"
            data-admin-order-amount-open="${escapeHtmlAttribute(amountEditPanelId)}"
            data-admin-order-amount-edit-trigger="${escapeHtmlAttribute(amountEditPanelId)}"
            ${autoOpenAmountEditor ? "hidden" : ""}
          >
            ${renderAdminEditIcon("Изменить сумму")}
          </button>
          <button
            class="admin-icon-button admin-confirm-button"
            type="submit"
            form="${escapeHtmlAttribute(amountFormId)}"
            aria-label="Сохранить сумму"
            title="Сохранить сумму"
            data-admin-order-amount-action-for="${escapeHtmlAttribute(amountEditPanelId)}"
            ${autoOpenAmountEditor ? "" : "hidden"}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M9.55 17.2 4.8 12.45a.75.75 0 1 1 1.06-1.06l3.69 3.69 8.59-8.58a.75.75 0 1 1 1.06 1.06l-9.12 9.11a.75.75 0 0 1-1.06 0Z" fill="currentColor"/>
            </svg>
            <span class="admin-sr-only">Сохранить сумму</span>
          </button>
          <button
            class="admin-icon-button admin-close-button"
            type="button"
            aria-label="Отменить редактирование суммы"
            title="Отменить"
            data-admin-order-amount-cancel="${escapeHtmlAttribute(amountEditPanelId)}"
            data-admin-order-amount-action-for="${escapeHtmlAttribute(amountEditPanelId)}"
            ${autoOpenAmountEditor ? "" : "hidden"}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M6.53 5.47a.75.75 0 0 1 1.06 0L12 9.88l4.41-4.41a.75.75 0 1 1 1.06 1.06L13.06 10.94l4.41 4.41a.75.75 0 1 1-1.06 1.06L12 12l-4.41 4.41a.75.75 0 1 1-1.06-1.06l4.41-4.41-4.41-4.41a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
            </svg>
            <span class="admin-sr-only">Отменить редактирование суммы</span>
          </button>
        </div>`,
        editor: `<form
          class="admin-order-highlight-editor"
          id="${escapeHtmlAttribute(amountFormId)}"
          method="post"
          action="${ADMIN_ORDERS_PATH}"
          data-admin-save-confirm="true"
          ${isRecurringOrder ? `data-admin-recurring-edit-confirm="true"` : ""}
          data-admin-order-amount-editor="${escapeHtmlAttribute(amountEditPanelId)}"
          ${autoOpenAmountEditor ? "" : "hidden"}
        >
          <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
          <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(detailReturnTo)}">
          ${isRecurringOrder
            ? `<input type="hidden" name="recurringEditScope" value="current">`
            : ""}
          <label class="admin-label admin-order-highlight-editor-field">
            Изменить сумму
            <input
              class="admin-input"
              type="text"
              name="totalPrice"
              value="${escapeHtmlAttribute(formatAdminOrderPriceInputValue(order.totalPrice))}"
              data-admin-reset-value="${escapeHtmlAttribute(formatAdminOrderPriceInputValue(order.totalPrice))}"
              inputmode="decimal"
              placeholder="180.00"
            >
          </label>
        </form>`,
      }
    );
    const teamHighlightCardMarkup = renderOrderSummaryCard("Команда", assignedSummaryLabel, {
      className: "admin-order-summary-card-team",
      tone: order.isAssigned ? "" : "danger",
      note: order.isAssigned ? "" : "Требуется назначение",
      actions: `<div class="admin-order-summary-card-actions">
        <button
          class="admin-icon-button admin-edit-button"
          type="button"
          aria-label="Изменить команду"
          title="Изменить команду"
          data-admin-order-team-open="${escapeHtmlAttribute(teamEditPanelId)}"
          data-admin-order-team-edit-trigger="${escapeHtmlAttribute(teamEditPanelId)}"
        >
          ${renderAdminEditIcon("Изменить команду")}
        </button>
        <button
          class="admin-icon-button admin-confirm-button"
          type="submit"
          form="${escapeHtmlAttribute(teamFormId)}"
          aria-label="Сохранить команду"
          title="Сохранить команду"
          data-admin-order-team-action-for="${escapeHtmlAttribute(teamEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.55 17.2 4.8 12.45a.75.75 0 1 1 1.06-1.06l3.69 3.69 8.59-8.58a.75.75 0 1 1 1.06 1.06l-9.12 9.11a.75.75 0 0 1-1.06 0Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">Сохранить команду</span>
        </button>
        <button
          class="admin-icon-button admin-close-button"
          type="button"
          aria-label="Отменить редактирование команды"
          title="Отменить"
          data-admin-order-team-cancel="${escapeHtmlAttribute(teamEditPanelId)}"
          data-admin-order-team-action-for="${escapeHtmlAttribute(teamEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6.53 5.47a.75.75 0 0 1 1.06 0L12 9.88l4.41-4.41a.75.75 0 1 1 1.06 1.06L13.06 10.94l4.41 4.41a.75.75 0 1 1-1.06 1.06L12 12l-4.41 4.41a.75.75 0 1 1-1.06-1.06l4.41-4.41-4.41-4.41a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">Отменить редактирование команды</span>
        </button>
      </div>`,
      editor: `<form
        class="admin-order-highlight-editor"
        id="${escapeHtmlAttribute(teamFormId)}"
        method="post"
        action="${ADMIN_ORDERS_PATH}"
        data-admin-save-confirm="true"
        ${isRecurringOrder ? `data-admin-recurring-edit-confirm="true"` : ""}
        data-admin-order-team-editor="${escapeHtmlAttribute(teamEditPanelId)}"
        hidden
      >
        <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
        <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(detailReturnTo)}">
        ${isRecurringOrder
          ? `<input type="hidden" name="recurringEditScope" value="current">`
          : ""}
        <div class="admin-label admin-order-highlight-editor-field">
          <span>Переназначить команду</span>
          ${renderOrderResponsibleSelect(order, { planningItem, staffRecords })}
        </div>
        ${assignedStaffRecords.length > 0
          ? `<div class="admin-form-grid">
              ${assignedStaffRecords.map((record) => `<label class="admin-label">
                Фиксированная зарплата: ${escapeHtml(record.name)}
                <input type="hidden" name="payrollOverrideStaffId" value="${escapeHtmlAttribute(record.id)}">
                <input
                  class="admin-input"
                  type="text"
                  name="payrollOverrideAmount"
                  inputmode="decimal"
                  placeholder="Обычная ставка сотрудника"
                  value="${escapeHtmlAttribute(payrollOverrides[record.id] || "")}"
                >
              </label>`).join("")}
            </div>
            <span class="admin-field-help">Фикс применяется только к указанному сотруднику и только к этой уборке. Пустое поле возвращает обычную ставку.</span>`
          : ""}
      </form>`,
    });
    const paymentHighlightCardTone =
      order.paymentStatus === "paid" ? "" : order.paymentStatus === "partial" ? "" : "danger";
    const paymentHighlightCardMarkup = renderOrderSummaryCard("Оплата", order.paymentStatusLabel, {
      tone: paymentHighlightCardTone,
      note: order.paymentMethod ? order.paymentMethodLabel : "Способ оплаты не выбран",
      actions: `<div class="admin-order-summary-card-actions">
        <button
          class="admin-icon-button admin-edit-button"
          type="button"
          aria-label="Изменить оплату"
          title="Изменить оплату"
          data-admin-order-payment-open="${escapeHtmlAttribute(paymentEditPanelId)}"
          data-admin-order-payment-edit-trigger="${escapeHtmlAttribute(paymentEditPanelId)}"
        >
          ${renderAdminEditIcon("Изменить оплату")}
        </button>
        <button
          class="admin-icon-button admin-confirm-button"
          type="submit"
          form="${escapeHtmlAttribute(paymentFormId)}"
          aria-label="Сохранить оплату"
          title="Сохранить оплату"
          data-admin-order-payment-action-for="${escapeHtmlAttribute(paymentEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.55 17.2 4.8 12.45a.75.75 0 1 1 1.06-1.06l3.69 3.69 8.59-8.58a.75.75 0 1 1 1.06 1.06l-9.12 9.11a.75.75 0 0 1-1.06 0Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">Сохранить оплату</span>
        </button>
        <button
          class="admin-icon-button admin-close-button"
          type="button"
          aria-label="Отменить редактирование оплаты"
          title="Отменить"
          data-admin-order-payment-cancel="${escapeHtmlAttribute(paymentEditPanelId)}"
          data-admin-order-payment-action-for="${escapeHtmlAttribute(paymentEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6.53 5.47a.75.75 0 0 1 1.06 0L12 9.88l4.41-4.41a.75.75 0 1 1 1.06 1.06L13.06 10.94l4.41 4.41a.75.75 0 1 1-1.06 1.06L12 12l-4.41 4.41a.75.75 0 1 1-1.06-1.06l4.41-4.41-4.41-4.41a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">Отменить редактирование оплаты</span>
        </button>
      </div>`,
      editor: `<form
        class="admin-order-highlight-editor"
        id="${escapeHtmlAttribute(paymentFormId)}"
        method="post"
        action="${ADMIN_ORDERS_PATH}"
        data-admin-save-confirm="true"
        data-admin-order-payment-editor="${escapeHtmlAttribute(paymentEditPanelId)}"
        hidden
      >
        <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
        <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(detailReturnTo)}">
        <div class="admin-order-control-fields">
          <label class="admin-label admin-order-control-field">
            Статус оплаты
            <select class="admin-input" name="paymentStatus">
              <option value="unpaid"${order.paymentStatus === "unpaid" ? " selected" : ""}>Unpaid</option>
              <option value="partial"${order.paymentStatus === "partial" ? " selected" : ""}>Partial</option>
              <option value="paid"${order.paymentStatus === "paid" ? " selected" : ""}>Paid</option>
            </select>
          </label>
          <label class="admin-label admin-order-control-field">
            Способ оплаты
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
        </div>
      </form>`,
    });
    const scheduleHighlightCardMarkup = renderOrderSummaryCard("Дата и время", scheduleLabel, {
      className: "admin-order-summary-card-schedule",
      note: order.hasSchedule ? "Визит уже назначен" : "Нужно выбрать окно уборки",
      tone: order.hasSchedule ? "default" : "danger",
      actions: `<div class="admin-order-summary-card-actions">
        <button
          class="admin-icon-button admin-edit-button"
          type="button"
          aria-label="Редактировать дату и время визита"
          title="Редактировать дату и время визита"
          data-admin-order-schedule-open="${escapeHtmlAttribute(scheduleEditPanelId)}"
          data-admin-order-schedule-edit-trigger="${escapeHtmlAttribute(scheduleEditPanelId)}"
        >
          ${renderAdminEditIcon("Редактировать дату и время визита")}
        </button>
        <button
          class="admin-icon-button admin-confirm-button"
          type="submit"
          form="${escapeHtmlAttribute(scheduleFormId)}"
          aria-label="Сохранить дату и время визита"
          title="Сохранить дату и время"
          data-admin-order-schedule-action-for="${escapeHtmlAttribute(scheduleEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.55 17.2 4.8 12.45a.75.75 0 1 1 1.06-1.06l3.69 3.69 8.59-8.58a.75.75 0 1 1 1.06 1.06l-9.12 9.11a.75.75 0 0 1-1.06 0Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">Сохранить дату и время визита</span>
        </button>
        <button
          class="admin-icon-button admin-close-button"
          type="button"
          aria-label="Отменить редактирование даты и времени визита"
          title="Отменить"
          data-admin-order-schedule-cancel="${escapeHtmlAttribute(scheduleEditPanelId)}"
          data-admin-order-schedule-action-for="${escapeHtmlAttribute(scheduleEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6.53 5.47a.75.75 0 0 1 1.06 0L12 9.88l4.41-4.41a.75.75 0 1 1 1.06 1.06L13.06 10.94l4.41 4.41a.75.75 0 1 1-1.06 1.06L12 12l-4.41 4.41a.75.75 0 1 1-1.06-1.06l4.41-4.41-4.41-4.41a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">Отменить редактирование даты и времени визита</span>
        </button>
      </div>`,
      editor: `<form
        class="admin-order-highlight-editor"
        id="${escapeHtmlAttribute(scheduleFormId)}"
        method="post"
        action="${ADMIN_ORDERS_PATH}"
        data-admin-save-confirm="true"
        ${isRecurringOrder ? `data-admin-recurring-edit-confirm="true"` : ""}
        ${reminderConfirmAttributes}
        data-admin-reminder-fields="selectedDate,selectedTime"
        data-admin-order-schedule-editor="${escapeHtmlAttribute(scheduleEditPanelId)}"
        hidden
      >
        <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
        <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(detailReturnTo)}">
        ${isRecurringOrder ? `<input type="hidden" name="recurringEditScope" value="current">
          <input type="hidden" name="expectedScheduleDate" value="${escapeHtmlAttribute(order.selectedDate)}">
          <input type="hidden" name="expectedScheduleTime" value="${escapeHtmlAttribute(order.selectedTime)}">` : ""}
        <div class="admin-form-grid admin-form-grid-two admin-order-schedule-editor-fields">
          ${renderAdminPickerField({
            pickerType: "date",
            fieldId: `${scheduleFormId}-selected-date`,
            label: "Дата визита",
            className: "admin-order-highlight-editor-field",
            name: "selectedDate",
            displayValue: formatAdminOrderDateInputValue(order.selectedDate),
            nativeValue: order.selectedDate,
            placeholder: "04/15/2026",
            pickerLabel: "Выбрать дату визита",
          })}
          ${renderAdminPickerField({
            pickerType: "time",
            fieldId: `${scheduleFormId}-selected-time`,
            label: "Время визита",
            className: "admin-order-highlight-editor-field",
            name: "selectedTime",
            displayValue: formatAdminOrderTimeInputValue(order.selectedTime),
            nativeValue: order.selectedTime,
            placeholder: "1:30 PM",
            pickerLabel: "Выбрать время визита",
          })}
        </div>
      </form>`,
    });

    const markup = `<dialog class="admin-dialog admin-dialog-wide admin-dialog-orders" id="${escapeHtmlAttribute(dialogId)}"${autoOpenAttr}${closeHref ? ` data-admin-dialog-return-url="${escapeHtmlAttribute(closeHref)}"` : ""} data-admin-dialog-dirty-confirm="true" data-admin-dialog-dirty-message="В заказе есть несохранённые изменения. Закрыть окно и потерять их?" aria-labelledby="${escapeHtmlAttribute(`${dialogId}-title`)}">
      <div class="admin-dialog-panel admin-order-dialog-panel">
        <div class="admin-dialog-head admin-dialog-hero">
          <div class="admin-dialog-hero-main">
            <span class="admin-client-avatar admin-client-avatar-large ${escapeHtmlAttribute(getAdminClientAvatarToneClass(titleLabel))}">${escapeHtml(getAdminClientAvatarInitials(titleLabel))}</span>
            <div class="admin-dialog-copy-block admin-dialog-hero-copy">
              <p class="admin-card-eyebrow">Заказ</p>
              <div class="admin-dialog-hero-title-block">
                <div class="admin-dialog-hero-title-row">
                  <h2 class="admin-dialog-title" id="${escapeHtmlAttribute(`${dialogId}-title`)}">${escapeHtml(titleLabel)}</h2>
                  <span class="admin-dialog-hero-title-status">${orderStatusBadgeMarkup}</span>
                </div>
                <p class="admin-dialog-hero-detail">${escapeHtml(contactLabel)}</p>
                <p class="admin-dialog-hero-detail admin-client-dialog-address">${escapeHtml(orderHeaderAddress)}</p>
              </div>
            </div>
          </div>
          <div class="admin-inline-actions admin-dialog-head-actions admin-dialog-hero-actions">
            ${clientProfileHref ? `<a class="admin-link-button admin-button-secondary" href="${escapeHtmlAttribute(clientProfileHref)}">Открыть клиента</a>` : ""}
            ${renderAdminDialogCloseButton(dialogId)}
          </div>
        </div>
        <div class="admin-order-dialog-layout">
          <div class="admin-order-dialog-main">
            <section class="admin-client-summary-panel admin-order-summary-panel">
              <div class="admin-order-summary-head">
                <div class="admin-order-summary-copy-block">
                  <div class="admin-inline-badge-row admin-order-summary-strip">${summaryStripBadges}</div>
                </div>
              </div>
              <div class="admin-client-metric-grid admin-client-metric-grid-dialog admin-order-summary-grid">
                ${amountHighlightCardMarkup}
                ${scheduleHighlightCardMarkup}
                ${teamHighlightCardMarkup}
                ${paymentHighlightCardMarkup}
                ${renderOrderSummaryCard("Создан", createdLabel, {
                  note: "Дата создания заказа",
                  compact: true,
                })}
              </div>
            </section>
            ${renderAdminGhlSmsComposer({
              req: options.req,
              actionPath: ADMIN_ORDERS_PATH,
              targetType: "order",
              targetRef: order.id,
              targetFieldName: "entryId",
              targetFieldValue: order.id,
              returnTo: detailReturnTo,
              phone: order.customerPhone,
              contactId: order && order.entry ? order.entry.contactId : "",
              historyEntries: options.deferSmsHistory
                ? []
                : getEntryCustomerSmsHistoryEntries(order && order.entry ? order.entry : {}),
              leadConnectorConfigured: Boolean(options.leadConnectorConfigured),
              canEdit: options.canEdit,
              noticePrefix: "order",
              title: "SMS по заказу",
              description: "Быстрая отправка сообщения клиенту по этому заказу через Go High Level.",
            })}
            <section class="admin-order-section-card admin-order-quote-section">
              <div class="admin-subsection-head admin-order-quote-section-head">
                <h3 class="admin-subsection-title">Поля из формы клиента</h3>
                <div class="admin-order-summary-card-actions">
                  ${renderAdminToggleIconButton("Редактировать поля формы клиента", quoteEditPanelId, {
                    openLabel: "Скрыть редактирование полей формы",
                    closedLabel: "Редактировать поля формы клиента",
                  })}
                </div>
              </div>
              ${quoteEditorMarkup}
              <div class="admin-order-quote-grid">
                ${quoteCards}
              </div>
            </section>
            ${cleanerReportSection}
          </div>
          <aside class="admin-order-dialog-side">
            <section class="admin-order-section-card admin-order-side-card">
              <div class="admin-subsection-head">
                <h3 class="admin-subsection-title">Управление заказом</h3>
              </div>
              <form class="admin-form-grid admin-order-control-form" id="${escapeHtmlAttribute(editFormId)}" method="post" action="${ADMIN_ORDERS_PATH}" data-admin-save-confirm="true" data-admin-completion-status="${escapeHtmlAttribute(order.orderStatus)}" data-admin-completion-payment="${escapeHtmlAttribute(order.paymentStatus)}" ${reminderConfirmAttributes} data-admin-reminder-fields="selectedDate,selectedTime">
                <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(dialogReturnTo)}">
                <input type="hidden" name="expectedScheduleDate" value="${escapeHtmlAttribute(order.selectedDate)}">
                <input type="hidden" name="expectedScheduleTime" value="${escapeHtmlAttribute(order.selectedTime)}">
                <div class="admin-order-control-fields">
                  <label class="admin-label admin-order-control-field">
                    Статус заказа
                    <select class="admin-input" name="orderStatus" data-admin-order-status-select>
                      <option value="new"${order.orderStatus === "new" ? " selected" : ""}>Новые</option>
                      <option value="scheduled"${order.orderStatus === "scheduled" ? " selected" : ""}>Запланировано</option>
                      <option value="en-route"${order.orderStatus === "en-route" ? " selected" : ""}>В пути</option>
                      <option value="rescheduled"${order.orderStatus === "rescheduled" ? " selected" : ""}>Перенесено</option>
                      <option value="cleaning-started"${order.orderStatus === "cleaning-started" ? " selected" : ""}>Начать уборку</option>
                      <option value="checklist"${order.orderStatus === "checklist" ? " selected" : ""}>Чеклист</option>
                      <option value="photos"${order.orderStatus === "photos" ? " selected" : ""}>Фото</option>
                      <option value="cleaning-complete"${order.orderStatus === "cleaning-complete" ? " selected" : ""}>Уборка завершена</option>
                      <option value="invoice-sent"${order.orderStatus === "invoice-sent" ? " selected" : ""}>Инвойс отправлен</option>
                      <option value="paid"${order.orderStatus === "paid" ? " selected" : ""}>Оплачено</option>
                      <option value="awaiting-review"${order.orderStatus === "awaiting-review" ? " selected" : ""}>Ждем отзыв</option>
                      <option value="completed"${order.orderStatus === "completed" ? " selected" : ""}>Завершено</option>
                      <option value="canceled"${order.orderStatus === "canceled" ? " selected" : ""}>Отменено</option>
                    </select>
                  </label>
                  ${isRecurringOrder
                    ? `<label
                        class="admin-label admin-order-control-field"
                        data-admin-order-cancel-scope
                        ${order.orderStatus === "canceled" ? "" : "hidden"}
                      >
                        Какие визиты отменить
                        <select class="admin-input" name="cancelScope">
                          <option value="current">Только этот визит</option>
                          <option value="future">Этот и все последующие</option>
                        </select>
                      </label>`
                    : ""}
                  ${isRecurringOrder
                    ? `<label class="admin-label admin-order-control-field">
                        Применить изменения
                        <select class="admin-input" name="recurringEditScope" data-admin-recurring-edit-scope>
                          <option value="current">Только к этому визиту</option>
                          <option value="future">К этому и всем следующим</option>
                        </select>
                      </label>`
                    : ""}
                  ${renderAdminPickerField({
                    pickerType: "date",
                    fieldId: `${editFormId}-selected-date`,
                    label: "Дата уборки",
                    className: "admin-order-control-field",
                    name: "selectedDate",
                    displayValue: formatAdminOrderDateInputValue(order.selectedDate),
                    nativeValue: order.selectedDate,
                    placeholder: "04/15/2026",
                    pickerLabel: "Выбрать дату уборки",
                  })}
                  ${renderAdminPickerField({
                    pickerType: "time",
                    fieldId: `${editFormId}-selected-time`,
                    label: "Время уборки",
                    className: "admin-order-control-field",
                    name: "selectedTime",
                    displayValue: formatAdminOrderTimeInputValue(order.selectedTime),
                    nativeValue: order.selectedTime,
                    placeholder: "1:30 PM",
                    pickerLabel: "Выбрать время уборки",
                  })}
                  ${renderOrderServiceDurationInputs({
                    fieldPrefix: editFormId,
                    serviceDurationMinutes: order.serviceDurationMinutes,
                    serviceDurationLabel: order.serviceDurationLabel,
                  })}
                  <label class="admin-label admin-order-control-field">
                    Повторяемость
                    <select class="admin-input" name="frequency">
                      <option value=""${!order.frequency ? " selected" : ""}>Not set</option>
                      <option value="weekly"${order.frequency === "weekly" ? " selected" : ""}>Weekly</option>
                      <option value="biweekly"${order.frequency === "biweekly" ? " selected" : ""}>Bi-weekly</option>
                      <option value="every3weeks"${order.frequency === "every3weeks" ? " selected" : ""}>Every 3 weeks</option>
                      <option value="monthly"${order.frequency === "monthly" ? " selected" : ""}>Monthly</option>
                    </select>
                  </label>
                </div>
              </form>
              <div class="admin-order-action-row">
                <button
                  class="admin-button admin-order-primary-action"
                  type="submit"
                  form="${escapeHtmlAttribute(editFormId)}"
                  data-admin-order-primary-save
                  data-admin-order-quote-form="${escapeHtmlAttribute(quoteEditFormId)}"
                  data-admin-order-detail-return-to="${escapeHtmlAttribute(detailReturnTo)}"
                  data-admin-order-list-return-to="${escapeHtmlAttribute(dialogReturnTo)}"
                >Сохранить заказ</button>
                ${canScheduleNextOrder
                  ? `<button
                      class="admin-button admin-button-secondary"
                      type="submit"
                      form="${escapeHtmlAttribute(editFormId)}"
                      name="action"
                      value="schedule-next-order"
                    >Запланировать следующий визит</button>`
                  : order.recurringNextEntryId
                    ? renderAdminBadge("Следующий визит уже создан", "outline")
                    : ""}
                ${canSendReviewRequest
                  ? `<form class="admin-inline-actions admin-order-review-request-form" method="post" action="${ADMIN_ORDERS_PATH}">
                      <input type="hidden" name="action" value="send-review-request">
                      <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(dialogReturnTo)}">
                      <button class="admin-button admin-button-secondary" type="submit">Попросить отзыв</button>
                    </form>`
                  : ""}
                ${canRestoreRecurringSeries
                  ? `<form class="admin-inline-actions" method="post" action="${ADMIN_ORDERS_PATH}">
                      <input type="hidden" name="action" value="restore-recurring-series">
                      <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(detailReturnTo)}">
                      <button class="admin-button admin-button-secondary" type="submit">Восстановить эту и последующие уборки</button>
                    </form>`
                  : ""}
                ${renderAdminDialogCloseButton(dialogId)}
                ${canDelete
                  ? `<form class="admin-inline-actions admin-order-delete-form" method="post" action="${ADMIN_ORDERS_PATH}">
                      <input type="hidden" name="action" value="delete-order">
                      <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(dialogReturnTo)}">
                      ${renderAdminDeleteIconButton(
                        "В корзину",
                        "Переместить заказ в корзину? Клиент останется в списке."
                      )}
                    </form>`
                  : ""}
              </div>
            </section>
            ${renderOrderPolicyAcceptancePanel(order, { canEdit: options.canEdit, returnTo: detailReturnTo, editFormId })}
          </aside>
        </div>
        ${renderLeadAttribution(order.entry, escapeHtml)}
      </div>
    </dialog>`;
    return !canEdit && options.canUpdateOrderOperations
      ? limitOrderDialog(markup, renderOrderOperationsPanel(order, detailReturnTo, staffRecords, parseOrderAssignedStaffNames(assignedLabel), escapeHtmlAttribute, quoteData))
      : markup;
  }

  return {
    renderOrderManagementDialog,
    renderOrderSummaryCard,
  };
}

module.exports = {
  createOrderManagementDialogBuilders,
};
