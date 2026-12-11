create extension if not exists "pgcrypto";

-- 1. profiles (créée avant les politiques qui la référencent)
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  organization_id uuid,
  full_name text not null,
  role text not null default 'user',
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy if not exists "profiles_select_own"
  on profiles for select
  to authenticated
  using ( auth.uid() = id );

create policy if not exists "profiles_insert_own"
  on profiles for insert
  to authenticated
  with check ( auth.uid() = id );

create policy if not exists "profiles_update_own"
  on profiles for update
  to authenticated
  using ( auth.uid() = id );

-- 2. organizations
create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text not null,
  sector text not null,
  annual_revenue numeric,
  currency text not null default 'XOF',
  certifications text[] default '{}',
  created_at timestamptz not null default now()
);

alter table profiles
  add constraint profiles_organization_id_fkey
  foreign key (organization_id) references organizations(id) on delete set null;

alter table organizations enable row level security;

create policy if not exists "organizations_select_own"
  on organizations for select
  to authenticated
  using ( id in (select organization_id from profiles where id = auth.uid()) );

create policy if not exists "organizations_insert_own"
  on organizations for insert
  to authenticated
  with check (
    not exists (
      select 1 from profiles
      where id = auth.uid()
        and organization_id is not null
    )
  );

create policy if not exists "organizations_update_own"
  on organizations for update
  to authenticated
  using ( id in (select organization_id from profiles where id = auth.uid()) );

-- 3. tenders
create table if not exists tenders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete cascade,
  title text not null,
  reference_number text,
  authority_name text,
  country text,
  sector text,
  budget_estimate numeric,
  currency text,
  submission_deadline timestamptz,
  guarantee_amount numeric,
  file_url text,
  raw_text text,
  status text not null default 'pending' check (status in ('pending', 'analyzed', 'error')),
  created_at timestamptz not null default now()
);

alter table tenders enable row level security;

create policy if not exists "tenders_select_org"
  on tenders for select
  to authenticated
  using ( organization_id in (select organization_id from profiles where id = auth.uid()) );

create policy if not exists "tenders_insert_org"
  on tenders for insert
  to authenticated
  with check ( organization_id in (select organization_id from profiles where id = auth.uid()) );

create policy if not exists "tenders_update_org"
  on tenders for update
  to authenticated
  using ( organization_id in (select organization_id from profiles where id = auth.uid()) );

-- 4. tender_analyses
create table if not exists tender_analyses (
  id uuid primary key default gen_random_uuid(),
  tender_id uuid references tenders(id) on delete cascade,
  go_no_go_score integer not null check (go_no_go_score >= 0 and go_no_go_score <= 100),
  recommendation text not null check (recommendation in ('GO', 'CONDITIONAL_GO', 'NO_GO')),
  executive_summary text,
  eligibility_criteria jsonb default '{}',
  required_documents jsonb default '{}',
  disqualifying_clauses jsonb default '[]',
  financial_requirements jsonb default '{}',
  created_at timestamptz not null default now()
);

alter table tender_analyses enable row level security;

create policy if not exists "tender_analyses_select_org"
  on tender_analyses for select
  to authenticated
  using (
    tender_id in (
      select id from tenders
      where organization_id in (select organization_id from profiles where id = auth.uid())
    )
  );

create policy if not exists "tender_analyses_insert_org"
  on tender_analyses for insert
  to authenticated
  with check (
    tender_id in (
      select id from tenders
      where organization_id in (select organization_id from profiles where id = auth.uid())
    )
  );

create policy if not exists "tender_analyses_update_org"
  on tender_analyses for update
  to authenticated
  using (
    tender_id in (
      select id from tenders
      where organization_id in (select organization_id from profiles where id = auth.uid())
    )
  )
  with check (
    tender_id in (
      select id from tenders
      where organization_id in (select organization_id from profiles where id = auth.uid())
    )
  );

create policy if not exists "tender_analyses_delete_org"
  on tender_analyses for delete
  to authenticated
  using (
    tender_id in (
      select id from tenders
      where organization_id in (select organization_id from profiles where id = auth.uid())
    )
  );