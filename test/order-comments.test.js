"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { createQuoteOpsStore } = require("../lib/quote-ops/store");
const { createAdminDomainHelpers } = require("../lib/admin/domain");
const { getEntryOrderState } = require("../lib/admin-order-state");
const { createAdminOrdersRecurringHelpers } = require("../lib/admin/handlers-orders-recurring");
const { validateOperationalRequest } = require("../lib/admin/order-operation-permissions");
const { createAuditedQuoteOpsLedger, runAuditContext } = require("../lib/admin-audit");
const text = (value, max = 500) => String(value || "").trim().slice(0, max);
const domain = createAdminDomainHelpers({normalizeString:text});
const helpers = createAdminOrdersRecurringHelpers({...domain, normalizeString:text, getEntryOrderState});

async function fixture() {
  const ledger = createQuoteOpsStore({...domain, normalizeString:text, env:{}, QUOTE_OPS_LEDGER_LIMIT:100});
  const entries = [];
  for (const [index, date, status, series] of [[0,"2099-12-01","completed","a"],[1,"2099-12-15","scheduled","a"],
    [2,"2099-12-29","scheduled","a"],[3,"2100-01-12","canceled","a"],[4,"2100-01-26","rescheduled","a"],[5,"2100-02-09","scheduled","b"]]) {
    const entry = await ledger.recordSubmission({ok:true,requestId:`${series}-next-${date.replaceAll("-","")}`,customerName:"TEST Comments",customerPhone:"2025550142",
      fullAddress:"123 TEST ONLY St",totalPrice:374,selectedDate:date,selectedTime:"09:00",payloadForRetry:{calculatorData:{additionalDetails:"Old comment",rooms:3,services:["doors"]}}});
    await ledger.updateOrderEntry(entry.id,{createOrder:true,orderStatus:status,frequency:"biweekly",assignedStaff:"Cleaner A",paymentStatus:"paid",paymentMethod:"zelle",
      serviceDurationMinutes:285,recurringSeriesId:series,recurringOccurrenceDate:date,recurringOccurrenceIndex:index,recurringAdditionalDetails:"Old recurring",
      payroll:{items:[{staffId:"a",status:"paid",amountCents:15000,paidAt:"2026-11-20"}]}});
    entries.push(structuredClone(await ledger.getEntry(entry.id)));
  }
  return {ledger,entries,source:entries[1]};
}
function plan(source, targets, scope="single", comment="Park at the rear. Call on arrival.") {
  return {sourceId:source.id,scope,comment,...(scope==="future"?{fromDate:getEntryOrderState(source).recurringOccurrenceDate||source.selectedDate}:{}),changes:targets.map(e=>({id:e.id,expectedUpdatedAt:e.updatedAt}))};
}
function withoutComment(entry) {
  const copy=structuredClone(entry);delete copy.updatedAt;delete copy.payloadForRetry.calculatorData.additionalDetails;
  for(const field of ["orderState","adminOrder"]) delete copy.payloadForRetry[field].recurringAdditionalDetails;
  for(const field of ["orderState","adminOrder"]) delete copy.payloadForRetry[field].recurringCommentRule;
  return copy;
}

test("Eva's comment action rejects every non-comment field and requires an explicit valid scope",()=>{
  const body={action:"update-order-comment",entryId:"test",expectedUpdatedAt:"2026-11-30T12:00:00Z",quoteAdditionalDetails:"Rear entrance",commentEditScope:"single"};
  assert.doesNotThrow(()=>validateOperationalRequest(body));
  for(const scope of [undefined,"","all",["future"]])assert.throws(()=>validateOperationalRequest({...body,commentEditScope:scope}));
  for(const [key,value] of Object.entries({totalPrice:"1",selectedDate:"2099-01-01",assignedStaff:["Other"],orderStatus:"completed",paymentMethod:"cash",payroll:{},recurringEditScope:"future",changes:[]}))
    assert.throws(()=>validateOperationalRequest({...body,[key]:value}),e=>e.status===403,key);
  for(const value of [[],{},null,"x".repeat(4001)])assert.throws(()=>validateOperationalRequest({...body,quoteAdditionalDetails:value}));
  assert.doesNotThrow(()=>validateOperationalRequest({...body,quoteAdditionalDetails:"",commentEditScope:"future"}));
});

