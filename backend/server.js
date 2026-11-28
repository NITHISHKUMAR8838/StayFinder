const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static image folder
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Import hotel routes
const hotelRoutes = require("./hotelRoutes");

// Register routes
app.use("/api/hotels", hotelRoutes);

// Home route
app.get("/", (req, res) => {
  res.send("StayFinder Hotel API Running Successfully");
});

// Server
const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Hotel API running on port ${PORT}`);
});