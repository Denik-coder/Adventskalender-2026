-- ============================================================================
--  SYNTHORA – Benutzerkonten (Name + Passwort)
--  Einmal im Supabase-Projekt ausführen. Danach kann sich jeder auf der
--  Startseite registrieren, einloggen und sein Dashboard anpassen.
-- ============================================================================
--
--  SO GEHT ES:
--
--  1. Supabase-Projekt öffnen -> links "Authentication" -> "Sign In / Providers"
--     -> "Email": den Schalter "Confirm email" AUSSCHALTEN und speichern.
--     (Wir verwenden keine echten E-Mail-Adressen, nur Name + Passwort.)
--
--  2. Links "SQL Editor" -> "New query". Den kompletten Inhalt dieser Datei
--     hineinkopieren und auf "Run" klicken. Es sollte "Success" erscheinen.
--
--  3. Links "Project Settings" -> "API" (bzw. "Data API" / "API Keys"):
--
--       Project URL        z. B.  https://abcdefgh.supabase.co
--       anon public key    ein langer Text, beginnt mit  eyJ...
--                          (oder neuer: "publishable key", beginnt mit sb_publishable_)
--
--  4. Beide Werte ganz oben in synthora-konto.js bei SYNTHORA_SUPABASE eintragen.
--
--  WICHTIG ZUM SCHLÜSSEL:
--  Nur den "anon public" / "publishable" Schlüssel verwenden. Der darf in der
--  Webseite stehen, weil die Regeln unten (Row Level Security) festlegen, dass
--  jeder nur sein EIGENES Profil lesen und ändern kann.
--  Den "service_role" / "secret" Schlüssel NIE in die Seite schreiben.
--
--  PASSWORT VERGESSEN?
--  Gibt es (noch) nicht per Mail. Als Admin: "Authentication" -> "Users" ->
--  Nutzer anklicken -> neues Passwort setzen.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- Tabelle: ein Profil pro Konto
-- ---------------------------------------------------------------------------
create table if not exists public.profile (
  id             uuid primary key references auth.users (id) on delete cascade,
  name           text        not null,
  einstellungen  jsonb       not null default '{}'::jsonb,
  erstellt       timestamptz not null default now(),
  geaendert      timestamptz not null default now(),

  constraint profil_name_format check (name ~ '^[A-Za-z0-9ÄÖÜäöüß._-]{3,20}$'),
  constraint profil_einstellungen_groesse check (pg_column_size(einstellungen) < 20000)
);

-- Namen sind eindeutig, egal ob groß oder klein geschrieben
create unique index if not exists profil_name_eindeutig on public.profile (lower(name));


-- ---------------------------------------------------------------------------
-- Regeln (Row Level Security): jeder sieht und ändert nur sein eigenes Profil
-- ---------------------------------------------------------------------------
alter table public.profile enable row level security;

drop policy if exists "eigenes Profil lesen"   on public.profile;
drop policy if exists "eigenes Profil ändern"  on public.profile;

create policy "eigenes Profil lesen" on public.profile
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "eigenes Profil ändern" on public.profile
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Kein insert/delete von der Webseite aus: das Profil legt der Trigger unten an,
-- gelöscht wird es automatisch mit dem Konto.

-- Zugriffsrechte ausdrücklich vergeben (das Projekt gibt neuen Tabellen nicht automatisch API-Zugriff).
-- Nur die Einstellungen dürfen von der Webseite aus geändert werden, nicht der Name/die ID.
grant usage on schema public to anon, authenticated;
revoke all on public.profile from anon, authenticated;
grant  select on public.profile to authenticated;
grant  update (einstellungen) on public.profile to authenticated;


-- ---------------------------------------------------------------------------
-- "geändert"-Zeitstempel automatisch setzen
-- ---------------------------------------------------------------------------
create or replace function public.profil_geaendert()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.geaendert := now();
  return new;
end;
$$;

drop trigger if exists profil_geaendert on public.profile;
create trigger profil_geaendert before update on public.profile
  for each row execute function public.profil_geaendert();


-- ---------------------------------------------------------------------------
-- Beim Registrieren automatisch ein Profil anlegen
-- (der Name kommt aus den Metadaten, die die Webseite mitschickt)
-- ---------------------------------------------------------------------------
create or replace function public.neues_konto()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profile (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists neues_konto on auth.users;
create trigger neues_konto after insert on auth.users
  for each row execute function public.neues_konto();
