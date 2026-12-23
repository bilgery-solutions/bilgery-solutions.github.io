# Bilgery Solutions: datensparsame Erfolgsmessung

## Messung (V1)
Auf der Hauptseite wird maximal einmal je Ereignistyp und geladenem Dokument ein Ereignis gesendet. Eine Seitenaktualisierung ist ein neuer Aufruf; keine eindeutigen Besucher oder Sitzungen messen. Die beiden Demo-Links werden getrennt gezählt. Keine Erfassung innerhalb der Demo-Subsites oder SEO-Unterseiten in V1.

| Ereignis | Bedeutung |
| --- | --- |
| page_view | Hauptseite geladen und Statistikscript ausgeführt |
| demo_craft_click | Klick auf die Handwerk-Demo |
| demo_property_click | Klick auf die Immobilien-Demo |
| advisor_start | KI-Beratung tatsächlich gestartet (nach KI-Einwilligung) oder manuelle Planung begonnen |
| advisor_proposal | Individueller Vorschlag angezeigt, KI/manuell |
| advisor_contact_open | Kontaktformular im Berater geöffnet |
| advisor_contact_sent | Web3Forms bestätigt erfolgreichen Versand aus dem Berater |
| contact_form_sent | Web3Forms bestätigt erfolgreichen Versand des direkten Kontaktformulars |

Die Werte sind aggregierte Ereigniszahlen, keine eindeutigen Personen und kein verknüpfbarer Funnel. Insbesondere können Reloads, blockierte/abgebrochene Requests, mehrere Aktionen pro Dokument, Bots und fehlende Netzwerkverbindung die Werte beeinflussen. Die Umrechnung in Relationen ist nur eine grobe Orientierung, keine personenbezogene Conversion-Rate. Tel-/Mailto-Klicks und tatsächliche Aufträge werden nicht gemessen.

## Architektur und Datenschutz
- Feste Ereignis-Whitelist. Browser übermittelt nur das Ereignis ohne Credentials/Cookies und ohne Referrer. Keine Nutzung von Local-/Session-Storage, Fingerprinting, Besucher-IDs, URL-Parametern, Gesprächs- oder Kontaktinhalten. Ein Set im laufenden JS-Dokument vermeidet Wiederholungen und verschwindet beim Neuladen.
- Separate JWT-geschützte Edge Function website-metrics im bestehenden Supabase-Projekt Frankfurt, keine LLM-Aufrufe. Erlaubte Website-Origins, kurze Body-Grenze, genau eine Enum-Eigenschaft, keine Weitergabe von Browser-Headern an den Datenbank-RPC. CORS/Origin und öffentlicher JWT verhindern keine absichtliche Fälschung durch Dritte. Keine PII in der selbst angelegten Statistik. Supabase/Gateway/Netzwerk können dennoch technische Verbindungsdaten (u.a. IP-Adresse) und Logs verarbeiten; Anbieterbedingungen, Auftragsverarbeitung, Log-Retention und konkrete Rechtsgrundlage separat prüfen. Cookie-Freiheit allein beweist keine Einwilligungsfreiheit; Prüfung nach DSGVO/TDDDG vor regulärer Nutzung erforderlich.
- GPC/DNT-Header mit Wert 1 verhindern eine Datenbankspeicherung, soweit sie an der Funktion ankommen. Request als solcher kann weiterhin in technischen Dienstleisterprotokollen auftauchen.
- Tabelle metrics_private.daily_counts, nur Tag (Europe/Berlin), Eventtyp und Anzahl, RLS ohne Client-Policies, explizite Rechte nur für service_role. Atomischer RPC mit Funktionsrechten nur für service_role, keine öffentliche Lesemöglichkeit. Keine Echtzeit-Einzelereignisse. 2.000 gezählte Ereignisse je Typ/Tag als Schreibgrenze; begrenzt weder alle Funktionsaufrufe noch verhindert sie Bot-Manipulation. Kein Retry und kein Einfluss auf Website-Funktion bei Fehlern. Löschung älterer Aggregatzeilen ab 365 Tagen beim nächsten Ereignis.
- Kill-Switch: Edge-Umgebungsvariable WEBSITE_METRICS_ENABLED=false; die Funktion verarbeitet dann keine Zähler. Um auch den Browser-Aufruf ganz zu vermeiden, den Script-Tag entfernen und neu veröffentlichen.

## Auswertung (nur Supabase SQL Editor/autorisiertes Administratorkonto)
```sql
SELECT day, event, event_count
FROM metrics_private.daily_counts
WHERE day >= (now() AT TIME ZONE 'Europe/Berlin')::date - 29
ORDER BY day DESC, event;

SELECT event, sum(event_count) AS total_30_days
FROM metrics_private.daily_counts
WHERE day >= (now() AT TIME ZONE 'Europe/Berlin')::date - 29
GROUP BY event
ORDER BY event;
```

## Verifikation 23.12.2026
- 28 automatisierte Tests: bestehender Beratungsablauf, feste Payload, Abweisung unerwünschter Ereignisse/Zusatzdaten, GPC/DNT, Netzwerkfehler, clientseitige Deduplizierung, Versandbestätigung.
- Supabase-JWT aktiv. SQL-Prüfung bestätigte RLS sowie verweigerte Lese- und RPC-Rechte für anon/authenticated und RPC-Recht für service_role. Sicherheitsberater meldete nur beabsichtigte RLS-ohne-Client-Policy-Info.
- Live-Test: gültiges Event 204, Payload mit Zusatzfeld 400, GPC 204 ohne Schreiben, fremder Origin 403. Genau ein Tageszähler, Testeintrag anschließend gelöscht. Keine echte Kundenanfrage versendet.
