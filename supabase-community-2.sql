-- ============================================================================
--  SYNTHORA – Community, Teil 2
--  Einmal im Supabase "SQL Editor" ausführen (New query -> einfügen -> Run).
--  Voraussetzung: supabase-community.sql wurde schon ausgeführt.
-- ============================================================================
--
--  Neu:
--   * profile.namensstil     – Farben für den leuchtenden Namen (Rahmen, Schrift, Leuchten)
--                              Für andere sichtbar NUR über profilnamen() (Name + Stil),
--                              die übrigen Einstellungen bleiben privat.
--   * wunschlisten.herkunft  – übernommene Listen ("von Lena, aus 'Geburtstag'")
--   * wuensche.herkunft      – übernommene einzelne Wünsche
-- ============================================================================

-- Namensstil -----------------------------------------------------------------
alter table public.profile add column if not exists namensstil jsonb;
alter table public.profile drop constraint if exists profil_namensstil_groesse;
alter table public.profile add constraint profil_namensstil_groesse
  check (namensstil is null or (jsonb_typeof(namensstil) = 'object' and pg_column_size(namensstil) < 2000));
grant update (namensstil) on public.profile to authenticated;

drop function if exists public.profilnamen(uuid[]);
create function public.profilnamen(ids uuid[])
returns table (id uuid, name text, namensstil jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.namensstil from public.profile p where p.id = any(ids) and auth.uid() is not null;
$$;

drop function if exists public.profil_nach_name(text);
create function public.profil_nach_name(p_name text)
returns table (id uuid, name text, erstellt timestamptz, namensstil jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.erstellt, p.namensstil from public.profile p
  where lower(p.name) = lower(p_name) and auth.uid() is not null;
$$;

revoke all on function public.profilnamen(uuid[]), public.profil_nach_name(text) from public, anon;
grant execute on function public.profilnamen(uuid[]), public.profil_nach_name(text) to authenticated;

-- Name des Listen-Besitzers bei per Link geteilten Listen bleibt wie bisher (liste_per_link).

-- Herkunft übernommener Listen und Wünsche ----------------------------------
alter table public.wunschlisten add column if not exists herkunft jsonb;
alter table public.wuensche     add column if not exists herkunft jsonb;
alter table public.wunschlisten drop constraint if exists wl_herkunft;
alter table public.wunschlisten add constraint wl_herkunft
  check (herkunft is null or (jsonb_typeof(herkunft) = 'object' and pg_column_size(herkunft) < 1000));
alter table public.wuensche drop constraint if exists w_herkunft;
alter table public.wuensche add constraint w_herkunft
  check (herkunft is null or (jsonb_typeof(herkunft) = 'object' and pg_column_size(herkunft) < 1000));

-- Spaltenrechte: herkunft darf man beim Anlegen setzen (Wünsche hatten schon alle Rechte)
revoke insert on public.wunschlisten from authenticated;
grant insert (titel, emoji, beschreibung, position, herkunft) on public.wunschlisten to authenticated;

-- Übernommene Listen kann man nicht veröffentlichen (es sind ja nicht die eigenen Wünsche)
drop policy if exists "Beitraege anlegen" on public.beitraege;
create policy "Beitraege anlegen" on public.beitraege for insert to authenticated
  with check (
    besitzer = (select auth.uid())
    and (liste_id is null or exists (
      select 1 from public.wunschlisten l
      where l.id = liste_id and l.besitzer = (select auth.uid()) and l.herkunft is null))
  );
