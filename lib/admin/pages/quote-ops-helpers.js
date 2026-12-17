"use strict";

const { t, getAdminLanguage } = require("../interface-language");

function createQuoteOpsHelpers(deps = {}) {
  const {
    ADMIN_QUOTE_OPS_PATH,
    escapeHtml,
    escapeHtmlAttribute,
    formatAdminServiceLabel,
    getEntryAdminLeadData,
    getEntryLeadTasks,
    getLeadStatus,
    getRequestUrl,
    normalizeLeadStatus,
    normalizeString,
    renderAdminBadge,
  } = deps;

  function renderQuoteOpsStatusBadge(status) {
    if (status === "success") return renderAdminBadge(t("Успешно", "Success"), "success");
    if (status === "warning") return renderAdminBadge(t("Проверить", "Needs review"), "default");
    return renderAdminBadge(t("Ошибка", "Error"), "danger");
  }

  function renderLeadStatusBadge(status) {
    const normalized = normalizeLeadStatus(status, "new");
    if (normalized === "confirmed") return renderAdminBadge(t("Подтверждено", "Confirmed"), "warning");
    if (normalized === "completed") return renderAdminBadge(t("Выполнено", "Completed"), "success");
    if (normalized === "discussion") return renderAdminBadge(t("Обсуждение", "In discussion"), "outline");
    if (normalized === "no-response") return renderAdminBadge(t("Без ответа", "No response"), "default");
    if (normalized === "declined") return renderAdminBadge(t("Отказ", "Declined"), "danger");
    return renderAdminBadge("New", "muted");
  }

  function getQuoteLeadManager(entry) {
    const adminLead = getEntryAdminLeadData(entry);
    return {
      id: normalizeString(adminLead.managerId, 120),
      name: normalizeString(adminLead.managerName, 200),
      email: normalizeString(adminLead.managerEmail, 250).toLowerCase(),
    };
  }

  function renderQuoteOpsManagerSelect(managerOptions, selectedManagerId) {
    const normalizedSelectedManagerId = normalizeString(selectedManagerId, 120);
    return `<select class="admin-input" name="managerId">
      ${managerOptions.length === 0 ? `<option value="">${t("Не назначен", "Unassigned")}</option>` : ""}
      ${managerOptions.map((manager) => `
        <option value="${escapeHtmlAttribute(manager.id)}"${manager.id === normalizedSelectedManagerId ? " selected" : ""}>
          ${escapeHtml(manager.name)}
        </option>
      `).join("")}
    </select>`;
  }

  function renderQuoteOpsSectionNav(activeSection) {
    const items = [
      { id: "list", label: t("Архив заявок", "Request archive"), href: `${ADMIN_QUOTE_OPS_PATH}?section=archive` },
      ...(activeSection === "tasks" ? [] : [{ id: "funnel", label: t("Статусы архива", "Archive stages"), href: `${ADMIN_QUOTE_OPS_PATH}?section=funnel&archive=1` }]),
      { id: "tasks", label: t("Таски", "Tasks"), href: `${ADMIN_QUOTE_OPS_PATH}?section=tasks` },
    ];

    return `<div class="admin-subnav-strip">
      ${items.map((item) => `
        <a class="admin-subnav-link${activeSection === item.id ? " admin-subnav-link-active" : ""}" href="${escapeHtmlAttribute(item.href)}">
          ${escapeHtml(item.label)}
        </a>
      `).join("")}
    </div>`;
  }

  function formatAdminDateTimeInputValue(value) {
    const date = new Date(value || "");
    if (Number.isNaN(date.getTime())) return "";
    const formatted = date.toLocaleString("sv-SE", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return formatted.replace(" ", "T");
  }

  function buildQuoteOpsTaskRecords(entries = []) {
    return entries.flatMap((entry) => {
      const leadStatus = getLeadStatus(entry);
      const manager = getQuoteLeadManager(entry);
      return getEntryLeadTasks(entry).map((task) => {
        const taskAssignee = {
          id: normalizeString(task.assigneeId, 120),
          name: normalizeString(task.assigneeName, 200),
          email: normalizeString(task.assigneeEmail, 250).toLowerCase(),
          role: normalizeString(task.assigneeRole, 40).toLowerCase(),
        };
        const assignee = taskAssignee.id || taskAssignee.name || taskAssignee.email
          ? taskAssignee
          : manager;
        return {
          ...task,
          entry,
          leadStatus,
          manager: assignee,
          customerName: normalizeString(entry.customerName || t("Клиент", "Client"), 200),
          requestId: normalizeString(entry.requestId, 120),
          serviceLabel: formatAdminServiceLabel(entry.serviceName || entry.serviceType),
        };
      });
    });
  }

  function getQuoteOpsStatusMeta(status) {
    if (status === "success") {
      return {
        label: t("Успешно", "Success"),
        tone: "success",
        kicker: "",
        title: t("Все заявки", "All requests"),
        copy: t("Эти заявки дошли до CRM без ошибок и warning-статусов.", "These requests reached the CRM without errors or warnings."),
      };
    }
    if (status === "warning") {
      return {
        label: t("Проверить", "Needs review"),
        tone: "default",
        kicker: t("Нужна проверка", "Needs review"),
        title: t("Есть warning-статусы", "Requests with warnings"),
        copy: t("CRM приняла заявку, но часть полей или действий требует ручной проверки.", "The CRM accepted these requests, but some fields or actions need manual review."),
      };
    }
    return {
      label: t("Ошибка", "Error"),
      tone: "danger",
      kicker: t("Сбой синхронизации", "Sync failure"),
      title: t("Нужна ручная проверка", "Manual review needed"),
      copy: t("Эти заявки не дошли до CRM с первого раза и должны быть в приоритете.", "These requests did not reach the CRM on the first attempt and should be prioritized."),
    };
  }

  function formatQuoteOpsEntryCountLabel(count) {
    const normalized = Math.max(0, Number(count) || 0);
    if (getAdminLanguage() === "en") return `${normalized} ${normalized === 1 ? "request" : "requests"}`;
    const mod10 = normalized % 10;
    const mod100 = normalized % 100;

    if (mod10 === 1 && mod100 !== 11) return `${normalized} заявка`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${normalized} заявки`;
    return `${normalized} заявок`;
  }

  function renderQuoteOpsOverviewStrip(metrics) {
    const items = [
      {
        label: t("Заявки", "Requests"),
        value: metrics.totalEntries,
        copy: t("Весь поток заявок с сайта.", "All incoming website requests."),
        tone: "accent",
      },
      {
        label: t("Успешно", "Success"),
        value: metrics.successCount,
        copy: t("Без ошибок и warning-статусов.", "No errors or warnings."),
        tone: "success",
      },
      {
        label: t("Внимание", "Needs attention"),
        value: metrics.attentionCount,
        copy: t("Ошибка CRM или warning после отправки.", "The CRM reported an error or warning after submission."),
        tone: metrics.attentionCount > 0 ? "danger" : "default",
      },
      {
        label: t("За 24 часа", "Last 24 hours"),
        value: metrics.recentCount,
        copy: t("Новая входящая нагрузка за последние сутки.", "New requests in the last 24 hours."),
        tone: "default",
      },
    ];

    return `<div class="admin-compact-summary-strip admin-quote-ops-summary-strip">
      ${items.map((item) => `
        <article class="admin-compact-summary-item admin-compact-summary-item-${escapeHtmlAttribute(item.tone)}">
          <div class="admin-compact-summary-head">
            <span class="admin-compact-summary-label">${escapeHtml(item.label)}</span>
            <p class="admin-compact-summary-value">${escapeHtml(String(item.value))}</p>
          </div>
          <p class="admin-compact-summary-copy">${escapeHtml(item.copy)}</p>
        </article>
      `).join("")}
    </div>`;
  }

  function renderQuoteOpsNotice(req) {
    const reqUrl = getRequestUrl(req);
    const notice = normalizeString(reqUrl.searchParams.get("notice"), 80).toLowerCase();
    if (notice === "order-created") {
      return `<div class="admin-alert admin-alert-info">${t("Заявка подтверждена и переведена в заказ.", "Request confirmed and converted to an order.")}</div>`;
    }
    if (notice === "lead-confirmed") {
      return `<div class="admin-alert admin-alert-info">${t("Заявка подтверждена. Заказ создан автоматически.", "Request confirmed. An order was created automatically.")}</div>`;
    }
    if (notice === "lead-stage-saved") {
      return `<div class="admin-alert admin-alert-info">${t("Статус заявки обновлён.", "Request status updated.")}</div>`;
    }
    if (notice === "lead-notes-saved") {
      return `<div class="admin-alert admin-alert-info">${t("Заметки сохранены.", "Notes saved.")}</div>`;
    }
    if (notice === "lead-deleted") {
      return `<div class="admin-alert admin-alert-info">${t("Заявка удалена.", "Request deleted.")}</div>`;
    }
    if (notice === "task-saved") {
      return `<div class="admin-alert admin-alert-info">${t("Задача обновлена.", "Task updated.")}</div>`;
    }
    if (notice === "task-created") {
      return `<div class="admin-alert admin-alert-info">${t("Таск создан.", "Task created.")}</div>`;
    }
    if (notice === "task-deleted") {
      return `<div class="admin-alert admin-alert-info">${t("Таск удалён.", "Task deleted.")}</div>`;
    }
    if (notice === "next-cleaning-scheduled") {
      return `<div class="admin-alert admin-alert-info">${t("Следующая уборка запланирована.", "Next cleaning scheduled.")}</div>`;
    }
    if (notice === "next-cleaning-required") {
      return `<div class="admin-alert admin-alert-error">${t("Укажите дату и время следующей уборки.", "Enter a date and time for the next cleaning.")}</div>`;
    }
    if (notice === "next-cleaning-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось создать следующую уборку. Проверьте повторяемость заказа.", "Could not create the next cleaning. Check the order's recurrence.")}</div>`;
    }
    if (notice === "client-marked-one-time") {
      return `<div class="admin-alert admin-alert-info">${t("Клиент отмечен как одноразовый, следующая уборка не запланирована.", "Client marked as one-time. No follow-up cleaning was scheduled.")}</div>`;
    }
    if (notice === "task-invalid") {
      return `<div class="admin-alert admin-alert-error">${t("Укажите заявку, название таска и дедлайн.", "Select a request and enter a task title and due date.")}</div>`;
    }
    if (notice === "manager-saved") {
      return `<div class="admin-alert admin-alert-info">${t("Менеджер закреплён за заявкой.", "Manager assigned to the request.")}</div>`;
    }
    if (notice === "discussion-contact-required") {
      return `<div class="admin-alert admin-alert-error">${t("Для этапа «Обсуждение» укажите следующий контакт с клиентом.", "Set the next client contact for the “In discussion” stage.")}</div>`;
    }
    if (notice === "lead-save-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось обновить заявку. Попробуйте ещё раз.", "Could not update the request. Try again.")}</div>`;
    }
    if (notice === "lead-missing") {
      return `<div class="admin-alert admin-alert-error">${t("Заявка не найдена.", "Request not found.")}</div>`;
    }
    if (notice === "retry-success") {
      return `<div class="admin-alert admin-alert-info">${t("Повторная отправка выполнена.", "Retry succeeded.")}</div>`;
    }
    if (notice === "retry-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Повторная отправка не удалась. Проверьте заявку ниже.", "Retry failed. Check the request below.")}</div>`;
    }
    if (notice === "retry-missing") {
      return `<div class="admin-alert admin-alert-error">${t("Заявка не найдена.", "Request not found.")}</div>`;
    }
    if (notice === "quote-sms-sent") {
      return `<div class="admin-alert admin-alert-info">${t("SMS по заявке отправлена через Go High Level.", "Request text message sent through Go High Level.")}</div>`;
    }
    if (notice === "quote-sms-empty") {
      return `<div class="admin-alert admin-alert-error">${t("Введите текст сообщения перед отправкой SMS.", "Enter a message before sending.")}</div>`;
    }
    if (notice === "quote-sms-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Go High Level сейчас не настроен для отправки SMS.", "Go High Level is not configured to send SMS.")}</div>`;
    }
    if (notice === "quote-sms-contact-missing" || notice === "quote-sms-failed") {
      const smsError = normalizeString(reqUrl.searchParams.get("smsError"), 240);
      return `<div class="admin-alert admin-alert-error">${escapeHtml(smsError || t("Не удалось отправить SMS по заявке.", "Could not send the request text message."))}</div>`;
    }
    return "";
  }

  function renderQuoteOpsInfoItem(label, value, options = {}) {
    return `<article class="admin-quote-entry-info${options.wide ? " admin-quote-entry-info-wide" : ""}">
      <span class="admin-quote-entry-info-label">${escapeHtml(label)}</span>
      <p class="admin-quote-entry-info-value">${value}</p>
    </article>`;
  }

  function renderQuoteOpsCrmItem(label, value) {
    return `<article class="admin-quote-entry-crm-item">
      <span class="admin-quote-entry-crm-label">${escapeHtml(label)}</span>
      <p class="admin-quote-entry-crm-value">${escapeHtml(value || "—")}</p>
    </article>`;
  }

  function getQuoteOpsDialogId(entryId) {
    const normalized = normalizeString(entryId, 120);
    const safeSuffix = normalized.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "");
    return `admin-quote-entry-detail-dialog-${safeSuffix || "record"}`;
  }

  return {
    buildQuoteOpsTaskRecords,
    formatAdminDateTimeInputValue,
    formatQuoteOpsEntryCountLabel,
    getQuoteLeadManager,
    getQuoteOpsDialogId,
    getQuoteOpsStatusMeta,
    renderLeadStatusBadge,
    renderQuoteOpsCrmItem,
    renderQuoteOpsInfoItem,
    renderQuoteOpsManagerSelect,
    renderQuoteOpsNotice,
    renderQuoteOpsOverviewStrip,
    renderQuoteOpsSectionNav,
    renderQuoteOpsStatusBadge,
  };
}

module.exports = {
  createQuoteOpsHelpers,
};
