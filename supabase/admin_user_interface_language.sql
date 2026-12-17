-- For custom Supabase table names, set these parameters in the same SQL session:
-- set shynli.admin_users_table = 'your_admin_users_table';
-- set shynli.quote_ops_table = 'your_quote_ops_table';
do $$
declare
  users_table text := coalesce(nullif(current_setting('shynli.admin_users_table', true), ''), 'admin_users');
  ledger_table text := coalesce(nullif(current_setting('shynli.quote_ops_table', true), ''), 'quote_ops_entries');
begin
  execute format('alter table if exists public.%I add column if not exists interface_language text
    check (interface_language in (''ru'', ''en''))', users_table);
  execute format('alter table if exists public.%I add column if not exists interface_language text
    check (interface_language is null or (kind = ''admin_user_account'' and interface_language in (''ru'', ''en'')))', ledger_table);
end;
$$;
