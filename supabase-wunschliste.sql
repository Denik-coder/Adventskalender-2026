-- ============================================================================
--  SYNTHORA – Wunschlisten (mehrere Listen pro Konto, Bilder-Upload)
--  Einmal im Supabase "SQL Editor" ausführen (New query -> einfügen -> Run).
--  Voraussetzung: supabase-konten.sql wurde schon ausgeführt.
-- ============================================================================
--
--  Was wird angelegt?
--   * Tabelle wunschlisten  – die Listen (z. B. "Weihnachten 2026")
--   * Tabelle wuensche      – die einzelnen Wünsche einer Liste
--   * Speicher "wunschbilder" für hochgeladene Bilder (max. 5 MB pro Bild)
--
--  Regeln (Row Level Security):
--   * Jeder sieht, ändert und löscht nur SEINE Listen und Wünsche.
--   * Vorbereitet für die Community: Listen mit "oeffentlich = true" dürfen
--     alle LESEN (nie ändern). Standard ist "privat".
--   * Bilder: jeder lädt nur in seinen eigenen Ordner hoch; ansehen kann sie
--     jeder, der den Link kennt (nötig, damit sie auf der Seite erscheinen).
-- ============================================================================


-- ---------------------------------------------------------------------------
-- Tabelle: Wunschlisten
-- ---------------------------------------------------------------------------
create table if not exists public.wunschlisten (
  id            uuid primary key default gen_random_uuid(),
  besitzer      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titel         text not null,
  emoji         text not null default '🎁',
  beschreibung  text,
  oeffentlich   boolean not null default false,
  position      integer not null default 0,
  erstellt      timestamptz not null default now(),
  geaendert     timestamptz not null default now(),

  constraint wl_titel_laenge  check (char_length(titel) between 1 and 60),
  constraint wl_emoji_laenge  check (char_length(emoji) between 1 and 8),
  constraint wl_beschr_laenge check (beschreibung is null or char_length(beschreibung) <= 300)
);
create index if not exists wunschlisten_besitzer_idx on public.wunschlisten (besitzer, position);
create index if not exists wunschlisten_oeffentlich_idx on public.wunschlisten (oeffentlich) where oeffentlich;


-- ---------------------------------------------------------------------------
-- Tabelle: Wünsche
-- ---------------------------------------------------------------------------
create table if not exists public.wuensche (
  id         uuid primary key default gen_random_uuid(),
  liste_id   uuid not null references public.wunschlisten (id) on delete cascade,
  besitzer   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null,
  link       text,
  preis      numeric(10, 2),
  waehrung   text not null default 'EUR',
  bild_url   text,
  notiz      text,
  top        boolean not null default false,
  erfuellt   boolean not null default false,
  position   integer not null default 0,
  erstellt   timestamptz not null default now(),
  geaendert  timestamptz not null default now(),

  constraint w_name_laenge  check (char_length(name) between 1 and 160),
  constraint w_link_format  check (link is null or (char_length(link) <= 2000 and link ~* '^https?://')),
  constraint w_bild_format  check (bild_url is null or (char_length(bild_url) <= 2000 and (bild_url ~* '^https?://' or bild_url ~ '^bilder/[A-Za-z0-9._-]+$'))),
  constraint w_notiz_laenge check (notiz is null or char_length(notiz) <= 600),
  constraint w_preis_bereich check (preis is null or (preis >= 0 and preis < 100000000)),
  constraint w_waehrung     check (waehrung ~ '^[A-Z]{3}$')
);
create index if not exists wuensche_liste_idx on public.wuensche (liste_id, position);
create index if not exists wuensche_besitzer_idx on public.wuensche (besitzer);


-- ---------------------------------------------------------------------------
-- Regeln (Row Level Security)
-- ---------------------------------------------------------------------------
alter table public.wunschlisten enable row level security;
alter table public.wuensche     enable row level security;

drop policy if exists "Listen lesen"     on public.wunschlisten;
drop policy if exists "Listen anlegen"   on public.wunschlisten;
drop policy if exists "Listen aendern"   on public.wunschlisten;
drop policy if exists "Listen loeschen"  on public.wunschlisten;
drop policy if exists "Wuensche lesen"    on public.wuensche;
drop policy if exists "Wuensche anlegen"  on public.wuensche;
drop policy if exists "Wuensche aendern"  on public.wuensche;
drop policy if exists "Wuensche loeschen" on public.wuensche;

