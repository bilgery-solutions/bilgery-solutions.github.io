# Website-Berater mit LLM: Live-Beta

## Komponenten
- GitHub Pages: eingebetteter Berater; keine Anmeldung, keine neuen Kundendatentabellen.
- Supabase Edge Function `website-advisor`: Projekt `bilgery-platform` (Frankfurt). JWT-geschützt, öffentliche Live-Beta mit verpflichtender serverseitiger Quotenreservierung. Die öffentliche Aktivierung wird im Entry Point gesteuert; eine explizite Umgebungsvariable ADVISOR_PUBLIC_ENABLED=false deaktiviert den Modellzugriff, und der interne Test-Bypass ist im Live-Entry-Point abgeschaltet. Für die JWT-Gateway-Prüfung nutzt der Browser bewusst den öffentlichen Legacy-Anon-JWT, mit dem modernen Publishable Key als API-Key. Niemals einen Service-Role-Key im Browser verwenden.
- OpenAI Responses API: `gpt-6.1-terra`, strukturierte Ausgabe, `store:false`, max. 2 Rückfragen, keine Modell-Tools.
- Bestehende Kalkulation im Browser bleibt maßgeblich; zusätzliche Leistungen sind Richtpreise, nicht-kalkulierbare Anforderungen werden individuell geprüft. Keine automatische Auftragsannahme oder automatischer Versand eines verbindlichen Angebots.
- Keine Kontaktfelder an den KI-Dienst. Anfragen werden nur nach explizitem Absenden über den bestehenden Anfrageversand weitergeleitet.
- Globaler Aufrufzähler: 4/Minute, 30/Tag, 150/Monat, UTC-Fenster, atomare Reservierung vor dem Modellaufruf. Ausschließlich ein technischer Datensatz im privaten Schema, keine Daten zum Nutzer oder Anfrageinhalt. RLS ohne Client-Policies ist beabsichtigt; lediglich service_role hat die erforderlichen Rechte, der öffentliche RPC ist für anon/authenticated nicht ausführbar. Fehlende Quotenfunktion oder Fehler blockieren Modellaufrufe. Das Verfahren schützt vor erhöhten Kosten, aber nicht vor absichtlicher Ausschöpfung der verfügbaren Aufrufe.

## Verifiziert am 22.12.2026
- OpenAI Secret und echte Modellanbindung erfolgreich getestet. Vier Antworten (Handwerksanfrage, Rückfrage des Handwerkers, Makler, einfache Website) mit HTTP 200. Die folgenden Einzelkalkulationen stammen aus dem bestehenden deterministischen Preisrechner:
  - Handwerksbetrieb mit drei Seiten und geführter Anfrage/Kostenschätzung: 2.870 € einmalig, 34 €/Monat netto.
  - Makler mit drei Seiten, Eigentümeranfrage und Besichtigungswünschen: 3.560 € einmalig, 44 €/Monat netto.
  - Einfacher Onepager ohne Automatisierung: 1.290 € einmalig, 19 €/Monat netto.
- Technische Quotenmigration nach Zustimmung eingespielt; Rechte, Minute/Tag/Monat und Zeitfensterwechsel verifiziert, Transaktion anschließend zurückgerollt. Ein End-to-End-Test reservierte vor einer echten erfolgreichen Modellantwort genau einen Aufruf.
- Temporäre interne Testzugänge wurden wieder entfernt.
- Neun Node-Tests mit gemocktem Modell bestanden. Keine echte Kontaktanfrage verschickt. Vollständiger Browser-/Mobiltest noch ausstehend.

## Live-Beta und Maßnahmen vor regulärem Kundenbetrieb
1. Die Datenschutzerklärung (Modal und eigene Seite) enthält im PR einen Entwurf für freiwillige KI-Beratung mit ausdrücklicher Einwilligung und einer Alternative ohne KI. Datenschutzrechtliche Prüfung der tatsächlichen Auftragsverarbeitung, der eingesetzten Anbieter und Transfers, der Einwilligung und ihrer Nachweisbarkeit bleibt vor Live-Freigabe erforderlich. Vertragsunterlagen von OpenAI und Supabase prüfen und gegebenenfalls abschließen. Sicherstellen, dass Projektinhalte nicht zur Trainingsdatennutzung freigegeben sind. `store:false` bedeutet nicht Zero Data Retention; Frankfurt allein garantiert nicht Verarbeitung des KI-Providers im EWR.
2. Öffentliche Live-Beta nach Zustimmung zum Live-Test: standardmäßig aktiv im Entry Point, mit `ADVISOR_PUBLIC_ENABLED=false` als Kill-Switch. JWT-Prüfung und Quotenreservierung bleiben aktiv. Die private Test-Token-Umgehung ist deaktiviert. Kein direkter Abschlusspreis durch das Modell. Bot-Schutz bei Bedarf ergänzen. Schlüssel und Budgetgrenzen des API-Projekts separat verwalten.
3. Live-Browser-Test nach Veröffentlichung, ausschließlich synthetische Projekte und ohne Versand einer Kontaktanfrage. Bei einem Fehler kann die regelbasierte Alternative weiterhin verwendet werden.
4. Später: Bildverarbeitung, branchenspezifische Konfiguration und weitere Prozesse nach Bedarf separat umsetzen.

## Automatisierte Tests
`node --test tests/advisor.test.mjs`: Tests mit gemocktem Modell und Quoten-Endpoint; nicht als echter LLM-Test interpretieren.

