const express = require("express");
const authenticateUser = require("../middleware/authMiddleware");
const {
    getDailyReport,
    getMonthToDateReport,
    getPreviousMonthReport
} = require("../controllers/reportController");

const router = express.Router();

router.use(authenticateUser);

router.get("/daily", getDailyReport);
router.get("/month-to-date", getMonthToDateReport);
router.get("/previous-month", getPreviousMonthReport);

module.exports = router;
