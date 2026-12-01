"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createAdminSmsHelpers}=require("../lib/admin/handlers-sms-helpers");
const {createSupabaseQuoteOpsClient}=require("../lib/supabase-quote-ops");
const string=(v,max=500)=>String(v||"").trim().slice(0,max);
const signed=()=>({policyAccepted:true,status:"accepted",signedAt:"2026-05-28T16:00:00Z",acceptanceId:"original-policy",
  typedSignature:"TEST Original",certificateFile:{id:"original-pdf",relativePath:"certs/original.pdf"}});
function visit(id,policy){
  const state={isCreated:true,status:"scheduled",frequency:"biweekly",selectedDate:"2099-01-11",selectedTime:"09:00",
    assignedStaff:"TEST Cleaner",serviceDurationMinutes:285,paymentStatus:"paid",paymentMethod:"zelle",payroll:{items:[{amountCents:15000,status:"paid"}]},...(policy?{policyAcceptance:policy}:{})};
  return {id,requestId:id,customerName:"TEST Client",customerPhone:"+1 (630) 555-0199",customerEmail:"qa@example.test",totalPrice:374,
    selectedDate:state.selectedDate,selectedTime:state.selectedTime,fullAddress:"100 TEST ONLY St",payloadForRetry:{orderState:structuredClone(state),adminOrder:structuredClone(state),adminSms:{history:[{message:"Keep history"}]}}};
}
function delivery(){
  const calls={tokens:0,email:0,sms:0,writes:0};
  const helpers=createAdminSmsHelpers({normalizeString:string,accountInviteEmail:{getStatus:async()=>({configured:true}),sendOrderPolicyConfirmation:async()=>{calls.email++;}},
    orderPolicyAcceptance:{buildPendingAcceptance:async()=>{calls.tokens++;return {record:{policyAccepted:false,status:"pending"},emailPayload:{confirmUrl:"https://example.test/policy/test-only"}};},
      buildFailedSendRecord:r=>r,buildSentAcceptanceRecord:r=>r}});
  const client={isConfigured:()=>true,sendSmsMessage:async()=>{calls.sms++;return {ok:true};}};
  const write=async(_id,updates)=>{calls.writes++;const entry=visit("new");if(updates.policyAcceptance)entry.payloadForRetry.orderState.policyAcceptance=updates.policyAcceptance;return entry;};
  return {calls,helpers,client,write};
}
const automatic={respectClientAutomaticNotifications:true,sendFollowUpSms:true};

test("automatic delivery finds a May signature beyond the 1000 most recent orders through the complete narrow reader",async()=>{
  const original=visit("01007",signed()),target=visit("new"),before=structuredClone([original,target]),requests=[];
  const response=(rows,total)=>({ok:true,status:200,headers:{get:()=>`0-${rows.length-1}/${total}`},text:async()=>JSON.stringify(rows)});
  const db=createSupabaseQuoteOpsClient({env:{SUPABASE_URL:"https://example.supabase.co",SUPABASE_SERVICE_ROLE_KEY:"sb_secret_test"},fetch:async raw=>{
    const query=new URL(raw).searchParams;requests.push(query);
    if(query.get("or")){
      assert(!query.get("select").includes("*"));
      const offset=Number(query.get("id")?.slice(3)||0),length=Math.min(500,1007-offset);
      return response(Array.from({length},(_,i)=>({id:String(offset+i+1).padStart(5,"0"),customer_email:offset+i+1===1007?target.customerEmail:`other-${offset+i}@example.test`})),1007-offset);
    }
    if(query.get("id")==="eq.01007")return response([{id:original.id,customer_email:original.customerEmail,customer_phone:original.customerPhone,payload_for_retry:original.payloadForRetry}],1);
    return response(Array.from({length:1000},(_,i)=>({id:`recent-${i}`,payload_for_retry:{orderState:{isCreated:true}}})),1000);
  }});
  const {calls,helpers,client,write}=delivery();
  const result=await helpers.sendOrderPolicyAcceptanceInvite({listEntries:()=>db.fetchEntries(5000),listClientPolicyCandidates:()=>db.fetchClientPolicyCandidates(),getEntry:(id,options)=>{assert.deepEqual(options,{allowMemoryFallback:false});return db.fetchEntryById(id);},updateOrderEntry:write},target.id,target,{},client,automatic);
  assert.equal(result.emailState,"already-signed");assert.equal(requests.filter(q=>q.get("or")).length,3);
  assert.equal(requests.filter(q=>q.get("select")==="*"&&!q.get("id")).length,0,"No complete historical documents for this lookup");
  assert.deepEqual(calls,{tokens:0,email:0,sms:0,writes:0});assert.deepEqual([original,target],before);
});

