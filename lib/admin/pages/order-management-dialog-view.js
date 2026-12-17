"use strict";
const { getAdminLanguage, t } = require("../interface-language");
const { formatOrderScheduleDisplay, getOrderCustomerDisplayName, getOrderStatusLabel } = require("./orders-ui-primitives");
const { renderLeadAttribution } = require("./lead-attribution-ui");
const { buildAddonSummary, buildAddonDetailFields, withoutServicePrice } = require("../../quote-service-display");
const { renderOrderOperationsPanel, limitOrderDialog } = require("./order-operations-panel");

const QUANTITY_LABELS_EN = Object.freeze({
  interiorWindowsCleaning: "Interior windows without tracks",
  interiorWindowsWithTracks: "Interior windows with tracks ($8)",
  slidingDoorInterior: "Inside sliding glass doors with tracks ($12)",
  slidingDoorBothSides: "Both sides of sliding glass doors with tracks ($20)",
});
const ADDON_DETAIL_EN = Object.freeze({
  "Холодильник внутри": "Inside refrigerator",
  "Духовка внутри": "Inside oven",
  "Вытяжка": "Range hood",
  "Шкафы внутри": "Inside cabinets",
  "Не заказано": "Not requested",
  "Убрать внутри; вещи/продукты не убраны": "Clean inside; contents not removed",
  "Убрать внутри; освобождены": "Clean inside; emptied",
  "Убрать внутри; состояние не указано": "Clean inside; condition not specified",
  "Убрать внутри": "Clean inside",
  "Убрать": "Clean",
});

