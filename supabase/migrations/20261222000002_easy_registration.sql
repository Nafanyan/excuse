-- Registration without emails: people type their own name, so it wins over the one from the admin.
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
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), nullif(v_name, ''), split_part(new.email, '@', 1), ''),
    v_listed or new.invited_at is not null
  );
  return new;
end;
$$;

-- Forgotten password without emails: the admin passes a temporary password on, the app then asks for a new one.
create function public.reset_member_password(p_user_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_password text := encode(extensions.gen_random_bytes(5), 'hex');
begin
  if not public.is_admin() or not exists (select 1 from public.profiles where id = p_user_id and active and role <> 'admin') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update auth.users set
    encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf', 10)),
    email_confirmed_at = coalesce(email_confirmed_at, now()),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"temp_password": true}'
  where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
  return v_password;
end;
$$;
revoke execute on function public.reset_member_password(uuid) from public, anon;
grant execute on function public.reset_member_password(uuid) to authenticated;

-- Accounts left by unanswered emails (never confirmed, never signed in) would block their address.
-- Give those people a clean start: back on the list, no account. Anyone who owns data is skipped.
create function public.release_unused_accounts() returns int
language plpgsql security definer set search_path = public as $$
declare
  u record;
  n int := 0;
begin
  for u in
    select a.id, lower(a.email) as email, p.display_name from auth.users a join public.profiles p on p.id = a.id
    where a.email_confirmed_at is null and a.last_sign_in_at is null and a.email <> '' and p.active and p.role <> 'admin'
      and not exists (select 1 from public.instruments i where i.member_id = a.id)
  loop
    begin
      delete from auth.users where id = u.id;
      insert into public.allowed_emails (email, display_name) values (u.email, u.display_name) on conflict do nothing;
      n := n + 1;
    exception when foreign_key_violation then null;
    end;
  end loop;
  return n;
end;
$$;
revoke execute on function public.release_unused_accounts() from public, anon, authenticated;
select public.release_unused_accounts();
