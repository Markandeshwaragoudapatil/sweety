-- Allow user-defined reading slots while keeping the existing
-- one-reading-per-slot-per-day and maximum-four-readings rules.
ALTER TABLE readings
    DROP CONSTRAINT IF EXISTS valid_time_slot;

ALTER TABLE readings
    ALTER COLUMN time_slot TYPE VARCHAR(50);