function buildOrderAddonSummary(quoteData, selectedServices, quantityLabels) {
  if (getAdminLanguage() !== "en") return buildAddonSummary(quoteData, selectedServices, quantityLabels);
  const items = selectedServices.map(withoutServicePrice).filter(Boolean);
  for (const [key, label] of Object.entries(quantityLabels)) {
    const quantity = Number((quoteData.quantityServices || {})[key] ?? quoteData[key]);
    if (Number.isFinite(quantity) && Math.round(quantity) > 0) {
      items.push(`${withoutServicePrice(label)} — ${Math.round(quantity)}`);
    }
  }
  if (["yes", "true", "1", "on"].includes(String(quoteData.basementCleaning || "").toLowerCase())) items.push("Basement");
  return [...new Set(items)];
}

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
            authorName || t("Клинер", "Cleaner"),
            createdAt ? formatAdminDateTime(createdAt) : "",
          ].filter(Boolean);
          return `<article class="admin-order-cleaner-comment-item">
            <div class="admin-order-cleaner-comment-meta">
              <span>${escapeHtml(metaItems.join(" • ") || `${t("Комментарий", "Note")} ${index + 1}`)}</span>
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
    const titleLabel = getOrderCustomerDisplayName(order, t("Карточка заказа", "Order details"));
    const orderClientKey = getOrderClientKey(order);
    const clientProfileHref = orderClientKey
      ? buildAdminRedirectPath(ADMIN_CLIENTS_PATH, { client: orderClientKey })
      : "";
    const assignedNames = parseOrderAssignedStaffNames(getOrderAssignedLabel(order, planningItem, ""));
    const assignedSummaryLabel = formatOrderAssignedStaffSummary(
      assignedNames,
      {
        emptyLabel: t("Не назначен", "Unassigned"),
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
    const createdAtLabel = formatAdminDateTime(order.createdAt);
    const createdLabel = createdAtLabel === "Не указано" ? t("Не указано", "Not provided") : createdAtLabel;
    const phoneLabel = formatAdminPhoneNumber(order.customerPhone) || t("Телефон не указан", "No phone number");
    const emailLabel = order.customerEmail || t("E-mail не указан", "No email address");
    const contactLabel = [phoneLabel, emailLabel].filter(Boolean).join(" • ");
    const scheduleLabel = formatOrderScheduleDisplay(order.scheduleLabel) || t("Дата не указана", "No date set");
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
    const quantityLabels = Object.fromEntries(Object.entries(ORDER_QUOTE_QUANTITY_LABELS)
      .map(([key, label]) => [key, t(label, QUANTITY_LABELS_EN[key] || label)]));
    const addonSummary = buildOrderAddonSummary(quoteData, selectedServices, quantityLabels);
    const quoteAddressLabel = formatOrderQuoteText(quoteData.address, "Не указан", 500);
    const quoteFullAddressLabel = formatOrderQuoteText(
      quoteData.fullAddress || order.fullAddress,
      "Не указан",
      500
    );
    const orderHeaderAddress =
      quoteFullAddressLabel !== "Не указан" ? quoteFullAddressLabel : order.fullAddress || t("Адрес не указан", "No address provided");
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
      order.policyLookupUnavailable ? renderAdminBadge(t("Статус политики не проверен", "Policy status not verified"), "outline") :
        order.policyInherited ? renderAdminBadge(t("Политика подписана ранее", "Policy previously signed"), "success") :
          policyNeedsSignature ? renderAdminBadge(order.policyAutoSendDisabled ? t("Автоотправка политики отключена", "Automatic policy delivery is off") : t("Политика не подписана", "Policy not signed"), order.policyAutoSendDisabled ? "outline" : "danger") : "",
      !order.hasSchedule && order.orderStatus !== "completed" && order.orderStatus !== "canceled"
        ? renderAdminBadge(t("Нужно назначить дату", "Schedule needed"), "danger")
        : "",
      !order.isAssigned && order.orderStatus !== "completed" && order.orderStatus !== "canceled"
        ? renderAdminBadge(t("Команда не назначена", "Crew not assigned"), "danger")
        : "",
      order.needsAttention ? renderAdminBadge(t("Есть вопрос по CRM", "CRM needs attention"), "danger") : "",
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
    const roomsLabel = formatOrderQuoteText(quoteData.rooms, t("Не указано", "Not provided"), 32);
    const bathroomsLabel = formatOrderQuoteText(quoteData.bathrooms, t("Не указано", "Not provided"), 32);
    const squareFootageLabel = formatOrderQuoteSquareFootage(quoteData.squareMeters);
    const petsLabel = formatOrderQuotePetsLabel(quoteData.hasPets);
    const basementLabel = formatOrderQuoteBoolean(quoteData.basementCleaning);
    const addressLine2Label = formatOrderQuoteText(quoteData.addressLine2, t("Не указано", "Not provided"), 200);
    const cityLabel = formatOrderQuoteText(quoteData.city, t("Не указано", "Not provided"), 120);
    const stateLabel = formatOrderQuoteText(quoteData.state, t("Не указано", "Not provided"), 32);
    const zipLabel = formatOrderQuoteText(quoteData.zipCode, t("Не указано", "Not provided"), 32);
    const customerCommentMarkup = formatOrderQuoteMultiline(quoteData.additionalDetails);
    const visitCardMarkup = `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">${t("Что запросил клиент", "Customer request")}</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField(t("Тип уборки", "Service type"), serviceTypeLabel)}
        ${renderOrderQuoteField(t("Повторяемость", "Frequency"), frequencyLabel)}
        ${renderOrderQuoteField("Initial Cleaning", quoteData.initialCleaning ? "Yes" : "No")}
        ${renderOrderQuoteField(t("Запрошенный слот", "Requested time slot"), requestedSlotLabel, { wide: true })}
        ${renderOrderQuoteField(t("Согласие", "Consent"), consentLabel)}
      </div>
    </article>`;
    const homeCardMarkup = `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">${t("Дом и условия", "Home and access details")}</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField(t("Спальни", "Bedrooms"), roomsLabel)}
        ${renderOrderQuoteField(t("Санузлы", "Bathrooms"), bathroomsLabel)}
        ${Object.entries({ office: "Office", sunroom: "Sunroom", familyRoom: "Family room", loft: "Loft" }).map(([key,label]) =>
          renderOrderQuoteField(label, String((quoteData.additionalRooms || {})[key] || 0))).join("")}
        ${renderOrderQuoteField(t("Размер дома", "Home size"), squareFootageLabel)}
        ${renderOrderQuoteField(t("Питомцы", "Pets"), petsLabel)}
        ${renderOrderQuoteField("Basement cleaning", basementLabel)}
      </div>
    </article>`;
    const servicesCardMarkup = `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">${t("Дополнительные услуги", "Add-ons")}</h4>
      </div>
      <div class="admin-order-quote-fields admin-order-quote-fields-services">
        ${renderOrderQuoteField(
          t("Выбранные add-ons", "Selected add-ons"),
          addonSummary.length > 0 ? addonSummary.join(", ") : t("Не выбраны", "None selected"),
          { wide: true }
        )}
        <div class="admin-order-quote-fields">
          ${buildAddonDetailFields(quoteData, quantityLabels, getOrderQuoteQuantityValue)
            .map(([label, value]) => renderOrderQuoteField(
              t(label, Object.hasOwn(ADDON_DETAIL_EN, label) ? ADDON_DETAIL_EN[label] : label),
              t(value, Object.hasOwn(ADDON_DETAIL_EN, value) ? ADDON_DETAIL_EN[value] : value)
            )).join("")}
        </div>
      </div>
    </article>`;
    const addressFields = [
      quoteAddressLabel !== "Не указан" && quoteAddressLabel !== quoteFullAddressLabel
        ? renderOrderQuoteField(t("Короткий адрес", "Short address"), quoteAddressLabel, { wide: true })
        : "",
      renderOrderQuoteField("Apt / suite", addressLine2Label),
      renderOrderQuoteField(t("Город", "City"), cityLabel),
      renderOrderQuoteField(t("Штат", "State"), stateLabel),
      renderOrderQuoteField("ZIP", zipLabel),
    ]
      .filter(Boolean)
      .join("");
    const addressCardMarkup = `<article class="admin-order-quote-card">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">${t("Адрес из формы", "Address from the request")}</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${addressFields}
      </div>
    </article>`;
    const customerCommentCardMarkup = `<article class="admin-order-quote-card admin-order-quote-card-wide">
      <div class="admin-subsection-head">
        <h4 class="admin-subsection-title">${t("Комментарий клиента", "Customer notes")}</h4>
      </div>
      <div class="admin-order-quote-fields">
        ${renderOrderQuoteField(t("Комментарий клиента", "Customer notes"), customerCommentMarkup, { raw: true, wide: true })}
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
    const quoteBooleanOptions = [{ value: "yes", label: t("Да", "Yes") }, { value: "no", label: t("Нет", "No") }];
    const quotePetOptions = [
      ...(Array.isArray(CLIENT_ADDRESS_PET_OPTIONS) ? CLIENT_ADDRESS_PET_OPTIONS : []).map(option => ({
        ...option,
        label: t(option.label, { none: "No", cat: "Cat", dog: "Dog" }[option.value] || option.label),
      })),
      quoteBooleanOptions[0],
    ];
    const quoteServiceTypeOptions = ORDER_QUOTE_SERVICE_TYPE_OPTIONS.map(option => option.value === "move-in/out"
      ? { ...option, label: t(option.label, "Move-in/out (needs clarification)") }
      : option);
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
        <p class="admin-order-quote-price-preview" aria-live="polite">${t("Цена по калькулятору", "Calculator estimate")}: <output data-quote-price-preview>$${escapeHtml(String(order.totalPrice || 0))}</output></p>
        <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
        <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(detailReturnTo)}">
        ${isRecurringOrder
          ? `<input type="hidden" name="recurringEditScope" value="current" data-admin-recurring-edit-scope-mirror>`
          : ""}
        <div class="admin-order-quote-grid admin-order-quote-edit-grid">
          <article class="admin-order-quote-card">
            <div class="admin-subsection-head">
              <h4 class="admin-subsection-title">${t("Что запросил клиент", "Customer request")}</h4>
            </div>
            <div class="admin-form-grid admin-form-grid-two admin-order-quote-edit-fields">
              <label class="admin-label">
                ${t("Тип уборки", "Service type")}
                <select class="admin-input" name="quoteServiceType">
                  ${renderAdminSelectOptions(quoteServiceTypeOptions, quoteServiceTypeInputValue)}
                </select>
              </label>
              <label class="admin-label">
                ${t("Повторяемость", "Frequency")}
                <select class="admin-input" name="quoteFrequency">
                  ${renderAdminSelectOptions(ORDER_QUOTE_FREQUENCY_OPTIONS, quoteFrequencyInputValue, "Not set")}
                </select>
              </label>
              ${renderAdminPickerField({
                pickerType: "date",
                fieldId: `${quoteEditFormId}-selected-date`,
                label: t("Запрошенная дата", "Requested date"),
                name: "quoteSelectedDate",
                displayValue: formatAdminOrderDateInputValue(quoteSelectedDateInputValue),
                nativeValue: quoteSelectedDateInputValue,
                placeholder: "04/15/2026",
                pickerLabel: t("Выбрать запрошенную дату", "Choose requested date"),
              })}
              ${renderAdminPickerField({
                pickerType: "time",
                fieldId: `${quoteEditFormId}-selected-time`,
                label: t("Запрошенное время", "Requested time"),
                name: "quoteSelectedTime",
                displayValue: formatAdminOrderTimeInputValue(quoteSelectedTimeInputValue),
                nativeValue: quoteSelectedTimeInputValue,
                placeholder: "1:30 PM",
                pickerLabel: t("Выбрать запрошенное время", "Choose requested time"),
              })}
              <label class="admin-label">
                ${t("Согласие", "Consent")}
                <select class="admin-input" name="quoteConsent">
                  ${renderAdminSelectOptions(quoteBooleanOptions, quoteConsentInputValue, t("Не указано", "Not provided"))}
                </select>
              </label>
            </div>
          </article>
          <article class="admin-order-quote-card">
            <div class="admin-subsection-head">
              <h4 class="admin-subsection-title">${t("Дом и условия", "Home and access details")}</h4>
            </div>
            <div class="admin-form-grid admin-form-grid-two admin-order-quote-edit-fields">
              <label class="admin-label">
                ${t("Спальни", "Bedrooms")}
                <input class="admin-input" type="text" name="quoteRooms" value="${escapeHtmlAttribute(normalizeString(quoteData.rooms, 32))}" placeholder="3">
              </label>
              <label class="admin-label">
                ${t("Санузлы", "Bathrooms")}
                <input class="admin-input" type="text" name="quoteBathrooms" value="${escapeHtmlAttribute(normalizeString(quoteData.bathrooms, 32))}" placeholder="2">
              </label>
              ${Object.entries({office: "Office", sunroom: "Sunroom", familyRoom: "Family room", loft: "Loft"}).map(([key,label]) => `<label class="admin-label">${label}<input class="admin-input" type="number" min="0" max="20" step="1" name="quote${key.charAt(0).toUpperCase()+key.slice(1)}" value="${Number((quoteData.additionalRooms || {})[key]) || 0}"></label>`).join("")}
              <label class="admin-label">
                ${t("Размер дома", "Home size")}
                <input class="admin-input" type="text" name="quoteSquareMeters" value="${escapeHtmlAttribute(normalizeString(quoteData.squareMeters, 32))}" placeholder="1600">
              </label>
              <label class="admin-label">
                ${t("Питомцы", "Pets")}
                <select class="admin-input" name="quoteHasPets">
                  ${renderAdminSelectOptions(quotePetOptions, quotePetsInputValue, t("Не указано", "Not provided"))}
                </select>
              </label>
              <label class="admin-label">
                Basement cleaning
                <select class="admin-input" name="quoteBasementCleaning">
                  ${renderAdminSelectOptions(quoteBooleanOptions, quoteBasementInputValue, t("Не указано", "Not provided"))}
                </select>
              </label>
            </div>
          </article>
          <article class="admin-order-quote-card">
            <div class="admin-subsection-head">
              <h4 class="admin-subsection-title">${t("Дополнительные услуги", "Add-ons")}</h4>
            </div>
            <div class="admin-form-grid admin-order-quote-edit-fields">
              <div class="admin-label">
                <span>${t("Выбранные add-ons", "Selected add-ons")}</span>
                <div class="admin-checkbox-grid admin-order-quote-service-checkboxes">
                  ${quoteServiceCheckboxes || `<p class="admin-order-multiselect-empty">${t("Add-ons не настроены.", "No add-ons configured.")}</p>`}
                </div>
              </div>
              <div class="admin-form-grid admin-form-grid-three">
                ${Object.entries(quantityLabels).filter(([key]) => !["interiorWindowsCleaning", "blindsCleaning", "bedLinenChange"].includes(key)).map(([key,label]) => `<label class="admin-label">${escapeHtml(label)}<input class="admin-input" type="number" min="0" max="200" step="1" name="quote${key.charAt(0).toUpperCase()+key.slice(1)}" value="${escapeHtmlAttribute(getQuoteQuantityInputValue(quoteData,key))}"></label>`).join("")}
                ${[["RefrigeratorCondition",t("Холодильник внутри", "Inside refrigerator"),"refrigeratorCondition"],["CabinetsCondition",t("Шкафы внутри", "Inside cabinets"),"cabinetsCondition"]].map(([name,label,key]) => `<label class="admin-label">${label}<select class="admin-input" name="quote${name}"><option value="emptied">${t("Освобождён ($45)", "Emptied ($45)")}</option><option value="notEmptied"${quoteData[key] === "notEmptied" ? " selected" : ""}>${t("Не освобождён ($90)", "Not emptied ($90)")}</option></select></label>`).join("")}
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
              <h4 class="admin-subsection-title">${t("Адрес из формы", "Address from the request")}</h4>
            </div>
            <div class="admin-form-grid admin-form-grid-two admin-order-quote-edit-fields">
              <label class="admin-label admin-order-quote-edit-wide">
                ${t("Полный адрес", "Full address")}
                <input class="admin-input" type="text" name="quoteFullAddress" value="${escapeHtmlAttribute(normalizeString(quoteData.fullAddress || order.fullAddress, 500))}" placeholder="215 North Elm Street, Naperville, IL 60563">
              </label>
              <label class="admin-label admin-order-quote-edit-wide">
                ${t("Короткий адрес", "Short address")}
                <input class="admin-input" type="text" name="quoteAddress" value="${escapeHtmlAttribute(normalizeString(quoteData.address, 500))}" placeholder="215 North Elm Street">
              </label>
              <label class="admin-label">
                Apt / suite
                <input class="admin-input" type="text" name="quoteAddressLine2" value="${escapeHtmlAttribute(normalizeString(quoteData.addressLine2, 200))}" placeholder="Apt 4B">
              </label>
              <label class="admin-label">
                ${t("Город", "City")}
                <input class="admin-input" type="text" name="quoteCity" value="${escapeHtmlAttribute(normalizeString(quoteData.city, 120))}" placeholder="Naperville">
              </label>
              <label class="admin-label">
                ${t("Штат", "State")}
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
              <h4 class="admin-subsection-title">${t("Комментарий клиента", "Customer notes")}</h4>
            </div>
            <label class="admin-label admin-order-quote-edit-wide">
              ${t("Комментарий клиента", "Customer notes")}
              <textarea class="admin-input" name="quoteAdditionalDetails" rows="5" placeholder="${escapeHtmlAttribute(t("Комментарий клиента, пожелания или важные детали", "Customer notes, preferences, or important details"))}">${escapeHtml(normalizeString(quoteData.additionalDetails, 4000))}</textarea>
            </label>
          </article>
        </div>
        <div class="admin-inline-actions admin-order-quote-edit-actions">
          <button class="admin-button" type="submit">${t("Сохранить поля формы", "Save request details")}</button>
          <button
            class="admin-button admin-button-secondary"
            type="button"
            data-admin-toggle-target="${escapeHtmlAttribute(quoteEditPanelId)}"
            data-admin-toggle-label-open="${escapeHtmlAttribute(t("Отмена", "Cancel"))}"
            data-admin-toggle-label-closed="${escapeHtmlAttribute(t("Отмена", "Cancel"))}"
            aria-controls="${escapeHtmlAttribute(quoteEditPanelId)}"
            aria-expanded="true"
          >${t("Отмена", "Cancel")}</button>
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
        ? renderOrderMediaGallery(t("Фото до", "Before photos"), "", order.id, completionData.beforePhotos, "before")
        : "",
      hasCleanerAfterPhotos
        ? renderOrderMediaGallery(t("Фото после", "After photos"), "", order.id, completionData.afterPhotos, "after")
        : "",
    ]
      .filter(Boolean)
      .join("");
    const cleanerReportSection = hasCleanerReport
      ? `<section class="admin-order-section-card admin-order-cleaner-section">
        <div class="admin-subsection-head">
          <div>
            <h3 class="admin-subsection-title">${t("Отчёт клинера", "Cleaner report")}</h3>
            <p class="admin-order-detail-copy">${t("Готовый отчёт появляется после того, как клинер загрузил фото или оставил комментарий.", "The report appears after the cleaner uploads photos or adds a note.")}</p>
          </div>
          <span
            class="admin-action-hint${completionUpdatedAtLabel ? "" : " admin-action-hint-hidden"}"
            data-admin-order-completion-updated-at
          >${completionUpdatedAtLabel ? `${t("Обновлено", "Updated")} ${escapeHtml(completionUpdatedAtLabel)}` : ""}</span>
        </div>
        <div class="admin-order-media-stack">
          ${cleanerMediaGalleries ? `<div class="admin-order-media-layout">${cleanerMediaGalleries}</div>` : ""}
          ${hasCleanerComment
            ? `<article class="admin-order-quote-card admin-order-quote-card-wide admin-order-cleaner-comment-view">
              <div class="admin-subsection-head">
                <h4 class="admin-subsection-title">${t("Комментарии клинера", "Cleaner notes")}</h4>
              </div>
              ${renderCleanerCommentLog(cleanerComments, completionData.cleanerComment)}
            </article>`
            : ""}
        </div>
      </section>`
      : "";
    const amountHighlightCardMarkup = renderOrderSummaryCard(
      t("Сумма", "Amount"),
      formatCurrencyAmount(order.totalPrice),
      {
        actions: `<div class="admin-order-summary-card-actions">
          <button
            class="admin-icon-button admin-edit-button"
            type="button"
            aria-label="${escapeHtmlAttribute(t("Изменить сумму", "Edit amount"))}"
            title="${escapeHtmlAttribute(t("Изменить сумму", "Edit amount"))}"
            data-admin-order-amount-open="${escapeHtmlAttribute(amountEditPanelId)}"
            data-admin-order-amount-edit-trigger="${escapeHtmlAttribute(amountEditPanelId)}"
            ${autoOpenAmountEditor ? "hidden" : ""}
          >
            ${renderAdminEditIcon(t("Изменить сумму", "Edit amount"))}
          </button>
          <button
            class="admin-icon-button admin-confirm-button"
            type="submit"
            form="${escapeHtmlAttribute(amountFormId)}"
            aria-label="${escapeHtmlAttribute(t("Сохранить сумму", "Save amount"))}"
            title="${escapeHtmlAttribute(t("Сохранить сумму", "Save amount"))}"
            data-admin-order-amount-action-for="${escapeHtmlAttribute(amountEditPanelId)}"
            ${autoOpenAmountEditor ? "" : "hidden"}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M9.55 17.2 4.8 12.45a.75.75 0 1 1 1.06-1.06l3.69 3.69 8.59-8.58a.75.75 0 1 1 1.06 1.06l-9.12 9.11a.75.75 0 0 1-1.06 0Z" fill="currentColor"/>
            </svg>
            <span class="admin-sr-only">${t("Сохранить сумму", "Save amount")}</span>
          </button>
          <button
            class="admin-icon-button admin-close-button"
            type="button"
            aria-label="${escapeHtmlAttribute(t("Отменить редактирование суммы", "Cancel amount editing"))}"
            title="${escapeHtmlAttribute(t("Отменить", "Cancel"))}"
            data-admin-order-amount-cancel="${escapeHtmlAttribute(amountEditPanelId)}"
            data-admin-order-amount-action-for="${escapeHtmlAttribute(amountEditPanelId)}"
            ${autoOpenAmountEditor ? "" : "hidden"}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M6.53 5.47a.75.75 0 0 1 1.06 0L12 9.88l4.41-4.41a.75.75 0 1 1 1.06 1.06L13.06 10.94l4.41 4.41a.75.75 0 1 1-1.06 1.06L12 12l-4.41 4.41a.75.75 0 1 1-1.06-1.06l4.41-4.41-4.41-4.41a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
            </svg>
            <span class="admin-sr-only">${t("Отменить редактирование суммы", "Cancel amount editing")}</span>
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
            ${t("Изменить сумму", "Edit amount")}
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
    const teamHighlightCardMarkup = renderOrderSummaryCard(t("Команда", "Crew"), assignedSummaryLabel, {
      className: "admin-order-summary-card-team",
      tone: order.isAssigned ? "" : "danger",
      note: order.isAssigned ? "" : t("Требуется назначение", "Assignment needed"),
      actions: `<div class="admin-order-summary-card-actions">
        <button
          class="admin-icon-button admin-edit-button"
          type="button"
          aria-label="${escapeHtmlAttribute(t("Изменить команду", "Edit crew"))}"
          title="${escapeHtmlAttribute(t("Изменить команду", "Edit crew"))}"
          data-admin-order-team-open="${escapeHtmlAttribute(teamEditPanelId)}"
          data-admin-order-team-edit-trigger="${escapeHtmlAttribute(teamEditPanelId)}"
        >
          ${renderAdminEditIcon(t("Изменить команду", "Edit crew"))}
        </button>
        <button
          class="admin-icon-button admin-confirm-button"
          type="submit"
          form="${escapeHtmlAttribute(teamFormId)}"
          aria-label="${escapeHtmlAttribute(t("Сохранить команду", "Save crew"))}"
          title="${escapeHtmlAttribute(t("Сохранить команду", "Save crew"))}"
          data-admin-order-team-action-for="${escapeHtmlAttribute(teamEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.55 17.2 4.8 12.45a.75.75 0 1 1 1.06-1.06l3.69 3.69 8.59-8.58a.75.75 0 1 1 1.06 1.06l-9.12 9.11a.75.75 0 0 1-1.06 0Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">${t("Сохранить команду", "Save crew")}</span>
        </button>
        <button
          class="admin-icon-button admin-close-button"
          type="button"
          aria-label="${escapeHtmlAttribute(t("Отменить редактирование команды", "Cancel crew editing"))}"
          title="${escapeHtmlAttribute(t("Отменить", "Cancel"))}"
          data-admin-order-team-cancel="${escapeHtmlAttribute(teamEditPanelId)}"
          data-admin-order-team-action-for="${escapeHtmlAttribute(teamEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6.53 5.47a.75.75 0 0 1 1.06 0L12 9.88l4.41-4.41a.75.75 0 1 1 1.06 1.06L13.06 10.94l4.41 4.41a.75.75 0 1 1-1.06 1.06L12 12l-4.41 4.41a.75.75 0 1 1-1.06-1.06l4.41-4.41-4.41-4.41a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">${t("Отменить редактирование команды", "Cancel crew editing")}</span>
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
          <span>${t("Переназначить команду", "Reassign crew")}</span>
          ${renderOrderResponsibleSelect(order, { planningItem, staffRecords })}
        </div>
        ${assignedStaffRecords.length > 0
          ? `<div class="admin-form-grid">
              ${assignedStaffRecords.map((record) => `<label class="admin-label">
                ${t("Фиксированная зарплата", "Fixed pay")}: ${escapeHtml(record.name)}
                <input type="hidden" name="payrollOverrideStaffId" value="${escapeHtmlAttribute(record.id)}">
                <input
                  class="admin-input"
                  type="text"
                  name="payrollOverrideAmount"
                  inputmode="decimal"
                  placeholder="${escapeHtmlAttribute(t("Обычная ставка сотрудника", "Regular staff rate"))}"
                  value="${escapeHtmlAttribute(payrollOverrides[record.id] || "")}"
                >
              </label>`).join("")}
            </div>
            <span class="admin-field-help">${t("Фикс применяется только к указанному сотруднику и только к этой уборке. Пустое поле возвращает обычную ставку.", "The fixed amount applies only to this crew member and this visit. Leave it blank to use the regular rate.")}</span>`
          : ""}
      </form>`,
    });
    const paymentHighlightCardTone =
      order.paymentStatus === "paid" ? "" : order.paymentStatus === "partial" ? "" : "danger";
    const paymentHighlightCardMarkup = renderOrderSummaryCard(t("Оплата", "Payment"), order.paymentStatusLabel, {
      tone: paymentHighlightCardTone,
      note: order.paymentMethod ? order.paymentMethodLabel : t("Способ оплаты не выбран", "No payment method selected"),
      actions: `<div class="admin-order-summary-card-actions">
        <button
          class="admin-icon-button admin-edit-button"
          type="button"
          aria-label="${escapeHtmlAttribute(t("Изменить оплату", "Edit payment"))}"
          title="${escapeHtmlAttribute(t("Изменить оплату", "Edit payment"))}"
          data-admin-order-payment-open="${escapeHtmlAttribute(paymentEditPanelId)}"
          data-admin-order-payment-edit-trigger="${escapeHtmlAttribute(paymentEditPanelId)}"
        >
          ${renderAdminEditIcon(t("Изменить оплату", "Edit payment"))}
        </button>
        <button
          class="admin-icon-button admin-confirm-button"
          type="submit"
          form="${escapeHtmlAttribute(paymentFormId)}"
          aria-label="${escapeHtmlAttribute(t("Сохранить оплату", "Save payment"))}"
          title="${escapeHtmlAttribute(t("Сохранить оплату", "Save payment"))}"
          data-admin-order-payment-action-for="${escapeHtmlAttribute(paymentEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.55 17.2 4.8 12.45a.75.75 0 1 1 1.06-1.06l3.69 3.69 8.59-8.58a.75.75 0 1 1 1.06 1.06l-9.12 9.11a.75.75 0 0 1-1.06 0Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">${t("Сохранить оплату", "Save payment")}</span>
        </button>
        <button
          class="admin-icon-button admin-close-button"
          type="button"
          aria-label="${escapeHtmlAttribute(t("Отменить редактирование оплаты", "Cancel payment editing"))}"
          title="${escapeHtmlAttribute(t("Отменить", "Cancel"))}"
          data-admin-order-payment-cancel="${escapeHtmlAttribute(paymentEditPanelId)}"
          data-admin-order-payment-action-for="${escapeHtmlAttribute(paymentEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6.53 5.47a.75.75 0 0 1 1.06 0L12 9.88l4.41-4.41a.75.75 0 1 1 1.06 1.06L13.06 10.94l4.41 4.41a.75.75 0 1 1-1.06 1.06L12 12l-4.41 4.41a.75.75 0 1 1-1.06-1.06l4.41-4.41-4.41-4.41a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">${t("Отменить редактирование оплаты", "Cancel payment editing")}</span>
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
            ${t("Статус оплаты", "Payment status")}
            <select class="admin-input" name="paymentStatus">
              <option value="unpaid"${order.paymentStatus === "unpaid" ? " selected" : ""}>Unpaid</option>
              <option value="partial"${order.paymentStatus === "partial" ? " selected" : ""}>Partial</option>
              <option value="paid"${order.paymentStatus === "paid" ? " selected" : ""}>Paid</option>
            </select>
          </label>
          <label class="admin-label admin-order-control-field">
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
        </div>
      </form>`,
    });
    const scheduleHighlightCardMarkup = renderOrderSummaryCard(t("Дата и время", "Date and time"), scheduleLabel, {
      className: "admin-order-summary-card-schedule",
      note: order.hasSchedule ? t("Визит уже назначен", "Visit is scheduled") : t("Нужно выбрать окно уборки", "Choose a cleaning window"),
      tone: order.hasSchedule ? "default" : "danger",
      actions: `<div class="admin-order-summary-card-actions">
        <button
          class="admin-icon-button admin-edit-button"
          type="button"
          aria-label="${escapeHtmlAttribute(t("Редактировать дату и время визита", "Edit visit date and time"))}"
          title="${escapeHtmlAttribute(t("Редактировать дату и время визита", "Edit visit date and time"))}"
          data-admin-order-schedule-open="${escapeHtmlAttribute(scheduleEditPanelId)}"
          data-admin-order-schedule-edit-trigger="${escapeHtmlAttribute(scheduleEditPanelId)}"
        >
          ${renderAdminEditIcon(t("Редактировать дату и время визита", "Edit visit date and time"))}
        </button>
        <button
          class="admin-icon-button admin-confirm-button"
          type="submit"
          form="${escapeHtmlAttribute(scheduleFormId)}"
          aria-label="${escapeHtmlAttribute(t("Сохранить дату и время визита", "Save visit date and time"))}"
          title="${escapeHtmlAttribute(t("Сохранить дату и время", "Save date and time"))}"
          data-admin-order-schedule-action-for="${escapeHtmlAttribute(scheduleEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.55 17.2 4.8 12.45a.75.75 0 1 1 1.06-1.06l3.69 3.69 8.59-8.58a.75.75 0 1 1 1.06 1.06l-9.12 9.11a.75.75 0 0 1-1.06 0Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">${t("Сохранить дату и время визита", "Save visit date and time")}</span>
        </button>
        <button
          class="admin-icon-button admin-close-button"
          type="button"
          aria-label="${escapeHtmlAttribute(t("Отменить редактирование даты и времени визита", "Cancel visit date and time editing"))}"
          title="${escapeHtmlAttribute(t("Отменить", "Cancel"))}"
          data-admin-order-schedule-cancel="${escapeHtmlAttribute(scheduleEditPanelId)}"
          data-admin-order-schedule-action-for="${escapeHtmlAttribute(scheduleEditPanelId)}"
          hidden
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6.53 5.47a.75.75 0 0 1 1.06 0L12 9.88l4.41-4.41a.75.75 0 1 1 1.06 1.06L13.06 10.94l4.41 4.41a.75.75 0 1 1-1.06 1.06L12 12l-4.41 4.41a.75.75 0 1 1-1.06-1.06l4.41-4.41-4.41-4.41a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
          </svg>
          <span class="admin-sr-only">${t("Отменить редактирование даты и времени визита", "Cancel visit date and time editing")}</span>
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
            label: t("Дата визита", "Visit date"),
            className: "admin-order-highlight-editor-field",
            name: "selectedDate",
            displayValue: formatAdminOrderDateInputValue(order.selectedDate),
            nativeValue: order.selectedDate,
            placeholder: "04/15/2026",
            pickerLabel: t("Выбрать дату визита", "Choose visit date"),
          })}
          ${renderAdminPickerField({
            pickerType: "time",
            fieldId: `${scheduleFormId}-selected-time`,
            label: t("Время визита", "Visit time"),
            className: "admin-order-highlight-editor-field",
            name: "selectedTime",
            displayValue: formatAdminOrderTimeInputValue(order.selectedTime),
            nativeValue: order.selectedTime,
            placeholder: "1:30 PM",
            pickerLabel: t("Выбрать время визита", "Choose visit time"),
          })}
        </div>
      </form>`,
    });

    const markup = `<dialog class="admin-dialog admin-dialog-wide admin-dialog-orders" id="${escapeHtmlAttribute(dialogId)}"${autoOpenAttr}${closeHref ? ` data-admin-dialog-return-url="${escapeHtmlAttribute(closeHref)}"` : ""} data-admin-dialog-dirty-confirm="true" data-admin-dialog-dirty-message="${escapeHtmlAttribute(t("В заказе есть несохранённые изменения. Закрыть окно и потерять их?", "This order has unsaved changes. Close it and discard them?"))}" aria-labelledby="${escapeHtmlAttribute(`${dialogId}-title`)}">
      <div class="admin-dialog-panel admin-order-dialog-panel">
        <div class="admin-dialog-head admin-dialog-hero">
          <div class="admin-dialog-hero-main">
            <span class="admin-client-avatar admin-client-avatar-large ${escapeHtmlAttribute(getAdminClientAvatarToneClass(titleLabel))}">${escapeHtml(getAdminClientAvatarInitials(titleLabel))}</span>
            <div class="admin-dialog-copy-block admin-dialog-hero-copy">
              <p class="admin-card-eyebrow">${t("Заказ", "Order")}</p>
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
            ${clientProfileHref ? `<a class="admin-link-button admin-button-secondary" href="${escapeHtmlAttribute(clientProfileHref)}">${t("Открыть клиента", "Open customer")}</a>` : ""}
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
                ${renderOrderSummaryCard(t("Создан", "Created"), createdLabel, {
                  note: t("Дата создания заказа", "Order creation date"),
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
              title: t("SMS по заказу", "Order SMS"),
              description: t("Быстрая отправка сообщения клиенту по этому заказу через Go High Level.", "Send a message about this order to the customer through Go High Level."),
            })}
            <section class="admin-order-section-card admin-order-quote-section">
              <div class="admin-subsection-head admin-order-quote-section-head">
                <h3 class="admin-subsection-title">${t("Поля из формы клиента", "Customer request details")}</h3>
                <div class="admin-order-summary-card-actions">
                  ${renderAdminToggleIconButton(t("Редактировать поля формы клиента", "Edit customer request details"), quoteEditPanelId, {
                    openLabel: t("Скрыть редактирование полей формы", "Hide request details editor"),
                    closedLabel: t("Редактировать поля формы клиента", "Edit customer request details"),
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
                <h3 class="admin-subsection-title">${t("Управление заказом", "Manage order")}</h3>
              </div>
              <form class="admin-form-grid admin-order-control-form" id="${escapeHtmlAttribute(editFormId)}" method="post" action="${ADMIN_ORDERS_PATH}" data-admin-save-confirm="true" data-admin-completion-status="${escapeHtmlAttribute(order.orderStatus)}" data-admin-completion-payment="${escapeHtmlAttribute(order.paymentStatus)}" ${reminderConfirmAttributes} data-admin-reminder-fields="selectedDate,selectedTime">
                <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(dialogReturnTo)}">
                <input type="hidden" name="expectedScheduleDate" value="${escapeHtmlAttribute(order.selectedDate)}">
                <input type="hidden" name="expectedScheduleTime" value="${escapeHtmlAttribute(order.selectedTime)}">
                <div class="admin-order-control-fields">
                  <label class="admin-label admin-order-control-field">
                    ${t("Статус заказа", "Order status")}
                    <select class="admin-input" name="orderStatus" data-admin-order-status-select>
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
                  ${isRecurringOrder
                    ? `<label
                        class="admin-label admin-order-control-field"
                        data-admin-order-cancel-scope
                        ${order.orderStatus === "canceled" ? "" : "hidden"}
                      >
                        ${t("Какие визиты отменить", "Visits to cancel")}
                        <select class="admin-input" name="cancelScope">
                          <option value="current">${t("Только этот визит", "This visit only")}</option>
                          <option value="future">${t("Этот и все последующие", "This and all future visits")}</option>
                        </select>
                      </label>`
                    : ""}
                  ${isRecurringOrder
                    ? `<label class="admin-label admin-order-control-field">
                        ${t("Применить изменения", "Apply changes to")}
                        <select class="admin-input" name="recurringEditScope" data-admin-recurring-edit-scope>
                          <option value="current">${t("Только к этому визиту", "This visit only")}</option>
                          <option value="future">${t("К этому и всем следующим", "This and all future visits")}</option>
                        </select>
                      </label>`
                    : ""}
                  ${renderAdminPickerField({
                    pickerType: "date",
                    fieldId: `${editFormId}-selected-date`,
                    label: t("Дата уборки", "Cleaning date"),
                    className: "admin-order-control-field",
                    name: "selectedDate",
                    displayValue: formatAdminOrderDateInputValue(order.selectedDate),
                    nativeValue: order.selectedDate,
                    placeholder: "04/15/2026",
                    pickerLabel: t("Выбрать дату уборки", "Choose cleaning date"),
                  })}
                  ${renderAdminPickerField({
                    pickerType: "time",
                    fieldId: `${editFormId}-selected-time`,
                    label: t("Время уборки", "Cleaning time"),
                    className: "admin-order-control-field",
                    name: "selectedTime",
                    displayValue: formatAdminOrderTimeInputValue(order.selectedTime),
                    nativeValue: order.selectedTime,
                    placeholder: "1:30 PM",
                    pickerLabel: t("Выбрать время уборки", "Choose cleaning time"),
                  })}
                  ${renderOrderServiceDurationInputs({
                    fieldPrefix: editFormId,
                    serviceDurationMinutes: order.serviceDurationMinutes,
                    serviceDurationLabel: order.serviceDurationLabel,
                  })}
                  <label class="admin-label admin-order-control-field">
                    ${t("Повторяемость", "Frequency")}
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
                >${t("Сохранить заказ", "Save order")}</button>
                ${canScheduleNextOrder
                  ? `<button
                      class="admin-button admin-button-secondary"
                      type="submit"
                      form="${escapeHtmlAttribute(editFormId)}"
                      name="action"
                      value="schedule-next-order"
                    >${t("Запланировать следующий визит", "Schedule next visit")}</button>`
                  : order.recurringNextEntryId
                    ? renderAdminBadge(t("Следующий визит уже создан", "Next visit already created"), "outline")
                    : ""}
                ${canSendReviewRequest
                  ? `<form class="admin-inline-actions admin-order-review-request-form" method="post" action="${ADMIN_ORDERS_PATH}">
                      <input type="hidden" name="action" value="send-review-request">
                      <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(dialogReturnTo)}">
                      <button class="admin-button admin-button-secondary" type="submit">${t("Попросить отзыв", "Request a review")}</button>
                    </form>`
                  : ""}
                ${canRestoreRecurringSeries
                  ? `<form class="admin-inline-actions" method="post" action="${ADMIN_ORDERS_PATH}">
                      <input type="hidden" name="action" value="restore-recurring-series">
                      <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(detailReturnTo)}">
                      <button class="admin-button admin-button-secondary" type="submit">${t("Восстановить эту и последующие уборки", "Restore this and future visits")}</button>
                    </form>`
                  : ""}
                ${renderAdminDialogCloseButton(dialogId)}
                ${canDelete
                  ? `<form class="admin-inline-actions admin-order-delete-form" method="post" action="${ADMIN_ORDERS_PATH}">
                      <input type="hidden" name="action" value="delete-order">
                      <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(dialogReturnTo)}">
                      ${renderAdminDeleteIconButton(
                        t("В корзину", "Move to trash"),
                        t("Переместить заказ в корзину? Клиент останется в списке.", "Move this order to the trash? The customer will stay on the list.")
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
      ? limitOrderDialog(markup, renderOrderOperationsPanel(order, detailReturnTo, staffRecords, assignedNames, escapeHtmlAttribute, quoteData))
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
