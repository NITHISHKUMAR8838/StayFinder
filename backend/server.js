
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const fs = require("fs");

dotenv.config();

const pool = require("./config/db");
const upload = require("./config/upload");

const app = express();
const PORT = process.env.PORT || 5001;

// ==============================
// MIDDLEWARE
// ==============================

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded hotel images
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ==============================
// HELPER FUNCTIONS
// ==============================

// Convert optional values into numbers
function optionalNumber(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const number = Number(value);
    return Number.isFinite(number) ? number : NaN;
}

// Delete an image stored in our uploads folder
function deleteHotelImage(image) {
    if (!image || typeof image !== "string") return;

    if (!image.startsWith("/uploads/")) return;

    const filename = path.basename(image);
    const imagePath = path.join(__dirname, "uploads", filename);

    if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
    }
}

// Validate hotel information
function validateHotel({ title, description, latitude, longitude, price }) {
    if (!title || !String(title).trim()) {
        return "Hotel title is required";
    }

    if (!description || !String(description).trim()) {
        return "Hotel description is required";
    }

    if (price === undefined || price === null || price === "") {
        return "Hotel price is required";
    }

    if (!Number.isFinite(Number(price)) || Number(price) < 0) {
        return "Enter a valid hotel price";
    }

    if (latitude !== null && latitude !== undefined && !Number.isFinite(latitude)) {
        return "Invalid latitude";
    }

    if (longitude !== null && longitude !== undefined && !Number.isFinite(longitude)) {
        return "Invalid longitude";
    }

    if (latitude !== null && latitude !== undefined &&
        (latitude < -90 || latitude > 90)) {
        return "Latitude must be between -90 and 90";
    }

    if (longitude !== null && longitude !== undefined &&
        (longitude < -180 || longitude > 180)) {
        return "Longitude must be between -180 and 180";
    }

    return null;
}

// ==============================
// HOME API
// ==============================

app.get("/", (req, res) => {
    res.json({
        message: "StayFinder Hotel API is running!",
        status: "success"
    });
});

// ==============================
// DATABASE TEST API
// ==============================

app.get("/api/db-test", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            message: "PostgreSQL Connected Successfully!",
            time: result.rows[0].now
        });
    } catch (error) {
        console.error("Database Error:", error.message);

        res.status(500).json({
            message: "Database Connection Failed"
        });
    }
});

// ==============================
// GET HOTELS
// SEARCH + PRICE FILTER + PAGINATION
// ==============================

