-- =====================================================================
-- Advocate Diary Pro — multi-advocate case diary
-- Roles: admin (owner of the service), advocate (a customer), clerk (works for one advocate)
-- Every case belongs to one advocate (owner_id). The database itself keeps
-- each advocate's data separate — not just the screens.
-- =====================================================================

-- ---------- 1. Accounts ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','advocate','clerk')),
  owner_id uuid references public.profiles(id) on delete cascade, -- advocate this account works for (self for advocate)
  email text not null default '',
  name text not null default '',
  firm_name text not null default '',
  phone text not null default '',
  active boolean not null default true,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_profiles_owner on public.profiles (owner_id);

-- Emails allowed to become admin (filled once by the service owner)
create table if not exists public.admin_emails (email text primary key);

-- Accounts about to be created by a server function (admin creates advocate / advocate sets clerk)
create table if not exists public.pending_accounts (
  email text primary key,
  role text not null check (role in ('advocate','clerk')),
  owner_id uuid,
  name text not null default '',
  firm_name text not null default '',
  phone text not null default '',
  must_change_password boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.admin_emails enable row level security;
alter table public.pending_accounts enable row level security;
-- admin_emails and pending_accounts: no policies = only server functions can touch them

-- Who is logged in? Returns 'admin' / 'advocate' / 'clerk', or NULL if not allowed (or switched off).
create or replace function public.my_role()
returns text
language sql stable security definer set search_path = public
as $$
  select case
    when p.role = 'admin' then 'admin'
    when o.active and p.active then p.role
    else null
  end
  from profiles p
  left join profiles o on o.id = p.owner_id
  where p.id = auth.uid()
$$;

-- Which advocate's diary does the logged-in user work in?
create or replace function public.my_owner()
returns uuid
language sql stable security definer set search_path = public
as $$ select owner_id from profiles where id = auth.uid() and role in ('advocate','clerk') $$;

-- Only allowed accounts can be created (no open sign-up).
create or replace function public.guard_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from pending_accounts where email = lower(new.email)) then return new; end if;
  if exists (select 1 from admin_emails where email = lower(new.email))
     and not exists (select 1 from profiles where role = 'admin') then return new; end if;
  raise exception 'Sign-up is closed. Ask the administrator for an account.';
end;
$$;

-- Fill in the profile right after the account is created
create or replace function public.make_profile()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare p pending_accounts;
begin
  select * into p from pending_accounts where email = lower(new.email);
  if found then
    insert into profiles (id, role, owner_id, email, name, firm_name, phone, must_change_password)
    values (new.id, p.role, case when p.role = 'advocate' then new.id else p.owner_id end,
            lower(new.email), p.name, p.firm_name, p.phone, p.must_change_password);
    delete from pending_accounts where email = p.email;
  elsif exists (select 1 from admin_emails where email = lower(new.email)) then
    insert into profiles (id, role, owner_id, email, name) values (new.id, 'admin', null, lower(new.email), 'Admin');
  end if;
  return new;
end;
$$;

drop trigger if exists guard_new_user on auth.users;
create trigger guard_new_user before insert on auth.users for each row execute function public.guard_new_user();
drop trigger if exists make_profile on auth.users;
create trigger make_profile after insert on auth.users for each row execute function public.make_profile();

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or (select public.my_role()) = 'admin' or owner_id = (select public.my_owner()));
-- No direct update/insert/delete: done through the functions below or server functions.