test("single comment changes no dates, state, team, money, payroll, history or recurring template",async()=>{
  const {ledger,entries,source}=await fixture();const saved=await ledger.updateOrderComments(plan(source,[source]));assert.equal(saved.length,1);
  for(const before of entries){const after=await ledger.getEntry(before.id);if(before.id!==source.id)assert.deepEqual(after,before);else{
    assert.deepEqual(withoutComment(after),withoutComment(before));assert.equal(getEntryOrderState(after).recurringAdditionalDetails,"Old recurring");
    assert.equal(after.payloadForRetry.calculatorData.additionalDetails,"Park at the rear. Call on arrival.");}}
});

test("future comments select only open subsequent members of the same branch and keep old members unchanged",async()=>{
  const {ledger,entries,source}=await fixture();
  const targets=await helpers.selectRecurringOrderSeriesFutureCommentEntries({quoteOpsLedger:ledger,sourceEntry:source});
  assert.deepEqual(targets.map(e=>e.id).sort(),[entries[1].id,entries[2].id].sort());
  const saved=await ledger.updateOrderComments(plan(source,targets,"future","New instructions"));assert.equal(saved.length,2);
  for(const before of entries){const after=await ledger.getEntry(before.id);if(!targets.some(e=>e.id===before.id))assert.deepEqual(after,before);else{
    assert.deepEqual(withoutComment(after),withoutComment(before));assert.equal(getEntryOrderState(after).recurringAdditionalDetails,"New instructions");}}
  const next=domain.buildRecurringOrderSubmission(saved.find(e=>e.id===entries[2].id));
  assert.equal(next.payloadForRetry.calculatorData.additionalDetails,"New instructions");
});

test("a stale future row aborts the entire comment batch",async t=>{
  t.mock.timers.enable({apis:["Date"],now:new Date("2026-11-30T12:00:00Z")});
  const {ledger,entries,source}=await fixture();const pending=plan(source,[source,entries[2]],"future");
  t.mock.timers.tick(10);
  await ledger.updateOrderEntry(entries[2].id,{totalPrice:"400"});const before=structuredClone(await ledger.listAllEntries());
  await assert.rejects(ledger.updateOrderComments(pending),e=>e.status===409);assert.deepEqual(await ledger.listAllEntries(),before);
});

test("an explicit new branch wins over a legacy parent link",async()=>{
  const {ledger,entries}=await fixture();
  await ledger.updateOrderEntry(entries[1].id,{recurringSeriesId:"b",recurringSourceEntryId:entries[0].id});
  const source=await ledger.getEntry(entries[1].id);
  const targets=await helpers.selectRecurringOrderSeriesFutureCommentEntries({quoteOpsLedger:ledger,sourceEntry:source});
  assert.deepEqual(targets.map(e=>e.id).sort(),[source.id,entries[5].id].sort());
});

test("a legacy grandchild stays inside the nearest explicit branch",async()=>{
  const {ledger,entries}=await fixture();
  await ledger.updateOrderEntry(entries[1].id,{recurringSeriesId:"b",recurringSourceEntryId:entries[0].id});
  await ledger.updateOrderEntry(entries[2].id,{recurringSeriesId:"",recurringSourceEntryId:entries[1].id});
  await ledger.updateOrderEntry(entries[3].id,{orderStatus:"scheduled"});
  const source=await ledger.getEntry(entries[2].id);
  const targets=await helpers.selectRecurringOrderSeriesFutureCommentEntries({quoteOpsLedger:ledger,sourceEntry:source});
  assert.deepEqual(targets.map(e=>e.id).sort(),[source.id,entries[5].id].sort());
});

