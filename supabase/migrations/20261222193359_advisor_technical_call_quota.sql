-- Technical counters only; fixed UTC windows. No IPs, customer data or request history.
CREATE SCHEMA advisor_private;
REVOKE ALL ON SCHEMA advisor_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA advisor_private TO service_role;

CREATE TABLE advisor_private.call_quota (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  minute_bucket timestamp NOT NULL,
  minute_count integer NOT NULL CHECK (minute_count BETWEEN 0 AND 4),
  day_bucket timestamp NOT NULL,
  day_count integer NOT NULL CHECK (day_count BETWEEN 0 AND 30),
  month_bucket timestamp NOT NULL,
  month_count integer NOT NULL CHECK (month_count BETWEEN 0 AND 150)
);
ALTER TABLE advisor_private.call_quota ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE advisor_private.call_quota FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON TABLE advisor_private.call_quota TO service_role;

INSERT INTO advisor_private.call_quota
  (singleton, minute_bucket, minute_count, day_bucket, day_count, month_bucket, month_count)
VALUES (true, date_trunc('minute', clock_timestamp() AT TIME ZONE 'UTC'), 0,
  date_trunc('day', clock_timestamp() AT TIME ZONE 'UTC'), 0,
  date_trunc('month', clock_timestamp() AT TIME ZONE 'UTC'), 0);

CREATE FUNCTION public.advisor_reserve_call()
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  quota advisor_private.call_quota%ROWTYPE;
  current_time_utc timestamp;
  minute_start timestamp;
  day_start timestamp;
  month_start timestamp;
  minute_used integer;
  day_used integer;
  month_used integer;
BEGIN
  -- Serializes reservation decisions across all Edge Function instances.
  SELECT * INTO quota FROM advisor_private.call_quota
    WHERE singleton = true FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  current_time_utc := clock_timestamp() AT TIME ZONE 'UTC';
  minute_start := date_trunc('minute', current_time_utc);
  day_start := date_trunc('day', current_time_utc);
  month_start := date_trunc('month', current_time_utc);
  minute_used := CASE WHEN quota.minute_bucket = minute_start THEN quota.minute_count ELSE 0 END;
  day_used := CASE WHEN quota.day_bucket = day_start THEN quota.day_count ELSE 0 END;
  month_used := CASE WHEN quota.month_bucket = month_start THEN quota.month_count ELSE 0 END;
  IF minute_used >= 4 OR day_used >= 30 OR month_used >= 150 THEN
    RETURN false;
  END IF;
  UPDATE advisor_private.call_quota SET
    minute_bucket = minute_start, minute_count = minute_used + 1,
    day_bucket = day_start, day_count = day_used + 1,
    month_bucket = month_start, month_count = month_used + 1
  WHERE singleton = true;
  RETURN FOUND;
END;
$function$;
REVOKE ALL ON FUNCTION public.advisor_reserve_call() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.advisor_reserve_call() TO service_role;
