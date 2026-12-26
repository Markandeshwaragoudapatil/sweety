const pool = require("../config/db");

const getTodayLocalDate = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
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

const getSelectedDate = (req, res) => {
    const selectedDate = req.query.date || getTodayLocalDate();

    if (!isValidDate(selectedDate)) {
        res.status(400).json({ message: "Please enter a valid date in YYYY-MM-DD format." });
        return null;
    }

    if (selectedDate > getTodayLocalDate()) {
        res.status(400).json({ message: "Date cannot be in the future." });
        return null;
    }

    return selectedDate;
};

const getSummary = async (userId, startDate, endDate) => {
    const result = await pool.query(
        `SELECT
            MAX(value)::int AS highest,
            MIN(value)::int AS lowest,
            ROUND(AVG(value)::numeric, 1) AS average,
            COUNT(*)::int AS count
         FROM readings
         WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
        [userId, startDate, endDate]
    );

    const summary = result.rows[0];

    return {
        highest: summary.highest,
        lowest: summary.lowest,
        average: summary.average === null ? null : Number(summary.average),
        count: summary.count
    };
};

const getDailyReport = async (req, res) => {
    const selectedDate = getSelectedDate(req, res);
    if (!selectedDate) return;

    try {
        const summary = await getSummary(req.user.id, selectedDate, selectedDate);
        const result = await pool.query(
            `SELECT
                id,
                reading_date::text AS reading_date,
                time_slot,
                value
             FROM readings
             WHERE user_id = $1 AND reading_date = $2
             ORDER BY CASE time_slot
                WHEN 'Morning (fasting)' THEN 1
                WHEN 'After breakfast' THEN 2
                WHEN 'After lunch' THEN 3
                WHEN 'After dinner' THEN 4
             END`,
            [req.user.id, selectedDate]
        );

        return res.status(200).json({
            reportType: "daily",
            period: { startDate: selectedDate, endDate: selectedDate },
            summary,
            readings: result.rows
        });
    } catch (error) {
        console.error("Daily report error:", error);
        return res.status(500).json({ message: "Unable to generate daily report." });
    }
};

const getMonthToDateReport = async (req, res) => {
    const selectedDate = getSelectedDate(req, res);
    if (!selectedDate) return;

    const startDate = `${selectedDate.slice(0, 7)}-01`;

    try {
        const summary = await getSummary(req.user.id, startDate, selectedDate);

        return res.status(200).json({
            reportType: "month-to-date",
            period: { startDate, endDate: selectedDate },
            summary
        });
    } catch (error) {
        console.error("Month-to-date report error:", error);
        return res.status(500).json({ message: "Unable to generate month-to-date report." });
    }
};

const getPreviousMonthReport = async (req, res) => {
    const selectedDate = getSelectedDate(req, res);
    if (!selectedDate) return;

    const [year, month] = selectedDate.split("-").map(Number);
    const previousMonthLastDay = new Date(Date.UTC(year, month - 1, 0));
    const previousYear = previousMonthLastDay.getUTCFullYear();
    const previousMonth = String(previousMonthLastDay.getUTCMonth() + 1).padStart(2, "0");
    const lastDay = String(previousMonthLastDay.getUTCDate()).padStart(2, "0");
    const startDate = `${previousYear}-${previousMonth}-01`;
    const endDate = `${previousYear}-${previousMonth}-${lastDay}`;

    try {
        const summary = await getSummary(req.user.id, startDate, endDate);

        return res.status(200).json({
            reportType: "previous-month",
            period: { startDate, endDate },
            summary
        });
    } catch (error) {
        console.error("Previous month report error:", error);
        return res.status(500).json({ message: "Unable to generate previous-month report." });
    }
};

module.exports = {
    getDailyReport,
    getMonthToDateReport,
    getPreviousMonthReport
};
