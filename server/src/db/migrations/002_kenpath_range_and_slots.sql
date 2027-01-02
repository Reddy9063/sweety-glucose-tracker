-- Sweety Glucose Tracker — Migration 002
-- Updates allowed glucose range to 40–600 mg/dL (inclusive) and enforces the four required
-- Kenpath time slots WITHOUT silently altering, relabeling, or deleting incompatible records.
--
-- Pre-flight policy for environments with existing data:
--   1. Export/archive legacy records before running this migration.
--   2. Never relabel historical measurement times automatically (e.g., BEFORE_LUNCH != AFTER_LUNCH).
--   3. Resolve or move incompatible rows out of glucose_readings explicitly, then apply this migration.

DO $$
DECLARE
  out_of_range_count INTEGER;
  legacy_slot_count INTEGER;
  c RECORD;
BEGIN
  SELECT COUNT(*) INTO out_of_range_count
  FROM glucose_readings
  WHERE value_mg_dl < 40 OR value_mg_dl > 600;

  IF out_of_range_count > 0 THEN
    RAISE EXCEPTION
      'Cannot apply migration 002: % reading(s) have value_mg_dl outside 40-600 mg/dL. Review and export them manually before retrying.',
      out_of_range_count;
  END IF;

  SELECT COUNT(*) INTO legacy_slot_count
  FROM glucose_readings
  WHERE time_slot NOT IN ('MORNING_FASTING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER');

  IF legacy_slot_count > 0 THEN
    RAISE EXCEPTION
      'Cannot apply migration 002: % reading(s) use obsolete time_slot values. Do not relabel historical readings automatically; archive/clear demo data manually before retrying.',
      legacy_slot_count;
  END IF;

  -- Drop prior anonymous/named CHECK constraints on time_slot and value_mg_dl safely
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'glucose_readings'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%time_slot%'
        OR pg_get_constraintdef(oid) ILIKE '%value_mg_dl%'
      )
  LOOP
    EXECUTE format('ALTER TABLE glucose_readings DROP CONSTRAINT IF EXISTS %I', c.conname);
  END LOOP;
END;
$$;

ALTER TABLE glucose_readings
  ADD CONSTRAINT chk_glucose_readings_time_slot
  CHECK (time_slot IN ('MORNING_FASTING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER'));

ALTER TABLE glucose_readings
  ADD CONSTRAINT chk_glucose_readings_value_mg_dl
  CHECK (value_mg_dl BETWEEN 40 AND 600);

-- Defense-in-depth trigger enforcing maximum 4 readings per user per calendar date.
CREATE OR REPLACE FUNCTION enforce_max_four_readings_per_day()
RETURNS TRIGGER AS $$
DECLARE
  existing_count INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::TEXT || ':' || NEW.reading_date::TEXT));

  SELECT COUNT(*) INTO existing_count
  FROM glucose_readings
  WHERE user_id = NEW.user_id
    AND reading_date = NEW.reading_date
    AND id <> NEW.id;

  IF existing_count >= 4 THEN
    RAISE EXCEPTION 'MAX_DAILY_READINGS_EXCEEDED: You can add only 4 readings per day.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_max_four_readings ON glucose_readings;
CREATE TRIGGER trg_enforce_max_four_readings
  BEFORE INSERT OR UPDATE OF user_id, reading_date ON glucose_readings
  FOR EACH ROW
  EXECUTE FUNCTION enforce_max_four_readings_per_day();
