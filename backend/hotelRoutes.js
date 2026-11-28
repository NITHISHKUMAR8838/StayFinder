const express = require("express");
const router = express.Router();

const pool = require("./config/db");
const upload = require("./upload");

// GET ALL HOTELS - NO PAGINATION
router.get("/", async (req, res) => {
  try {
    const { search, minPrice, maxPrice } = req.query;

    let conditions = [];
    let values = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(`title ILIKE $${values.length}`);
    }

    if (minPrice !== undefined && minPrice !== "") {
      const min = Number(minPrice);

      if (!Number.isFinite(min)) {
        return res.status(400).json({
          message: "Invalid minimum price"
        });
      }

      values.push(min);
      conditions.push(`price >= $${values.length}`);
    }

    if (maxPrice !== undefined && maxPrice !== "") {
      const max = Number(maxPrice);

      if (!Number.isFinite(max)) {
        return res.status(400).json({
          message: "Invalid maximum price"
        });
      }

      values.push(max);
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
      hotels: result.rows,
      total: result.rows.length
    });

  } catch (error) {
    console.error("Get hotels error:", error);

    res.status(500).json({
      message: "Failed to fetch hotels"
    });
  }
});


// GET SINGLE HOTEL
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM hotels WHERE id = $1",
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        message: "Hotel not found"
      });
    }

    res.json({
      message: "Hotel fetched successfully",
      hotel: result.rows[0]
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to fetch hotel"
    });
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

    const lat = Number(latitude);
    const lng = Number(longitude);
    const hotelPrice = Number(price);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      !Number.isFinite(hotelPrice) ||
      hotelPrice < 0
    ) {
      return res.status(400).json({
        message: "Invalid hotel details"
      });
    }

    const result = await pool.query(
      `INSERT INTO hotels
       (title, description, image, latitude, longitude, price)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        title.trim(),
        description,
        image,
        lat,
        lng,
        hotelPrice
      ]
    );

    res.status(201).json({
      message: "Hotel added successfully",
      hotel: result.rows[0]
    });

  } catch (error) {
    console.error("Add hotel error:", error);

    res.status(500).json({
      message: "Failed to add hotel"
    });
  }
});


// UPDATE HOTEL
router.put("/:id", upload.single("image"), async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await pool.query(
      "SELECT * FROM hotels WHERE id = $1",
      [id]
    );

    if (!existing.rows.length) {
      return res.status(404).json({
        message: "Hotel not found"
      });
    }

    const oldHotel = existing.rows[0];

    const title = req.body.title ?? oldHotel.title;
    const description =
      req.body.description ?? oldHotel.description;

    const image = req.file
      ? `/uploads/${req.file.filename}`
      : req.body.image ?? oldHotel.image;

    const latitude =
      req.body.latitude === undefined
        ? Number(oldHotel.latitude)
        : Number(req.body.latitude);

    const longitude =
      req.body.longitude === undefined
        ? Number(oldHotel.longitude)
        : Number(req.body.longitude);

    const price =
      req.body.price === undefined
        ? Number(oldHotel.price)
        : Number(req.body.price);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      return res.status(400).json({
        message: "Invalid hotel details"
      });
    }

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
        title,
        description,
        image,
        latitude,
        longitude,
        price,
        id
      ]
    );

    res.json({
      message: "Hotel updated successfully",
      hotel: result.rows[0]
    });

  } catch (error) {
    console.error("Update hotel error:", error);

    res.status(500).json({
      message: "Failed to update hotel"
    });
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
      return res.status(404).json({
        message: "Hotel not found"
      });
    }

    res.json({
      message: "Hotel deleted successfully",
      hotel: result.rows[0]
    });

  } catch (error) {
    console.error("Delete hotel error:", error);

    res.status(500).json({
      message: "Failed to delete hotel"
    });
  }
});

module.exports = router;