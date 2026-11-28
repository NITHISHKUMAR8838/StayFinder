const express = require("express");
const router = express.Router();
const pool = require("./config/db");
const upload = require("./config/upload");

// Convert uploaded image or URL into a database value
function getImageValue(req) {
  if (req.file) {
    return `/uploads/${req.file.filename}`;
  }

  if (typeof req.body.image === "string") {
    return req.body.image.trim();
  }

  return null;
}

// Validate hotel fields
function validateHotel(body) {
  const {
    title,
    latitude,
    longitude,
    price,
    discount_percent = 0,
  } = body;

  const lat = Number(latitude);
  const lng = Number(longitude);
  const amount = Number(price);
  const discount = Number(discount_percent);

  if (!title || !title.trim()) {
    return "Hotel title is required.";
  }

  if (
    latitude === undefined ||
    latitude === "" ||
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90
  ) {
    return "Valid latitude is required.";
  }

  if (
    longitude === undefined ||
    longitude === "" ||
    !Number.isFinite(lng) ||
    lng < -180 ||
    lng > 180
  ) {
    return "Valid longitude is required.";
  }

  if (
    price === undefined ||
    price === "" ||
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    return "Valid price is required.";
  }

  if (
    !Number.isFinite(discount) ||
    discount < 0 ||
    discount > 100
  ) {
    return "Discount must be between 0 and 100.";
  }

  return null;
}

// GET ALL HOTELS
router.get("/", async (req, res) => {
  try {
    const { search, minPrice, maxPrice } = req.query;

    const conditions = [];
    const values = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(`h.title ILIKE $${values.length}`);
    }

    if (minPrice !== undefined && minPrice !== "") {
      const min = Number(minPrice);

      if (!Number.isFinite(min)) {
        return res.status(400).json({
          message: "Invalid minimum price.",
        });
      }

      values.push(min);
      conditions.push(`h.price >= $${values.length}`);
    }

    if (maxPrice !== undefined && maxPrice !== "") {
      const max = Number(maxPrice);

      if (!Number.isFinite(max)) {
        return res.status(400).json({
          message: "Invalid maximum price.",
        });
      }

      values.push(max);
      conditions.push(`h.price <= $${values.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const result = await pool.query(
      `
      SELECT
        h.*,
        COALESCE(AVG(r.rating), 0)::NUMERIC(3,1)
          AS average_rating,
        COUNT(r.id)::INTEGER AS review_count
      FROM hotels h
      LEFT JOIN hotel_reviews r
        ON h.id = r.hotel_id
      ${whereClause}
      GROUP BY h.id
      ORDER BY h.id DESC
      `,
      values
    );

    res.json({
      message: "Hotels fetched successfully",
      hotels: result.rows,
      total: result.rows.length,
    });
  } catch (error) {
    console.error("Get hotels error:", error);

    res.status(500).json({
      message: "Failed to fetch hotels.",
    });
  }
});

// GET ONE HOTEL
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        h.*,
        COALESCE(AVG(r.rating), 0)::NUMERIC(3,1)
          AS average_rating,
        COUNT(r.id)::INTEGER AS review_count
      FROM hotels h
      LEFT JOIN hotel_reviews r
        ON h.id = r.hotel_id
      WHERE h.id = $1
      GROUP BY h.id
      `,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Hotel not found.",
      });
    }

    res.json({
      message: "Hotel fetched successfully",
      hotel: result.rows[0],
    });
  } catch (error) {
    console.error("Get hotel error:", error);

    res.status(500).json({
      message: "Failed to fetch hotel.",
    });
  }
});

// GET HOTEL REVIEWS
router.get("/:id/reviews", async (req, res) => {
  try {
    const hotel = await pool.query(
      "SELECT id FROM hotels WHERE id = $1",
      [req.params.id]
    );

    if (hotel.rows.length === 0) {
      return res.status(404).json({
        message: "Hotel not found.",
      });
    }

    const result = await pool.query(
      `
      SELECT id, hotel_id, customer_name,
             rating, comment, created_at
      FROM hotel_reviews
      WHERE hotel_id = $1
      ORDER BY created_at DESC
      `,
      [req.params.id]
    );

    res.json({
      message: "Reviews fetched successfully",
      reviews: result.rows,
    });
  } catch (error) {
    console.error("Get reviews error:", error);

    res.status(500).json({
      message: "Failed to fetch reviews.",
    });
  }
});