-- Advocate edits own name / firm / phone
create or replace function public.update_my_profile(p_name text, p_firm text, p_phone text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if public.my_role() not in ('advocate','admin') then raise exception 'Not allowed'; end if;
  update profiles set name = trim(p_name), firm_name = trim(p_firm), phone = trim(p_phone) where id = auth.uid();
end;
$$;

-- Called after the user changes their own password
create or replace function public.password_changed()
returns void
language sql security definer set search_path = public
as $$ update profiles set must_change_password = false where id = auth.uid() $$;

-- ---------- 2. Cases ----------
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.my_owner() references public.profiles(id) on delete cascade,
  office_id text not null default '',
  district text not null default '',
  case_type text not null default '',
  id_number text not null default '',
  appellant text not null default '',
  respondent text not null default '',
  vakil text not null default '',
  mobile_no text not null default '',
  next_date text not null default '',
  remarks text not null default '',
  status text not null default 'active' check (status in ('active','reserved','declared','missing')),
  date_history jsonb not null default '[]'::jsonb,
  reserved_date text,
  declared_date text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cases_owner on public.cases (owner_id) where deleted_at is null;
create index if not exists idx_cases_owner_date on public.cases (owner_id, next_date) where deleted_at is null;
create index if not exists idx_cases_deleted on public.cases (owner_id, deleted_at) where deleted_at is not null;

-- Clerk may only change dates and status. Nobody may move a case to another advocate.
create or replace function public.guard_case_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  new.updated_at := now();
  if new.owner_id is distinct from old.owner_id then raise exception 'Cannot move a case to another account'; end if;
  if current_setting('app.skip_audit', true) = 'on' then return new; end if;
  if public.my_role() = 'clerk' then
    if new.office_id  is distinct from old.office_id
    or new.district   is distinct from old.district
    or new.case_type  is distinct from old.case_type
    or new.id_number  is distinct from old.id_number
    or new.appellant  is distinct from old.appellant
    or new.respondent is distinct from old.respondent
    or new.vakil      is distinct from old.vakil
    or new.mobile_no  is distinct from old.mobile_no
    or new.remarks    is distinct from old.remarks
    or new.deleted_at is distinct from old.deleted_at then
      raise exception 'Clerk mode cannot change case details';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_case_update on public.cases;
create trigger guard_case_update before update on public.cases for each row execute function public.guard_case_update();

alter table public.cases enable row level security;
drop policy if exists cases_select on public.cases;
drop policy if exists cases_insert on public.cases;
drop policy if exists cases_update on public.cases;
drop policy if exists cases_delete on public.cases;
create policy cases_select on public.cases for select using (
  ((select public.my_role()) in ('advocate','clerk') and owner_id = (select public.my_owner()))
  or (select public.my_role()) = 'admin'
);
create policy cases_insert on public.cases for insert
  with check ((select public.my_role()) = 'advocate' and owner_id = (select public.my_owner()));
create policy cases_update on public.cases for update
  using ((select public.my_role()) in ('advocate','clerk') and owner_id = (select public.my_owner()))
  with check ((select public.my_role()) in ('advocate','clerk') and owner_id = (select public.my_owner()));
create policy cases_delete on public.cases for delete
  using ((select public.my_role()) = 'advocate' and owner_id = (select public.my_owner()) and deleted_at is not null);

-- ---------- 3. Change history (30 days, per advocate) ----------
create table if not exists public.case_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null,
  batch_id uuid not null,
  case_id uuid not null,
  action text not null,
  before_row jsonb,
  after_row jsonb,
  changed_by text,
  changed_at timestamptz not null default now()
);
create index if not exists idx_audit_owner on public.case_audit (owner_id, changed_at desc);
create index if not exists idx_audit_batch on public.case_audit (batch_id);
create index if not exists idx_audit_changed on public.case_audit (changed_at);

alter table public.case_audit enable row level security;
drop policy if exists audit_select on public.case_audit;
create policy audit_select on public.case_audit for select
  using ((select public.my_role()) = 'advocate' and owner_id = (select public.my_owner()));

create or replace function public.record_case_audit()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  b uuid := coalesce(nullif(current_setting('app.batch_id', true), '')::uuid, gen_random_uuid());
  who text := coalesce(auth.jwt() ->> 'email', 'system');
begin
  if current_setting('app.skip_audit', true) = 'on' then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    insert into case_audit (owner_id, batch_id, case_id, action, before_row, after_row, changed_by)
    values (old.owner_id, b, old.id, 'update', to_jsonb(old), to_jsonb(new), who);
  elsif tg_op = 'DELETE' then
    insert into case_audit (owner_id, batch_id, case_id, action, before_row, changed_by)
    values (old.owner_id, b, old.id, 'delete', to_jsonb(old), who);
  else
    insert into case_audit (owner_id, batch_id, case_id, action, after_row, changed_by)
    values (new.owner_id, b, new.id, 'insert', to_jsonb(new), who);
  end if;
  delete from case_audit where changed_at < now() - interval '30 days';
  return coalesce(new, old);
