const express = require("express");

const router = express.Router();

const {
    register,
    login,
    getMe
} = require("../controllers/authController");

const authenticateUser = require("../middleware/authMiddleware");


// Register
router.post("/register", register);

// Login
router.post("/login", login);

// Get current user
router.get("/me", authenticateUser, getMe);


module.exports = router;