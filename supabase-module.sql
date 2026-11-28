-- ============================================================================
--  SYNTHORA – Ergänzung für persönliche Module (Finanzen, Wetter, …)
--  Einmal im Supabase "SQL Editor" ausführen (New query -> einfügen -> Run).
--  Voraussetzung: supabase-konten.sql wurde schon ausgeführt.
-- ============================================================================
--
--  Was macht das?
--  Jede Seite (Startseite, Finanzen, Wetter, …) speichert nur IHREN Teil der
--  Einstellungen, z. B. { "finanzen": {...} }. Diese Funktion mischt den Teil in
--  die vorhandenen Einstellungen, statt alles zu überschreiben. So geht nichts
--  verloren, auch wenn mehrere Seiten gleichzeitig offen sind.
--
--  Sicherheit: Die Funktion läuft mit den Rechten des angemeldeten Nutzers
--  (security invoker). Es gelten also dieselben Regeln wie bisher: jeder kann
--  nur sein EIGENES Profil ändern.
-- ============================================================================

create or replace function public.einstellungen_mischen(teil jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  update public.profile
     set einstellungen = einstellungen || teil
   where id = (select auth.uid())
     and jsonb_typeof(teil) = 'object'
  returning einstellungen;
$$;

revoke all on function public.einstellungen_mischen(jsonb) from public, anon;
grant execute on function public.einstellungen_mischen(jsonb) to authenticated;