end;
$$;
drop trigger if exists cases_audit on public.cases;
create trigger cases_audit after insert or update or delete on public.cases
for each row execute function public.record_case_audit();

-- ---------- 4. Actions ----------
-- Undo the most recent action of THIS advocate (a bulk change counts as one action)
create or replace function public.undo_last()
returns text
language plpgsql security definer set search_path = public
as $$
declare b uuid; r record; n int := 0; me uuid := public.my_owner();
begin
  if public.my_role() is distinct from 'advocate' then raise exception 'Only advocate mode can undo'; end if;
  select batch_id into b from case_audit where owner_id = me order by changed_at desc, id desc limit 1;
  if b is null then return 'Nothing to undo'; end if;
  perform set_config('app.skip_audit', 'on', true);
  for r in select * from case_audit where batch_id = b and owner_id = me order by id desc loop
    if r.action in ('update', 'delete') then
      delete from cases where id = r.case_id and owner_id = me;
      insert into cases select * from jsonb_populate_record(null::cases, r.before_row);
    elsif r.action = 'insert' then
      delete from cases where id = r.case_id and owner_id = me;
    end if;
    n := n + 1;
  end loop;
  delete from case_audit where batch_id = b and owner_id = me;
  return format('Undone: %s case(s) restored', n);
end;
$$;

-- Apply many Data Cleanup changes together — ONE undoable action
create or replace function public.bulk_apply(p_changes jsonb)
returns int
language plpgsql security invoker set search_path = public
as $$
declare ch jsonb; n int := 0; k int;
begin
  if public.my_role() is distinct from 'advocate' then raise exception 'Only advocate mode can do bulk changes'; end if;
  perform set_config('app.batch_id', gen_random_uuid()::text, true);
  for ch in select * from jsonb_array_elements(p_changes) loop
    if ch->>'field' not in ('district', 'vakil') then raise exception 'Bad field'; end if;
    execute format('update cases set %I = $1 where id = any($2) and owner_id = $3', ch->>'field')
      using ch->>'value', array(select jsonb_array_elements_text(ch->'ids'))::uuid[], public.my_owner();
    get diagnostics k = row_count;
    n := n + k;
  end loop;
  return n;
end;
$$;

-- Import many cases at once. All chunks with the same p_batch = ONE undoable action.
create or replace function public.import_cases(p_rows jsonb, p_batch uuid default null)
returns int
language plpgsql security invoker set search_path = public
as $$
declare n int;
begin
  if public.my_role() is distinct from 'advocate' then raise exception 'Only advocate mode can import'; end if;
  perform set_config('app.batch_id', coalesce(p_batch, gen_random_uuid())::text, true);
  insert into cases (id, owner_id, office_id, district, case_type, id_number, appellant, respondent, vakil,
                     mobile_no, next_date, remarks, status, date_history, reserved_date, declared_date)
  select coalesce(nullif(r->>'id','')::uuid, gen_random_uuid()), public.my_owner(),
         left(coalesce(r->>'office_id',''), 200), left(coalesce(r->>'district',''), 200), left(coalesce(r->>'case_type',''), 200),
         left(coalesce(r->>'id_number',''), 200), left(coalesce(r->>'appellant',''), 500), left(coalesce(r->>'respondent',''), 500),
         left(coalesce(r->>'vakil',''), 200), left(coalesce(r->>'mobile_no',''), 100), left(coalesce(r->>'next_date',''), 20),
         left(coalesce(r->>'remarks',''), 2000),
         case when r->>'status' in ('active','reserved','declared','missing') then r->>'status' else 'active' end,
         case when jsonb_typeof(r->'date_history') = 'array' then r->'date_history' else '[]'::jsonb end,
         nullif(r->>'reserved_date',''), nullif(r->>'declared_date','')
  from jsonb_array_elements(p_rows) r
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Empty this advocate's Trash items older than 30 days
create or replace function public.purge_old_trash()
returns int
language plpgsql security definer set search_path = public
as $$
declare n int;
begin
  if public.my_role() is distinct from 'advocate' then return 0; end if;
  perform set_config('app.skip_audit', 'on', true);
  delete from cases where owner_id = public.my_owner() and deleted_at is not null and deleted_at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Admin: list of advocates with case counts
