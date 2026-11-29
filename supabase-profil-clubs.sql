-- ============================================================================
--  SYNTHORA – Profil (Profilbild, Über mich, Online-Status) und Clubs
--  Einmal im Supabase "SQL Editor" ausführen (New query -> einfügen -> Run).
--  Voraussetzung: supabase-community.sql und supabase-community-2.sql wurden
--  schon ausgeführt. Die Datei darf mehrfach ausgeführt werden.
-- ============================================================================
--
--  Neu:
--   * profile.avatar_url / avatar_privat – eigenes Profilbild (Storage "profilbilder"),
--     auf Wunsch nur für einen selbst sichtbar
--   * profile.bio            – "Über mich" (Text + Alter, Geburtsort, Lieblingstier)
--   * profile.zuletzt_aktiv  – für den grünen/roten Online-Punkt
--   * clubs, club_mitglieder, club_nachrichten – Clubs mit Chat und Clubanführer
--
--  Wer was sieht:
--   * Profilbild, Über mich, Online-Status, Clubs: nur angemeldete Mitglieder
--     (über die Funktionen unten, nie die ganze Profil-Zeile).
--   * Club-Chat: nur Mitglieder des jeweiligen Clubs.
--   * Ändern geht nur über die Funktionen unten (z. B. kann niemand
--     "Beitritts-Meldungen" fälschen oder sich selbst zum Anführer machen).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Profil: neue Spalten
-- ---------------------------------------------------------------------------
alter table public.profile add column if not exists avatar_url    text;
alter table public.profile add column if not exists avatar_privat boolean not null default false;
alter table public.profile add column if not exists bio           jsonb;
alter table public.profile add column if not exists zuletzt_aktiv timestamptz;

-- Profilbild nur aus dem eigenen Ordner im Bucket "profilbilder"
alter table public.profile drop constraint if exists profil_avatar_url;
alter table public.profile add constraint profil_avatar_url check (
  avatar_url is null or (
    avatar_url ~ '^https://[A-Za-z0-9.-]+/storage/v1/object/public/profilbilder/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$'
    and position('/profilbilder/' || id::text || '/' in avatar_url) > 0
  )
);
alter table public.profile drop constraint if exists profil_bio_groesse;
alter table public.profile add constraint profil_bio_groesse
  check (bio is null or (jsonb_typeof(bio) = 'object' and pg_column_size(bio) < 3000));

grant update (avatar_url, avatar_privat, bio) on public.profile to authenticated;

-- Online-Status: die Seite meldet sich etwa jede Minute ("ich bin da")
create or replace function public.ich_bin_da()
returns void language sql security definer set search_path = '' as $$
  update public.profile set zuletzt_aktiv = now() where id = auth.uid();
$$;
revoke all on function public.ich_bin_da() from public, anon;
grant execute on function public.ich_bin_da() to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: Profilbilder (öffentlicher Bucket, jeder nur im eigenen Ordner)
-- Dateinamen sind zufällig. Bei "privat" gibt die Datenbank den Link nicht heraus.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profilbilder', 'profilbilder', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Profilbilder hochladen" on storage.objects;
drop policy if exists "Profilbilder aendern"   on storage.objects;
drop policy if exists "Profilbilder loeschen"  on storage.objects;
create policy "Profilbilder hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'profilbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Profilbilder aendern" on storage.objects for update to authenticated
  using (bucket_id = 'profilbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Profilbilder loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'profilbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Clubs
-- ---------------------------------------------------------------------------
create table if not exists public.clubs (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  beschreibung  text,
  symbol        text not null default '🛡️',
  anfuehrer     uuid references public.profile (id) on delete set null,
  gruender      uuid references public.profile (id) on delete set null,
  erstellt      timestamptz not null default now(),
  constraint club_name check (char_length(btrim(name)) between 3 and 30 and name !~ '[<>]'),
  constraint club_beschreibung check (beschreibung is null or char_length(beschreibung) <= 300),
  constraint club_symbol check (char_length(symbol) between 1 and 8)
);
create unique index if not exists club_name_eindeutig on public.clubs (lower(btrim(name)));

-- Ein Mitglied ist in höchstens EINEM Club (Primärschlüssel = Nutzer)
create table if not exists public.club_mitglieder (
  nutzer       uuid primary key references public.profile (id) on delete cascade,
  club_id      uuid not null references public.clubs (id) on delete cascade,
  beigetreten  timestamptz not null default now()
);
create index if not exists club_mitglieder_club on public.club_mitglieder (club_id, beigetreten);

create table if not exists public.club_nachrichten (
  id       bigint generated always as identity primary key,
  club_id  uuid not null references public.clubs (id) on delete cascade,
  autor    uuid references public.profile (id) on delete set null,
  art      text not null default 'text',
  text     text not null,
  erstellt timestamptz not null default now(),
  constraint nachricht_art check (art in ('text', 'system')),
  constraint nachricht_text check (char_length(text) between 1 and 1000)
);
create index if not exists club_nachrichten_club on public.club_nachrichten (club_id, id);

alter table public.clubs            enable row level security;
alter table public.club_mitglieder  enable row level security;
alter table public.club_nachrichten enable row level security;

drop policy if exists "Clubs lesen"       on public.clubs;
drop policy if exists "Mitglieder lesen"  on public.club_mitglieder;
drop policy if exists "Chat lesen"        on public.club_nachrichten;
create policy "Clubs lesen"      on public.clubs           for select to authenticated using (true);
create policy "Mitglieder lesen" on public.club_mitglieder for select to authenticated using (true);
create policy "Chat lesen"       on public.club_nachrichten for select to authenticated using (
  exists (select 1 from public.club_mitglieder m where m.club_id = club_nachrichten.club_id and m.nutzer = (select auth.uid()))
);

-- Lesen ja, schreiben nur über die Funktionen unten
revoke all on public.clubs, public.club_mitglieder, public.club_nachrichten from anon, authenticated;
grant select on public.clubs, public.club_mitglieder, public.club_nachrichten to authenticated;

-- Hilfsfunktionen (intern)
create or replace function public.club_name_von(p uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select name from public.profile where id = p), 'Jemand');
$$;
create or replace function public.club_meldung(p_club uuid, p_text text)
returns void language sql security definer set search_path = '' as $$
  insert into public.club_nachrichten (club_id, autor, art, text) values (p_club, null, 'system', left(p_text, 1000));
