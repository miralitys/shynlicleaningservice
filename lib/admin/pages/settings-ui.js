"use strict";

const { t } = require("../interface-language");

function createSettingsUiHelpers(deps = {}) {
  const {
    escapeHtml,
    getRequestUrl,
    normalizeString,
  } = deps;

  function renderEmployeeToggleField(checked = true) {
    return `<div class="admin-label admin-checkbox-field">
      <span>${t("Сотрудник", "Staff member")}</span>
      <input type="hidden" name="isEmployee" value="0">
      <label class="admin-checkbox-row">
        <input type="checkbox" name="isEmployee" value="1"${checked ? " checked" : ""}>
        <span>${t("На этого пользователя можно назначать заказы", "This user can be assigned to orders")}</span>
      </label>
    </div>`;
  }
  function renderSettingsNotice(req) {
    const reqUrl = getRequestUrl(req);
    const notice = normalizeString(reqUrl.searchParams.get("notice"), 80).toLowerCase();
    if (notice === "saved") {
      return `<div class="admin-alert admin-alert-info">${t("Отметки чек-листа сохранены.", "Checklist selections saved.")}</div>`;
    }
    if (notice === "checklist-updated") {
      return `<div class="admin-alert admin-alert-info">${t("Шаблон чек-листа обновлён.", "Checklist template updated.")}</div>`;
    }
    if (notice === "added") {
      return `<div class="admin-alert admin-alert-info">${t("Новый пункт добавлен в шаблон.", "New item added to the template.")}</div>`;
    }
    if (notice === "reset") {
      return `<div class="admin-alert admin-alert-info">${t("Все отметки по этому шаблону сброшены.", "All selections for this template were reset.")}</div>`;
    }
    if (notice === "error") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось сохранить изменения. Попробуйте ещё раз.", "Could not save changes. Try again.")}</div>`;
    }
    if (notice === "user-created") {
      return `<div class="admin-alert admin-alert-info">${t("Пользователь создан.", "User created.")}</div>`;
    }
    if (notice === "user-created-email-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Пользователь создан, письмо со ссылкой на подтверждение уже отправлено.", "User created and verification email sent.")}</div>`;
    }
    if (notice === "user-created-email-skipped") {
      return `<div class="admin-alert admin-alert-info">${t("Пользователь создан. Автоматическая отправка письма сейчас не настроена.", "User created. Automatic email is not configured.")}</div>`;
    }
    if (notice === "user-created-email-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Пользователь создан, но письмо с подтверждением отправить не удалось.", "User created, but the verification email could not be sent.")}</div>`;
    }
    if (notice === "user-invite-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Письмо с подтверждением отправлено повторно.", "Verification email resent.")}</div>`;
    }
    if (notice === "user-invite-error") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось отправить письмо повторно. Проверьте канал почты и текст ошибки в карточке пользователя.", "Could not resend the email. Check the mail connection and the error in the user profile.")}</div>`;
    }
    if (notice === "user-updated") {
      return `<div class="admin-alert admin-alert-info">${t("Пользователь обновлён.", "User updated.")}</div>`;
    }
    if (notice === "user-deleted") {
      return `<div class="admin-alert admin-alert-info">${t("Пользователь удалён.", "User deleted.")}</div>`;
    }
    if (notice === "user-error") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось сохранить пользователя. Проверьте привязку к сотруднику, email и пароль.", "Could not save the user. Check the staff link, email, and password.")}</div>`;
    }
    if (notice === "mail-connected") {
      return `<div class="admin-alert admin-alert-info">${t("Google Mail подключён. Новые invite-письма будут уходить через Gmail API.", "Google Mail connected. New invitations will use the Gmail API.")}</div>`;
    }
    if (notice === "mail-disconnected") {
      return `<div class="admin-alert admin-alert-info">${t("Google Mail отключён.", "Google Mail disconnected.")}</div>`;
    }
    if (notice === "mail-connect-denied") {
      return `<div class="admin-alert admin-alert-error">${t("Google Mail не был подключён: доступ в окне Google был отменён.", "Google Mail was not connected because access was canceled in Google.")}</div>`;
    }
    if (notice === "mail-connect-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось завершить подключение Google Mail. Проверьте OAuth client, Gmail API и redirect URI.", "Could not connect Google Mail. Check the OAuth client, Gmail API, and redirect URI.")}</div>`;
    }
    if (notice === "mail-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Google Mail OAuth пока не настроен. Добавьте client id/secret и подключите сервисный ящик.", "Google Mail OAuth is not configured. Add the client ID and secret, then connect the service mailbox.")}</div>`;
    }
    if (notice === "mail-test-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Тестовое письмо отправлено. Проверьте входящие и spam/promotions.", "Test email sent. Check the inbox, Spam, and Promotions.")}</div>`;
    }
    if (notice === "mail-test-error") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось отправить тестовое письмо. Проверьте подключение Gmail и адрес получателя.", "Could not send the test email. Check the Gmail connection and recipient address.")}</div>`;
    }
    return "";
  }
  function getSettingsSection(req) {
    const reqUrl = getRequestUrl(req);
    const section = normalizeString(reqUrl.searchParams.get("section"), 32).toLowerCase();
    return section === "checklists" ? "checklists" : "users";
  }
  function formatSettingsPlural(count, one, few, many) {
    const absolute = Math.abs(Number(count || 0));
    const mod100 = absolute % 100;
    const mod10 = absolute % 10;
    if (mod100 >= 11 && mod100 <= 19) return many;
    if (mod10 === 1) return one;
    if (mod10 >= 2 && mod10 <= 4) return few;
    return many;
  }
  function formatSettingsMetaCount(count, one, few, many) {
    return `${count} ${formatSettingsPlural(count, one, few, many)}`;
  }
  return {
    renderEmployeeToggleField,
    renderSettingsNotice,
    getSettingsSection,
    formatSettingsPlural,
    formatSettingsMetaCount,
  };
}

module.exports = {
  createSettingsUiHelpers,
};
