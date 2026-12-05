-- =========================================================
-- HOOK散走 データベース作成用SQL
-- Supabase 管理画面 → SQL Editor に全部貼り付けて「Run」してください。
-- 何度実行しても同じ結果になるように書いてあります（既存データは消えません）。
-- =========================================================

-- ---------- つぶやき ----------
create table if not exists public.hooks (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 30),
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now()
);
-- 名前の意味（任意・100文字まで）。後から追加した列なので、既存の表にも足す
alter table public.hooks add column if not exists meaning text not null default ''
  check (char_length(meaning) <= 100);

-- ---------- イベント（告知） ----------
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(btrim(title)) between 1 and 60),
  starts_at   timestamptz not null,
  ends_at     timestamptz check (ends_at is null or ends_at >= starts_at),
  place_name  text not null default '' check (char_length(place_name) <= 60),
  description text not null default '' check (char_length(description) <= 500),
  organizer   text not null default '' check (char_length(organizer) <= 60),
  url         text not null default '' check (url = '' or (url ~ '^https?://' and char_length(url) <= 300)),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  created_at  timestamptz not null default now()
);

-- ---------- 実施報告（1イベントにつき1件） ----------
create table if not exists public.event_reports (
  event_id     uuid primary key references public.events(id) on delete cascade,
  method       text not null check (char_length(btrim(method)) between 1 and 800),
  participants integer check (participants is null or participants between 1 and 9999),
  issues       text not null check (char_length(btrim(issues)) between 1 and 800),
  created_at   timestamptz not null default now()
);

-- 報告は「開催日時を過ぎたイベント」にだけ付けられる
create or replace function public.check_report_after_start()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select e.starts_at from public.events e where e.id = new.event_id) > now() then
    raise exception 'まだ開催前のイベントです';
  end if;
  return new;
end;
$$;

drop trigger if exists report_after_start on public.event_reports;
create trigger report_after_start
  before insert on public.event_reports
  for each row execute function public.check_report_after_start();

-- 地図の範囲で探すための索引
create index if not exists events_latlng_idx on public.events (lat, lng);
create index if not exists hooks_latlng_idx  on public.hooks  (lat, lng);

-- ---------- 権限：誰でも「読む」「追加する」だけ ----------
-- いったん全部の権限を外してから、必要なものだけ付ける
revoke all on public.hooks, public.events, public.event_reports from anon, authenticated;

grant select on public.hooks, public.events, public.event_reports to anon, authenticated;

-- 追加できる列を限定（id や created_at は勝手に決められないようにする）
grant insert (name, meaning, lat, lng) on public.hooks to anon, authenticated;
grant insert (title, starts_at, ends_at, place_name, description, organizer, url, lat, lng)
  on public.events to anon, authenticated;
grant insert (event_id, method, participants, issues)
  on public.event_reports to anon, authenticated;
-- 更新（update）・削除（delete）の権限は付けない → 管理者が管理画面からのみ可能

-- ---------- RLS（行レベルセキュリティ） ----------
alter table public.hooks         enable row level security;
alter table public.events        enable row level security;
alter table public.event_reports enable row level security;

drop policy if exists "誰でも読める" on public.hooks;
drop policy if exists "誰でも追加できる" on public.hooks;
create policy "誰でも読める"     on public.hooks for select to anon, authenticated using (true);
create policy "誰でも追加できる" on public.hooks for insert to anon, authenticated with check (true);

drop policy if exists "誰でも読める" on public.events;
drop policy if exists "誰でも追加できる" on public.events;
create policy "誰でも読める"     on public.events for select to anon, authenticated using (true);
create policy "誰でも追加できる" on public.events for insert to anon, authenticated with check (true);

drop policy if exists "誰でも読める" on public.event_reports;
drop policy if exists "誰でも追加できる" on public.event_reports;
create policy "誰でも読める"     on public.event_reports for select to anon, authenticated using (true);
create policy "誰でも追加できる" on public.event_reports for insert to anon, authenticated with check (true);

-- 列を追加・変更したことを、Supabase の API にすぐ反映させる
notify pgrst, 'reload schema';
