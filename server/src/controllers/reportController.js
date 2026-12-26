const pool = require("../config/db");

const getTodayLocalDate = () => {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
};

const isValidDate = (value) => {
    if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};

const validatePeriod = (startDate, endDate) => {
    if (!isValidDate(startDate) || !isValidDate(endDate)) return "Please provide valid start and end dates in YYYY-MM-DD format.";
    if (startDate > endDate) return "Start date cannot be after end date.";
    if (endDate > getTodayLocalDate()) return "Date cannot be in the future.";
    return null;
};

const getSummary = async (userId, startDate, endDate, timeSlot) => {
    const result = await pool.query(
        "SELECT MAX(value)::int AS highest, MIN(value)::int AS lowest, ROUND(AVG(value)::numeric, 1) AS average, COUNT(*)::int AS count FROM readings WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3 AND ($4::varchar IS NULL OR time_slot = $4)",
        [userId, startDate, endDate, timeSlot]
    );
    const row = result.rows[0];
    return { highest: row.highest, lowest: row.lowest, average: row.average === null ? null : Number(row.average), count: row.count };
};

const getReadingsForPeriod = async (userId, startDate, endDate, timeSlot, limit) => {
    const result = await pool.query(
        "SELECT id, reading_date::text AS reading_date, time_slot, value FROM readings WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3 AND ($4::varchar IS NULL OR time_slot = $4) ORDER BY reading_date DESC, CASE time_slot WHEN 'Morning (fasting)' THEN 1 WHEN 'After breakfast' THEN 2 WHEN 'After lunch' THEN 3 WHEN 'After dinner' THEN 4 ELSE 5 END, time_slot ASC LIMIT $5",
        [userId, startDate, endDate, timeSlot, limit]
    );
    return result.rows;
};

const getCustomReportData = async (req, res, startDate, endDate, reportType = "custom") => {
    const validationError = validatePeriod(startDate, endDate);
    if (validationError) return res.status(400).json({ message: validationError });
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 3, 1), 500);
    const timeSlot = typeof req.query.timeSlot === "string" && req.query.timeSlot.trim() ? req.query.timeSlot.trim() : null;

    try {
        const [summary, readings] = await Promise.all([
            getSummary(req.user.id, startDate, endDate, timeSlot),
            getReadingsForPeriod(req.user.id, startDate, endDate, timeSlot, limit)
        ]);
        return res.status(200).json({
            reportType,
            period: { startDate, endDate },
            timeSlot,
            summary,
            readings,
            totalReadings: summary.count,
            hasMore: readings.length < summary.count
        });
    } catch (error) {
        console.error("Report error:", error);
        return res.status(500).json({ message: "Unable to generate report." });
    }
};

const getDailyReport = (req, res) => {
    const selectedDate = req.query.date || getTodayLocalDate();
    return getCustomReportData(req, res, selectedDate, selectedDate, "daily");
};

const getMonthToDateReport = (req, res) => {
    const selectedDate = req.query.date || getTodayLocalDate();
    if (!isValidDate(selectedDate) || selectedDate > getTodayLocalDate()) {
        return res.status(400).json({ message: "Please enter a valid date that is not in the future." });
    }
    return getCustomReportData(req, res, selectedDate.slice(0, 7) + "-01", selectedDate, "month-to-date");
};

const getPreviousMonthReport = (req, res) => {
    const selectedDate = req.query.date || getTodayLocalDate();
    if (!isValidDate(selectedDate) || selectedDate > getTodayLocalDate()) {
        return res.status(400).json({ message: "Please enter a valid date that is not in the future." });
    }
    const [year, month] = selectedDate.split("-").map(Number);
    const lastDay = new Date(Date.UTC(year, month - 1, 0));
    const startDate = lastDay.getUTCFullYear() + "-" + String(lastDay.getUTCMonth() + 1).padStart(2, "0") + "-01";
    const endDate = lastDay.getUTCFullYear() + "-" + String(lastDay.getUTCMonth() + 1).padStart(2, "0") + "-" + String(lastDay.getUTCDate()).padStart(2, "0");
    return getCustomReportData(req, res, startDate, endDate, "previous-month");
};

const getCustomReport = (req, res) => getCustomReportData(req, res, req.query.startDate, req.query.endDate);

module.exports = { getDailyReport, getMonthToDateReport, getPreviousMonthReport, getCustomReport };
