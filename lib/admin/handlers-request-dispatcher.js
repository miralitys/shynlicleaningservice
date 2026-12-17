"use strict";

const { getEntryOrderState, hasEntryOrderState } = require("../admin-order-state");
const { setAuditActor } = require("../admin-audit");
const { canUpdateOrderOperations } = require("./order-operation-permissions");
const { renderAuditPage } = require("./pages/audit-page");
const { renderTrashPage } = require("./pages/trash-page");
const { createProfitabilityStore } = require("../profitability-store");
const { canAccessProfitability, validAssistantKey } = require("../profitability");
const { createProfitabilityHandler } = require("./handlers-profitability");
const { createAdminClientsHandlers } = require("./handlers-clients");
const { createAdminAuthHandlers } = require("./handlers-auth");
const { createAdminCalendarHandlers } = require("./handlers-calendar");
const { createAdminMessagesHandlers } = require("./handlers-messages");
const { createAdminMySettingsHandler } = require("./handlers-my-settings");
const { ADMIN_MY_SETTINGS_PATH, runWithAdminLanguage, setAdminLanguage, t } = require("./interface-language");
const { createAdminOrdersHandlers } = require("./handlers-orders");
const { createAdminPayrollHandlers } = require("./handlers-payroll");
const { createAdminQuoteOpsHandlers } = require("./handlers-quote-ops");
const { createAdminResponseHelpers } = require("./handlers-response-helpers");
const { createAdminSettingsRouteHandlers } = require("./handlers-settings-routes");
const { createAdminSmsHelpers } = require("./handlers-sms-helpers");
const { createAdminStaffDocumentHandlers } = require("./handlers-staff-documents");
const { createAdminStaffHandlers } = require("./handlers-staff");
const { createAdminWorkspaceHelpers } = require("./handlers-workspace-helpers");
const { runAdminReadContext, measureAdminRead } = require("./read-context");

