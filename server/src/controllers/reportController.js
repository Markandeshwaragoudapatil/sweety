const pool = require("../config/db");

const ALLOWED_TIME_SLOTS = [
    "Morning (fasting)",
    "After breakfast",
    "After lunch",
    "After dinner"
];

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
    const monthPrefix = lastDay.getUTCFullYear() + "-" + String(lastDay.getUTCMonth() + 1).padStart(2, "0");
    const startDate = monthPrefix + "-01";
    const endDate = monthPrefix + "-" + String(lastDay.getUTCDate()).padStart(2, "0");
    return getCustomReportData(req, res, startDate, endDate, "previous-month");
};

const getCustomReport = (req, res) => getCustomReportData(req, res, req.query.startDate, req.query.endDate);

const getAnalytics = async (req, res) => {
    const { startDate, endDate } = req.query;
    const validationError = validatePeriod(startDate, endDate);
    if (validationError) return res.status(400).json({ message: validationError });

    const timeSlot = typeof req.query.timeSlot === "string" && req.query.timeSlot.trim() ? req.query.timeSlot.trim() : null;
    if (timeSlot && !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
        return res.status(400).json({ message: "Please select a valid time slot." });
    }

    const start = new Date(startDate + "T00:00:00Z");
    const end = new Date(endDate + "T00:00:00Z");
    const periodDays = Math.round((end - start) / 86400000) + 1;
    const previousStart = new Date(start.getTime() - periodDays * 86400000).toISOString().slice(0, 10);
    const previousEnd = new Date(start.getTime() - 86400000).toISOString().slice(0, 10);

    try {
        const [summary, previousSummary, trendResult, slotResult] = await Promise.all([
            getSummary(req.user.id, startDate, endDate, timeSlot),
            getSummary(req.user.id, previousStart, previousEnd, timeSlot),
            pool.query(
                `SELECT calendar.day::date::text AS date,
                        ROUND(AVG(r.value)::numeric, 1) AS average,
                        MIN(r.value)::int AS lowest,
                        MAX(r.value)::int AS highest,
                        COUNT(r.id)::int AS "readingCount"
                 FROM generate_series($2::date, $3::date, INTERVAL '1 day') AS calendar(day)
                 LEFT JOIN readings r
                   ON r.user_id = $1
                  AND r.reading_date = calendar.day::date
                  AND ($4::varchar IS NULL OR r.time_slot = $4)
                 GROUP BY calendar.day
                 ORDER BY calendar.day`,
                [req.user.id, startDate, endDate, timeSlot]
            ),
            pool.query(
                `SELECT slots.time_slot AS "timeSlot",
                        ROUND(AVG(r.value)::numeric, 1) AS average,
                        MIN(r.value)::int AS lowest,
                        MAX(r.value)::int AS highest,
                        COUNT(r.id)::int AS count
                 FROM unnest($2::text[]) AS slots(time_slot)
                 LEFT JOIN readings r
                   ON r.user_id = $1
                  AND r.time_slot = slots.time_slot
                  AND r.reading_date BETWEEN $3 AND $4
                  AND ($5::varchar IS NULL OR r.time_slot = $5)
                 GROUP BY slots.time_slot
                 ORDER BY array_position($2::text[], slots.time_slot)`,
                [req.user.id, ALLOWED_TIME_SLOTS, startDate, endDate, timeSlot]
            )
        ]);

        const dailyTrend = trendResult.rows.map((row) => ({
            date: row.date,
            average: row.average === null ? null : Number(row.average),
            lowest: row.lowest,
            highest: row.highest,
            readingCount: row.readingCount
        }));
        const slotComparison = slotResult.rows.map((row) => ({
            timeSlot: row.timeSlot,
            average: row.average === null ? null : Number(row.average),
            lowest: row.lowest,
            highest: row.highest,
            count: row.count
        }));
        const daysRecorded = dailyTrend.filter((day) => day.readingCount > 0).length;
        const daysWithoutReadings = periodDays - daysRecorded;
        const recordedSlots = slotComparison.filter((slot) => slot.count > 0);
        const topSlot = [...recordedSlots].sort((a, b) => b.average - a.average)[0] || null;
        const insights = [];

        if (summary.count === 0) {
            insights.push("No readings were found for the selected period and time-slot filter.");
        } else {
            if (topSlot) insights.push(`${topSlot.timeSlot} has the highest average among recorded time slots (${topSlot.average} mg/dl).`);
            insights.push(`You recorded readings on ${daysRecorded} of ${periodDays} days in this period.`);
            if (daysWithoutReadings > 0) insights.push(`${daysWithoutReadings} days in this period have no recorded readings.`);
            if (previousSummary.average !== null) {
                const difference = Number((summary.average - previousSummary.average).toFixed(1));
                if (difference > 0) insights.push(`The average is ${difference} mg/dl higher than the previous ${periodDays}-day period.`);
                else if (difference < 0) insights.push(`The average is ${Math.abs(difference)} mg/dl lower than the previous ${periodDays}-day period.`);
                else insights.push("The average is unchanged compared with the previous period.");
            }
        }

        return res.status(200).json({
            period: { startDate, endDate, days: periodDays },
            timeSlot,
            overview: { ...summary, daysRecorded, daysWithoutReadings },
            dailyTrend,
            slotComparison,
            recordingConsistency: dailyTrend.map(({ date, readingCount }) => ({ date, readingCount, hasReading: readingCount > 0 })),
            periodComparison: {
                previousPeriod: { startDate: previousStart, endDate: previousEnd, average: previousSummary.average, count: previousSummary.count },
                averageDifference: previousSummary.average === null || summary.average === null ? null : Number((summary.average - previousSummary.average).toFixed(1))
            },
            insights
        });
    } catch (error) {
        console.error("Analytics report error:", error);
        return res.status(500).json({ message: "Unable to generate analytics." });
    }
};

module.exports = { getDailyReport, getMonthToDateReport, getPreviousMonthReport, getCustomReport, getAnalytics };
