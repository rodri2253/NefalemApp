-- =====================================================================
-- Nefalem App · Clips del gremio
-- Pégalo entero en Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- ---------- Tablas ----------

create table if not exists public.clips (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name   text not null default 'Jugador',
  author_avatar text,
  url           text not null,
  title         text not null,
  description   text,
  category      text not null default 'otro',
  created_at    timestamptz not null default now(),
  constraint clips_url_ok check (
    char_length(url) <= 300
    and url ~* '^https://([a-z0-9-]+\.)?(youtube\.com|youtu\.be|twitch\.tv|streamable\.com|medal\.tv)/'
  ),
  constraint clips_title_ok check (char_length(btrim(title)) between 3 and 100),
  constraint clips_description_ok check (description is null or char_length(description) <= 300),
  constraint clips_category_ok check (category in ('pvp', 'zvz', 'gank', 'pve', 'recoleccion', 'gracioso', 'otro'))
);

create index if not exists clips_created_at_idx on public.clips (created_at desc);
create index if not exists clips_user_id_idx on public.clips (user_id);

-- Administradores (pueden borrar cualquier clip y vetar usuarios)
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Usuarios vetados (no pueden publicar)
create table if not exists public.banned (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  reason     text,
  created_at timestamptz not null default now()
);

-- ---------- Funciones ----------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Al publicar: el autor, su nombre y su avatar salen de su cuenta de Discord
-- (no se pueden falsear desde la web) y se limita a 10 clips al día por persona.
create or replace function public.clips_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb;
  recent int;
begin
  if auth.uid() is null then
    raise exception 'Tienes que iniciar sesión para publicar';
  end if;

  if exists (select 1 from public.banned where user_id = auth.uid()) then
    raise exception 'Tu cuenta no puede publicar clips';
  end if;

  select count(*) into recent
  from public.clips
  where user_id = auth.uid() and created_at > now() - interval '1 day';
  if recent >= 10 then
    raise exception 'Has llegado al límite de 10 clips al día';
  end if;

  select raw_user_meta_data into meta from auth.users where id = auth.uid();

  new.user_id       := auth.uid();
  new.created_at    := now();
  new.title         := btrim(new.title);
  new.description   := nullif(btrim(coalesce(new.description, '')), '');
  new.author_name   := left(coalesce(
                         meta -> 'custom_claims' ->> 'global_name',
                         meta ->> 'full_name',
                         meta ->> 'name',
                         'Jugador'), 64);
  new.author_avatar := meta ->> 'avatar_url';
  return new;
end;
$$;

drop trigger if exists clips_before_insert on public.clips;
create trigger clips_before_insert
  before insert on public.clips
  for each row execute function public.clips_before_insert();

-- ---------- Permisos de acceso a las tablas ----------
-- (Los proyectos nuevos de Supabase no los conceden solos; las reglas RLS de abajo deciden qué filas.)

grant usage on schema public to anon, authenticated;
grant select on public.clips to anon, authenticated;
grant insert, delete on public.clips to authenticated;
grant select on public.admins to authenticated;
grant select, insert, delete on public.banned to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- Seguridad (Row Level Security) ----------

alter table public.clips  enable row level security;
alter table public.admins enable row level security;
alter table public.banned enable row level security;

-- Clips: todo el mundo puede verlos
drop policy if exists "clips_select_all" on public.clips;
create policy "clips_select_all" on public.clips
  for select to anon, authenticated
  using (true);

-- Clips: sólo usuarios con sesión pueden publicar, y siempre a su nombre
drop policy if exists "clips_insert_own" on public.clips;
create policy "clips_insert_own" on public.clips
  for insert to authenticated
  with check (user_id = auth.uid());

-- Clips: cada uno borra los suyos; los administradores, cualquiera
drop policy if exists "clips_delete_own_or_admin" on public.clips;
create policy "clips_delete_own_or_admin" on public.clips
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- (No hay política de UPDATE: los clips no se pueden editar, sólo borrar y volver a subir)

-- Administradores: cada uno sólo puede ver si él mismo lo es
drop policy if exists "admins_select_self" on public.admins;
create policy "admins_select_self" on public.admins
  for select to authenticated
  using (user_id = auth.uid());

-- Vetados: sólo los administradores pueden verlos y gestionarlos
drop policy if exists "banned_admin_all" on public.banned;
create policy "banned_admin_all" on public.banned
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =====================================================================
-- DESPUÉS: ejecuta también supabase/migrations/002_likes.sql («me gusta»).
-- =====================================================================

-- =====================================================================
-- HACERTE ADMINISTRADOR (después de iniciar sesión una vez en la app):
--   1. Supabase → Authentication → Users → copia tu "User UID".
--   2. Ejecuta (cambiando el UID):
--        insert into public.admins (user_id) values ('PEGA-AQUÍ-TU-UID');
-- =====================================================================
