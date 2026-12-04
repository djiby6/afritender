-- Table de stockage des workspaces utilisateurs AfriTender
-- À appliquer dans l'éditeur SQL de votre projet Supabase.

create table if not exists public.user_workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id)
);

-- Index pour accélérer les requêtes par utilisateur
create index if not exists idx_user_workspaces_user_id on public.user_workspaces(user_id);

-- Active RLS
alter table public.user_workspaces enable row level security;

-- Politique : un utilisateur ne peut lire que ses propres workspaces
create policy if not exists user_workspaces_select_own
  on public.user_workspaces
  for select
  using (auth.uid() = user_id);

-- Politique : un utilisateur ne peut insérer que ses propres workspaces
create policy if not exists user_workspaces_insert_own
  on public.user_workspaces
  for insert
  with check (auth.uid() = user_id);

-- Politique : un utilisateur ne peut mettre à jour que ses propres workspaces
create policy if not exists user_workspaces_update_own
  on public.user_workspaces
  for update
  using (auth.uid() = user_id);

-- Politique : un utilisateur ne peut supprimer que ses propres workspaces
create policy if not exists user_workspaces_delete_own
  on public.user_workspaces
  for delete
  using (auth.uid() = user_id);

-- Optionnel : déclencheur pour mettre à jour automatiquement updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger if not exists trigger_user_workspaces_updated_at
  before update on public.user_workspaces
  for each row
  execute function public.set_updated_at();