-- eigene Listen + öffentliche Listen lesen
create policy "Listen lesen" on public.wunschlisten for select to anon, authenticated
  using (oeffentlich or besitzer = (select auth.uid()));
create policy "Listen anlegen" on public.wunschlisten for insert to authenticated
  with check (besitzer = (select auth.uid()));
create policy "Listen aendern" on public.wunschlisten for update to authenticated
  using (besitzer = (select auth.uid())) with check (besitzer = (select auth.uid()));
create policy "Listen loeschen" on public.wunschlisten for delete to authenticated
  using (besitzer = (select auth.uid()));

-- Wünsche: lesen, wenn die Liste einem selbst gehört oder öffentlich ist
create policy "Wuensche lesen" on public.wuensche for select to anon, authenticated
  using (
    besitzer = (select auth.uid())
    or exists (select 1 from public.wunschlisten l where l.id = liste_id and l.oeffentlich)
  );
-- anlegen/ändern nur in EIGENEN Listen
create policy "Wuensche anlegen" on public.wuensche for insert to authenticated
  with check (
    besitzer = (select auth.uid())
    and exists (select 1 from public.wunschlisten l where l.id = liste_id and l.besitzer = (select auth.uid()))
  );
create policy "Wuensche aendern" on public.wuensche for update to authenticated
  using (besitzer = (select auth.uid()))
  with check (
    besitzer = (select auth.uid())
    and exists (select 1 from public.wunschlisten l where l.id = liste_id and l.besitzer = (select auth.uid()))
  );
create policy "Wuensche loeschen" on public.wuensche for delete to authenticated
  using (besitzer = (select auth.uid()));

-- Zugriffsrechte ausdrücklich vergeben
grant usage on schema public to anon, authenticated;
revoke all on public.wunschlisten, public.wuensche from anon, authenticated;
grant select on public.wunschlisten, public.wuensche to anon;
grant select, insert, update, delete on public.wunschlisten, public.wuensche to authenticated;


-- ---------------------------------------------------------------------------
-- "geändert"-Zeitstempel automatisch setzen + Größenbremse
-- ---------------------------------------------------------------------------
create or replace function public.wunsch_geaendert()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.geaendert := now();
  return new;
end;
$$;
drop trigger if exists wunschlisten_geaendert on public.wunschlisten;
create trigger wunschlisten_geaendert before update on public.wunschlisten
  for each row execute function public.wunsch_geaendert();
drop trigger if exists wuensche_geaendert on public.wuensche;
create trigger wuensche_geaendert before update on public.wuensche
  for each row execute function public.wunsch_geaendert();

-- höchstens 50 Listen und 1000 Wünsche pro Konto (Schutz vor Missbrauch)
create or replace function public.wunsch_grenze()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'wunschlisten'
     and (select count(*) from public.wunschlisten where besitzer = new.besitzer) >= 50 then
    raise exception 'Maximal 50 Wunschlisten pro Konto';
  end if;
  if tg_table_name = 'wuensche'
     and (select count(*) from public.wuensche where besitzer = new.besitzer) >= 1000 then
    raise exception 'Maximal 1000 Wünsche pro Konto';
  end if;
  return new;
end;
$$;
drop trigger if exists wunschlisten_grenze on public.wunschlisten;
create trigger wunschlisten_grenze before insert on public.wunschlisten
  for each row execute function public.wunsch_grenze();
drop trigger if exists wuensche_grenze on public.wuensche;
create trigger wuensche_grenze before insert on public.wuensche
  for each row execute function public.wunsch_grenze();


-- ---------------------------------------------------------------------------
-- Bilder-Speicher "wunschbilder"
-- Pfad je Bild:  <Nutzer-ID>/<Zufallsname>.jpg
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wunschbilder', 'wunschbilder', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Wunschbilder hochladen"  on storage.objects;
drop policy if exists "Wunschbilder aendern"    on storage.objects;
drop policy if exists "Wunschbilder loeschen"   on storage.objects;

create policy "Wunschbilder hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'wunschbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Wunschbilder aendern" on storage.objects for update to authenticated
  using (bucket_id = 'wunschbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Wunschbilder loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'wunschbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Lesen braucht keine Regel: der Speicher ist "public", Bilder sind über ihren Link erreichbar.
