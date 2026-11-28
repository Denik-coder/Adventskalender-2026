-- ============================================================================
--  SYNTHORA – Community
--  Einmal im Supabase "SQL Editor" ausführen (New query -> einfügen -> Run).
--  Voraussetzung: supabase-konten.sql, supabase-module.sql, supabase-wunschliste.sql
-- ============================================================================
--
--  Was wird angelegt?
--   * beitraege          – veröffentlichte Wunschlisten, Finanz-Auswahl, Wetter-Orte, Dashboard-Looks
--   * beitrag_likes      – ❤️ für Beiträge
--   * kommentare         – Kommentare zu Beiträgen
--   * kommentar_likes    – ❤️ für Kommentare
--   * reservierungen     – „Ich schenke das“ (der Besitzer der Liste sieht NIE, was reserviert ist)
--   * Teilen per Link    – Spalte teil_token in wunschlisten + Funktion liste_per_link()
--
--  Sichtbarkeit:
--   * Community (Beiträge, Kommentare, veröffentlichte Listen): nur für ANGEMELDETE Nutzer.
--   * Per Link geteilte Liste: jeder mit dem Link (auch ohne Konto) – nur lesen.
--   * Reservieren: nur angemeldet, nie bei eigenen Wünschen.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- Öffentliche Wunschlisten: ab jetzt nur noch für Angemeldete lesbar
-- ---------------------------------------------------------------------------
alter table public.wunschlisten add column if not exists teil_token uuid;
create unique index if not exists wunschlisten_teil_token_idx on public.wunschlisten (teil_token) where teil_token is not null;

drop policy if exists "Listen lesen"   on public.wunschlisten;
drop policy if exists "Wuensche lesen" on public.wuensche;
create policy "Listen lesen" on public.wunschlisten for select to authenticated
  using (besitzer = (select auth.uid()) or oeffentlich);
create policy "Wuensche lesen" on public.wuensche for select to authenticated
  using (
    besitzer = (select auth.uid())
    or exists (select 1 from public.wunschlisten l where l.id = liste_id and l.oeffentlich)
  );
revoke select on public.wunschlisten, public.wuensche from anon;

-- "oeffentlich" setzt nur noch die Datenbank selbst (über Beiträge), nicht die Webseite
revoke insert, update on public.wunschlisten from authenticated;
grant insert (titel, emoji, beschreibung, position) on public.wunschlisten to authenticated;
grant update (titel, emoji, beschreibung, position, teil_token) on public.wunschlisten to authenticated;


