# Geteilte Kasse — Hinweise für die Arbeit am Code

Statische PWA für GitHub Pages, kein Build-Schritt, keine Abhängigkeiten. Schwester-App von `espanol` (gleiches Sync-Prinzip, gleiche Gestaltung).

| Datei | Inhalt |
|---|---|
| `app.js` | gesamte Logik, Abschnitte `/* ===== Name =====` (Speicher, Geld, Kategorien, Daten, Rechnen, Tabs, Einstellungen, Sync, Sicherung, Offline) |
| `wisch.js` | Wischen nach rechts = zurück; `SW_BACK` ordnet jedem Bildschirm seinen Zurück-Knopf zu, bei neuen Bildschirmen ergänzen. Drückt nur vorhandene Knöpfe. Formulare (`SW_FORMS`) mit Eingaben (`swDirty`, `show()` setzt zurück) verlässt Wischen nicht |
| `style.css` | alle Stile; Farb-Tokens oben in `:root` (hell) und zweimal dunkel |
| `fonts/` | Figtree und Literata (variabel), gleiche Dateien wie in `espanol`, Lizenz `fonts/OFL.txt`; bei Änderung `CACHE` hochzählen |
| `index.html` | nur Markup |
| `sw.js` | Service Worker |

## Regeln
- Jede Auslieferung: `CACHE` in `sw.js` hochzählen (`kasse-vN`), `APP_VERSION` in `app.js` anpassen.
- **Gleiche Adresse wie espanol** (philippdraxler.github.io): localStorage und Cache-Speicher werden geteilt.
  Alle Schlüssel tragen den Präfix `kasse.`; der Service Worker löscht nur Caches mit Präfix `kasse-`.
  Einzige bewusste Ausnahme: `app.gh` (Token der Spanisch-App) wird gelesen, nie geschrieben.
- Service Worker darf Fremd-Adressen (api.github.com, open.er-api.com) nie cachen.
- Daten: `DB.recs` = Datensätze `{id,t,u,c,by,dev,del?}`; `t`: `g` Gruppe, `m` Mitglied, `e` Ausgabe, `p` Ausgleich, `c` Monatsabschluss.
  Gruppe optional: `budget` (Cent), `from`/`to` (Reisezeitraum), `fx` {Währung: Gruppenwährung je 1 Einheit} = feste Kurse.
  Nur über `put()` ändern (setzt `u` monoton). Löschen = Grabstein `del:true`, nie aus `recs` entfernen.
- Monatsabschluss: ID `c:<Gruppe>:<JJJJ-MM>` (fest, damit zwei Geräte denselben Datensatz schreiben). Abrechnen trägt
  Ausgleiche mit `close:<JJJJ-MM>` zum Monatsende ein. Ein Monat gilt als abgerechnet, wenn ein Abschluss ≥ Monat existiert
  und zu dessen Ende alle quitt sind (`monthState`); ändert sich danach etwas im Zeitraum, ist er von selbst wieder offen.
- Abrechnen pro Person (über Gruppen hinweg, Wortwahl in der App: „Alles mit X begleichen“, „Mit X abrechnen“): `crossDebts()` sammelt je Person (gleicher Name, gleiche Währung) die Beträge aus den
  Ausgleichsvorschlägen jeder Gruppe zwischen dir und ihr. Gespeichert wird je Gruppe ein normaler Ausgleich mit
  `x:{id,from,to,amt,full,n}` (Namen, überwiesener Betrag, ob in allen Gruppen alles beglichen, Zahl der Gruppen). Löschen eines Teils löscht alle Teile mit derselben `x.id`.
  Teilzahlung: `XP.c` = je Gruppe der Betrag, der jetzt beglichen wird (0 bis volle Schuld dort). Der Überweisungsbetrag ist
  immer abgeleitet: `xNet()` = Summe der Gruppenbeträge mit Vorzeichen (sie schuldet dir +, du ihr −); Gegenläufiges wird also verrechnet.
  Tippt man den Gesamtbetrag, verteilt `crossSplit(X,P,mode)` ihn: `big` größte Posten zuerst (Standard), `small` kleinste zuerst
  (schließt ganze Gruppen), `prop` anteilig (`allocate`, Summe exakt). Gegenläufiges wird dabei voll verrechnet. Danach ist jede Gruppe einzeln änderbar.
  Speichern wird abgelehnt, wenn nichts gewählt ist oder die Summe gegen die Richtung von `X.net` läuft.