app.get("/api/hotels", async (req, res) => {
    try {
        const {
            search,
            minPrice,
            maxPrice,
            limit = 10,
            offset = 0
        } = req.query;

        const pageLimit = Number(limit);
        const pageOffset = Number(offset);

        if (
            !Number.isInteger(pageLimit) ||
            pageLimit < 1 ||
            pageLimit > 100 ||
            !Number.isInteger(pageOffset) ||
            pageOffset < 0
        ) {
            return res.status(400).json({
                message: "Invalid limit or offset"
            });
        }

        const conditions = [];
        const values = [];

        if (search && search.trim()) {
            values.push(`%${search.trim()}%`);
            conditions.push(`title ILIKE $${values.length}`);
        }

        if (minPrice !== undefined && minPrice !== "") {
            const min = Number(minPrice);

            if (!Number.isFinite(min) || min < 0) {
                return res.status(400).json({
                    message: "Invalid minimum price"
                });
            }

            values.push(min);
            conditions.push(`price >= $${values.length}`);
        }

        if (maxPrice !== undefined && maxPrice !== "") {
            const max = Number(maxPrice);

            if (!Number.isFinite(max) || max < 0) {
                return res.status(400).json({
                    message: "Invalid maximum price"
                });
            }

            values.push(max);
            conditions.push(`price <= $${values.length}`);
        }

        if (
            minPrice !== undefined && minPrice !== "" &&
            maxPrice !== undefined && maxPrice !== "" &&
            Number(minPrice) > Number(maxPrice)
        ) {
            return res.status(400).json({
                message: "Minimum price cannot exceed maximum price"
            });
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        // Get total matching hotels
        const countResult = await pool.query(
            `SELECT COUNT(*) FROM hotels ${whereClause}`,
            values
        );

        const totalHotels = Number(countResult.rows[0].count);

        // Get hotels for current page
        const dataValues = [...values, pageLimit, pageOffset];

        const result = await pool.query(
            `SELECT * FROM hotels
             ${whereClause}
             ORDER BY id ASC
             LIMIT $${dataValues.length - 1}
             OFFSET $${dataValues.length}`,
            dataValues
        );

        res.status(200).json({
            message: "Hotels fetched successfully",
            hotels: result.rows,
            pagination: {
                total: totalHotels,
                limit: pageLimit,
                offset: pageOffset,
                totalPages: Math.ceil(totalHotels / pageLimit)
            }
        });

    } catch (error) {
        console.error("Error fetching hotels:", error.message);

        res.status(500).json({
            message: "Failed to fetch hotels"
        });
    }
});

// ==============================
// POST - ADD NEW HOTEL
// SUPPORTS IMAGE UPLOAD
// ==============================

app.post("/api/hotels", upload.single("image"), async (req, res) => {
    try {
        const {
            title,
            description,
            latitude,
            longitude,
            price
        } = req.body;

        const lat = optionalNumber(latitude);
        const lng = optionalNumber(longitude);

        const validationError = validateHotel({
            title,
            description,
            latitude: lat,
            longitude: lng,
            price
        });

        if (validationError) {
            if (req.file) {
                deleteHotelImage(`/uploads/${req.file.filename}`);
            }

            return res.status(400).json({
                message: validationError
            });
        }

        const image = req.file
            ? `/uploads/${req.file.filename}`
            : (req.body.image || "");

        const result = await pool.query(
            `INSERT INTO hotels
             (image, title, description, latitude, longitude, price)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [
                image,
                title.trim(),
                description.trim(),
                lat,
                lng,
                Number(price)
            ]
        );

        res.status(201).json({
            message: "Hotel added successfully",
            hotel: result.rows[0]
        });

    } catch (error) {
        if (req.file) {
            deleteHotelImage(`/uploads/${req.file.filename}`);
        }

        console.error("Error adding hotel:", error.message);

        res.status(500).json({
            message: "Failed to add hotel"
        });
    }
});

// ==============================
// PUT - UPDATE HOTEL
// ==============================

app.put("/api/hotels/:id", upload.single("image"), async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                message: "Invalid hotel ID"
            });
        }

        const existingResult = await pool.query(
            "SELECT * FROM hotels WHERE id = $1",
            [id]
        );

        if (existingResult.rows.length === 0) {
            if (req.file) {
                deleteHotelImage(`/uploads/${req.file.filename}`);
            }

            return res.status(404).json({
                message: "Hotel not found"
            });
        }

        const existingHotel = existingResult.rows[0];

        const title = req.body.title ?? existingHotel.title;
        const description = req.body.description ?? existingHotel.description;
        const price = req.body.price ?? existingHotel.price;

        const lat = req.body.latitude === undefined
            ? optionalNumber(existingHotel.latitude)
            : optionalNumber(req.body.latitude);

        const lng = req.body.longitude === undefined
            ? optionalNumber(existingHotel.longitude)
            : optionalNumber(req.body.longitude);

        const validationError = validateHotel({
            title,
            description,
            latitude: lat,
            longitude: lng,
            price
        });

        if (validationError) {
            if (req.file) {
                deleteHotelImage(`/uploads/${req.file.filename}`);
            }

            return res.status(400).json({
                message: validationError
            });
        }

        const image = req.file
            ? `/uploads/${req.file.filename}`
            : (req.body.image !== undefined
                ? req.body.image
                : existingHotel.image);

        const result = await pool.query(
            `UPDATE hotels
             SET image = $1,
                 title = $2,
                 description = $3,
                 latitude = $4,
                 longitude = $5,
                 price = $6
             WHERE id = $7
             RETURNING *`,
            [
                image,
                title.trim(),
                description.trim(),
                lat,
                lng,
                Number(price),
                id
            ]
        );

        // Remove old uploaded image if a new one replaced it
        if (req.file && existingHotel.image !== image) {
            deleteHotelImage(existingHotel.image);
        }

        res.status(200).json({
            message: "Hotel updated successfully",
            hotel: result.rows[0]
        });

    } catch (error) {
        if (req.file) {
            deleteHotelImage(`/uploads/${req.file.filename}`);
        }

        console.error("Error updating hotel:", error.message);

        res.status(500).json({
            message: "Failed to update hotel"
        });
    }
});

// ==============================
// DELETE - REMOVE HOTEL
// ==============================

app.delete("/api/hotels/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                message: "Invalid hotel ID"
            });
        }

        const result = await pool.query(
            "DELETE FROM hotels WHERE id = $1 RETURNING *",
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Hotel not found"
            });
        }

        // Delete associated uploaded image
        deleteHotelImage(result.rows[0].image);

        res.status(200).json({
            message: "Hotel deleted successfully",
            hotel: result.rows[0]
        });

    } catch (error) {
        console.error("Error deleting hotel:", error.message);

        res.status(500).json({
            message: "Failed to delete hotel"
        });
    }
});

// ==============================
// ERROR HANDLER
// ==============================

app.use((error, req, res, next) => {
    console.error("Server Error:", error.message);

    if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
            message: "Image size must be 5 MB or less"
        });
    }

    if (error.message === "Only image files are allowed!") {
        return res.status(400).json({
            message: error.message
        });
    }

    res.status(500).json({
        message: "Something went wrong on the server"
    });
});

// ==============================
// START SERVER
// ==============================

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Hotel API running on port ${PORT}`);
});
const PORT = process.env.PORT || 5001;

