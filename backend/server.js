const express = require("express");
const router = express.Router();
const pool = require("./config/db");
const upload = require("./config/upload");

// GET ALL HOTELS - Search, Price Filter, Pagination
router.get("/", async (req, res) => {
  try {
    const {
      search = "",
      minPrice,
      maxPrice,
      page = 1,
      limit = 10
    } = req.query;

    const pageNumber = Math.max(1, Number(page) || 1);
    const pageSize = Math.max(1, Math.min(100, Number(limit) || 10));
    const offset = (pageNumber - 1) * pageSize;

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

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM hotels ${where}`,
      values
    );

    const total = Number(countResult.rows[0].count);

    const result = await pool.query(
      `SELECT * FROM hotels ${where}
       ORDER BY id DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      [...values, pageSize, offset]
    );

    res.json({
      message: "Hotels fetched successfully",
      hotels: result.rows,
      total,
      page: pageNumber,
      limit: pageSize,
      totalPages: Math.ceil(total / pageSize)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch hotels" });
  }
});

// ADD HOTEL
router.post("/", upload.single("image"), async (req, res) => {
  try {
    const {
      title,
      description,
      latitude,
      longitude,
      price
    } = req.body;

    const image = req.file
      ? `/uploads/${req.file.filename}`
      : req.body.image;

    if (!title || !description || !image) {
      return res.status(400).json({
        message: "Title, description and image are required"
      });
    }

    if (
      !Number.isFinite(Number(latitude)) ||
      !Number.isFinite(Number(longitude)) ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return res.status(400).json({
        message: "Invalid latitude, longitude or price"
      });
    }

    const result = await pool.query(
      `INSERT INTO hotels
       (title, description, image, latitude, longitude, price)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        title,
        description,
        image,
        Number(latitude),
        Number(longitude),
        Number(price)
      ]
    );

    res.status(201).json({
      message: "Hotel added successfully",
      hotel: result.rows[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to add hotel" });
  }
});

// UPDATE HOTEL
router.put("/:id", upload.single("image"), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      latitude,
      longitude,
      price
    } = req.body;

    const existing = await pool.query(
      "SELECT * FROM hotels WHERE id = $1",
      [id]
    );

    if (!existing.rows.length) {
      return res.status(404).json({ message: "Hotel not found" });
    }

    const oldHotel = existing.rows[0];

    const image = req.file
      ? `/uploads/${req.file.filename}`
      : req.body.image || oldHotel.image;

    const result = await pool.query(
      `UPDATE hotels
       SET title = $1,
           description = $2,
           image = $3,
           latitude = $4,
           longitude = $5,
           price = $6
       WHERE id = $7
       RETURNING *`,
      [
        title || oldHotel.title,
        description || oldHotel.description,
        image,
        latitude === undefined ? oldHotel.latitude : Number(latitude),
        longitude === undefined ? oldHotel.longitude : Number(longitude),
        price === undefined ? oldHotel.price : Number(price),
        id
      ]
    );

    res.json({
      message: "Hotel updated successfully",
      hotel: result.rows[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update hotel" });
  }
});

// DELETE HOTEL
router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM hotels WHERE id = $1 RETURNING *",
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ message: "Hotel not found" });
    }

    res.json({
      message: "Hotel deleted successfully",
      hotel: result.rows[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to delete hotel" });
  }
});

module.exports = router;