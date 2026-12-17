"use strict";

const { t, getAdminLanguage } = require("../interface-language");

const { SOURCES } = require("../../profitability");

function defaultNormalizeString(value, maxLength = 0) {
  const stringValue = typeof value === "string" ? value : value == null ? "" : String(value);
  const trimmedValue = stringValue.trim();
  if (!maxLength || trimmedValue.length <= maxLength) return trimmedValue;
  return trimmedValue.slice(0, maxLength);
}

function createClientDetailUiHelpers(deps = {}) {
  const {
    ADMIN_CLIENTS_PATH,
    ADMIN_ORDERS_PATH,
    CLIENT_ADDRESS_PET_OPTIONS,
    CLIENT_ADDRESS_TYPE_OPTIONS,
    ORDER_QUOTE_QUANTITY_LABELS,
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
    getClientCustomerSmsHistoryEntries,
    getClientSmsHistoryEntries,
    getEntryOrderState,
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
    renderOrderStatusBadge,
  } = deps;
  const normalizeString =
    typeof normalizeStringFromDeps === "function" ? normalizeStringFromDeps : defaultNormalizeString;

  const englishPropertyTypes = { house: "House", townhouse: "Townhouse", apartment: "Apartment", office: "Office", airbnb: "Airbnb" };
  const englishPets = { none: "None", cat: "Cat", dog: "Dog" };
  const englishSources = { google: "Google (website/search)", website: "Direct website", referral: "Referral", repeat: "Repeat client", other: "Other" };
  const isEnglish = () => getAdminLanguage() === "en";
  const sourceLabel = value => (isEnglish() ? englishSources[value] : "") || SOURCES[value] || t("Неизвестен", "Unknown");
  const localizeOptions = (options, labels) => isEnglish()
    ? (options || []).map(option => ({ ...option, label: labels[option.value] || option.label }))
    : options;
  const countLabel = (count, singular, plural, formatRussianCount) => isEnglish()
    ? `${count} ${count === 1 ? singular : plural}`
    : formatRussianCount(count);

  function getAdminClientPhoneLabels(client = {}) {
    const phoneValues = [client.phone, client.secondaryPhone]
      .map((value) => normalizeString(value, 80))
      .filter(Boolean);
    const seen = new Set();
    return phoneValues
      .filter((value) => {
        const key = value.replace(/\D+/g, "");
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((value) => formatAdminPhoneNumber(value) || value);
  }

function getAdminClientHistoryTeamLabel(entry, planningItem = null) {
  if (planningItem && Array.isArray(planningItem.assignedStaff) && planningItem.assignedStaff.length > 0) {
    return planningItem.assignedStaff
      .map((staffRecord) => normalizeString(staffRecord && staffRecord.name, 120))
      .filter(Boolean)
      .join(", ");
  }

  const adminOrder = getEntryOrderState(entry);
  const assignedFallback = normalizeString(
    adminOrder && (adminOrder.assignedStaff || adminOrder.assignee),
    160
  );

  if (assignedFallback) return assignedFallback;
  if (
    planningItem &&
    planningItem.assignment &&
    Array.isArray(planningItem.missingStaffIds) &&
    planningItem.missingStaffIds.length > 0
  ) {
    return t("Команда назначена", "Team assigned");
  }
  return t("Команда не назначена", "No team assigned");
}

function renderAdminClientHistoryItem(entry, planningItem = null) {
  const scheduledLabel = buildFormattedScheduleLabel(entry.selectedDate, entry.selectedTime) || t("Дата не указана", "Date not provided");
  const teamLabel = getAdminClientHistoryTeamLabel(entry, planningItem);
  return `<article class="admin-history-item admin-client-history-item">
    <div class="admin-client-history-header">
      <div class="admin-client-history-copy-block">
        <h3 class="admin-history-title">${escapeHtml(formatAdminServiceLabel(entry.serviceName))}</h3>
        <p class="admin-history-copy">${escapeHtml(formatAdminDateTime(entry.createdAt))}</p>
      </div>
      <div class="admin-client-history-side">
        <span class="admin-client-history-amount">${escapeHtml(formatCurrencyAmount(entry.totalPrice))}</span>
        ${renderAdminClientStatusBadge(entry.status)}
      </div>
    </div>
    <div class="admin-client-history-meta-row">
      <span class="admin-history-meta-chip">${escapeHtml(entry.requestId || t("Номер не указан", "No request number"))}</span>
      <span class="admin-history-meta-chip">${escapeHtml(`${t("Уборка", "Cleaning")}: ${scheduledLabel}`)}</span>
      <span class="admin-history-meta-chip">${escapeHtml(`${t("Команда", "Team")}: ${teamLabel}`)}</span>
    </div>
    <p class="admin-client-history-address">${escapeHtml(entry.fullAddress || t("Адрес не указан", "No address provided"))}</p>
  </article>`;
}

function getAdminClientHistorySortTimestamp(entry = {}) {
  const selectedDate = normalizeString(entry.selectedDate, 32);
  const selectedTime = normalizeString(entry.selectedTime, 32);
  const scheduledTimestamp = Date.parse([selectedDate, selectedTime].filter(Boolean).join(" "));
  if (Number.isFinite(scheduledTimestamp)) return scheduledTimestamp;

  const createdTimestamp = Date.parse(entry.createdAt || "");
  return Number.isFinite(createdTimestamp) ? createdTimestamp : 0;
}

function getAdminClientHistoryEntries(client = {}) {
  return (Array.isArray(client.entries) ? client.entries : [])
    .filter(entry => entry.kind !== "client_record")
    .slice()
    .sort((left, right) => {
      const rightTimestamp = getAdminClientHistorySortTimestamp(right);
      const leftTimestamp = getAdminClientHistorySortTimestamp(left);
      if (rightTimestamp !== leftTimestamp) return rightTimestamp - leftTimestamp;
      return normalizeString(right.requestId, 120).localeCompare(normalizeString(left.requestId, 120), "ru");
    });
}

function getAdminClientEditPanelId(clientKey) {
  const normalized = normalizeString(clientKey, 180).toLowerCase();
  const safeKey = normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `admin-client-edit-${safeKey || "panel"}`;
}

function renderAdminClientAddressTabs(client, returnTo = ADMIN_CLIENTS_PATH, activeAddressKey = "") {
  if (!client || !Array.isArray(client.addresses) || client.addresses.length === 0) return "";

  return `<div class="admin-client-address-switcher">
    <div class="admin-subsection-head admin-client-address-head">
      <h3 class="admin-subsection-title">${t("Адреса клиента", "Client addresses")}</h3>
      <span class="admin-action-hint">${escapeHtml(countLabel(client.addresses.length, "address", "addresses", formatClientAddressCountLabel))}</span>
    </div>
    <div class="admin-client-address-list">
      ${client.addresses
        .map((addressRecord) => {
          const href = buildAdminRedirectPath(returnTo, {
            client: client.key,
            addressKey: addressRecord.key,
          });
          const className = [
            "admin-client-address-pill",
            addressRecord.key === activeAddressKey ? "admin-client-address-pill-active" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const metaCopy = [
            addressRecord.requestCount > 0
              ? countLabel(addressRecord.requestCount, "request", "requests", formatClientRequestCountLabel)
              : t("Без заявок", "No requests"),
            addressRecord.propertyType ? formatAdminClientAddressPropertyTypeLabel(addressRecord.propertyType) : "",
          ]
            .filter(Boolean)
            .join(" • ");

          return `<a class="${className}" href="${escapeHtmlAttribute(href)}">
            <span class="admin-client-address-pill-copy">${escapeHtml(addressRecord.address || t("Адрес не указан", "No address provided"))}</span>
            <span class="admin-client-address-pill-meta">${escapeHtml(metaCopy)}</span>
          </a>`;
        })
        .join("")}
    </div>
  </div>`;
}

function renderAdminClientAddressProfileSection(addressRecord) {
  if (!addressRecord) return "";

  const squareFootage = normalizeString(addressRecord.squareFootage, 120) || t("Не указан", "Not provided");
  const roomCount = normalizeString(addressRecord.roomCount, 120) || t("Не указано", "Not provided");
  const bathroomCount = normalizeString(addressRecord.bathroomCount, 120) || t("Не указано", "Not provided");
  const notes = normalizeString(addressRecord.notes, 4000) || t("Пока без заметок", "No notes yet");

  return `<section class="admin-client-section admin-client-address-profile-section">
    <div class="admin-subsection-head">
      <h3 class="admin-subsection-title">${t("Параметры адреса", "Property details")}</h3>
      <span class="admin-action-hint">${t("Меняются при переключении адреса клиента", "Details for the selected client address")}</span>
    </div>
    <div class="admin-client-address-profile-grid">
      <article class="admin-client-address-fact">
        <span class="admin-client-address-fact-label">${t("Тип объекта", "Property type")}</span>
        <p class="admin-client-address-fact-value">${escapeHtml(formatAdminClientAddressPropertyTypeLabel(addressRecord.propertyType))}</p>
      </article>
      <article class="admin-client-address-fact">
        <span class="admin-client-address-fact-label">${t("Метраж", "Square footage")}</span>
        <p class="admin-client-address-fact-value">${escapeHtml(squareFootage)}</p>
      </article>
      <article class="admin-client-address-fact">
        <span class="admin-client-address-fact-label">${t("Комнаты", "Rooms")}</span>
        <p class="admin-client-address-fact-value">${escapeHtml(roomCount)}</p>
      </article>
      <article class="admin-client-address-fact">
        <span class="admin-client-address-fact-label">${t("Туалеты", "Bathrooms")}</span>
        <p class="admin-client-address-fact-value">${escapeHtml(bathroomCount)}</p>
      </article>
      <article class="admin-client-address-fact">
        <span class="admin-client-address-fact-label">${t("Домашние животные", "Pets")}</span>
        <p class="admin-client-address-fact-value">${escapeHtml(formatAdminClientAddressPetsLabel(addressRecord.pets))}</p>
      </article>
    </div>
    <article class="admin-client-address-note-card">
      <span class="admin-client-address-fact-label">${t("Особые инструкции", "Special instructions")}</span>
      <p class="admin-client-address-note-copy">${escapeHtml(notes)}</p>
    </article>
  </section>`;
}

function buildAdminClientPhotoMediaPath(asset = {}) {
  const entryId = normalizeString(asset.entryId || asset.orderId, 120);
  const assetId = normalizeString(asset.id, 180);
  if (!entryId || !assetId) return "";
  return `${ADMIN_ORDERS_PATH}?media=1&entryId=${encodeURIComponent(entryId)}&asset=${encodeURIComponent(assetId)}`;
}

function formatAdminClientPhotoCountLabel(count) {
  const normalized = Math.max(0, Number(count) || 0);
  if (normalized === 0) return t("Фото пока нет", "No photos yet");
  if (normalized === 1) return t("1 фото", "1 photo");
  if (normalized >= 2 && normalized <= 4) return `${normalized} ${t("фото", "photos")}`;
  return `${normalized} ${t("фото", "photos")}`;
}

function renderAdminClientPhotosSection(client, returnTo = ADMIN_CLIENTS_PATH) {
  if (!client || !client.key) return "";
  const photos = Array.isArray(client.photos) ? client.photos : [];

  return `<section class="admin-client-section admin-client-photo-section">
    <div class="admin-subsection-head admin-client-photo-head">
      <div>
        <h3 class="admin-subsection-title">${t("Важные фото", "Important photos")}</h3>
        <p class="admin-card-copy admin-client-photo-copy">${t("Фото хранятся в карточке клиента и остаются доступными при следующих уборках.", "Photos are saved to the client's profile for future cleanings.")}</p>
      </div>
      <span class="admin-action-hint">${escapeHtml(formatAdminClientPhotoCountLabel(photos.length))}</span>
    </div>
    ${photos.length > 0
      ? `<div class="admin-client-photo-grid">
          ${photos
            .map((asset, index) => {
              const mediaPath = buildAdminClientPhotoMediaPath(asset);
              const fileName = normalizeString(asset.fileName, 180) || `${t("Фото", "Photo")} ${index + 1}`;
              const uploadedAt = formatAdminDateTime(asset.uploadedAt);
              const caption = uploadedAt && uploadedAt !== "—" ? uploadedAt : `${t("Фото", "Photo")} ${index + 1}`;
              return `<article class="admin-client-photo-card">
                ${mediaPath
                  ? `<a class="admin-client-photo-link" href="${escapeHtmlAttribute(mediaPath)}" target="_blank" rel="noreferrer">
                      <img class="admin-client-photo-thumb" src="${escapeHtmlAttribute(mediaPath)}" alt="${escapeHtmlAttribute(fileName)}" loading="lazy">
                    </a>`
                  : `<div class="admin-client-photo-thumb admin-client-photo-thumb-placeholder" aria-hidden="true">IMG</div>`}
                <div class="admin-client-photo-card-foot">
                  <div class="admin-client-photo-card-copy">
                    <strong>${escapeHtml(fileName)}</strong>
                    <span>${escapeHtml(caption)}</span>
                  </div>
                  <form class="admin-client-photo-delete-form" method="post" action="${ADMIN_CLIENTS_PATH}" data-admin-save-confirm="true">
                    <input type="hidden" name="action" value="delete-client-photo">
                    <input type="hidden" name="clientKey" value="${escapeHtmlAttribute(client.key)}">
                    <input type="hidden" name="assetId" value="${escapeHtmlAttribute(asset.id)}">
                    <input type="hidden" name="assetPath" value="${escapeHtmlAttribute(asset.path)}">
                    <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
                    <button class="admin-button admin-button-secondary admin-client-photo-delete-button" type="submit">${t("Удалить", "Delete")}</button>
                  </form>
                </div>
              </article>`;
            })
            .join("")}
        </div>`
      : `<div class="admin-empty-state admin-client-photo-empty">${t("Здесь можно прикрепить фото с важными деталями по клиенту: доступ, зона, которую нельзя трогать, нюансы дома.", "Attach photos of access points, off-limits areas or other important property details.")}</div>`}
    <form class="admin-client-photo-upload-form" method="post" action="${ADMIN_CLIENTS_PATH}" enctype="multipart/form-data" data-admin-save-confirm="true">
      <input type="hidden" name="action" value="add-client-photo">
      <input type="hidden" name="clientKey" value="${escapeHtmlAttribute(client.key)}">
      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
      <label class="admin-label">
        ${t("Прикрепить фото", "Attach photos")}
        <input class="admin-input admin-file-input" type="file" name="clientPhotos" accept="image/*" multiple>
      </label>
      <div class="admin-inline-actions admin-client-photo-upload-actions">
        <button class="admin-button" type="submit">${t("Прикрепить", "Attach")}</button>
        <span class="admin-action-hint">${t("Можно выбрать несколько фото сразу", "You can select multiple photos at once")}</span>
      </div>
    </form>
  </section>`;
}

function renderAdminClientAddressInputRow(baseId, value = "", index = 0) {
  const addressRecord =
    value && typeof value === "object" && !Array.isArray(value)
      ? value
      : { address: value };
  const inputId = normalizeString(`${baseId}-address-${index}`, 160);
  const suggestionsId = `${inputId}-suggestions`;
  const originalAddress = normalizeString(addressRecord.originalAddress || addressRecord.address, 500);

  return `<div class="admin-client-address-input-row" data-admin-client-address-row>
    <input type="hidden" name="addressOriginals" value="${escapeHtmlAttribute(originalAddress)}">
    <div class="admin-client-address-input-panel">
      <div class="admin-client-address-input-head">
        <span class="admin-client-address-input-title">${t("Адрес клиента", "Client address")}</span>
        ${renderAdminClientAddressRemoveButton()}
      </div>
      <label class="admin-label">
        ${t("Адрес", "Address")}
        <div class="admin-address-field" data-admin-address-field>
          <input
            class="admin-input"
            type="text"
            name="addresses"
            value="${escapeHtmlAttribute(normalizeString(addressRecord.address, 500))}"
            placeholder="58 South Grove Avenue, Elgin, IL"
            autocomplete="off"
            data-admin-address-autocomplete="true"
            data-admin-address-country="us"
            aria-autocomplete="list"
            aria-expanded="false"
            id="${escapeHtmlAttribute(inputId)}"
            aria-controls="${escapeHtmlAttribute(suggestionsId)}"
          >
          <div class="admin-address-suggestions" data-admin-address-suggestions hidden role="listbox" id="${escapeHtmlAttribute(suggestionsId)}"></div>
        </div>
      </label>
      <div class="admin-form-grid admin-form-grid-three admin-client-address-detail-grid">
        <label class="admin-label">
          ${t("Тип объекта", "Property type")}
          <select class="admin-input" name="addressPropertyTypes">
            ${renderAdminSelectOptions(localizeOptions(CLIENT_ADDRESS_TYPE_OPTIONS, englishPropertyTypes), addressRecord.propertyType, t("Выберите тип", "Select a type"))}
          </select>
        </label>
        <label class="admin-label">
          ${t("Метраж", "Square footage")}
          <input
            class="admin-input"
            type="text"
            name="addressSquareFootages"
            value="${escapeHtmlAttribute(normalizeString(addressRecord.squareFootage, 120))}"
            placeholder="1600 sq ft"
          >
        </label>
        <label class="admin-label">
          ${t("Комнаты", "Rooms")}
          <input
            class="admin-input"
            type="text"
            name="addressRoomCounts"
            value="${escapeHtmlAttribute(normalizeString(addressRecord.roomCount, 120))}"
            placeholder="${escapeHtmlAttribute(t("3 комнаты", "3 rooms"))}"
          >
        </label>
        <label class="admin-label">
          ${t("Туалеты", "Bathrooms")}
          <input
            class="admin-input"
            type="text"
            name="addressBathroomCounts"
            value="${escapeHtmlAttribute(normalizeString(addressRecord.bathroomCount, 120))}"
            placeholder="${escapeHtmlAttribute(t("2 туалета", "2 bathrooms"))}"
          >
        </label>
        <label class="admin-label">
          ${t("Домашние животные", "Pets")}
          <select class="admin-input" name="addressPets">
            ${renderAdminSelectOptions(localizeOptions(CLIENT_ADDRESS_PET_OPTIONS, englishPets), addressRecord.pets, t("Не указано", "Not provided"))}
          </select>
        </label>
      </div>
      <label class="admin-label">
        ${t("Особые инструкции", "Special instructions")}
        <textarea class="admin-input" name="addressNotes" placeholder="${escapeHtmlAttribute(t("Ключи, код двери, что не трогать, аллергии", "Keys, door code, off-limits areas, allergies"))}">${escapeHtml(normalizeString(addressRecord.notes, 4000))}</textarea>
      </label>
    </div>
  </div>`;
}

function renderAdminClientEditPanel(client, returnTo = ADMIN_CLIENTS_PATH, panelId = "") {
  if (!client || !panelId) return "";
  const addressValues = Array.isArray(client.addresses)
    ? client.addresses
      .map((addressRecord) => ({
        address: normalizeString(addressRecord && addressRecord.address, 500),
        propertyType: normalizeString(addressRecord && addressRecord.propertyType, 40).toLowerCase(),
        squareFootage: normalizeString(addressRecord && addressRecord.squareFootage, 120),
        roomCount: normalizeString(addressRecord && addressRecord.roomCount, 120),
        bathroomCount: normalizeString(addressRecord && addressRecord.bathroomCount, 120),
        sizeDetails: normalizeString(addressRecord && addressRecord.sizeDetails, 250),
        pets: normalizeString(addressRecord && addressRecord.pets, 40).toLowerCase(),
        notes: normalizeString(addressRecord && addressRecord.notes, 4000),
      }))
      .filter((addressRecord) => addressRecord.address)
    : [];
  const initialAddresses = addressValues.length > 0
    ? addressValues
    : [{ address: "", propertyType: "", squareFootage: "", roomCount: "", bathroomCount: "", sizeDetails: "", pets: "", notes: "" }];
  const addressTemplateId = `${panelId}-address-template`;

  return `<section class="admin-client-section admin-staff-form-section" id="${escapeHtmlAttribute(panelId)}" data-admin-toggle-panel hidden>
    <div class="admin-subsection-head">
      <h3 class="admin-subsection-title">${t("Редактирование клиента", "Edit client")}</h3>
      <span class="admin-action-hint">${t("Обновляет карточку клиента во всех связанных заявках", "Updates this client profile across all linked requests")}</span>
    </div>
    <form
      class="admin-form-grid"
      method="post"
      action="${ADMIN_CLIENTS_PATH}"
      data-admin-async-save="true"
      data-admin-save-confirm="true"
      data-admin-async-success="${escapeHtmlAttribute(t("Карточка клиента сохранена.", "Client profile saved."))}"
      data-admin-async-error="${escapeHtmlAttribute(t("Не удалось сохранить карточку клиента.", "Could not save the client profile."))}"
    >
      <input type="hidden" name="action" value="update-client">
      <input type="hidden" name="clientKey" value="${escapeHtmlAttribute(client.key)}">
      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
      <div class="admin-form-grid admin-form-grid-two">
        <label class="admin-label">
          ${t("Имя клиента", "Client name")}
          <input class="admin-input" type="text" name="name" value="${escapeHtmlText(client.name)}" required>
        </label>
        ${renderAdminPhoneInput("phone", client.phone, {
          label: t("Основной телефон", "Primary phone"),
        })}
        ${renderAdminPhoneInput("secondaryPhone", client.secondaryPhone, {
          label: t("Второй телефон", "Alternate phone"),
          placeholder: "3125550199",
          autocomplete: "tel",
        })}
        <label class="admin-checkbox admin-client-primary-phone-toggle">
          <input type="checkbox" name="primaryPhone" value="secondary">
          <span>
            <strong>${t("Сделать второй номер основным", "Make the alternate number primary")}</strong>
            <small>${t("После сохранения второй номер станет primary, а текущий основной останется вторым.", "After saving, the alternate number becomes primary and the current primary number becomes the alternate.")}</small>
          </span>
        </label>
        <label class="admin-label">
          Email
          <input class="admin-input" type="email" name="email" value="${escapeHtmlText(client.email)}" placeholder="client@example.com">
        </label>
      </div>
      <label class="admin-label">${t("Комментарий к клиенту", "Client notes")}
        <textarea class="admin-input" name="notes" maxlength="4000">${escapeHtml(client.notes || "")}</textarea>
      </label>
      <input type="hidden" name="automaticNotificationsSettingPresent" value="1">
      <label class="admin-client-notification-toggle">
        <span class="admin-client-notification-toggle-copy">
          <strong>${t("Автоматические сообщения", "Automated messages")}</strong>
          <small>${t("SMS и email-уведомления этому клиенту. Ручная отправка останется доступна.", "Automated SMS and email notifications for this client. You can still send messages manually.")}</small>
        </span>
        <span class="admin-client-switch">
          <input type="checkbox" name="automaticNotificationsEnabled" value="1"${client.automaticNotificationsEnabled === false ? "" : " checked"}>
          <span aria-hidden="true"></span>
        </span>
      </label>
      <input type="hidden" name="paymentNotificationsSettingPresent" value="1">
      <label class="admin-client-notification-toggle">
        <span class="admin-client-notification-toggle-copy">
          <strong>${t("Отключить уведомления об оплате", "Disable payment notifications")}</strong>
          <small>${t("Клиент не будет получать автоматические SMS со ссылкой или просьбой об оплате. Остальные уведомления продолжат работать.", "The client will not receive automated texts with a payment link or request. Other notifications will still be sent.")}</small>
        </span>
        <span class="admin-client-switch">
          <input type="checkbox" name="paymentNotificationsDisabled" value="1"${client.paymentNotificationsEnabled === false ? " checked" : ""}>
          <span aria-hidden="true"></span>
        </span>
      </label>
      <div class="admin-label">
        <span>${t("Адреса клиента", "Client addresses")}</span>
        <div class="admin-client-address-editor" data-admin-client-address-editor data-admin-client-address-next-index="${escapeHtmlAttribute(String(initialAddresses.length))}">
          <div class="admin-client-address-input-list" data-admin-client-address-list>
            ${initialAddresses.map((addressRecord, itemIndex) => renderAdminClientAddressInputRow(panelId, addressRecord, itemIndex)).join("")}
          </div>
          <div class="admin-inline-actions">
            <button
              class="admin-button admin-button-secondary"
              type="button"
              data-admin-client-address-add="true"
              data-admin-client-address-template="${escapeHtmlAttribute(addressTemplateId)}"
            >${t("Добавить адрес", "Add address")}</button>
          </div>
          <small class="admin-field-hint">${t("Для каждого адреса можно сохранить тип объекта, параметры дома, животных и заметки. При переключении адреса в карточке эти данные меняются вместе с историей заявок.", "Save property details, pets and notes for each address. Selecting a different address shows its details and request history.")}</small>
          <template id="${escapeHtmlAttribute(addressTemplateId)}">${renderAdminClientAddressInputRow(panelId, {
            address: "",
            propertyType: "",
            squareFootage: "",
            roomCount: "",
            bathroomCount: "",
            sizeDetails: "",
            pets: "",
            notes: "",
          }, "__INDEX__")}</template>
        </div>
      </div>
      <p class="admin-field-note" data-admin-async-feedback hidden></p>
      <div class="admin-inline-actions">
        <button class="admin-button" type="submit">${t("Сохранить клиента", "Save client")}</button>
      </div>
    </form>
  </section>`;
}

function renderAdminClientDeleteForm(client, returnTo = ADMIN_CLIENTS_PATH, companionTargetId = "") {
  if (!client || !client.key) return "";
  const clientName = normalizeString(client.name, 120);
  const companionAttr = companionTargetId
    ? ` data-admin-toggle-companion="${escapeHtmlAttribute(companionTargetId)}" hidden`
    : "";
  return `<form
    class="admin-client-delete-form admin-client-head-delete-form"
    method="post"
    action="${ADMIN_CLIENTS_PATH}"${companionAttr}
  >
    <input type="hidden" name="action" value="delete-client">
    <input type="hidden" name="clientKey" value="${escapeHtmlAttribute(client.key)}">
    <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
    ${renderAdminDeleteIconButton(
      t("В корзину", "Move to trash"),
      `${t("Переместить клиента", "Move client")} ${clientName || t("этого клиента", "this client")} ${t("и все связанные с ним записи в корзину?", "and all related records to the trash?")}`
    )}
  </form>`;
}

function getAdminClientEntryOrderStatus(entry) {
  if (!isOrderCreatedEntry(entry)) return "request";
  const payload =
    entry && entry.payloadForRetry && typeof entry.payloadForRetry === "object"
      ? entry.payloadForRetry
      : {};
  const calculatorData =
    payload.calculatorData && typeof payload.calculatorData === "object"
      ? payload.calculatorData
      : {};
  const adminOrder = getEntryOrderState(entry);
  const explicitStatus = normalizeOrderStatus(adminOrder.status, "");
  if (explicitStatus) return explicitStatus;
  const selectedDate = normalizeString(entry.selectedDate || calculatorData.selectedDate, 32);
  const selectedTime = normalizeString(entry.selectedTime || calculatorData.selectedTime, 32);
  if (selectedDate || selectedTime) return "scheduled";
  return "new";
}

function isAdminClientEntryActive(entry) {
  if (!isOrderCreatedEntry(entry)) return false;
  const orderStatus = getAdminClientEntryOrderStatus(entry);
  return orderStatus !== "completed" && orderStatus !== "canceled";
}

function renderAdminClientDetailPanel(client, returnTo = ADMIN_CLIENTS_PATH, options = {}) {
  if (!client) {
    return `<div class="admin-empty-state">${t("Выберите клиента в таблице, чтобы открыть его контакты, сводку по заявкам и историю обращений.", "Select a client to view their contact details, request summary and history.")}</div>`;
  }

  const planningByEntryId = options.planningByEntryId instanceof Map ? options.planningByEntryId : new Map();
  const activeAddressRecord =
    options.activeAddressRecord && typeof options.activeAddressRecord === "object"
      ? options.activeAddressRecord
      : Array.isArray(client.addresses)
        ? client.addresses[0] || null
        : null;
  const scopedEntries =
    activeAddressRecord && Array.isArray(activeAddressRecord.entries) ? activeAddressRecord.entries : [];
  const clientHistoryEntries = getAdminClientHistoryEntries(client);
  const successfulEntries = scopedEntries.filter((entry) => normalizeString(entry.status, 32).toLowerCase() === "success").length;
  const issueCount = Math.max(0, scopedEntries.length - successfulEntries);
  const latestEntry = scopedEntries[0] || null;
  const activeEntry = scopedEntries.find((entry) => isAdminClientEntryActive(entry)) || null;
  const activeOrderStatus = activeEntry ? getAdminClientEntryOrderStatus(activeEntry) : "";
  const activeScheduledLabel = activeEntry
    ? buildFormattedScheduleLabel(activeEntry.selectedDate, activeEntry.selectedTime) || t("Не указана", "Not scheduled")
    : "";
  const editPanelId = normalizeString(options.editPanelId, 200);
  const scopedLatestStatus =
    activeAddressRecord && activeAddressRecord.requestCount > 0 ? activeAddressRecord.latestStatus : "";
  const smsContactEntry = Array.isArray(client.entries)
    ? client.entries.find((entry) => normalizeString(entry && entry.contactId, 120))
    : null;
  const statusBadges = [
    renderAdminClientStatusBadge(scopedLatestStatus),
    renderAdminBadge(scopedEntries.length > 1 ? t("Повторный адрес", "Returning address") : t("Новый адрес", "New address"), scopedEntries.length > 1 ? "outline" : "muted"),
    issueCount > 0 ? renderAdminBadge(`${issueCount} ${t("требуют внимания", "need attention")}`, "danger") : renderAdminBadge(t("Без ошибок", "No errors"), "success"),
    client.automaticNotificationsEnabled === false
      ? renderAdminBadge(t("Автосообщения выключены", "Automated messages off"), "danger")
      : renderAdminBadge(t("Автосообщения включены", "Automated messages on"), "success"),
    client.paymentNotificationsEnabled === false
      ? renderAdminBadge(t("Уведомления об оплате выключены", "Payment notifications off"), "danger")
      : "",
  ].join("");
  const summaryCopy = activeEntry
    ? `${t("Активная заявка", "Active request")}: ${formatAdminDateTime(activeEntry.createdAt)}`
    : latestEntry
      ? `${t("Последняя заявка", "Latest request")}: ${formatAdminDateTime(latestEntry.createdAt)}`
      : t("По выбранному адресу пока нет заявок.", "There are no requests for this address yet.");
  const activeRequestItems = activeEntry
    ? [
        { label: t("Услуга", "Service"), value: formatAdminServiceLabel(activeEntry.serviceName || activeEntry.serviceType) },
        { label: t("Сумма текущей заявки", "Current request amount"), value: formatCurrencyAmount(activeEntry.totalPrice) },
        { label: t("Дата и время", "Date and time"), value: activeScheduledLabel || t("Не указана", "Not scheduled") },
        { label: t("Статус заказа", "Order status"), value: renderOrderStatusBadge(activeOrderStatus), raw: true },
        { label: t("Последнее обращение", "Last request"), value: formatAdminDateTime(activeEntry.createdAt) },
        { label: "Request ID", value: activeEntry.requestId || t("Не указан", "Not provided") },
      ]
    : [];

  return `<div class="admin-client-dialog-body">
    <section class="admin-client-summary-panel">
      <div class="admin-client-summary-head">
        <div class="admin-client-summary-copy-block">
          <div class="admin-badge-row admin-client-badge-row">
            ${statusBadges}
          </div>
          <p class="admin-client-summary-copy">${escapeHtml(summaryCopy)}</p>
        </div>
      </div>
      <div class="admin-client-metric-grid admin-client-metric-grid-dialog">
        <article class="admin-client-metric-card">
          <span class="admin-client-metric-label">${t("Последний статус", "Latest status")}</span>
          <div class="admin-client-metric-value">${renderAdminClientStatusBadge(scopedLatestStatus)}</div>
        </article>
        <article class="admin-client-metric-card">
          <span class="admin-client-metric-label">${t("Заявок по адресу", "Requests for this address")}</span>
          <p class="admin-client-metric-value">${escapeHtml(String(activeAddressRecord ? activeAddressRecord.requestCount : scopedEntries.length))}</p>
        </article>
        <article class="admin-client-metric-card">
          <span class="admin-client-metric-label">${t("Сумма прошедших уборок", "Past cleaning revenue")}</span>
          <p class="admin-client-metric-value">${escapeHtml(formatCurrencyAmount(activeAddressRecord ? activeAddressRecord.pastVisitRevenue : 0))}</p>
        </article>
        <article class="admin-client-metric-card">
          <span class="admin-client-metric-label">${t("Адресов клиента", "Client addresses")}</span>
          <p class="admin-client-metric-value">${escapeHtml(String(Array.isArray(client.addresses) ? client.addresses.length : 0))}</p>
        </article>
      </div>
      ${renderAdminClientAddressTabs(
        client,
        returnTo,
        activeAddressRecord ? activeAddressRecord.key : ""
      )}
      ${client.notes ? `<p class="admin-helper-copy">${escapeHtml(client.notes)}</p>` : ""}
      ${options.canEdit === false
        ? `<p class="admin-helper-copy">${t("Откуда узнали о нас", "How they heard about us")}: ${escapeHtml(sourceLabel(client.acquisitionSource))}</p>`
        : `<form class="admin-form-grid" method="post" action="${ADMIN_CLIENTS_PATH}"
          data-admin-client-source="true" data-admin-async-save="true" data-admin-save-confirm="true"
          data-admin-async-success="${escapeHtmlAttribute(t("Источник клиента сохранён.", "Client source saved."))}"
          data-admin-async-error="${escapeHtmlAttribute(t("Не удалось сохранить источник клиента.", "Could not save the client source."))}">
          <input type="hidden" name="action" value="update-client-source">
          <input type="hidden" name="clientKey" value="${escapeHtmlAttribute(client.key)}">
          <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
          <input type="hidden" name="expectedSourceUpdatedAt" value="${escapeHtmlAttribute(client.acquisitionSourceUpdatedAt || "")}">
          <label class="admin-label">${t("Откуда узнали о нас", "How they heard about us")}<select class="admin-input" name="acquisitionSource">
            <option value=""${client.acquisitionSource ? "" : " selected"}>${t("Неизвестен", "Unknown")}</option>
            ${Object.keys(SOURCES).map(value => `<option value="${value}"${client.acquisitionSource === value ? " selected" : ""}>${escapeHtml(sourceLabel(value))}</option>`).join("")}
          </select></label>
          <p class="admin-field-note" data-admin-async-feedback hidden></p>
          <div class="admin-inline-actions"><button class="admin-button admin-button-secondary" type="submit">${t("Сохранить источник", "Save source")}</button></div>
        </form>`}
    </section>
    ${renderAdminClientAddressProfileSection(activeAddressRecord)}
    ${renderAdminClientPhotosSection(client, returnTo)}
    ${renderAdminGhlSmsComposer({
      req: options.req,
      actionPath: ADMIN_CLIENTS_PATH,
      targetType: "client",
      targetRef: client.key,
      targetFieldName: "clientKey",
      targetFieldValue: client.key,
      returnTo,
      phone: client.phone,
      contactId: smsContactEntry ? smsContactEntry.contactId : "",
      historyEntries: getClientCustomerSmsHistoryEntries(client),
      leadConnectorConfigured: Boolean(options.leadConnectorConfigured),
      canEdit: options.canEdit,
      noticePrefix: "client",
      title: t("SMS клиенту", "Client text messages"),
      description: t("Быстрая отправка сообщения через Go High Level прямо из карточки клиента.", "Send a message through Go High Level from the client profile."),
    })}
    ${renderAdminClientEditPanel(client, returnTo, editPanelId)}
    ${activeEntry
      ? `<section class="admin-client-section admin-client-section-side">
        <div class="admin-subsection-head">
          <h3 class="admin-subsection-title">${t("Сводка по активной заявке", "Active request summary")}</h3>
          <span class="admin-action-hint">${escapeHtml(activeEntry.requestId || t("Номер не указан", "No request number"))}</span>
        </div>
        ${renderAdminClientInfoGrid(activeRequestItems)}
      </section>`
      : ""}
    <section class="admin-client-section">
      <div class="admin-subsection-head">
        <h3 class="admin-subsection-title">${t("История заказов клиента", "Client order history")}</h3>
        <span class="admin-action-hint">${escapeHtml(countLabel(clientHistoryEntries.length, "request", "requests", formatClientRequestCountLabel))}</span>
      </div>
      ${clientHistoryEntries.length > 0
        ? `<div class="admin-history-list admin-client-history-list">
            ${clientHistoryEntries.map((entry) => renderAdminClientHistoryItem(entry, planningByEntryId.get(entry.id) || null)).join("")}
          </div>`
        : `<div class="admin-empty-state admin-client-history-empty">${t("По этому клиенту пока нет заказов. Добавленный адрес уже сохранён в карточке клиента.", "This client has no orders yet. The address is saved in their profile.")}</div>`}
    </section>
  </div>`;
}

function renderAdminClientDetailDialog(client, returnTo = ADMIN_CLIENTS_PATH, options = {}) {
  if (!client) return "";
  const closeHref = options.closeHref || ADMIN_CLIENTS_PATH;
  const dialogId = normalizeString(options.dialogId, 200) || "admin-client-detail-dialog";
  const titleId = `${dialogId}-title`;
  const autoOpenAttr = options.autoOpen === false ? "" : ' data-admin-dialog-autopen="true"';
  const clientTitle = client.name || t("Клиент", "Client");
  const editPanelId = getAdminClientEditPanelId(client.key);
  const activeAddressRecord =
    options.activeAddressRecord && typeof options.activeAddressRecord === "object"
      ? options.activeAddressRecord
      : Array.isArray(client.addresses)
        ? client.addresses[0] || null
        : null;
  const clientMeta =
    [...getAdminClientPhoneLabels(client), client.email || ""].filter(Boolean).join(" • ") ||
    t("Контакты пока не заполнены", "No contact details yet");
  const clientAddressLine = activeAddressRecord && activeAddressRecord.address ? activeAddressRecord.address : client.address || "";
  return `<dialog
    class="admin-dialog admin-dialog-wide"
    id="${escapeHtmlAttribute(dialogId)}"${autoOpenAttr}${closeHref ? ` data-admin-dialog-return-url="${escapeHtmlAttribute(closeHref)}"` : ""}
    aria-labelledby="${escapeHtmlAttribute(titleId)}"
  >
    <div class="admin-dialog-panel admin-client-dialog-panel">
      <div class="admin-dialog-head admin-dialog-hero">
        <div class="admin-dialog-hero-main">
          <span class="admin-client-avatar admin-client-avatar-large ${getAdminClientAvatarToneClass(client.key)}">${escapeHtml(getAdminClientAvatarInitials(clientTitle))}</span>
          <div class="admin-dialog-copy-block admin-dialog-hero-copy admin-client-dialog-intro">
            <p class="admin-card-eyebrow">${t("Клиент", "Client")}</p>
            <div class="admin-dialog-hero-title-block">
              <h2 class="admin-dialog-title" id="${escapeHtmlAttribute(titleId)}">${escapeHtml(clientTitle)}</h2>
              <div class="admin-dialog-hero-meta-stack">
                <p class="admin-dialog-hero-detail admin-client-dialog-meta">${escapeHtml(clientMeta)}</p>
                ${clientAddressLine ? `<p class="admin-dialog-hero-detail admin-client-dialog-address">${escapeHtml(clientAddressLine)}</p>` : ""}
              </div>
            </div>
          </div>
        </div>
        <div class="admin-inline-actions admin-dialog-head-actions admin-dialog-hero-actions">
          ${options.canEdit !== false ? `<a class="admin-button" href="${escapeHtmlAttribute(buildAdminRedirectPath(ADMIN_ORDERS_PATH, {
            createOrder: "1", createClientKey: client.key, createAddressKey: activeAddressRecord?.key || "",
          }))}">${t("Создать заказ", "Create order")}</a>` : ""}
          ${renderAdminToggleIconButton(t("Редактировать клиента", "Edit client"), editPanelId, {
            openLabel: t("Скрыть", "Hide"),
            closedLabel: t("Редактировать клиента", "Edit client"),
          })}
          ${renderAdminClientDeleteForm(client, closeHref || ADMIN_CLIENTS_PATH, editPanelId)}
          ${renderAdminDialogCloseButton(dialogId, t("Закрыть", "Close client profile"))}
        </div>
      </div>
      ${renderAdminClientDetailPanel(client, returnTo, {
        closeHref,
        editPanelId,
        activeAddressRecord,
        planningByEntryId: options.planningByEntryId,
        canEdit: options.canEdit,
      })}
    </div>
  </dialog>`;
}

  return {
    getAdminClientHistoryTeamLabel,
    renderAdminClientHistoryItem,
    getAdminClientEditPanelId,
    renderAdminClientAddressTabs,
    renderAdminClientAddressProfileSection,
    renderAdminClientPhotosSection,
    renderAdminClientAddressInputRow,
    renderAdminClientEditPanel,
    getAdminClientEntryOrderStatus,
    isAdminClientEntryActive,
    renderAdminClientDetailPanel,
    renderAdminClientDetailDialog,
  };
}

module.exports = {
  createClientDetailUiHelpers,
};