$$;
revoke all on function public.club_name_von(uuid), public.club_meldung(uuid, text) from public, anon, authenticated;

-- Club gründen: Gründer wird Mitglied und Clubanführer
create or replace function public.club_gruenden(p_name text, p_beschreibung text default null, p_symbol text default '🛡️')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  neu uuid;
begin
  if uid is null then raise exception 'Bitte zuerst anmelden'; end if;
  if exists (select 1 from public.club_mitglieder where nutzer = uid) then
    raise exception 'Du bist schon in einem Club – verlasse ihn zuerst.';
  end if;
  if (select count(*) from public.clubs where gruender = uid and erstellt > now() - interval '1 day') >= 3 then
    raise exception 'Zu viele Clubs an einem Tag gegründet – bitte morgen wieder.';
  end if;
  begin
    insert into public.clubs (name, beschreibung, symbol, anfuehrer, gruender)
    values (btrim(p_name), nullif(btrim(coalesce(p_beschreibung, '')), ''), coalesce(nullif(btrim(p_symbol), ''), '🛡️'), uid, uid)
    returning id into neu;
  exception when unique_violation then
    raise exception 'Diesen Clubnamen gibt es schon.';
  end;
  insert into public.club_mitglieder (nutzer, club_id) values (uid, neu);
  perform public.club_meldung(neu, '🎉 ' || public.club_name_von(uid) || ' hat den Club gegründet und führt ihn an.');
  return neu;
end;
$$;