// ADD HOTEL REVIEW
router.post("/:id/reviews", async (req, res) => {
  try {
    const { customer_name, rating, comment } = req.body;

    const name = String(customer_name || "").trim();
    const review = String(comment || "").trim();
    const stars = Number(rating);

    if (!name || name.length > 100) {
      return res.status(400).json({
        message: "Enter a name (maximum 100 characters).",
      });
    }

    if (
      !Number.isInteger(stars) ||
      stars < 1 ||
      stars > 5
    ) {
      return res.status(400).json({
        message: "Rating must be between 1 and 5.",
      });
    }

    if (!review || review.length > 2000) {
      return res.status(400).json({
        message: "Review is required (maximum 2000 characters).",
      });
    }

    const hotel = await pool.query(
      "SELECT id FROM hotels WHERE id = $1",
      [req.params.id]
    );

    if (hotel.rows.length === 0) {
      return res.status(404).json({
        message: "Hotel not found.",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO hotel_reviews
        (hotel_id, customer_name, rating, comment)
      VALUES ($1, $2, $3, $4)
      RETURNING *
      `,
      [req.params.id, name, stars, review]
    );

    res.status(201).json({
      message: "Review submitted successfully",
      review: result.rows[0],
    });
  } catch (error) {
    console.error("Add review error:", error);

    res.status(500).json({
      message: "Failed to submit review.",
    });
  }
});

// ADD HOTEL
router.post("/", upload.single("image"), async (req, res) => {
  try {
    const validationError = validateHotel(req.body);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const image = getImageValue(req);

    if (!image) {
      return res.status(400).json({
        message: "Hotel image is required.",
      });
    }

    const {
      title,
      description,
      latitude,
      longitude,
      price,
      discount_percent = 0,
    } = req.body;

    const result = await pool.query(
      `
      INSERT INTO hotels
        (image, title, description, latitude,
         longitude, price, discount_percent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
      `,
      [
        image,
        title.trim(),
        description || "",
        Number(latitude),
        Number(longitude),
        Number(price),
        Number(discount_percent),
      ]
    );

    res.status(201).json({
      message: "Hotel added successfully",
      hotel: result.rows[0],
    });
  } catch (error) {
    console.error("Add hotel error:", error);

    res.status(500).json({
      message: error.message || "Failed to add hotel.",
    });
  }
});

// UPDATE HOTEL
router.put("/:id", upload.single("image"), async (req, res) => {
  try {
    const validationError = validateHotel(req.body);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const existing = await pool.query(
      "SELECT * FROM hotels WHERE id = $1",
      [req.params.id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        message: "Hotel not found.",
      });
    }

    const oldHotel = existing.rows[0];
    const image = getImageValue(req) || oldHotel.image;

    const {
      title,
      description,
      latitude,
      longitude,
      price,
      discount_percent = 0,
    } = req.body;

    const result = await pool.query(
      `
      UPDATE hotels
      SET image = $1,
          title = $2,
          description = $3,
          latitude = $4,
          longitude = $5,
          price = $6,
          discount_percent = $7
      WHERE id = $8
      RETURNING *
      `,
      [
        image,
        title.trim(),
        description || "",
        Number(latitude),
        Number(longitude),
        Number(price),
        Number(discount_percent),
        req.params.id,
      ]
    );

    res.json({
      message: "Hotel updated successfully",
      hotel: result.rows[0],
    });
  } catch (error) {
    console.error("Update hotel error:", error);

    res.status(500).json({
      message: error.message || "Failed to update hotel.",
    });
  }
});

// DELETE HOTEL
router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM hotels WHERE id = $1 RETURNING id",
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Hotel not found.",
      });
    }

    res.json({
      message: "Hotel deleted successfully",
    });
  } catch (error) {
    console.error("Delete hotel error:", error);

    res.status(500).json({
      message: "Failed to delete hotel.",
    });
  }
});

module.exports = router;