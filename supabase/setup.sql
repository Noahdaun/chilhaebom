-- 칠해봄 전용 Supabase 프로젝트의 SQL Editor에서 한 번 실행하세요.
create table if not exists public.chb_trips (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  data jsonb not null,
  updated_at bigint not null,
  primary key (user_id, id)
);
alter table public.chb_trips enable row level security;
revoke all on public.chb_trips from anon;
grant select, insert, update, delete on public.chb_trips to authenticated;
drop policy if exists "own trips" on public.chb_trips;
create policy "own trips" on public.chb_trips for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 늦게 도착한 옛 기록이 새 기록을 덮어쓰지 못하게 한다
create or replace function public.chb_keep_newer() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then return old; end if;
  return new;
end $$;
drop trigger if exists chb_keep_newer on public.chb_trips;
create trigger chb_keep_newer before update on public.chb_trips for each row execute function public.chb_keep_newer();

-- 사진: 비공개 버킷, 본인 폴더만 접근
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chb-photos', 'chb-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false;
drop policy if exists "chb own photos" on storage.objects;
create policy "chb own photos" on storage.objects for all to authenticated
  using (bucket_id = 'chb-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'chb-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
