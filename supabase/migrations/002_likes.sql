-- =====================================================================
-- Nefalem App · «Me gusta» en los clips
-- Pégalo entero en Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- Contador de «me gusta» en cada clip (lo mantiene la base de datos, no la web)
alter table public.clips add column if not exists like_count integer not null default 0;
create index if not exists clips_like_count_idx on public.clips (like_count desc, created_at desc);

-- Quién ha dado «me gusta» a qué clip (una vez por persona y clip)
create table if not exists public.clip_likes (
  clip_id    uuid not null references public.clips (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (clip_id, user_id)
);
create index if not exists clip_likes_user_idx on public.clip_likes (user_id);

-- Al dar o quitar «me gusta», se actualiza el contador del clip
create or replace function public.clip_likes_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.clips set like_count = like_count + 1 where id = new.clip_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.clips set like_count = greatest(like_count - 1, 0) where id = old.clip_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists clip_likes_count on public.clip_likes;
create trigger clip_likes_count
  after insert or delete on public.clip_likes
  for each row execute function public.clip_likes_count();

-- Al dar «me gusta» siempre es a tu nombre
create or replace function public.clip_likes_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Tienes que iniciar sesión para dar me gusta';
  end if;
  new.user_id := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists clip_likes_before_insert on public.clip_likes;
create trigger clip_likes_before_insert
  before insert on public.clip_likes
  for each row execute function public.clip_likes_before_insert();

-- Un clip nuevo siempre empieza con 0 «me gusta» (no se puede falsear al publicar)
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
  new.like_count    := 0;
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

-- Al publicar, la web sólo puede enviar enlace, título, descripción y categoría
revoke insert on public.clips from authenticated;
grant insert (url, title, description, category) on public.clips to authenticated;

-- Permisos y seguridad de los «me gusta»
grant select on public.clip_likes to anon, authenticated;
grant insert (clip_id), delete on public.clip_likes to authenticated;

alter table public.clip_likes enable row level security;

drop policy if exists "likes_select_all" on public.clip_likes;
create policy "likes_select_all" on public.clip_likes
  for select to anon, authenticated
  using (true);

drop policy if exists "likes_insert_own" on public.clip_likes;
create policy "likes_insert_own" on public.clip_likes
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "likes_delete_own" on public.clip_likes;
create policy "likes_delete_own" on public.clip_likes
  for delete to authenticated
  using (user_id = auth.uid());
