"use strict";

const { t, getAdminLanguage } = require("../interface-language");

const { renderCreateClientDialog } = require("./create-client-dialog");
const { paginateAdminList, listReturnUrl, renderAdminListPager, renderAdminListFragment } = require("../list-pagination");
const { ADMIN_LIST_PAGINATION_SCRIPT } = require("../list-pagination-script");
const { firstKnownOrderSource } = require("../manual-order-source");

function createClientsPageRenderer(deps = {}) {
  const {
    ADMIN_CLIENTS_PATH,
    CLIENTS_QUOTE_OPS_PAGE_LIMIT,
    buildAdminRedirectPath,
    buildStaffPlanningContext,
    collectAdminClientRecords,
    escapeHtml,
    escapeHtmlAttribute,
    escapeHtmlText,
    filterAdminClientRecords,
    formatAdminDateTime,
    formatAdminPhoneNumber,
    formatAdminServiceLabel,
    formatCurrencyAmount,
    formatClientRequestCountLabel,
    getAdminClientAvatarInitials,
    getAdminClientAvatarToneClass,
    getAdminClientsFilters,
    getWorkspaceAccessContext,
    isOrderCreatedEntry,
    renderAdminAppSidebar,
    renderAdminBadge,
    renderAdminCard,
    renderAdminClientAddressPreview,
    renderAdminClientDetailDialog,
    renderAdminClientStatusBadge,
    renderAdminHiddenInput,
    renderAdminDialogCloseButton,
    renderAdminLayout,
    renderClientsNotice,
    renderStaffAddressAutocompleteScript,
  } = deps;

  async function renderClientsPage(req, config, quoteOpsLedger, staffStore, adminRuntime = {}) {
    void config;
    const { reqUrl, filters } = getAdminClientsFilters(req);
    let allEntries = Array.isArray(adminRuntime.clientPageEntries) ? adminRuntime.clientPageEntries : quoteOpsLedger
      ? await quoteOpsLedger.listEntries({ limit: CLIENTS_QUOTE_OPS_PAGE_LIMIT })
      : [];
    let clientRecords = collectAdminClientRecords(allEntries);
    let filteredClients = filterAdminClientRecords(clientRecords, filters);
    const summaryClient = filters.client ? filteredClients.find(client => client.key === filters.client) : null;
    if (summaryClient && allEntries.some(entry => entry.isAdminDirectorySummary)) {
      const fullEntries = await quoteOpsLedger.listClientDetailEntries(summaryClient.entries.map(entry => entry.id));
      const fullById = new Map(fullEntries.map(entry => [entry.id, entry]));
      allEntries = allEntries.map(entry => fullById.get(entry.id) || entry);
      clientRecords = collectAdminClientRecords(allEntries);
      filteredClients = filterAdminClientRecords(clientRecords, filters);
    }
    const staffSnapshot = summaryClient && staffStore ? await staffStore.getSnapshot() : { staff: [], assignments: [] };
    const planningByEntryId = summaryClient ? buildStaffPlanningContext(allEntries, staffSnapshot).orderItemsByEntryId : new Map();
    const clientsWithEmail = clientRecords.filter((client) => Boolean(client.email)).length;
    const repeatClients = clientRecords.filter((client) => client.requestCount > 1).length;
    const permanentClients = clientRecords.filter((client) => client.lifecycleSegment === "permanent").length;
    const oneTimeClients = clientRecords.filter((client) => client.lifecycleSegment === "one-time").length;
    const regularClients = clientRecords.filter((client) => client.serviceSegment === "regular").length;
    const nonRegularClients = clientRecords.filter((client) => client.serviceSegment === "nonregular").length;
    const mixedClients = clientRecords.filter((client) => client.serviceSegment === "mixed").length;
    const lifecycleFilter = ["permanent", "one-time"].includes(filters.lifecycle) ? filters.lifecycle : "all";
    const serviceSegmentFilter = ["regular", "nonregular", "mixed"].includes(filters.serviceSegment)
      ? filters.serviceSegment
      : "all";
    const hasSearchQuery = Boolean(filters.q);
    const hasSegmentFilters = lifecycleFilter !== "all" || serviceSegmentFilter !== "all";
    const hasAdvancedFilters = Boolean(filters.name || filters.email || filters.phone || hasSegmentFilters);
    const hasActiveFilters = hasSearchQuery || hasAdvancedFilters;
    const selectedClient = filters.client ? filteredClients.find((client) => client.key === filters.client) || null : null;
    if (selectedClient && !selectedClient.hasAcquisitionSourcePreference && adminRuntime.profitabilityStore &&
        typeof isOrderCreatedEntry === "function") {
      try {
        const sources = new Map((await adminRuntime.profitabilityStore.listSources()).map(item => [item.id, item.source]));
        selectedClient.acquisitionSource = firstKnownOrderSource(selectedClient.entries.filter(isOrderCreatedEntry), sources);
      } catch { /* A private finance outage must not block the client profile. */ }
    }
    const selectedClientKey = selectedClient ? selectedClient.key : "";
    const selectedAddressRecord =
      selectedClient && Array.isArray(selectedClient.addresses)
        ? selectedClient.addresses.find((addressRecord) => addressRecord.key === filters.addressKey) || selectedClient.addresses[0] || null
        : null;
    const currentReturnTo = listReturnUrl(reqUrl);
    const resetHref = buildAdminRedirectPath(ADMIN_CLIENTS_PATH, {
      q: "",
      name: "",
      email: "",
      phone: "",
      lifecycle: "",
      serviceSegment: "",
      client: "",
      addressKey: "",
    });
    const closeDetailHref = buildAdminRedirectPath(ADMIN_CLIENTS_PATH, {
      q: filters.q,
      name: filters.name,
      email: filters.email,
      phone: filters.phone,
      lifecycle: lifecycleFilter !== "all" ? lifecycleFilter : "",
      serviceSegment: serviceSegmentFilter !== "all" ? serviceSegmentFilter : "",
      client: "",
      addressKey: "",
    });
    const emptyStateMessage = clientRecords.length === 0
      ? t("Пока клиентов нет.", "No clients yet.")
      : t("По текущим фильтрам клиентов не найдено.", "No clients match the current filters.");
    const accessContext = getWorkspaceAccessContext(adminRuntime);
    const lifecycleFilterLabels = {
      all: t("Все клиенты", "All clients"),
      permanent: t("Постоянные", "Recurring"),
      "one-time": t("Одноразовые", "One-time"),
    };
    const serviceSegmentFilterLabels = {
      all: t("Все уборки", "All cleanings"),
      regular: t("Регулярные", "Recurring"),
      nonregular: t("Нерегулярные", "Non-recurring"),
      mixed: t("Смешанные", "Mixed"),
    };

    function normalizeClientFilterParam(value) {
      return value && value !== "all" ? value : "";
    }

    function normalizeClientTableValue(value, maxLength = 0) {
      const text = typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
      return maxLength > 0 && text.length > maxLength ? text.slice(0, maxLength) : text;
    }

    function buildClientListHref(overrides = {}) {
      const nextLifecycle = Object.prototype.hasOwnProperty.call(overrides, "lifecycle")
        ? overrides.lifecycle
        : lifecycleFilter;
      const nextServiceSegment = Object.prototype.hasOwnProperty.call(overrides, "serviceSegment")
        ? overrides.serviceSegment
        : serviceSegmentFilter;
      return buildAdminRedirectPath(ADMIN_CLIENTS_PATH, {
        q: filters.q,
        name: filters.name,
        email: filters.email,
        phone: filters.phone,
        lifecycle: normalizeClientFilterParam(nextLifecycle),
        serviceSegment: normalizeClientFilterParam(nextServiceSegment),
        client: "",
        addressKey: "",
      });
    }

    function renderClientSegmentLink(label, count, overrides = {}, active = false) {
      const className = active ? "admin-button admin-button-secondary" : "admin-link-button admin-button-secondary";
      return `<a class="${className}" href="${escapeHtmlAttribute(buildClientListHref(overrides))}">${escapeHtml(`${label}: ${count}`)}</a>`;
    }

    const { client: ignoredClient, addressKey: ignoredAddress, ...listFilters } = filters;
    const page = paginateAdminList(filteredClients, { id: "clients", filters: listFilters, url: reqUrl, key: client => client.key });
    const isEnglish = getAdminLanguage() === "en";
    const clientRows = page.rows.map(client => {
      const clientName = client.name || t("Клиент", "Client");
      const lifecycleLabel = isEnglish ? ({ permanent: "Recurring client", "one-time": "One-time client", "no-orders": "No orders" })[client.lifecycleSegment] || client.lifecycleSegmentLabel : client.lifecycleSegmentLabel;
      const serviceLabel = isEnglish ? ({ regular: "Recurring cleanings", nonregular: "Non-recurring cleanings", mixed: "Mixed cleanings", unknown: "Cleaning type unknown" })[client.serviceSegment] || client.serviceSegmentLabel : client.serviceSegmentLabel;
      const requestCountLabel = isEnglish ? `${client.requestCount} ${client.requestCount === 1 ? "request" : "requests"}` : formatClientRequestCountLabel(client.requestCount);
      const rowHref = buildAdminRedirectPath(ADMIN_CLIENTS_PATH, {
        ...listFilters, client: client.key,
      });
      const phoneLabels = [client.phone, client.secondaryPhone]
        .map(value => normalizeClientTableValue(value, 80)).filter(Boolean)
        .filter((value, index, values) => {
          const phoneKey = value.replace(/\D+/g, "");
          return phoneKey && values.findIndex(candidate => candidate.replace(/\D+/g, "") === phoneKey) === index;
        }).map(value => formatAdminPhoneNumber(value) || value);
      return `<tr class="admin-table-row-clickable${client.key === selectedClientKey ? " admin-table-row-active" : ""}"
        data-admin-list-key="${escapeHtmlAttribute(client.key)}" data-admin-row-href="${escapeHtmlAttribute(rowHref)}"
        tabindex="0" role="link" aria-label="${escapeHtmlAttribute(`${t("Открыть карточку клиента", "Open client profile for")} ${clientName}`)}">
        <td><div class="admin-client-table-cell">
          <span class="admin-client-avatar ${getAdminClientAvatarToneClass(client.key)}">${escapeHtml(getAdminClientAvatarInitials(client.name || client.email || client.phone || t("Клиент", "Client")))}</span>
          <div class="admin-table-stack">
            <a class="admin-table-link" href="${escapeHtmlAttribute(rowHref)}">${escapeHtml(clientName)}</a>
            <span class="admin-table-muted">${client.requestCount ? `${escapeHtml(requestCountLabel)} • ` : ""}${escapeHtml(lifecycleLabel)}${client.requestCount ? ` • ${escapeHtml(serviceLabel)}` : ""}</span>
          </div>
        </div></td>
        <td>${phoneLabels.length
          ? `<div class="admin-table-cell-stack"><span class="admin-table-strong">${escapeHtml(phoneLabels[0])}</span>${phoneLabels[1] ? `<span class="admin-table-muted">${t("2-й", "Alt.")}: ${escapeHtml(phoneLabels[1])}</span>` : ""}</div>`
          : `<span class="admin-table-muted">${t("Не указан", "Not provided")}</span>`}</td>
        <td>${renderAdminClientAddressPreview(client)}</td>
        <td><div class="admin-table-cell-stack">
          <span class="admin-table-strong">${escapeHtml(client.requestCount ? formatAdminServiceLabel(client.latestService) : t("Без заказов", "No orders"))}</span>
          <span class="admin-table-muted">${escapeHtml(formatAdminDateTime(client.latestCreatedAt))}</span>
          <span class="admin-inline-badge-row">${renderAdminClientStatusBadge(client.latestStatus)}${renderAdminBadge(lifecycleLabel, client.lifecycleSegmentTone)}${renderAdminBadge(serviceLabel, client.serviceSegmentTone)}</span>
        </div></td>
        <td class="admin-table-number"><div class="admin-table-cell-stack"><span class="admin-table-strong">${escapeHtml(formatCurrencyAmount(client.pastVisitRevenue))}</span></div></td>
      </tr>`;
    }).join("");
    if (reqUrl.searchParams.get("fragment") === "list") {
      if (reqUrl.searchParams.get("list") !== page.id) page.error = true;
      return renderAdminListFragment(page, clientRows, { table: true });
    }

    return renderAdminLayout(
      t("Клиенты", "Clients"),
      `${renderClientsNotice(req)}
        <div class="admin-clients-layout">
          ${renderAdminCard(
            false,
            false,
            `<div class="admin-clients-workspace" id="admin-clients-workspace">
              <form
                class="admin-clients-search-form"
                method="get"
                action="${ADMIN_CLIENTS_PATH}"
                data-admin-auto-submit="true"
                data-admin-auto-submit-delay="600"
                data-admin-auto-submit-min-length="2"
                data-admin-auto-submit-restore-focus="true"
                data-admin-auto-submit-scroll-target="#admin-clients-workspace"
                data-admin-auto-submit-scroll-offset="18"
              >
                ${renderAdminHiddenInput("name", filters.name)}
                ${renderAdminHiddenInput("email", filters.email)}
                ${renderAdminHiddenInput("phone", filters.phone)}
                ${renderAdminHiddenInput("lifecycle", lifecycleFilter !== "all" ? lifecycleFilter : "")}
                ${renderAdminHiddenInput("serviceSegment", serviceSegmentFilter !== "all" ? serviceSegmentFilter : "")}
                <label class="admin-clients-search-box">
                  <span class="admin-clients-search-icon" aria-hidden="true">⌕</span>
                  <input
                    class="admin-input admin-clients-search-input"
                    type="search"
                    name="q"
                    value="${escapeHtmlText(filters.q)}"
                    placeholder="${escapeHtmlAttribute(t("Поиск по имени, email или телефону", "Search by name, email or phone"))}"
                  >
                </label>
                <button class="admin-sr-only" type="submit">${t("Обновить поиск", "Update search")}</button>
                ${hasActiveFilters ? `<a class="admin-clients-toolbar-link" href="${resetHref}">${t("Очистить", "Clear")}</a>` : ""}
              </form>
              <div class="admin-clients-segment-strip" aria-label="${escapeHtmlAttribute(t("Разбивка клиентов", "Client segments"))}">
                <div class="admin-clients-segment-group">
                  <span class="admin-action-hint">${t("Клиенты", "Clients")}</span>
                  ${renderClientSegmentLink(t("Все", "All"), clientRecords.length, { lifecycle: "all" }, lifecycleFilter === "all")}
                  ${renderClientSegmentLink(t("Постоянные", "Recurring"), permanentClients, { lifecycle: "permanent" }, lifecycleFilter === "permanent")}
                  ${renderClientSegmentLink(t("Одноразовые", "One-time"), oneTimeClients, { lifecycle: "one-time" }, lifecycleFilter === "one-time")}
                </div>
                <div class="admin-clients-segment-group">
                  <span class="admin-action-hint">${t("Уборки", "Cleanings")}</span>
                  ${renderClientSegmentLink(t("Все", "All"), clientRecords.length, { serviceSegment: "all" }, serviceSegmentFilter === "all")}
                  ${renderClientSegmentLink(t("Регулярные", "Recurring"), regularClients, { serviceSegment: "regular" }, serviceSegmentFilter === "regular")}
                  ${renderClientSegmentLink(t("Нерегулярные", "Non-recurring"), nonRegularClients, { serviceSegment: "nonregular" }, serviceSegmentFilter === "nonregular")}
                  ${mixedClients ? renderClientSegmentLink(t("Смешанные", "Mixed"), mixedClients, { serviceSegment: "mixed" }, serviceSegmentFilter === "mixed") : ""}
                </div>
              </div>
              <div class="admin-clients-meta-row">
                <div class="admin-clients-meta-main">
                  <p class="admin-clients-summary-copy">
                    ${t("Найдено", "Found")} ${escapeHtml(String(filteredClients.length))} ${t("из", "of")} ${escapeHtml(String(clientRecords.length))} ${t("клиентов.", "clients.")}
                    ${hasActiveFilters ? t("С учётом текущего запроса.", "Based on the current search.") : ""}
                  </p>
                  <div class="admin-badge-row admin-badge-row-inline admin-clients-active-badges">
                    ${hasSearchQuery ? renderAdminBadge(`${t("Поиск", "Search")}: ${filters.q}`, "outline") : ""}
                    ${filters.name ? renderAdminBadge(`${t("Имя", "Name")}: ${filters.name}`, "outline") : ""}
                    ${filters.email ? renderAdminBadge(`Email: ${filters.email}`, "outline") : ""}
                    ${filters.phone ? renderAdminBadge(`${t("Телефон", "Phone")}: ${filters.phone}`, "outline") : ""}
                    ${lifecycleFilter !== "all" ? renderAdminBadge(`${t("Тип клиента", "Client type")}: ${lifecycleFilterLabels[lifecycleFilter]}`, "outline") : ""}
                    ${serviceSegmentFilter !== "all" ? renderAdminBadge(`${t("Тип уборок", "Cleaning type")}: ${serviceSegmentFilterLabels[serviceSegmentFilter]}`, "outline") : ""}
                    ${renderAdminBadge(`${t("Постоянные", "Recurring")}: ${permanentClients}`, "outline")}
                    ${renderAdminBadge(`${t("Одноразовые", "One-time")}: ${oneTimeClients}`, "outline")}
                    ${renderAdminBadge(`${t("Регулярные", "Recurring")}: ${regularClients}`, "outline")}
                    ${renderAdminBadge(`${t("Нерегулярные", "Non-recurring")}: ${nonRegularClients}`, "outline")}
                    ${repeatClients ? renderAdminBadge(`${t("Повторные", "Repeat")}: ${repeatClients}`, "outline") : ""}
                    ${clientsWithEmail ? renderAdminBadge(`${t("С email", "With email")}: ${clientsWithEmail}`, "outline") : ""}
                  </div>
                </div>
                <span class="admin-action-hint admin-clients-meta-hint">${selectedClient ? t("Профиль открыт в отдельном окне.", "The profile is open in a separate dialog.") : t("Клик по строке открывает профиль.", "Select a row to open the profile.")}</span>
              </div>
            ${filteredClients.length > 0
              ? `<div style="min-width:0" data-admin-list-id="clients" data-admin-list-total="${page.total}" data-admin-list-start="${page.start}"><div class="admin-table-wrap admin-clients-table-wrap">
                  <table class="admin-table admin-clients-table">
                    <colgroup>
                      <col style="width:26%">
                      <col style="width:16%">
                      <col style="width:24%">
                      <col style="width:22%">
                      <col style="width:12%">
                    </colgroup>
                    <thead>
                      <tr>
                        <th>${t("Клиент", "Client")}</th>
                        <th>${t("Телефон", "Phone")}</th>
                        <th>${t("Адрес", "Address")}</th>
                        <th>${t("Последняя заявка", "Latest request")}</th>
                        <th>${t("Сумма прошедших", "Past visit revenue")}</th>
                      </tr>
                    </thead>
                    <tbody data-admin-list-rows="true">${clientRows}</tbody>
                  </table>
                </div>${renderAdminListPager(page)}</div>`
              : `<div class="admin-empty-state">${emptyStateMessage}</div>`}
            ${selectedClient
              ? renderAdminClientDetailDialog(selectedClient, currentReturnTo, {
                  req,
                  closeHref: closeDetailHref,
                  activeAddressRecord: selectedAddressRecord,
                  planningByEntryId,
                  leadConnectorConfigured: adminRuntime && adminRuntime.leadConnectorConfigured,
                  canEdit: accessContext.canEdit,
                })
              : ""}
            </div>`,
            { eyebrow: false, className: "admin-clients-card" }
          )}
        </div>
        ${accessContext.canEdit ? renderCreateClientDialog({
          autoOpen: reqUrl.searchParams.get("createClient") === "1",
          closeButton: renderAdminDialogCloseButton("admin-client-create-dialog", t("Закрыть", "Close add client dialog")),
        }) : ""}`,
      {
        kicker: false,
        heroActions: accessContext.canEdit
          ? `<button class="admin-button" type="button" data-admin-dialog-open="admin-client-create-dialog">${t("Добавить клиента", "Add client")}</button>` : "",
        subtitle: t("CRM-таблица клиентов с быстрым поиском и карточкой по клику на строку.", "Search client records and open profiles from the table."),
        bodyScripts: renderStaffAddressAutocompleteScript() + ADMIN_LIST_PAGINATION_SCRIPT,
        sidebar: renderAdminAppSidebar(ADMIN_CLIENTS_PATH, accessContext),
      }
    );
  }

  return renderClientsPage;
}

module.exports = {
  createClientsPageRenderer,
};
