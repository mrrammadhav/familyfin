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
