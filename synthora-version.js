/* =====================================================================
   Synthora – Version & Neuigkeiten
   ---------------------------------------------------------------------
   VERSIONSNUMMER (Semantic Versioning):  HAUPT.FUNKTION.FEHLERBEHEBUNG
     * 0.x.y  = Beta: Synthora wächst noch, Dinge können sich ändern
     * neue Funktionen       -> mittlere Zahl +1, letzte auf 0   (0.9.0 -> 0.10.0)
     * nur Fehlerbehebungen  -> letzte Zahl +1                   (0.9.0 -> 0.9.1)
     * 1.0.0                 = erste stabile Version („fertig“)
   BEI JEDEM UPDATE: oben in LOG einen Eintrag ergänzen und VERSION erhöhen.
   ---------------------------------------------------------------------
   * Abzeichen „v0.9.0 Beta“ oben rechts (Element #versionAbzeichen): Leuchten + Feuerwerk
   * Angemeldete sehen nach einem Update beim Start „Was ist neu“
     – Schließen: kommt beim nächsten Start wieder
     – „Gelesen“ ankreuzen + Schließen: erst wieder beim nächsten Update
     gemerkt wird das im Konto: einstellungen.neuigkeiten.gemerkt
   * SynthoraVersion.verlauf() zeigt alle Versionen
   ===================================================================== */
