"use strict";

const { ADMIN_MY_SETTINGS_PATH, t } = require("./interface-language");

const ENGLISH_NAV_LABELS = {
  "/admin": "Dashboard",
  "/admin/orders": "Orders",
  "/admin/clients": "Clients",
  "/admin/messages": "Messages",
  "/admin/staff": "Staff",
  "/admin/staff?section=calendar": "Team Calendar",
  "/admin/quote-ops": "Request Archive",
  "/admin/quote-ops?section=tasks": "Tasks",
  "/admin/payroll": "Payroll",
  "/admin/profitability": "Profitability",
  "/admin/settings": "Settings",
  "/admin/audit": "Activity Log",
  "/admin/trash": "Trash",
};

function getActiveAppSidebarSections(activePath, options = {}) {
  const activeQuoteOpsSection =
    activePath === "/admin/quote-ops"
      ? options.quoteOpsSection === "funnel"
        ? "funnel"
        : options.quoteOpsSection === "tasks"
          ? "tasks"
          : "list"
      : null;
  const activeStaffSection =
    activePath === "/admin/staff"
      ? options.staffSection === "calendar"
        ? "calendar"
        : options.staffSection === "assignments"
          ? "assignments"
          : "team"
      : activePath === "/admin/payroll"
        ? "payroll"
      : null;

  return {
    activeQuoteOpsSection,
    activeStaffSection,
  };
}

function normalizeNavCount(count) {
  const normalized = Math.max(0, Number.parseInt(String(count || 0), 10) || 0);
  return normalized;
}

function formatPluralCountLabel(count, one, few, many) {
  const normalized = normalizeNavCount(count);
  const mod10 = normalized % 10;
  const mod100 = normalized % 100;
  if (mod10 === 1 && mod100 !== 11) return `${normalized} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${normalized} ${few}`;
  return `${normalized} ${many}`;
}

function formatNewMessageCountLabel(count) {
  return t(formatPluralCountLabel(count, "новое", "новых", "новых"), `${count} new`);
}

function formatNewTaskCountLabel(count) {
  return t(formatPluralCountLabel(count, "задача", "задачи", "задач"), `${count} ${count === 1 ? "task" : "tasks"}`);
}

function renderAdminAppSidebarGroup({
  activePath,
  group,
  navItemByPath,
  activeQuoteOpsSection,
  activeStaffSection,
  messageCount,
  taskCount,
  escapeHtml,
}) {
  const items = group
    .map((path) => navItemByPath.get(path))
    .filter(Boolean);
  if (items.length === 0) return "";

  const isActiveGroup =
    items.some((item) => item.path === activePath) ||
    (group.includes("/admin/staff") && Boolean(activeStaffSection));
  return `<div class="admin-nav-group${isActiveGroup ? " admin-nav-group-active" : ""}">
          ${items
            .map((item) => renderAdminAppSidebarItem({
              activePath,
              activeQuoteOpsSection,
              activeStaffSection,
              messageCount,
              taskCount,
              escapeHtml,
              item,
            }))
            .join("")}
        </div>`;
}

function renderAdminAppSidebarItem({
  activePath,
  activeQuoteOpsSection,
  activeStaffSection,
  messageCount,
  taskCount,
  escapeHtml,
  item,
}) {
  const isStaffItem = item.path === "/admin/staff";
  const isTasksItem = item.path === "/admin/quote-ops?section=tasks";
  const isMessagesItem = item.path === "/admin/messages";
  const unreadMessageCount = normalizeNavCount(messageCount);
  const newTaskCount = normalizeNavCount(taskCount);
  const unavailable = t("Счётчик тасков временно недоступен", "Task count unavailable");
  const messageCountBadge =
    isMessagesItem && unreadMessageCount > 0
      ? `<span class="admin-nav-count" data-admin-nav-unread-message-count="${escapeHtml(String(unreadMessageCount))}" aria-label="${escapeHtml(formatNewMessageCountLabel(unreadMessageCount))}">${escapeHtml(formatNewMessageCountLabel(unreadMessageCount))}</span>`
      : "";
  const taskCountBadge =
    isTasksItem && taskCount === null
      ? `<span class="admin-nav-count admin-nav-count-tasks" data-admin-nav-task-count-unavailable="true" aria-label="${unavailable}" title="${unavailable}">?</span>`
      : isTasksItem && newTaskCount > 0
      ? `<span class="admin-nav-count admin-nav-count-tasks" data-admin-nav-new-task-count="${escapeHtml(String(newTaskCount))}" aria-label="${escapeHtml(formatNewTaskCountLabel(newTaskCount))}">${escapeHtml(formatNewTaskCountLabel(newTaskCount))}</span>`
      : "";
  const isActiveItem =
    item.path === activePath &&
    (!isStaffItem || activeStaffSection === "team");
  const staffSubnav = isStaffItem
    ? `<div class="admin-nav-sublinks">
                    <a class="admin-nav-sublink${activeStaffSection === "calendar" ? " admin-nav-sublink-active" : ""}" href="/admin/staff?section=calendar">${t("Календарь", "Calendar")}</a>
                    <a class="admin-nav-sublink${activeStaffSection === "assignments" ? " admin-nav-sublink-active" : ""}" href="/admin/staff?section=assignments">${t("График", "Schedule")}</a>
                    <a class="admin-nav-sublink${activeStaffSection === "payroll" ? " admin-nav-sublink-active" : ""}" href="/admin/payroll">${t("Зарплаты", "Payroll")}</a>
                  </div>`
    : "";
  return `<div class="admin-nav-item-shell${isStaffItem ? " admin-nav-item-shell-staff" : ""}">
                <a class="admin-nav-link${isActiveItem ? " admin-nav-link-active" : ""}${isStaffItem && activeStaffSection ? " admin-nav-link-parent-active" : ""}" href="${item.path}">
                  <span>${escapeHtml(t(item.label, ENGLISH_NAV_LABELS[item.path]))}</span>
                  ${messageCountBadge}
                  ${taskCountBadge}
                </a>
                ${staffSubnav}
              </div>`;
}

