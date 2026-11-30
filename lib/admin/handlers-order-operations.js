"use strict";

const { canUpdateOrderOperations, validateOperationalRequest, ORDER_OPERATIONS_PERMISSION } = require("./order-operation-permissions");
const { createAdminDomainHelpers } = require("./domain");
const { getEntryOrderState } = require("../admin-order-state");
const { getAuditMetadata } = require("../admin-audit");
const { invalidateAdminReads } = require("./read-context");
const { persistLimitedOrderOperations } = require("./order-operations-store");
const { createAdminOrdersRecurringHelpers } = require("./handlers-orders-recurring");
const { createAdminDomainFormatters } = require("./domain-formatters");
const normalizeString = (value, max = 500) => String(value || "").trim().slice(0, max);
const domain = createAdminDomainHelpers({ normalizeString });
const {normalizeAdminOrderDateInput} = createAdminDomainFormatters({normalizeString});
const recurring = createAdminOrdersRecurringHelpers({...domain,normalizeString,getEntryOrderState,normalizeAdminOrderDateInput});

function createOrderOperationsHandler(deps, handleOrderUpdateAction) {
  return async function handle(context, body, isJson) {
    const { req, res, currentUserAccess: access, quoteOpsLedger: ledger, profitabilityStore, requestStartNs, requestContext } = context;
    const json = (status, data) => { res.setHeader("Cache-Control", "no-store"); deps.writeJsonWithTiming(res, status, data, requestStartNs, false); };
    try {
      if (!canUpdateOrderOperations(access) || (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) {
        throw Object.assign(new Error("Доступ запрещён."), { status: 403 });
      }
      validateOperationalRequest(body);
      const currentEntry = await ledger.getEntry(body.entryId, { allowMemoryFallback: false });
      if (!currentEntry || !domain.isOrderCreatedEntry(currentEntry) || currentEntry.payloadForRetry?.orderTrash) {
        throw Object.assign(new Error("Заказ не найден."), { status: 404 });
      }
      if (["completed", "canceled"].includes(domain.getOrderStatus(currentEntry))) {
        throw Object.assign(new Error("Закрытый заказ недоступен для изменения."), { status: 403 });
      }
      if (currentEntry.updatedAt !== body.expectedUpdatedAt) throw Object.assign(new Error("Заказ уже изменился. Обновите карточку."), { status: 409 });
      const returnTo = deps.buildOrdersReturnPath(body.returnTo || "/admin/orders");
      if (body.action === "update-order-comment") {
        const targets = body.commentEditScope === "future"
          ? await recurring.selectRecurringOrderSeriesFutureCommentEntries({quoteOpsLedger:ledger,sourceEntry:currentEntry})
          : [currentEntry];
        if (!targets.some(entry=>entry.id===currentEntry.id)) throw Object.assign(new Error("Заказ больше не доступен. Обновите карточку."),{status:409});
        const plan = {sourceId:currentEntry.id,scope:body.commentEditScope,comment:body.quoteAdditionalDetails.trim(),
          ...(body.commentEditScope==="future" ? {fromDate:normalizeAdminOrderDateInput(getEntryOrderState(currentEntry).recurringOccurrenceDate || getEntryOrderState(currentEntry).selectedDate || currentEntry.selectedDate)} : {}),
          changes:targets.map(entry=>({id:entry.id,expectedUpdatedAt:entry.id===currentEntry.id ? body.expectedUpdatedAt : entry.updatedAt}))};
        const saved = await ledger.updateOrderComments(plan);
        invalidateAdminReads();
        if (isJson || deps.isAjaxMutationRequest(req) || String(req.headers.accept || "").includes("application/json")) {
          json(200,{ok:true,entryId:body.entryId,updatedCount:saved.length,message:"Комментарий сохранён.",
            orderUpdatedAt:saved.find(entry=>entry.id===body.entryId)?.updatedAt});
        } else deps.redirectWithTiming(res,303,deps.buildOrdersRedirect(returnTo,"order-saved",{order:body.entryId}),requestStartNs,false);
        return;
      }
      if (["mark-order-paid-cash","mark-order-paid"].includes(body.action)) {
        if (!profitabilityStore?.saveFullPayment) throw new Error("Payment storage unavailable");
        const paymentMethod = body.action === "mark-order-paid-cash" ? "cash" : body.paymentMethod;
        const old = await profitabilityStore.get(body.entryId);
        const { actor, ...metadata } = getAuditMetadata();
        const paidAt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
        const result = await profitabilityStore.saveFullPayment(currentEntry, old.version, { ...actor, permission: ORDER_OPERATIONS_PERMISSION }, paidAt, ledger, metadata, paymentMethod);
        invalidateAdminReads();
        if (isJson || String(req.headers.accept || "").includes("application/json")) {
          json(200, { ok: true, entryId: body.entryId, paidCents: result.data.paidCents, paymentMethod: result.data.paymentMethod, orderUpdatedAt: result.orderUpdatedAt });
        } else deps.redirectWithTiming(res, 303, deps.buildOrdersRedirect(returnTo, "order-saved", { order: body.entryId }), requestStartNs, false);
        return;
      }
      let staffIds;
      if (body.assignedStaff !== undefined) {
        const names = Array.isArray(body.assignedStaff) ? body.assignedStaff : [body.assignedStaff];
        const resolved = await deps.resolveAssignableStaffIdsByNames(context.staffStore, context.usersStore, names);
        const activeIds = new Set((resolved.snapshot?.staff || []).filter(person => person.status !== "inactive").map(person => person.id));
        if (resolved.staffIds.length !== names.length || resolved.staffIds.some(id => !activeIds.has(id))) {
          throw Object.assign(new Error("Выберите действующих сотрудников из списка."), { status: 400 });
        }
        staffIds = resolved.staffIds;
      }
      await handleOrderUpdateAction({ ...context, action: "update-order", formBody: body, entryId: body.entryId, returnTo,
        currentEntry, limitedOrderOperations: true, ajaxRequest: isJson || deps.isAjaxMutationRequest(req),
        persistLimitedOrderOperations: updates => {
          const { actor, ...auditContext } = getAuditMetadata();
          return persistLimitedOrderOperations({ entry: currentEntry, updates, staffIds, staffStore: context.staffStore, ledger,
            actor: { ...actor, permission: ORDER_OPERATIONS_PERMISSION }, auditContext });
        } });
    } catch (error) {
      const status = error.status || (["23505","40001","40P01"].includes(error.code) ? 409 : 503);
      json(status, { ok: false, message: error.status ? error.message : "Не удалось сохранить изменения. Обновите карточку и повторите попытку." });
    }
  };
}

module.exports = { createOrderOperationsHandler };
