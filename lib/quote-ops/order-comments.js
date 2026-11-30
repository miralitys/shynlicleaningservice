"use strict";
const {getEntryOrderState,hasEntryOrderState} = require("../admin-order-state");
const conflict = () => Object.assign(new Error("Заказ уже изменился. Обновите карточку и повторите сохранение."),{status:409});

function validateCommentPlan(entries, plan) {
  if (!plan || Object.keys(plan).some(k=>!["sourceId","scope","comment","changes","fromDate"].includes(k)) ||
    !["single","future"].includes(plan.scope) || typeof plan.comment!=="string" || plan.comment.length>4000 ||
    (plan.scope==="future" && (typeof plan.fromDate!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(plan.fromDate))) ||
    !Array.isArray(plan.changes) || !plan.changes.length ||
    new Set(plan.changes.map(c=>c.id)).size!==plan.changes.length ||
    !plan.changes.some(c=>c.id===plan.sourceId) || (plan.scope==="single" && plan.changes.length!==1)) throw conflict();
  const byId=new Map(entries.map(e=>[e.id,e]));
  for(const change of plan.changes){
    const entry=byId.get(change.id);
    if(Object.keys(change).some(k=>!["id","expectedUpdatedAt"].includes(k)) || !entry || !hasEntryOrderState(entry) ||
      entry.isRecurringContextSummary || entry.payloadForRetry?.orderTrash || !change.expectedUpdatedAt ||
      entry.updatedAt!==change.expectedUpdatedAt || ["completed","canceled","cancelled"].includes(getEntryOrderState(entry).status)) throw conflict();
  }
}

function applyCommentChange(entry, plan, timestamp) {
  const next=structuredClone(entry),payload=next.payloadForRetry;
  payload.calculatorData={...(payload.calculatorData||{}),additionalDetails:plan.comment};
  if(plan.scope==="future"){
    for(const key of ["orderState","adminOrder"]){
      if(payload[key] && typeof payload[key]==="object" && !Array.isArray(payload[key])) payload[key].recurringAdditionalDetails=plan.comment;
      if(entry.id===plan.sourceId && payload[key] && typeof payload[key]==="object" && !Array.isArray(payload[key])) {
        payload[key].recurringCommentRule={fromDate:plan.fromDate,text:plan.comment,updatedAt:timestamp};
      }
    }
  }
  next.updatedAt=timestamp;
  return next;
}
module.exports={validateCommentPlan,applyCommentChange};
