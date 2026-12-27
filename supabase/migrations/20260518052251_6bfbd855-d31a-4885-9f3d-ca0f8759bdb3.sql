
-- Roles enum + table
create type public.app_role as enum ('admin', 'user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  credits integer not null default 16,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

create table public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null,
  reason text,
  performed_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.credit_transactions enable row level security;

-- has_role function (security definer to avoid recursion)
create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- Profiles policies
create policy "Profiles: self read" on public.profiles for select to authenticated
  using (auth.uid() = id or public.has_role(auth.uid(), 'admin'));
create policy "Profiles: self update" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);
create policy "Profiles: admin update" on public.profiles for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- user_roles policies
create policy "Roles: self read" on public.user_roles for select to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));
create policy "Roles: admin manage" on public.user_roles for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

-- credit_transactions policies
create policy "Tx: self read" on public.credit_transactions for select to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));
create policy "Tx: self insert" on public.credit_transactions for insert to authenticated
  with check (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

-- Trigger to create profile + first user becomes admin
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  user_count integer;
  starter_credits integer;
  assigned_role app_role;
begin
  select count(*) into user_count from public.profiles;
  if user_count = 0 then
    starter_credits := 100;
    assigned_role := 'admin';
  else
    starter_credits := 16;
    assigned_role := 'user';
  end if;

  insert into public.profiles (id, email, display_name, credits)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), starter_credits);

  insert into public.user_roles (user_id, role) values (new.id, assigned_role);

  insert into public.credit_transactions (user_id, amount, reason, performed_by)
  values (new.id, starter_credits, 'Welcome bonus', new.id);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Admin function to adjust credits atomically
create or replace function public.admin_adjust_credits(_target_user uuid, _delta integer, _reason text)
returns integer language plpgsql security definer set search_path = public
as $$
declare
  new_balance integer;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Not authorized';
  end if;

  update public.profiles set credits = credits + _delta, updated_at = now()
  where id = _target_user returning credits into new_balance;

  insert into public.credit_transactions (user_id, amount, reason, performed_by)
  values (_target_user, _delta, coalesce(_reason, 'Admin adjustment'), auth.uid());

  return new_balance;
end;
$$;

-- Function for users to spend credits (atomic decrement)
create or replace function public.spend_credits(_amount integer, _reason text)
returns integer language plpgsql security definer set search_path = public
as $$
declare
  new_balance integer;
begin
  if _amount <= 0 then
    raise exception 'Amount must be positive';
  end if;

  update public.profiles set credits = credits - _amount, updated_at = now()
  where id = auth.uid() and credits >= _amount
  returning credits into new_balance;

  if new_balance is null then
    raise exception 'Insufficient credits';
  end if;

  insert into public.credit_transactions (user_id, amount, reason, performed_by)
  values (auth.uid(), -_amount, coalesce(_reason, 'Receipt generated'), auth.uid());

  return new_balance;
end;
$$;
