begin;

-- Target IDs are derived by the server's existing series identity rules, never by the form.
-- This RPC cannot write prices, schedules, teams, payroll or recurrence identity.
create or replace function public.update_order_comments(p_plan jsonb, p_audit_context jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  entry public.quote_ops_entries;
  source_entry public.quote_ops_entries;
  change jsonb;
  payload jsonb;
  source_state jsonb;
  state jsonb;
  actor jsonb := p_audit_context->'actor';
  comment_text text := p_plan->>'comment';
  scope text := p_plan->>'scope';
  changed_fields jsonb;
  before_comment jsonb;
  before_recurring jsonb;
  before_rule jsonb;
  comment_rule jsonb;
  result jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_plan) is distinct from 'object' or
      (p_plan-array['sourceId','scope','comment','changes','fromDate']) <> '{}'::jsonb or
      jsonb_typeof(p_plan->'comment') is distinct from 'string' or length(comment_text)>4000 or
      scope is null or scope not in ('single','future') or
      (scope='future' and (coalesce(p_plan->>'fromDate','') !~ '^\d{4}-\d{2}-\d{2}$')) or
      jsonb_typeof(p_plan->'changes') is distinct from 'array' then raise exception 'Invalid comment plan'; end if;
  if coalesce(actor->>'id','')='' or not(coalesce(actor->>'role','') in ('admin','manager') or
      (lower(coalesce(actor->>'email',''))='eva@shynli.local' and actor->>'role'='viewer')) then
    raise exception 'Comment permission required';
  end if;
  if jsonb_array_length(p_plan->'changes')=0 or
      (scope='single' and jsonb_array_length(p_plan->'changes')<>1) or
      not exists(select 1 from jsonb_array_elements(p_plan->'changes') c where c->>'id'=p_plan->>'sourceId') or
      (select count(distinct c->>'id') from jsonb_array_elements(p_plan->'changes') c)<>jsonb_array_length(p_plan->'changes') then
    raise exception 'Invalid comment targets';
  end if;
  select * into source_entry from public.quote_ops_entries where id::text=p_plan->>'sourceId';
  if scope='future' then
    perform pg_advisory_xact_lock(hashtextextended('shynli:recurring-order:'||public.quote_ops_recurring_series_id(source_entry),0));
  end if;
  -- Stable lock ordering, followed by validation of every row before any update.
  perform 1 from public.quote_ops_entries q where q.id::text in
    (select c->>'id' from jsonb_array_elements(p_plan->'changes') c) order by q.id for update;
  select * into source_entry from public.quote_ops_entries where id::text=p_plan->>'sourceId';
  source_state:=public.quote_ops_order_state(source_entry.payload_for_retry);
  if scope='future' and nullif(source_state->>'recurringSeriesId','') is not null and exists(
    select 1 from public.quote_ops_entries q cross join lateral(select public.quote_ops_order_state(q.payload_for_retry) s) v
    where s->>'recurringSeriesId'=source_state->>'recurringSeriesId' and not(q.payload_for_retry ? 'orderTrash') and
      coalesce(s->>'status','') not in ('completed','canceled','cancelled','rescheduled') and
      coalesce(nullif(s->>'recurringOccurrenceDate',''),nullif(s->>'selectedDate',''),q.selected_date)>=p_plan->>'fromDate' and
      not exists(select 1 from jsonb_array_elements(p_plan->'changes') c where c->>'id'=q.id::text)
  ) then raise exception using errcode='23505',message='Series changed; reload'; end if;
  for change in select value from jsonb_array_elements(p_plan->'changes') loop
    if jsonb_typeof(change) is distinct from 'object' or
        (change-array['id','expectedUpdatedAt'])<>'{}'::jsonb then raise exception 'Invalid comment target'; end if;
    select * into entry from public.quote_ops_entries where id::text=change->>'id';
    if not found or nullif(change->>'expectedUpdatedAt','') is null or
        entry.updated_at is distinct from (change->>'expectedUpdatedAt')::timestamptz then
      raise exception using errcode='23505',message='Order changed; reload';
    end if;
    state:=public.quote_ops_order_state(entry.payload_for_retry);
    if state='{}'::jsonb or coalesce(entry.kind,'') like 'admin_%' or entry.payload_for_retry ? 'orderTrash' or
        state->>'status' in ('completed','canceled','cancelled') then raise exception 'An open visit is required'; end if;
    if scope='future' and entry.id<>source_entry.id and
        nullif(source_state->>'recurringSeriesId','') is not null and nullif(state->>'recurringSeriesId','') is not null and
        state->>'recurringSeriesId'<>source_state->>'recurringSeriesId' then raise exception 'Different recurring branch'; end if;
    if jsonb_typeof(coalesce(entry.payload_for_retry->'calculatorData','{}'::jsonb))<>'object' then raise exception 'Invalid calculator data'; end if;
  end loop;
  perform set_config('shynli.audit_context',coalesce(p_audit_context,'{}'::jsonb)::text,true);
  comment_rule:=jsonb_build_object('fromDate',p_plan->>'fromDate','text',comment_text,'updatedAt',clock_timestamp());
  for change in select value from jsonb_array_elements(p_plan->'changes') loop
    select * into entry from public.quote_ops_entries where id::text=change->>'id';
    payload:=entry.payload_for_retry;
    before_comment:=payload#>'{calculatorData,additionalDetails}';
    before_recurring:=public.quote_ops_order_state(payload)->'recurringAdditionalDetails';
    before_rule:=public.quote_ops_order_state(payload)->'recurringCommentRule';
    payload:=jsonb_set(payload,'{calculatorData}',coalesce(payload->'calculatorData','{}'::jsonb)||jsonb_build_object('additionalDetails',comment_text));
    if scope='future' then
      if jsonb_typeof(payload->'orderState')='object' then payload:=jsonb_set(payload,'{orderState,recurringAdditionalDetails}',to_jsonb(comment_text)); end if;
      if jsonb_typeof(payload->'adminOrder')='object' then payload:=jsonb_set(payload,'{adminOrder,recurringAdditionalDetails}',to_jsonb(comment_text)); end if;
      if entry.id=source_entry.id then
        if jsonb_typeof(payload->'orderState')='object' then payload:=jsonb_set(payload,'{orderState,recurringCommentRule}',comment_rule); end if;
        if jsonb_typeof(payload->'adminOrder')='object' then payload:=jsonb_set(payload,'{adminOrder,recurringCommentRule}',comment_rule); end if;
      end if;
    end if;
    changed_fields:='[]'::jsonb;
    if before_comment is distinct from to_jsonb(comment_text) then
      changed_fields:=changed_fields||jsonb_build_array(jsonb_build_object('field','quote.additionalDetails','old',before_comment,'new',comment_text));
    end if;
    if scope='future' and before_recurring is distinct from to_jsonb(comment_text) then
      changed_fields:=changed_fields||jsonb_build_array(jsonb_build_object('field','recurringAdditionalDetails','old',before_recurring,'new',comment_text));
    end if;
    if scope='future' and entry.id=source_entry.id then
      changed_fields:=changed_fields||jsonb_build_array(jsonb_build_object('field','recurringCommentRule','old',before_rule,'new',comment_rule));
    end if;
    update public.quote_ops_entries set payload_for_retry=payload,updated_at=clock_timestamp() where id=entry.id;
    insert into public.admin_audit_events(id,completed_at,request_id,actor,entity_type,entity_id,entity_label,entry_id,action,status,route,before_data,after_data,changes)
      values(gen_random_uuid(),clock_timestamp(),coalesce(p_audit_context->>'requestId',''),actor,'order',entry.id::text,
        coalesce(entry.customer_name,''),entry.id::text,'update','succeeded','/admin/orders',
        jsonb_build_object('quote.additionalDetails',before_comment,'recurringAdditionalDetails',before_recurring,'recurringCommentRule',before_rule),
        jsonb_build_object('quote.additionalDetails',comment_text,'recurringAdditionalDetails',case when scope='future' then to_jsonb(comment_text) else before_recurring end,
          'recurringCommentRule',case when scope='future' and entry.id=source_entry.id then comment_rule else before_rule end),changed_fields);
    select * into entry from public.quote_ops_entries where id=entry.id;
    result:=result||jsonb_build_array(to_jsonb(entry));
  end loop;
  return result;
end;
$$;
revoke all on function public.update_order_comments(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.update_order_comments(jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