test("automatic policy delivery recognizes normalized phone OR case-insensitive email across addresses without saving a signature",async()=>{
  for(const match of ["phone","email","secondary","policy-contact"]){
    const target=visit("new"),source=visit("old",signed());source.fullAddress="Different address";
    if(match!=="email")source.customerEmail="different@example.test";
    if(match==="email"){source.customerPhone="2025550142";source.customerEmail="QA@EXAMPLE.TEST";}
    if(match==="phone")source.customerPhone="6305550199";
    if(match==="secondary"){source.customerPhone="2025550142";source.payloadForRetry.adminClient={alternate_phone:"1 630 555 0199"};}
    if(match==="policy-contact"){source.customerPhone="2025550142";source.payloadForRetry.orderState.policyAcceptance.customerPhone="6305550199";}
    const {calls,helpers,client,write}=delivery(),before=structuredClone([source,target]);
    const summary=match==="policy-contact"?{id:source.id,policyPhones:["6305550199"]}:source;
    const result=await helpers.sendOrderPolicyAcceptanceInvite({listClientPolicyCandidates:async()=>[summary],getEntry:async()=>source,updateOrderEntry:write},target.id,target,{},client,automatic);
    assert.equal(result.emailState,"already-signed",match);assert.deepEqual(calls,{tokens:0,email:0,sms:0,writes:0},match);assert.deepEqual([source,target],before);
  }
});

test("unavailable or partial signature lookup never creates a token, sends email/SMS or blocks the already-saved order",async()=>{
  for(const failure of ["directory","source","invalid","missing-source","wrong-source-id"]){
    const target=visit("new"),{calls,helpers,client,write}=delivery();
    const result=await helpers.sendOrderPolicyAcceptanceInvite({listEntries:async()=>[],listClientPolicyCandidates:async()=>{if(failure==="directory")throw Error("Offline");return failure==="invalid"?{}:[visit("old",signed())];},getEntry:async()=>{if(failure==="missing-source")return null;if(failure==="wrong-source-id")return visit("wrong-id",signed());throw Error("Source unavailable");},updateOrderEntry:write},target.id,target,{},client,automatic);
    assert.equal(result.emailState,"failed",failure);assert.equal(result.policyLookupUnavailable,true,failure);assert.deepEqual(calls,{tokens:0,email:0,sms:0,writes:0},failure);
  }
});

test("fresh source must still be signed, unrevoked and the same client; matching names and addresses are never proof",async()=>{
  for(const kind of ["unsigned","revoked","other-client"]){
    const target=visit("new"),summary=visit("old",signed()),source=visit("old",signed());
    if(kind==="unsigned")delete source.payloadForRetry.orderState.policyAcceptance;
    if(kind==="revoked")source.payloadForRetry.orderState.policyAcceptance.revokedAt="2026-10-01";
    if(kind==="other-client"){source.customerPhone="2025550142";source.customerEmail="other@example.test";}
    const {calls,helpers,client,write}=delivery();
    const result=await helpers.sendOrderPolicyAcceptanceInvite({listEntries:async()=>[],listClientPolicyCandidates:async()=>[summary],getEntry:async()=>source,updateOrderEntry:write},target.id,target,{},client,automatic);
    assert.notEqual(result.emailState,"already-signed",kind);assert.equal(calls.tokens,1,kind);assert.equal(calls.email,1,kind);
  }
});

test("legacy accepted records without a certificate still stop automatic sending",async()=>{
  const target=visit("new"),record=signed();delete record.certificateFile;const source=visit("old",record),{calls,helpers,client,write}=delivery();
  const result=await helpers.sendOrderPolicyAcceptanceInvite({listClientPolicyCandidates:async()=>[source],getEntry:async()=>source,updateOrderEntry:write},target.id,target,{},client,automatic);
  assert.equal(result.emailState,"already-signed");assert.deepEqual(calls,{tokens:0,email:0,sms:0,writes:0});
});

test("an order with no earlier signature keeps its ordinary policy delivery",async()=>{
  const target=visit("new"),{calls,helpers,client,write}=delivery();
  const result=await helpers.sendOrderPolicyAcceptanceInvite({listClientPolicyCandidates:async()=>[],listEntries:async()=>[],updateOrderEntry:write},target.id,target,{},client,automatic);
  assert.equal(result.emailState,"sent");assert.equal(calls.tokens,1);assert.equal(calls.email,1);assert.equal(calls.sms,2);
});
