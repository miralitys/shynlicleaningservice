"use strict";

const { t } = require("../interface-language");

function createStaffViewDialogHelpers(deps = {}) {
  const {
    ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH,
    ADMIN_STAFF_GOOGLE_CONNECT_PATH,
    ADMIN_STAFF_PATH,
    ADMIN_STAFF_W9_DOWNLOAD_PATH,
    STAFF_STATUS_VALUES,
    USER_ROLE_VALUES,
    buildAdminRedirectPath,
    escapeHtml,
    escapeHtmlAttribute,
    escapeHtmlText,
    formatAdminDateTime,
    formatAdminPhoneNumber,
    formatOrderCountLabel,
    formatStaffStatusLabel,
    formatWorkspaceRoleLabel,
    formatW9FederalTaxClassificationLabel,
    formatW9TinTypeLabel,
    getAdminClientAvatarInitials,
    getAdminClientAvatarToneClass,
    getRequestUrl,
    getStaffSmsHistoryEntries,
    inferWorkspaceRoleValue,
    isAdminLinkedUser,
    renderAdminBadge,
    renderAdminClientInfoGrid,
    renderAdminDeleteIconButton,
    renderAdminDialogCloseButton,
    renderAdminGhlSmsComposer,
    renderAdminPhoneInput,
    renderAdminToggleIconButton,
    renderStaffCompensationFields,
    renderStaffStatusBadge,
    formatStaffCompensationLabel,
    normalizeString,
  } = deps;

  function formatOrderCountDisplay(count) {
    return t(formatOrderCountLabel(count), `${count} ${count === 1 ? "order" : "orders"}`);
  }

  function formatStaffStatusDisplay(status) {
    const english = status === "inactive" ? "Inactive" : status === "on_leave" ? "On leave" : "Active";
    return t(formatStaffStatusLabel(status), english);
  }

  function getStaffDialogId(staffId) {
    const normalized = normalizeString(staffId, 120);
    const safeSuffix = normalized.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "");
    return `admin-staff-edit-dialog-${safeSuffix || "record"}`;
  }

  function renderStaffAddressField(options = {}) {
    const inputId = normalizeString(options.id, 160);
    const fieldName = normalizeString(options.name, 80) || "address";
    const placeholder =
      normalizeString(options.placeholder, 200) || "215 North Elm Street, Naperville, IL";
    const value = normalizeString(options.value, 500);
    const suggestionsId = inputId ? `${inputId}-suggestions` : "";
    const requiredAttr = options.required ? " required" : "";

    return `<label class="admin-label">
      ${t("Адрес", "Address")}
      <div class="admin-address-field" data-admin-address-field>
        <input
          class="admin-input"
          type="text"
          name="${escapeHtmlAttribute(fieldName)}"
          value="${escapeHtmlAttribute(value)}"
          placeholder="${escapeHtmlAttribute(placeholder)}"
          autocomplete="off"
          data-admin-address-autocomplete="true"
          data-admin-address-country="us"
          aria-autocomplete="list"
          aria-expanded="false"${inputId ? ` id="${escapeHtmlAttribute(inputId)}"` : ""}${suggestionsId ? ` aria-controls="${escapeHtmlAttribute(suggestionsId)}"` : ""}${requiredAttr}
        >
        <div class="admin-address-suggestions" data-admin-address-suggestions hidden role="listbox"${suggestionsId ? ` id="${escapeHtmlAttribute(suggestionsId)}"` : ""}></div>
      </div>
    </label>`;
  }

  function getStaffNextOrderName(staffSummary) {
    if (!staffSummary || !staffSummary.nextOrder) return t("Ожидает назначения", "Waiting for assignment");
    return (
      staffSummary.nextOrder.entry.customerName ||
      staffSummary.nextOrder.entry.fullAddress ||
      staffSummary.nextOrder.entry.requestId ||
      t("Заказ", "Order")
    );
  }

  function renderStaffCalendarPanel(staffSummary) {
    const calendarMeta =
      staffSummary && staffSummary.calendarMeta && typeof staffSummary.calendarMeta === "object"
        ? staffSummary.calendarMeta
        : { configured: false, connected: false };

    if (!calendarMeta.configured) {
      return `<section class="admin-client-section admin-client-section-side admin-staff-calendar-section">
        <div class="admin-subsection-head">
          <h3 class="admin-subsection-title">Google Calendar</h3>
          <span class="admin-action-hint">${t("Не настроен", "Not configured")}</span>
        </div>
        <div class="admin-empty-state">${t("Чтобы подключать календарь клинера и учитывать day off, добавьте Google OAuth credentials в Render.", "Add Google OAuth credentials in Render to connect cleaner calendars and track days off.")}</div>
      </section>`;
    }

    const connectHref = `${ADMIN_STAFF_GOOGLE_CONNECT_PATH}?staffId=${encodeURIComponent(staffSummary.id)}`;
    const infoItems = calendarMeta.connected
      ? [
          { label: t("Аккаунт", "Account"), value: calendarMeta.accountEmail || t("Подключён", "Connected") },
          { label: t("Рабочий календарь", "Work calendar"), value: calendarMeta.workCalendarName || "SHYNLI Work" },
          { label: "Day off", value: calendarMeta.unavailableCalendarName || "SHYNLI Unavailable" },
          {
            label: t("Следующий unavailable", "Next unavailable period"),
            value: calendarMeta.nextUnavailableLabel || t("Пока нет блоков", "No blocks yet"),
            wide: true,
          },
          {
            label: t("Подсказка", "Tip"),
            value: t("Клинер отмечает выходные и недоступность в календаре SHYNLI Unavailable. Подтверждённые заказы прилетают в SHYNLI Work.", "Cleaners mark days off and unavailability in SHYNLI Unavailable. Confirmed orders sync to SHYNLI Work."),
            wide: true,
          },
        ]
      : [
          {
            label: t("Статус", "Status"),
            value: t("Google Calendar пока не подключён", "Google Calendar is not connected yet"),
            wide: true,
          },
          {
            label: t("Что произойдёт", "What to expect"),
            value: t("После подключения подтверждённые уборки будут попадать в календарь сотрудника, а day off из SHYNLI Unavailable будет блокировать назначения.", "After connecting, confirmed cleanings sync to the staff calendar, and days off in SHYNLI Unavailable block assignments."),
            wide: true,
          },
        ];

    return `<section class="admin-client-section admin-client-section-side admin-staff-calendar-section">
      <div class="admin-subsection-head">
        <h3 class="admin-subsection-title">Google Calendar</h3>
        <span class="admin-action-hint">${escapeHtml(calendarMeta.connected ? t("Подключён", "Connected") : t("Ожидает подключения", "Waiting for connection"))}</span>
      </div>
      ${calendarMeta.syncError ? `<div class="admin-alert admin-alert-error">${escapeHtml(calendarMeta.syncError)}</div>` : ""}
      ${renderAdminClientInfoGrid(infoItems, { compact: true })}
      <div class="admin-inline-actions admin-staff-calendar-actions">
        ${calendarMeta.connected
          ? `<a class="admin-button admin-button-secondary" href="${escapeHtmlAttribute(connectHref)}">${t("Переподключить", "Reconnect")}</a>
              <form method="post" action="${ADMIN_STAFF_PATH}">
                <input type="hidden" name="action" value="disconnect-google-calendar">
                <input type="hidden" name="staffId" value="${escapeHtmlAttribute(staffSummary.id)}">
                <button class="admin-button admin-button-secondary" type="submit">${t("Отключить", "Disconnect")}</button>
              </form>`
          : `<a class="admin-button" href="${escapeHtmlAttribute(connectHref)}">${t("Подключить Google Calendar", "Connect Google Calendar")}</a>`}
      </div>
    </section>`;
  }

  function renderStaffEditDialog(staffSummary, options = {}) {
    const canDelete = options.canDelete !== false;
    const linkedUser = staffSummary && staffSummary.linkedUser ? staffSummary.linkedUser : null;
    const accessRoleValue =
      linkedUser && linkedUser.role
        ? linkedUser.role
        : inferWorkspaceRoleValue(staffSummary.role) || "cleaner";
    const roleLabel = formatWorkspaceRoleLabel(accessRoleValue);
    const nextShiftLabel = staffSummary.nextOrder ? staffSummary.nextOrder.scheduleLabel : t("Пока без смены", "No upcoming shift");
    const formattedPhone = formatAdminPhoneNumber(staffSummary.phone) || "";
    const contactLabel = [formattedPhone, staffSummary.email].filter(Boolean).join(" • ") || t("Контакты не указаны", "No contact details");
    const nextOrderName = getStaffNextOrderName(staffSummary);
    const compensationLabel = formatStaffCompensationLabel(staffSummary);
    const calendarMeta =
      staffSummary && staffSummary.calendarMeta && typeof staffSummary.calendarMeta === "object"
        ? staffSummary.calendarMeta
        : { configured: false, connected: false };
    const detailReturnTo = (() => {
      try {
        const reqUrl = getRequestUrl(options.req);
        return `${reqUrl.pathname}${reqUrl.search}`;
      } catch {
        return ADMIN_STAFF_PATH;
      }
    })();
    const dialogId = getStaffDialogId(staffSummary.id);
    const editFormId = `${dialogId}-form`;
    const editPanelId = `${dialogId}-edit-panel`;
    const titleLabel = staffSummary.name || t("Сотрудник", "Staff member");
    const summaryBadges = [
      renderStaffStatusBadge(staffSummary.status),
      renderAdminBadge(roleLabel, accessRoleValue === "admin" ? "success" : accessRoleValue === "manager" ? "outline" : "muted"),
      renderAdminBadge(
        staffSummary.nextOrder ? t("Есть ближайшая смена", "Upcoming shift") : t("Свободен", "Available"),
        staffSummary.nextOrder ? "default" : "muted"
      ),
      calendarMeta.configured
        ? renderAdminBadge(
            calendarMeta.connected ? "Google Calendar" : t("Calendar не подключён", "Calendar not connected"),
            calendarMeta.connected ? "success" : "muted"
          )
        : "",
    ].join("");
    const heroCopy = staffSummary.nextOrder
      ? `${t("Ближайший выезд запланирован на ", "The next shift is scheduled for ")}${nextShiftLabel}${t(". Следующий заказ: ", ". Next order: ")}${nextOrderName}.`
      : t("Сотрудник пока свободен: карточка готова для контактов, адреса и будущих назначений.", "No upcoming shift. You can add contact details and an address for future assignments.");
    const workloadItems = [
      { label: t("Следующая смена", "Next shift"), value: nextShiftLabel },
      { label: t("Следующий заказ", "Next order"), value: nextOrderName },
      { label: t("В графике", "Scheduled"), value: formatOrderCountDisplay(staffSummary.scheduledCount) },
      { label: t("На 7 дней", "Next 7 days"), value: formatOrderCountDisplay(staffSummary.upcomingWeekCount) },
      { label: t("Заметки", "Notes"), value: staffSummary.notes || t("Пока без внутренних заметок", "No internal notes yet"), wide: true },
    ];
    const contractRecord = staffSummary && staffSummary.contract ? staffSummary.contract : null;
    const w9Record = staffSummary && staffSummary.w9 ? staffSummary.w9 : null;
    const contractDownloadPath =
      contractRecord && contractRecord.document && contractRecord.document.relativePath
        ? `${ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH}?staffId=${encodeURIComponent(staffSummary.id)}`
        : "";
    const w9DownloadPath =
      w9Record && w9Record.document && w9Record.document.relativePath
        ? `${ADMIN_STAFF_W9_DOWNLOAD_PATH}?staffId=${encodeURIComponent(staffSummary.id)}`
        : "";
    const w9ReminderAvailable = Boolean(
      linkedUser &&
        linkedUser.id &&
        linkedUser.email &&
        !isAdminLinkedUser(linkedUser)
    );
    const documentsInfoItems = [
      {
        label: "Contract",
        value: contractRecord ? t("PDF прикреплён", "PDF attached") : t("Ещё не подписан", "Not signed yet"),
      },
      {
        label: "W-9",
        value: w9Record ? t("PDF прикреплён", "PDF attached") : t("Ещё не заполнен", "Not completed yet"),
      },
      {
        label: t("Contract подписан", "Contract signed"),
        value: contractRecord && contractRecord.generatedAt
          ? formatAdminDateTime(contractRecord.generatedAt)
          : t("Не указано", "Not specified"),
      },
      {
        label: t("W-9 сформирован", "W-9 generated"),
        value: w9Record && w9Record.generatedAt
          ? formatAdminDateTime(w9Record.generatedAt)
          : t("Не указано", "Not specified"),
      },
      {
        label: "Tax classification",
        value: w9Record
          ? formatW9FederalTaxClassificationLabel(w9Record.federalTaxClassification)
          : t("Не указано", "Not specified"),
      },
      {
        label: "TIN",
        value: w9Record
          ? `${formatW9TinTypeLabel(w9Record.tinType)} ${w9Record.maskedTin || ""}`.trim()
          : t("Не указано", "Not specified"),
      },
      {
        label: t("Адрес", "Address"),
        value:
          (w9Record &&
            [w9Record.addressLine1, w9Record.cityStateZip].filter(Boolean).join(", ")) ||
          (contractRecord &&
            [
              contractRecord.contractorAddressLine1,
              contractRecord.contractorCityStateZip,
            ]
              .filter(Boolean)
              .join(", ")) ||
          t("Не указан", "Not specified"),
        wide: true,
      },
    ];
    const documentsComplete = Boolean(contractRecord && w9Record);
    const documentsPanelMarkup = `${renderAdminClientInfoGrid(documentsInfoItems)}
      <div class="admin-inline-actions admin-w9-preview-actions">
        ${contractDownloadPath
          ? `<a class="admin-button admin-button-secondary" href="${escapeHtmlAttribute(contractDownloadPath)}" download>${t("Скачать Contract", "Download contract")}</a>`
          : ""}
        ${w9DownloadPath
          ? `<a class="admin-button admin-button-secondary" href="${escapeHtmlAttribute(w9DownloadPath)}" download>${t("Скачать W-9", "Download W-9")}</a>`
          : ""}
        ${!documentsComplete && w9ReminderAvailable
          ? `<form class="admin-inline-actions admin-w9-empty-actions" method="post" action="${ADMIN_STAFF_PATH}">
              <input type="hidden" name="action" value="resend-staff-w9-reminder">
              <input type="hidden" name="staffId" value="${escapeHtmlAttribute(staffSummary.id)}">
              <input type="hidden" name="userId" value="${escapeHtmlAttribute(linkedUser.id)}">
              <input type="hidden" name="staffName" value="${escapeHtmlAttribute(staffSummary.name || linkedUser.email)}">
              <button class="admin-button admin-button-secondary" type="submit">${t("Отправить повторно", "Resend reminder")}</button>
            </form>`
          : ""}
      </div>
      ${!documentsComplete
        ? `<div class="admin-alert admin-alert-muted" style="margin-top:16px;">${t("Сотрудник ещё не завершил onboarding-документы. Напоминание отправит ссылку на Contract + W-9 в личном кабинете.", "The staff member has not completed their onboarding documents. The reminder includes a link to the contract and W-9 in their account.")}</div>`
        : ""}`;

    return `<dialog class="admin-dialog" id="${escapeHtmlAttribute(dialogId)}" aria-labelledby="${escapeHtmlAttribute(`${dialogId}-title`)}">
      <div class="admin-dialog-panel admin-staff-dialog-panel">
        <div class="admin-dialog-head admin-dialog-hero">
          <div class="admin-dialog-hero-main">
            <div class="admin-client-avatar admin-client-avatar-large ${escapeHtmlAttribute(getAdminClientAvatarToneClass(staffSummary.name))}">${escapeHtml(getAdminClientAvatarInitials(staffSummary.name))}</div>
            <div class="admin-dialog-copy-block admin-dialog-hero-copy">
              <p class="admin-card-eyebrow">${t("Команда", "Team")}</p>
              <div class="admin-dialog-hero-title-block">
                <h2 class="admin-dialog-title" id="${escapeHtmlAttribute(`${dialogId}-title`)}">${escapeHtml(titleLabel)} <span class="admin-staff-dialog-title-role">(${escapeHtml(roleLabel)})</span></h2>
                <div class="admin-dialog-hero-meta-stack">
                  <p class="admin-dialog-hero-detail admin-client-dialog-meta">${escapeHtml(contactLabel)}</p>
                  ${staffSummary.address ? `<p class="admin-dialog-hero-detail admin-staff-dialog-address">${escapeHtml(staffSummary.address)}</p>` : ""}
                </div>
              </div>
            </div>
          </div>
          <div class="admin-inline-actions admin-dialog-head-actions admin-dialog-hero-actions">
            ${renderAdminToggleIconButton(t("Редактировать сотрудника", "Edit staff member"), editPanelId, {
              openLabel: t("Скрыть", "Hide"),
              closedLabel: t("Редактировать сотрудника", "Edit staff member"),
            })}
            ${renderAdminDialogCloseButton(dialogId)}
          </div>
        </div>
        <div class="admin-client-dialog-body admin-staff-dialog-body">
          <section class="admin-client-summary-panel admin-staff-summary-panel">
            <div class="admin-client-summary-head">
              <div class="admin-client-summary-copy-block">
                <div class="admin-badge-row admin-client-badge-row">
                  ${summaryBadges}
                </div>
                <p class="admin-client-summary-copy">${escapeHtml(heroCopy)}</p>
              </div>
            </div>
            <div class="admin-client-metric-grid admin-client-metric-grid-dialog">
              <article class="admin-client-metric-card">
                <span class="admin-client-metric-label">${t("Роль", "Role")}</span>
                <p class="admin-client-metric-value">${escapeHtml(roleLabel)}</p>
              </article>
              <article class="admin-client-metric-card">
                <span class="admin-client-metric-label">${t("Оплата", "Pay")}</span>
                <p class="admin-client-metric-value">${escapeHtml(compensationLabel)}</p>
              </article>
              <article class="admin-client-metric-card">
                <span class="admin-client-metric-label">${t("В графике", "Scheduled")}</span>
                <p class="admin-client-metric-value">${escapeHtml(formatOrderCountDisplay(staffSummary.scheduledCount))}</p>
              </article>
              <article class="admin-client-metric-card">
                <span class="admin-client-metric-label">${t("На 7 дней", "Next 7 days")}</span>
                <p class="admin-client-metric-value">${escapeHtml(formatOrderCountDisplay(staffSummary.upcomingWeekCount))}</p>
              </article>
              <article class="admin-client-metric-card">
                <span class="admin-client-metric-label">${t("Следующая смена", "Next shift")}</span>
                <p class="admin-client-metric-value">${escapeHtml(nextShiftLabel)}</p>
              </article>
            </div>
          </section>
          <section class="admin-client-section admin-client-section-side admin-staff-workload-section">
            <div class="admin-subsection-head">
              <h3 class="admin-subsection-title">${t("Рабочая сводка", "Work Summary")}</h3>
              <span class="admin-action-hint">${t("Смены и заметки", "Shifts and notes")}</span>
            </div>
            ${renderAdminClientInfoGrid(workloadItems)}
          </section>
          <section class="admin-client-section admin-client-section-side admin-staff-workload-section">
            <div class="admin-subsection-head">
              <h3 class="admin-subsection-title">${t("Документы сотрудника", "Staff Documents")}</h3>
              <span class="admin-action-hint">${t("Contract и W-9", "Contract and W-9")}</span>
            </div>
            ${documentsPanelMarkup}
          </section>
          ${renderAdminGhlSmsComposer({
            req: options.req,
            actionPath: ADMIN_STAFF_PATH,
            targetType: "staff",
            targetRef: staffSummary.id,
            targetFieldName: "staffId",
            targetFieldValue: staffSummary.id,
            returnTo: detailReturnTo,
            phone: staffSummary.phone,
            contactId: "",
            historyEntries: getStaffSmsHistoryEntries(staffSummary),
            leadConnectorConfigured: Boolean(options.leadConnectorConfigured),
            canEdit: options.canEdit,
            noticePrefix: "staff",
            title: t("SMS сотруднику", "Text Staff Member"),
            description: t("Быстрая отправка сообщения сотруднику через Go High Level.", "Send a quick message to this staff member through Go High Level."),
            messagePlaceholder: t("Напишите сотруднику короткое SMS-сообщение...", "Write a short text message..."),
          })}
          ${renderStaffCalendarPanel(staffSummary)}
          <section class="admin-client-section admin-staff-form-section" id="${escapeHtmlAttribute(editPanelId)}" data-admin-toggle-panel hidden>
            <form
              class="admin-form-grid"
              id="${escapeHtmlAttribute(editFormId)}"
              method="post"
              action="${ADMIN_STAFF_PATH}"
              data-admin-async-save="true"
              data-admin-async-success="${t("Карточка сотрудника сохранена.", "Staff profile saved.")}"
              data-admin-async-error="${t("Не удалось сохранить карточку сотрудника.", "Could not save the staff profile.")}"
            >
              <input type="hidden" name="action" value="update-staff">
              <input type="hidden" name="staffId" value="${escapeHtmlAttribute(staffSummary.id)}">
              ${linkedUser ? `<input type="hidden" name="userId" value="${escapeHtmlAttribute(linkedUser.id)}">` : ""}
              <div class="admin-form-grid admin-form-grid-two">
                <label class="admin-label">
                  ${t("Имя", "Name")}
                  <input class="admin-input" type="text" name="name" value="${escapeHtmlText(staffSummary.name)}" required>
                </label>
                <label class="admin-label">
                  ${t("Роль", "Role")}
                  <select class="admin-input" name="role">
                    ${USER_ROLE_VALUES.map((role) => `<option value="${escapeHtmlAttribute(role)}"${accessRoleValue === role ? " selected" : ""}>${escapeHtml(formatWorkspaceRoleLabel(role))}</option>`).join("")}
                  </select>
                  <small class="admin-field-hint">${t("Эта роль используется и в карточке сотрудника, и для прав доступа.", "This role is shown on the staff profile and controls account permissions.")}</small>
                </label>
                ${renderAdminPhoneInput("phone", staffSummary.phone)}
                <label class="admin-label">
                  Email
                  <input class="admin-input" type="email" name="email" value="${escapeHtmlText(staffSummary.email)}" placeholder="team@shynli.com">
                </label>
                ${renderStaffCompensationFields({
                  value: staffSummary.compensationValue,
                  type: staffSummary.compensationType,
                })}
              </div>
              ${renderStaffAddressField({
                id: `${dialogId}-address`,
                value: staffSummary.address,
              })}
              <label class="admin-label">
                ${t("Статус", "Status")}
                <select class="admin-input" name="status">
                  ${STAFF_STATUS_VALUES.map((status) => `<option value="${escapeHtmlAttribute(status)}"${staffSummary.status === status ? " selected" : ""}>${escapeHtml(formatStaffStatusDisplay(status))}</option>`).join("")}
                </select>
              </label>
              <label class="admin-label">
                ${t("Заметки", "Notes")}
                <textarea class="admin-input" name="notes" placeholder="${t("Районы, предпочтительные смены, ключи, транспорт", "Areas, preferred shifts, keys, transportation")}">${escapeHtml(staffSummary.notes)}</textarea>
              </label>
              <p class="admin-field-note" data-admin-async-feedback hidden></p>
            </form>
            <div class="admin-dialog-actions-row">
              <div class="admin-inline-actions">
                <button class="admin-button" type="submit" form="${escapeHtmlAttribute(editFormId)}">${t("Сохранить карточку", "Save profile")}</button>
              </div>
              ${canDelete
                ? `<form class="admin-inline-actions admin-inline-actions-end" method="post" action="${ADMIN_STAFF_PATH}">
                    <input type="hidden" name="action" value="delete-staff">
                    <input type="hidden" name="staffId" value="${escapeHtmlAttribute(staffSummary.id)}">
                    ${renderAdminDeleteIconButton(t("Удалить сотрудника", "Delete staff member"))}
                  </form>`
                : ""}
            </div>
          </section>
        </div>
      </div>
    </dialog>`;
  }

  return {
    getStaffDialogId,
    renderStaffAddressField,
    getStaffNextOrderName,
    renderStaffCalendarPanel,
    renderStaffEditDialog,
  };
}

module.exports = {
  createStaffViewDialogHelpers,
};
