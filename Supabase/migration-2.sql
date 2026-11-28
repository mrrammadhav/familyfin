-- Run once in Supabase SQL Editor (safe for an existing FamilyFin database).
-- Adds: family owner, editing transactions, rename, leave family, remove member.

alter table public.families
  add column if not exists owner_id uuid references auth.users(id) on delete set null;

-- Existing families: the earliest account in each family becomes its owner
update public.families f set owner_id = (
  select p.id from public.profiles p join auth.users u on u.id = p.id
  where p.family_id = f.id order by u.created_at limit 1
) where f.owner_id is null;

-- Let family members edit transactions
drop policy if exists "update family transactions" on public.transactions;
create policy "update family transactions" on public.transactions
  for update using (family_id = public.my_family()) with check (family_id = public.my_family());

create or replace function public.create_family(family_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into families (name, owner_id) values (trim(family_name), auth.uid()) returning id into fid;
  update profiles set family_id = fid where id = auth.uid();
  return fid;
end $$;

create or replace function public.join_family(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into fid from families where invite_code = lower(trim(code));
  if fid is null then raise exception 'Invalid invite code'; end if;
  update profiles set family_id = fid where id = auth.uid();
  update families set owner_id = auth.uid() where id = fid and owner_id is null;
  return fid;
end $$;

create or replace function public.set_my_name(new_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if length(trim(coalesce(new_name, ''))) = 0 then raise exception 'Name cannot be empty'; end if;
  update profiles set full_name = left(trim(new_name), 60) where id = auth.uid();
end $$;

create or replace function public.leave_family() returns void
language plpgsql security definer set search_path = public as $$
declare fid uuid; next_owner uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select family_id into fid from profiles where id = auth.uid();
  if fid is null then return; end if;
  update profiles set family_id = null where id = auth.uid();
  if exists (select 1 from families where id = fid and owner_id = auth.uid()) then
    select p.id into next_owner from profiles p join auth.users u on u.id = p.id
      where p.family_id = fid order by u.created_at limit 1;
    update families set owner_id = next_owner where id = fid;
  end if;
end $$;

create or replace function public.remove_member(member_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  select family_id into fid from profiles where id = auth.uid();
  if fid is null or not exists (select 1 from families where id = fid and owner_id = auth.uid()) then
    raise exception 'Only the family owner can remove members';
  end if;
  if member_id = auth.uid() then raise exception 'Use Leave family instead'; end if;
  update profiles set family_id = null where id = member_id and family_id = fid;
end $$;

revoke all on function public.create_family(text), public.join_family(text),
  public.set_my_name(text), public.leave_family(), public.remove_member(uuid) from public, anon;
grant execute on function public.create_family(text), public.join_family(text),
  public.set_my_name(text), public.leave_family(), public.remove_member(uuid) to authenticated;
