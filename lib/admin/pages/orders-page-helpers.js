"use strict";
const { t } = require("../interface-language");
const { formatOrderScheduleDisplay, getOrderCustomerDisplayName, getOrderDialogAriaLabel } = require("./orders-ui-primitives");

function createOrdersPageHelpers(deps = {}) {
  const {
    escapeHtml,
    getOrderAssignedLabel,
    getOrderDialogId,
    getRequestUrl,
    normalizeString,
    renderAdminBadge,
    renderOrderPaymentStatusBadge,
    renderOrderStatusBadge,
    renderQuoteOpsStatusBadge,
  } = deps;

  function renderOrdersNotice(req) {
    const reqUrl = getRequestUrl(req);
    const notice = normalizeString(reqUrl.searchParams.get("notice"), 80).toLowerCase();
    if (notice === "order-created") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ создан из подтверждённой заявки.", "Order created from a confirmed request.")}</div>`;
    }
    if (notice === "manual-order-created") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ добавлен вручную.", "Order added manually.")}</div>`;
    }
    if (notice === "order-saved") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ обновлён.", "Order updated.")}</div>`;
    }
    if (notice === "recurring-series-restored") {
      return `<div class="admin-alert admin-alert-info">${t("Эта и все последующие уборки восстановлены вместе с назначенной командой.", "This and all future visits were restored with their assigned crew.")}</div>`;
    }
    if (notice === "recurring-series-restore-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось восстановить серию уборок. Проверьте повторяемость заказа.", "Could not restore the recurring visits. Check the order frequency.")}</div>`;
    }
    if (notice === "order-form-fields-saved") {
      return `<div class="admin-alert admin-alert-info">${t("Поля из формы клиента обновлены.", "Customer request details updated.")}</div>`;
    }
    if (notice === "next-order-created") {
      return `<div class="admin-alert admin-alert-info">${t("Следующий визит создан и добавлен в «Запланировано». Его можно открыть и назначить команду.", "The next visit was created under Scheduled. Open it to assign a crew.")}</div>`;
    }
    if (notice === "next-order-updated") {
      return `<div class="admin-alert admin-alert-info">${t("Следующий визит обновлён и остаётся в «Запланировано».", "The next visit was updated and remains Scheduled.")}</div>`;
    }
    if (notice === "next-order-already-created") {
      return `<div class="admin-alert admin-alert-info">${t("Следующий визит для этого заказа уже был создан.", "The next visit for this order has already been created.")}</div>`;
    }
    if (notice === "next-order-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось создать следующий визит. Укажите дату следующей уборки или повторяемость.", "Could not create the next visit. Set the next cleaning date or frequency.")}</div>`;
    }
    if (notice === "next-order-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось создать следующий визит. Попробуйте ещё раз.", "Could not create the next visit. Try again.")}</div>`;
    }
    if (notice === "order-saved-invoice-sms-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ обновлён, клиенту отправлена SMS со ссылкой на оплату через Stripe.", "Order updated. The customer was sent a text with the Stripe payment link.")}</div>`;
    }
    if (notice === "order-saved-invoice-sms-missing-recipient") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ обновлён, но у клиента не указан телефон для SMS со ссылкой на оплату.", "Order updated, but no customer phone number is available for the payment link text.")}</div>`;
    }
    if (notice === "order-saved-invoice-sms-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ обновлён, но автоматическая отправка SMS со ссылкой на оплату сейчас недоступна.", "Order updated, but automatic payment link texts are currently unavailable.")}</div>`;
    }
    if (notice === "order-saved-invoice-sms-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ обновлён, но SMS со ссылкой на оплату отправить не удалось.", "Order updated, but the payment link text could not be sent.")}</div>`;
    }
    if (notice === "order-saved-policy-email-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ обновлён, письмо с подтверждением политик отправлено клиенту.", "Order updated. The policy acceptance email was sent to the customer.")}</div>`;
    }
    if (notice === "order-saved-policy-already-signed") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ обновлён. Политика уже была подписана этим клиентом, повторная отправка не нужна.", "Order updated. The customer already signed the policy; there is no need to resend it.")}</div>`;
    }
    if (notice === "order-saved-calendar-policy-email-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ обновлён, письмо с подтверждением политик отправлено клиенту, но синхронизация Google Calendar не обновилась.", "Order updated and the policy acceptance email was sent, but Google Calendar did not sync.")}</div>`;
    }
    if (notice === "order-saved-calendar-policy-already-signed") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ обновлён. Политика уже была подписана этим клиентом, повторная отправка не нужна, но синхронизация Google Calendar не обновилась.", "Order updated. The customer already signed the policy, but Google Calendar did not sync.")}</div>`;
    }
    if (notice === "order-saved-policy-email-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ обновлён, но автоматическая отправка письма с подтверждением политик сейчас не настроена.", "Order updated, but automatic policy acceptance email is not configured.")}</div>`;
    }
    if (notice === "order-saved-policy-sms-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ обновлён, ссылка на подтверждение политик отправлена клиенту по SMS. Email для этого заказа не указан.", "Order updated. The policy acceptance link was sent by text because no email is set for this order.")}</div>`;
    }
    if (notice === "order-saved-policy-email-missing-recipient") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ обновлён, но у клиента не указан email для письма с подтверждением политик.", "Order updated, but the customer has no email address for policy acceptance.")}</div>`;
    }
    if (notice === "order-saved-policy-email-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ обновлён, но письмо с подтверждением политик не удалось отправить.", "Order updated, but the policy acceptance email could not be sent.")}</div>`;
    }
    if (notice === "order-saved-calendar-policy-sms-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ обновлён, ссылка на подтверждение политик отправлена клиенту по SMS, но синхронизация Google Calendar не обновилась.", "Order updated and the policy acceptance link was sent by text, but Google Calendar did not sync.")}</div>`;
    }
    if (notice === "order-saved-calendar-policy-email-error") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ обновлён, но письмо с подтверждением политик не удалось отправить, и синхронизация Google Calendar тоже не обновилась.", "Order updated, but the policy acceptance email failed and Google Calendar did not sync.")}</div>`;
    }
    if (notice === "order-policy-resent") {
      return `<div class="admin-alert admin-alert-info">${t("Ссылка на подтверждение политик отправлена повторно по email и SMS. Новый срок действия ссылки — 48 часов.", "The policy acceptance link was resent by email and text. The new link is valid for 48 hours.")}</div>`;
    }
    if (notice === "order-policy-resent-email-only") {
      return `<div class="admin-alert admin-alert-info">${t("Ссылка на подтверждение политик отправлена повторно по email. SMS не удалось отправить, но ссылка уже продлена ещё на 48 часов.", "The policy acceptance link was resent by email. The text failed, but the link is valid for another 48 hours.")}</div>`;
    }
    if (notice === "order-policy-resent-sms-only") {
      return `<div class="admin-alert admin-alert-info">${t("Ссылка на подтверждение политик отправлена повторно по SMS. Email у клиента не указан, ссылка уже продлена ещё на 48 часов.", "The policy acceptance link was resent by text. No customer email is set, and the link is valid for another 48 hours.")}</div>`;
    }
    if (notice === "order-policy-resend-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Повторная отправка не сработала: email для policy acceptance сейчас не настроен.", "Could not resend the link: policy acceptance email is not configured.")}</div>`;
    }
    if (notice === "order-policy-resend-missing-recipient") {
      return `<div class="admin-alert admin-alert-error">${t("Повторная отправка не сработала: у клиента не указан email.", "Could not resend the link: no customer email address is set.")}</div>`;
    }
    if (notice === "order-policy-resend-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось отправить ссылку на подтверждение политик повторно.", "Could not resend the policy acceptance link.")}</div>`;
    }
    if (notice === "order-policy-already-signed") {
      return `<div class="admin-alert admin-alert-info">${t("Политика уже подписана. Повторная отправка ссылки не требуется.", "The policy is already signed. There is no need to resend the link.")}</div>`;
    }
    if (notice === "order-policy-reset") {
      return `<div class="admin-alert admin-alert-info">${t("Подтверждение политик сброшено. Заказ можно отправить на подтверждение заново.", "Policy acceptance was reset. The order can be sent for acceptance again.")}</div>`;
    }
    if (notice === "order-review-request-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Запрос отзыва отправлен клиенту повторно по email и SMS.", "The review request was resent by email and text.")}</div>`;
    }
    if (notice === "order-review-request-email-only") {
      return `<div class="admin-alert admin-alert-info">${t("Запрос отзыва отправлен клиенту повторно по email. SMS не удалось отправить.", "The review request was resent by email. The text could not be sent.")}</div>`;
    }
    if (notice === "order-review-request-sms-only") {
      return `<div class="admin-alert admin-alert-info">${t("Запрос отзыва отправлен клиенту повторно по SMS. Email у клиента не указан или недоступен.", "The review request was resent by text. The customer email is missing or unavailable.")}</div>`;
    }
    if (notice === "order-review-request-missing-recipient") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось попросить отзыв: у клиента нет email и телефона.", "Could not request a review: the customer has no email or phone number.")}</div>`;
    }
    if (notice === "order-review-request-status-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Запрос отзыва можно отправить только для оплаченных, ожидающих отзыв или завершённых заказов.", "Review requests can only be sent for paid, awaiting-review, or completed orders.")}</div>`;
    }
    if (notice === "order-review-request-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось попросить отзыв: сервис уведомлений сейчас недоступен.", "Could not request a review: the notification service is currently unavailable.")}</div>`;
    }
    if (notice === "order-review-request-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось отправить запрос отзыва повторно. Проверьте email/SMS-настройки и попробуйте ещё раз.", "Could not resend the review request. Check email and SMS settings and try again.")}</div>`;
    }
    if (notice === "order-deleted") {
      return `<div class="admin-alert admin-alert-info">${t("Заказ удалён.", "Order deleted.")}</div>`;
    }
    if (notice === "order-missing") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ не найден.", "Order not found.")}</div>`;
    }
    if (notice === "manual-order-invalid") {
      return `<div class="admin-alert admin-alert-error">${t("Чтобы добавить заказ вручную, заполните имя клиента, телефон и адрес.", "Enter the customer's name, phone number, and address to add an order manually.")}</div>`;
    }
    if (notice === "source-required") {
      return `<div class="admin-alert admin-alert-error">${t("Выберите источник заказа.", "Choose the order source.")}</div>`;
    }
    if (notice === "manual-order-duration-invalid") {
      return `<div class="admin-alert admin-alert-error">${t("Чтобы добавить заказ вручную, укажите длительность уборки в часах и минутах.", "Enter the cleaning duration in hours and minutes to add an order manually.")}</div>`;
    }
    if (notice === "order-duration-required") {
      return `<div class="admin-alert admin-alert-error">${t("Укажите длительность уборки в часах и минутах перед сохранением заказа.", "Enter the cleaning duration in hours and minutes before saving the order.")}</div>`;
    }
    if (notice === "order-save-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось сохранить заказ. Попробуйте ещё раз.", "Could not save the order. Try again.")}</div>`;
    }
    if (notice === "order-saved-calendar-error") {
      return `<div class="admin-alert admin-alert-error">${t("Заказ сохранён, но синхронизация Google Calendar не обновилась. Проверьте подключение сотрудника.", "Order saved, but Google Calendar did not sync. Check the staff member's connection.")}</div>`;
    }
    if (notice === "order-delete-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось удалить заказ. Попробуйте ещё раз.", "Could not delete the order. Try again.")}</div>`;
    }
    if (notice === "completion-saved") {
      return `<div class="admin-alert admin-alert-info">${t("Отчёт клинера сохранён.", "Cleaner report saved.")}</div>`;
    }
    if (notice === "completion-save-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось сохранить фото или комментарий клинера. Попробуйте ещё раз.", "Could not save the cleaner's photos or notes. Try again.")}</div>`;
    }
    if (notice === "order-sms-sent") {
      return `<div class="admin-alert admin-alert-info">${t("SMS по заказу отправлена через Go High Level.", "Order text sent through Go High Level.")}</div>`;
    }
    if (notice === "order-sms-empty") {
      return `<div class="admin-alert admin-alert-error">${t("Введите текст сообщения перед отправкой SMS.", "Enter a message before sending a text.")}</div>`;
    }
    if (notice === "order-sms-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Go High Level сейчас не настроен для отправки SMS.", "Go High Level is not configured to send texts.")}</div>`;
    }
    if (notice === "order-sms-contact-missing" || notice === "order-sms-failed") {
      const smsError = normalizeString(reqUrl.searchParams.get("smsError"), 240);
      return `<div class="admin-alert admin-alert-error">${escapeHtml(smsError || t("Не удалось отправить SMS по заказу.", "Could not send the order text."))}</div>`;
    }
    return "";
  }

  function renderOrdersOverviewStrip(metrics = []) {
    return `<div class="admin-compact-summary-strip">
      ${metrics
        .map(
          (item) => `<article class="admin-compact-summary-item admin-compact-summary-item-${escapeHtml(item.tone || "default")}">
            <div class="admin-compact-summary-head">
              <span class="admin-compact-summary-label">${escapeHtml(item.label)}</span>
              <p class="admin-compact-summary-value">${escapeHtml(String(item.value))}</p>
            </div>
            <p class="admin-compact-summary-copy">${escapeHtml(item.copy)}</p>
          </article>`
        )
        .join("")}
    </div>`;
  }

  function renderOrdersUpcomingTable(upcomingOrders) {
    if (!upcomingOrders.length) {
      return `<div class="admin-empty-state">${t("Пока нет ближайших выездов с датой и временем. Как только в заказах появится график, он подтянется сюда автоматически.", "No upcoming visits have a date and time yet. Scheduled visits will appear here automatically.")}</div>`;
    }

    return `<div class="admin-table-wrap admin-orders-table-wrap">
      <table class="admin-table admin-orders-table">
        <thead>
          <tr>
            <th>${t("Заказ", "Order")}</th>
            <th>${t("Дата и время", "Date and time")}</th>
            <th>${t("Команда", "Crew")}</th>
            <th>${t("Адрес", "Address")}</th>
            <th>${t("Статус", "Status")}</th>
          </tr>
        </thead>
        <tbody>
          ${upcomingOrders
            .map(({ order, planningItem }) => {
              const dialogId = getOrderDialogId(order.id);
              const assignedLabel = getOrderAssignedLabel(order, planningItem);

              return `<tr
                class="admin-table-row-clickable"
                tabindex="0"
                data-admin-dialog-row="true"
                data-admin-dialog-open="${escapeHtml(dialogId)}"
                aria-label="${escapeHtml(getOrderDialogAriaLabel(order))}"
              >
                <td>
                  <div class="admin-table-cell-stack">
                    <span class="admin-table-link">${escapeHtml(getOrderCustomerDisplayName(order))}</span>
                    <span class="admin-table-muted">${escapeHtml(order.requestId || t("Номер не указан", "No order number"))} • ${escapeHtml(order.serviceLabel)}</span>
                  </div>
                </td>
                <td>
                  <div class="admin-table-cell-stack">
                    <span class="admin-table-strong">${escapeHtml(formatOrderScheduleDisplay(planningItem.scheduleLabel || order.scheduleLabel))}</span>
                  </div>
                </td>
                <td>
                  <div class="admin-table-cell-stack">
                    <span class="admin-table-strong">${escapeHtml(assignedLabel)}</span>
                    ${!order.isAssigned ? `<span>${renderAdminBadge(t("Команда не назначена", "Crew not assigned"), "danger")}</span>` : ""}
                  </div>
                </td>
                <td>
                  ${order.fullAddress
                    ? `<div class="admin-table-cell-stack"><span class="admin-line-clamp-two">${escapeHtml(order.fullAddress)}</span></div>`
                    : `<span class="admin-table-muted">${t("Не указан", "Not provided")}</span>`}
                </td>
                <td>
                  <div class="admin-inline-badge-row">
                    ${renderOrderStatusBadge(order.orderStatus)}
                    ${renderOrderPaymentStatusBadge(order.paymentStatus)}
                    ${order.needsAttention ? renderQuoteOpsStatusBadge(order.crmStatus) : ""}
                  </div>
                </td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    </div>`;
  }

  return {
    renderOrdersNotice,
    renderOrdersOverviewStrip,
    renderOrdersUpcomingTable,
  };
}

module.exports = {
  createOrdersPageHelpers,
};