- „Neu“: rein lokal je Gerät (`kasse.seen` je Gruppe, `kasse.seenact`, `kasse.seen0` = erster Start). Neu = von anderem
  Gerät geschrieben und `u` nach dem letzten Blick. Gesehen wird beim Verlassen der Gruppe/Aktivität oder der App markiert.
- Beträge sind ganze Cent. Ausgabe: `amt` in `cur`, `rate` (Gruppenwährung je 1 `cur`), `base` = round(amt·rate),
  `owe` = Anteile in Gruppenwährung, beim Speichern über `allocate()` berechnet (Summe == base, exakt).
- Sync: eine Datei je Gerät `kasse-<DEV.id>.json` im Gist; `mergeRecs` nimmt pro Datensatz das größere `u`
  (Gleichstand: größere Geräte-ID). Wiederherstellen spielt den alten Stand als neue Änderung ein (`restoreDB`).

## Prüfen ohne iPhone
`python -m http.server`, im Browser öffnen (Playwright ist nicht installiert; Chrome headless mit `--remote-debugging-port` und ein Node-Skript über das Debug-Protokoll geht auch, Daten über `put()` im Seitenkontext anlegen); `api.github.com` per Playwright-Route mocken
(Gist im Speicher, GET/POST/PATCH/DELETE) und zwei Browser-Kontexte als zwei Geräte abgleichen.

## Gestaltung („Weich“)
- Gleiche Gestaltung wie die Spanisch-App (`espanol/style.css`): gleiche Farbwerte, gleiche Schriftdateien. Ändert sich „Weich“ dort, hier nachziehen.
- Farben nur als Variablen aus `style.css`: `--pri` Sand als Text, `--btn`/`--on-btn` gefüllte Knöpfe, `--card` Eingabefelder und ruhige Knöpfe, `--ok` bekommen, `--alert` schulden, `--rad`/`--saf-g` Rosette. Hell und dunkel immer beide setzen (dunkel steht zweimal), `theme-color` in `index.html` und `themeMeta()`.
- Schriften: `--lit` (Literata) für Überschriften, Gruppennamen und große Beträge, `--font` (Figtree) für alles andere. Zahlen immer `tabular-nums`.
- Keine Rahmen, Linien, Schatten oder Kästen um Inhalte. Abstand trennt. Flächen nur für Bedienbares und Hinweise.
- Saldo mittig: Rosette, Satz, Betrag, Knopf (`.note`). `rosette(seed)` erzeugt das Muster deterministisch aus der Gruppen-ID, dieselbe Rosette ist das Gruppensymbol in der Liste.
- Startseite: die Frage ist „bei wem bin ich offen?“. Je Person (`crossDebts()`, auch bei nur einer Gruppe) ein Block (`.note.slim`), der ganze Block öffnet „Mit X abrechnen“. Rosette nur beim ersten. Die Summenzeile (`.hsum`) erscheint erst ab zwei Personen. Ohne offene Person: „quitt“.
- „Mit X abrechnen“: je Gruppe ein Streifen (`.xbar`), Sand = jetzt beglichen, blass = bleibt offen.
- Auswahl (Ausgaben/Salden/Statistik, Aufteilen) ist Text mit Unterstrich in Sand. Tippflächen mindestens 44 px hoch.
- Keine Versal-Labels, keine Mittelpunkt-Reihungen („A · B“), keine Emoji: Kategorien sind Strichsymbole (`ICONS`).
- Neue Ausgabe beginnt mit dem Betrag (Fokus auf `#eAmt`).
