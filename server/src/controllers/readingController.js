const pool = require("../config/db");

const ALLOWED_TIME_SLOTS = [
    "Morning (fasting)",
    "After breakfast",
    "After lunch",
    "After dinner"
];

const READING_FIELDS = `
    id,
    user_id,
    reading_date::text AS reading_date,
    time_slot,
    value,
    created_at
`;

const getTodayLocalDate = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());
    const dateParts = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
};

const isValidDate = (dateString) => {
    if (typeof dateString !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return false;
    }

    const [year, month, day] = dateString.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));

    return parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month - 1 &&
        parsed.getUTCDate() === day;
};

const validateReading = (body = {}) => {
    const safeBody = body && typeof body === "object" ? body : {};
    const { reading_date: readingDate, time_slot: timeSlot, value } = safeBody;

    if (value === undefined || value === null || value === "") {
        return "Please enter a glucose value.";
    }

    if (!Number.isInteger(Number(value)) || Number(value) < 40 || Number(value) > 600) {
        return "Value must be between 40 and 600 mg/dl.";
    }

    if (!isValidDate(readingDate)) {
        return "Please enter a valid date.";
    }

    if (readingDate > getTodayLocalDate()) {
        return "Date cannot be in the future.";
    }

    if (typeof timeSlot !== "string" || !ALLOWED_TIME_SLOTS.includes(timeSlot.trim())) {
        return "Please select a valid time slot.";
    }

    return null;
};

const duplicateMessage = (timeSlot) =>
    `You already have an ${timeSlot} reading for this date.`;

const getReadings = async (req, res) => {
    try {
        const values = [req.user.id];
        let query = `SELECT ${READING_FIELDS}
            FROM readings
            WHERE user_id = $1`;

        if (req.query.date) {
            if (!isValidDate(req.query.date)) {
                return res.status(400).json({ message: "Please enter a valid date." });
            }
            values.push(req.query.date);
            query += " AND reading_date = $2";
        }

        query += `
            ORDER BY reading_date DESC,
            CASE time_slot
                WHEN 'Morning (fasting)' THEN 1
                WHEN 'After breakfast' THEN 2
                WHEN 'After lunch' THEN 3
                WHEN 'After dinner' THEN 4
                ELSE 5
            END ASC,
            time_slot ASC`;

        const result = await pool.query(query, values);
        return res.status(200).json({ readings: result.rows });
    } catch (error) {
        console.error("Get readings error:", error);
        return res.status(500).json({ message: "Unable to fetch readings." });
    }
};

const getReadingById = async (req, res) => {
    try {
        const readingId = Number(req.params.id);
        if (!Number.isInteger(readingId) || readingId <= 0) {
            return res.status(400).json({ message: "Invalid reading ID." });
        }

        const result = await pool.query(
            `SELECT ${READING_FIELDS}
             FROM readings
             WHERE id = $1 AND user_id = $2`,
            [readingId, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Reading not found." });
        }

        return res.status(200).json({ reading: result.rows[0] });
    } catch (error) {
        console.error("Get reading error:", error);
        return res.status(500).json({ message: "Unable to fetch reading." });
    }
};

const createReading = async (req, res) => {
    const validationError = validateReading(req.body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    const { reading_date: readingDate, value } = req.body;
    const timeSlot = req.body.time_slot.trim();

    try {
        const duplicateResult = await pool.query(
            "SELECT id FROM readings WHERE user_id = $1 AND reading_date = $2 AND time_slot = $3",
            [req.user.id, readingDate, timeSlot]
        );

        if (duplicateResult.rows.length > 0) {
            return res.status(409).json({ message: duplicateMessage(timeSlot) });
        }

        const countResult = await pool.query(
            "SELECT COUNT(*)::int AS count FROM readings WHERE user_id = $1 AND reading_date = $2",
            [req.user.id, readingDate]
        );

        if (countResult.rows[0].count >= 4) {
            return res.status(400).json({ message: "You can add only 4 readings per day." });
        }

        const result = await pool.query(
            `INSERT INTO readings (user_id, reading_date, time_slot, value)
             VALUES ($1, $2, $3, $4)
             RETURNING ${READING_FIELDS}`,
            [req.user.id, readingDate, timeSlot, Number(value)]
        );

        return res.status(201).json({
            message: "Reading added successfully.",
            reading: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({ message: duplicateMessage(timeSlot) });
        }
        if (error.code === "23514") {
            return res.status(400).json({ message: "Invalid reading value or time slot." });
        }
        console.error("Create reading error:", error);
        return res.status(500).json({ message: "Unable to add reading." });
    }
};

const updateReading = async (req, res) => {
    const readingId = Number(req.params.id);
    if (!Number.isInteger(readingId) || readingId <= 0) {
        return res.status(400).json({ message: "Invalid reading ID." });
    }

    const validationError = validateReading(req.body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    const { reading_date: readingDate, value } = req.body;
    const timeSlot = req.body.time_slot.trim();

    try {
        const existingResult = await pool.query(
            "SELECT id FROM readings WHERE id = $1 AND user_id = $2",
            [readingId, req.user.id]
        );

        if (existingResult.rows.length === 0) {
            return res.status(404).json({ message: "Reading not found." });
        }

        const duplicateResult = await pool.query(
            `SELECT id FROM readings
             WHERE user_id = $1 AND reading_date = $2 AND time_slot = $3 AND id <> $4`,
            [req.user.id, readingDate, timeSlot, readingId]
        );

        if (duplicateResult.rows.length > 0) {
            return res.status(409).json({ message: duplicateMessage(timeSlot) });
        }

        const countResult = await pool.query(
            `SELECT COUNT(*)::int AS count
             FROM readings
             WHERE user_id = $1 AND reading_date = $2 AND id <> $3`,
            [req.user.id, readingDate, readingId]
        );

        if (countResult.rows[0].count >= 4) {
            return res.status(400).json({ message: "You can add only 4 readings per day." });
        }

        const result = await pool.query(
            `UPDATE readings
             SET reading_date = $1, time_slot = $2, value = $3
             WHERE id = $4 AND user_id = $5
             RETURNING ${READING_FIELDS}`,
            [readingDate, timeSlot, Number(value), readingId, req.user.id]
        );

        return res.status(200).json({
            message: "Reading updated successfully.",
            reading: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({ message: duplicateMessage(timeSlot) });
        }
        if (error.code === "23514") {
            return res.status(400).json({ message: "Invalid reading value or time slot." });
        }
        console.error("Update reading error:", error);
        return res.status(500).json({ message: "Unable to update reading." });
    }
};

const deleteReading = async (req, res) => {
    const readingId = Number(req.params.id);
    if (!Number.isInteger(readingId) || readingId <= 0) {
        return res.status(400).json({ message: "Invalid reading ID." });
    }

    try {
        const result = await pool.query(
            "DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id",
            [readingId, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Reading not found." });
        }

        return res.status(200).json({ message: "Reading deleted successfully." });
    } catch (error) {
        console.error("Delete reading error:", error);
        return res.status(500).json({ message: "Unable to delete reading." });
    }
};

module.exports = {
    getReadings,
    getReadingById,
    createReading,
    updateReading,
    deleteReading
};
