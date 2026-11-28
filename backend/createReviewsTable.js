const pool = require("./config/db");

async function setupDatabase() {
  try {
    await pool.query(`
      ALTER TABLE hotels
      ADD COLUMN IF NOT EXISTS discount_percent
      NUMERIC(5,2) NOT NULL DEFAULT 0;
    `);

    console.log("Discount column ready!");

    await pool.query(`
      CREATE TABLE IF NOT EXISTS hotel_reviews (
        id SERIAL PRIMARY KEY,
        hotel_id INTEGER NOT NULL
          REFERENCES hotels(id) ON DELETE CASCADE,
        customer_name VARCHAR(100) NOT NULL,
        rating INTEGER NOT NULL
          CHECK (rating BETWEEN 1 AND 5),
        comment TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log("Reviews table ready!");
    console.log("Database setup completed successfully!");
  } catch (error) {
    console.error("Database setup error:", error);
  } finally {
    await pool.end();
  }
}

setupDatabase();