create or replace function public.admin_advocates()
returns table (id uuid, email text, name text, firm_name text, phone text, active boolean, created_at timestamptz,
               cases bigint, has_clerk boolean, ai_provider text, last_sign_in timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Only admin'; end if;
  return query
  select p.id, p.email, p.name, p.firm_name, p.phone, p.active, p.created_at,
         (select count(*) from cases c where c.owner_id = p.id and c.deleted_at is null),
         exists (select 1 from profiles k where k.owner_id = p.id and k.role = 'clerk'),
         (select s.provider from ai_settings s where s.owner_id = p.id),
         (select u.last_sign_in_at from auth.users u where u.id = p.id)
  from profiles p where p.role = 'advocate' order by p.created_at desc;
end;
$$;

-- ---------- 5. AI settings (each advocate's own key) ----------
create table if not exists public.ai_settings (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  provider text not null,
  model text not null,
  key_hint text not null default '',
  updated_at timestamptz not null default now()
);
-- The key itself, encrypted. No policies: only server functions can read it. Never sent to the browser.
create table if not exists public.ai_secrets (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  cipher text not null
);
alter table public.ai_settings enable row level security;
alter table public.ai_secrets enable row level security;
drop policy if exists ai_settings_select on public.ai_settings;
create policy ai_settings_select on public.ai_settings for select
  using ((select public.my_role()) in ('advocate','clerk') and owner_id = (select public.my_owner()));

-- ---------- 6. Who can call what ----------
revoke all on public.admin_emails, public.pending_accounts, public.ai_secrets from anon, authenticated;
revoke insert, update, delete on public.profiles, public.ai_settings, public.case_audit from anon, authenticated;
revoke all on public.profiles, public.cases, public.case_audit, public.ai_settings from anon;

revoke execute on function public.guard_new_user() from public, anon, authenticated;
revoke execute on function public.make_profile() from public, anon, authenticated;
revoke execute on function public.guard_case_update() from public, anon, authenticated;
revoke execute on function public.record_case_audit() from public, anon, authenticated;

revoke execute on function public.my_role() from public, anon;
revoke execute on function public.my_owner() from public, anon;
revoke execute on function public.update_my_profile(text, text, text) from public, anon;
revoke execute on function public.password_changed() from public, anon;
revoke execute on function public.undo_last() from public, anon;
revoke execute on function public.bulk_apply(jsonb) from public, anon;
revoke execute on function public.import_cases(jsonb, uuid) from public, anon;
revoke execute on function public.purge_old_trash() from public, anon;
revoke execute on function public.admin_advocates() from public, anon;

grant execute on function public.my_role() to authenticated;
grant execute on function public.my_owner() to authenticated;
grant execute on function public.update_my_profile(text, text, text) to authenticated;
grant execute on function public.password_changed() to authenticated;
grant execute on function public.undo_last() to authenticated;
grant execute on function public.bulk_apply(jsonb) to authenticated;
grant execute on function public.import_cases(jsonb, uuid) to authenticated;
grant execute on function public.purge_old_trash() to authenticated;
grant execute on function public.admin_advocates() to authenticated;

-- ---------- 7. Plans (added) ----------
-- normal: diary, clerk, Excel import.  pro: + Ask AI + AI Data Cleanup (checked in the server functions too)
-- alter table public.profiles add column plan text not null default 'normal' check (plan in ('normal','pro'));
-- alter table public.pending_accounts add column plan text not null default 'normal' check (plan in ('normal','pro'));
-- my_plan(): plan of the advocate the logged-in user works for. make_profile() copies plan; admin_advocates() returns plan.

-- ---------- 8. Recovery (added) ----------
-- case_archive: copy of every case removed for good, kept 30 days (admin can read/restore).
-- profiles.deleted_at: admin "delete" switches the account off for 30 days; then admin-users "purge" removes it.
-- admin_restore_trash / admin_restore_archived / admin_restore_version; admin can read case_audit.
