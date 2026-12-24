-- Extend the aggregate event allowlist for the personalized demo. Preserve all existing counts and access controls.
ALTER TABLE metrics_private.daily_counts DROP CONSTRAINT daily_counts_event_check,
  ADD CONSTRAINT daily_counts_event_check CHECK (event IN (
    'page_view',
    'demo_craft_click',
    'demo_property_click',
    'advisor_start',
    'advisor_proposal',
    'advisor_contact_open',
    'advisor_contact_sent',
    'contact_form_sent',
    'ai_referral_chatgpt',
    'ai_referral_copilot',
    'ai_referral_perplexity',
    'ai_referral_gemini',
    'ai_referral_claude',
    'live_demo_start',
    'live_demo_complete',
    'live_demo_concept_open',
    'live_demo_contact_sent'
  ));

CREATE OR REPLACE FUNCTION public.website_record_event(event_key text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  local_day date := (statement_timestamp() AT TIME ZONE 'Europe/Berlin')::date;
  did_record boolean;
BEGIN
  IF event_key IS NULL OR event_key NOT IN (
    'page_view',
    'demo_craft_click',
    'demo_property_click',
    'advisor_start',
    'advisor_proposal',
    'advisor_contact_open',
    'advisor_contact_sent',
    'contact_form_sent',
    'ai_referral_chatgpt',
    'ai_referral_copilot',
    'ai_referral_perplexity',
    'ai_referral_gemini',
    'ai_referral_claude',
    'live_demo_start',
    'live_demo_complete',
    'live_demo_concept_open',
    'live_demo_contact_sent'
  ) THEN RETURN false; END IF;
  INSERT INTO metrics_private.daily_counts AS counters(day,event,event_count)
    VALUES(local_day,event_key,1)
  ON CONFLICT(day,event) DO UPDATE SET event_count=counters.event_count+1
    WHERE counters.event_count < 2000;
  did_record := FOUND;
  -- Remove aggregate rows older than the most recent 365 calendar days on the next event.
  DELETE FROM metrics_private.daily_counts WHERE day < local_day-364;
  RETURN did_record;
END;
$function$;
REVOKE ALL ON FUNCTION public.website_record_event(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.website_record_event(text) TO service_role;
