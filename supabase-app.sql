-- ============================================================================
--  SYNTHORA – Mitteilungen aufs Handy (Erinnerungen)
--  Einmal im Supabase "SQL Editor" ausführen (New query -> einfügen -> Run).
--  Voraussetzung: supabase-konten.sql wurde schon ausgeführt.
--  Danach die Edge Function "erinnern" anlegen (supabase/functions/erinnern).
--  Mehrfaches Ausführen ist unschädlich, es geht nichts verloren.
-- ============================================================================
--  Tabellen
--   * push_abos        – Geräte, auf denen Mitteilungen eingeschaltet sind
--   * erinnerungen     – eigene Erinnerungen (einmal, täglich, wöchentlich)
--   * push_schluessel  – Schlüsselpaar für Push + Geheimnis für den Takt.
--                        Entsteht von selbst; niemand kann es von außen lesen.
--  Sicherheit
--   * Jeder sieht und ändert nur seine eigenen Erinnerungen und Geräte (RLS).
--   * Alle Funktionen mit push_… im unteren Teil darf nur die Edge Function
--     aufrufen (service_role), kein Nutzer.
--  Takt: Die Datenbank schaut jede Minute nach und ruft die Edge Function nur,
--  wenn wirklich etwas fällig ist.
-- ============================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ---------- Tabellen ----------
create table if not exists public.push_abos (
  id        bigint generated always as identity primary key,
  nutzer    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint  text not null unique,
  p256dh    text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth      text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  geraet    text not null default '' check (length(geraet) <= 60),
  erstellt  timestamptz not null default now(),
  -- nur echte Push-Dienste (Google/Chrome, Mozilla, Microsoft, Apple) – sonst könnte jemand die Funktion beliebige Adressen aufrufen lassen
  constraint push_dienst check (length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com)/')
);
create index if not exists push_abos_nutzer on public.push_abos (nutzer);

create table if not exists public.erinnerungen (
  id            bigint generated always as identity primary key,
  nutzer        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text          text not null check (length(btrim(text)) between 1 and 200),
  faellig       timestamptz not null,
  wiederholung  text not null default 'einmal' check (wiederholung in ('einmal', 'taeglich', 'woechentlich')),
  aktiv         boolean not null default true,
  erstellt      timestamptz not null default now()
);
create index if not exists erinnerungen_faellig on public.erinnerungen (faellig) where aktiv;
create index if not exists erinnerungen_nutzer on public.erinnerungen (nutzer);

