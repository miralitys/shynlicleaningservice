"use strict";
const { getAdminLanguage, t } = require("../interface-language");

const { splitOrderServiceDurationMinutes } = require("../../order-service-duration");
const { enabled: profitabilityEnabled, SOURCES } = require("../../profitability");

const ORDER_STATUS_META = Object.freeze({
  new: ["Новые", "New", "muted"],
  policy: ["Политика", "Policy", "outline"],
  scheduled: ["Запланировано", "Scheduled", "outline"],
  "en-route": ["В пути", "En route", "default"],
  rescheduled: ["Перенесено", "Rescheduled", "outline"],
  "cleaning-started": ["Начать уборку", "Cleaning started", "default"],
  checklist: ["Чеклист", "Checklist", "outline"],
  photos: ["Фото", "Photos", "outline"],
  "cleaning-complete": ["Уборка завершена", "Cleaning complete", "success"],
  "invoice-sent": ["Инвойс отправлен", "Invoice sent", "outline"],
  paid: ["Оплачено", "Paid", "success"],
  "awaiting-review": ["Ждем отзыв", "Awaiting review", "default"],
  completed: ["Завершено", "Completed", "success"],
  canceled: ["Отменено", "Canceled", "danger"],
});

function getOrderStatusMeta(status) {
  const [ru, en, tone] = ORDER_STATUS_META[Object.hasOwn(ORDER_STATUS_META, status) ? status : "new"];
  return { label: t(ru, en), tone };
}

function getOrderStatusLabel(status) {
  return getOrderStatusMeta(status).label;
}

function getOrderCustomerDisplayName(order, emptyLabel = t("Клиент", "Customer")) {
  // The order projection supplies a placeholder when the source has no name.
  if (order.customerName === "Клиент" && order.entry && !order.entry.customerName) {
    return t(order.customerName, emptyLabel);
  }
  return order.customerName || emptyLabel;
}

function getOrderDialogAriaLabel(order) {
  return `${t("Открыть карточку заказа", "Open order details for")} ${getOrderCustomerDisplayName(order)}`;
}

function formatOrderDurationDisplay(label, minutes) {
  if (getAdminLanguage() !== "en") return label;
  const parts = splitOrderServiceDurationMinutes(minutes);
  if (!parts.hours && !parts.minutes) return label === "Не указана" ? "Not set" : label;
  return [parts.hours && `${parts.hours} hr`, parts.minutes && `${parts.minutes} min`].filter(Boolean).join(" ");
}

const ORDER_WEEKDAYS_EN = Object.freeze({ Вс: "Sun", Пн: "Mon", Вт: "Tue", Ср: "Wed", Чт: "Thu", Пт: "Fri", Сб: "Sat" });

function formatOrderScheduleDisplay(label) {
  if (getAdminLanguage() !== "en" || !label) return label;
  if (label === "Не указаны" || label === "Дата не указана") return "Not scheduled";
  if (label.startsWith("Время: ")) return `Time: ${label.slice("Время: ".length)}`;
  return label.replace(/^(\d{2}\/\d{2}\/\d{4}) \((Вс|Пн|Вт|Ср|Чт|Пт|Сб)\)/,
    (_, date, weekday) => `${date} (${ORDER_WEEKDAYS_EN[weekday]})`);
}

function escapeScriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

const ACQUISITION_SOURCES_EN = Object.freeze({
  google: "Google (website/search)",
  website: "Direct website",
  referral: "Referral",
  repeat: "Returning customer",
  other: "Other",
});

