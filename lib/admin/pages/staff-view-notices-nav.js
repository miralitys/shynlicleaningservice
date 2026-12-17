"use strict";

const { t } = require("../interface-language");

function createStaffViewNoticeNavHelpers(deps = {}) {
  const {
    ADMIN_STAFF_PATH,
    buildAdminRedirectPath,
    escapeHtml,
    getRequestUrl,
    normalizeString,
  } = deps;

  function renderStaffNotice(req) {
    const reqUrl = getRequestUrl(req);
    const notice = normalizeString(reqUrl.searchParams.get("notice"), 80).toLowerCase();
    const conflictedStaff = normalizeString(reqUrl.searchParams.get("staff"), 240);
    if (notice === "staff-created") {
      return `<div class="admin-alert admin-alert-info">${t("Сотрудник добавлен в команду.", "Staff member added to the team.")}</div>`;
    }
    if (notice === "staff-updated") {
      return `<div class="admin-alert admin-alert-info">${t("Карточка сотрудника обновлена.", "Staff profile updated.")}</div>`;
    }
    if (notice === "staff-deleted") {
      return `<div class="admin-alert admin-alert-info">${t("Сотрудник удалён, его назначения очищены.", "Staff member removed and their assignments cleared.")}</div>`;
    }
    if (notice === "assignment-saved") {
      return `<div class="admin-alert admin-alert-info">${t("Назначение и график сохранены.", "Assignment and schedule saved.")}</div>`;
    }
    if (notice === "assignment-saved-calendar-error") {
      return `<div class="admin-alert admin-alert-error">${t("Назначение сохранено, но Google Calendar не обновился. Проверьте подключение у сотрудника.", "Assignment saved, but Google Calendar did not update. Check the staff member's connection.")}</div>`;
    }
    if (notice === "assignment-cleared") {
      return `<div class="admin-alert admin-alert-info">${t("Назначение очищено.", "Assignment cleared.")}</div>`;
    }
    if (notice === "assignment-conflict") {
      return `<div class="admin-alert admin-alert-error">${t("Назначение не сохранено: ", "Assignment not saved: ")}${escapeHtml(conflictedStaff || t("сотрудник", "staff member"))}${t(" отмечен как недоступный в календаре.", " is marked unavailable on the calendar.")}</div>`;
    }
    if (notice === "staff-unavailable-saved") {
      return `<div class="admin-alert admin-alert-info">${t("День недоступности сохранён в календаре сотрудника.", "Unavailability saved to the staff member's calendar.")}</div>`;
    }
    if (notice === "staff-unavailable-cleared") {
      return `<div class="admin-alert admin-alert-info">${t("День недоступности очищен.", "Unavailability cleared.")}</div>`;
    }
    if (notice === "calendar-connected") {
      return `<div class="admin-alert admin-alert-info">${t("Google Calendar подключён. Подтверждённые назначения теперь будут уходить в календарь сотрудника.", "Google Calendar connected. Confirmed assignments will now sync to the staff member's calendar.")}</div>`;
    }
    if (notice === "calendar-disconnected") {
      return `<div class="admin-alert admin-alert-info">${t("Google Calendar отключён у сотрудника.", "Google Calendar disconnected for this staff member.")}</div>`;
    }
    if (notice === "calendar-connect-denied") {
      return `<div class="admin-alert admin-alert-error">${t("Подключение Google Calendar отменено на стороне Google.", "The Google Calendar connection was canceled in Google.")}</div>`;
    }
    if (notice === "calendar-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Google Calendar ещё не настроен на сервере. Добавьте OAuth credentials в Render.", "Google Calendar is not configured on the server. Add OAuth credentials in Render.")}</div>`;
    }
    if (notice === "calendar-connect-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось подключить Google Calendar. Попробуйте ещё раз.", "Could not connect Google Calendar. Try again.")}</div>`;
    }
    if (notice === "w9-reminder-sent") {
      return `<div class="admin-alert admin-alert-info">${t("Напоминание о Contract и W-9 отправлено сотруднику повторно.", "Contract and W-9 reminder resent to the staff member.")}</div>`;
    }
    if (notice === "w9-reminder-unavailable") {
      return `<div class="admin-alert admin-alert-error">${t("Автоматическая отправка email сейчас не настроена. Подключите почту в разделе «Настройки → Пользователи».", "Automatic email is not configured. Connect email under Settings → Users.")}</div>`;
    }
    if (notice === "w9-reminder-admin") {
      return `<div class="admin-alert admin-alert-info">${t("Для админов onboarding-документы не отправляются: они не участвуют в разделе сотрудников.", "Admin accounts do not receive onboarding documents because they are not included in Staff.")}</div>`;
    }
    if (notice === "w9-reminder-error") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось отправить напоминание о Contract и W-9. Проверьте почтовые настройки и попробуйте ещё раз.", "Could not send the contract and W-9 reminder. Check the email settings and try again.")}</div>`;
    }
    if (notice === "staff-failed") {
      return `<div class="admin-alert admin-alert-error">${t("Не удалось сохранить изменения. Проверьте форму и попробуйте снова.", "Could not save changes. Check the form and try again.")}</div>`;
    }
    return "";
  }

  function renderStaffOverviewStrip(planning) {
    const items = [
      {
        label: t("Команда", "Team"),
        value: planning.staff.length,
        copy: t("Всего сотрудников в базе команды.", "Total staff in the team directory."),
        tone: "accent",
      },
      {
        label: t("Активны", "Active"),
        value: planning.activeStaffCount,
        copy: t("Можно ставить в график прямо сейчас.", "Available for scheduling."),
        tone: "success",
      },
      {
        label: t("Назначены", "Assigned"),
        value: planning.assignedScheduledCount,
        copy: t("Заказы уже закрыты командой.", "Orders already staffed."),
        tone: "default",
      },
      {
        label: t("Пробелы", "Unassigned"),
        value: planning.unassignedScheduledCount,
        copy: t("Смены ещё ждут назначения.", "Shifts still waiting for assignments."),
        tone: planning.unassignedScheduledCount > 0 ? "danger" : "default",
      },
    ];

    return `<div class="admin-compact-summary-strip">
      ${items.map((item) => `
        <article class="admin-compact-summary-item admin-compact-summary-item-${escapeHtml(item.tone)}">
          <div class="admin-compact-summary-head">
            <span class="admin-compact-summary-label">${escapeHtml(item.label)}</span>
            <p class="admin-compact-summary-value">${escapeHtml(String(item.value))}</p>
          </div>
          <p class="admin-compact-summary-copy">${escapeHtml(item.copy)}</p>
        </article>
      `).join("")}
    </div>`;
  }

  function getStaffSection(req) {
    const reqUrl = getRequestUrl(req);
    const section = normalizeString(reqUrl.searchParams.get("section"), 32).toLowerCase();
    if (section === "calendar" || section === "assignments") return section;
    if (section === "team") return "team";

    const notice = normalizeString(reqUrl.searchParams.get("notice"), 80).toLowerCase();
    if (notice.startsWith("assignment-")) return "assignments";
    return "team";
  }

  function buildStaffSectionPath(section, extra = {}) {
    const normalizedSection =
      section === "calendar" ? "calendar" : section === "assignments" ? "assignments" : "team";
    const params = {
      section: normalizedSection,
      ...extra,
    };
    if (normalizedSection !== "calendar") {
      delete params.calendarStart;
    }
    return buildAdminRedirectPath(ADMIN_STAFF_PATH, params);
  }

  function renderStaffSectionNav(activeSection, stats = {}, calendarStartDate) {
    void stats;
    const items = [
      {
        key: "team",
        label: t("Команда", "Team"),
        href: buildStaffSectionPath("team"),
      },
      {
        key: "calendar",
        label: t("Календарь команды", "Team Calendar"),
        href: buildStaffSectionPath("calendar", { calendarStart: calendarStartDate }),
      },
      {
        key: "assignments",
        label: t("Назначения и график", "Assignments and Schedule"),
        href: buildStaffSectionPath("assignments"),
      },
    ];

    return `<div class="admin-subnav-strip">
      ${items
        .map(
          (item) => `<a class="admin-subnav-link${item.key === activeSection ? " admin-subnav-link-active" : ""}" href="${item.href}">${escapeHtml(item.label)}</a>`
        )
        .join("")}
    </div>`;
  }

  return {
    renderStaffNotice,
    renderStaffOverviewStrip,
    getStaffSection,
    buildStaffSectionPath,
    renderStaffSectionNav,
  };
}

module.exports = {
  createStaffViewNoticeNavHelpers,
};
