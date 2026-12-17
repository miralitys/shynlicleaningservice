"use strict";

const { t } = require("../interface-language");

function createSettingsPageRenderer(deps = {}) {
  const {
    ADMIN_SETTINGS_PATH,
    SETTINGS_QUOTE_OPS_PAGE_LIMIT,
    buildStaffPlanningContext,
    getRequestUrl,
    getSettingsSection,
    getWorkspaceAccessContext,
    normalizeString,
    renderAdminAppSidebar,
    renderAdminCard,
    renderAdminLayout,
    renderInviteEmailStatusCard,
    renderSettingsChecklistsTable,
    renderSettingsChecklistEditorScript,
    renderSettingsNotice,
    renderSettingsSectionNav,
    renderSettingsUsersSection,
    renderStaffAddressAutocompleteScript,
  } = deps;

  async function renderSettingsPage(req, config, settingsStore, usersStore, staffStore, quoteOpsLedger, adminRuntime = {}) {
    const snapshot = settingsStore ? await settingsStore.getSnapshot() : { templates: [] };
    const templates = Array.isArray(snapshot.templates) ? snapshot.templates : [];
    const usersSnapshot = usersStore ? await usersStore.getSnapshot() : { users: [] };
    const users = Array.isArray(usersSnapshot.users) ? usersSnapshot.users : [];
    const staffSnapshot = staffStore ? await staffStore.getSnapshot() : { staff: [], assignments: [] };
    const staffRecords = Array.isArray(staffSnapshot.staff) ? staffSnapshot.staff : [];
    const allEntries = quoteOpsLedger
      ? await quoteOpsLedger.listEntries({ limit: SETTINGS_QUOTE_OPS_PAGE_LIMIT })
      : [];
    const planning = buildStaffPlanningContext(allEntries, staffSnapshot);
    const staffSummaryById = new Map((planning.staffSummaries || []).map((record) => [record.id, record]));
    const activeSection = getSettingsSection(req);
    const activeUsersCount = users.filter((user) => user.status === "active").length;
    const usersWithLoginCount = users.filter((user) => Boolean(user.lastLoginAt)).length;
    const accessContext = getWorkspaceAccessContext(adminRuntime);
    const reqUrl = getRequestUrl(req);
    const currentNotice = normalizeString(reqUrl.searchParams.get("notice"), 80).toLowerCase();
    const inviteEmailStatus =
      adminRuntime &&
      adminRuntime.accountInviteEmail &&
      typeof adminRuntime.accountInviteEmail.getStatus === "function"
        ? await adminRuntime.accountInviteEmail.getStatus(config)
        : { configured: false };
    const inviteEmailConfigured = Boolean(inviteEmailStatus && inviteEmailStatus.configured);

    const sectionIntro = renderSettingsSectionNav(
      activeSection,
      {
        checklistCount: templates.length,
        userCount: users.length,
      },
      {
        actions:
          activeSection === "users"
            ? `<div class="admin-dialog-launcher admin-dialog-launcher-inline">
                <button class="admin-button" type="button" data-admin-dialog-open="admin-user-create-dialog">${t("Добавить сотрудника", "Add staff member")}</button>
              </div>`
            : "",
      }
    );

    const checklistsContent = `
      <div class="admin-settings-section-stack">
        ${renderAdminCard(
          t("Шаблоны чек-листов", "Checklist Templates"),
          t("Открывайте шаблон, просматривайте состав и редактируйте пункты только при необходимости.", "Open a template to review or edit its items."),
          renderSettingsChecklistsTable(templates),
          { eyebrow: t("Настройки", "Settings") }
        )}
      </div>`;

    const usersContent = `
      <div class="admin-stats-grid">
        ${renderAdminCard(
          t("Пользователи", "Users"),
          t("Все личные кабинеты сотрудников.", "All staff accounts."),
          `<p class="admin-metric-value">${String(users.length)}</p>`,
          { eyebrow: t("Настройки", "Settings") }
        )}
        ${renderAdminCard(
          t("Активные", "Active"),
          t("Пользователи, которые могут войти.", "Users who can sign in."),
          `<p class="admin-metric-value">${String(activeUsersCount)}</p>`,
          { eyebrow: t("Настройки", "Settings"), muted: true }
        )}
        ${renderAdminCard(
          t("Заходили", "Signed in"),
          t("Пользователи с хотя бы одним успешным входом.", "Users who have signed in at least once."),
          `<p class="admin-metric-value">${String(usersWithLoginCount)}</p>`,
          { eyebrow: t("Настройки", "Settings"), muted: true }
        )}
      </div>
      <div class="admin-settings-section-stack">
        ${renderAdminCard(
          t("Пользователи", "Users"),
          t("Создавайте личные кабинеты, привязывайте их к сотрудникам и управляйте доступом.", "Create accounts, link them to staff, and manage access."),
          renderSettingsUsersSection(users, staffRecords, staffSummaryById, {
            canDelete: accessContext.canDelete,
            autoOpen: currentNotice === "user-error",
            inviteEmailConfigured,
            inviteEmailStatus,
          }),
          { eyebrow: t("Настройки", "Settings"), muted: true }
        )}
        ${accessContext.canEdit ? renderInviteEmailStatusCard(inviteEmailStatus) : ""}
      </div>`;

    return renderAdminLayout(
      activeSection === "users" ? t("Пользователи", "Users") : t("Чек-листы", "Checklists"),
      `${renderSettingsNotice(req)}
        ${sectionIntro}
        ${activeSection === "users" ? usersContent : checklistsContent}`,
      {
        kicker: t("Настройки", "Settings"),
        subtitle:
          activeSection === "users"
            ? t("Личные кабинеты сотрудников и управление доступом.", "Staff accounts and access management.")
            : t("Шаблоны чек-листов для разных типов уборки.", "Checklist templates for different cleaning types."),
        bodyScripts:
          activeSection === "users"
            ? renderStaffAddressAutocompleteScript()
            : renderSettingsChecklistEditorScript(),
        sidebar: renderAdminAppSidebar(ADMIN_SETTINGS_PATH, accessContext),
      }
    );
  }

  return renderSettingsPage;
}

module.exports = {
  createSettingsPageRenderer,
};
