import { useEffect, useMemo, useState } from "react";
import "./App.css";

const API_URL = `${
  import.meta.env.VITE_API_URL ||
  "https://stayfinder-4q2v.onrender.com"
}`.replace(/\/+$/, "") + "/api/hotels";

const SERVER_URL = API_URL.replace(/\/api\/hotels$/, "");

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200";

const HOTELS_PER_PAGE = 6;

// IMAGE URL
function imageUrl(image) {
  if (!image) return DEFAULT_IMAGE;

  if (
    image.startsWith("http://") ||
    image.startsWith("https://") ||
    image.startsWith("data:")
  ) {
    return image;
  }

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

// DISCOUNT CALCULATION
function discountedPrice(price, discount) {
  const originalPrice = Number(price) || 0;
  const percentage = Number(discount) || 0;

  return originalPrice - (originalPrice * percentage) / 100;
}

// API REQUEST
async function apiRequest(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();

  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Request failed (${response.status})`
    );
  }

  return data;
}

function App() {
  // HOTEL DATA
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);

  // SEARCH AND FILTER
  const [search, setSearch] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  // PAGINATION
  const [currentPage, setCurrentPage] = useState(1);

  // MODALS
  const [showForm, setShowForm] = useState(false);
  const [editingHotel, setEditingHotel] = useState(null);
  const [selectedHotel, setSelectedHotel] = useState(null);

  // HOTEL FORM
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [imageInput, setImageInput] = useState("");
  const [imageFile, setImageFile] = useState(null);

  // REVIEWS
  const [reviews, setReviews] = useState([]);
  const [reviewName, setReviewName] = useState("");
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);

  // MESSAGES
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // FETCH HOTELS
  const loadHotels = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest(API_URL);

      setHotels(Array.isArray(data) ? data : data.hotels || []);
    } catch (err) {
      setError(err.message || "Unable to load hotels.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHotels();
  }, []);

  // SEARCH AND FILTER HOTELS
  const filteredHotels = useMemo(() => {
    return hotels.filter((hotel) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        (hotel.title || "").toLowerCase().includes(searchText) ||
        (hotel.description || "").toLowerCase().includes(searchText);

      const hotelPrice = Number(hotel.price) || 0;

      const matchesMin =
        minPrice === "" || hotelPrice >= Number(minPrice);

      const matchesMax =
        maxPrice === "" || hotelPrice <= Number(maxPrice);

      return matchesSearch && matchesMin && matchesMax;
    });
  }, [hotels, search, minPrice, maxPrice]);

  // RESET PAGE WHEN FILTERS CHANGE
  useEffect(() => {
    setCurrentPage(1);
  }, [search, minPrice, maxPrice]);

  // PAGINATION DATA
  const totalPages = Math.ceil(
    filteredHotels.length / HOTELS_PER_PAGE
  );

  const startIndex = (currentPage - 1) * HOTELS_PER_PAGE;

  const paginatedHotels = filteredHotels.slice(
    startIndex,
    startIndex + HOTELS_PER_PAGE
  );

  // KEEP PAGE VALID AFTER DELETE
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // RESET FORM
  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPrice("");
    setDiscountPercent("0");
    setLatitude("");
    setLongitude("");
    setImageInput("");
    setImageFile(null);
    setEditingHotel(null);
  };

  // OPEN ADD HOTEL FORM
  const openAddForm = () => {
    resetForm();
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // OPEN EDIT HOTEL FORM
  const openEditForm = (hotel) => {
    setEditingHotel(hotel);
    setTitle(hotel.title || "");
    setDescription(hotel.description || "");
    setPrice(hotel.price || "");
    setDiscountPercent(hotel.discount_percent ?? 0);
    setLatitude(hotel.latitude ?? "");
    setLongitude(hotel.longitude ?? "");
    setImageInput(hotel.image || "");
    setImageFile(null);

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // ADD OR UPDATE HOTEL
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setError("");
      setSuccess("");

      if (!title.trim() || !price) {
        setError("Please enter the hotel name and price.");
        return;
      }

      if (Number(price) < 0) {
        setError("Price cannot be negative.");
        return;
      }

      const discount = Number(discountPercent) || 0;

      if (discount < 0 || discount > 100) {
        setError("Discount must be between 0 and 100.");
        return;
      }

      const formData = new FormData();

      formData.append("title", title.trim());
      formData.append("description", description);
      formData.append("price", price);
      formData.append("discount_percent", String(discount));
      formData.append("latitude", latitude);
      formData.append("longitude", longitude);

      if (imageFile) {
        formData.append("image", imageFile);
      } else if (imageInput.trim()) {
        formData.append("image", imageInput.trim());
      }

      const url = editingHotel
        ? `${API_URL}/${editingHotel.id}`
        : API_URL;

      await apiRequest(url, {
        method: editingHotel ? "PUT" : "POST",
        body: formData,
      });

      setSuccess(
        editingHotel
          ? "Hotel updated successfully!"
          : "Hotel added successfully!"
      );

      setShowForm(false);
      resetForm();

      await loadHotels();
    } catch (err) {
      setError(err.message || "Unable to save hotel.");
    }
  };

  // DELETE HOTEL
  const handleDelete = async (hotel) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${hotel.title}"?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await apiRequest(`${API_URL}/${hotel.id}`, {
        method: "DELETE",
      });

      setSuccess("Hotel deleted successfully!");

      if (selectedHotel?.id === hotel.id) {
        setSelectedHotel(null);
      }

      await loadHotels();
    } catch (err) {
      setError(err.message || "Unable to delete hotel.");
    }
  };

  // LOAD HOTEL REVIEWS
  const loadReviews = async (hotelId) => {
    try {
      const data = await apiRequest(
        `${API_URL}/${hotelId}/reviews`
      );

      setReviews(
        Array.isArray(data) ? data : data.reviews || []
      );
    } catch (err) {
      setReviews([]);
      console.error("Unable to load reviews:", err.message);
    }
  };

  // OPEN HOTEL DETAILS
  const openHotelDetails = (hotel) => {
    setSelectedHotel(hotel);
    setReviews([]);
    setReviewName("");
    setReviewRating("5");
    setReviewComment("");

    loadReviews(hotel.id);
  };

  // SUBMIT CUSTOMER REVIEW
  const handleReviewSubmit = async (e) => {
    e.preventDefault();

    if (!selectedHotel) return;

    try {
      setReviewLoading(true);
      setError("");

      if (!reviewName.trim() || !reviewComment.trim()) {
        setError("Please enter your name and review.");
        return;
      }

      await apiRequest(
        `${API_URL}/${selectedHotel.id}/reviews`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            customer_name: reviewName.trim(),
            rating: Number(reviewRating),
            comment: reviewComment.trim(),
          }),
        }
      );

      setReviewName("");
      setReviewRating("5");
      setReviewComment("");

      await loadReviews(selectedHotel.id);
      await loadHotels();

      // Refresh selected hotel data
      const updatedData = await apiRequest(
        `${API_URL}/${selectedHotel.id}`
      );

      const updatedHotel = updatedData.hotel || updatedData;

      if (updatedHotel?.id) {
        setSelectedHotel(updatedHotel);
      }
    } catch (err) {
      setError(err.message || "Unable to submit review.");
    } finally {
      setReviewLoading(false);
    }
  };

  // MAP DETAILS
  const mapQuery =
    selectedHotel?.latitude != null &&
    selectedHotel?.longitude != null &&
    selectedHotel?.latitude !== "" &&
    selectedHotel?.longitude !== ""
      ? `${selectedHotel.latitude},${selectedHotel.longitude}`
      : "";

  const directionsUrl = mapQuery
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        mapQuery
      )}`
    : "";

  return (
    <div className="app">

      {/* NAVBAR */}
      <nav className="navbar">
        <div className="logo">
          <span>Stay</span>Finder
        </div>

        <div className="nav-actions">
          <button
            className="hero-button"
            onClick={openAddForm}
            style={{
              backgroundColor: "#0878d1",
              color: "#ffffff",
              border: "none",
              padding: "14px 28px",
              borderRadius: "12px",
              fontSize: "16px",
              fontWeight: "700",
              cursor: "pointer"
            }}
          >
            + Add Hotel
          </button>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">FIND YOUR PERFECT STAY</p>

          <h1>
            Discover Your
            <br />
            Perfect Getaway
          </h1>

          <p>
            Explore comfortable hotels and find the perfect
            place for your next trip.
          </p>

          {/* EXPLORE HOTELS BUTTON */}
          <button
            className="explore-hotels-btn"
            onClick={() =>
              document
                .getElementById("hotels-section")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            <span>Explore Hotels</span>
            <span className="explore-arrow">→</span>
          </button>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <main className="container" id="hotels-section">

        {error && (
          <p className="error-message">{error}</p>
        )}

        {success && (
          <p className="success-message">{success}</p>
        )}

        {/* SEARCH AND FILTERS */}
        <section className="search-panel">
          <input
            type="text"
            placeholder="Search hotels..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <input
            type="number"
            min="0"
            placeholder="Minimum price"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />

          <input
            type="number"
            min="0"
            placeholder="Maximum price"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setMinPrice("");
              setMaxPrice("");
            }}
          >
            Clear Filters
          </button>
        </section>

        {/* HOTEL HEADING */}
        <div className="section-heading">
          <div>
            <p className="eyebrow">OUR COLLECTION</p>
            <h2>Explore Our Hotels</h2>
          </div>

          <span className="count">
            {filteredHotels.length} Hotels
          </span>
        </div>

        {/* HOTEL CARDS */}
        {loading ? (
          <p className="loading-message">
            Loading hotels...
          </p>
        ) : filteredHotels.length === 0 ? (
          <p className="empty-message">
            No hotels found. Try changing your search.
          </p>
        ) : (
          <>
            <div className="hotel-grid">
              {paginatedHotels.map((hotel) => {
                const originalPrice = Number(hotel.price) || 0;
                const discount =
                  Number(hotel.discount_percent) || 0;

                const finalPrice = discountedPrice(
                  originalPrice,
                  discount
                );

                return (
                  <article
                    className="hotel-card"
                    key={hotel.id}
                  >
                    <div className="hotel-image-wrap">

                      {discount > 0 && (
                        <span className="discount-badge">
                          {discount}% OFF
                        </span>
                      )}

                      <img
                        src={imageUrl(hotel.image)}
                        alt={hotel.title}
                        role="button"
                        tabIndex={0}
                        onClick={() => openHotelDetails(hotel)}
                        onKeyDown={(e) => {
                          if (
                            e.key === "Enter" ||
                            e.key === " "
                          ) {
                            e.preventDefault();
                            openHotelDetails(hotel);
                          }
                        }}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_IMAGE;
                        }}
                      />
                    </div>

                    <div className="hotel-card-body">
                      <h3>{hotel.title}</h3>

                      <p className="description">
                        {hotel.description ||
                          "Enjoy a comfortable stay at this hotel."}
                      </p>

                      <div className="rating">
                        <span>★</span>{" "}
                        {Number(
                          hotel.average_rating || 0
                        ).toFixed(1)}

                        <span className="review-count">
                          ({hotel.review_count || 0} reviews)
                        </span>
                      </div>

                      <div className="price">
                        {discount > 0 ? (
                          <>
                            <span className="original-price">
                              ₹{originalPrice.toLocaleString("en-IN")}
                            </span>

                            <strong>
                              ₹{finalPrice.toLocaleString("en-IN", {
                                maximumFractionDigits: 0,
                              })}
                            </strong>
                          </>
                        ) : (
                          <strong>
                            ₹{originalPrice.toLocaleString("en-IN")}
                          </strong>
                        )}

                        <span className="per-night">
                          / night
                        </span>
                      </div>

                      <div className="card-actions">
                        <button
                          type="button"
                          onClick={() => openHotelDetails(hotel)}
                        >
                          View Details
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditForm(hotel)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(hotel)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* PAGINATION */}
            {totalPages > 1 && (
              <div className="pagination">
                <button
                  className="pagination-btn"
                  disabled={currentPage === 1}
                  onClick={() =>
                    setCurrentPage((page) => page - 1)
                  }
                >
                  ← Previous
                </button>

                <div className="pagination-numbers">
                  {Array.from(
                    { length: totalPages },
                    (_, index) => index + 1
                  ).map((page) => (
                    <button
                      key={page}
                      className={`page-number ${
                        currentPage === page ? "active" : ""
                      }`}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  ))}
                </div>

                <button
                  className="pagination-btn"
                  disabled={currentPage === totalPages}
                  onClick={() =>
                    setCurrentPage((page) => page + 1)
                  }
                >
                  Next →
                </button>
              </div>
            )}

            <p className="pagination-info">
              Showing {startIndex + 1}–
              {Math.min(
                startIndex + HOTELS_PER_PAGE,
                filteredHotels.length
              )}{" "}
              of {filteredHotels.length} hotels
            </p>
          </>
        )}
      </main>

      {/* ADD / EDIT HOTEL MODAL */}
      {showForm && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowForm(false);
              resetForm();
            }
          }}
        >
          <div className="modal">
            <button
              type="button"
              className="modal-close"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
            >
              ×
            </button>

            <h2>
              {editingHotel ? "Edit Hotel" : "Add New Hotel"}
            </h2>

            <form className="form" onSubmit={handleSubmit}>
              <label>Hotel Name</label>
              <input
                type="text"
                placeholder="Enter hotel name"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />

              <label>Description</label>
              <textarea
                placeholder="Enter hotel description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows="3"
              />

              <div className="two-columns">
                <div>
                  <label>Price per night (₹)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Enter price"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label>Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Discount"
                    value={discountPercent}
                    onChange={(e) =>
                      setDiscountPercent(e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="discount-preview">
                Discounted Price: ₹
                {discountedPrice(
                  price,
                  discountPercent
                ).toLocaleString("en-IN", {
                  maximumFractionDigits: 0,
                })}
              </div>

              <div className="two-columns">
                <div>
                  <label>Latitude</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="Latitude"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                  />
                </div>

                <div>
                  <label>Longitude</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="Longitude"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                  />
                </div>
              </div>

              <label>Hotel Image URL</label>
              <input
                type="text"
                placeholder="Paste image URL (optional)"
                value={imageInput}
                onChange={(e) => setImageInput(e.target.value)}
              />

              <label>Or Upload Hotel Image</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  setImageFile(e.target.files?.[0] || null)
                }
              />

              {(imageFile || imageInput) && (
                <img
                  className="preview-image"
                  src={
                    imageFile
                      ? URL.createObjectURL(imageFile)
                      : imageUrl(imageInput)
                  }
                  alt="Hotel preview"
                />
              )}

              <div className="form-actions">
                <button type="submit">
                  {editingHotel ? "Update Hotel" : "Add Hotel"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HOTEL DETAILS MODAL */}
      {selectedHotel && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedHotel(null);
            }
          }}
        >
          <div className="modal detail-modal">
            <button
              type="button"
              className="modal-close"
              onClick={() => setSelectedHotel(null)}
            >
              ×
            </button>

            <img
              className="detail-image"
              src={imageUrl(selectedHotel.image)}
              alt={selectedHotel.title}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = DEFAULT_IMAGE;
              }}
            />

            <h2>{selectedHotel.title}</h2>

            <p className="description">
              {selectedHotel.description}
            </p>

            <div className="rating">
              <span>★</span>{" "}
              {Number(
                selectedHotel.average_rating || 0
              ).toFixed(1)}

              <span className="review-count">
                ({selectedHotel.review_count || 0} reviews)
              </span>
            </div>

            <div className="detail-price">
              {Number(selectedHotel.discount_percent) > 0 && (
                <span className="original-price">
                  ₹
                  {Number(selectedHotel.price).toLocaleString("en-IN")}
                </span>
              )}

              <strong>
                ₹
                {discountedPrice(
                  selectedHotel.price,
                  selectedHotel.discount_percent
                ).toLocaleString("en-IN", {
                  maximumFractionDigits: 0,
                })}
              </strong>

              <span>/ night</span>
            </div>

            {/* GOOGLE MAP */}
            {mapQuery && (
              <div className="map-section">
                <h3>Hotel Location</h3>

                <iframe
                  className="map-frame"
                  title="Hotel location map"
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(
                    mapQuery
                  )}&z=14&output=embed`}
                  width="100%"
                  height="300"
                  style={{ border: 0 }}
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                />

                <a
                  className="directions-btn"
                  href={directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Get Directions
                </a>
              </div>
            )}

            {/* CUSTOMER REVIEWS */}
            <section className="reviews-section">
              <h3>
                Customer Reviews ({reviews.length})
              </h3>

              <form
                className="review-form"
                onSubmit={handleReviewSubmit}
              >
                <label>Your Name</label>
                <input
                  type="text"
                  placeholder="Enter your name"
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  required
                />

                <label>Rating</label>
                <select
                  value={reviewRating}
                  onChange={(e) =>
                    setReviewRating(e.target.value)
                  }
                >
                  <option value="5">★★★★★ - Excellent</option>
                  <option value="4">★★★★ - Very Good</option>
                  <option value="3">★★★ - Good</option>
                  <option value="2">★★ - Fair</option>
                  <option value="1">★ - Poor</option>
                </select>

                <label>Your Review</label>
                <textarea
                  rows="3"
                  placeholder="Write your experience..."
                  value={reviewComment}
                  onChange={(e) =>
                    setReviewComment(e.target.value)
                  }
                  required
                />

                <button
                  type="submit"
                  disabled={reviewLoading}
                >
                  {reviewLoading
                    ? "Submitting..."
                    : "Submit Review"}
                </button>
              </form>

              <div className="review-list">
                {reviews.length === 0 ? (
                  <p>No reviews yet. Be the first to review!</p>
                ) : (
                  reviews.map((review) => (
                    <article
                      className="review-card"
                      key={review.id}
                    >
                      <h4>{review.customer_name}</h4>

                      <div className="stars">
                        {"★".repeat(
                          Number(review.rating) || 0
                        )}
                        {"☆".repeat(
                          5 - (Number(review.rating) || 0)
                        )}
                      </div>

                      <p>{review.comment}</p>

                      {review.created_at && (
                        <small>
                          {new Date(
                            review.created_at
                          ).toLocaleDateString()}
                        </small>
                      )}
                    </article>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="footer">
        <p>
          © {new Date().getFullYear()} StayFinder. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

export default App;