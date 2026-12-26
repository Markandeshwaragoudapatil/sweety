const express = require("express");
const authenticateUser = require("../middleware/authMiddleware");
const {
    getReadings,
    getReadingById,
    createReading,
    updateReading,
    deleteReading
} = require("../controllers/readingController");

const router = express.Router();

router.use(authenticateUser);

router.get("/", getReadings);
router.post("/", createReading);
router.get("/:id", getReadingById);
router.put("/:id", updateReading);
router.delete("/:id", deleteReading);

module.exports = router;