create table if not exists public.push_schluessel (
  id              int primary key default 1 check (id = 1),
  oeffentlich     text,
  privat          text,
  takt            text not null default (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')),
  letzte_termine  date not null default (now() at time zone 'Europe/Berlin')::date
);
insert into public.push_schluessel (id) values (1) on conflict (id) do nothing;

-- ---------- Rechte ----------
alter table public.push_abos       enable row level security;
alter table public.erinnerungen    enable row level security;
alter table public.push_schluessel enable row level security;      -- absichtlich ohne Regel: gesperrt für alle Nutzer
revoke all on public.push_abos, public.erinnerungen, public.push_schluessel from anon, authenticated;
grant select, delete on public.push_abos to authenticated;                                -- anlegen nur über push_anmelden()
grant select, delete on public.erinnerungen to authenticated;
grant insert (text, faellig, wiederholung) on public.erinnerungen to authenticated;       -- nutzer wird immer automatisch gesetzt

drop policy if exists "eigene Geräte lesen"         on public.push_abos;
drop policy if exists "eigene Geräte löschen"       on public.push_abos;
drop policy if exists "eigene Erinnerungen lesen"   on public.erinnerungen;
drop policy if exists "eigene Erinnerungen anlegen" on public.erinnerungen;
drop policy if exists "eigene Erinnerungen löschen" on public.erinnerungen;
create policy "eigene Geräte lesen"         on public.push_abos    for select to authenticated using ((select auth.uid()) = nutzer);
create policy "eigene Geräte löschen"       on public.push_abos    for delete to authenticated using ((select auth.uid()) = nutzer);
create policy "eigene Erinnerungen lesen"   on public.erinnerungen for select to authenticated using ((select auth.uid()) = nutzer);
create policy "eigene Erinnerungen anlegen" on public.erinnerungen for insert to authenticated with check ((select auth.uid()) = nutzer);
create policy "eigene Erinnerungen löschen" on public.erinnerungen for delete to authenticated using ((select auth.uid()) = nutzer);

-- höchstens 50 aktive Erinnerungen je Nutzer, nicht in der Vergangenheit
create or replace function public.erinnerung_pruefen()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.faellig < now() - interval '2 minutes' then raise exception 'Der Zeitpunkt liegt in der Vergangenheit.'; end if;
  if (select count(*) from public.erinnerungen e where e.nutzer = new.nutzer and e.aktiv) >= 50 then raise exception 'Höchstens 50 Erinnerungen.'; end if;
  return new;
end $$;
revoke all on function public.erinnerung_pruefen() from public, anon, authenticated;
drop trigger if exists erinnerung_pruefen on public.erinnerungen;
create trigger erinnerung_pruefen before insert on public.erinnerungen for each row execute function public.erinnerung_pruefen();

-- ---------- Für angemeldete Nutzer: dieses Gerät anmelden ----------
create or replace function public.push_anmelden(p_endpoint text, p_p256dh text, p_auth text, p_geraet text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'nicht angemeldet'; end if;
  delete from public.push_abos where endpoint = p_endpoint;            -- dasselbe Gerät, evtl. vorher mit anderem Konto
  insert into public.push_abos (nutzer, endpoint, p256dh, auth, geraet) values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(coalesce(p_geraet, ''), 60));
  delete from public.push_abos where nutzer = auth.uid()
     and id not in (select id from public.push_abos where nutzer = auth.uid() order by id desc limit 10);        -- höchstens 10 Geräte
end $$;
revoke all on function public.push_anmelden(text, text, text, text) from public, anon;
grant execute on function public.push_anmelden(text, text, text, text) to authenticated;

-- ---------- Nur für die Edge Function ----------
create or replace function public.push_schluessel_lesen()
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('oeffentlich', oeffentlich, 'privat', privat, 'takt', takt) from public.push_schluessel where id = 1;
$$;
-- setzt das Schlüsselpaar nur, wenn noch keins da ist, und gibt das gültige zurück
create or replace function public.push_schluessel_setzen(p_oeffentlich text, p_privat text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  update public.push_schluessel set oeffentlich = p_oeffentlich, privat = p_privat where id = 1 and oeffentlich is null;
  return public.push_schluessel_lesen();
end $$;
-- fällige Erinnerungen abholen: jede genau einmal, wiederkehrende rücken weiter (gleiche Uhrzeit, auch über die Zeitumstellung)
create or replace function public.push_faellig()
returns table (nutzer uuid, erinnerung bigint, text text) language plpgsql security definer set search_path = '' as $$
declare e record; schritt interval; ort timestamp;
begin
  for e in select * from public.erinnerungen r where r.aktiv and r.faellig <= now() order by r.faellig limit 200 for update skip locked loop
    if e.wiederholung = 'einmal' then
      update public.erinnerungen r set aktiv = false where r.id = e.id;
    else
      schritt := case e.wiederholung when 'taeglich' then interval '1 day' else interval '7 days' end;
      ort := e.faellig at time zone 'Europe/Berlin';
      while ort at time zone 'Europe/Berlin' <= now() loop ort := ort + schritt; end loop;
      update public.erinnerungen r set faellig = ort at time zone 'Europe/Berlin' where r.id = e.id;
    end if;
    nutzer := e.nutzer; erinnerung := e.id; text := e.text; return next;
  end loop;
end $$;
-- einmal pro Abend (ab 18 Uhr): wer möchte die Termine von morgen wissen?
create or replace function public.push_termine_heute()
returns table (nutzer uuid) language plpgsql security definer set search_path = '' as $$
declare jetzt timestamp := now() at time zone 'Europe/Berlin';
begin
  if jetzt::time < time '18:00' then return; end if;
  update public.push_schluessel set letzte_termine = jetzt::date where id = 1 and letzte_termine < jetzt::date;
  if not found then return; end if;
  return query select p.id from public.profile p
    where p.einstellungen -> 'app' ->> 'termine' = 'true' and exists (select 1 from public.push_abos a where a.nutzer = p.id);
end $$;
create or replace function public.push_geraete(p_nutzer uuid[])
returns table (nutzer uuid, endpoint text, p256dh text, auth text) language sql security definer set search_path = '' as $$
  select a.nutzer, a.endpoint, a.p256dh, a.auth from public.push_abos a where a.nutzer = any (p_nutzer);
$$;
create or replace function public.push_geraet_weg(p_endpoint text)
returns void language sql security definer set search_path = '' as $$ delete from public.push_abos where endpoint = p_endpoint; $$;

do $$ declare f text; begin
  foreach f in array array['push_schluessel_lesen()', 'push_schluessel_setzen(text, text)', 'push_faellig()', 'push_termine_heute()', 'push_geraete(uuid[])', 'push_geraet_weg(text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;

-- ---------- Takt: jede Minute nachsehen, nur bei Bedarf die Edge Function rufen ----------
select cron.schedule('synthora-erinnern', '* * * * *', $takt$
  select net.http_post(
    url     := 'https://bxykblyoxlvetpsiapfm.supabase.co/functions/v1/erinnern',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-takt', s.takt),
    body    := '{"art":"takt"}'::jsonb)
  from public.push_schluessel s
  where s.oeffentlich is not null and (
    exists (select 1 from public.erinnerungen e where e.aktiv and e.faellig <= now())
    or (s.letzte_termine < (now() at time zone 'Europe/Berlin')::date and (now() at time zone 'Europe/Berlin')::time >= time '18:00'));
$takt$);
