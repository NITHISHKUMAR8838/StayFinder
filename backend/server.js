const express = require("express");
const router = express.Router();
const pool = require("./config/db");
const upload = require("./config/upload");

// GET ALL HOTELS - Search and Price Filter (No Pagination)
router.get("/", async (req, res) => {
  try {
    const {
      search = "",
      minPrice,
      maxPrice
    } = req.query;

    let conditions = [];
    let values = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(`title ILIKE $${values.length}`);
    }

    if (minPrice !== undefined && minPrice !== "") {
      values.push(Number(minPrice));
      conditions.push(`price >= $${values.length}`);
    }

    if (maxPrice !== undefined && maxPrice !== "") {
      values.push(Number(maxPrice));
      conditions.push(`price <= $${values.length}`);
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const result = await pool.query(
      `SELECT * FROM hotels
       ${where}
       ORDER BY id DESC`,
      values
    );

    res.json({
      message: "Hotels fetched successfully",
      total: result.rows.length,
      hotels: result.rows
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to fetch hotels"
    });
  }
});

// Keep your existing POST, PUT and DELETE APIs below

module.exports = router;