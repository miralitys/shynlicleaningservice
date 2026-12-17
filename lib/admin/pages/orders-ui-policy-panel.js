"use strict";
const { t } = require("../interface-language");

function createOrdersUiPolicyPanel(deps = {}) {
  const {
    ADMIN_ORDERS_PATH,
    ADMIN_POLICY_ACCEPTANCE_API_BASE_PATH,
    escapeHtml,
    escapeHtmlAttribute,
    formatAdminDateTime,
    normalizeString,
    renderAdminBadge,
    renderOrderBriefFact,
  } = deps;

  function formatPolicySendError(errorValue) {
    const normalized = normalizeString(errorValue, 500);
    if (!normalized) return "";
    const rawMessage = normalized.replace(/^ACCOUNT_INVITE_EMAIL_SEND_FAILED:/i, "").trim();
    const compact = rawMessage.toLowerCase();
    if (
      compact.includes("invalid_grant") ||
      compact.includes("expired or revoked") ||
      compact.includes("refresh token") ||
      compact.includes("google_mail_refresh_token_missing") ||
      compact.includes("google_mail_token_response_invalid")
    ) {
      return t("Gmail-токен для отправки писем истёк или был отозван. Переподключите Gmail в настройках; пока можно отправить клиенту текущую активную ссылку вручную.", "The Gmail token expired or was revoked. Reconnect Gmail in settings. In the meantime, you can send the active link manually.");
    }
    if (compact.includes("account_invite_email_not_configured")) {
      return t("Email-отправка сейчас не настроена. Пока можно отправить клиенту текущую активную ссылку вручную.", "Email delivery is not configured. You can send the active link manually.");
    }
    return normalized;
  }

  function renderOrderPolicyAcceptancePanel(order, options = {}) {
    const autoSendDisabled = Boolean(order && order.policyAutoSendDisabled);
    const autoSendSetting = options.canEdit !== false && options.editFormId
      ? `<input type="hidden" name="policyAutoSendPreferencePresent" value="1" form="${escapeHtmlAttribute(options.editFormId)}">
        <label class="admin-checkbox">
          <input type="checkbox" name="policyAutoSendDisabled" value="1" form="${escapeHtmlAttribute(options.editFormId)}"${autoSendDisabled ? " checked" : ""}>
          <span>${t("Не отправлять политику автоматически для этого заказа", "Do not send the policy automatically for this order")}</span>
        </label>`
      : autoSendDisabled ? `<p class="admin-order-detail-copy">${t("Автоотправка политики отключена для этого заказа.", "Automatic policy delivery is off for this order.")}</p>` : "";
    if (order && order.policyLookupUnavailable) {
      return `<section class="admin-order-section-card"><h3 class="admin-subsection-title">${t("Подтверждение политик", "Policy acceptance")}</h3>
        ${renderAdminBadge(t("Статус политики не проверен", "Policy status not verified"), "outline")}
        <p class="admin-order-detail-copy">${t("Не удалось проверить ранее подписанную политику. Обновите карточку.", "Could not verify the previously signed policy. Refresh the order details.")}</p>${autoSendSetting}</section>`;
    }
    const policyNotRequired = order && order.serviceType === "free-in-home-estimate";
    if (policyNotRequired) {
      return `<section class="admin-order-section-card" data-order-policy-not-required="true">
        <div class="admin-subsection-head">
          <div>
            <h3 class="admin-subsection-title">${t("Подтверждение политик", "Policy acceptance")}</h3>
            <p class="admin-order-detail-copy">${t("Для бесплатной оценки дома подписание политики не требуется.", "A signed policy is not required for a free in-home estimate.")}</p>
          </div>
          ${renderAdminBadge(t("Не требуется", "Not required"), "muted")}
        </div>
      </section>`;
    }

    const policy = order && order.policyAcceptance ? order.policyAcceptance : null;
    const hasPolicyRecord = Boolean(
      policy && (policy.acceptanceId || policy.envelopeId || policy.sentAt || policy.signedAt)
    );
    const accepted = Boolean(policy && policy.policyAccepted);
    const policyActionAllowed =
      order &&
      order.orderStatus !== "new" &&
      order.orderStatus !== "canceled";
    const canResend = options.canEdit !== false && !accepted && policyActionAllowed;
    const canReset = options.canEdit !== false && hasPolicyRecord && !order.policyInherited;
    const resendLabel = autoSendDisabled ? t("Отправить вручную", "Send manually") : hasPolicyRecord ? t("Отправить ещё раз", "Send again") : t("Отправить ссылку", "Send link");
    const returnTo = normalizeString(options.returnTo, 500) || ADMIN_ORDERS_PATH;
    const certificateUrl =
      accepted && policy && (!order.policyInherited || order.policyHasCertificate)
        ? `${ADMIN_POLICY_ACCEPTANCE_API_BASE_PATH}/${encodeURIComponent(order.policySourceEntryId || order.id)}/certificate`
        : "";

    if (!hasPolicyRecord) {
      return `<section class="admin-order-section-card">
        <div class="admin-subsection-head">
          <div>
            <h3 class="admin-subsection-title">${t("Подтверждение политик", "Policy acceptance")}</h3>
            <p class="admin-order-detail-copy">${autoSendDisabled ? t("Автоотправка политики отключена для этого заказа. Подпись клиента не отмечена.", "Automatic policy delivery is off for this order. The customer's signature has not been recorded.") : t("После перехода заказа в статус Scheduled клиенту автоматически уйдёт ссылка на подтверждение Terms of Service и Payment & Cancellation Policy.", "When the order is scheduled, the customer will automatically receive a link to accept the Terms of Service and Payment & Cancellation Policy.")}</p>
          </div>
        </div>
        <p class="admin-order-summary-ok">${t("Письмо ещё не отправлялось.", "No email has been sent yet.")}</p>
        ${autoSendSetting}
        ${canResend
          ? `<div class="admin-inline-actions admin-form-actions">
              <form method="post" action="${ADMIN_ORDERS_PATH}">
                <input type="hidden" name="action" value="resend-order-policy">
                <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
                <button class="admin-button admin-button-secondary" type="submit">${resendLabel}</button>
              </form>
              <span class="admin-action-hint">${t("Отправим ссылку по доступным каналам связи, а ссылка будет активна ещё 48 часов.", "The link will be sent through available contact channels and will be active for another 48 hours.")}</span>
            </div>`
          : ""}
      </section>`;
    }

    const statusBadge = accepted
      ? renderAdminBadge(order.policyInherited ? t("Политика подписана ранее", "Policy previously signed") : t("Подписано", "Signed"), "success")
      : policy.lastError
        ? renderAdminBadge(t("Ошибка отправки", "Delivery failed"), "danger")
        : renderAdminBadge(t("Политика не подписана", "Policy not signed"), "danger");
    const sentLabel = policy.sentAt ? formatAdminDateTime(policy.sentAt) : t("Не отправлено", "Not sent");
    const viewedLabel = policy.firstViewedAt
      ? formatAdminDateTime(policy.firstViewedAt)
      : policy.lastViewedAt
        ? formatAdminDateTime(policy.lastViewedAt)
        : t("Ещё не открыто", "Not opened yet");
    const signedLabel = policy.signedAt ? formatAdminDateTime(policy.signedAt) : t("Ещё не подписано", "Not signed yet");
    const expiresLabel = policy.expiresAt ? formatAdminDateTime(policy.expiresAt) : t("Не указано", "Not provided");
    const confirmationUrl = !accepted ? normalizeString(policy.confirmationUrl, 4000) : "";
    const sendErrorLabel = formatPolicySendError(policy.lastError);

    return `<section class="admin-order-section-card">
      <div class="admin-subsection-head">
        <div>
          <h3 class="admin-subsection-title">${t("Подтверждение политик", "Policy acceptance")}</h3>
          <p class="admin-order-detail-copy">${t("Живой статус ссылки на policy acceptance и итоговый сертификат клиента.", "Current policy link status and the customer's signed certificate.")}</p>
        </div>
        ${statusBadge}
      </div>
      <div class="admin-order-brief-fact-grid">
        ${renderOrderBriefFact(t("Отправлено", "Sent"), sentLabel)}
        ${renderOrderBriefFact(t("Открыто", "Opened"), viewedLabel)}
        ${renderOrderBriefFact(t("Подписано", "Signed"), signedLabel)}
        ${renderOrderBriefFact(t("Срок ссылки", "Link expiration"), expiresLabel)}
      </div>
      ${autoSendSetting}
      ${sendErrorLabel
        ? `<div class="admin-alert admin-alert-error">${escapeHtml(sendErrorLabel)}</div>`
        : ""}
      ${confirmationUrl
        ? `<div class="admin-order-policy-link-card">
            <div>
              <p class="admin-order-detail-copy"><strong>${t("Текущая активная ссылка", "Current active link")}</strong></p>
              <p class="admin-order-detail-copy">${t("Если клиент видит expired, отправьте или скопируйте именно эту новую ссылку. Старые ссылки после повторной отправки больше не активны.", "If the customer sees an expired link, send or copy this new one. Previous links stop working after a resend.")}</p>
            </div>
            <div class="admin-inline-actions admin-form-actions">
              <a class="admin-button admin-button-secondary" href="${escapeHtmlAttribute(confirmationUrl)}" target="_blank" rel="noreferrer">${t("Открыть текущую ссылку", "Open current link")}</a>
              <input class="admin-input" type="text" readonly value="${escapeHtmlAttribute(confirmationUrl)}" onclick="this.select();" aria-label="${escapeHtmlAttribute(t("Текущая ссылка на подтверждение политик", "Current policy acceptance link"))}">
            </div>
          </div>`
        : ""}
      ${order.policyInherited && !certificateUrl ? `<a class="admin-button admin-button-secondary" href="${escapeHtmlAttribute(ADMIN_ORDERS_PATH)}?order=${encodeURIComponent(order.policySourceEntryId)}">${t("Открыть исходный заказ", "Open original order")}</a>` : ""}
      ${certificateUrl || canResend || canReset
        ? `<div class="admin-inline-actions admin-form-actions">
            ${certificateUrl
              ? `<a class="admin-button admin-button-secondary" href="${escapeHtmlAttribute(certificateUrl)}" target="_blank" rel="noreferrer">${t("Открыть сертификат PDF", "Open PDF certificate")}</a>`
              : ""}
            ${canResend
              ? `<form method="post" action="${ADMIN_ORDERS_PATH}">
                  <input type="hidden" name="action" value="resend-order-policy">
                  <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                  <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
                  <button class="admin-button admin-button-secondary" type="submit">${resendLabel}</button>
                </form>`
              : ""}
            ${canReset
              ? `<form method="post" action="${ADMIN_ORDERS_PATH}">
                  <input type="hidden" name="action" value="reset-order-policy">
                  <input type="hidden" name="entryId" value="${escapeHtmlAttribute(order.id)}">
                  <input type="hidden" name="returnTo" value="${escapeHtmlAttribute(returnTo)}">
                  <button
                    class="admin-button admin-button-secondary"
                    type="submit"
                    onclick="return window.confirm(this.dataset.confirmMessage);"
                    data-confirm-message="${escapeHtmlAttribute(t("Сбросить подтверждение политик для этого заказа?", "Reset policy acceptance for this order?"))}"
                  >${t("Сбросить подтверждение", "Reset acceptance")}</button>
                </form>`
              : ""}
            ${canResend ? `<span class="admin-action-hint">${t("Повторная отправка создаст новую ссылку на 48 часов, а старую ссылку сделает неактивной.", "Resending creates a new link valid for 48 hours and deactivates the old one.")}</span>` : ""}
            ${canReset ? `<span class="admin-action-hint">${t("Сброс удалит текущую ссылку, подпись и статус сертификата, после чего подтверждение можно пройти заново.", "Resetting removes the current link, signature, and certificate status so the policy can be accepted again.")}</span>` : ""}
          </div>`
        : ""}
    </section>`;
  }

  return {
    renderOrderPolicyAcceptancePanel,
  };
}

module.exports = {
  createOrdersUiPolicyPanel,
};
