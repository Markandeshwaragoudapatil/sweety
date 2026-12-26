const express = require("express");
const authenticateUser = require("../middleware/authMiddleware");
const {
    getDailyReport,
    getMonthToDateReport,
    getPreviousMonthReport,
    getCustomReport,
    getAnalytics
} = require("../controllers/reportController");

const router = express.Router();
router.use(authenticateUser);
router.get("/daily", getDailyReport);
router.get("/month-to-date", getMonthToDateReport);
router.get("/previous-month", getPreviousMonthReport);
router.get("/custom", getCustomReport);
router.get("/analytics", getAnalytics);
module.exports = router;
