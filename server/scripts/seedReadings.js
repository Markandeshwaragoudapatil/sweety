require("dotenv").config();
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

const getDateString = (date) => {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const getLocalTodayAsUTCDate = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());
    const dateParts = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return new Date(Date.UTC(Number(dateParts.year), Number(dateParts.month) - 1, Number(dateParts.day)));
};

const slots = [
    "Morning (fasting)",
    "After breakfast",
    "After lunch",
    "After dinner"
];

// 20 days x 3 readings per day = 60 sample readings.
// Values are synthetic examples for software testing, not medical advice.
const sampleValues = [
    [96, 132, 118],
    [102, 145, 126],
    [89, 121, 110],
    [108, 154, 137],
    [94, 128, 116],
    [112, 161, 142],
    [98, 135, 120],
    [86, 119, 105],
    [105, 148, 130],
    [92, 125, 113],
    [115, 169, 147],
    [100, 139, 124],
    [90, 123, 108],
    [107, 152, 134],
    [97, 131, 117],
    [110, 158, 140],
    [84, 116, 103],
    [103, 144, 128],
    [95, 129, 115],
    [118, 174, 151]
];

async function seedReadings() {
    // Defaults make the demo seed usable with a single command.
    // Pass a different email as the first argument if needed.
    const email = (process.argv[2] || "demo@sweety.local").trim().toLowerCase();
    const demoName = "Sweety Demo";
    const demoPassword = "SweetyDemo@123";

    if (!process.env.DATABASE_URL) {
        console.error("DATABASE_URL is missing. Check server/.env.");
        process.exitCode = 1;
        return;
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Create the demo account if it does not exist. Existing profile/password stay unchanged.
        const passwordHash = await bcrypt.hash(demoPassword, 10);
        await client.query(
            `INSERT INTO users (name, email, password_hash)
             VALUES ($1, $2, $3)
             ON CONFLICT (email) DO NOTHING`,
            [demoName, email, passwordHash]
        );

        const userResult = await client.query(
            "SELECT id, email FROM users WHERE LOWER(email) = $1",
            [email]
        );

        if (userResult.rows.length === 0) {
            throw new Error(`Could not create or find the demo account: ${email}`);
        }

        const userId = userResult.rows[0].id;
        const today = getLocalTodayAsUTCDate();
        let insertedCount = 0;

        for (let dayOffset = 19; dayOffset >= 0; dayOffset--) {
            const readingDate = new Date(today);
            readingDate.setUTCDate(readingDate.getUTCDate() - dayOffset);
            const dateString = getDateString(readingDate);
            const dayIndex = 19 - dayOffset;

            // Rotate through the four required slots while keeping only 3 per day.
            const firstSlotIndex = dayIndex % slots.length;
            const daySlots = [
                slots[firstSlotIndex],
                slots[(firstSlotIndex + 1) % slots.length],
                slots[(firstSlotIndex + 2) % slots.length]
            ];

            for (let slotIndex = 0; slotIndex < daySlots.length; slotIndex++) {
                const result = await client.query(
                    `INSERT INTO readings (user_id, reading_date, time_slot, value)
                     VALUES ($1, $2, $3, $4)
                     ON CONFLICT (user_id, reading_date, time_slot) DO NOTHING
                     RETURNING id`,
                    [userId, dateString, daySlots[slotIndex], sampleValues[dayIndex][slotIndex]]
                );

                insertedCount += result.rowCount;
            }
        }

        await client.query("COMMIT");

        console.log("Demo account and sample data are ready.");
        console.log(`Email: ${userResult.rows[0].email}`);
        console.log(`Password: ${demoPassword}`);
        console.log(`New readings inserted: ${insertedCount}`);
        console.log("Attempted sample set: 60 readings across the last 20 days.");
        console.log("Existing account details and existing readings were preserved.");
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Seeding failed:", error.message);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
}

seedReadings();