create or replace function public.club_beitreten(p_club uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Bitte zuerst anmelden'; end if;
  if not exists (select 1 from public.clubs where id = p_club) then raise exception 'Diesen Club gibt es nicht mehr.'; end if;
  if exists (select 1 from public.club_mitglieder where nutzer = uid) then
    raise exception 'Du bist schon in einem Club – verlasse ihn zuerst.';
  end if;
  insert into public.club_mitglieder (nutzer, club_id) values (uid, p_club);
  perform public.club_meldung(p_club, '➡️ ' || public.club_name_von(uid) || ' ist dem Club beigetreten.');
end;
$$;

-- Verlassen: war man Anführer, übernimmt das am längsten dabei gewesene Mitglied.
-- Verlässt das letzte Mitglied den Club, wird er gelöscht.
create or replace function public.club_verlassen()
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  c uuid;
  war_anfuehrer boolean;
  nachfolger uuid;
begin
  if uid is null then raise exception 'Bitte zuerst anmelden'; end if;
  select club_id into c from public.club_mitglieder where nutzer = uid;
  if c is null then return; end if;
  select anfuehrer = uid into war_anfuehrer from public.clubs where id = c;
  delete from public.club_mitglieder where nutzer = uid;
  if not exists (select 1 from public.club_mitglieder where club_id = c) then
    delete from public.clubs where id = c;
    return;
  end if;
  perform public.club_meldung(c, '⬅️ ' || public.club_name_von(uid) || ' hat den Club verlassen.');
  if coalesce(war_anfuehrer, false) then
    select nutzer into nachfolger from public.club_mitglieder where club_id = c order by beigetreten, nutzer limit 1;
    update public.clubs set anfuehrer = nachfolger where id = c;
    perform public.club_meldung(c, '👑 ' || public.club_name_von(nachfolger) || ' führt den Club jetzt an.');
  end if;
end;
$$;

create or replace function public.club_anfuehrer_uebergeben(p_neu uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  c uuid;
begin
  select id into c from public.clubs where anfuehrer = uid;
  if uid is null or c is null then raise exception 'Nur der Clubanführer kann den Titel weitergeben.'; end if;
  if p_neu = uid then return; end if;
  if not exists (select 1 from public.club_mitglieder where nutzer = p_neu and club_id = c) then
    raise exception 'Diese Person ist nicht im Club.';
  end if;
  update public.clubs set anfuehrer = p_neu where id = c;
  perform public.club_meldung(c, '👑 ' || public.club_name_von(uid) || ' hat die Clubführung an ' || public.club_name_von(p_neu) || ' übergeben.');
end;
$$;

create or replace function public.club_bearbeiten(p_beschreibung text, p_symbol text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); c uuid;
begin
  select id into c from public.clubs where anfuehrer = uid;
  if uid is null or c is null then raise exception 'Nur der Clubanführer kann den Club bearbeiten.'; end if;
  update public.clubs
     set beschreibung = nullif(btrim(coalesce(p_beschreibung, '')), ''),
         symbol = coalesce(nullif(btrim(p_symbol), ''), symbol)
   where id = c;
end;
$$;

create or replace function public.club_schreiben(p_text text)
returns public.club_nachrichten language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  c uuid;
  zeile public.club_nachrichten;
begin
  select club_id into c from public.club_mitglieder where nutzer = uid;
  if uid is null or c is null then raise exception 'Nur Clubmitglieder können hier schreiben.'; end if;
  if char_length(btrim(coalesce(p_text, ''))) = 0 then raise exception 'Die Nachricht ist leer.'; end if;
  if (select count(*) from public.club_nachrichten where autor = uid and erstellt > now() - interval '1 minute') >= 15 then
    raise exception 'Zu viele Nachrichten – bitte kurz warten';
  end if;
  insert into public.club_nachrichten (club_id, autor, art, text)
  values (c, uid, 'text', left(btrim(p_text), 1000)) returning * into zeile;
  return zeile;
end;
$$;

revoke all on function public.club_gruenden(text, text, text), public.club_beitreten(uuid), public.club_verlassen(),
                       public.club_anfuehrer_uebergeben(uuid), public.club_bearbeiten(text, text), public.club_schreiben(text)
  from public, anon;
grant execute on function public.club_gruenden(text, text, text), public.club_beitreten(uuid), public.club_verlassen(),
                          public.club_anfuehrer_uebergeben(uuid), public.club_bearbeiten(text, text), public.club_schreiben(text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Öffentliche Profil-Infos (nur für Angemeldete)
--   avatar_url ist leer, wenn das Bild auf "privat" steht (außer für einen selbst)
--   online = in den letzten 2,5 Minuten aktiv
-- ---------------------------------------------------------------------------
drop function if exists public.profilnamen(uuid[]);
create function public.profilnamen(ids uuid[])
returns table (id uuid, name text, namensstil jsonb, avatar_url text, online boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.namensstil,
         case when p.avatar_privat and p.id <> auth.uid() then null else p.avatar_url end,
         coalesce(p.zuletzt_aktiv > now() - interval '150 seconds', false)
  from public.profile p where p.id = any(ids) and auth.uid() is not null;
$$;

drop function if exists public.profil_nach_name(text);
create function public.profil_nach_name(p_name text)
returns table (id uuid, name text, erstellt timestamptz, namensstil jsonb, avatar_url text, online boolean, bio jsonb,
               club_id uuid, club_name text, club_symbol text, ist_anfuehrer boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.erstellt, p.namensstil,
         case when p.avatar_privat and p.id <> auth.uid() then null else p.avatar_url end,
         coalesce(p.zuletzt_aktiv > now() - interval '150 seconds', false),
         p.bio, c.id, c.name, c.symbol, coalesce(c.anfuehrer = p.id, false)
  from public.profile p
  left join public.club_mitglieder m on m.nutzer = p.id
  left join public.clubs c on c.id = m.club_id
  where lower(p.name) = lower(p_name) and auth.uid() is not null;
$$;

create or replace function public.mitglieder()
returns table (id uuid, name text, erstellt timestamptz, namensstil jsonb, avatar_url text, online boolean,
               club_id uuid, club_name text, club_symbol text, ist_anfuehrer boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.erstellt, p.namensstil,
         case when p.avatar_privat and p.id <> auth.uid() then null else p.avatar_url end,
         coalesce(p.zuletzt_aktiv > now() - interval '150 seconds', false),
         c.id, c.name, c.symbol, coalesce(c.anfuehrer = p.id, false)
  from public.profile p
  left join public.club_mitglieder m on m.nutzer = p.id
  left join public.clubs c on c.id = m.club_id
  where auth.uid() is not null
  order by lower(p.name)
  limit 1000;
$$;

revoke all on function public.profilnamen(uuid[]), public.profil_nach_name(text), public.mitglieder() from public, anon;
grant execute on function public.profilnamen(uuid[]), public.profil_nach_name(text), public.mitglieder() to authenticated;