-- ---------------------------------------------------------------------------
-- Öffentliche Profil-Namen (nur Name + Mitglied seit, nur für Angemeldete)
-- ---------------------------------------------------------------------------
create or replace function public.profilnamen(ids uuid[])
returns table (id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name from public.profile p where p.id = any(ids) and auth.uid() is not null;
$$;

create or replace function public.profil_nach_name(p_name text)
returns table (id uuid, name text, erstellt timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.erstellt from public.profile p
  where lower(p.name) = lower(p_name) and auth.uid() is not null;
$$;

revoke all on function public.profilnamen(uuid[]), public.profil_nach_name(text) from public, anon;
grant execute on function public.profilnamen(uuid[]), public.profil_nach_name(text) to authenticated;


-- ---------------------------------------------------------------------------
-- Beiträge
-- ---------------------------------------------------------------------------
create table if not exists public.beitraege (
  id            uuid primary key default gen_random_uuid(),
  besitzer      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  art           text not null,
  titel         text not null,
  beschreibung  text,
  inhalt        jsonb not null default '{}'::jsonb,
  liste_id      uuid references public.wunschlisten (id) on delete cascade,
  likes         integer not null default 0,
  kommentare    integer not null default 0,
  erstellt      timestamptz not null default now(),
  geaendert     timestamptz not null default now(),

  constraint b_art          check (art in ('wunschliste', 'finanzen', 'wetter', 'dashboard')),
  constraint b_titel        check (char_length(titel) between 1 and 80),
  constraint b_beschreibung check (beschreibung is null or char_length(beschreibung) <= 500),
  constraint b_inhalt       check (jsonb_typeof(inhalt) = 'object' and pg_column_size(inhalt) < 30000),
  constraint b_liste        check ((art = 'wunschliste') = (liste_id is not null))
);
create unique index if not exists beitraege_liste_idx on public.beitraege (liste_id) where liste_id is not null;
create index if not exists beitraege_neu_idx on public.beitraege (erstellt desc);
create index if not exists beitraege_beliebt_idx on public.beitraege (likes desc, erstellt desc);
create index if not exists beitraege_besitzer_idx on public.beitraege (besitzer);

alter table public.beitraege enable row level security;
drop policy if exists "Beitraege lesen"    on public.beitraege;
drop policy if exists "Beitraege anlegen"  on public.beitraege;
drop policy if exists "Beitraege aendern"  on public.beitraege;
drop policy if exists "Beitraege loeschen" on public.beitraege;
create policy "Beitraege lesen" on public.beitraege for select to authenticated using (true);
create policy "Beitraege anlegen" on public.beitraege for insert to authenticated
  with check (
    besitzer = (select auth.uid())
    and (liste_id is null or exists (select 1 from public.wunschlisten l where l.id = liste_id and l.besitzer = (select auth.uid())))
  );
create policy "Beitraege aendern" on public.beitraege for update to authenticated
  using (besitzer = (select auth.uid())) with check (besitzer = (select auth.uid()));
create policy "Beitraege loeschen" on public.beitraege for delete to authenticated
  using (besitzer = (select auth.uid()));

revoke all on public.beitraege from anon, authenticated;
grant select, delete on public.beitraege to authenticated;
grant insert (art, titel, beschreibung, inhalt, liste_id) on public.beitraege to authenticated;
grant update (titel, beschreibung, inhalt) on public.beitraege to authenticated;   -- Zähler nur per Trigger


-- ---------------------------------------------------------------------------
-- Likes und Kommentare
-- ---------------------------------------------------------------------------
create table if not exists public.beitrag_likes (
  beitrag_id uuid not null references public.beitraege (id) on delete cascade,
  nutzer     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  erstellt   timestamptz not null default now(),
  primary key (beitrag_id, nutzer)
);
create table if not exists public.kommentare (
  id          uuid primary key default gen_random_uuid(),
  beitrag_id  uuid not null references public.beitraege (id) on delete cascade,
  besitzer    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text        text not null,
  likes       integer not null default 0,
  erstellt    timestamptz not null default now(),
  geaendert   timestamptz not null default now(),
  constraint k_text check (char_length(btrim(text)) between 1 and 1000)
);
create index if not exists kommentare_beitrag_idx on public.kommentare (beitrag_id, erstellt);
create table if not exists public.kommentar_likes (
  kommentar_id uuid not null references public.kommentare (id) on delete cascade,
  nutzer       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  erstellt     timestamptz not null default now(),
  primary key (kommentar_id, nutzer)
);

alter table public.beitrag_likes   enable row level security;
alter table public.kommentare      enable row level security;
alter table public.kommentar_likes enable row level security;

drop policy if exists "Likes lesen"   on public.beitrag_likes;
drop policy if exists "Likes setzen"  on public.beitrag_likes;
drop policy if exists "Likes loeschen" on public.beitrag_likes;
create policy "Likes lesen"    on public.beitrag_likes for select to authenticated using (nutzer = (select auth.uid()));
create policy "Likes setzen"   on public.beitrag_likes for insert to authenticated with check (nutzer = (select auth.uid()));
create policy "Likes loeschen" on public.beitrag_likes for delete to authenticated using (nutzer = (select auth.uid()));

drop policy if exists "Kommentare lesen"    on public.kommentare;
drop policy if exists "Kommentare schreiben" on public.kommentare;
drop policy if exists "Kommentare aendern"  on public.kommentare;
drop policy if exists "Kommentare loeschen" on public.kommentare;
create policy "Kommentare lesen" on public.kommentare for select to authenticated using (true);
create policy "Kommentare schreiben" on public.kommentare for insert to authenticated
  with check (besitzer = (select auth.uid()));
create policy "Kommentare aendern" on public.kommentare for update to authenticated
  using (besitzer = (select auth.uid())) with check (besitzer = (select auth.uid()));
-- löschen: eigener Kommentar ODER Kommentar unter dem eigenen Beitrag (Moderation)
create policy "Kommentare loeschen" on public.kommentare for delete to authenticated
  using (
    besitzer = (select auth.uid())
    or exists (select 1 from public.beitraege b where b.id = beitrag_id and b.besitzer = (select auth.uid()))
  );

drop policy if exists "KLikes lesen"   on public.kommentar_likes;
drop policy if exists "KLikes setzen"  on public.kommentar_likes;
drop policy if exists "KLikes loeschen" on public.kommentar_likes;
create policy "KLikes lesen"    on public.kommentar_likes for select to authenticated using (nutzer = (select auth.uid()));
create policy "KLikes setzen"   on public.kommentar_likes for insert to authenticated with check (nutzer = (select auth.uid()));
create policy "KLikes loeschen" on public.kommentar_likes for delete to authenticated using (nutzer = (select auth.uid()));

revoke all on public.beitrag_likes, public.kommentare, public.kommentar_likes from anon, authenticated;
grant select, delete on public.beitrag_likes, public.kommentar_likes, public.kommentare to authenticated;
grant insert (beitrag_id) on public.beitrag_likes to authenticated;
grant insert (kommentar_id) on public.kommentar_likes to authenticated;
grant insert (beitrag_id, text) on public.kommentare to authenticated;
grant update (text) on public.kommentare to authenticated;


-- ---------------------------------------------------------------------------
-- Trigger: Zähler, "veröffentlicht"-Status, Zeitstempel, Spam-Bremse
-- ---------------------------------------------------------------------------
create or replace function public.community_zaehler()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'beitrag_likes' then
    update public.beitraege set likes = greatest(0, likes + case when tg_op = 'INSERT' then 1 else -1 end)
     where id = coalesce(new.beitrag_id, old.beitrag_id);
  elsif tg_table_name = 'kommentar_likes' then
    update public.kommentare set likes = greatest(0, likes + case when tg_op = 'INSERT' then 1 else -1 end)
     where id = coalesce(new.kommentar_id, old.kommentar_id);
  elsif tg_table_name = 'kommentare' then
    update public.beitraege set kommentare = greatest(0, kommentare + case when tg_op = 'INSERT' then 1 else -1 end)
     where id = coalesce(new.beitrag_id, old.beitrag_id);
  end if;
  return null;
end;
$$;
drop trigger if exists zaehler on public.beitrag_likes;
create trigger zaehler after insert or delete on public.beitrag_likes for each row execute function public.community_zaehler();
drop trigger if exists zaehler on public.kommentar_likes;
create trigger zaehler after insert or delete on public.kommentar_likes for each row execute function public.community_zaehler();
drop trigger if exists zaehler on public.kommentare;
create trigger zaehler after insert or delete on public.kommentare for each row execute function public.community_zaehler();

-- Beitrag zu einer Wunschliste -> Liste wird öffentlich lesbar (und wieder privat beim Löschen)
create or replace function public.beitrag_liste_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.liste_id is not null then
    update public.wunschlisten set oeffentlich = true where id = new.liste_id;
  elsif tg_op = 'DELETE' and old.liste_id is not null then
    update public.wunschlisten set oeffentlich = false where id = old.liste_id;
  end if;
  return null;
end;
$$;
drop trigger if exists liste_status on public.beitraege;
create trigger liste_status after insert or delete on public.beitraege for each row execute function public.beitrag_liste_status();

drop trigger if exists beitraege_geaendert on public.beitraege;
create trigger beitraege_geaendert before update on public.beitraege for each row execute function public.wunsch_geaendert();
drop trigger if exists kommentare_geaendert on public.kommentare;
create trigger kommentare_geaendert before update on public.kommentare for each row execute function public.wunsch_geaendert();

-- Spam-Bremse: max. 10 Kommentare pro Minute, max. 100 Beiträge pro Konto
create or replace function public.community_grenze()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'kommentare'
     and (select count(*) from public.kommentare where besitzer = new.besitzer and erstellt > now() - interval '1 minute') >= 10 then
    raise exception 'Zu viele Kommentare – bitte kurz warten';
  end if;
  if tg_table_name = 'beitraege'
     and (select count(*) from public.beitraege where besitzer = new.besitzer) >= 100 then
    raise exception 'Maximal 100 Beiträge pro Konto';
  end if;
  return new;
end;
$$;
drop trigger if exists grenze on public.kommentare;
create trigger grenze before insert on public.kommentare for each row execute function public.community_grenze();
drop trigger if exists grenze on public.beitraege;
create trigger grenze before insert on public.beitraege for each row execute function public.community_grenze();


-- ---------------------------------------------------------------------------
-- „Ich schenke das“ – Reservierungen
-- Niemand liest die Tabelle direkt; alles läuft über die Funktionen unten.
-- Der Besitzer einer Liste bekommt NIE eine Auskunft über seine eigenen Wünsche.
-- ---------------------------------------------------------------------------
create table if not exists public.reservierungen (
  wunsch_id  uuid primary key references public.wuensche (id) on delete cascade,
  nutzer     uuid not null references auth.users (id) on delete cascade,
  erstellt   timestamptz not null default now()
);
alter table public.reservierungen enable row level security;
revoke all on public.reservierungen from anon, authenticated;

-- Darf der aktuelle Nutzer diesen Wunsch sehen/reservieren? (öffentlich oder per Link-Token)
create or replace function public.wunsch_zugriff(p_wunsch uuid, p_token uuid)
returns table (besitzer uuid, erlaubt boolean)
language sql stable security definer set search_path = '' as $$
  select w.besitzer, (l.oeffentlich and auth.uid() is not null) or (p_token is not null and l.teil_token = p_token)
  from public.wuensche w join public.wunschlisten l on l.id = w.liste_id
  where w.id = p_wunsch;
$$;
revoke all on function public.wunsch_zugriff(uuid, uuid) from public, anon, authenticated;

create or replace function public.wunsch_reservieren(p_wunsch uuid, p_an boolean, p_token uuid default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  ich uuid := auth.uid();
  z record;
  bisher uuid;
begin
  if ich is null then raise exception 'Bitte zuerst anmelden'; end if;
  select * into z from public.wunsch_zugriff(p_wunsch, p_token);
  if not found or not z.erlaubt then raise exception 'Diese Liste ist nicht freigegeben'; end if;
  if z.besitzer = ich then raise exception 'Eigene Wünsche kann man nicht reservieren'; end if;

  select nutzer into bisher from public.reservierungen where wunsch_id = p_wunsch;
  if p_an then
    if bisher is not null and bisher <> ich then return 'vergeben'; end if;
    if (select count(*) from public.reservierungen where nutzer = ich) >= 200 then raise exception 'Maximal 200 Reservierungen'; end if;
    insert into public.reservierungen (wunsch_id, nutzer) values (p_wunsch, ich) on conflict (wunsch_id) do nothing;
    return 'reserviert';
  else
    delete from public.reservierungen where wunsch_id = p_wunsch and nutzer = ich;
    return 'frei';
  end if;
end;
$$;

-- Status für eine Liste von Wünschen – nur für Angemeldete und nie für eigene Wünsche
-- (sonst könnte der Besitzer seine eigene Liste ausgeloggt per Link öffnen und die Überraschung sehen)
create or replace function public.reservierung_status(p_ids uuid[], p_token uuid default null)
returns table (wunsch_id uuid, reserviert boolean, von_mir boolean)
language sql stable security definer set search_path = '' as $$
  select w.id, r.wunsch_id is not null, coalesce(r.nutzer = auth.uid(), false)
  from public.wuensche w
  join public.wunschlisten l on l.id = w.liste_id
  left join public.reservierungen r on r.wunsch_id = w.id
  where w.id = any(p_ids)
    and auth.uid() is not null
    and w.besitzer <> auth.uid()
    and ((l.oeffentlich and auth.uid() is not null) or (p_token is not null and l.teil_token = p_token));
$$;

-- Liste per geheimem Link lesen (auch ohne Konto)
create or replace function public.liste_per_link(p_token uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'liste', jsonb_build_object('id', l.id, 'titel', l.titel, 'emoji', l.emoji, 'beschreibung', l.beschreibung,
                                'besitzer_name', (select p.name from public.profile p where p.id = l.besitzer)),
    'ist_besitzer', l.besitzer = auth.uid(),
    'wuensche', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', w.id, 'name', w.name, 'link', w.link, 'preis', w.preis, 'bild_url', w.bild_url,
               'notiz', w.notiz, 'top', w.top, 'erfuellt', w.erfuellt, 'position', w.position, 'erstellt', w.erstellt)
             order by w.erfuellt, w.top desc, w.position, w.erstellt)
      from public.wuensche w where w.liste_id = l.id), '[]'::jsonb)
  )
  from public.wunschlisten l
  where p_token is not null and l.teil_token = p_token;
$$;

revoke all on function public.wunsch_reservieren(uuid, boolean, uuid), public.reservierung_status(uuid[], uuid), public.liste_per_link(uuid) from public;
grant execute on function public.wunsch_reservieren(uuid, boolean, uuid) to authenticated;
grant execute on function public.reservierung_status(uuid[], uuid) to authenticated;
grant execute on function public.liste_per_link(uuid) to anon, authenticated;


-- ---------------------------------------------------------------------------
-- Bilder: wird ein Bild noch von irgendeinem Wunsch benutzt? (z. B. von einer Kopie)
-- Verhindert, dass beim Löschen eines Wunsches das Bild einer übernommenen Kopie verschwindet.
-- ---------------------------------------------------------------------------
create or replace function public.bild_noch_benutzt(p_url text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.wuensche where bild_url = p_url);
$$;
revoke all on function public.bild_noch_benutzt(text) from public, anon;
grant execute on function public.bild_noch_benutzt(text) to authenticated;
