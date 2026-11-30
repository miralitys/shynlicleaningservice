"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {execFile,spawnSync}=require("node:child_process"),{promisify}=require("node:util"),exec=promisify(execFile);
const literal=v=>`'${JSON.stringify(v).replaceAll("'","''")}'::jsonb`;
test("comment RPC changes text only, journals each row and rolls back every row on conflicts or journal failure",{timeout:30000},async t=>{
  if(spawnSync("initdb",["--version"]).status!==0){t.skip("Local PostgreSQL unavailable");return;}
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"shynli-comments-pg-")),data=path.join(root,"db");let started=false;
  const args=["-X","-q","-A","-t","-v","ON_ERROR_STOP=1","-h",root,"-p","55476","-U",os.userInfo().username,"-d","postgres"];
  const sql=async s=>(await exec("psql",[...args,"-c",s])).stdout.trim();
  const migration=file=>exec("psql",[...args,"-f",path.join(__dirname,"../supabase",file)]);
  const ids=["00000000-0000-4000-8000-000000000001","00000000-0000-4000-8000-000000000002"];
  try{
    await exec("initdb",["-D",data,"-A","trust","--no-locale"]);await exec("pg_ctl",["-D",data,"-l",path.join(root,"pg.log"),"-o",`-F -k ${root} -p 55476 -c listen_addresses=''`,"-w","start"]);started=true;
    await sql("create role anon;create role authenticated;create role service_role bypassrls;");
    for(const file of ["quote_ops_schema.sql","admin_audit_schema.sql","recurring_order_insert.sql","quote_ops_storage_safety.sql"])await migration(file);
    for(const [i,id] of ids.entries()){
      const state={isCreated:true,status:"scheduled",assignedStaff:"A",frequency:"biweekly",recurringSeriesId:"qa",recurringOccurrenceDate:`2099-12-${i?"15":"01"}`,
        recurringAdditionalDetails:"Old recurring",payroll:{items:[{status:"paid",amountCents:15000}]},paymentStatus:"paid",paymentMethod:"zelle"};
      await sql(`insert into quote_ops_entries(id,status,total_price,selected_date,selected_time,payload_for_retry) values('${id}','success',374,'2099-12-${i?"15":"01"}','09:00',${literal({orderState:state,adminOrder:state,calculatorData:{additionalDetails:"Old",rooms:3},adminSms:{history:["Keep"]}})});`);
    }
    const read=async()=>JSON.parse(await sql("select jsonb_agg(to_jsonb(q) order by id) from quote_ops_entries q"));
    const before=await read();await migration("order_comments.sql");await migration("order_comments.sql");assert.deepEqual(await read(),before);
    const makePlan=(scope="future")=>({sourceId:ids[0],scope,comment:"Park at rear. Call on arrival.",...(scope==="future"?{fromDate:"2099-12-01"}:{}),changes:before.slice(0,scope==="single"?1:2).map(e=>({id:e.id,expectedUpdatedAt:e.updated_at}))});
    const actor={id:"eva",email:"eva@shynli.local",role:"viewer"};
    const call=(plan,as=actor)=>sql(`set role service_role;select update_order_comments(${literal(plan)},${literal({requestId:"qa-comments",actor:as,route:"/admin/orders"})});`);
    await assert.rejects(call({...makePlan(),totalPrice:1}));
    const stale=makePlan();stale.changes[1].expectedUpdatedAt="2000-01-01";await assert.rejects(call(stale));assert.deepEqual(await read(),before);
    await assert.rejects(call(makePlan(),{id:"other",role:"viewer",email:"other@example.test"}));
    await sql("create function fail_audit() returns trigger language plpgsql as $$ begin raise exception 'Injected audit failure';end $$;create trigger fail_audit before insert on admin_audit_events for each row execute function fail_audit();");
    await assert.rejects(call(makePlan()));assert.deepEqual(await read(),before);await sql("drop trigger fail_audit on admin_audit_events;");
    await call(makePlan());const after=await read();
    for(let i=0;i<2;i++){
      const expected=structuredClone(before[i]);expected.updated_at=after[i].updated_at;expected.payload_for_retry.calculatorData.additionalDetails="Park at rear. Call on arrival.";
      for(const key of ["orderState","adminOrder"])expected.payload_for_retry[key].recurringAdditionalDetails="Park at rear. Call on arrival.";
      if(i===0)for(const key of ["orderState","adminOrder"]){
        const rule=after[i].payload_for_retry[key].recurringCommentRule;assert.equal(rule.fromDate,"2099-12-01");assert.equal(rule.text,"Park at rear. Call on arrival.");assert(Number.isFinite(Date.parse(rule.updatedAt)));
        expected.payload_for_retry[key].recurringCommentRule=rule;
      }
      assert.deepEqual(after[i],expected);
    }
    const events=JSON.parse(await sql("select jsonb_agg(to_jsonb(e)) from admin_audit_events e where request_id='qa-comments'"));assert.equal(events.length,2);
    for(const e of events){assert.equal(e.actor.id,"eva");assert(e.changes.some(c=>c.field==="quote.additionalDetails"&&c.old==="Old"&&c.new==="Park at rear. Call on arrival."));}
    const single={sourceId:ids[0],scope:"single",comment:"",changes:[{id:ids[0],expectedUpdatedAt:after[0].updated_at}]};await call(single);
    const cleared=await read();assert.equal(cleared[0].payload_for_retry.calculatorData.additionalDetails,"");assert.equal(cleared[0].payload_for_retry.orderState.recurringAdditionalDetails,"Park at rear. Call on arrival.");assert.deepEqual(cleared[1],after[1]);
    await migration("recurring_order_context.sql");
    await sql("grant select on quote_ops_entries to service_role;");
    const projected=JSON.parse(await sql(`set role service_role;select read_recurring_order_context(null,500,'qa','{}');`));
    assert.deepEqual(projected.rows.find(e=>e.id===ids[0]).payload_for_retry.orderState.recurringCommentRule,after[0].payload_for_retry.orderState.recurringCommentRule);
    // A generator prepared before the edit must still use the latest effective text.
    await migration("recurring_order_insert.sql");
    const proposed=structuredClone(cleared[0]);Object.assign(proposed,{id:"00000000-0000-4000-8000-000000000003",request_id:"qa-next-21000223",code:"RECURRING_ORDER_CREATED",selected_date:"2100-02-23"});
    for(const key of ["orderState","adminOrder"])Object.assign(proposed.payload_for_retry[key],{recurringOccurrenceDate:"2100-02-23",selectedDate:"2100-02-23",recurringAdditionalDetails:"STALE"});
    proposed.payload_for_retry.calculatorData.additionalDetails="STALE";
    const guard=JSON.parse(await sql(`select jsonb_build_object('entryId',id,'state',quote_ops_recurring_source_state(q),'schedule',quote_ops_recurring_schedule_guard('qa')) from quote_ops_entries q where id='${ids[0]}'`));
    const generated=JSON.parse(await sql(`set role service_role;select insert_recurring_quote_order(${literal(proposed)},${literal(guard)});`));
    assert.equal(generated.entry.payload_for_retry.calculatorData.additionalDetails,"Park at rear. Call on arrival.");
    assert.equal(generated.entry.payload_for_retry.orderState.recurringAdditionalDetails,"Park at rear. Call on arrival.");
    assert.equal(generated.entry.total_price,374);assert.equal(generated.entry.selected_date,"2100-02-23");
    const withNewVisit=await read();
    const incomplete={...makePlan(),changes:withNewVisit.filter(e=>ids.includes(e.id)).map(e=>({id:e.id,expectedUpdatedAt:e.updated_at}))};
    await assert.rejects(call(incomplete));assert.deepEqual(await read(),withNewVisit);
    for(const role of ["anon","authenticated"])await assert.rejects(sql(`set role ${role};select update_order_comments('{}','{}');`));
    await assert.rejects(call(makePlan()));
  }finally{if(started)await exec("pg_ctl",["-D",data,"-m","immediate","-w","stop"]);await fs.rm(root,{recursive:true,force:true});}
});