window.SynthoraVersion = (function () {
  'use strict';
  var VERSION = '0.19.0';
  var KANAL = 'Beta';

  /* Neueste Version zuerst. art: 'funktion' (neue Funktionen) | 'fix' (Fehlerbehebungen) | 'gross' (großes Update)
     farbe: zwei Farben für den Verlauf der Überschrift */
  var LOG = [
    {
      v: '0.19.0', datum: '2026-12-30', art: 'funktion', titel: 'Synthora als App', farbe: ['#5ee7f2', '#a98bff'],
      einleitung: 'Installiere Synthora auf Handy und Computer: eigenes Symbol, offline nutzbar und mit Erinnerungen.',
      punkte: [
        { icon: '📱', titel: 'Installieren',
          text: 'Synthora bekommt ein eigenes Symbol und startet ohne Browserleiste. Drück lange auf das Symbol für Schnellzugriffe wie Semesterplaner oder Snake.',
          wo: 'Name → 📱 App' },
        { icon: '📴', titel: 'Geht auch offline',
          text: 'Startseite, Semesterplaner, Snake, Rex und jede schon geöffnete Seite funktionieren ohne Internet. Du bleibst dabei angemeldet.',
          wo: 'Startseite', link: 'hauptseite.html', linkText: 'Zur Startseite' },
        { icon: '⏰', titel: 'Erinnerungen',
          text: 'Leg eigene Erinnerungen an – einmal, täglich oder wöchentlich. Auf Wunsch kommt am Vorabend, was morgen im Semesterplan steht. Beides kommt auch an, wenn die App zu ist.',
          wo: 'Name → 📱 App → Mitteilungen' },
        { icon: '⚡', titel: 'Updates ohne Tricks',
          text: 'Neue Versionen sind beim nächsten Öffnen von selbst da. Strg+Umschalt+R brauchst du nicht mehr.',
          wo: 'überall' }
      ]
    },
    {
      v: '0.18.0', datum: '2026-12-29', art: 'funktion', titel: 'Startseite direkt mit der Maus anordnen & LEDs nach Original', farbe: ['#4df2e4', '#cc7cff'],
      einleitung: 'Schieb Überschrift, Würfel und Kacheln direkt auf der Startseite an ihren Platz – und entscheide selbst, was dort steht.',
      punkte: [
        { icon: '🖱️', titel: 'Frei verschieben',
          text: 'Einschalten, Objekte mit der Maus ziehen und an der Ecke größer oder kleiner machen. Sie rasten an der Bildschirmmitte und aneinander ein. „Fertig“ speichert und schaltet es wieder aus. Über die Vorschau geht es weiterhin auch.',
          wo: 'Name → ⚙️ Settings → 📐 Größe' },
        { icon: '👁️', titel: 'Anzeige selbst bestimmen',
          text: 'Den Knopf „Anpassen“, den Strich mit „Dashboard“ und den Text unter der Überschrift schaltest du jetzt einzeln ein und aus.',
          wo: 'Name → ⚙️ Settings → 🧩 Dashboard' },
        { icon: '💡', titel: 'Zwei Arten von LEDs',
          text: 'Die Leiterbahnen heißen jetzt „LEDs“. Neu ist „Original-Synthora“: Glasröhren mit breitem Lichtband und Glasknöpfen. Die bisherigen gibt es weiter als „Cyber-Röhren“ – du wechselst mit einem Klick.',
          wo: 'Name → ⚙️ Settings → 💡 LEDs' },
        { icon: '🌸', titel: 'Schwarze Orchideen als Standard',
          text: 'Wer noch keine eigenen Farben gewählt hat, sieht jetzt schwarze Orchideen mit schwarzen Blättern. Deine eigenen Farben bleiben.',
          wo: 'Startseite', link: 'hauptseite.html', linkText: 'Zur Startseite' },
        { icon: '🔧', titel: 'Behoben',
          text: '„Anpassen“ ließ sich nach dem Schließen der Settings manchmal nicht mehr anklicken. Die Zeile ganz unten bleibt jetzt fest an ihrem Platz.' }
      ]
    },
    {
      v: '0.17.0', datum: '2026-12-28', art: 'funktion', titel: 'Gestochen scharf, neue Leiterbahnen & Snake ohne Verzögerung', farbe: ['#5ee7f2', '#ff7ad1'],
      einleitung: 'Die Startseite ist schärfer und schneller da, die Leiterbahnen sind jetzt richtige Glasröhren – und Snake lenkt sofort.',
      punkte: [
        { icon: '🔍', titel: 'Schärfere Startseite',
          text: 'Kacheln und Würfel bleiben auch dann scharf, wenn du sie verschiebst oder vergrößerst. Der Würfel wird mit doppelter Auflösung gerechnet.',
          wo: 'Startseite', link: 'hauptseite.html', linkText: 'Zur Startseite' },
        { icon: '💡', titel: 'Leiterbahnen aus Glas',
          text: 'Größer, dicker und Bildpunkt für Bildpunkt berechnet: Glasröhren mit LED-Streifen, Reflexe, Schatten, mehr Farben und unbeleuchtete Abschnitte, in denen sich das Licht der Nachbarn spiegelt.',
          wo: 'Name → ⚙️ Settings → 💡 Leiterbahnen' },
        { icon: '🌸', titel: 'Vollere Orchideen',
          text: 'Unten rechts wachsen drei, unten links zwei Blüten mehr – jede in eigener Größe und so angeordnet, dass man ihre Mitte sieht. Auch das Laub ist besser zu sehen.',
          wo: 'Startseite' },
        { icon: '🍎', titel: 'Snake lenkt sofort',
          text: 'Die Schlange wartet nicht mehr auf den nächsten Takt, sondern biegt direkt beim Tastendruck ab – auch noch ganz kurz vor der Wand.',
          wo: 'Startseite → Zeitvertreib → Snake', link: 'snake.html', linkText: 'Snake spielen' },
        { icon: '🧩', titel: 'Startseite ohne Kacheln',
          text: 'Blendest du alle Kacheln aus, verschwinden auch „Dashboard“ und der Hinweis – und in der Vorschau unter „Größe“ sind sie ebenfalls weg. Zurück holst du sie jederzeit in den Settings.',
          wo: 'Name → ⚙️ Settings → 🧩 Dashboard' }
      ]
    },
    {
      v: '0.16.0', datum: '2026-12-28', art: 'funktion', titel: 'Spiel-Rekorde im Account', farbe: ['#5ee7f2', '#a98bff'],
      einleitung: 'Deine Rekorde in Snake und Rex wandern mit dir mit – auf jedem Gerät, auf dem du angemeldet bist.',
      punkte: [
        { icon: '🍎', titel: 'Snake-Rekord im Account',
          text: 'Angemeldet wird dein Rekord in deinem Account gespeichert. Ein höherer Rekord aus diesem Browser wird automatisch übernommen.',
          wo: 'Startseite → Zeitvertreib → Snake', link: 'snake.html', linkText: 'Snake spielen' },
        { icon: '🦖', titel: 'Rex-Rekord im Account',
          text: 'Genauso bei Rex. Ohne Internet merkt sich der Browser deinen Rekord und überträgt ihn, wenn du das Spiel das nächste Mal mit Internet öffnest.',
          wo: 'Startseite → Zeitvertreib → Rex', link: 'rex.html', linkText: 'Rex spielen' }
      ]
    },
    {
      v: '0.15.0', datum: '2026-12-26', art: 'funktion', titel: 'Startseite frei anordnen, größere Settings & schnellere Spiele', farbe: ['#5ee7f2', '#ffb13b'],
      einleitung: 'Überschrift, Würfel und Kacheln rücken zusammen und lassen sich frei anordnen – dazu ein großes Settings-Fenster und zwei neu gebaute Spiele.',
      punkte: [
        { icon: '🧲', titel: 'Kompakte Startseite',
          text: 'Überschrift und Würfel stehen jetzt eng beieinander, und die Kacheln rücken näher heran – keine großen Lücken mehr zwischen den Orchideen.',
          wo: 'Startseite', link: 'hauptseite.html', linkText: 'Zur Startseite' },
        { icon: '✋', titel: 'Größe & Anordnung',
          text: 'Stell Überschrift, Würfel und Kacheln einzeln größer oder kleiner und zieh sie in der Vorschau an ihren Platz (die Kacheln bewegen sich gemeinsam). Ein Knopf setzt die Positionen zurück.',
          wo: 'Name → ⚙️ Settings → 📐 Größe' },
        { icon: '🪟', titel: 'Großes Settings-Fenster',
          text: 'Die Settings sind deutlich breiter und höher, die Vorschauen entsprechend groß – und jeder Reiter hat genau dieselbe Fenstergröße, nichts springt mehr beim Durchklicken.',
          wo: 'Name → ⚙️ Settings' },
        { icon: '🍎', titel: 'Snake neu',
          text: 'Eine freundliche Comic-Schlange mit großen Augen gleitet flüssig über die Wiese. Steuerung reagiert sofort: schnell gedrückte Richtungen gehen nicht mehr verloren, Wischen zählt schon während der Bewegung.',
          wo: 'Startseite → Zeitvertreib → Snake', link: 'snake.html', linkText: 'Snake spielen' },
        { icon: '🦖', titel: 'Rex neu',
          text: 'Ein echt gemalter Tyrannosaurus rennt durch eine Urzeit-Landschaft über Felsen und Baumstümpfe, Flugsaurier fliegen vorbei. Springen reagiert im nächsten Bild, auch kurz vor der Landung gedrückt; kurz drücken = kleiner Sprung, lang = großer.',
          wo: 'Startseite → Zeitvertreib → Rex', link: 'rex.html', linkText: 'Rex spielen' },
        { icon: '🔧', titel: 'Behoben',
          text: 'Mit kleiner eingestellter Startseite wurde die Kopfleiste schmaler – „Wunschliste“ war abgeschnitten und „Community“ verschwand. Die Kopfleiste ist jetzt unabhängig von allen Personalisierungen.' }
      ]
    },
    {
      v: '0.14.0', datum: '2026-12-25', art: 'funktion', titel: 'Leuchtende Leiterbahnen, Blattfarben & ruhigere Bienen', farbe: ['#5ee7f2', '#b98bff'],
      einleitung: 'Oben links leuchtet es jetzt wie ein LED-Streifen, die Orchideen bekommen farbige Blätter – und auf dem Handy bleibt alles ruhig an seinem Platz.',
      punkte: [
        { icon: '💡', titel: 'Leuchtende Leiterbahnen',
          text: 'Das Muster oben links besteht jetzt aus Glasröhren, durch die Licht wandert wie bei einem LED-Streifen – mit leuchtenden Endkappen und feinen, eingeätzten Bahnen. Effekt (Lauflicht, Farbwelle, Atmen, Ruhig), Tempo, Helligkeit und Farben stellst du selbst ein.',
          wo: 'Startseite oben links · Name → ⚙️ Settings → 💡 Leiterbahnen', link: 'hauptseite.html', linkText: 'Zur Startseite' },
        { icon: '🍃', titel: 'Farbige Blätter',
          text: 'Auch die Blätter jeder Orchidee haben jetzt ihre eigene Farbe: natürliches Grün, Schwarz, Magenta, Violett gesprenkelt, Weiß oder Dunkelviolett mit weißem Rand – nach einem Foto echter Orchideenblätter, mit Mittelfalte, wachsigem Glanz und Flecken. Oder eine eigene Farbe.',
          wo: 'Settings → 🌸 Orchideen → 🍃 Blätter' },
        { icon: '🖼️', titel: 'Vorschau wie die echte Startseite',
          text: 'Die Vorschau zeigt jetzt die ganze Startseite als Standbild – Leiste, Leiterbahnen, Überschrift, Würfel, Kacheln und Orchideen. Tippe direkt auf Blüten oder Blätter: Die Auswahl leuchtet, alles andere tritt zurück, und eine Nahansicht zeigt die Details.',
          wo: 'Settings → 🌸 Orchideen' },
        { icon: '📐', titel: 'Größe einstellbar',
          text: 'Wie groß Überschrift, Würfel und Kacheln zwischen den Orchideen sind – und wie groß die Orchideen selbst –, stellst du jetzt mit zwei Reglern ein. Der Standard ist etwas kleiner als bisher.',
          wo: 'Settings → 📐 Größe' },
        { icon: '📱', titel: 'Ruhig auf dem Handy',
          text: 'Auf dem Handy haben die Orchideen feste Plätze in der Seite: die hängende neben dem Würfel, die beiden anderen in einem freien Streifen unter dem Text. Beim Scrollen springt nichts mehr, und kein Text wird verdeckt.',
          wo: 'Startseite auf dem Handy', link: 'hauptseite.html', linkText: 'Ansehen' },
        { icon: '🐝', titel: 'Bienen wie echte Bienen',
          text: 'Beim Landen bremsen Bienen weich ab, schweben kurz, strecken die Beine aus und legen die Flügel langsam an. Beim Abflug entfalten sie die Flügel, steigen sanft auf und beschleunigen erst dann. Beim Wenden drehen sie sich, statt umzuklappen.' }
      ]
    },
    {
      v: '0.13.0', datum: '2026-12-25', art: 'funktion', titel: 'Orchideen in deiner Farbe, flüssiger Wind & Euro/Dollar', farbe: ['#8a4cc6', '#5ee7f2'],
      einleitung: 'Die Startseite wird größer und ruhiger, die Orchideen tragen deine Farben – und im Finanz-Hub siehst du immer Euro und Dollar.',
      punkte: [
        { icon: '🌸', titel: 'Orchideen-Farben',
          text: 'Jede der drei Orchideen bekommt ihre eigene Farbe: echte Sorten nach Videos und Fotos – darunter die samtschwarze Orchidee mit violettem Saum –, Standardfarben oder deine selbst gemischte Farbe. Die Vorschau zeigt alle drei wie auf der Startseite.',
          wo: 'Name → ⚙️ Settings → 🌸 Orchideen' },
        { icon: '🍃', titel: 'Flüssige, echte Bewegung',
          text: 'Blätter, Stiele und Blüten schwingen jetzt wie echte Pflanzen nach, Böen schwellen weich an und wandern über den Bildschirm. Nichts ruckelt oder springt mehr, und die Bewegung wiederholt sich nie – auch nicht nach einer halben Stunde.',
          wo: 'Startseite', link: 'hauptseite.html', linkText: 'Zur Startseite' },
        { icon: '🐝', titel: 'Lebendigere Bienen',
          text: 'Bienen laufen mit sechs Beinen, putzen Fühler und Hinterleib, trinken mit dem Rüssel, drehen sich, ruhen auf Blättern, kreisen um Blüten, jagen sich, fliegen aus dem Bild und kommen wieder – und weichen deiner Maus aus.',
          wo: 'Startseite · Settings → 🐝 Bienen' },
        { icon: '💶', titel: 'Euro und Dollar zugleich',
          text: 'Bei Aktien und Krypto steht jeder Wert in beiden Währungen: die Hauptwährung groß, die andere in Klammern dahinter. Welche groß ist, schaltest du oben im Finanz-Hub um (€ Euro / $ Dollar).',
          wo: 'Finanz-Hub → oben rechts', link: 'finanzen.html', linkText: 'Zum Finanz-Hub' },
        { icon: '🖥️', titel: 'Größere Startseite',
          text: 'Überschrift, Würfel und Dashboard-Kacheln wachsen auf großen Bildschirmen mit, die Orchideen sind größer, und auf dem Handy ist alles neu angeordnet.' },
        { icon: '🔒', titel: 'Noch sicherer',
          text: 'Eine Sicherheitsrichtlinie erlaubt nur noch Skripte von Synthora und zwei fest geprüften Bibliotheken, deren Inhalt der Browser per Prüfsumme kontrolliert. Das Lesezeichen für die Wunschliste kann von einer Webseite nicht mehr umgeleitet werden.' }
      ]
    },
    {
      v: '0.12.0', datum: '2026-12-25', art: 'funktion', titel: 'Lebendige Orchideen, Bienen & Wind', farbe: ['#ff5ad8', '#5ee7f2'],
      einleitung: 'Die Startseite blüht auf: echte Phalaenopsis-Orchideen, die sich im Wind wiegen – mit Tautropfen und Honigbienen.',
      punkte: [
        { icon: '🌸', titel: 'Realistische Orchideen',
          text: 'Die Pflanzen auf der Startseite sind jetzt ausschließlich Orchideen (Phalaenopsis), gemalt nach echten Vorbildern: runde Blütenblätter mit feinen Adern und Sprenkeln, gestreifte Lippe mit gelbem Kallus, Knospen an der Rispenspitze, breite glänzende Blätter und Luftwurzeln. Alles bewegt sich – wie der Würfel.',
          wo: 'Startseite', link: 'hauptseite.html', linkText: 'Zur Startseite' },
        { icon: '💧', titel: 'Detailliertere Wassertropfen',
          text: 'Tropfen wirken jetzt wie kleine Linsen und zeigen den Hintergrund kopfüber. Sie bleiben kurz haften, gleiten weiter, hinterlassen eine nasse Spur, sammeln sich an der Spitze zu einem Tropfen und fallen. Dazu glitzern Tauperlen auf Blättern und Blüten.',
          wo: 'Startseite · Name → ⚙️ Settings → 💧 Regentropfen' },
        { icon: '🐝', titel: 'Bienen',
          text: 'Honigbienen fliegen zwischen den Orchideen, schweben vor einer Blüte, landen auf der Lippe und krabbeln ein wenig. Anzahl, Fluggeschwindigkeit, Größe und wie lange sie auf einer Blüte bleiben, stellst du selbst ein – oder schaltest sie aus.',
          wo: 'Name → ⚙️ Settings → 🐝 Bienen' },
        { icon: '🍃', titel: 'Wind',
          text: 'Wie stark sich Blätter, Blütenstiele und Blüten bewegen, bestimmst du mit der Windstärke – von Windstille bis stürmisch, wahlweise mit Böen. Bienen und fallende Tropfen werden vom Wind mitgetragen.',
          wo: 'Name → ⚙️ Settings → 🍃 Wind' },
        { icon: '🌍', titel: 'Bienen & Wind teilen',
          text: 'Beim Teilen deines Looks kannst du jetzt auch Bienen und Wind mitschicken – andere übernehmen sie mit einem Klick.',
          wo: 'Settings → 🌍 Teilen · Community → Beitrag → Übernehmen', link: 'community.html', linkText: 'Zur Community' },
        { icon: '⚡', titel: 'Schneller & schlanker',
          text: 'Das große Logo auf der Startseite ist weg, das Logo oben links ist jetzt eine kleine, scharfe Datei (42 KB statt 1,5 MB). Ungenutzte Bilder und doppelter Code wurden entfernt – die Seite lädt schneller. Außerdem sind die Server-Funktionen für Kurse und Produkt-Infos jetzt nur noch von Synthora aus nutzbar.' }
      ]
    },
    {
      v: '0.11.0', datum: '2026-12-25', art: 'funktion', titel: 'Neues Logo, Kaufkurs-Spalte & Währungs-Charts', farbe: ['#7f9df0', '#b05cf0'],
      einleitung: 'Synthora bekommt ein neues Gesicht – und dein Depot noch mehr Übersicht.',
      punkte: [
        { icon: '💎', titel: 'Neues Logo',
          text: 'Das neue Glas-Sechseck mit Schriftzug ist da – groß auf der Startseite, oben links in der Kopfzeile und als Icon im Browser-Tab und auf dem iPhone-Homescreen.',
          wo: 'Startseite · Kopfzeile · Browser-Tab' },
        { icon: '🏷️', titel: 'Kaufkurs in eigener Spalte',
          text: '„Einstand“ heißt jetzt „Kaufkurs“ und steht in einer eigenen Spalte neben dem aktuellen Kurs. Auf dem Handy steht der Name oben, darunter vier klare Spalten: Kurs, Kaufkurs, % heute und % gesamt.',
          wo: 'Finanz-Hub → Aktien & Krypto', link: 'finanzen.html', linkText: 'Zum Finanz-Hub' },
        { icon: '💱', titel: 'Charts für Währungen',
          text: 'Tippe auf eine Währung, um den Verlauf des Wechselkurses zu sehen – von 5 Tagen bis zurück ins Jahr 1999. Die Prozentzahl bei Währungen ist jetzt klar als tägliche Veränderung zum Vortag beschriftet.',
          wo: 'Finanz-Hub → Währungen → auf eine Währung tippen', link: 'finanzen.html', linkText: 'Währungen ansehen' },
        { icon: '🔁', titel: 'Fehlende Kaufkurse werden ergänzt',
          text: 'Watchlists, die vor Version 0.9.0 geteilt wurden, hatten keine Kaufkurse. Sobald die teilende Person den Finanz-Hub öffnet, werden sie automatisch nachgetragen – auch in Watchlists, die du schon übernommen hast.',
          wo: 'Community und Finanz-Hub → 📥 Übernommen' },
        { icon: '🔧', titel: 'Behoben',
          text: 'Das „f“ in „Tief“ im Chart wird sauber dargestellt, Suche und Menü überlappen sich in der Kopfzeile nicht mehr, und die Versionsnummer steht wieder ohne Lücken zwischen den Ziffern. Der Knopf „Dashboard öffnen“ auf der Startseite ist weg.' }
      ]
    },
    {
      v: '0.10.0', datum: '2026-12-25', art: 'funktion', titel: 'Krypto-Depot & neue Übersicht', farbe: ['#ffb02e', '#ff5ad8'],
      einleitung: 'Alles, was Aktien seit 0.9.0 können, gibt es jetzt auch für Kryptowährungen – dazu eine übersichtlichere Darstellung wie bei deinem Broker.',
      punkte: [
        { icon: '🪙', titel: 'Charts & Einstand für Krypto',
          text: 'Tippe auf Bitcoin & Co., um den Kursverlauf zu sehen (1T bis Max). Synthora merkt sich auch hier Einstandskurs und Datum und zeigt dir die Performance seit dem Kauf. In der Community siehst du bei geteilten Kryptos Einstand und Haltedauer – beim Übernehmen bleiben beide Einstände erhalten.',
          wo: 'Finanz-Hub → Krypto → auf eine Kryptowährung tippen', link: 'finanzen.html', linkText: 'Zum Finanz-Hub' },
        { icon: '📊', titel: 'Übersichtliche Depot-Spalten',
          text: 'Aktien und Kryptos stehen jetzt in klaren Spalten: aktueller Kurs mit Einstand darunter, „% heute“ mit dem Betrag von heute und „% gesamt“ mit dem Gewinn oder Verlust seit dem Einstand. Kaufdatum und Haltedauer stehen unter dem Namen.',
          wo: 'Finanz-Hub und geteilte Watchlists in der Community' },
        { icon: '✅', titel: 'Bestätigung beim Übernehmen',
          text: 'Übernimmst du eine Watchlist oder Wetter-Orte aus der Community, bestätigt dir jetzt eine Meldung und der Knopf („✓ Übernommen“), dass es geklappt hat.',
          wo: 'Community → Beitrag → 📥 Übernehmen', link: 'community.html', linkText: 'Zur Community' },
        { icon: '🎆', titel: 'Versionsnummer zum Anfassen',
          text: 'Fahr mit der Maus über die Versionsnummer oben rechts – sie leuchtet, jede Ziffer einzeln. Ein Klick zündet ein kleines Feuerwerk. Die Neuigkeiten öffnest du über das Menü.',
          wo: 'Startseite → oben rechts · Name → ✨ Neuigkeiten' },
        { icon: '🔧', titel: 'Behoben',
          text: 'Im Neuigkeiten-Fenster waren bei mehreren Versionen die Inhalte abgeschnitten – jetzt klappt jede Version vollständig auf.' }
      ]
    },
    {
      v: '0.9.0', datum: '2026-12-25', art: 'funktion', titel: 'Kurs-Charts & Einstandskurse', farbe: ['#5ee7f2', '#3ee08f'],
      einleitung: 'Dein Finanz-Hub wird zum Depot-Begleiter: Charts für jede Aktie und deine Performance seit dem Kauf.',
      punkte: [
        { icon: '📈', titel: 'Kursverlauf für jede Aktie',
          text: 'Tippe im Finanz-Hub auf eine Aktie und es öffnet sich ein interaktiver Chart – von heute bis zum gesamten Verlauf (1T, 5T, 1M, 6M, 1J, 5J, 10J, Max). Fahr mit Maus oder Finger über die Linie, um Kurs und Datum an jeder Stelle zu sehen.',
          wo: 'Finanz-Hub → auf eine Aktie tippen', link: 'finanzen.html', linkText: 'Zum Finanz-Hub' },
        { icon: '🎯', titel: 'Einstandskurs & Performance',
          text: 'Synthora merkt sich automatisch den Kurs und das Datum, zu dem du eine Aktie in deine Watchlist legst. Unter jeder Aktie steht jetzt zusätzlich, wie viel sie seitdem gewonnen oder verloren hat – und wie lange du sie schon hältst. Für deine bisherigen Aktien wurde der Kurs vom ersten Öffnen nach dem Update eingetragen.',
          wo: 'Ändern: Finanz-Hub → ✎ Bearbeiten → „✎ Einstand“' },
        { icon: '⏳', titel: 'Haltedauer in der Community',
          text: 'Geteilte Watchlists zeigen jetzt zu jeder Aktie Live-Kurs, Einstand, Haltedauer und Performance. Übernimmst du eine Watchlist, siehst du beide Einstände: den der anderen Person und deinen eigenen vom Tag der Übernahme – auch als Linien im Chart.',
          wo: 'Community → einen 💰 Finanzen-Beitrag öffnen', link: 'community.html', linkText: 'Zur Community' },
        { icon: '✨', titel: 'Versionen & Neuigkeiten',
          text: 'Synthora hat jetzt eine Versionsnummer. Nach jedem Update zeigt dir dieses Fenster, was neu ist und wo du es findest. Alle früheren Versionen findest du jederzeit im Menü unter „✨ Neuigkeiten“.',
          wo: 'Name oben rechts → ✨ Neuigkeiten' },
        { icon: '🌌', titel: 'Neue Begrüßung',
          text: 'Die Startseite begrüßt dich mit „Your Digital Universe Begins Here“.', wo: 'Startseite' }
      ]
    },
    {
      v: '0.8.0', datum: '2026-11-29', art: 'funktion', titel: 'Settings, Profile & Clubs', farbe: ['#a98bff', '#ff5ad8'],
      punkte: [
        { icon: '⚙️', titel: 'Settings', text: 'Dashboard, Regentropfen, Namensstil, Profilbild und Über mich an einem Ort – auf jeder Seite erreichbar.', wo: 'Name oben rechts → ⚙️ Settings' },
        { icon: '🌈', titel: 'Namensstil', text: '15 Schriftarten, RGB-Effekte wie Welle oder Atmen, Farbkreis und bis zu 10 eigene Farben für Schrift, Füllung und Rand.', wo: 'Settings → ✨ Namensstil' },
        { icon: '🖼️', titel: 'Profilbild & Über mich', text: 'Eigenes Profilbild (auch privat) und eine Bio mit Alter, Geburtsort und Lieblingstier.', wo: 'Settings → 🖼️ Profilbild / 📝 Über mich' },
        { icon: '🟢', titel: 'Online-Status & Mitglieder', text: 'Grüner oder roter Punkt im Profil und eine Liste aller Mitglieder.', wo: 'Community → 👥 Mitglieder' },
        { icon: '🛡️', titel: 'Clubs', text: 'Clubs gründen und beitreten, mit eigenem Chat und Clubanführer.', wo: 'Community → 🛡️ Clubs' },
        { icon: '🎁', titel: 'Drag & Drop', text: 'Wünsche per Ziehen sortieren, Top-Wünsche in einem eigenen Bereich.', wo: 'Wunschliste' }
      ]
    },
    {
      v: '0.7.0', datum: '2026-11-29', art: 'funktion', titel: 'Community-Feinschliff', farbe: ['#ff5ad8', '#ff9f1c'],
      punkte: [
        { icon: '💡', titel: 'Leuchtende Namen', text: 'Ersteller-Namen leuchten mit farbigem Rahmen.' },
        { icon: '📥', titel: 'Übernommenes getrennt', text: 'Aus der Community übernommene Listen, Watchlists und Orte stehen in eigenen Bereichen – mit Herkunft.' },
        { icon: '📋', titel: 'Wünsche kopieren', text: 'Ein Wunsch kann in mehrere Listen gleichzeitig kopiert werden.' }
      ]
    },
    {
      v: '0.6.0', datum: '2026-11-29', art: 'funktion', titel: 'Die Community ist da', farbe: ['#ff9f1c', '#ffe14d'],
      punkte: [
        { icon: '🌍', titel: 'Teilen', text: 'Wunschlisten, Watchlists, Wetter-Orte und Looks mit allen Mitgliedern teilen.' },
        { icon: '❤️', titel: 'Likes & Kommentare', text: 'Beiträge und Kommentare liken, mitdiskutieren.' },
        { icon: '🎁', titel: '„Ich schenke das“', text: 'Wünsche heimlich reservieren – der Besitzer sieht es nicht.' }
      ]
    },
    {
      v: '0.5.0', datum: '2026-11-28', art: 'funktion', titel: 'Merken-Knopf', farbe: ['#ffe14d', '#3dff7a'],
      punkte: [{ icon: '🔖', titel: 'Aus jedem Shop merken', text: 'Ein Lesezeichen übernimmt Name, Bild und Preis direkt aus dem Shop in deine Wunschliste.', wo: 'Wunschliste → 🔖 Merken-Knopf' }]
    },
    {
      v: '0.4.1', datum: '2026-11-28', art: 'fix', titel: 'Fehlerbehebungen Wunschliste', farbe: ['#8fa3bf', '#b8c2d6'],
      punkte: [{ icon: '🔧', titel: 'Besser und stabiler', text: 'Preise werden zuverlässiger erkannt, Bilder vollständig angezeigt, Bild-Links funktionieren.' }]
    },
    {
      v: '0.4.0', datum: '2026-11-28', art: 'funktion', titel: 'Wunschliste', farbe: ['#3dff7a', '#00ffc3'],
      punkte: [{ icon: '🎁', titel: 'Eigene Wunschlisten', text: 'Mehrere Listen, Bilder, „Infos holen“ aus Shop-Links, Top-Wünsche, Erfüllt und Gesamtpreis.' }]
    },
    {
      v: '0.3.1', datum: '2026-11-28', art: 'fix', titel: 'Fehlerbehebungen Finanzen', farbe: ['#8fa3bf', '#b8c2d6'],
      punkte: [{ icon: '🔧', titel: 'Korrekte Tagesänderung', text: 'Die Veränderung der Aktien bezieht sich jetzt richtig auf den letzten Handelstag.' }]
    },
    {
      v: '0.3.0', datum: '2026-11-28', art: 'funktion', titel: 'Finanz-Hub & Wetter', farbe: ['#4d6bff', '#5ee7f2'],
      punkte: [{ icon: '💰', titel: 'Deine Auswahl', text: 'Eigene Aktien, Kryptos (live) und Währungen mit Basiswährung, eigene Wetter-Orte.' }]
    },
    {
      v: '0.2.0', datum: '2026-11-28', art: 'funktion', titel: 'Konten', farbe: ['#00ffc3', '#5ee7f2'],
      punkte: [{ icon: '👤', titel: 'Anmelden', text: 'Konto mit Name und Passwort, Gastzugang und gespeicherte Einstellungen.' }]
    },
    {
      v: '0.1.0', datum: '2026-11-28', art: 'gross', titel: 'Synthora startet', farbe: ['#5ee7f2', '#a98bff'],
      punkte: [{ icon: '🧊', titel: 'Die neue Startseite', text: 'Hochglanz-Zauberwürfel, Kacheln für alle Bereiche und Wassertropfen an den Pflanzen.' }]
    }
  ];
  var ART = { funktion: 'Neue Funktionen', fix: 'Fehlerbehebungen', gross: 'Großes Update' };

  /* 0.10.0 > 0.9.0 – Zahl für Zahl vergleichen */
  function vergleiche(a, b) {
    var x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (var i = 0; i < 3; i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function datum(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }); }

  function versionBlock(e, offenStart) {
    var sec = el('details', 'nv-version nv-' + e.art);
    sec.open = !!offenStart;
    sec.style.setProperty('--nv1', e.farbe[0]); sec.style.setProperty('--nv2', e.farbe[1]);
    var kopf = el('summary', 'nv-kopf');
    kopf.appendChild(el('span', 'nv-nummer', 'v' + e.v));
    var t = el('span', 'nv-titel');
    t.appendChild(el('b', null, e.titel));
    t.appendChild(el('small', null, ART[e.art] + ' · ' + datum(e.datum)));
    kopf.appendChild(t);
    kopf.appendChild(el('span', 'nv-pfeil', '▾'));
    sec.appendChild(kopf);
    if (e.einleitung) sec.appendChild(el('p', 'nv-einleitung', e.einleitung));
    var g = el('div', 'nv-punkte');
    e.punkte.forEach(function (p) {
      var k = el('div', 'nv-punkt');
      k.appendChild(el('span', 'nv-icon', p.icon));
      var txt = el('div', 'nv-text');
      txt.appendChild(el('b', null, p.titel));
      txt.appendChild(el('p', null, p.text));
      if (p.wo) { var wo = el('p', 'nv-wo'); wo.appendChild(el('span', null, '📍 ')); wo.appendChild(document.createTextNode(p.wo)); txt.appendChild(wo); }
      if (p.link) {
        var a = el('a', 'nv-link', (p.linkText || 'Ausprobieren') + ' →');
        a.href = p.link;
        txt.appendChild(a);
      }
      k.appendChild(txt);
      g.appendChild(k);
    });
    sec.appendChild(g);
    return sec;
  }

  /* ---------- Fenster ---------- */
  var d = null, merken = null;
  function bauen() {
    d = window.SynthoraMenue.dialog({ klasse: 's-neuigkeiten', boxKlasse: 'neuigkeiten-box' });
    d.kopf = el('div', 'nv-oben'); d.box.appendChild(d.kopf);
    d.liste = el('div', 'nv-liste'); d.box.appendChild(d.liste);
    d.fuss = el('div', 'nv-fuss'); d.box.appendChild(d.fuss);
  }
  function kopfZeigen(titel, unter) {
    d.kopf.innerHTML = '';
    d.kopf.appendChild(el('span', 'nv-label', '✨ Was ist neu'));
    var h = el('h2', null, titel);
    h.appendChild(el('span', 'nv-kanal', KANAL));
    d.kopf.appendChild(h);
    if (unter) d.kopf.appendChild(el('p', null, unter));
  }

  /* Popup nach einem Update (nur für angemeldete Nutzer) */
  function neuigkeiten(eintraege, profil) {
    if (!d) bauen();
    kopfZeigen('Synthora ' + VERSION, eintraege.length > 1
      ? 'Seit deinem letzten Besuch gab es ' + eintraege.length + ' Updates. Hier ist alles, was sich geändert hat.'
      : 'Das ist neu in dieser Version.');
    d.liste.innerHTML = '';
    eintraege.forEach(function (e, i) { d.liste.appendChild(versionBlock(e, i === 0)); });
    d.fuss.innerHTML = '';
    var l = el('label', 'nv-merken');
    merken = document.createElement('input'); merken.type = 'checkbox';
    l.appendChild(merken);
    l.appendChild(el('span', null, 'Gelesen – erst beim nächsten Update wieder anzeigen'));
    var alle = el('button', 'mini-knopf', 'Alle Versionen'); alle.type = 'button';
    alle.addEventListener('click', function () { verlauf(true); });
    var zu = el('button', 'knopf knopf--klein', 'Schließen'); zu.type = 'button';
    zu.addEventListener('click', function () { d.zu(); });
    d.fuss.appendChild(l); d.fuss.appendChild(alle); d.fuss.appendChild(zu);
    d.nachZu = function () {
      if (merken && merken.checked) {
        var e = Object.assign({}, (profil.einstellungen || {}).neuigkeiten || {}, { gemerkt: VERSION });
        window.SynthoraSitzung.speichern({ neuigkeiten: e }).then(function (neu) { profil.einstellungen = neu; }, function (x) { console.warn(x); });
      }
      merken = null;
    };
    d.auf('.knopf');
  }

  /* Alle Versionen (über das Abzeichen oder das Menü) */
  function verlauf(behalteMerken) {
    if (!d) bauen();
    kopfZeigen('Alle Versionen', 'Synthora ist in der Beta (Version 0.x). Jede Version mit allem, was neu ist – die neueste oben.');
    d.liste.innerHTML = '';
    LOG.forEach(function (e, i) { d.liste.appendChild(versionBlock(e, i === 0)); });
    var info = el('p', 'nv-erklaerung');
    info.textContent = 'So liest du die Versionsnummer: Hauptversion.Funktionsupdate.Fehlerbehebung. Neue Funktionen erhöhen die mittlere Zahl, reine Fehlerbehebungen die letzte. Die 0 vorne bedeutet Beta – mit 1.0.0 gilt Synthora als fertig und stabil.';
    d.liste.appendChild(info);
    if (!behalteMerken) {
      d.fuss.innerHTML = '';
      var zu = el('button', 'knopf knopf--klein', 'Schließen'); zu.type = 'button';
      zu.addEventListener('click', function () { d.zu(); });
      d.fuss.appendChild(zu);
      d.nachZu = null;
    }
    if (!d.offen) d.auf('.knopf'); else d.liste.scrollTop = 0;
  }

  /* Abzeichen: leuchtet beim Drüberfahren (jede Ziffer einzeln), Klick = kleines Feuerwerk.
     Die Neuigkeiten öffnen sich nur über das Menü → ✨ Neuigkeiten. */
  function abzeichen() {
    var b = document.getElementById('versionAbzeichen');
    if (!b) return;
    b.textContent = '';
    var nr = el('span', 'vn');
    Array.from('v' + VERSION).forEach(function (z) { nr.appendChild(el('span', 'vz', z)); });
    b.appendChild(nr);
    b.appendChild(el('b', null, KANAL));
    b.title = 'Synthora ' + VERSION + ' ' + KANAL;
    b.setAttribute('aria-label', 'Synthora Version ' + VERSION + ' ' + KANAL);
    b.addEventListener('click', function () { feuerwerk(b); });
  }
  var FARBEN = ['#5ee7f2', '#a98bff', '#ff5ad8', '#ffe14d', '#3ee08f', '#ff9f1c', '#ffffff'];
  function feuerwerk(el0) {
    var r = el0.getBoundingClientRect();
    var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var salven = ruhig ? 1 : 3;
    for (var s = 0; s < salven; s++) {
      (function (s) {
        setTimeout(function () {
          // Mittelpunkte rund um das Abzeichen verteilt
          var cx = r.left + r.width * (s === 0 ? 0.5 : s === 1 ? 0.1 : 0.9) + (Math.random() - 0.5) * 10;
          var cy = r.top + r.height / 2 + (s === 0 ? 0 : (Math.random() - 0.5) * 16);
          var n = ruhig ? 10 : 22, farbe = FARBEN[(s * 2 + Math.floor(Math.random() * 3)) % FARBEN.length];
          for (var i = 0; i < n; i++) {
            var f = document.createElement('span');
            f.className = 'feuerwerk-funke';
            var c = Math.random() < 0.3 ? FARBEN[Math.floor(Math.random() * FARBEN.length)] : farbe;
            f.style.left = cx + 'px'; f.style.top = cy + 'px';
            f.style.background = c; f.style.boxShadow = '0 0 6px ' + c + ', 0 0 12px ' + c;
            document.body.appendChild(f);
            var w = (i / n) * Math.PI * 2 + Math.random() * 0.3, weite = 26 + Math.random() * 34;
            var dx = Math.cos(w) * weite, dy = Math.sin(w) * weite;
            var a = f.animate([
              { transform: 'translate(0,0) scale(1)', opacity: 1 },
              { transform: 'translate(' + dx * 0.85 + 'px,' + dy * 0.85 + 'px) scale(0.9)', opacity: 1, offset: 0.6 },
              { transform: 'translate(' + dx + 'px,' + (dy + 14) + 'px) scale(0.2)', opacity: 0 }
            ], { duration: 700 + Math.random() * 400, easing: 'cubic-bezier(.15,.7,.3,1)' });
            a.onfinish = (function (x) { return function () { x.remove(); }; })(f);
          }
        }, s * 160);
      })(s);
    }
  }

  /* Beim Start: Was ist seit dem letzten „Gelesen“ neu? (einmal pro Besuch) */
  function pruefen() {
    var S = window.SynthoraSitzung;
    if (!S || !S.bereit) return;
    var MERK = 'synthora-neuigkeiten-gezeigt';
    try { if (sessionStorage.getItem(MERK) === VERSION) return; } catch (e) {}
    S.bereit.then(function (s) {
      if (!s) return;
      var st = (s.profil.einstellungen || {}).neuigkeiten || {};
      var gemerkt = typeof st.gemerkt === 'string' && /^\d+\.\d+\.\d+$/.test(st.gemerkt) ? st.gemerkt : null;
      if (gemerkt && vergleiche(gemerkt, VERSION) >= 0) return;
      // noch nie „Gelesen“ angekreuzt: nur die aktuelle Version zeigen, sonst alles seit dem letzten „Gelesen“
      var neu = gemerkt ? LOG.filter(function (e) { return vergleiche(e.v, gemerkt) > 0 && vergleiche(e.v, VERSION) <= 0; }) : LOG.filter(function (e) { return e.v === VERSION; });
      if (!neu.length) return;
      try { sessionStorage.setItem(MERK, VERSION); } catch (e) {}
      setTimeout(function () { if (!document.querySelector('.dialog.offen')) neuigkeiten(neu, s.profil); }, 900);
    });
  }

  function start() {
    abzeichen(); pruefen();
    document.addEventListener('synthora:sitzung', function (e) { if (e.detail) pruefen(); });   // gerade angemeldet
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  return { VERSION: VERSION, KANAL: KANAL, LOG: LOG, vergleiche: vergleiche, verlauf: function () { verlauf(); }, pruefen: pruefen, feuerwerk: feuerwerk };
})();
