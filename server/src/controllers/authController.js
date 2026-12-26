const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const generateToken = (userId) =>
    jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "1d" });

const register = async (req, res) => {
    try {
        const { name, email, password } = req.body || {};

        if (!name || !email || !password) {
            return res.status(400).json({ message: "Name, email and password are required." });
        }

        if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({ message: "Invalid input." });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedName || normalizedName.length > 100) {
            return res.status(400).json({ message: "Name must contain 1 to 100 characters." });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({ message: "Please enter a valid email address." });
        }
        if (password.length < 8) {
            return res.status(400).json({ message: "Password must be at least 8 characters long." });
        }

        const existingUser = await pool.query(
            "SELECT id FROM users WHERE email = $1",
            [normalizedEmail]
        );
        if (existingUser.rows.length > 0) {
            return res.status(409).json({ message: "An account with this email already exists." });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const result = await pool.query(
            "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email",
            [normalizedName, normalizedEmail, passwordHash]
        );
        const user = result.rows[0];

        return res.status(201).json({
            message: "Account created successfully.",
            token: generateToken(user.id),
            user
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({ message: "An account with this email already exists." });
        }
        console.error("Registration error:", error);
        return res.status(500).json({ message: "Unable to create account." });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body || {};
        if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
            return res.status(400).json({ message: "Email and password are required." });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const result = await pool.query(
            "SELECT id, name, email, password_hash FROM users WHERE email = $1",
            [normalizedEmail]
        );
        const userRecord = result.rows[0];

        if (!userRecord || !(await bcrypt.compare(password, userRecord.password_hash))) {
            return res.status(401).json({ message: "Invalid email or password." });
        }

        const user = { id: userRecord.id, name: userRecord.name, email: userRecord.email };
        return res.status(200).json({
            message: "Login successful.",
            token: generateToken(user.id),
            user
        });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({ message: "Unable to log in." });
    }
};

const getMe = async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT id, name, email FROM users WHERE id = $1",
            [req.user.id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ message: "User not found." });
        }
        return res.status(200).json({ user: result.rows[0] });
    } catch (error) {
        console.error("Get current user error:", error);
        return res.status(500).json({ message: "Unable to fetch user profile." });
    }
};

module.exports = { register, login, getMe };
