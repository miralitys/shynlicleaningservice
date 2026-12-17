"use strict";
const { t, getAdminLanguage } = require("../interface-language");
const { renderStaffAvailabilityPage } = require("./staff-availability-page");
const { loadQuoteOpsWorkspaceEntries } = require("./quote-ops-workspace-entries");
const { getLegacyQuoteHistory } = require("./quote-ops-archive");
const { listReturnUrl, paginateAdminList, renderAdminListPager, renderAdminListFragment } = require("../list-pagination");
const { ADMIN_LIST_PAGINATION_SCRIPT } = require("../list-pagination-script");
const { taskListKey, taskListDialogId } = require("./quote-ops-task-list");

function createQuoteOpsPageRenderer(deps = {}) {
  const {
    ADMIN_QUOTE_OPS_PATH,
    buildAdminRedirectPath,
    buildQuoteOpsTaskRecords,
    collectQuoteOpsManagerOptions,
    collectQuoteOpsTaskAssigneeOptions,
    escapeHtml,
    escapeHtmlAttribute,
    escapeHtmlText,
    filterQuoteOpsEntries,
    formatAdminPhoneNumber,
    getLeadStatus,
    getQuoteOpsFilters,
    getQuoteLeadManager,
    getWorkspaceAccessContext,
    buildFormattedScheduleLabel,
    normalizeString,
    renderAdminAppSidebar,
    renderAdminBadge,
    renderAdminDialogCloseButton,
    renderAdminHiddenInput,
    renderAdminLayout,
    renderQuoteOpsDetailDialog,
    renderQuoteOpsDiscussionStageDialog,
    renderQuoteOpsFunnelLane,
    renderQuoteOpsFunnelScript,
    renderQuoteOpsLeadStatusLane,
    renderQuoteOpsNotice,
    renderQuoteOpsOverviewStrip,
    renderQuoteOpsSectionNav,
    renderQuoteOpsTaskResultDialog,
    renderQuoteOpsTaskTableRow,
    renderQuoteOpsWorkspaceStyle,
  } = deps;

  const getListLeadStatusGroups = () => [
    {
      id: "new",
      badgeStatus: "new",
      statuses: ["new", "no-response", "discussion"],
      kicker: t("Входящий поток", "Incoming"),
      title: t("Новые заявки", "New requests"),
      copy: t("Новые заявки и рабочие статусы до подтверждения. Внутри блока сначала ближайшие даты уборки.", "New and in-progress requests awaiting confirmation, with the nearest cleaning dates first."),
    },
    {
      id: "confirmed",
      badgeStatus: "confirmed",
      statuses: ["confirmed"],
      kicker: t("Запланировано", "Scheduled"),
      title: t("Подтверждено", "Confirmed"),
      copy: t("Уборки, которые уже подтверждены и ожидают выполнения. Сортировка по дате уборки.", "Confirmed cleanings awaiting service, sorted by cleaning date."),
    },
    {
      id: "completed",
      badgeStatus: "completed",
      statuses: ["completed"],
      kicker: t("Закрыто", "Closed"),
      title: t("Выполнено", "Completed"),
      copy: t("Завершённые заявки, отсортированные по дате уборки.", "Completed requests, sorted by cleaning date."),
    },
    {
      id: "declined",
      badgeStatus: "declined",
      statuses: ["declined"],
      kicker: t("Закрыто", "Closed"),
      title: t("Отказ", "Declined"),
      copy: t("Заявки, по которым клиент отказался или работа не продолжается. Сортировка по дате уборки.", "Declined or discontinued requests, sorted by cleaning date."),
    },
  ];

  function toQuoteOpsScheduleTimestamp(entry) {
    const normalizedDate = normalizeString(entry && entry.selectedDate, 32);
    const dateMatch = normalizedDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dateMatch) return Number.POSITIVE_INFINITY;

    const [, year, month, day] = dateMatch;
    const timeMatch = normalizeString(entry && entry.selectedTime, 32).match(/^(\d{1,2}):(\d{2})/);
    const hours = timeMatch ? Number(timeMatch[1]) : 12;
    const minutes = timeMatch ? Number(timeMatch[2]) : 0;
    return Date.UTC(Number(year), Number(month) - 1, Number(day), hours, minutes, 0);
  }

  function compareQuoteOpsEntriesByCleaningDate(left, right) {
    const leftTimestamp = toQuoteOpsScheduleTimestamp(left);
    const rightTimestamp = toQuoteOpsScheduleTimestamp(right);
    if (leftTimestamp !== rightTimestamp) return leftTimestamp < rightTimestamp ? -1 : 1;

    const leftCreatedAt = Date.parse((left && left.createdAt) || "");
    const rightCreatedAt = Date.parse((right && right.createdAt) || "");
    if (Number.isFinite(leftCreatedAt) || Number.isFinite(rightCreatedAt)) {
      return (
        (Number.isFinite(rightCreatedAt) ? rightCreatedAt : 0) -
        (Number.isFinite(leftCreatedAt) ? leftCreatedAt : 0)
      );
    }

    return normalizeString((left && left.id) || "", 120).localeCompare(
      normalizeString((right && right.id) || "", 120),
      "en"
    );
  }

  const createTaskDialogId = "admin-quote-create-task-dialog";

  function renderCreateTaskDialog(allEntries, taskAssigneeOptions, adminRuntime, accessContext, currentReturnTo, autoOpen = false) {
    const leadFilterLabels = { new: "New", "no-response": t("Без ответа", "No response"), discussion: t("Обсуждение", "In discussion"), confirmed: t("Подтверждено", "Confirmed"), completed: t("Выполнено", "Completed"), declined: t("Отказ", "Declined") };
    const taskClientGroups = new Map();
    (accessContext.canEdit !== false ? allEntries : [])
      .filter((entry) => normalizeString(entry && entry.kind, 64) !== "admin_standalone_task")
      .forEach((entry) => {
      const name = normalizeString(entry && entry.customerName, 200) || "Клиент";
      const phone = normalizeString(entry && entry.customerPhone, 80);
      const phoneDigits = phone.replace(/\D+/g, "");
      const email = normalizeString(entry && entry.customerEmail, 250).toLowerCase();
      const address = normalizeString(
        (entry &&
          (entry.customerAddress ||
            entry.fullAddress ||
            entry.address ||
            entry.serviceAddress)) ||
          "",
        500
      );
      const identityKey =
        (phoneDigits.length >= 7 && `phone:${phoneDigits}`) ||
        (email && `email:${email}`) ||
        `name:${name.toLowerCase()}|address:${address.toLowerCase()}`;
      const group = taskClientGroups.get(identityKey) || [];
      group.push(entry);
      taskClientGroups.set(identityKey, group);
    });
    const activeTaskEntryStatuses = new Set(["new", "no-response", "discussion", "confirmed"]);
    const taskClientCandidates = Array.from(taskClientGroups.values())
      .map((groupEntries) => {
        const sortedEntries = groupEntries.slice().sort((left, right) => {
          const leftStatus = getLeadStatus(left);
          const rightStatus = getLeadStatus(right);
          const activeDifference =
            Number(activeTaskEntryStatuses.has(rightStatus)) -
            Number(activeTaskEntryStatuses.has(leftStatus));
          if (activeDifference !== 0) return activeDifference;

          const leftCreatedAt = Date.parse((left && (left.updatedAt || left.createdAt)) || "");
          const rightCreatedAt = Date.parse((right && (right.updatedAt || right.createdAt)) || "");
          return (
            (Number.isFinite(rightCreatedAt) ? rightCreatedAt : 0) -
            (Number.isFinite(leftCreatedAt) ? leftCreatedAt : 0)
          );
        });
        const entry = sortedEntries[0];
        const leadStatus = getLeadStatus(entry);
        const manager = typeof getQuoteLeadManager === "function"
          ? getQuoteLeadManager(entry)
          : { id: "", name: "" };
        const name = normalizeString(entry && entry.customerName, 200) || t("Клиент", "Client");
        const phone = normalizeString(entry && entry.customerPhone, 80);
        const email = normalizeString(entry && entry.customerEmail, 250).toLowerCase();
        const address = normalizeString(
          (entry &&
            (entry.customerAddress ||
              entry.fullAddress ||
              entry.address ||
              entry.serviceAddress)) ||
            "",
          500
        );
        const scheduleLabel =
          typeof buildFormattedScheduleLabel === "function"
            ? buildFormattedScheduleLabel(entry && entry.selectedDate, entry && entry.selectedTime)
            : "";
        const createdAt = Date.parse((entry && entry.createdAt) || "");
        return {
          entry,
          name,
          phone,
          phoneLabel:
            (typeof formatAdminPhoneNumber === "function" && formatAdminPhoneNumber(phone)) || phone,
          email,
          address,
          scheduleLabel,
          leadStatus,
          leadLabel: leadFilterLabels[leadStatus] || leadStatus || "New",
          managerId: normalizeString(manager && manager.id, 120),
          managerName: normalizeString(manager && manager.name, 200),
          requestCount: groupEntries.length,
          createdAt: Number.isFinite(createdAt) ? createdAt : 0,
        };
      })
      .sort((left, right) => right.createdAt - left.createdAt);
    const currentPortalUserId = normalizeString(
      adminRuntime &&
        adminRuntime.currentUserAccess &&
        adminRuntime.currentUserAccess.user &&
        adminRuntime.currentUserAccess.user.id,
      120
    );
    const defaultTaskAssigneeId =
      taskAssigneeOptions.some((assignee) => assignee.id === currentPortalUserId)
        ? currentPortalUserId
        : normalizeString(taskAssigneeOptions[0] && taskAssigneeOptions[0].id, 120);
    const assigneeLabel = (assignee) => {
      const role = assignee.role === "admin" ? "admin" : assignee.role === "manager" ? "manager" : "";
      return getAdminLanguage() === "en" && role && assignee.name
        ? `${assignee.name} — ${role}`
        : assignee.label || assignee.name;
    };
    const createTaskDialog = accessContext.canEdit !== false ? `<dialog class="admin-dialog admin-quote-manual-task-dialog" id="${createTaskDialogId}" aria-labelledby="${createTaskDialogId}-title">
      <div class="admin-dialog-panel">
        <div class="admin-dialog-head">
          <div class="admin-dialog-copy-block">
            <p class="admin-orders-panel-kicker">${t("Ручной контроль", "Manual follow-up")}</p>
            <h2 class="admin-dialog-title" id="${createTaskDialogId}-title">${t("Создать таск", "Create task")}</h2>
            <p class="admin-dialog-copy">${t("Найдите клиента, выберите действие и срок. Ответственный менеджер подставится автоматически.", "Find a client, choose an action and set a due date. The responsible manager is assigned automatically.")}</p>
          </div>
          <div class="admin-inline-actions admin-dialog-head-actions">
            ${renderAdminDialogCloseButton(createTaskDialogId, t("Закрыть окно создания таска", "Close create task dialog"))}
          </div>
        </div>
        ${taskAssigneeOptions.length === 0
          ? `<div class="admin-alert admin-alert-error">${t("Нет активных админов или менеджеров, которым можно назначить таск.", "No active admins or managers are available to assign this task to.")}</div>`
          : ""}
        <form class="admin-form admin-form-grid admin-form-grid-two admin-quote-manual-task-form" method="post" action="${ADMIN_QUOTE_OPS_PATH}">
        <input type="hidden" name="action" value="create-lead-task">
        <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(currentReturnTo)}">
        <div class="admin-label admin-quote-task-client-picker" data-quote-task-client-picker="true">
          <span>${t("Клиент или заявка", "Client or request")}</span>
          <input type="hidden" name="entryId" value="" data-quote-task-entry-id="true">
          <div class="admin-quote-task-client-search-shell">
            <span class="admin-quote-task-client-search-icon" aria-hidden="true">⌕</span>
            <input
              class="admin-input admin-quote-task-client-search"
              type="search"
              autocomplete="off"
              placeholder="${escapeHtmlAttribute(t("Имя, телефон, email или адрес", "Name, phone, email or address"))}"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded="false"
              aria-controls="admin-quote-task-client-results"
              data-quote-task-client-search="true"
            >
          </div>
          <div class="admin-quote-task-client-results" id="admin-quote-task-client-results" role="listbox" hidden data-quote-task-client-results="true">
            <button
              class="admin-quote-task-client-result admin-quote-task-client-result-standalone"
              type="button"
              role="option"
              data-quote-task-clientless-result="true"
            >
              <span class="admin-quote-task-client-result-head"><strong>${t("Без клиента", "No client")}</strong></span>
              <span class="admin-quote-task-client-result-meta">${t("Обычный внутренний таск без привязки к заявке", "Internal task not linked to a request")}</span>
            </button>
            ${taskClientCandidates.map((candidate) => {
              const searchText = [
                candidate.name,
                candidate.phone,
                candidate.phone.replace(/\D+/g, ""),
                candidate.email,
                candidate.address,
              ].filter(Boolean).join(" ");
              const requestSummary = candidate.requestCount > 1
                ? `${candidate.requestCount} ${t("заявок · выбрана последняя активная", "requests · latest active request selected")}`
                : t("Последняя активная заявка", "Latest active request");
              return `<button
                class="admin-quote-task-client-result"
                type="button"
                role="option"
                data-quote-task-client-result="true"
                data-entry-id="${escapeHtmlAttribute(candidate.entry.id)}"
                data-client-name="${escapeHtmlAttribute(candidate.name)}"
                data-client-phone="${escapeHtmlAttribute(candidate.phoneLabel)}"
                data-client-email="${escapeHtmlAttribute(candidate.email)}"
                data-client-address="${escapeHtmlAttribute(candidate.address)}"
                data-client-stage="${escapeHtmlAttribute(candidate.leadLabel)}"
                data-client-schedule="${escapeHtmlAttribute(candidate.scheduleLabel)}"
                data-client-request-summary="${escapeHtmlAttribute(requestSummary)}"
                data-manager-id="${escapeHtmlAttribute(candidate.managerId)}"
                data-search="${escapeHtmlAttribute(searchText)}"
              >
                <span class="admin-quote-task-client-result-head">
                  <strong>${escapeHtml(candidate.name)}</strong>
                  <span class="admin-badge admin-badge-outline">${escapeHtml(candidate.leadLabel)}</span>
                </span>
                <span class="admin-quote-task-client-result-meta">
                  ${escapeHtml([candidate.phoneLabel, candidate.email].filter(Boolean).join(" · ") || t("Контакты не указаны", "No contact details"))}
                </span>
                ${candidate.address ? `<span class="admin-quote-task-client-result-meta">${escapeHtml(candidate.address)}</span>` : ""}
                <span class="admin-quote-task-client-result-foot">
                  <span>${escapeHtml(candidate.scheduleLabel || t("Дата уборки не назначена", "Cleaning date not scheduled"))}</span>
                  <span>${escapeHtml(requestSummary)}</span>
                </span>
              </button>`;
            }).join("")}
            <p class="admin-quote-task-client-empty" hidden data-quote-task-client-empty="true">${t("Клиент не найден. Проверьте имя, телефон, email или адрес.", "No client found. Check the name, phone, email or address.")}</p>
          </div>
          <article class="admin-quote-task-client-selection" hidden data-quote-task-client-selection="true">
            <div class="admin-quote-task-client-selection-main">
              <div>
                <strong data-quote-task-selected-name="true">${t("Клиент", "Client")}</strong>
                <p data-quote-task-selected-contacts="true"></p>
              </div>
              <button class="admin-button admin-button-secondary admin-quote-task-client-change" type="button" data-quote-task-client-change="true">${t("Изменить", "Change")}</button>
            </div>
            <p data-quote-task-selected-address="true"></p>
            <div class="admin-quote-task-client-selection-foot">
              <span data-quote-task-selected-stage="true"></span>
              <span data-quote-task-selected-schedule="true"></span>
              <span data-quote-task-selected-summary="true"></span>
            </div>
          </article>
          <p class="admin-quote-task-field-error" hidden data-quote-task-client-error="true">${t("Выберите «Без клиента» или клиента из результатов поиска.", "Choose “No client” or select a client from the search results.")}</p>
        </div>
        <div class="admin-label admin-quote-task-title-field">
          <span>${t("Что нужно сделать", "What needs to be done")}</span>
          <div class="admin-quote-task-preset-row" aria-label="${escapeHtmlAttribute(t("Готовые действия", "Preset actions"))}">
            ${[
              ["Позвонить клиенту", "Call client"],
              ["Уточнить детали уборки", "Clarify cleaning details"],
              ["Подтвердить дату", "Confirm date"],
              ["Уточнить адрес", "Confirm address"],
              ["Договориться о следующей уборке", "Arrange the next cleaning"],
            ].map(([title, englishLabel]) => `<button class="admin-quote-task-preset" type="button" data-quote-task-title-preset="${escapeHtmlAttribute(title)}">${escapeHtml(t(title, englishLabel))}</button>`).join("")}
          </div>
          <label class="admin-sr-only" for="admin-quote-task-title">${t("Что нужно сделать", "What needs to be done")}</label>
          <input class="admin-input" id="admin-quote-task-title" type="text" name="taskTitle" maxlength="240" placeholder="${escapeHtmlAttribute(t("Или напишите своё действие", "Or enter a custom action"))}" required data-quote-task-title-input="true">
        </div>
        <div class="admin-label admin-quote-task-due-field">
          <span>${t("Когда напомнить", "Reminder time")}</span>
          <div class="admin-quote-task-preset-row" aria-label="${escapeHtmlAttribute(t("Быстрый выбор срока", "Due date shortcuts"))}">
            <button class="admin-quote-task-preset" type="button" data-quote-task-due-preset="today">${t("Сегодня", "Today")}</button>
            <button class="admin-quote-task-preset" type="button" data-quote-task-due-preset="tomorrow">${t("Завтра", "Tomorrow")}</button>
            <button class="admin-quote-task-preset" type="button" data-quote-task-due-preset="three-hours">${t("Через 3 часа", "In 3 hours")}</button>
            <button class="admin-quote-task-preset" type="button" data-quote-task-due-preset="week">${t("Через неделю", "In one week")}</button>
          </div>
          <label class="admin-sr-only" for="admin-quote-task-due-at">${t("Дата и время напоминания", "Reminder date and time")}</label>
          <input class="admin-input" id="admin-quote-task-due-at" type="datetime-local" name="taskDueAt" required data-quote-task-due-input="true">
        </div>
        <label class="admin-label">
          ${t("Исполнитель", "Assignee")}
          <select class="admin-input" name="assigneeId" required>
            <option value="">${t("Выберите админа или менеджера", "Select an admin or manager")}</option>
            ${taskAssigneeOptions.map((assignee) => `
              <option value="${escapeHtmlAttribute(assignee.id)}"${assignee.id === defaultTaskAssigneeId ? " selected" : ""}>${escapeHtml(assigneeLabel(assignee))}</option>
            `).join("")}
          </select>
          <span class="admin-field-help">${t("После выбора клиента подставится ответственный менеджер его заявки. При необходимости исполнителя можно изменить.", "Selecting a client assigns the manager responsible for their request. You can change the assignee.")}</span>
        </label>
        <div class="admin-inline-actions admin-form-grid-span-2">
          <button class="admin-button" type="submit"${allEntries.length === 0 || taskAssigneeOptions.length === 0 ? " disabled" : ""}>${t("Создать таск", "Create task")}</button>
          <button class="admin-button admin-button-secondary" type="button" data-admin-dialog-close="${createTaskDialogId}">${t("Отмена", "Cancel")}</button>
        </div>
      </form>
      </div>
    </dialog>` : "";
    const observerTaskDialog = accessContext.canEdit === false && accessContext.canUpdateTaskStatus ? `<dialog class="admin-dialog admin-quote-manual-task-dialog" id="${createTaskDialogId}" aria-labelledby="${createTaskDialogId}-title">
      <div class="admin-dialog-panel">
        <div class="admin-dialog-head"><h2 class="admin-dialog-title" id="${createTaskDialogId}-title">${t("Создать таск", "Create task")}</h2>${renderAdminDialogCloseButton(createTaskDialogId, t("Закрыть", "Close"))}</div>
        <form class="admin-form" method="post" action="${ADMIN_QUOTE_OPS_PATH}">
          <input type="hidden" name="action" value="create-observer-task">
          <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(currentReturnTo)}">
          <label class="admin-label">${t("Поиск клиента или заявки", "Find a client or request")}<input class="admin-input" type="search" id="admin-observer-task-search" placeholder="${escapeHtmlAttribute(t("Имя, телефон, email, адрес или ID заявки", "Name, phone, email, address or request ID"))}"></label>
          <label class="admin-label">${t("Клиент или заявка", "Client or request")}<select class="admin-input" name="entryId" id="admin-observer-task-entry" required>
            <option value="">${t("Выберите существующую заявку", "Select an existing request")}</option>
            ${allEntries.filter(entry => entry.kind !== "admin_standalone_task" && getQuoteLeadManager(entry).id)
              .map(entry => {
                const manager = getQuoteLeadManager(entry);
                const label = [entry.customerName, entry.customerPhone, entry.customerEmail, entry.fullAddress, entry.requestId || entry.id,
                  manager.name || manager.email].filter(Boolean).join(" · ");
                return `<option value="${escapeHtmlAttribute(entry.id)}">${escapeHtml(label)}</option>`;
              }).join("")}
          </select></label>
          <p>${t("Связаться с клиентом в назначенное время", "Contact the client at the scheduled time")}</p>
          <label class="admin-label">${t("Дедлайн (Chicago)", "Due date (Chicago)")}<input class="admin-input" type="datetime-local" name="taskDueAt" required></label>
          <label class="admin-label">${t("Комментарий", "Comment")}<textarea class="admin-input" name="taskComment" maxlength="2000"></textarea></label>
          <button class="admin-button" type="submit">${t("Создать таск", "Create task")}</button>
        </form>
      </div>
    </dialog>` : "";
    const markup = createTaskDialog || observerTaskDialog;
    return autoOpen ? markup.replace('<dialog ', '<dialog open data-admin-dialog-server-open="true" data-admin-dialog-autopen="true" data-admin-dialog-return-url="' + escapeHtmlAttribute(currentReturnTo) + '" ') : markup;
  }

  async function renderCreateTaskDialogFragment(req, config, quoteOpsLedger, adminRuntime = {}) {
    void config;
    const accessContext = getWorkspaceAccessContext(adminRuntime);
    if (accessContext.canEdit === false && !accessContext.canUpdateTaskStatus) return "";
    const { reqUrl } = getQuoteOpsFilters(req);
    const raw = await loadQuoteOpsWorkspaceEntries(quoteOpsLedger);
    const entries = filterQuoteOpsEntries(raw, { status: "all", serviceType: "all", leadStatus: "all", managerId: "", q: "", limit: raw.length, includeHidden: true, excludeRemovedRecurringOrders: false });
    const assignees = accessContext.canEdit !== false
      ? await collectQuoteOpsTaskAssigneeOptions(adminRuntime, adminRuntime.staffStore) : [];
    const returnTo = buildAdminRedirectPath(normalizeString(reqUrl.searchParams.get("returnTo"), 1000) || ADMIN_QUOTE_OPS_PATH + "?section=tasks", { fragment: "", createTask: "", returnTo: "" });
    return renderCreateTaskDialog(entries, assignees, adminRuntime, accessContext, returnTo);
  }

  async function renderQuoteOpsPage(req, config, quoteOpsLedger, adminRuntime = {}, staffStore = null, managerContext = null) {
    void config;
    const { reqUrl, filters } = getQuoteOpsFilters(req);
    const isArchiveView = reqUrl.searchParams.get("section") === "archive" || reqUrl.searchParams.get("archive") === "1";
    const accessContext = getWorkspaceAccessContext(adminRuntime);
    if (reqUrl.searchParams.get("section") === "availability") {
      return renderStaffAvailabilityPage(reqUrl, staffStore || adminRuntime.staffStore, accessContext, {
        escapeHtml, escapeHtmlAttribute, renderAdminLayout, renderAdminAppSidebar,
      });
    }
    const createTaskRequested = reqUrl.searchParams.get("createTask") === "1" && filters.section === "tasks" && reqUrl.searchParams.get("fragment") !== "list";
    const readOnlyTasks = accessContext.canEdit === false && filters.section === "tasks";
    const taskStatus = readOnlyTasks ? filters.taskStatus || "all" : "open";
    const hasTaskFilters = readOnlyTasks && Boolean(filters.taskStatus || filters.dueFrom || filters.dueTo);
    const selectedEntryId = normalizeString(reqUrl.searchParams.get("entry"), 120);
    const cachedEntries = Array.isArray(adminRuntime && adminRuntime.quoteOpsPageEntries)
      ? adminRuntime.quoteOpsPageEntries
      : null;
    const allEntriesRaw = cachedEntries
      ? cachedEntries.slice()
      : await loadQuoteOpsWorkspaceEntries(quoteOpsLedger);
    if (
      selectedEntryId &&
      quoteOpsLedger &&
      typeof quoteOpsLedger.getEntry === "function" &&
      (!allEntriesRaw.some((entry) => normalizeString(entry && entry.id, 120) === selectedEntryId) ||
        allEntriesRaw.find(entry => entry.id === selectedEntryId)?.isWorkspaceListSummary)
    ) {
      const selectedEntry = await quoteOpsLedger.getEntry(selectedEntryId);
      if (selectedEntry) {
        const index = allEntriesRaw.findIndex(entry => entry.id === selectedEntryId);
        if (index >= 0) allEntriesRaw[index] = selectedEntry;
        else allEntriesRaw.push(selectedEntry);
      } else {
        const index = allEntriesRaw.findIndex(entry => entry.id === selectedEntryId);
        if (index >= 0) allEntriesRaw.splice(index, 1);
      }
    }
    const allEntries = filterQuoteOpsEntries(allEntriesRaw, {
      status: "all",
      serviceType: "all",
      leadStatus: "all",
      managerId: "",
      q: "",
      limit: allEntriesRaw.length,
      includeHidden: filters.section === "tasks",
      excludeRemovedRecurringOrders: filters.section !== "tasks",
    });
    const quoteEntries = allEntries.filter(entry => entry.kind !== "client_record");
    const workspaceEntries = filters.section === "tasks" ? allEntries : isArchiveView ? getLegacyQuoteHistory(quoteEntries) : quoteEntries;
    const entries = filterQuoteOpsEntries(workspaceEntries, {
      ...filters,
      includeHidden: filters.section === "tasks",
    });
    const preparedManagers = managerContext ? await managerContext : null;
    if (preparedManagers && Object.prototype.hasOwnProperty.call(preparedManagers, "error")) throw preparedManagers.error;
    const managerOptions = preparedManagers ? preparedManagers.value : await collectQuoteOpsManagerOptions(adminRuntime, staffStore);
    const taskAssigneeOptions =
      createTaskRequested && typeof collectQuoteOpsTaskAssigneeOptions === "function"
        ? await collectQuoteOpsTaskAssigneeOptions(adminRuntime, staffStore)
        : createTaskRequested ? managerOptions.map((manager) => ({
            ...manager,
            role: "manager",
            label: manager.name,
          })) : [];
    const activeSection = filters.section || "list";
    const sectionParam = activeSection === "list" && isArchiveView ? "archive" : activeSection !== "list" ? activeSection : "";
    const totalEntries = workspaceEntries.length;
    const successCount = workspaceEntries.filter((entry) => entry.status === "success").length;
    const warningCount = workspaceEntries.filter((entry) => entry.status === "warning").length;
    const errorCount = workspaceEntries.filter((entry) => entry.status === "error").length;
    const attentionCount = warningCount + errorCount;
    const last24HoursThreshold = Date.now() - 24 * 60 * 60 * 1000;
    const recentCount = workspaceEntries.filter((entry) => {
      const createdAtMs = Date.parse(entry.createdAt);
      return Number.isFinite(createdAtMs) && createdAtMs >= last24HoursThreshold;
    }).length;
    const filteredCount = entries.length;
    const hasSearchQuery = Boolean(filters.q);
    const hasActiveFilters = Boolean(
      filters.q ||
      filters.status !== "all" ||
      filters.serviceType !== "all" ||
      filters.leadStatus !== "all" ||
      filters.managerId || hasTaskFilters
    );
    const advancedFilterCount = [
      filters.status !== "all",
      filters.serviceType !== "all",
      filters.leadStatus !== "all",
      Boolean(filters.managerId),
      hasTaskFilters,
    ].filter(Boolean).length;
    const managerOptionById = new Map(managerOptions.map((manager) => [manager.id, manager]));
    const crmFilterLabels = {
      success: t("Успешно", "Success"),
      warning: t("Проверить", "Needs review"),
      error: t("Ошибка", "Error"),
    };
    const leadFilterLabels = {
      new: "New",
      "no-response": t("Без ответа", "No response"),
      discussion: t("Обсуждение", "In discussion"),
      confirmed: t("Подтверждено", "Confirmed"),
      completed: t("Выполнено", "Completed"),
      declined: t("Отказ", "Declined"),
    };
    const serviceFilterLabels = {
      regular: t("Регулярная", "Regular"),
      deep: t("Генеральная", "Deep"),
      moving: t("Перед переездом", "Move-in/out"),
    };
    const advancedResetHref = buildAdminRedirectPath(ADMIN_QUOTE_OPS_PATH, {
      section: sectionParam,
      archive: isArchiveView && activeSection === "funnel" ? "1" : "",
      q: filters.q,
      status: "",
      serviceType: "",
      leadStatus: "",
      managerId: "",
    });
    const resetHref = buildAdminRedirectPath(ADMIN_QUOTE_OPS_PATH, {
      section: sectionParam,
      archive: isArchiveView && activeSection === "funnel" ? "1" : "",
      q: "",
      status: "",
      serviceType: "",
      leadStatus: "",
      managerId: "",
    });
    const listLeadStatusLanes = activeSection === "list" ? getListLeadStatusGroups()
      .map((group) => {
        const statusSet = new Set(group.statuses);
        return {
          ...group,
          entries: entries
            .filter((entry) => statusSet.has(getLeadStatus(entry)))
            .slice()
            .sort(compareQuoteOpsEntriesByCleaningDate),
        };
      })
      .filter((group) => group.entries.length > 0) : [];
    const funnelStatuses = ["new", "no-response", "discussion", "confirmed", "completed", "declined"];
    const taskRecords = buildQuoteOpsTaskRecords(entries)
      .filter((task) => taskStatus === "all" || task.status === taskStatus)
      .filter((task) => {
        if (!readOnlyTasks || (!filters.dueFrom && !filters.dueTo)) return true;
        const dueAt = new Date(task.dueAt || "");
        if (Number.isNaN(dueAt.getTime())) return false;
        const dueDate = dueAt.toLocaleDateString("sv-SE", { timeZone: "America/Chicago" });
        return (!filters.dueFrom || dueDate >= filters.dueFrom) && (!filters.dueTo || dueDate <= filters.dueTo);
      })
      .sort((left, right) => {
        const leftTime = Date.parse(left.dueAt || "");
        const rightTime = Date.parse(right.dueAt || "");
        if (!Number.isFinite(leftTime) && !Number.isFinite(rightTime)) return 0;
        if (!Number.isFinite(leftTime)) return 1;
        if (!Number.isFinite(rightTime)) return -1;
        return leftTime - rightTime;
      });
    const currentReturnTo = listReturnUrl(reqUrl);
    const selectedTaskId = normalizeString(reqUrl.searchParams.get("task"), 120);
    const selectedTaskEntryId = normalizeString(reqUrl.searchParams.get("taskEntry"), 120);
    let selectedTaskRecord = taskRecords.find(task => selectedTaskId === task.id && (!selectedTaskEntryId || task.entry.id === selectedTaskEntryId));
    if (selectedTaskRecord?.entry.isWorkspaceListSummary && typeof quoteOpsLedger?.getEntry === "function") {
      const fullEntry = await quoteOpsLedger.getEntry(selectedTaskRecord.entry.id);
      selectedTaskRecord = fullEntry ? buildQuoteOpsTaskRecords([fullEntry]).find(task => task.id === selectedTaskId) : null;
    }
    const closeEntryHref = buildAdminRedirectPath(currentReturnTo, {
      entry: "",
    });
    const closeTaskHref = buildAdminRedirectPath(currentReturnTo, {
      task: "",
      taskEntry: "",
    });
    const pageFor = (rows, id, key) => paginateAdminList(rows, {
      id, filters: { ...filters, archive: isArchiveView }, url: reqUrl, key,
    });
    const taskPage = pageFor(taskRecords, "quote-tasks", taskListKey);
    const taskRowOptions = { ...accessContext, lazyTask: true };
    const archivePages = listLeadStatusLanes.map(group => ({ group,
      page: pageFor(group.entries, `quote-archive-${group.id}`, entry => entry.id) }));
    const funnelPages = activeSection === "funnel" ? funnelStatuses.map(status => ({ status,
      page: pageFor(entries.filter(entry => getLeadStatus(entry) === status), `quote-funnel-${status}`, entry => entry.id) })) : [];
    if (reqUrl.searchParams.get("fragment") === "list") {
      const id = reqUrl.searchParams.get("list");
      if (activeSection === "tasks" && id === taskPage.id) return renderAdminListFragment(taskPage,
        taskPage.rows.map(task => renderQuoteOpsTaskTableRow(task, currentReturnTo, taskRowOptions)).join(""), { table: true });
      const archive = activeSection === "list" && archivePages.find(item => item.page.id === id);
      if (archive) return renderQuoteOpsLeadStatusLane(archive.group, archive.page.rows, currentReturnTo,
        { ...accessContext, page: archive.page, fragment: true });
      const funnel = activeSection === "funnel" && funnelPages.find(item => item.page.id === id);
      if (funnel) return renderQuoteOpsFunnelLane(funnel.status, funnel.page.rows, currentReturnTo,
        { ...accessContext, page: funnel.page, fragment: true });
      return `<div class="admin-alert admin-alert-error">${t("Список изменился. Обновите страницу.", "The list has changed. Refresh the page.")}</div>`;
    }
    const sectionTitle =
      activeSection === "funnel"
        ? t("Статусы архива", "Archive stages")
        : activeSection === "tasks"
          ? t("Таски", "Tasks")
          : t("Архив заявок", "Request archive");
    const sectionSubtitle =
      activeSection === "funnel"
        ? t("История обращений по этапам.", "Past requests by stage.")
        : activeSection === "tasks"
          ? t("Задачи команды.", "Team tasks.")
          : t("История прежних обращений.", "Past requests.");
    const filterBadges = [
      hasSearchQuery ? renderAdminBadge(`${t("Поиск", "Search")}: ${filters.q}`, "outline") : "",
      filters.status !== "all" ? renderAdminBadge(`CRM: ${crmFilterLabels[filters.status] || filters.status}`, "outline") : "",
      filters.leadStatus !== "all" ? renderAdminBadge(`${t("Этап", "Stage")}: ${leadFilterLabels[filters.leadStatus] || filters.leadStatus}`, "outline") : "",
      filters.serviceType !== "all" ? renderAdminBadge(`${t("Тип", "Type")}: ${serviceFilterLabels[filters.serviceType] || filters.serviceType}`, "outline") : "",
      filters.managerId
        ? renderAdminBadge(`${t("Менеджер", "Manager")}: ${(managerOptionById.get(filters.managerId) || {}).name || t("Выбран", "Selected")}`, "outline")
        : "",
    ]
      .filter(Boolean)
      .join("");
    const filtersPanel = `<section class="admin-orders-filters-panel admin-quote-ops-filter-shell" id="admin-quote-ops-filters">
      <div class="admin-orders-panel-head">
        <div>
          <p class="admin-orders-panel-kicker">${t("Навигация", "Navigation")}</p>
          <h2 class="admin-orders-panel-title">${activeSection === "tasks" ? t("Поиск тасков", "Search tasks") : t("Поиск по архиву", "Search archive")}</h2>
        </div>
        <span class="admin-action-hint">${activeSection === "tasks" ? `${t("Тасков", "Tasks")}: ${escapeHtml(String(taskRecords.length))}` : `${t("Показано", "Showing")} ${escapeHtml(String(filteredCount))} ${t("из", "of")} ${escapeHtml(String(totalEntries))} ${t("заявок.", "requests.")}`}</span>
      </div>
      <div class="admin-orders-toolbar-shell">
        <details class="admin-filter-disclosure admin-orders-filter-toggle"${advancedFilterCount ? " open" : ""}>
          <summary class="admin-clients-toolbar-button">
            <span>${t("Фильтры", "Filters")}</span>
            ${advancedFilterCount ? `<span class="admin-clients-toolbar-count">${escapeHtml(String(advancedFilterCount))}</span>` : ""}
          </summary>
        </details>
        <form
          class="admin-clients-search-form"
          method="get"
          action="${ADMIN_QUOTE_OPS_PATH}"
          data-admin-auto-submit="true"
          data-admin-auto-submit-delay="600"
          data-admin-auto-submit-min-length="2"
          data-admin-auto-submit-restore-focus="true"
          data-admin-auto-submit-scroll-target="#admin-quote-ops-filters"
          data-admin-auto-submit-scroll-offset="18"
        >
          ${renderAdminHiddenInput("section", sectionParam)}
          ${isArchiveView && activeSection === "funnel" ? renderAdminHiddenInput("archive", "1") : ""}
          ${renderAdminHiddenInput("status", filters.status !== "all" ? filters.status : "")}
          ${renderAdminHiddenInput("serviceType", filters.serviceType !== "all" ? filters.serviceType : "")}
          ${renderAdminHiddenInput("leadStatus", filters.leadStatus !== "all" ? filters.leadStatus : "")}
          ${renderAdminHiddenInput("managerId", filters.managerId)}
          ${readOnlyTasks ? renderAdminHiddenInput("taskStatus", filters.taskStatus) + renderAdminHiddenInput("dueFrom", filters.dueFrom) + renderAdminHiddenInput("dueTo", filters.dueTo) : ""}
          <label class="admin-clients-search-box">
            <span class="admin-clients-search-icon" aria-hidden="true">⌕</span>
            <input
              class="admin-input admin-clients-search-input"
              type="search"
              name="q"
              value="${escapeHtmlText(filters.q)}"
              placeholder="${escapeHtmlAttribute(activeSection === "tasks"
                ? t("Клиент, телефон, заказ или исполнитель", "Client, phone, order or assignee")
                : t("Клиент, телефон, адрес или заявка", "Client, phone, address or request"))}"
            >
          </label>
          <button class="${accessContext.canEdit === false ? "admin-button admin-button-secondary" : "admin-sr-only"}" type="submit">${t("Обновить поиск", "Update search")}</button>
          ${hasActiveFilters ? `<a class="admin-clients-toolbar-link" href="${resetHref}">${t("Очистить", "Clear")}</a>` : ""}
        </form>
        <div class="admin-filter-disclosure-panel admin-orders-filter-inline-panel">
          <form class="admin-orders-filter-bar" method="get" action="${ADMIN_QUOTE_OPS_PATH}">
            ${renderAdminHiddenInput("section", sectionParam)}
            ${isArchiveView && activeSection === "funnel" ? renderAdminHiddenInput("archive", "1") : ""}
            ${renderAdminHiddenInput("q", filters.q)}
            <label class="admin-label">
              CRM
              <select class="admin-input" name="status">
                <option value="all"${filters.status === "all" ? " selected" : ""}>${t("Все", "All")}</option>
                <option value="success"${filters.status === "success" ? " selected" : ""}>${t("Успешно", "Success")}</option>
                <option value="warning"${filters.status === "warning" ? " selected" : ""}>${t("Проверить", "Needs review")}</option>
                <option value="error"${filters.status === "error" ? " selected" : ""}>${t("Ошибка", "Error")}</option>
              </select>
            </label>
            <label class="admin-label">
              ${t("Этап", "Stage")}
              <select class="admin-input" name="leadStatus">
                <option value="all"${filters.leadStatus === "all" ? " selected" : ""}>${t("Все", "All")}</option>
                <option value="new"${filters.leadStatus === "new" ? " selected" : ""}>New</option>
                <option value="no-response"${filters.leadStatus === "no-response" ? " selected" : ""}>${t("Без ответа", "No response")}</option>
                <option value="discussion"${filters.leadStatus === "discussion" ? " selected" : ""}>${t("Обсуждение", "In discussion")}</option>
                <option value="confirmed"${filters.leadStatus === "confirmed" ? " selected" : ""}>${t("Подтверждено", "Confirmed")}</option>
                <option value="completed"${filters.leadStatus === "completed" ? " selected" : ""}>${t("Выполнено", "Completed")}</option>
                <option value="declined"${filters.leadStatus === "declined" ? " selected" : ""}>${t("Отказ", "Declined")}</option>
              </select>
            </label>
            <label class="admin-label">
              ${t("Менеджер", "Manager")}
              <select class="admin-input" name="managerId">
                <option value="">${t("Все", "All")}</option>
                ${managerOptions.map((manager) => `
                  <option value="${escapeHtmlAttribute(manager.id)}"${manager.id === filters.managerId ? " selected" : ""}>${escapeHtml(manager.name)}</option>
                `).join("")}
              </select>
            </label>
            <label class="admin-label">
              ${t("Тип уборки", "Cleaning type")}
              <select class="admin-input" name="serviceType">
                <option value="all"${filters.serviceType === "all" ? " selected" : ""}>${t("Все", "All")}</option>
                <option value="regular"${filters.serviceType === "regular" ? " selected" : ""}>${t("Регулярная", "Regular")}</option>
                <option value="deep"${filters.serviceType === "deep" ? " selected" : ""}>${t("Генеральная", "Deep")}</option>
                <option value="moving"${filters.serviceType === "moving" ? " selected" : ""}>${t("Перед переездом", "Move-in/out")}</option>
              </select>
            </label>
            ${readOnlyTasks ? `<label class="admin-label">
              ${t("Статус таска", "Task status")}
              <select class="admin-input" name="taskStatus">
                ${[["all", t("Все", "All")], ["open", t("Открытые", "Open")], ["completed", t("Закрытые", "Closed")], ["canceled", t("Отменённые", "Canceled")]].map(([value, label]) => `<option value="${value}"${taskStatus === value ? " selected" : ""}>${label}</option>`).join("")}
              </select>
            </label>
            <label class="admin-label">${t("Дедлайн с", "Due from")}
              <input class="admin-input" type="date" name="dueFrom" value="${escapeHtmlAttribute(filters.dueFrom)}">
            </label>
            <label class="admin-label">${t("Дедлайн по", "Due through")}
              <input class="admin-input" type="date" name="dueTo" value="${escapeHtmlAttribute(filters.dueTo)}">
            </label>` : ""}
            <div class="admin-clients-filter-actions">
              <button class="admin-button" type="submit">${t("Применить", "Apply")}</button>
              <a class="admin-link-button admin-button-secondary" href="${advancedResetHref}">${t("Сбросить фильтры", "Reset filters")}</a>
            </div>
          </form>
        </div>
      </div>
      ${hasActiveFilters
        ? `<div class="admin-clients-meta-row">
            <div class="admin-clients-meta-main">
              <p class="admin-clients-summary-copy">
                ${t("Найдено", "Found")} ${escapeHtml(String(filteredCount))} ${t("из", "of")} ${escapeHtml(String(totalEntries))} ${t("заявок.", "requests.")}
                ${t("С учётом поиска и фильтров.", "Based on the current search and filters.")}
              </p>
              ${filterBadges ? `<div class="admin-inline-badge-row">${filterBadges}</div>` : ""}
            </div>
          </div>`
        : ""}
    </section>`;

    const listBody = activeSection !== "list" ? "" : listLeadStatusLanes.length > 0
      ? `<div class="admin-quote-lanes">
          ${archivePages.map(({ group, page }) => renderQuoteOpsLeadStatusLane(group, page.rows, currentReturnTo, { ...accessContext, page })).join("")}
        </div>`
      : `<div class="admin-empty-state">${t("По текущему фильтру заявок нет. Попробуйте сбросить фильтры или изменить поисковый запрос.", "No requests match the current filters. Try clearing the filters or changing the search.")}</div>`;
    const funnelBody = activeSection === "funnel" ? `<div class="admin-quote-funnel-board">
      ${funnelPages.map(({ status, page }) => renderQuoteOpsFunnelLane(status, page.rows, currentReturnTo, { ...accessContext, page })).join("")}
    </div>
    ${accessContext.canEdit !== false ? `<form method="post" action="${ADMIN_QUOTE_OPS_PATH}" data-quote-funnel-stage-form="true" hidden>
      <input type="hidden" name="action" value="update-lead-status">
      <input type="hidden" name="entryId" value="">
      <input type="hidden" name="leadStatus" value="">
      <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(currentReturnTo)}">
    </form>
    ${renderQuoteOpsDiscussionStageDialog(currentReturnTo)}` : ""}` : "";
    const taskListBody = taskRecords.length > 0
      ? `<div style="min-width:0" data-admin-list-id="${taskPage.id}" data-admin-list-total="${taskPage.total}" data-admin-list-start="${taskPage.start}">
        <div class="admin-table-wrap admin-quote-task-table-wrap">
          <table class="admin-table admin-quote-task-table">
            <colgroup>
              <col style="width:30%">
              <col style="width:18%">
              <col style="width:12%">
              <col style="width:18%">
              <col style="width:22%">
            </colgroup>
            <thead>
              <tr>
                <th>${t("Таск", "Task")}</th>
                <th>${t("Дедлайн", "Due date")}</th>
                <th>${t("Этап", "Stage")}</th>
                <th>${t("Исполнитель", "Assignee")}</th>
                <th>${t("Клиент / заказ", "Client / order")}</th>
              </tr>
            </thead>
            <tbody data-admin-list-rows="true">
              ${taskPage.rows.map((taskRecord) => renderQuoteOpsTaskTableRow(taskRecord, currentReturnTo, taskRowOptions)).join("")}
            </tbody>
          </table>
        </div>
        ${renderAdminListPager(taskPage)}</div>
        ${[selectedTaskRecord].filter(Boolean).map((taskRecord) => {
          return renderQuoteOpsTaskResultDialog(
            taskRecord,
            closeTaskHref,
            taskListDialogId(taskRecord),
            {
              autoOpen: true,
              closeHref: closeTaskHref,
              canEdit: accessContext.canEdit,
              canUpdateTaskStatus: accessContext.canUpdateTaskStatus,
            }
          );
        }).join("")}`
      : `<div class="admin-quote-task-empty">${readOnlyTasks ? t("Для текущего фильтра тасков нет.", "No tasks match the current filters.") : t("Для текущего фильтра открытых тасков нет.", "No open tasks match the current filters.")}</div>`;
    const createTaskReturnTo = buildAdminRedirectPath(currentReturnTo, { createTask: "" });
    const tasksBody = activeSection === "tasks" ? taskListBody + `<div data-admin-create-task-dialog-host="true">${createTaskRequested
      ? renderCreateTaskDialog(allEntries, taskAssigneeOptions, adminRuntime, accessContext, createTaskReturnTo, true) : ""}</div>` : "";
    const sectionNav = activeSection === "tasks" && (accessContext.canEdit !== false || accessContext.canUpdateTaskStatus)
      ? `<div class="admin-quote-section-nav-row">
          ${renderQuoteOpsSectionNav(activeSection)}
          <a class="admin-button admin-quote-create-task-trigger" href="${escapeHtmlAttribute(buildAdminRedirectPath(createTaskReturnTo, { createTask: "1" }))}" data-admin-dialog-open="${createTaskDialogId}" data-admin-dialog-url="${escapeHtmlAttribute(buildAdminRedirectPath(ADMIN_QUOTE_OPS_PATH, { section: "tasks", fragment: "create-task-dialog", returnTo: createTaskReturnTo }))}" data-admin-dialog-fallback-url="${escapeHtmlAttribute(buildAdminRedirectPath(createTaskReturnTo, { createTask: "1" }))}" data-admin-dialog-focus="[data-quote-task-client-search], #admin-observer-task-search">${t("Создать таск", "Create task")}</a>
        </div>`
      : renderQuoteOpsSectionNav(activeSection);

    const workspaceBody =
      activeSection === "funnel"
        ? funnelBody
        : activeSection === "tasks"
          ? tasksBody
          : listBody;

    return renderAdminLayout(
      sectionTitle,
      `<div class="admin-quote-ops-page">
        ${renderQuoteOpsWorkspaceStyle()}
        ${renderQuoteOpsNotice(req)}
        ${activeSection === "list"
          ? renderQuoteOpsOverviewStrip({
              totalEntries,
              successCount,
              attentionCount,
              recentCount,
            })
          : ""}
        ${sectionNav}
        ${filtersPanel}
        ${workspaceBody}
        ${selectedEntryId
          ? allEntries
              .filter((entry) => normalizeString(entry && entry.id, 120) === selectedEntryId)
              .map((entry) =>
                renderQuoteOpsDetailDialog(entry, closeEntryHref, managerOptions, {
                  autoOpen: true,
                  closeHref: closeEntryHref,
                  req,
                  canEdit: accessContext.canEdit,
                  canUpdateTaskStatus: accessContext.canUpdateTaskStatus,
                  leadConnectorConfigured: adminRuntime && adminRuntime.leadConnectorConfigured,
                  deferSmsHistory: true,
                })
              )
              .join("")
          : ""}
        <div data-admin-dialog-host="true"></div>
      </div>`,
      {
        kicker: false,
        subtitle: sectionSubtitle,
        readOnly: accessContext.canEdit === false,
        sidebar: renderAdminAppSidebar(ADMIN_QUOTE_OPS_PATH, {
          ...accessContext,
          quoteOpsSection: activeSection,
        }),
        bodyScripts: renderQuoteOpsFunnelScript(activeSection) + ADMIN_LIST_PAGINATION_SCRIPT,
      }
    );
  }

  async function renderQuoteOpsDialogFragment(req, config, quoteOpsLedger, adminRuntime = {}, staffStore = null) {
    void config;
    const { reqUrl } = getQuoteOpsFilters(req);
    const entryId = normalizeString(reqUrl.searchParams.get("entry"), 120);
    if (!entryId || !quoteOpsLedger || typeof quoteOpsLedger.getEntry !== "function") {
      return `<div class="admin-alert admin-alert-error">${t("Заявка не найдена.", "Request not found.")}</div>`;
    }

    const entry = await quoteOpsLedger.getEntry(entryId);
    if (!entry) return `<div class="admin-alert admin-alert-error">${t("Заявка не найдена.", "Request not found.")}</div>`;

    const managerOptions = await collectQuoteOpsManagerOptions(adminRuntime, staffStore);
    const requestedReturnTo = normalizeString(reqUrl.searchParams.get("returnTo"), 1000) || ADMIN_QUOTE_OPS_PATH;
    const returnTo = buildAdminRedirectPath(requestedReturnTo, {
      fragment: "",
      entry: "",
      returnTo: "",
    });
    const accessContext = getWorkspaceAccessContext(adminRuntime);
    if (reqUrl.searchParams.get("taskDialog") === "1") {
      const taskId = normalizeString(reqUrl.searchParams.get("task"), 120);
      const task = buildQuoteOpsTaskRecords([entry]).find(record => record.id === taskId);
      if (!task) return `<div class="admin-alert admin-alert-error">${t("Таск не найден.", "Task not found.")}</div>`;
      const taskReturnTo = buildAdminRedirectPath(returnTo, { task: "", taskEntry: "", taskDialog: "" });
      return renderQuoteOpsTaskResultDialog(task, taskReturnTo, taskListDialogId(task), {
        canEdit: accessContext.canEdit, canUpdateTaskStatus: accessContext.canUpdateTaskStatus,
      });
    }
    return renderQuoteOpsDetailDialog(entry, returnTo, managerOptions, {
      req,
      canEdit: accessContext.canEdit,
      canUpdateTaskStatus: accessContext.canUpdateTaskStatus,
      leadConnectorConfigured: adminRuntime && adminRuntime.leadConnectorConfigured,
      deferSmsHistory: true,
    });
  }

  // Settle early failures immediately, then surface them at the original read boundary.
  renderQuoteOpsPage.prepareManagerContext = async (adminRuntime, staffStore) => {
    try { return { value: await collectQuoteOpsManagerOptions(adminRuntime, staffStore) }; }
    catch (error) { return { error }; }
  };
  renderQuoteOpsPage.renderDialogFragment = renderQuoteOpsDialogFragment;
  renderQuoteOpsPage.renderCreateDialogFragment = renderCreateTaskDialogFragment;

  return renderQuoteOpsPage;
}

module.exports = {
  createQuoteOpsPageRenderer,
};