function createOrdersUiPrimitives(deps = {}) {
  const {
    ADMIN_MANUAL_ORDER_DIALOG_ID,
    ADMIN_ORDER_FREQUENCY_OPTIONS,
    ADMIN_ORDER_SERVICE_OPTIONS,
    ADMIN_ORDERS_PATH,
    buildOrdersReturnPath,
    escapeHtml,
    escapeHtmlAttribute,
    formatAdminPhoneNumber,
    formatStaffCountLabel,
    normalizeOrderStatus,
    normalizeString,
    renderAdminBadge,
    renderAdminDialogCloseButton,
    renderAdminPhoneInput,
    renderAdminPickerField,
    renderAdminSelectOptions,
    renderStaffAddressField,
  } = deps;

  function renderOrderServiceDurationInputs(options = {}) {
    const fieldPrefix = normalizeString(options.fieldPrefix, 120);
    const fieldIdBase = fieldPrefix ? `${fieldPrefix}-service-duration` : "admin-order-service-duration";
    const durationParts = splitOrderServiceDurationMinutes(options.serviceDurationMinutes);
    return `<div class="admin-form-grid admin-form-grid-three admin-form-grid-span-2">
      <label class="admin-label">
        ${t("Длительность (часы)", "Duration (hours)")}
        <input
          class="admin-input"
          type="number"
          name="serviceDurationHours"
          min="0"
          max="24"
          step="1"
          value="${escapeHtmlAttribute(String(durationParts.hours || ""))}"
          placeholder="2"
          id="${escapeHtmlAttribute(`${fieldIdBase}-hours`)}"
        >
      </label>
      <label class="admin-label">
        ${t("Длительность (минуты)", "Duration (minutes)")}
        <input
          class="admin-input"
          type="number"
          name="serviceDurationMinutes"
          min="0"
          max="59"
          step="1"
          value="${escapeHtmlAttribute(String(durationParts.minutes || ""))}"
          placeholder="30"
          id="${escapeHtmlAttribute(`${fieldIdBase}-minutes`)}"
        >
      </label>
      <label class="admin-label">
        ${t("Оценка времени", "Estimated duration")}
        <input
          class="admin-input"
          type="text"
          value="${escapeHtmlAttribute(
            options.serviceDurationLabel && options.serviceDurationLabel !== "Не указана"
              ? formatOrderDurationDisplay(options.serviceDurationLabel, options.serviceDurationMinutes)
              : normalizeString(options.emptyLabel, 120) || t("Укажите часы и минуты", "Enter hours and minutes")
          )}"
          readonly
          tabindex="-1"
          data-admin-service-duration-label="true"
        >
      </label>
    </div>`;
  }

  function renderOrderStatusBadge(status) {
    const normalized = normalizeOrderStatus(status, "new");
    const { label, tone } = getOrderStatusMeta(normalized === "policy" ? "new" : normalized);
    return renderAdminBadge(label, tone);
  }

  function renderOrderPaymentStatusBadge(status) {
    const normalized = normalizeString(status, 40).toLowerCase();
    if (normalized === "paid") return renderAdminBadge("Paid", "success");
    if (normalized === "partial") return renderAdminBadge("Partial", "outline");
    return renderAdminBadge("Unpaid", "danger");
  }

  function renderOrderPaymentMethodBadge(method) {
    const normalized = normalizeString(method, 40).toLowerCase();
    if (normalized === "cash") return renderAdminBadge("Cash", "outline");
    if (normalized === "zelle") return renderAdminBadge("Zelle", "outline");
    if (normalized === "venmo") return renderAdminBadge("Venmo", "outline");
    if (normalized === "check") return renderAdminBadge("Check", "outline");
    if (normalized === "card") return renderAdminBadge("Card", "outline");
    if (normalized === "invoice") return renderAdminBadge("Invoice", "outline");
    return renderAdminBadge("Payment method not set", "muted");
  }

  function renderOrdersMetric(label, value, copy, options = {}) {
    const className = options.emphasis
      ? "admin-orders-metric admin-orders-metric-emphasis"
      : "admin-orders-metric";

    return `<article class="${className}">
      <span class="admin-orders-metric-label">${escapeHtml(label)}</span>
      <strong class="admin-orders-metric-value">${escapeHtml(String(value))}</strong>
      <p class="admin-orders-metric-copy">${escapeHtml(copy)}</p>
    </article>`;
  }

  function renderOrderSnapshot(label, value, options = {}) {
    const className = options.wide
      ? "admin-order-snapshot admin-order-snapshot-wide"
      : "admin-order-snapshot";

    return `<div class="${className}">
      <span class="admin-order-snapshot-label">${escapeHtml(label)}</span>
      <p class="admin-order-snapshot-value">${escapeHtml(value)}</p>
    </div>`;
  }

  function getManualOrderClientContactId(client) {
    if (!client || !Array.isArray(client.entries)) return "";
    const entryWithContactId = client.entries.find((entry) => normalizeString(entry && entry.contactId, 120));
    return normalizeString(entryWithContactId && entryWithContactId.contactId, 120);
  }

  function formatManualOrderClientPhoneDigits(value) {
    let digits = normalizeString(value, 80).replace(/\D+/g, "");
    while (digits.length > 10 && digits.startsWith("1")) {
      digits = digits.slice(1);
    }
    return digits.slice(0, 10);
  }

  function buildManualOrderClientLookupPayload(clientRecords = []) {
    return (Array.isArray(clientRecords) ? clientRecords : [])
      .map((client) => {
        const phoneDigits = formatManualOrderClientPhoneDigits(client && client.phone);
        const secondaryPhoneDigits = formatManualOrderClientPhoneDigits(client && client.secondaryPhone);
        const phoneLabels = [phoneDigits, secondaryPhoneDigits]
          .filter(Boolean)
          .filter((value, index, values) => values.indexOf(value) === index)
          .map((value) => (formatAdminPhoneNumber ? formatAdminPhoneNumber(value) : value));
        const addresses = Array.isArray(client && client.addresses)
          ? client.addresses
              .map((addressRecord) => ({
                key: normalizeString(addressRecord && addressRecord.key, 500),
                address: normalizeString(addressRecord && addressRecord.address, 500),
                propertyType: normalizeString(addressRecord && addressRecord.propertyType, 40),
                squareFootage: normalizeString(addressRecord && addressRecord.squareFootage, 120),
                roomCount: normalizeString(addressRecord && addressRecord.roomCount, 120),
                bathroomCount: normalizeString(addressRecord && addressRecord.bathroomCount, 120),
                sizeDetails: normalizeString(addressRecord && addressRecord.sizeDetails, 250),
                pets: normalizeString(addressRecord && addressRecord.pets, 40),
                basementCleaning: normalizeString(addressRecord && addressRecord.basementCleaning, 40),
                notes: normalizeString(addressRecord && addressRecord.notes, 4000),
              }))
              .filter((addressRecord) => addressRecord.address)
          : [];

        if (addresses.length === 0 && client && client.address) {
          addresses.push({
            key: normalizeString(client.address, 500).toLowerCase(),
            address: normalizeString(client.address, 500),
            propertyType: "",
            squareFootage: "",
            roomCount: "",
            bathroomCount: "",
            sizeDetails: "",
            pets: "",
            basementCleaning: "",
            notes: "",
          });
        }

        return {
          key: normalizeString(client && client.key, 250),
          name: normalizeString(client && client.name, 250),
          phone: phoneDigits,
          phoneLabel: phoneLabels[0] || "",
          secondaryPhone: secondaryPhoneDigits,
          secondaryPhoneLabel: phoneLabels[1] || "",
          phoneLabels,
          email: normalizeString(client && client.email, 250).toLowerCase(),
          contactId: getManualOrderClientContactId(client),
          ...(profitabilityEnabled() ? { acquisitionSource: client.acquisitionSource || "" } : {}),
          automaticNotificationsEnabled: client && client.automaticNotificationsEnabled !== false,
          address: addresses[0] ? addresses[0].address : "",
          addresses,
        };
      })
      .filter((client) => client.name || client.phone || client.secondaryPhone || client.email || client.address)
      .slice(0, 250);
  }

  function renderManualOrderClientLookup(clientRecords = [], selection = {}) {
    const payload = buildManualOrderClientLookupPayload(clientRecords);
    const client = selection.client || {};
    const address = selection.address || {};
    const searchValue = [client.name, client.phoneLabel || client.phone].filter(Boolean).join(" • ");
    const details = [address.roomCount && `${t("Спальни", "Bedrooms")}: ${address.roomCount}`,
      address.bathroomCount && `${t("Санузлы", "Bathrooms")}: ${address.bathroomCount}`,
      address.squareFootage && `${t("Площадь", "Area")}: ${address.squareFootage} sq ft`].filter(Boolean).join(" • ");

    return `<div class="admin-manual-client-lookup admin-form-grid-span-2" data-admin-manual-client-lookup>
      <div class="admin-label">
        <label for="admin-manual-client-search">${t("Поиск существующего клиента", "Find an existing customer")}</label>
        <div class="admin-client-lookup-field">
          <input
            class="admin-input admin-client-lookup-input"
            id="admin-manual-client-search"
            value="${escapeHtmlAttribute(searchValue)}"
            type="search"
            autocomplete="off"
            placeholder="${escapeHtmlAttribute(t("Имя, телефон, email или адрес", "Name, phone, email, or address"))}"
            data-admin-manual-client-search
            aria-autocomplete="list"
            aria-expanded="false"
            aria-controls="admin-manual-client-suggestions"
          >
          <div
            class="admin-client-lookup-suggestions"
            id="admin-manual-client-suggestions"
            data-admin-manual-client-suggestions
            role="listbox"
            hidden
          ></div>
        </div>
      </div>
      <div class="admin-manual-client-selected" data-admin-manual-client-selected${client.key ? "" : " hidden"}>
        ${client.key ? `<strong class="admin-manual-client-selected-name">${escapeHtml(client.name)}</strong>
          <span class="admin-manual-client-selected-meta">${escapeHtml([client.phoneLabel || client.phone, client.email].filter(Boolean).join(" • "))}</span>
          <span class="admin-manual-client-selected-address">${escapeHtml(address.address || t("Адрес не указан", "No address provided"))}</span>
          ${details ? `<span class="admin-manual-client-selected-meta">${escapeHtml(details)}</span>` : ""}` : ""}
      </div>
      ${[
        ["selectedClientKey", "key", client.key],
        ["selectedClientContactId", "contact-id", client.contactId],
        ["selectedClientAutomaticNotificationsEnabled", "automatic-notifications-enabled", client.key ? client.automaticNotificationsEnabled === false ? "0" : "1" : ""],
        ["selectedClientAddress", "address", address.address],
        ["selectedClientAddressPropertyType", "address-property-type", address.propertyType],
        ["selectedClientAddressSquareFootage", "address-square-footage", address.squareFootage],
        ["selectedClientAddressRoomCount", "address-room-count", address.roomCount],
        ["selectedClientAddressBathroomCount", "address-bathroom-count", address.bathroomCount],
        ["selectedClientAddressSizeDetails", "address-size-details", address.sizeDetails],
        ["selectedClientAddressPets", "address-pets", address.pets],
        ["selectedClientAddressBasementCleaning", "address-basement-cleaning", address.basementCleaning],
        ["selectedClientAddressNotes", "address-notes", address.notes],
      ].map(([name, attribute, value]) => `<input type="hidden" name="${name}" data-admin-manual-client-${attribute} value="${escapeHtmlAttribute(value || "")}">`).join("")}
      <script type="application/json" data-admin-manual-client-data>${escapeScriptJson(payload)}</script>
    </div>`;
  }

  function renderManualOrderClientLookupScript() {
    return `<script>
      (() => {
        const bound = new WeakSet();
        window.__adminBindManualOrderClientLookup = (scope) => {
        const lookup = scope.querySelector("[data-admin-manual-client-lookup]");
        if (!lookup) return;

        const form = lookup.closest("form");
        const searchInput = lookup.querySelector("[data-admin-manual-client-search]");
        const suggestions = lookup.querySelector("[data-admin-manual-client-suggestions]");
        const selectedPanel = lookup.querySelector("[data-admin-manual-client-selected]");
        const dataNode = lookup.querySelector("[data-admin-manual-client-data]");
        if (!form || !searchInput || !suggestions || !selectedPanel || !dataNode) return;
        if (bound.has(lookup)) return;
        bound.add(lookup);

        let clients = [];
        try {
          clients = JSON.parse(dataNode.textContent || "[]");
        } catch {
          clients = [];
        }

        const hiddenFields = {
          key: lookup.querySelector("[data-admin-manual-client-key]"),
          contactId: lookup.querySelector("[data-admin-manual-client-contact-id]"),
          automaticNotificationsEnabled: lookup.querySelector("[data-admin-manual-client-automatic-notifications-enabled]"),
          address: lookup.querySelector("[data-admin-manual-client-address]"),
          propertyType: lookup.querySelector("[data-admin-manual-client-address-property-type]"),
          squareFootage: lookup.querySelector("[data-admin-manual-client-address-square-footage]"),
          roomCount: lookup.querySelector("[data-admin-manual-client-address-room-count]"),
          bathroomCount: lookup.querySelector("[data-admin-manual-client-address-bathroom-count]"),
          sizeDetails: lookup.querySelector("[data-admin-manual-client-address-size-details]"),
          pets: lookup.querySelector("[data-admin-manual-client-address-pets]"),
          basementCleaning: lookup.querySelector("[data-admin-manual-client-address-basement-cleaning]"),
          notes: lookup.querySelector("[data-admin-manual-client-address-notes]"),
        };

        const customerNameInput = form.elements.customerName;
        const customerPhoneInput = form.elements.customerPhone;
        const customerEmailInput = form.elements.customerEmail;
        const addressInput = form.elements.fullAddress;
        const acquisitionSourceInput = form.elements.acquisitionSource;
        let sourceClientKey = hiddenFields.key ? hiddenFields.key.value : "";

        function normalize(value) {
          return String(value || "").trim().toLowerCase();
        }

        function phoneDigits(value) {
          let digits = String(value || "").replace(/\\D+/g, "");
          while (digits.length > 10 && digits.startsWith("1")) {
            digits = digits.slice(1);
          }
          return digits.slice(0, 10);
        }

        function syncAcquisitionSource(selectedClient) {
          if (!acquisitionSourceInput) return;
          const currentPhone = phoneDigits(customerPhoneInput && customerPhoneInput.value);
          const currentEmail = normalize(customerEmailInput && customerEmailInput.value);
          const client = selectedClient || clients.find(candidate =>
            (currentPhone && [candidate.phone, candidate.secondaryPhone].some(value => phoneDigits(value) === currentPhone)) ||
            (currentEmail && normalize(candidate.email) === currentEmail)
          );
          const nextKey = client ? client.key : "";
          if (nextKey !== sourceClientKey || (!acquisitionSourceInput.value && client && client.acquisitionSource)) {
            acquisitionSourceInput.value = client ? client.acquisitionSource || "" : "";
          }
          sourceClientKey = nextKey;
          acquisitionSourceInput.required = !client;
          acquisitionSourceInput.options[0].textContent = client
            ? ${escapeScriptJson(t("Неизвестен (старый клиент)", "Unknown (existing customer)"))}
            : ${escapeScriptJson(t("Выберите источник", "Choose a source"))};
        }
        [customerPhoneInput, customerEmailInput].filter(Boolean).forEach(input =>
          input.addEventListener("input", () => syncAcquisitionSource())
        );
        syncAcquisitionSource(clients.find(client => client.key === sourceClientKey));

        function dispatchFieldInput(input) {
          if (!input) return;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }

        function getPrimaryAddress(client) {
          const addresses = Array.isArray(client && client.addresses) ? client.addresses : [];
          return addresses.find((addressRecord) => addressRecord && addressRecord.address) || {
            key: "",
            address: client && client.address ? client.address : "",
          };
        }

        function getClientAddresses(client) {
          const addresses = Array.isArray(client && client.addresses)
            ? client.addresses.filter((addressRecord) => addressRecord && addressRecord.address)
            : [];
          return addresses.length > 0 ? addresses : [getPrimaryAddress(client)].filter((addressRecord) => addressRecord.address);
        }

        function getClientSearchText(client) {
          const addresses = Array.isArray(client.addresses) ? client.addresses : [];
          return [
            client.name,
            client.phone,
            client.phoneLabel,
            client.secondaryPhone,
            client.secondaryPhoneLabel,
            ...(Array.isArray(client.phoneLabels) ? client.phoneLabels : []),
            client.email,
            client.address,
            ...addresses.map((addressRecord) => addressRecord && addressRecord.address),
          ].join(" ").toLowerCase();
        }

        const searchableClients = clients.map((client) => ({
          ...client,
          searchText: getClientSearchText(client),
          phoneDigits: [client.phone, client.secondaryPhone].map(phoneDigits).filter(Boolean).join(" "),
        }));

        function hideSuggestions() {
          suggestions.hidden = true;
          suggestions.replaceChildren();
          searchInput.setAttribute("aria-expanded", "false");
        }

        function setHiddenValue(key, value) {
          if (hiddenFields[key]) hiddenFields[key].value = value || "";
        }

        function renderSelectedClient(client, addressRecord) {
          selectedPanel.replaceChildren();
          const title = document.createElement("strong");
          title.className = "admin-manual-client-selected-name";
          title.textContent = client.name || ${escapeScriptJson(t("Клиент", "Customer"))};

          const meta = document.createElement("span");
          meta.className = "admin-manual-client-selected-meta";
          const phoneLabel = (Array.isArray(client.phoneLabels) && client.phoneLabels.length > 0)
            ? client.phoneLabels.join(" / ")
            : client.phoneLabel || client.phone;
          meta.textContent = [phoneLabel, client.email].filter(Boolean).join(" • ");

          const address = document.createElement("span");
          address.className = "admin-manual-client-selected-address";
          address.textContent = addressRecord && addressRecord.address ? addressRecord.address : ${escapeScriptJson(t("Адрес не указан", "No address provided"))};

          selectedPanel.append(title, meta, address);
          const details = document.createElement("span");
          details.className = "admin-manual-client-selected-meta";
          details.textContent = [addressRecord?.roomCount && ${escapeScriptJson(t("Спальни: ", "Bedrooms: "))} + addressRecord.roomCount,
            addressRecord?.bathroomCount && ${escapeScriptJson(t("Санузлы: ", "Bathrooms: "))} + addressRecord.bathroomCount,
            addressRecord?.squareFootage && ${escapeScriptJson(t("Площадь: ", "Area: "))} + addressRecord.squareFootage + " sq ft"].filter(Boolean).join(" • ");
          if (details.textContent) selectedPanel.append(details);
          selectedPanel.hidden = false;
        }

        function applyClient(client, addressRecord) {
          const selectedAddress = addressRecord && addressRecord.address ? addressRecord : getPrimaryAddress(client);
          if (customerNameInput) customerNameInput.value = client.name || "";
          if (customerPhoneInput) customerPhoneInput.value = phoneDigits(client.phone);
          if (customerEmailInput) customerEmailInput.value = client.email || "";
          if (addressInput) addressInput.value = selectedAddress.address || "";
          syncAcquisitionSource(client);

          setHiddenValue("key", client.key);
          setHiddenValue("contactId", client.contactId);
          setHiddenValue("automaticNotificationsEnabled", client.automaticNotificationsEnabled === false ? "0" : "1");
          setHiddenValue("address", selectedAddress.address);
          setHiddenValue("propertyType", selectedAddress.propertyType);
          setHiddenValue("squareFootage", selectedAddress.squareFootage);
          setHiddenValue("roomCount", selectedAddress.roomCount);
          setHiddenValue("bathroomCount", selectedAddress.bathroomCount);
          setHiddenValue("sizeDetails", selectedAddress.sizeDetails);
          setHiddenValue("pets", selectedAddress.pets);
          setHiddenValue("basementCleaning", selectedAddress.basementCleaning);
          setHiddenValue("notes", selectedAddress.notes);

          searchInput.value = [client.name, client.phoneLabel || client.phone].filter(Boolean).join(" • ");
          renderSelectedClient(client, selectedAddress);
          hideSuggestions();

          [customerNameInput, customerPhoneInput, customerEmailInput, addressInput].forEach(dispatchFieldInput);
        }

        function createSuggestionButton(client, addressRecord, index) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "admin-client-lookup-suggestion";
          button.setAttribute("role", "option");
          button.setAttribute("data-admin-manual-client-option", String(index));

          const main = document.createElement("span");
          main.className = "admin-client-lookup-suggestion-main";
          main.textContent = client.name || client.phoneLabel || client.email || ${escapeScriptJson(t("Клиент", "Customer"))};

          const meta = document.createElement("span");
          meta.className = "admin-client-lookup-suggestion-copy";
          const phoneLabel = (Array.isArray(client.phoneLabels) && client.phoneLabels.length > 0)
            ? client.phoneLabels.join(" / ")
            : client.phoneLabel || client.phone;
          meta.textContent = [phoneLabel, client.email, addressRecord && addressRecord.address]
            .filter(Boolean)
            .join(" • ");

          button.append(main, meta);
          button.addEventListener("click", () => applyClient(client, addressRecord));
          return button;
        }

        function renderSuggestions() {
          const query = normalize(searchInput.value);
          const queryDigits = phoneDigits(query);
          suggestions.replaceChildren();

          if (!query) {
            hideSuggestions();
            return;
          }

          const matches = [];
          for (const client of searchableClients) {
            const textMatches = client.searchText.includes(query);
            const phoneMatches = queryDigits && client.phoneDigits.includes(queryDigits);
            if (!textMatches && !phoneMatches) continue;

            const addresses = getClientAddresses(client);
            const addressMatches = addresses.filter((addressRecord) =>
              normalize(addressRecord.address).includes(query)
            );
            // A saved address is a distinct booking option. Do not hide the
            // third and later addresses when the client itself matches the
            // search; the overall suggestions list is already capped below.
            const addressOptions = addressMatches.length > 0 ? addressMatches : addresses;

            if (addressOptions.length === 0) {
              matches.push({ client, addressRecord: getPrimaryAddress(client) });
            } else {
              addressOptions.forEach((addressRecord) => matches.push({ client, addressRecord }));
            }

            if (matches.length >= 8) break;
          }

          matches.splice(8);

          if (matches.length === 0) {
            const empty = document.createElement("div");
            empty.className = "admin-client-lookup-empty";
            empty.textContent = ${escapeScriptJson(t("Клиент не найден", "Customer not found"))};
            suggestions.append(empty);
          } else {
            matches.forEach((match, index) => {
              suggestions.append(createSuggestionButton(match.client, match.addressRecord, index));
            });
          }

          suggestions.hidden = false;
          searchInput.setAttribute("aria-expanded", "true");
        }

        searchInput.addEventListener("input", renderSuggestions);
        searchInput.addEventListener("focus", renderSuggestions);
        searchInput.addEventListener("keydown", (event) => {
          if (event.key === "Escape") hideSuggestions();
        });

        document.addEventListener("click", (event) => {
          if (!lookup.contains(event.target)) hideSuggestions();
        });
        };
        window.__adminBindManualOrderClientLookup(document);
      })();
    </script>`;
  }

  function renderManualOrderEstimateDefaultsScript() {
    return `<script data-admin-manual-order-estimate-defaults>
      (() => {
        const bound = new WeakSet();
        window.__adminBindManualOrderEstimateDefaults = (dialog) => {
        const form = dialog && dialog.querySelector("form");
        if (!form) return;
        if (bound.has(form)) return;
        bound.add(form);

        const serviceTypeInput = form.querySelector('[name="serviceType"]');
        const durationHoursInput = form.querySelector('[name="serviceDurationHours"]');
        const durationMinutesInput = form.querySelector('[name="serviceDurationMinutes"]');
        const durationLabelInput = form.querySelector('[data-admin-service-duration-label="true"]');
        const totalPriceInput = form.querySelector('[name="totalPrice"]');
        const frequencyInput = form.querySelector('[name="frequency"]');
        if (!serviceTypeInput) return;

        function applyEstimateDefaults() {
          if (serviceTypeInput.value !== "free-in-home-estimate") return;
          if (durationHoursInput) durationHoursInput.value = "0";
          if (durationMinutesInput) durationMinutesInput.value = "30";
          if (durationLabelInput) durationLabelInput.value = ${escapeScriptJson(t("30 мин", "30 min"))};
          if (totalPriceInput) totalPriceInput.value = "0.00";
          if (frequencyInput) frequencyInput.value = "";
        }

        serviceTypeInput.addEventListener("change", applyEstimateDefaults);
        applyEstimateDefaults();
        };
        window.__adminBindManualOrderEstimateDefaults(document.getElementById(${escapeScriptJson(ADMIN_MANUAL_ORDER_DIALOG_ID)}));
      })();
    </script>`;
  }

  function renderManualOrderDraftScript() {
    return `<script data-admin-manual-order-draft>
      (() => {
        const bound = new WeakSet();
        window.__adminBindManualOrderDraft = (dialog) => {
        const form = dialog && dialog.querySelector("form");
        if (!dialog || !form || !window.sessionStorage) return;
        if (bound.has(form)) return;
        bound.add(form);

        const storageKey = "shynli:manual-order-draft:v1";
        const shouldRestore = dialog.getAttribute("data-admin-dialog-autopen") === "true" &&
          !dialog.hasAttribute("data-admin-client-prefill");

        function getDraftFields() {
          return Array.from(form.elements)
            .filter((field) => field && field.name && !["action", "returnTo"].includes(field.name))
            .map((field) => ({
              name: field.name,
              type: String(field.type || "").toLowerCase(),
              value: String(field.value || ""),
              checked: Boolean(field.checked),
            }));
        }

        function saveDraft() {
          try {
            window.sessionStorage.setItem(
              storageKey,
              JSON.stringify({
                savedAt: Date.now(),
                fields: getDraftFields(),
              })
            );
          } catch (error) {
            void error;
          }
        }

        if (!shouldRestore) {
          try {
            window.sessionStorage.removeItem(storageKey);
          } catch (error) {
            void error;
          }
        } else {
          try {
            const draft = JSON.parse(window.sessionStorage.getItem(storageKey) || "null");
            const isFresh =
              draft &&
              Number.isFinite(Number(draft.savedAt)) &&
              Date.now() - Number(draft.savedAt) < 2 * 60 * 60 * 1000;
            if (isFresh && Array.isArray(draft.fields)) {
              draft.fields.forEach((savedField) => {
                const field = Array.from(form.elements).find(
                  (candidate) => candidate && candidate.name === savedField.name
                );
                if (!field) return;
                if (savedField.type === "checkbox" || savedField.type === "radio") {
                  field.checked = Boolean(savedField.checked);
                } else {
                  field.value = String(savedField.value || "");
                }
                field.dispatchEvent(new Event("input", { bubbles: true }));
                field.dispatchEvent(new Event("change", { bubbles: true }));
              });
            }
          } catch (error) {
            void error;
          }
        }

        form.addEventListener("input", saveDraft);
        form.addEventListener("change", saveDraft);
        form.addEventListener("submit", saveDraft, true);
        };
        window.__adminBindManualOrderDraft(document.getElementById(${escapeScriptJson(ADMIN_MANUAL_ORDER_DIALOG_ID)}));
      })();
    </script>`;
  }

  function renderCreateManualOrderForm(options = {}) {
    const returnTo = buildOrdersReturnPath(options.returnTo || ADMIN_ORDERS_PATH);
    const client = options.selectedClient ? buildManualOrderClientLookupPayload([options.selectedClient])[0] : null;
    const address = client ? (options.selectedAddressKey
      ? client.addresses.find(address => address.key === options.selectedAddressKey)
      : client.addresses[0]) || {} : {};
    // Keep a directly selected client available even beyond the lookup's normal limit.
    const clientRecords = options.selectedClient
      ? [options.selectedClient, ...(options.clientRecords || []).filter(record => record.key !== options.selectedClient.key)]
      : options.clientRecords;

    return `<form class="admin-form-grid" method="post" action="${ADMIN_ORDERS_PATH}" data-admin-save-confirm="true">
      <input type="hidden" name="action" value="create-manual-order">
      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
      ${renderManualOrderClientLookup(clientRecords, { client, address })}
      ${profitabilityEnabled() ? `<label class="admin-label">${t("Источник", "Source")}<select class="admin-input" name="acquisitionSource"${client ? "" : " required"}><option value="">${client ? t("Неизвестен (старый клиент)", "Unknown (existing customer)") : t("Выберите источник", "Choose a source")}</option>${Object.entries(SOURCES).map(([id, label]) => `<option value="${id}"${client?.acquisitionSource === id ? " selected" : ""}>${escapeHtml(t(label, ACQUISITION_SOURCES_EN[id] || label))}</option>`).join("")}</select></label>` : ""}
      <div class="admin-form-grid admin-form-grid-two">
        <label class="admin-label">
          ${t("Имя клиента", "Customer name")}
          <input class="admin-input" type="text" name="customerName" value="${escapeHtmlAttribute(client?.name || "")}" placeholder="Emily Johnson" required>
        </label>
        ${renderAdminPhoneInput("customerPhone", client?.phone || "", {
          label: t("Телефон клиента", "Customer phone"),
          placeholder: "3125550199",
          required: true,
        })}
        <label class="admin-label">
          Email
          <input class="admin-input" type="email" name="customerEmail" value="${escapeHtmlAttribute(client?.email || "")}" placeholder="client@example.com">
        </label>
        <label class="admin-label">
          ${t("Тип уборки", "Service type")}
          <select class="admin-input" name="serviceType">
            ${renderAdminSelectOptions(ADMIN_ORDER_SERVICE_OPTIONS.map(option => option.value === "move-in/out"
              ? { ...option, label: t(option.label, "Move-in/out (needs clarification)") }
              : option), "standard")}
          </select>
        </label>
        ${renderAdminPickerField({
          pickerType: "date",
          fieldId: "admin-manual-order-selected-date",
          label: t("Дата уборки", "Cleaning date"),
          name: "selectedDate",
          displayValue: "",
          nativeValue: "",
          placeholder: "04/15/2026",
          pickerLabel: t("Выбрать дату уборки", "Choose cleaning date"),
        })}
        ${renderAdminPickerField({
          pickerType: "time",
          fieldId: "admin-manual-order-selected-time",
          label: t("Время уборки", "Cleaning time"),
          name: "selectedTime",
          displayValue: "",
          nativeValue: "",
          placeholder: "1:30 PM",
          pickerLabel: t("Выбрать время уборки", "Choose cleaning time"),
        })}
        ${renderOrderServiceDurationInputs({
          fieldPrefix: "admin-manual-order",
          serviceDurationMinutes: 0,
          serviceDurationLabel: "",
          emptyLabel: t("Можно указать позже", "Can be set later"),
        })}
        <label class="admin-label">
          ${t("Повторяемость", "Frequency")}
          <select class="admin-input" name="frequency">
            ${renderAdminSelectOptions(ADMIN_ORDER_FREQUENCY_OPTIONS, "", "Not set")}
          </select>
        </label>
        <label class="admin-label">
          ${t("Сумма заказа", "Order total")}
          <input class="admin-input" type="text" name="totalPrice" inputmode="decimal" placeholder="240.00">
        </label>
      </div>
      ${renderStaffAddressField({
        id: "admin-manual-order-address",
        name: "fullAddress",
        value: address.address || "",
        placeholder: "215 North Elm Street, Naperville, IL 60563",
        required: true,
      })}
      <div class="admin-inline-actions">
        <button class="admin-button" type="submit">${t("Создать заказ", "Create order")}</button>
        <button class="admin-button admin-button-secondary" type="button" data-admin-dialog-close="${ADMIN_MANUAL_ORDER_DIALOG_ID}">${t("Отмена", "Cancel")}</button>
      </div>
      <p class="admin-helper-copy">${t("Используйте форму для заказов, которые пришли не через заявку на сайте.", "Use this form for orders that did not come through a website request.")}</p>
    </form>`;
  }

  function renderCreateManualOrderDialog(options = {}) {
    const autoOpenAttr = options.autoOpen ? ' data-admin-dialog-autopen="true"' : "";

    return `<dialog class="admin-dialog admin-dialog-wide" id="${ADMIN_MANUAL_ORDER_DIALOG_ID}"${autoOpenAttr}${options.clientPrefillRequested ? ' data-admin-client-prefill="true"' : ""} data-admin-dialog-dirty-confirm="true" data-admin-dialog-dirty-message="${escapeHtmlAttribute(t("В форме есть несохранённые данные. Закрыть окно и сбросить их?", "This form has unsaved changes. Close it and discard them?"))}" aria-labelledby="admin-manual-order-create-title">
      <div class="admin-dialog-panel">
        <div class="admin-dialog-head">
          <div class="admin-dialog-copy-block">
            <p class="admin-card-eyebrow">${t("Заказы", "Orders")}</p>
            <h2 class="admin-dialog-title" id="admin-manual-order-create-title">${t("Добавить заказ вручную", "Add order manually")}</h2>
            <p class="admin-dialog-copy">${t("Создайте заказ сразу в рабочей таблице, если он пришёл не через заявку.", "Create an order directly in the orders table without a website request.")}</p>
          </div>
          ${renderAdminDialogCloseButton(ADMIN_MANUAL_ORDER_DIALOG_ID)}
        </div>
        ${renderCreateManualOrderForm(options)}
        ${options.includeRuntime === false ? "" : renderManualOrderRuntimeScript()}
      </div>
    </dialog>`;
  }

  function renderManualOrderRuntimeScript() {
    return renderManualOrderClientLookupScript() + renderManualOrderEstimateDefaultsScript() + renderManualOrderDraftScript() + `<script>
      window.__adminBindManualOrderDialogContent = (dialog) => {
        if (!dialog || dialog.id !== ${escapeScriptJson(ADMIN_MANUAL_ORDER_DIALOG_ID)}) return;
        window.__adminBindManualOrderClientLookup(dialog);
        window.__adminBindManualOrderEstimateDefaults(dialog);
        window.__adminBindManualOrderDraft(dialog);
      };
    </script>`;
  }

  function getOrderDialogId(orderId) {
    const normalized = normalizeString(orderId, 120);
    const safeSuffix = normalized.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "");
    return `admin-order-detail-dialog-${safeSuffix || "record"}`;
  }

  function getOrderAssignedLabel(order, planningItem, emptyLabel = t("Не назначен", "Unassigned")) {
    const planningTeamLabel =
      planningItem && planningItem.assignedStaff.length > 0
        ? planningItem.assignedStaff.map((staffRecord) => staffRecord.name).join(", ")
        : "";
    return planningTeamLabel || order.assignedStaff || emptyLabel;
  }

  function parseOrderAssignedStaffNames(value, maxItems = 8) {
    const rawItems = Array.isArray(value) ? value : String(value || "").split(",");
    const seen = new Set();
    const output = [];

    for (const item of rawItems) {
      const normalized = normalizeString(item, 120);
      if (!normalized || seen.has(normalized.toLowerCase())) continue;
      seen.add(normalized.toLowerCase());
      output.push(normalized);
      if (output.length >= maxItems) break;
    }

    return output;
  }

  function filterOrderAssignedStaffNames(value, hiddenStaffNames = new Set()) {
    const normalizedHiddenStaffNames =
      hiddenStaffNames instanceof Set ? hiddenStaffNames : new Set();
    return parseOrderAssignedStaffNames(value).filter(
      (name) => !normalizedHiddenStaffNames.has(name.toLowerCase())
    );
  }

  function decorateOrderForPlanning(order, planningByEntryId, hiddenStaffNames) {
    const planningItem = planningByEntryId.get(order.id) || null;
    const visibleAssignedStaff = filterOrderAssignedStaffNames(order.assignedStaff, hiddenStaffNames);
    if (!planningItem) {
      return {
        ...order,
        assignedStaff: visibleAssignedStaff.join(", "),
        isAssigned: visibleAssignedStaff.length > 0,
      };
    }

    const assignedTeamLabel =
      planningItem.assignedStaff.length > 0
        ? planningItem.assignedStaff.map((staffRecord) => staffRecord.name).join(", ")
        : "";

    return {
      ...order,
      assignedStaff: assignedTeamLabel || visibleAssignedStaff.join(", "),
      isAssigned: Boolean(assignedTeamLabel || visibleAssignedStaff.length > 0),
      scheduleLabel: planningItem.scheduleLabel || order.scheduleLabel,
      hasSchedule: planningItem.hasSchedule || order.hasSchedule,
      planningItem,
    };
  }

  function getOrderResponsibleOptions(order, staffRecords = [], planningItem = null) {
    const assignedValues = [
      ...parseOrderAssignedStaffNames(order && order.assignedStaff),
      ...parseOrderAssignedStaffNames(
        planningItem && Array.isArray(planningItem.assignedStaff) && planningItem.assignedStaff.length > 0
          ? planningItem.assignedStaff.map((staffRecord) => normalizeString(staffRecord && staffRecord.name, 120))
          : []
      ),
    ];
    const optionMap = new Map();

    for (const record of Array.isArray(staffRecords) ? staffRecords : []) {
      const name = normalizeString(record && record.name, 120);
      if (!name) continue;
      const status = normalizeString(record && record.status, 40).toLowerCase();
      if (status === "active" || assignedValues.includes(name)) {
        optionMap.set(name.toLowerCase(), name);
      }
    }

    for (const value of assignedValues) {
      optionMap.set(value.toLowerCase(), value);
    }

    return Array.from(optionMap.values()).sort((left, right) =>
      left.localeCompare(right, "en", { sensitivity: "base" })
    );
  }

  function formatOrderAssignedStaffSummary(values = [], options = {}) {
    const emptyLabel = normalizeString(options.emptyLabel, 120) || t("Не назначен", "Unassigned");
    const preferCount = options.preferCount === true;
    const maxVisible = Number.isFinite(options.maxVisible)
      ? Math.max(1, Math.min(4, Math.floor(options.maxVisible)))
      : 2;
    const normalizedValues = Array.isArray(values)
      ? values.map((value) => normalizeString(value, 120)).filter(Boolean)
      : [];

    if (normalizedValues.length === 0) return emptyLabel;
    if (normalizedValues.length === 1) return normalizedValues[0];
    if (preferCount) return getAdminLanguage() === "en"
      ? `${normalizedValues.length} crew members`
      : formatStaffCountLabel(normalizedValues.length);
    if (normalizedValues.length <= maxVisible) return normalizedValues.join(", ");

    const hiddenCount = normalizedValues.length - maxVisible;
    return `${normalizedValues.slice(0, maxVisible).join(", ")} +${hiddenCount}`;
  }

  function renderOrderResponsibleSelect(order, options = {}) {
    const planningItem = options.planningItem || null;
    const selectableStaff = getOrderResponsibleOptions(order, options.staffRecords || [], planningItem);
    const selectedValues = parseOrderAssignedStaffNames(
      order && order.assignedStaff
        ? order.assignedStaff
        : planningItem && Array.isArray(planningItem.assignedStaff) && planningItem.assignedStaff.length > 0
          ? planningItem.assignedStaff.map((staffRecord) => normalizeString(staffRecord && staffRecord.name, 120))
          : []
    );
    const selectedLookup = new Set(selectedValues.map((value) => value.toLowerCase()));
    const selectedLabel = formatOrderAssignedStaffSummary(selectedValues, {
      emptyLabel: t("Не назначен", "Unassigned"),
      preferCount: true,
    });
    const optionsMarkup =
      selectableStaff.length > 0
        ? selectableStaff
            .map((staffName) => `<label class="admin-order-multiselect-option">
              <input class="admin-order-multiselect-checkbox" type="checkbox" name="assignedStaff" value="${escapeHtmlAttribute(staffName)}"${selectedLookup.has(staffName.toLowerCase()) ? " checked" : ""}>
              <span>${escapeHtml(staffName)}</span>
            </label>`)
            .join("")
        : `<div class="admin-order-multiselect-empty">${t("Добавьте активных сотрудников в разделе staff, чтобы переназначить заказ.", "Add active staff in Staff before reassigning this order.")}</div>`;

    return `<details
      class="admin-order-multiselect"
      data-admin-order-multiselect="true"
      data-admin-order-multiselect-empty-label="${escapeHtmlAttribute(t("Не назначен", "Unassigned"))}"
      data-admin-order-multiselect-max-visible="2"
    >
      <summary class="admin-input admin-order-multiselect-trigger" aria-haspopup="listbox" aria-expanded="false">
        <span class="admin-order-multiselect-value">${escapeHtml(selectedLabel)}</span>
        <span class="admin-order-multiselect-icon" aria-hidden="true">
          <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
            <path d="M5.25 7.5 10 12.25 14.75 7.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>
          </svg>
        </span>
      </summary>
      <div class="admin-order-multiselect-panel" role="listbox" aria-multiselectable="true">
        <input type="hidden" name="assignedStaff" value="">
        <div class="admin-order-multiselect-list">
          ${optionsMarkup}
        </div>
      </div>
    </details>`;
  }

  return {
    renderOrderStatusBadge,
    renderOrderPaymentStatusBadge,
    renderOrderPaymentMethodBadge,
    renderOrdersMetric,
    renderOrderSnapshot,
    renderCreateManualOrderForm,
    renderCreateManualOrderDialog,
    renderManualOrderRuntimeScript,
    renderOrderServiceDurationInputs,
    getOrderDialogId,
    getOrderAssignedLabel,
    parseOrderAssignedStaffNames,
    filterOrderAssignedStaffNames,
    decorateOrderForPlanning,
    getOrderResponsibleOptions,
    formatOrderAssignedStaffSummary,
    renderOrderResponsibleSelect,
    formatAdminPhoneNumber,
  };
}

module.exports = {
  escapeScriptJson,
  formatOrderDurationDisplay,
  formatOrderScheduleDisplay,
  getOrderStatusMeta,
  getOrderStatusLabel,
  getOrderCustomerDisplayName,
  getOrderDialogAriaLabel,
  createOrdersUiPrimitives,
};
