-- Legacy migration retained for databases that previously allowed custom slots.
-- Existing legacy rows are not deleted. NOT VALID skips checking old rows,
-- while enforcing the four required slots for all new inserts and updates.
ALTER TABLE readings
    DROP CONSTRAINT IF EXISTS valid_time_slot;

ALTER TABLE readings
    ADD CONSTRAINT valid_time_slot
    CHECK (time_slot IN (
        'Morning (fasting)',
        'After breakfast',
        'After lunch',
        'After dinner'
    )) NOT VALID;