## UX-Iteration V4
- Drei sichtbare Schritte: Vorhaben, persönlicher Vorschlag, Anfrage.
- KI-Rückfragen erscheinen als kompakter Dialog; Antwortoptionen starten die nächste Auswertung direkt. Nach abgeschlossener Analyse gelangt der Besucher direkt zur Empfehlung, ohne Pflicht-Konfigurator.
- Empfehlung, kalkulierte Kosten und projektspezifische Leistungen stehen im Vordergrund. Aufschlüsselung und Anpassung des Umfangs bleiben als aufklappbare Bereiche verfügbar. Änderungen wirken unmittelbar auf dieselben deterministischen Preisregeln.
- Kontakt mit nur Name und E-Mail verpflichtend, weitere Angaben optional. Keine Kontaktfelder an das Modell.
- Sieben Controller-Integrationstests gegen die tatsächlichen HTML-IDs mittels DOM-Adapter (kein echter Browser) und neun bestehende Backend-Tests bestanden. Kein Kontaktversand und keine zusätzlichen Modellaufrufe für die UX-Iteration.
- Eine separate lokale HTML-Vorschau verwendet ausschließlich simulierte Modellantworten und unterbindet jeden externen API- sowie Anfrageversand. Sie ist nicht Teil der öffentlich indexierbaren Website.
- Die separate Vertrags- und Datenschutzprüfung ist vor regulärem Kundenbetrieb weiterhin erforderlich; diese Live-Beta ist keine Zusicherung der DSGVO-Konformität.

## UX-Iteration V5 – eingebettetes Projektgespräch
- Ein einzelner, eigenständiger Bilgery-Chat mit durchgehend sichtbaren Nachrichten, Antwortvorschlägen, Nachrichtenfeld, Angebotskarte und persönlicher Anfrage. Kein Popup und keine Nachbildung einer fremden Markenoberfläche.
- Nutzer können den Vorschlag mit einer weiteren freien Nachricht verfeinern. Nur Projektbeschreibung, bisherige relevante Antworten und Umfang gelangen in die erneute KI-Anfrage; Kontaktfelder nie. Der Text bleibt in der laufenden Seite und ist auf die serverseitige Grenze von 1.500 Zeichen begrenzt. Keine dauerhafte Gesprächsspeicherung.
- Neue Bewertung bleibt unter derselben globalen Quotenreservierung. Bei Limit/Fehler bleibt die manuelle Planung verfügbar. Kalkulation und expliziter Kontaktversand bleiben unverändert.
- 18 automatisierte Controller-/Backend-Tests (gemocktes Modell; keine Kontaktübermittlung).

## UX-Iteration V6 – kompakter, unabhängiger Chat
- Kürzere, persönlichere Begrüßung; projektbezogene Einstiegsoptionen, keine überflüssigen Formularbeschriftungen.
- Begrenzter, unabhängig scrollbarer Gesprächsbereich und unten fest positionierter Nachrichten-Composer mit dynamischer Höhe; keine Popup-Oberfläche.
- Einwilligung wird erst bei aktivem Sendeversuch angezeigt. KI-Anfragen bleiben bis zur aktiven Einwilligung und erneutem Absenden gesperrt. Abbrechen ohne Datenübermittlung; separate Aktion zur Deaktivierung und manuellen Planung.
- Bestehendes Modell, Kostenlimits, deterministische Kalkulation und Kontaktübermittlung unverändert.

## Beratung V7 – konkrete Empfehlungen und natürlicher Gesprächskontext
- Gesprächslogik priorisiert geschäftliches Ziel, tatsächlichen Arbeitsablauf und relevante Lösungsideen statt einer schematischen Funktionsabfrage. Kurze Begrüßungen sind möglich. Eine Rückfrage pro Runde; maximal zwei beantwortete Rückfragen bleiben bestehen.
- Bei vorgeschlagenen zusätzlichen Funktionen soll der Berater die Entscheidung zunächst klären; Zustimmung, Ablehnung und bestehender Umfang werden berücksichtigt. Bei unklaren Anforderungen bleiben Preisrahmen vorläufig. Keine automatische Aufwertung bei ausreichend einfacher Website.
- Der optionale vorherige Beratungskontext (höchstens 500 Zeichen) wird zusammen mit Frage und Antwort übertragen. Ältere Clients bleiben kompatibel; keine dauerhafte Gesprächsspeicherung. Unveränderte Quoten, API-Konfiguration, Einwilligung und Preisregeln.
- Die Beratungsqualität ist modellabhängig und muss mit echten synthetischen Gesprächen überprüft werden; die Node-Tests prüfen die Integration und die technischen Grenzen, nicht die Qualität generierter Texte.

## Beratung V8 – konkreter Kundennutzen und überzeugender Abschluss
- Gesprächsdramaturgie: früh ein realistisches Wunsch-Szenario schildern, individuelle Engpässe ernst nehmen, keine künstliche Dringlichkeit und kein Upsell gegen den Bedarf. Sobald genug Informationen vorliegen, direkt eine Empfehlung anbieten. Im abschließenden Vorschlag ein kurzes, zusammenhängendes Beispiel ausschließlich bestätigter Funktionen.
- Das bestehende strukturierte Ausgabeformat bleibt unverändert. Ein Entwurf mit zusätzlicher Kundenablauf-Struktur wurde wegen Timeouts nicht veröffentlicht. Die CTA führt zur persönlichen, unverbindlichen Abstimmung, nicht zur Auftragsannahme. Einwilligung, Preise, Kostenlimits und Datenspeicherung bleiben unverändert.
