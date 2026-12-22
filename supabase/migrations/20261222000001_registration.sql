-- Self-registration, open only to emails an admin added. A row lives here until that person registers.
create table public.allowed_emails (
  email text primary key check (email = lower(btrim(email)) and email <> ''),
  display_name text not null default '',
  created_at timestamptz not null default now()
);
alter table public.allowed_emails enable row level security;
create policy "admins read" on public.allowed_emails for select to authenticated using (public.is_admin());
create policy "admins delete" on public.allowed_emails for delete to authenticated using (public.is_admin());
revoke all on public.allowed_emails from anon, authenticated;
grant select, delete on public.allowed_emails to authenticated;
grant all on public.allowed_emails to service_role;

-- Runs inside the sign-up transaction, so raising here means no account is created (email link and Google alike).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text;
  v_listed boolean;
begin
  delete from public.allowed_emails where email = lower(btrim(new.email)) returning display_name into v_name;
  v_listed := found;
  -- The very first account of an empty project may be created; the README makes it the admin.
  if not v_listed and new.invited_at is null and exists (select 1 from public.profiles) then
    raise exception 'email_not_allowed';
  end if;
  insert into public.profiles (id, display_name, active)
  values (
    new.id,
    coalesce(nullif(v_name, ''), new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1), ''),
    v_listed or new.invited_at is not null
  );
  return new;
end;
$$;

-- 'added': the person may now register. 'activated': they already have an account and got access (back).
create function public.add_member(p_email text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(btrim(p_email));
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  select id into v_id from auth.users where lower(email) = v_email limit 1;
  if v_id is not null then
    update auth.users set banned_until = null where id = v_id;
    update public.profiles set active = true where id = v_id;
    return 'activated';
  end if;
  insert into public.allowed_emails (email, display_name) values (v_email, btrim(coalesce(p_name, '')))
  on conflict (email) do update set display_name = excluded.display_name;
  return 'added';
end;
$$;
revoke execute on function public.add_member(text, text) from public, anon;
grant execute on function public.add_member(text, text) to authenticated;
