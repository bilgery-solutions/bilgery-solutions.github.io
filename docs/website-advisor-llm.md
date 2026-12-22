# Website-Berater mit LLM: Vorbereitung

## Komponenten
- GitHub Pages: eingebetteter Berater; keine Anmeldung, keine neuen Kundendatentabellen.
- Supabase Edge Function `website-advisor`: Projekt `bilgery-platform` (Frankfurt). Aktuell JWT-geschützt, nicht öffentlich aufrufbar. Das Frontend im Entwurfs-PR ist noch nicht live.
- OpenAI Responses API: `gpt-6.1-terra`, strukturierte Ausgabe, `store:false`, max. 2 Rückfragen, keine Modell-Tools.
- Bestehende Kalkulation im Browser bleibt maßgeblich; zusätzliche Leistungen sind Richtpreise, nicht-kalkulierbare Anforderungen werden individuell geprüft. Keine automatische Auftragsannahme oder automatischer Versand eines verbindlichen Angebots.
- Keine Kontaktfelder an den KI-Dienst. Anfragen werden nur nach explizitem Absenden über den bestehenden Anfrageversand weitergeleitet.

## Vor Veröffentlichung
1. OpenAI API-Key privat als Edge Function Secret `OPENAI_API_KEY` hinterlegen. Niemals ins Repository oder Frontend.
2. Echter Test unter geschütztem Zugang (optional starkes, nur serverseitig konfiguriertes `ADVISOR_TEST_TOKEN`). Tests mit Handwerk, Immobilienmaklern, gewöhnlichen Websites, widersprüchlichen Angaben und Manipulationsversuchen.
3. Eine harte globale technische Aufrufquote muss vor dem öffentlichen Betrieb existieren. Der Handler ruft die serverseitige Funktion `advisor_reserve_call()` auf und verweigert öffentlichen Modellzugriff, wenn die Reservierung fehlschlägt. Keine Texte oder Kundendaten in dieser Quote. Einrichtung erst nach Freigabe.
4. Öffentlichen Aufruf ohne Nutzerlogin erst danach ermöglichen. CORS ist keine Authentifizierung; die globale Quote ist die wesentliche Kostenbremse. Bot-Schutz bei Bedarf ergänzen. Schlüssel und Budgetgrenzen des API-Projekts separat verwalten.
5. Datenschutzhinweise, Auftragsverarbeitung, mögliche Datentransfers und Verarbeitung durch die Dienstleister prüfen und tatsächlich umsetzen. `store:false` bedeutet nicht automatisch Zero Data Retention. Frankfurt als Supabase-Region allein garantiert nicht Verarbeitung des KI-Providers im EWR. Website-Änderung erst nach Prüfung freigeben. 
6. Live-Browser-Test und Freigabe der Entwurfs-PR (kein Merge im aktuellen Stand).

## Tests
`node --test tests/advisor.test.mjs`: automatisierte Tests mit gemocktem Modell und Quoten-Endpoint. Kein echter LLM-Aufruf, kein echter Anfrageversand. Bildverarbeitung ist später separat zu ergänzen.
