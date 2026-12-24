# Bilgery Solutions: datensparsame Erfolgsmessung

## Messung (V2)
Auf der Hauptseite wird maximal einmal je Ereignistyp und geladenem Dokument ein Ereignis gesendet. Eine Seitenaktualisierung ist ein neuer Aufruf; keine eindeutigen Besucher oder Sitzungen messen. Die beiden Demo-Links werden getrennt gezählt. Keine Erfassung innerhalb der Demo-Subsites. Auf den öffentlichen Leistungsseiten werden ausschließlich erkennbare KI-Quellen erfasst; page_view und die bisherigen Kennzahlen behalten ihre Bedeutung.

| Ereignis | Bedeutung |
| --- | --- |
| page_view | Hauptseite geladen und Statistikscript ausgeführt |
| demo_craft_click | Klick auf die Handwerk-Demo |
| demo_property_click | Klick auf die Immobilien-Demo auf der Hauptseite (bis 23.12.2026 Hausverwaltung, danach Makler; historische Werte nicht direkt vergleichbar) |
| advisor_start | KI-Beratung tatsächlich gestartet (nach KI-Einwilligung) oder manuelle Planung begonnen |
| advisor_proposal | Individueller Vorschlag angezeigt, KI/manuell |
| advisor_contact_open | Kontaktformular im Berater geöffnet |
| advisor_contact_sent | Web3Forms bestätigt erfolgreichen Versand aus dem Berater |
| contact_form_sent | Web3Forms bestätigt erfolgreichen Versand des direkten Kontaktformulars |
| ai_referral_chatgpt | Erkannter Aufruf von ChatGPT |
| ai_referral_copilot | Erkannter Aufruf von Microsoft Copilot |
| ai_referral_perplexity | Erkannter Aufruf von Perplexity |
| ai_referral_gemini | Erkannter Aufruf von Google Gemini |
| ai_referral_claude | Erkannter Aufruf von Claude |

Die KI-Kategorien basieren auf exakt erlaubten HTTPS-Referrer-Domains. Bei fehlendem Referrer wird ausschließlich der dokumentierte Link-Parameter `utm_source=chatgpt.com` geprüft. Es wird nur die feste Ereigniskategorie übertragen, keine Herkunfts-URL oder Parameterwerte. Direkte oder nicht erkennbare KI-Aufrufe fehlen; normale Google-/Bing-Klicks werden nicht als KI-Zugriff klassifiziert. Die KI-Zähler sind Hinweise auf Zugriffe, keine Messung der KI-Zitate, Sichtbarkeit, eindeutigen Besucher oder tatsächlichen Kunden.

Die Werte sind aggregierte Ereigniszahlen, keine eindeutigen Personen und kein verknüpfbarer Funnel. Insbesondere können Reloads, blockierte/abgebrochene Requests, mehrere Aktionen pro Dokument, Bots und fehlende Netzwerkverbindung die Werte beeinflussen. Die Umrechnung in Relationen ist nur eine grobe Orientierung, keine personenbezogene Conversion-Rate. Tel-/Mailto-Klicks und tatsächliche Aufträge werden nicht gemessen.

## Architektur und Datenschutz
- Feste Ereignis-Whitelist. Browser übermittelt nur das Ereignis ohne Credentials/Cookies und ohne Referrer. Keine Nutzung von Local-/Session-Storage, Fingerprinting, Besucher-IDs, Gesprächs- oder Kontaktinhalten. Nur die oben genannten Quellensignale werden lokal im Dokument klassifiziert. Ein Set im laufenden JS-Dokument vermeidet Wiederholungen und verschwindet beim Neuladen.
- Separate JWT-geschützte Edge Function website-metrics im bestehenden Supabase-Projekt Frankfurt, keine LLM-Aufrufe. Erlaubte Website-Origins, kurze Body-Grenze, genau eine Enum-Eigenschaft, keine Weitergabe von Browser-Headern an den Datenbank-RPC. CORS/Origin und öffentlicher JWT verhindern keine absichtliche Fälschung durch Dritte. Keine PII in der selbst angelegten Statistik. Supabase/Gateway/Netzwerk können dennoch technische Verbindungsdaten (u.a. IP-Adresse) und Logs verarbeiten; Anbieterbedingungen, Auftragsverarbeitung, Log-Retention und konkrete Rechtsgrundlage separat prüfen. Cookie-Freiheit allein beweist keine Einwilligungsfreiheit; Prüfung nach DSGVO/TDDDG vor regulärer Nutzung erforderlich.
- Browserseitig erkennbare GPC/DNT-Signale unterbinden den Versand; GPC/DNT-Header mit Wert 1 verhindern eine Datenbankspeicherung, soweit sie an der Funktion ankommen. Request als solcher kann weiterhin in technischen Dienstleisterprotokollen auftauchen.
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

## Verifikation V1 (23.12.2026)
- 28 automatisierte Tests: bestehender Beratungsablauf, feste Payload, Abweisung unerwünschter Ereignisse/Zusatzdaten, GPC/DNT, Netzwerkfehler, clientseitige Deduplizierung, Versandbestätigung.
- Supabase-JWT aktiv. SQL-Prüfung bestätigte RLS sowie verweigerte Lese- und RPC-Rechte für anon/authenticated und RPC-Recht für service_role. Sicherheitsberater meldete nur beabsichtigte RLS-ohne-Client-Policy-Info.
- Live-Test: gültiges Event 204, Payload mit Zusatzfeld 400, GPC 204 ohne Schreiben, fremder Origin 403. Genau ein Tageszähler, Testeintrag anschließend gelöscht. Keine echte Kundenanfrage versendet.

## Verifikation V2 (23.12.2026)
- 33 automatisierte Tests bestanden (inklusive Berater-Regressionen, Quellenerkennung, Referrer-/UTM-Minimierung und GPC/DNT).
- Datenbankmigration angewendet, RLS und RPC-Rechte unverändert verifiziert. Alle fünf erlaubten Quellen wurden per SQL in einer zurückgerollten Subtransaktion geprüft; keine künstlichen Besucherzahlen bleiben zurück.
- Edge Function website-metrics Version 2 aktiv, JWT-Prüfung beibehalten.

## Live-Demo Konzept (V3, 24.12.2026)
Nur vorab definierte Ereignistypen; keine Zuordnung zu Personen, Texten, Rechenwerten oder Kontaktangaben.
| Ereignis | Bedeutung |
| --- | --- |
| live_demo_start | Erste Interaktion mit dem Beispiel (Antwort, personalisierte Demo geladen oder direkter Konzeptaufruf) |
| live_demo_complete | Beispiel-Datensatz übergeben |
| live_demo_concept_open | Lösungskonzept erstmals geöffnet |
| live_demo_contact_sent | Web3Forms bestätigt eine direkte Angebotsanfrage aus dem Konzept |
Die direkte Demo-Anfrage zählt ausschließlich als live_demo_contact_sent, nicht zusätzlich als contact_form_sent. Die Anzahl tatsächlicher Anfragen ergibt sich aus den bestätigten Kontaktereignissen der drei Zugänge. Die Ereignisse sind weiterhin aggregiert und maximal einmal pro Dokument und Typ; ein Nutzer kann das Konzept auch ohne vollständige Demo aufrufen. Deshalb sind Relationen nur eine Orientierung, kein personenbezogener oder zwingend sequenzieller Funnel.