test("maintenance from an older root uses the effective future comment for new visits",async()=>{
  const {ledger,entries,source}=await fixture();
  await ledger.updateOrderComments(plan(source,[source,entries[2]],"future","New effective instructions"));
  const generated=await helpers.ensureRecurringOrderSeries({quoteOpsLedger:ledger,sourceEntry:await ledger.getEntry(entries[0].id),horizonMonths:3});
  assert(generated.length>0);
  for(const entry of generated.filter(e=>e.selectedDate>=source.selectedDate)) assert.equal(entry.payloadForRetry.calculatorData.additionalDetails,"New effective instructions",entry.selectedDate);
});

test("local journal completion failure prevents every comment write",async()=>{
  const {ledger,entries,source}=await fixture();const before=structuredClone(await ledger.listAllEntries());
  const audited=createAuditedQuoteOpsLedger(ledger,{async begin(e){return {id:e.entry_id,...e};},async finish(){throw Error("Journal unavailable");}});
  await assert.rejects(runAuditContext({method:"POST",route:"/admin/orders",actor:{id:"eva",role:"viewer"}},()=>audited.updateOrderComments(plan(source,[source,entries[2]],"future"))),/Journal unavailable/);
  assert.deepEqual(await ledger.listAllEntries(),before);
});

test("a newer future edit supersedes a later-dated older rule even at the same clock tick",async t=>{
  t.mock.timers.enable({apis:["Date"],now:new Date("2026-11-30T12:00:00Z")});
  const {ledger,entries,source}=await fixture();
  await ledger.updateOrderComments(plan(entries[2],[entries[2]],"future","Later date, older edit"));
  const firstRule=getEntryOrderState(await ledger.getEntry(entries[2].id)).recurringCommentRule;
  await ledger.updateOrderComments(plan(source,[source],"future","New edit from earlier date"));
  const secondRule=getEntryOrderState(await ledger.getEntry(source.id)).recurringCommentRule;
  assert(Date.parse(secondRule.updatedAt)>Date.parse(firstRule.updatedAt));
  const generated=await helpers.ensureRecurringOrderSeries({quoteOpsLedger:ledger,sourceEntry:await ledger.getEntry(entries[0].id),horizonMonths:3});
  assert(generated.length>0);for(const e of generated.filter(e=>e.selectedDate>=source.selectedDate))assert.equal(e.payloadForRetry.calculatorData.additionalDetails,"New edit from earlier date");
});

test("all saved comment text and recurring template changes are journaled under Eva",async()=>{
  const {ledger,entries,source}=await fixture();const events=[];
  const audited=createAuditedQuoteOpsLedger(ledger,{async begin(e){const saved={id:String(events.length),...e};events.push(saved);return saved;},async finish(e,result){Object.assign(e,result);}});
  await runAuditContext({method:"POST",route:"/admin/orders",actor:{id:"eva",role:"viewer"}},()=>audited.updateOrderComments(plan(source,[source,entries[2]],"future")));
  assert.equal(events.length,2);for(const event of events){assert.equal(event.actor.id,"eva");assert.equal(event.status,"succeeded");
    const change=event.changes.find(c=>c.field==="quote.additionalDetails");assert.equal(change.old,"Old comment");assert.equal(change.new,"Park at the rear. Call on arrival.");
    assert(event.changes.some(c=>c.field==="recurringAdditionalDetails"));}
});

test("a later manager future-comment edit supersedes Eva's earlier effective rule",async()=>{
  const {ledger,entries,source}=await fixture();
  await ledger.updateOrderComments(plan(source,[source,entries[2]],"future","Eva instructions"));
  await helpers.updateRecurringOrderSeriesFutureComment({quoteOpsLedger:ledger,sourceEntry:await ledger.getEntry(source.id),additionalDetails:"Manager instructions"});
  const generated=await helpers.ensureRecurringOrderSeries({quoteOpsLedger:ledger,sourceEntry:await ledger.getEntry(entries[0].id),horizonMonths:3});
  assert(generated.length>0);for(const e of generated.filter(e=>e.selectedDate>=source.selectedDate))assert.equal(e.payloadForRetry.calculatorData.additionalDetails,"Manager instructions");
});
