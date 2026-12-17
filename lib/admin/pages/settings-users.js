"use strict";

const { t } = require("../interface-language");

function createSettingsUsersHelpers(deps = {}) {
  const {
    ADMIN_GOOGLE_MAIL_CONNECT_PATH,
    ADMIN_SETTINGS_PATH,
    STAFF_STATUS_VALUES,
    USER_ROLE_VALUES,
    USER_STATUS_VALUES,
    buildAdminRedirectPath,
    escapeHtml,
    escapeHtmlAttribute,
    escapeHtmlText,
    formatAdminDateTime,
    formatAdminPhoneNumber,
    formatOrderCountLabel,
    formatSettingsMetaCount,
    formatStaffStatusLabel,
    getAdminClientAvatarInitials,
    getAdminClientAvatarToneClass,
    isEmployeeLinkedUser,
    normalizeString,
    renderAdminBadge,
    renderAdminCard,
    renderAdminDeleteIconButton,
    renderAdminDialogCloseButton,
    renderAdminPhoneInput,
    renderEmployeeToggleField,
    renderStaffAddressField,
    renderStaffCompensationFields,
  } = deps;

  function formatOrderCountDisplay(count) {
    return t(formatOrderCountLabel(count), `${count} ${count === 1 ? "order" : "orders"}`);
  }

  function formatStaffStatusDisplay(status) {
    const english = status === "inactive" ? "Inactive" : status === "on_leave" ? "On leave" : "Active";
    return t(formatStaffStatusLabel(status), english);
  }

  function buildSettingsSectionPath(section, notice = "", extraParams = {}) {
    const normalizedSection = section === "checklists" ? "checklists" : "users";
    return buildAdminRedirectPath(ADMIN_SETTINGS_PATH, {
      section: normalizedSection,
      notice,
      ...extraParams,
    });
  }

  function buildSettingsRedirectPath(serviceType, notice = "") {
    const normalizedServiceType = normalizeString(serviceType, 32).toLowerCase();
    const pathWithQuery = buildSettingsSectionPath("checklists", notice, {
      serviceType: normalizedServiceType,
    });
    return normalizedServiceType ? `${pathWithQuery}#settings-${normalizedServiceType}` : pathWithQuery;
  }

  function buildSettingsUsersRedirectPath(notice = "") {
    return `${buildSettingsSectionPath("users", notice)}#settings-users`;
  }

  function renderSettingsSectionNav(activeSection, stats = {}, options = {}) {
    const checklistCount = Number.isFinite(stats.checklistCount) ? stats.checklistCount : 0;
    const userCount = Number.isFinite(stats.userCount) ? stats.userCount : 0;
    const actions = options.actions || "";
    const items = [
      {
        key: "users",
        label: t("Пользователи", "Users"),
        meta: t(formatSettingsMetaCount(userCount, "аккаунт", "аккаунта", "аккаунтов"), `${userCount} ${userCount === 1 ? "account" : "accounts"}`),
        href: buildSettingsSectionPath("users"),
      },
      {
        key: "checklists",
        label: t("Чек-листы", "Checklists"),
        meta: t(formatSettingsMetaCount(checklistCount, "шаблон", "шаблона", "шаблонов"), `${checklistCount} ${checklistCount === 1 ? "template" : "templates"}`),
        href: buildSettingsSectionPath("checklists"),
      },
    ];

    return `<div class="admin-settings-nav-row">
      <div class="admin-subnav-strip admin-settings-nav">
        ${items
          .map(
            (item) => `<a class="admin-subnav-link admin-settings-nav-link${item.key === activeSection ? " admin-subnav-link-active admin-settings-nav-link-active" : ""}" href="${item.href}">
              <span class="admin-settings-nav-label">${escapeHtml(item.label)}</span>
              <span class="admin-settings-nav-meta">${escapeHtml(item.meta)}</span>
            </a>`
          )
          .join("")}
      </div>
      ${actions ? `<div class="admin-settings-nav-actions">${actions}</div>` : ""}
    </div>`;
  }

  function formatSettingsUserStatusLabel(status) {
    return status === "inactive" ? t("Не активен", "Inactive") : t("Активен", "Active");
  }

  function formatSettingsUserRoleLabel(role) {
    if (role === "admin") return t("Админ", "Admin");
    if (role === "manager") return t("Менеджер", "Manager");
    if (role === "viewer") return t("Наблюдатель", "Viewer");
    return t("Клинер", "Cleaner");
  }

  function formatInviteEmailErrorMessage(errorValue) {
    const normalized = normalizeString(errorValue, 240);
    if (!normalized) return "";

    const rawMessage = normalized.replace(/^ACCOUNT_INVITE_EMAIL_SEND_FAILED:/i, "").trim();
    const compact = rawMessage.toLowerCase();

    if (compact.includes("google_mail_connection_missing")) {
      return t("Google Mail ещё не подключён. Подключите сервисный ящик в блоке почты выше.", "Google Mail is not connected. Connect the service mailbox in the mail section above.");
    }
    if (compact.includes("invalid_grant")) {
      return t("Google отключил refresh token или соединение истекло. Переподключите Gmail.", "The Google refresh token was revoked or the connection expired. Reconnect Gmail.");
    }
    if (
      compact.includes("insufficient") ||
      compact.includes("permission") ||
      compact.includes("gmail.send")
    ) {
      return t("Google не дал приложению право на отправку писем. Переподключите Gmail и подтвердите доступ.", "Google did not grant permission to send mail. Reconnect Gmail and grant access.");
    }
    if (
      compact.includes("invalid login") ||
      compact.includes("username and password not accepted") ||
      compact.includes("535")
    ) {
      return t("SMTP не принял логин или app password. Проверьте relay mailbox и пароль приложения.", "SMTP rejected the username or app password. Check the relay mailbox credentials.");
    }
    if (compact.includes("missing credentials")) {
      return t("В Render не подхватились SMTP логин или пароль.", "The SMTP username or password is missing in Render.");
    }
    if (
      compact.includes("econnrefused") ||
      compact.includes("connection timeout") ||
      compact.includes("etimedout") ||
      compact.includes("enotfound")
    ) {
      return t("Не удалось подключиться к SMTP relay. Проверьте host, port и доступность Google SMTP.", "Could not connect to the SMTP relay. Check the host, port, and Google SMTP availability.");
    }
    if (compact.includes("tls")) {
      return t("SMTP отклонил TLS-соединение. Проверьте настройки TLS в Google Workspace и Render.", "SMTP rejected the TLS connection. Check the TLS settings in Google Workspace and Render.");
    }
    if (compact.includes("auth")) {
      return t("Google Workspace отклонил SMTP-аутентификацию. Проверьте relay rule и app password.", "Google Workspace rejected SMTP authentication. Check the relay rule and app password.");
    }

    return rawMessage;
  }

  function renderInviteEmailStatusCard(status = {}) {
    const googleConfigured = Boolean(status.googleConfigured);
    const googleConnected = Boolean(status.googleConnected);
    const legacyConfigured = Boolean(status.legacyConfigured);
    const canSendTest = googleConnected || legacyConfigured;
    const connectHref = status.googleAccountEmail
      ? `${ADMIN_GOOGLE_MAIL_CONNECT_PATH}?email=${encodeURIComponent(status.googleAccountEmail)}`
      : ADMIN_GOOGLE_MAIL_CONNECT_PATH;

    let copy = t("Автоматическая отправка invite-писем пока не настроена.", "Automatic invitation emails are not configured yet.");
    let details = `<div class="admin-empty-state">${t("Подключите Gmail API, чтобы письма с подтверждением email уходили без SMTP relay.", "Connect the Gmail API to send verification emails without an SMTP relay.")}</div>`;
    let collapsedStatus = t("Почта ещё не настроена", "Mail is not configured yet");
    let collapsedMeta = t("Нужно подключить сервисный ящик", "Connect a service mailbox");

    if (googleConnected) {
      copy = t("Сервисный ящик подключён через Gmail API. Новые invite-письма уходят сразу через Google.", "The service mailbox is connected through the Gmail API. New invitations are sent through Google.");
      collapsedStatus = t("Подключено через Gmail API", "Connected through the Gmail API");
      collapsedMeta = status.googleAccountEmail || "Google Mail OAuth2";
      details = `<div class="admin-property-list">
        <div class="admin-property-row">
          <span class="admin-property-label">${t("Канал", "Channel")}</span>
          <span class="admin-property-value">Google Mail OAuth2</span>
        </div>
        <div class="admin-property-row">
          <span class="admin-property-label">${t("Аккаунт", "Account")}</span>
          <span class="admin-property-value">${escapeHtml(status.googleAccountEmail || t("Подключён", "Connected"))}</span>
        </div>
        ${status.legacyFromEmail ? `<div class="admin-property-row">
          <span class="admin-property-label">From header</span>
          <span class="admin-property-value">${escapeHtml(status.legacyFromEmail)}</span>
        </div>` : ""}
      </div>`;
    } else if (googleConfigured) {
      copy = t("Google Mail OAuth уже настроен. Осталось один раз подключить сервисный ящик и invite-письма начнут уходить через Gmail API.", "Google Mail OAuth is configured. Connect the service mailbox to send invitations through the Gmail API.");
      collapsedStatus = t("Gmail готов к подключению", "Gmail is ready to connect");
      collapsedMeta = t("OAuth client уже настроен", "OAuth client configured");
      details = `<div class="admin-empty-state">${t("OAuth client найден, но соединение с Google Mail ещё не завершено.", "The OAuth client is configured, but the Google Mail connection is incomplete.")}</div>`;
    } else if (legacyConfigured) {
      copy = t("Сейчас письма уходят через legacy transport. Gmail API можно подключить здесь же для более надёжной отправки.", "Email uses the legacy transport. You can connect the Gmail API here for more reliable delivery.");
      collapsedStatus = t("Сейчас работает legacy transport", "Using the legacy transport");
      collapsedMeta = status.legacyProvider || "Email";
      details = `<div class="admin-property-list">
        <div class="admin-property-row">
          <span class="admin-property-label">${t("Канал", "Channel")}</span>
          <span class="admin-property-value">${escapeHtml(status.legacyProvider || "Email")}</span>
        </div>
        ${status.legacyFromEmail ? `<div class="admin-property-row">
          <span class="admin-property-label">From header</span>
          <span class="admin-property-value">${escapeHtml(status.legacyFromEmail)}</span>
        </div>` : ""}
      </div>`;
    }

    return renderAdminCard(
      t("Почта приглашений", "Invitation Email"),
      copy,
      `<details class="admin-details admin-settings-disclosure">
        <summary class="admin-settings-disclosure-summary">
          <span class="admin-settings-disclosure-copy">
            <span class="admin-settings-disclosure-title">${escapeHtml(collapsedStatus)}</span>
            <span class="admin-settings-disclosure-meta">${escapeHtml(collapsedMeta)}</span>
          </span>
          <span class="admin-settings-disclosure-toggle">${t("Открыть детали", "Show details")}</span>
        </summary>
        <div class="admin-settings-disclosure-body">
          ${details}
          ${status.googleLastError ? `<p class="admin-helper-copy" style="margin-top:10px;color:#b42318;">${escapeHtml(formatInviteEmailErrorMessage(status.googleLastError))}</p>` : ""}
          <div class="admin-inline-actions" style="margin-top:14px;">
            ${googleConfigured
              ? `<a class="admin-button" href="${connectHref}">${googleConnected ? t("Переподключить Gmail", "Reconnect Gmail") : t("Подключить Gmail", "Connect Gmail")}</a>`
              : `<span class="admin-helper-copy">${t("Добавьте GOOGLE_MAIL_CLIENT_ID и GOOGLE_MAIL_CLIENT_SECRET в Render, затем вернитесь сюда.", "Add GOOGLE_MAIL_CLIENT_ID and GOOGLE_MAIL_CLIENT_SECRET in Render, then return here.")}</span>`}
            ${googleConnected
              ? `<form method="post" action="${ADMIN_SETTINGS_PATH}">
                  <input type="hidden" name="action" value="disconnect-google-mail">
                  <button class="admin-button admin-button-secondary" type="submit">${t("Отключить", "Disconnect")}</button>
                </form>`
              : ""}
          </div>
          ${canSendTest
            ? `<form class="admin-form-grid admin-form-grid-two" method="post" action="${ADMIN_SETTINGS_PATH}" style="margin-top:14px;">
                <input type="hidden" name="action" value="send_test_invite_email">
                <label class="admin-label">
                  ${t("Тестовое письмо", "Test email")}
                  <input class="admin-input" type="email" name="testEmail" placeholder="client@example.com" required>
                </label>
                <div class="admin-inline-actions" style="align-self:end;">
                  <button class="admin-button admin-button-secondary" type="submit">${t("Отправить тест", "Send test")}</button>
                </div>
              </form>`
            : ""}
        </div>
      </details>`,
      { eyebrow: t("Почта", "Email"), muted: true }
    );
  }

  function renderSettingsCreateUserForm(options = {}) {
    const inviteStatus = options.inviteEmailStatus || {};
    const inviteHelperCopy = options.inviteEmailConfigured
      ? inviteStatus.googleConnected
        ? `${t("После создания сотрудник получит письмо через Gmail API от ", "The new staff member will receive a Gmail API email from ")}${escapeHtml(inviteStatus.googleAccountEmail || t("подключённого ящика", "the connected mailbox"))}${t(". После подтверждения email он сам задаст первый пароль.", ". After verifying their email, they can set their own password.")}`
        : t("После создания сотрудник получит письмо со ссылкой на подтверждение email и сам задаст первый пароль.", "The new staff member will receive a verification link and set their own password.")
      : inviteStatus.googleConfigured
        ? t("Google Mail OAuth уже настроен, но сервисный ящик ещё не подключён. Сначала завершите подключение в блоке почты выше.", "Google Mail OAuth is configured, but the service mailbox is not connected. Complete the connection in the mail section above.")
        : t("Если письмо-приглашение не настроено, задайте стартовый пароль вручную. Иначе сотрудник не завершит первый вход.", "Set an initial password manually if invitations are not configured. Otherwise the staff member cannot sign in.");

    return `<form
      class="admin-form-grid"
      method="post"
      action="${ADMIN_SETTINGS_PATH}"
      data-admin-async-save="true"
      data-admin-async-success="${t("Карточка сотрудника сохранена.", "Staff profile saved.")}"
      data-admin-async-error="${t("Не удалось сохранить карточку сотрудника.", "Could not save the staff profile.")}"
    >
      <input type="hidden" name="action" value="create_user">
      <div class="admin-form-grid admin-form-grid-two">
        <label class="admin-label">
          ${t("Имя пользователя", "User name")}
          <input class="admin-input" type="text" name="name" placeholder="Anna Petrova" required>
        </label>
        <label class="admin-label">
          ${t("Роль", "Role")}
          <select class="admin-input" name="role">
            ${USER_ROLE_VALUES.map((role) => `<option value="${escapeHtmlAttribute(role)}">${escapeHtml(formatSettingsUserRoleLabel(role))}</option>`).join("")}
          </select>
        </label>
        ${renderEmployeeToggleField(true)}
        <label class="admin-label">
          ${t("Язык админки", "Admin interface language")}
          <select class="admin-input" name="interfaceLanguage">
            <option value="ru">Русский</option>
            <option value="en">English</option>
          </select>
        </label>
        <label class="admin-label">
          ${t("Доступ в систему", "Account access")}
          <select class="admin-input" name="status">
            ${USER_STATUS_VALUES.map((status) => `<option value="${escapeHtmlAttribute(status)}">${escapeHtml(formatSettingsUserStatusLabel(status))}</option>`).join("")}
          </select>
        </label>
        <label class="admin-label">
          ${t("Статус сотрудника", "Staff status")}
          <select class="admin-input" name="staffStatus">
            ${STAFF_STATUS_VALUES.map((status) => `<option value="${escapeHtmlAttribute(status)}">${escapeHtml(formatStaffStatusDisplay(status))}</option>`).join("")}
          </select>
        </label>
        <label class="admin-label">
          ${t("Email для входа", "Sign-in email")}
          <input class="admin-input" type="email" name="email" placeholder="employee@shynli.com" required>
        </label>
        ${renderAdminPhoneInput("phone", "")}
        ${renderStaffCompensationFields({})}
      </div>
      ${renderStaffAddressField({
        id: "settings-user-create-address",
      })}
      <p class="admin-field-note">${t("Менеджеру, на которого нельзя назначать заказы, телефон и адрес не обязательны.", "Phone and address are optional for managers who cannot be assigned to jobs.")}</p>
      <label class="admin-label">
        ${t("Заметки", "Notes")}
        <textarea class="admin-input" name="notes" placeholder="${t("Районы, предпочтительные смены, комментарий по сотруднику", "Areas, preferred shifts, notes about the staff member")}"></textarea>
      </label>
      <label class="admin-label">
        ${t("Стартовый пароль", "Initial password")}
        <input class="admin-input" type="password" name="password" minlength="8" placeholder="${t("Необязательно. Оставьте пустым для первого входа через email", "Optional. Leave blank for email-based setup.")}">
      </label>
      <div class="admin-inline-actions">
        <button class="admin-button" type="submit">${t("Создать пользователя", "Create user")}</button>
        <button class="admin-button admin-button-secondary" type="button" data-admin-dialog-close="admin-user-create-dialog">${t("Отмена", "Cancel")}</button>
      </div>
      <p class="admin-helper-copy">${inviteHelperCopy}</p>
    </form>`;
  }

  function renderCreateUserDialog(options = {}) {
    const autoOpenAttr = options.autoOpen ? ' data-admin-dialog-autopen="true"' : "";

    return `<dialog class="admin-dialog" id="admin-user-create-dialog"${autoOpenAttr} aria-labelledby="admin-user-create-title">
      <div class="admin-dialog-panel">
        <div class="admin-dialog-head">
          <div class="admin-dialog-copy-block">
            <p class="admin-card-eyebrow">${t("Пользователи", "Users")}</p>
            <h2 class="admin-dialog-title" id="admin-user-create-title">${t("Новый пользователь", "New User")}</h2>
            <p class="admin-dialog-copy">${t("Создайте рабочий аккаунт и выберите его уровень доступа.", "Create a staff account and choose its access level.")}</p>
          </div>
          ${renderAdminDialogCloseButton("admin-user-create-dialog")}
        </div>
        ${renderSettingsCreateUserForm(options)}
      </div>
    </dialog>`;
  }

  function renderSettingsUserEditor(user, linkedStaff, staffSummary, options = {}) {
    const roleBadgeTone =
      user.role === "admin" ? "success" : user.role === "manager" ? "outline" : "muted";
    const verificationBadge =
      user.emailVerificationRequired && !user.emailVerifiedAt
        ? renderAdminBadge(t("Ждёт подтверждения email", "Awaiting email verification"), "outline")
        : "";
    const inactiveBadge =
      normalizeString(user.status, 32).toLowerCase() === "inactive"
        ? renderAdminBadge(t("Не активен", "Inactive"), "muted")
        : "";
    const inviteErrorCopy = !user.emailVerifiedAt && user.inviteEmailLastError
      ? formatInviteEmailErrorMessage(user.inviteEmailLastError)
      : "";
    const canResendInvite = options.inviteEmailConfigured && !user.emailVerifiedAt;

    return `<form class="admin-form-grid" method="post" action="${ADMIN_SETTINGS_PATH}">
      <input type="hidden" name="action" value="update_user">
      <input type="hidden" name="userId" value="${escapeHtmlAttribute(user.id)}">
      <input type="hidden" name="staffId" value="${escapeHtmlAttribute(user.staffId || "")}">
      <div class="admin-inline-badge-row">
        ${renderAdminBadge(formatSettingsUserRoleLabel(user.role), roleBadgeTone)}
        ${inactiveBadge}
        ${user.lastLoginAt ? renderAdminBadge(`${t("Вход: ", "Sign-in: ")}${formatAdminDateTime(user.lastLoginAt)}`, "outline") : renderAdminBadge(t("Пока не входил", "Never signed in"), "muted")}
        ${verificationBadge}
      </div>
      ${inviteErrorCopy ? `<p class="admin-helper-copy" style="margin-top:8px;color:#b42318;">${escapeHtml(inviteErrorCopy)}</p>` : ""}
      <div class="admin-form-grid admin-form-grid-two">
        <label class="admin-label">
          ${t("Имя сотрудника", "Staff name")}
          <input class="admin-input" type="text" name="name" value="${escapeHtmlText(linkedStaff ? linkedStaff.name : "")}" required>
        </label>
        <label class="admin-label">
          ${t("Роль", "Role")}
          <select class="admin-input" name="role">
            ${USER_ROLE_VALUES.map((role) => `<option value="${escapeHtmlAttribute(role)}"${user.role === role ? " selected" : ""}>${escapeHtml(formatSettingsUserRoleLabel(role))}</option>`).join("")}
          </select>
        </label>
        ${renderEmployeeToggleField(isEmployeeLinkedUser(user))}
        <label class="admin-label">
          ${t("Доступ в систему", "Account access")}
          <select class="admin-input" name="status">
            ${USER_STATUS_VALUES.map((status) => `<option value="${escapeHtmlAttribute(status)}"${user.status === status ? " selected" : ""}>${escapeHtml(formatSettingsUserStatusLabel(status))}</option>`).join("")}
          </select>
        </label>
        <label class="admin-label">
          ${t("Статус сотрудника", "Staff status")}
          <select class="admin-input" name="staffStatus">
            ${STAFF_STATUS_VALUES.map((status) => `<option value="${escapeHtmlAttribute(status)}"${(linkedStaff ? linkedStaff.status : "active") === status ? " selected" : ""}>${escapeHtml(formatStaffStatusDisplay(status))}</option>`).join("")}
          </select>
        </label>
        <label class="admin-label">
          Email
          <input class="admin-input" type="email" name="email" value="${escapeHtmlText(user.email)}" required>
        </label>
        ${renderAdminPhoneInput("phone", user.phone)}
        ${renderStaffCompensationFields({
          value: linkedStaff ? linkedStaff.compensationValue : "",
          type: linkedStaff ? linkedStaff.compensationType : "fixed",
        })}
      </div>
      ${renderStaffAddressField({
        id: `settings-user-address-${user.id}`,
        value: linkedStaff ? linkedStaff.address : "",
      })}
      <label class="admin-label">
        ${t("Заметки", "Notes")}
        <textarea class="admin-input" name="notes" placeholder="${t("Районы, доступность, комментарий по сотруднику", "Areas, availability, notes about the staff member")}">${escapeHtml(linkedStaff ? linkedStaff.notes : "")}</textarea>
      </label>
      <label class="admin-label">
        ${t("Новый пароль", "New password")}
        <input class="admin-input" type="password" name="password" minlength="8" placeholder="${t("Оставьте пустым, если менять не нужно", "Leave blank to keep the current password")}">
      </label>
      <p class="admin-field-note" data-admin-async-feedback hidden></p>
      <div class="admin-inline-actions">
        <button class="admin-button" type="submit">${t("Сохранить сотрудника", "Save staff member")}</button>
      </div>
    </form>
    ${canResendInvite
      ? `<form class="admin-inline-actions" method="post" action="${ADMIN_SETTINGS_PATH}">
          <input type="hidden" name="action" value="resend_user_invite">
          <input type="hidden" name="userId" value="${escapeHtmlAttribute(user.id)}">
          <input type="hidden" name="staffName" value="${escapeHtmlAttribute(linkedStaff ? linkedStaff.name : user.email)}">
          <button class="admin-button admin-button-secondary" type="submit">${t("Отправить письмо ещё раз", "Resend email")}</button>
        </form>`
      : ""}
    ${options.canDelete
      ? `<form class="admin-inline-actions admin-inline-actions-end" method="post" action="${ADMIN_SETTINGS_PATH}">
          <input type="hidden" name="action" value="delete_user">
          <input type="hidden" name="userId" value="${escapeHtmlAttribute(user.id)}">
          ${renderAdminDeleteIconButton(t("Удалить пользователя", "Delete user"))}
        </form>`
      : ""}
    ${staffSummary ? `<p class="admin-helper-copy">${t("Сейчас у сотрудника ", "Currently assigned: ")}${escapeHtml(formatOrderCountDisplay(staffSummary.assignedCount))}${t(" и ", " and ")}${escapeHtml(formatOrderCountDisplay(staffSummary.upcomingWeekCount))}${t(" на ближайшие 7 дней.", " in the next 7 days.")}</p>` : ""}`;
  }

  function renderSettingsUserDialog(user, linkedStaff, staffSummary, options = {}) {
    const dialogId = `admin-settings-user-dialog-${escapeHtmlAttribute(user.id)}`;
    const subtitle = linkedStaff
      ? `${formatSettingsUserRoleLabel(user.role)} • ${staffSummary ? formatOrderCountDisplay(staffSummary.assignedCount) : t("0 заказов", "0 orders")}`
      : t("Привязка к сотруднику потеряна.", "The linked staff record is missing.");
    const titleLabel = linkedStaff ? linkedStaff.name : user.email;
    const contactLabel = [user.email, formatAdminPhoneNumber(user.phone) || user.phone || ""].filter(Boolean).join(" • ");
    const addressLabel = linkedStaff && linkedStaff.address ? linkedStaff.address : "";
    const avatarToneSeed = linkedStaff ? linkedStaff.name || linkedStaff.id : user.email || user.id;

    return `<dialog class="admin-dialog" id="${dialogId}" aria-labelledby="${dialogId}-title">
      <div class="admin-dialog-panel admin-client-dialog-panel">
        <div class="admin-dialog-head admin-dialog-hero">
          <div class="admin-dialog-hero-main">
            <div class="admin-client-avatar admin-client-avatar-large ${escapeHtmlAttribute(getAdminClientAvatarToneClass(avatarToneSeed))}">${escapeHtml(getAdminClientAvatarInitials(titleLabel))}</div>
            <div class="admin-dialog-copy-block admin-dialog-hero-copy">
              <p class="admin-card-eyebrow">${t("Пользователь", "User")}</p>
              <div class="admin-dialog-hero-title-block">
                <h2 class="admin-dialog-title" id="${dialogId}-title">${escapeHtml(titleLabel)}</h2>
                <p class="admin-dialog-hero-subtitle">${escapeHtml(subtitle)}</p>
                <div class="admin-dialog-hero-meta-stack">
                  ${contactLabel ? `<p class="admin-dialog-hero-detail admin-client-dialog-meta">${escapeHtml(contactLabel)}</p>` : ""}
                  ${addressLabel ? `<p class="admin-dialog-hero-detail admin-client-dialog-address">${escapeHtml(addressLabel)}</p>` : ""}
                </div>
              </div>
            </div>
          </div>
          <div class="admin-inline-actions admin-dialog-head-actions admin-dialog-hero-actions">
            ${renderAdminDialogCloseButton(dialogId)}
          </div>
        </div>
        ${renderSettingsUserEditor(user, linkedStaff, staffSummary, options)}
      </div>
    </dialog>`;
  }

  function renderSettingsUsersSection(users, staffRecords, staffSummaryById = new Map(), options = {}) {
    const createUserDialog = renderCreateUserDialog(options);

    if (!users.length) {
      return `<div id="settings-users"></div>
        <div class="admin-empty-state">${t("Пользователей пока нет. Нажмите «Добавить сотрудника», и у него сразу появится личный кабинет.", "No users yet. Choose Add staff member to create an account.")}</div>
        ${createUserDialog}`;
    }

    const userRows = [];
    const userDialogs = [];

    users.forEach((user) => {
      const linkedStaff = staffRecords.find((record) => record.id === user.staffId) || null;
      const staffSummary = linkedStaff ? staffSummaryById.get(linkedStaff.id) || null : null;
      const dialogId = `admin-settings-user-dialog-${escapeHtmlAttribute(user.id)}`;
      const verificationText =
        user.emailVerificationRequired && user.emailVerifiedAt
          ? t("Подтверждён", "Verified")
          : user.emailVerificationRequired
            ? t("Ждёт email", "Awaiting email verification")
            : t("Без шага email", "No email verification");
      const inviteText = user.inviteEmailLastError
        ? t("Ошибка письма", "Email delivery failed")
        : user.inviteEmailSentAt
          ? `${t("Отправлено ", "Sent ")}${formatAdminDateTime(user.inviteEmailSentAt)}`
          : t("Не отправлялось", "Not sent");

      userRows.push(`<tr
          class="admin-table-row-clickable"
          tabindex="0"
          data-admin-dialog-row="true"
          data-admin-dialog-open="${escapeHtmlAttribute(dialogId)}"
          aria-label="${escapeHtmlAttribute(`${t("Открыть пользователя ", "Open user: ")}${linkedStaff ? linkedStaff.name : user.email}`)}"
        >
          <td>
            <div class="admin-table-cell-stack">
              <span class="admin-table-link">${escapeHtml(linkedStaff ? linkedStaff.name : user.email)}</span>
              <span class="admin-table-muted">${escapeHtml(formatSettingsUserRoleLabel(user.role))}</span>
            </div>
          </td>
          <td>
            <div class="admin-table-cell-stack">
              <span class="admin-table-strong">${escapeHtml(user.email)}</span>
              <span class="admin-table-muted">${escapeHtml(formatAdminPhoneNumber(user.phone) || t("Телефон не указан", "No phone number"))}</span>
            </div>
          </td>
          <td>
            <div class="admin-inline-badge-row">
              ${renderAdminBadge(formatSettingsUserStatusLabel(user.status), user.status === "active" ? "success" : "muted")}
              ${renderAdminBadge(verificationText, user.emailVerificationRequired && !user.emailVerifiedAt ? "outline" : "muted")}
            </div>
          </td>
          <td>
            <div class="admin-table-cell-stack">
              <span class="admin-table-strong">${escapeHtml(staffSummary ? formatOrderCountDisplay(staffSummary.assignedCount) : t("0 заказов", "0 orders"))}</span>
              <span class="admin-table-muted">${escapeHtml(staffSummary ? formatOrderCountDisplay(staffSummary.upcomingWeekCount) : t("0 заказов", "0 orders"))}${t(" на 7 дней", " in the next 7 days")}</span>
            </div>
          </td>
          <td>
            <div class="admin-table-cell-stack">
              <span class="admin-table-strong">${escapeHtml(user.lastLoginAt ? formatAdminDateTime(user.lastLoginAt) : t("Пока не входил", "Never signed in"))}</span>
              <span class="admin-table-muted">${escapeHtml(inviteText)}</span>
            </div>
          </td>
        </tr>`);
      userDialogs.push(renderSettingsUserDialog(user, linkedStaff, staffSummary, options));
    });

    return `<div id="settings-users"></div>
      <div class="admin-table-wrap admin-settings-table-wrap">
        <table class="admin-table admin-settings-users-table">
          <thead>
            <tr>
              <th>${t("Пользователь", "User")}</th>
            <th>${t("Контакты", "Contact")}</th>
            <th>${t("Доступ", "Access")}</th>
            <th>${t("Нагрузка", "Workload")}</th>
            <th>${t("Активность", "Activity")}</th>
          </tr>
        </thead>
        <tbody>${userRows.join("")}</tbody>
      </table>
      </div>
      ${userDialogs.join("")}
      ${createUserDialog}`;
  }

  return {
    buildSettingsRedirectPath,
    buildSettingsUsersRedirectPath,
    renderInviteEmailStatusCard,
    renderSettingsSectionNav,
    renderSettingsUsersSection,
  };
}

module.exports = {
  createSettingsUsersHelpers,
};