function renderAdminAppSidebar({
  activePath,
  options = {},
  ADMIN_APP_NAV_ITEMS,
  ADMIN_LOGOUT_PATH,
  escapeHtml,
  renderAdminBadge,
  renderAdminSidebarBrand,
}) {
  const navItemByPath = new Map(ADMIN_APP_NAV_ITEMS.map((item) => [item.path, item]));
  if (options.canAccessProfitability === true) navItemByPath.set("/admin/profitability", { path: "/admin/profitability", label: "Доходность" });
  const calendarPath = "/admin/staff?section=calendar";
  const tasksPath = "/admin/quote-ops?section=tasks";
  if (navItemByPath.has("/admin/quote-ops")) navItemByPath.set(tasksPath, { path: tasksPath, label: "Таски" });
  if (options.role === "viewer") navItemByPath.set(calendarPath, { path: calendarPath, label: "Календарь команды" });
  const logoutPath = options.logoutPath || ADMIN_LOGOUT_PATH;
  const { activeQuoteOpsSection, activeStaffSection } = getActiveAppSidebarSections(activePath, options);
  const roleBadge = options.roleLabel
    ? `<div class="admin-badge-row admin-sidebar-role-badge">${renderAdminBadge(options.roleLabel, options.roleTone || "outline")}</div>`
    : "";
  const navGroups = [
    ["/admin"],
    [tasksPath],
    ["/admin/orders"],
    ...(options.canAccessProfitability === true ? [["/admin/profitability"]] : []),
    ["/admin/clients"],
    ...(options.role === "viewer" ? [[calendarPath]] : []),
    ["/admin/staff"],
    ["/admin/settings"],
    ["/admin/audit"],
    ["/admin/trash"],
  ].filter((group) => options.role !== "viewer" || ["/admin", tasksPath, "/admin/orders", "/admin/clients", calendarPath,
    ...(options.canAccessProfitability === true ? ["/admin/profitability"] : [])].includes(group[0]));

  const sidebarActivePath = activeQuoteOpsSection === "tasks" ? tasksPath
    : options.role === "viewer" && activePath === "/admin/staff" ? calendarPath : activePath;

  const navMarkup = navGroups
    .map((group) =>
      renderAdminAppSidebarGroup({
        activePath: sidebarActivePath,
        group,
        navItemByPath,
        activeQuoteOpsSection,
        activeStaffSection,
        messageCount: options.unreadMessageCount,
        taskCount: options.newLeadTaskCount,
        escapeHtml,
      })
    )
    .filter(Boolean)
    .join("");

  return `
      <div class="admin-sidebar-card admin-sidebar-workspace-card">
        <div class="admin-sidebar-top">
          ${renderAdminSidebarBrand({
            brandClassName: "admin-sidebar-brand",
            copyClassName: "admin-sidebar-brand-copy",
          })}
        <p class="admin-sidebar-copy">${t("Основные рабочие разделы.", "Workspace navigation.")}</p>
        </div>
      ${roleBadge}
      <nav class="admin-nav admin-sidebar-nav">
          ${navMarkup}
        </nav>
        <div class="admin-inline-actions admin-sidebar-actions">
          ${navItemByPath.has("/admin/quote-ops") ? `<a class="admin-nav-sublink${activeQuoteOpsSection && activeQuoteOpsSection !== "tasks" ? " admin-nav-sublink-active" : ""}" href="/admin/quote-ops?section=archive" data-admin-archive-link="true">${t("Архив заявок", "Request Archive")}</a>` : ""}
          ${options.canSetInterfaceLanguage ? `<a class="admin-nav-sublink${activePath === ADMIN_MY_SETTINGS_PATH ? " admin-nav-sublink-active" : ""}" href="${ADMIN_MY_SETTINGS_PATH}"${activePath === ADMIN_MY_SETTINGS_PATH ? ' aria-current="page"' : ""}>${t("Мои настройки", "My Settings")}</a>` : ""}
          <form class="admin-logout-form" method="post" action="${logoutPath}" data-admin-logout-form="true">
            <button class="admin-sidebar-logout-button" type="submit" data-admin-logout-trigger="true">
              <span class="admin-sidebar-logout-copy">
                <span class="admin-sidebar-logout-title">${t("Выйти", "Sign out")}</span>
                <span class="admin-sidebar-logout-hint">${t("Завершить сессию и вернуться ко входу", "End your session and return to sign-in")}</span>
              </span>
              <span class="admin-sidebar-logout-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d="M10.75 4.75a.75.75 0 0 1 0 1.5H6.5a.75.75 0 0 0-.75.75v10a.75.75 0 0 0 .75.75h4.25a.75.75 0 0 1 0 1.5H6.5a2.25 2.25 0 0 1-2.25-2.25V7A2.25 2.25 0 0 1 6.5 4.75h4.25Zm4.72 2.47a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06l2.97-2.97H9.75a.75.75 0 0 1 0-1.5h8.69l-2.97-2.97a.75.75 0 0 1 0-1.06Z" fill="currentColor"/>
                </svg>
              </span>
            </button>
          </form>
        </div>
      </div>`;
}

module.exports = {
  renderAdminAppSidebar,
};
