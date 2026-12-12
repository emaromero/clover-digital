begin;

create or replace function public.admin_delete_client(target_id uuid, confirmation text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  expected text;
begin
  if auth.uid() is null or auth.uid() = target_id or not exists (
    select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'
  ) then
    return 'protected';
  end if;

  select 'ELIMINAR ' || coalesce(nullif(p.email, ''), p.id::text) || ' ' || left(p.id::text, 8)
    into expected
    from public.profiles p join auth.users u on u.id = p.id
    where p.id = target_id
    for update of p, u;

  if expected is null or confirmation is distinct from expected or exists (
    select 1 from public.user_roles where user_id = target_id and role = 'admin'
  ) then
    return 'protected';
  end if;

  if exists (select 1 from public.productions where user_id = target_id)
    or exists (select 1 from public.production_users where user_id = target_id)
    or exists (select 1 from public.production_shares where owner_id = target_id)
    or exists (select 1 from public.enrollments where user_id = target_id)
    or exists (select 1 from public.recovery_requests where user_id = target_id)
  then
    return 'linked';
  end if;

  delete from public.profile_tags where user_id = target_id;
  delete from public.client_tax_data where user_id = target_id;
  delete from public.user_roles where user_id = target_id;
  delete from public.profiles where id = target_id;
  delete from auth.users where id = target_id;
  if not found or exists (select 1 from public.profiles where id = target_id) then
    raise exception 'Incomplete client deletion';
  end if;
  return 'deleted';
exception when foreign_key_violation then
  return 'linked';
end;
$$;

revoke all on function public.admin_delete_client(uuid, text) from public, anon;
grant execute on function public.admin_delete_client(uuid, text) to authenticated;
commit;
