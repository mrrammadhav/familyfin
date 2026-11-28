-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique
    default substr(md5(random()::text || clock_timestamp()::text), 1, 10),
  budget numeric not null default 40000,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  family_id uuid references public.families(id) on delete set null
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id),
  title text not null,
  category text not null,
  amount numeric not null check (amount > 0),
  type text not null check (type in ('income','expense')),
  method text,
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.transactions (family_id, date desc);

-- Helper: the signed-in user's family (security definer avoids RLS recursion)
create function public.my_family() returns uuid
language sql stable security definer set search_path = public as
$$ select family_id from public.profiles where id = auth.uid() $$;

-- Create a profile automatically on sign-up
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Joining/creating a family goes through these functions only,
-- so nobody can put themselves in a family without its invite code.
create function public.create_family(family_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into families (name) values (trim(family_name)) returning id into fid;
  update profiles set family_id = fid where id = auth.uid();
  return fid;
end $$;

create function public.join_family(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into fid from families where invite_code = lower(trim(code));
  if fid is null then raise exception 'Invalid invite code'; end if;
  update profiles set family_id = fid where id = auth.uid();
  return fid;
end $$;

revoke all on function public.create_family(text), public.join_family(text) from public, anon;
grant execute on function public.create_family(text), public.join_family(text) to authenticated;

-- Row-level security: members see and edit only their own family's data
alter table public.families enable row level security;
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;

create policy "read own family" on public.families
  for select using (id = public.my_family());
create policy "update own family" on public.families
  for update using (id = public.my_family()) with check (id = public.my_family());

create policy "read self and family" on public.profiles
  for select using (id = auth.uid() or family_id = public.my_family());

create policy "read family transactions" on public.transactions
  for select using (family_id = public.my_family());
create policy "add own transactions" on public.transactions
  for insert with check (family_id = public.my_family() and user_id = auth.uid());
create policy "delete family transactions" on public.transactions
  for delete using (family_id = public.my_family());

-- Realtime sync (full row on delete so filters work)
alter table public.transactions replica identity full;
alter table public.profiles replica identity full;
alter publication supabase_realtime add table public.transactions, public.profiles, public.families;

-- ===== Part 2 (same as migration-2.sql) =====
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
