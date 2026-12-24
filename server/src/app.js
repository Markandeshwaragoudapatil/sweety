require("dotenv").config();

const express = require("express");
const cors = require("cors");

const pool = require("./config/db");

const app = express();

// Middleware

app.use(
    cors({
        origin: process.env.CLIENT_URL,
        credentials: true
    })
);

app.use(express.json());

// Home route

app.get("/", (req, res) => {
    res.json({
        message: "Welcome to Sweety API"
    });
});

// Health check route

app.get("/api/health", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT NOW() AS current_time"
        );

        res.status(200).json({
            status: "success",
            message: "Server and database are working",
            database_time: result.rows[0].current_time
        });

    } catch (error) {
        console.error("Database health check failed:", error);

        res.status(500).json({
            status: "error",
            message: "Database connection failed"
        });
    }
});

// Server

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Sweety server running on port ${PORT}`);
});