function createAdminRequestHandler(deps = {}) {
  const {
    ACCOUNT_LOGIN_PATH,
    ACCOUNT_LOGOUT_PATH,
    ACCOUNT_ROOT_PATH,
    ACCOUNT_VERIFY_EMAIL_PATH,
    ADMIN_2FA_PATH,
    ADMIN_APP_ROUTES,
    ADMIN_CHALLENGE_COOKIE,
    ADMIN_CLIENTS_PATH,
    ADMIN_GOOGLE_CALENDAR_CALLBACK_PATH,
    ADMIN_GOOGLE_MAIL_CALLBACK_PATH,
    ADMIN_GOOGLE_MAIL_CONNECT_PATH,
    ADMIN_LOGIN_PATH,
    ADMIN_LOGOUT_PATH,
    ADMIN_MESSAGES_PATH,
    ADMIN_ORDERS_PATH,
    ADMIN_PAYROLL_PATH,
    ADMIN_QUOTE_OPS_PATH,
    ADMIN_QUOTE_OPS_RETRY_PATH,
    ADMIN_ROOT_PATH,
    ADMIN_SESSION_COOKIE,
    ADMIN_SETTINGS_PATH,
    ADMIN_STAFF_PATH,
    ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH,
    ADMIN_STAFF_W9_DOWNLOAD_PATH,
    ADMIN_STAFF_GOOGLE_CONNECT_PATH,
    QUOTE_OPS_LEDGER_LIMIT,
    USER_SESSION_COOKIE,
    SITE_ORIGIN,
    adminAuth,
    accountAuth,
    accountInviteEmail,
    adminLoginRateLimiter,
    adminPageRenderers,
    adminSharedRenderers,
    adminTwoFactorRateLimiter,
    addRecurringScheduleDate,
    buildRecurringOrderSubmission,
    buildRecurringOrderSeriesSubmissions,
    buildAdminQrMarkup,
    buildAdminRedirectPath,
    buildOrdersReturnPath,
    buildQuoteOpsReturnPath,
    clearCookie,
    collectAdminClientRecords,
    escapeHtml,
    getAdminAuthState,
    getAdminCookieOptions,
    getClientAddress,
    getFormValue,
    getFormValues,
    getLeadConnectorClient,
    getRequestUrl,
    getEntryOpenLeadTask,
    getEntryOrderCompletionData,
    getEntryOrderPolicyAcceptanceData,
    getLeadStatus,
    formatAdminDateTime,
    normalizeLeadStatus,
    normalizeOrderStatus,
    normalizeString,
    orderPolicyAcceptance,
    parseMultipartFormBody,
    parseCookies,
    parseFormBody,
    readBufferBody,
    readJsonBody,
    readTextBody,
    redirectWithTiming,
    serializeCookie,
    shouldUseSecureCookies,
    staffTravelEstimateService,
    writeHeadWithTiming,
    writeHtmlWithTiming,
    writeJsonWithTiming,
  } = deps;
  const profitabilityStore = createProfitabilityStore();
  const handleAdminMySettings = createAdminMySettingsHandler({ redirectWithTiming, writeHeadWithTiming,
    writeHtmlWithTiming, getRequestUrl, parseFormBody, readTextBody, shouldUseSecureCookies, siteOrigin: SITE_ORIGIN,
    renderAdminLayout: adminSharedRenderers.renderAdminLayout, renderAdminAppSidebar: adminSharedRenderers.renderAdminAppSidebar });
  const handleProfitability = createProfitabilityHandler({ store: profitabilityStore, shared: adminSharedRenderers,
    readTextBody, readJsonBody, parseFormBody, writeHtmlWithTiming, writeJsonWithTiming, writeHeadWithTiming, redirectWithTiming, escapeHtml });
  // Client mutations must search the same deep history as the Clients page.
  // Otherwise an older client can be displayed but saving its addresses fails
  // with client-missing because the POST handler only scans recent entries.
  const CLIENT_MUTATION_LEDGER_LIMIT = Math.max(Number(QUOTE_OPS_LEDGER_LIMIT) || 250, 1000);

  const {
    buildAdminSessionRefreshHeaders,
    buildCurrentUserAccess,
    handleAuthRoute,
    redirectUnauthorizedAdminAccess,
    resolvePortalUserSession,
  } = createAdminAuthHandlers({
    ACCOUNT_LOGIN_PATH,
    ACCOUNT_LOGOUT_PATH,
    ACCOUNT_ROOT_PATH,
    ADMIN_2FA_PATH,
    ADMIN_CHALLENGE_COOKIE,
    ADMIN_LOGIN_PATH,
    ADMIN_LOGOUT_PATH,
    ADMIN_ROOT_PATH,
    ADMIN_SESSION_COOKIE,
    USER_SESSION_COOKIE,
    accountAuth,
    adminAuth,
    adminLoginRateLimiter,
    adminSharedRenderers,
    adminTwoFactorRateLimiter,
    buildAdminQrMarkup,
    clearCookie,
    escapeHtml,
    getAdminCookieOptions,
    getClientAddress,
    getFormValue,
    normalizeString,
    parseCookies,
    parseFormBody,
    readTextBody,
    redirectWithTiming,
    serializeCookie,
    shouldUseSecureCookies,
    writeHtmlWithTiming,
  });

  const {
    ensureWorkspaceAccess,
    isAjaxMutationRequest,
    writeAjaxMutationError,
    writeAjaxMutationSuccess,
  } = createAdminResponseHelpers({
    adminSharedRenderers,
    escapeHtml,
    normalizeString,
    redirectUnauthorizedAdminAccess,
    writeHtmlWithTiming,
    writeJsonWithTiming,
  });

  const {
    buildClientsReturnPath,
    buildLeadMutationPayload,
    buildManualOrderRequestId,
    buildOrderCompletionMutationPayload,
    buildOrdersRedirect,
    buildOrderStageMutationPayload,
    buildStaffRedirect,
    buildStaffReturnPath,
    collectNonAssignableStaffIds,
    formatManualOrderServiceLabel,
    formatWorkspaceRoleLabel,
    getOrderStatusFromEntry,
    isAdminWorkspaceRole,
    isEmployeeLinkedUser,
    normalizeAdminPhoneInput,
    normalizeManualOrderFrequency,
    normalizeManualOrderServiceType,
    normalizeWorkspaceRoleValue,
    resolveAssignableStaffIdsByNames,
    resolveLeadManagerRecord,
    resolveLeadTaskAssigneeRecord,
    resolveLinkedStaff,
    resolveLinkedUser,
    resolveUserEmployeeFlag,
  } = createAdminWorkspaceHelpers({
    ADMIN_CLIENTS_PATH,
    ADMIN_STAFF_PATH,
    buildAdminRedirectPath,
    formatAdminDateTime,
    getEntryOpenLeadTask,
    getEntryOrderCompletionData,
    getEntryOrderPolicyAcceptanceData,
    getEntryOrderState,
    getFormValue,
    getLeadStatus,
    hasEntryOrderState,
    normalizeLeadStatus,
    normalizeOrderStatus,
    normalizeString,
  });

  const {
    applyAlreadyAcceptedPolicyForClient,
    buildSmsAjaxPayload,
    buildSmsHistoryAjaxPayload,
    buildSmsHistoryRecord,
    buildSmsRedirectPath,
    buildStaffOnboardingReminderSmsMessage,
    extractSmsConversationIds,
    formatSmsErrorMessage,
    filterClientLookupSmsHistoryEntries,
    getClientCustomerSmsHistoryEntries,
    getClientSmsHistoryEntries,
    getEntryCustomerSmsHistoryEntries,
    getEntrySmsHistoryEntries,
    getStaffSmsHistoryEntries,
    loadRemoteSmsHistoryEntries,
    mergeAdminSmsHistoryEntries,
    sendOrderPolicyAcceptanceInvite,
  } = createAdminSmsHelpers({
    accountInviteEmail,
    buildAdminRedirectPath,
    formatAdminDateTime,
    normalizeString,
    orderPolicyAcceptance,
  });
  const ADMIN_MESSAGES_REMOTE_SYNC_LIMIT = Math.min(80, Math.max(1, Number(QUOTE_OPS_LEDGER_LIMIT || 250)));

  function getLatestSmsHistoryTime(entry = {}) {
    return getEntrySmsHistoryEntries(entry).reduce((latestTime, message) => {
      const parsed = Date.parse(normalizeString(message && (message.sentAt || message.createdAt), 80));
      return Number.isFinite(parsed) && parsed > latestTime ? parsed : latestTime;
    }, 0);
  }

  async function syncAdminMessagesRemoteHistories(quoteOpsLedger, leadConnectorClient) {
    if (
      !quoteOpsLedger ||
      typeof quoteOpsLedger.listEntries !== "function" ||
      !leadConnectorClient ||
      typeof leadConnectorClient.getSmsHistory !== "function" ||
      typeof leadConnectorClient.isConfigured !== "function" ||
      !leadConnectorClient.isConfigured()
    ) {
      return;
    }

    let entries = [];
    try {
      entries = await quoteOpsLedger.listEntries({
        limit: Math.min(Number(QUOTE_OPS_LEDGER_LIMIT || 250) || 250, 500),
      });
    } catch {
      return;
    }

    const candidates = (Array.isArray(entries) ? entries : [])
      .filter((entry) => normalizeString(entry && entry.id, 120))
      .filter((entry) => getEntrySmsHistoryEntries(entry).length > 0)
      .sort((left, right) => getLatestSmsHistoryTime(right) - getLatestSmsHistoryTime(left))
      .slice(0, ADMIN_MESSAGES_REMOTE_SYNC_LIMIT);

    for (const entry of candidates) {
      const entryId = normalizeString(entry && entry.id, 120);
      if (!entryId) continue;

      const localHistoryEntries = getEntrySmsHistoryEntries(entry);
      const remoteHistoryEntries = await loadRemoteSmsHistoryEntries(leadConnectorClient, {
        contactId: normalizeString(entry.contactId, 120),
        phone: normalizeString(entry.customerPhone, 80),
        conversationIds: extractSmsConversationIds(localHistoryEntries),
      });
      if (!remoteHistoryEntries.length) continue;

      const mergedHistoryEntries = mergeAdminSmsHistoryEntries(localHistoryEntries, remoteHistoryEntries);
      if (JSON.stringify(mergedHistoryEntries) === JSON.stringify(localHistoryEntries)) continue;

      try {
        const isOrderEntry =
          (typeof hasEntryOrderState === "function" && hasEntryOrderState(entry)) ||
          (typeof isOrderCreatedEntry === "function" && isOrderCreatedEntry(entry));
        if (isOrderEntry && typeof quoteOpsLedger.updateOrderEntry === "function") {
          await quoteOpsLedger.updateOrderEntry(entryId, { smsHistory: mergedHistoryEntries });
        } else if (typeof quoteOpsLedger.updateLeadEntry === "function") {
          await quoteOpsLedger.updateLeadEntry(entryId, { smsHistory: mergedHistoryEntries });
        } else if (typeof quoteOpsLedger.updateClientEntry === "function") {
          await quoteOpsLedger.updateClientEntry(entryId, { smsHistory: mergedHistoryEntries });
        }
      } catch {
        // Messages page must stay available even if a remote sync write fails.
      }
    }
  }

  const { handleQuoteOpsRoutes } = createAdminQuoteOpsHandlers({
    ADMIN_ORDERS_PATH,
    ADMIN_QUOTE_OPS_PATH,
    ADMIN_QUOTE_OPS_RETRY_PATH,
    addRecurringScheduleDate,
    adminSharedRenderers,
    buildAdminRedirectPath,
    buildLeadMutationPayload,
    buildOrdersRedirect,
    buildQuoteOpsReturnPath,
    buildRecurringOrderSubmission,
    buildRecurringOrderSeriesSubmissions,
    buildSmsAjaxPayload,
    buildSmsHistoryAjaxPayload,
    buildSmsHistoryRecord,
    buildSmsRedirectPath,
    ensureWorkspaceAccess,
    extractSmsConversationIds,
    formatSmsErrorMessage,
    getEntryCustomerSmsHistoryEntries,
    getEntryOrderState,
    getEntrySmsHistoryEntries,
    getFormValue,
    getLeadConnectorClient,
    isAjaxMutationRequest,
    loadRemoteSmsHistoryEntries,
    mergeAdminSmsHistoryEntries,
    normalizeLeadStatus,
    normalizeOrderStatus,
    normalizeString,
    parseFormBody,
    readTextBody,
    redirectWithTiming,
    resolveLeadManagerRecord,
    resolveLeadTaskAssigneeRecord,
    writeAjaxMutationError,
    writeAjaxMutationSuccess,
    writeHtmlWithTiming,
    writeJsonWithTiming,
  });
  const { handleAdminMessagesRoutes } = createAdminMessagesHandlers({
    ADMIN_MESSAGES_PATH,
    buildAdminRedirectPath,
    ensureWorkspaceAccess,
    getEntrySmsHistoryEntries,
    getFormValue,
    hasEntryOrderState,
    isAjaxMutationRequest,
    isOrderCreatedEntry: hasEntryOrderState,
    normalizeString,
    parseFormBody,
    parseMultipartFormBody,
    readBufferBody,
    readTextBody,
    redirectWithTiming,
    writeAjaxMutationError,
    writeAjaxMutationSuccess,
  });
  const { handleAdminOrdersRoutes } = createAdminOrdersHandlers({
    ADMIN_ORDERS_PATH,
    applyAlreadyAcceptedPolicyForClient,
    buildAdminRedirectPath,
    buildManualOrderRequestId,
    buildOrderCompletionMutationPayload,
    buildOrderStageMutationPayload,
    buildOrdersRedirect,
    buildOrdersReturnPath,
    addRecurringScheduleDate,
    buildRecurringOrderSubmission,
    buildRecurringOrderSeriesSubmissions,
    buildSmsAjaxPayload,
    buildSmsHistoryAjaxPayload,
    buildSmsHistoryRecord,
    buildSmsRedirectPath,
    ensureWorkspaceAccess,
    extractSmsConversationIds,
    formatSmsErrorMessage,
    formatManualOrderServiceLabel,
    getEntryCustomerSmsHistoryEntries,
    getEntryOrderCompletionData,
    getEntryOrderPolicyAcceptanceData,
    getEntryOrderState,
    getEntrySmsHistoryEntries,
    getFormValue,
    getFormValues,
    getOrderStatusFromEntry,
    getRequestUrl,
    isAjaxMutationRequest,
    loadRemoteSmsHistoryEntries,
    mergeAdminSmsHistoryEntries,
    normalizeManualOrderFrequency,
    normalizeManualOrderServiceType,
    normalizeOrderStatus,
    normalizeString,
    orderPolicyAcceptance,
    parseFormBody,
    parseMultipartFormBody,
    readBufferBody,
    readJsonBody,
    readTextBody,
    redirectWithTiming,
    resolveAssignableStaffIdsByNames,
    sendOrderPolicyAcceptanceInvite,
    staffTravelEstimateService,
    writeAjaxMutationError,
    writeAjaxMutationSuccess,
    writeHeadWithTiming,
    writeJsonWithTiming,
  });
  const { handleAdminPayrollRoutes } = createAdminPayrollHandlers({
    ADMIN_PAYROLL_PATH,
    buildAdminRedirectPath,
    ensureWorkspaceAccess,
    getFormValue,
    normalizeString,
    redirectWithTiming,
  });
  const { handleCalendarRoutes } = createAdminCalendarHandlers({
    ACCOUNT_ROOT_PATH,
    ADMIN_GOOGLE_CALENDAR_CALLBACK_PATH,
    ADMIN_STAFF_GOOGLE_CONNECT_PATH,
    adminSharedRenderers,
    buildStaffRedirect,
    ensureWorkspaceAccess,
    normalizeString,
    redirectWithTiming,
    writeHtmlWithTiming,
  });
  const { handleStaffDocumentRoutes } = createAdminStaffDocumentHandlers({
    ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH,
    ADMIN_STAFF_W9_DOWNLOAD_PATH,
    adminSharedRenderers,
    ensureWorkspaceAccess,
    normalizeString,
    writeHeadWithTiming,
    writeHtmlWithTiming,
  });
  const { handleStaffRoutes } = createAdminStaffHandlers({
    ACCOUNT_LOGIN_PATH,
    ACCOUNT_VERIFY_EMAIL_PATH,
    addRecurringScheduleDate,
    ADMIN_GOOGLE_CALENDAR_CALLBACK_PATH,
    ADMIN_STAFF_GOOGLE_CONNECT_PATH,
    ADMIN_STAFF_PATH,
    SITE_ORIGIN,
    accountAuth,
    accountInviteEmail,
    adminPageRenderers,
    adminSharedRenderers,
    buildSmsAjaxPayload,
    buildSmsHistoryAjaxPayload,
    buildSmsHistoryRecord,
    buildSmsRedirectPath,
    buildRecurringOrderSeriesSubmissions,
    buildStaffReturnPath,
    buildStaffOnboardingReminderSmsMessage,
    buildStaffRedirect,
    collectNonAssignableStaffIds,
    ensureWorkspaceAccess,
    escapeHtml,
    extractSmsConversationIds,
    formatSmsErrorMessage,
    formatWorkspaceRoleLabel,
    getEntryOrderState,
    getFormValue,
    getFormValues,
    getStaffSmsHistoryEntries,
    isAjaxMutationRequest,
    isAdminWorkspaceRole,
    isEmployeeLinkedUser,
    loadRemoteSmsHistoryEntries,
    mergeAdminSmsHistoryEntries,
    normalizeAdminPhoneInput,
    normalizeString,
    normalizeWorkspaceRoleValue,
    parseFormBody,
    readTextBody,
    redirectWithTiming,
    resolveLinkedUser,
    staffTravelEstimateService,
    writeAjaxMutationError,
    writeAjaxMutationSuccess,
    writeHtmlWithTiming,
  });
  const { handleSettingsRoutes } = createAdminSettingsRouteHandlers({
    ACCOUNT_LOGIN_PATH,
    ACCOUNT_VERIFY_EMAIL_PATH,
    ADMIN_GOOGLE_MAIL_CALLBACK_PATH,
    ADMIN_GOOGLE_MAIL_CONNECT_PATH,
    ADMIN_SETTINGS_PATH,
    SITE_ORIGIN,
    accountAuth,
    accountInviteEmail,
    adminAuth,
    adminPageRenderers,
    adminSharedRenderers,
    ensureWorkspaceAccess,
    formatWorkspaceRoleLabel,
    getFormValue,
    getFormValues,
    isAjaxMutationRequest,
    normalizeAdminPhoneInput,
    normalizeString,
    normalizeWorkspaceRoleValue,
    parseFormBody,
    readTextBody,
    redirectWithTiming,
    resolveLinkedStaff,
    resolveLinkedUser,
    resolveUserEmployeeFlag,
    writeAjaxMutationError,
    writeAjaxMutationSuccess,
    writeHtmlWithTiming,
  });
  const { handleAdminClientsPostRoute } = createAdminClientsHandlers({
    buildAdminRedirectPath,
    buildClientsReturnPath,
    buildSmsAjaxPayload,
    buildSmsHistoryAjaxPayload,
    buildSmsHistoryRecord,
    buildSmsRedirectPath,
    collectAdminClientRecords,
    clientMutationLedgerLimit: CLIENT_MUTATION_LEDGER_LIMIT,
    ensureWorkspaceAccess,
    extractSmsConversationIds,
    formatSmsErrorMessage,
    filterClientLookupSmsHistoryEntries,
    getClientCustomerSmsHistoryEntries,
    getClientSmsHistoryEntries,
    getEntrySmsHistoryEntries,
    getFormValue,
    getFormValues,
    isAjaxMutationRequest,
    loadRemoteSmsHistoryEntries,
    mergeAdminSmsHistoryEntries,
    normalizeString,
    parseFormBody,
    parseMultipartFormBody,
    readBufferBody,
    readTextBody,
    redirectWithTiming,
    writeAjaxMutationError,
    writeAjaxMutationSuccess,
  });

  async function handleAdminRequest(
    req,
    res,
    requestStartNs,
    requestContext,
    requestLogger,
    adminRuntime = {},
    quoteOpsLedger = null,
    settingsStore = null,
    staffStore = null
  ) {
    void requestLogger;
    requestContext.cacheHit = false;
    const adminState = getAdminAuthState(req);
    const googleCalendarIntegration =
      adminRuntime && adminRuntime.googleCalendarIntegration
        ? adminRuntime.googleCalendarIntegration
        : null;
    const orderMediaStorage =
      adminRuntime && adminRuntime.orderMediaStorage
        ? adminRuntime.orderMediaStorage
        : null;
    const usersStore =
      adminRuntime && adminRuntime.usersStore
        ? adminRuntime.usersStore
        : null;
    const autoNotificationService =
      adminRuntime && adminRuntime.autoNotificationService
        ? adminRuntime.autoNotificationService
        : null;
    let leadConnectorClient = null;
    try {
      leadConnectorClient = typeof getLeadConnectorClient === "function" ? getLeadConnectorClient() : null;
    } catch {
      leadConnectorClient = null;
    }
    if (adminRuntime && typeof adminRuntime === "object") {
      adminRuntime.leadConnectorConfigured = Boolean(
        leadConnectorClient &&
        typeof leadConnectorClient.isConfigured === "function" &&
        leadConnectorClient.isConfigured()
      );
    }
    if (!adminState.config) {
      writeHtmlWithTiming(res, 503, adminSharedRenderers.renderAdminUnavailablePage(), requestStartNs, requestContext.cacheHit);
      return;
    }

    const { config, session, challenge, fingerprint } = adminState;
    const portalState = await measureAdminRead("auth", () => resolvePortalUserSession(req, usersStore));
    const currentUserAccess = buildCurrentUserAccess(session, portalState);
    currentUserAccess.canSetInterfaceLanguage = currentUserAccess.authorized &&
      currentUserAccess.source === "user-session" && Boolean(currentUserAccess.user?.id);
    if (currentUserAccess.authorized) setAdminLanguage(currentUserAccess.user?.interfaceLanguage);
    currentUserAccess.canAccessProfitability = canAccessProfitability(currentUserAccess);
    adminRuntime.profitabilityStore = profitabilityStore;
    if (validAssistantKey(req.headers.authorization) && requestContext.route !== "/admin/profitability/api") {
      writeJsonWithTiming(res, 403, { ok: false, message: "Ключ разрешает только финансовые поля заказа." }, requestStartNs, false);
      return;
    }
    if (requestContext.route === ADMIN_MY_SETTINGS_PATH) {
      if (!currentUserAccess.authorized) {
        redirectUnauthorizedAdminAccess(req, res, requestStartNs, requestContext, currentUserAccess, challenge);
        return;
      }
      return handleAdminMySettings({ req, res, start: requestStartNs, access: currentUserAccess, usersStore });
    }
    if (await handleProfitability({ req, res, requestStartNs, currentUserAccess, quoteOpsLedger, staffStore })) return;
    await setAuditActor(currentUserAccess, config.email, staffStore);
    if (requestContext.route === "/admin/trash") {
      if (!currentUserAccess.authorized) {
        redirectUnauthorizedAdminAccess(req, res, requestStartNs, requestContext, currentUserAccess, challenge);
        return;
      }
      if (!["admin", "manager"].includes(currentUserAccess.role) || currentUserAccess.canDelete === false ||
          !["GET", "HEAD", "POST"].includes(req.method) ||
          (req.headers.origin && req.headers.origin !== getRequestUrl(req).origin)) {
        writeHtmlWithTiming(res, 403, adminSharedRenderers.renderAdminLayout(t("Доступ запрещён", "Access denied"), t("Действие недоступно.", "This action is unavailable."), { readOnly: true }), requestStartNs, false);
        return;
      }
      try {
        if (req.method === "POST") {
          const form = new URLSearchParams(await readTextBody(req, 8192));
          if (form.get("action") !== "restore" || !/^[a-f0-9-]{36}$/i.test(form.get("trashId") || "")) {
            writeJsonWithTiming(res, 400, { error: "invalid-action" }, requestStartNs, false);
            return;
          }
          if (!await quoteOpsLedger.restoreTrash(form.get("trashId"))) throw new Error("Restore unavailable");
          redirectWithTiming(res, 303, "/admin/trash?notice=restored", requestStartNs, false);
          return;
        }
        const html = renderTrashPage(await quoteOpsLedger.listTrash(), getRequestUrl(req), adminSharedRenderers, escapeHtml, currentUserAccess);
        writeHtmlWithTiming(res, 200, html, requestStartNs, false, buildAdminSessionRefreshHeaders(req, adminState));
      } catch {
        writeHtmlWithTiming(res, req.method === "POST" ? 409 : 503,
          adminSharedRenderers.renderAdminLayout(t("Корзина", "Trash"), t("Не удалось выполнить действие. Запись могла измениться. Обновите страницу и проверьте журнал.", "Could not complete the action. The record may have changed. Refresh the page and check the activity log."), { readOnly: true }), requestStartNs, false);
      }
      return;
    }
    if (requestContext.route === "/admin/audit") {
      if (!currentUserAccess.authorized) {
        redirectUnauthorizedAdminAccess(req, res, requestStartNs, requestContext, currentUserAccess, challenge);
        return;
      }
      if (!["admin", "manager"].includes(currentUserAccess.role) || !["GET", "HEAD"].includes(req.method)) {
        writeHtmlWithTiming(res, 403, adminSharedRenderers.renderAdminLayout(t("Доступ запрещён", "Access denied"), t("Действие недоступно.", "This action is unavailable."), { readOnly: true }), requestStartNs, false);
        return;
      }
      const html = await renderAuditPage(adminRuntime.auditStore, getRequestUrl(req), adminSharedRenderers, escapeHtml, currentUserAccess);
      writeHtmlWithTiming(res, 200, html, requestStartNs, false, buildAdminSessionRefreshHeaders(req, adminState));
      return;
    }
    // Quote task status is the only viewer write exception; its handler checks the account and action.
    if (currentUserAccess.role === "viewer" && !["GET", "HEAD"].includes(req.method) &&
        ![ADMIN_LOGIN_PATH, ADMIN_LOGOUT_PATH].includes(requestContext.route) &&
        !(requestContext.route === ADMIN_QUOTE_OPS_PATH && req.method === "POST") &&
        !(requestContext.route === ADMIN_ORDERS_PATH && req.method === "POST" && canUpdateOrderOperations(currentUserAccess))) {
      ensureWorkspaceAccess(req, res, requestStartNs, requestContext, currentUserAccess, challenge, { requireWrite: true });
      return;
    }
    if (adminRuntime && typeof adminRuntime === "object") {
      adminRuntime.currentUserAccess = currentUserAccess;
    }

    const viewerBlockedRoutes = new Set([
      ADMIN_MESSAGES_PATH,
      ADMIN_PAYROLL_PATH,
      ADMIN_SETTINGS_PATH,
      ADMIN_STAFF_CONTRACT_DOWNLOAD_PATH,
      ADMIN_STAFF_W9_DOWNLOAD_PATH,
      ADMIN_STAFF_GOOGLE_CONNECT_PATH,
      ADMIN_GOOGLE_MAIL_CONNECT_PATH,
    ]);
    if (currentUserAccess.role === "viewer" && viewerBlockedRoutes.has(requestContext.route)) {
      redirectWithTiming(
        res,
        303,
        ADMIN_ROOT_PATH,
        requestStartNs,
        requestContext.cacheHit
      );
      return;
    }
    if (
      currentUserAccess.role === "viewer" &&
      requestContext.route === ADMIN_STAFF_PATH &&
      req.method === "GET" &&
      new URL(req.url, "http://localhost").searchParams.get("section") !== "calendar"
    ) {
      redirectWithTiming(res, 303, `${ADMIN_STAFF_PATH}?section=calendar`, requestStartNs, requestContext.cacheHit);
      return;
    }

    if (
      await handleStaffDocumentRoutes({
        req,
        res,
        requestStartNs,
        requestContext,
        currentUserAccess,
        challenge,
        staffStore,
      })
    ) {
      return;
    }

    if (await handleQuoteOpsRoutes({
      req,
      res,
      requestStartNs,
      requestContext,
      currentUserAccess,
      challenge,
      quoteOpsLedger,
      leadConnectorClient,
      usersStore,
      staffStore,
    })) {
      return;
    }

    if (await handleAdminOrdersRoutes({
      req,
      res,
      requestStartNs,
      requestContext,
      currentUserAccess,
      challenge,
      config,
      quoteOpsLedger,
      leadConnectorClient,
      usersStore,
      staffStore,
      orderMediaStorage,
      googleCalendarIntegration,
      autoNotificationService,
      requestLogger,
      profitabilityStore,
    })) {
      return;
    }

    if (await handleAdminMessagesRoutes({
      req,
      res,
      requestStartNs,
      requestContext,
      currentUserAccess,
      challenge,
      quoteOpsLedger,
    })) {
      return;
    }

    if (requestContext.route === ADMIN_CLIENTS_PATH && req.method === "POST") {
      await handleAdminClientsPostRoute({
        req,
        res,
        requestStartNs,
        requestContext,
        currentUserAccess,
        challenge,
        config,
        quoteOpsLedger,
        staffStore,
        orderMediaStorage,
        googleCalendarIntegration,
        leadConnectorClient,
      });
      return;
    }

    if (
      await handleAdminPayrollRoutes({
        req,
        res,
        requestStartNs,
        requestContext,
        currentUserAccess,
        challenge,
        quoteOpsLedger,
        formBody:
          requestContext.route === ADMIN_PAYROLL_PATH && req.method === "POST"
            ? parseFormBody(await readTextBody(req, 256 * 1024))
            : {},
      })
    ) {
      return;
    }

    if (
      await handleCalendarRoutes({
        req,
        res,
        requestStartNs,
        requestContext,
        config,
        currentUserAccess,
        challenge,
        staffStore,
        googleCalendarIntegration,
      })
    ) {
      return;
    }

    if (
      await handleStaffRoutes({
        req,
        res,
        requestStartNs,
        requestContext,
        config,
        currentUserAccess,
        challenge,
        staffStore,
        usersStore,
        quoteOpsLedger,
        leadConnectorClient,
        autoNotificationService,
        googleCalendarIntegration,
      })
    ) {
      return;
    }

    if (
      await handleSettingsRoutes({
        req,
        res,
        requestStartNs,
        requestContext,
        config,
        currentUserAccess,
        challenge,
        adminRuntime,
        quoteOpsLedger,
        settingsStore,
        usersStore,
        staffStore,
      })
    ) {
      return;
    }

    if (ADMIN_APP_ROUTES.has(requestContext.route)) {
      if (requestContext.route === ADMIN_QUOTE_OPS_PATH &&
          getRequestUrl(req).searchParams.get("fragment") === "create-task-dialog" &&
          !currentUserAccess.canUpdateTaskStatus &&
          !ensureWorkspaceAccess(req, res, requestStartNs, requestContext, currentUserAccess, challenge, { requireWrite: true })) {
        return;
      }
      if (requestContext.route === ADMIN_ORDERS_PATH &&
          getRequestUrl(req).searchParams.get("fragment") === "create-order-dialog" &&
          !ensureWorkspaceAccess(req, res, requestStartNs, requestContext, currentUserAccess, challenge, { requireWrite: true })) {
        return;
      }
      if (req.method !== "GET") {
        writeHtmlWithTiming(
          res,
          405,
          adminSharedRenderers.renderAdminLayout(t("Метод не поддерживается", "Method not allowed"), `<div class="admin-alert admin-alert-error">${t("Здесь доступен только GET.", "Only GET is available here.")}</div>`),
          requestStartNs,
          requestContext.cacheHit
        );
        return;
      }
      if (currentUserAccess.authorized) {
        if (requestContext.route === ADMIN_MESSAGES_PATH) {
          await syncAdminMessagesRemoteHistories(quoteOpsLedger, leadConnectorClient);
        }
        let pageHtml;
        try {
          pageHtml = await measureAdminRead("page", () => adminPageRenderers.renderAdminAppPage(requestContext.route, req, config, adminRuntime, quoteOpsLedger, staffStore));
        } catch (error) {
          if (requestContext.route === ADMIN_CLIENTS_PATH && error.adminClientReadUnavailable) {
            writeHtmlWithTiming(res, 503, adminSharedRenderers.renderAdminLayout(
              t("Клиенты временно недоступны", "Clients temporarily unavailable"),
              `<div class="admin-alert admin-alert-error">${t("Не удалось загрузить полный список клиентов или историю выбранного клиента. Данные не изменены. Попробуйте обновить страницу позже.", "Could not load the full client list or the selected client's history. No data changed. Try refreshing later.")}</div><a class="admin-link-button" href="${ADMIN_CLIENTS_PATH}">${t("Повторить загрузку", "Try again")}</a>`
            ), requestStartNs, false, { "Cache-Control": "no-store", "Retry-After": "30" });
            return;
          }
          if (requestContext.route !== ADMIN_ORDERS_PATH || !error.orderListUnavailable) throw error;
          writeHtmlWithTiming(res, 503, adminSharedRenderers.renderAdminLayout(
            t("Заказы временно недоступны", "Orders temporarily unavailable"),
            `<div class="admin-alert admin-alert-error">${t("Не удалось загрузить полный список заказов. Данные не изменены. Попробуйте обновить страницу позже.", "Could not load the full order list. No data changed. Try refreshing later.")}</div><a class="admin-link-button" href="${ADMIN_ORDERS_PATH}">${t("Повторить загрузку", "Try again")}</a>`
          ), requestStartNs, false, { "Cache-Control": "no-store", "Retry-After": "30" });
          return;
        }
        writeHtmlWithTiming(
          res,
          200,
          pageHtml,
          requestStartNs,
          requestContext.cacheHit,
          buildAdminSessionRefreshHeaders(req, adminState)
        );
        return;
      }
      redirectUnauthorizedAdminAccess(
        req,
        res,
        requestStartNs,
        requestContext,
        currentUserAccess,
        challenge
      );
      return;
    }

    if (
      await handleAuthRoute({
        req,
        res,
        requestStartNs,
        requestContext,
        config,
        session,
        challenge,
        fingerprint,
        portalState,
        currentUserAccess,
        usersStore,
      })
    ) {
      return;
    }
  }

  return function handleAdminRequestWithReads(req, res, start, requestContext, logger, ...runtime) {
    const eligible = ["GET", "HEAD"].includes(req.method) &&
      (ADMIN_APP_ROUTES.has(requestContext.route) ||
        ["/admin/audit", "/admin/trash", "/admin/profitability", "/admin/profitability/api"].includes(requestContext.route));
    const work = () => runWithAdminLanguage("ru", () => handleAdminRequest(req, res, start, requestContext, logger, ...runtime));
    return eligible ? runAdminReadContext({ res, logger, route: requestContext.route }, work) : work();
  };
}

module.exports = {
  createAdminRequestHandler,
};
