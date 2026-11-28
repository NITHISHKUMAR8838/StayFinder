import { useEffect, useState } from "react";
import "./App.css";

// BACKEND URL
const SERVER_URL = (
  import.meta.env.VITE_API_URL ||
  "https://stayfinder-4q2v.onrender.com"
).replace(/\/+$/, "");

const API_URL = `${SERVER_URL}/api/hotels`;

const HOTELS_PER_PAGE = 5;

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80";

// SAFE API RESPONSE HANDLER
async function readApiResponse(response) {
  const responseText = await response.text();

  let data;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    console.error("Non-JSON backend response:", responseText);

    throw new Error(
      `Backend returned HTML or invalid JSON. HTTP Status: ${response.status}. Check the API URL and backend logs.`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.error ||
      `Request failed. HTTP Status: ${response.status}`
    );
  }

  return data;
}

function App() {
  const [hotels, setHotels] = useState([]);
  const [search, setSearch] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [editId, setEditId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  const emptyForm = {
    title: "",
    description: "",
    image: "",
    latitude: "",
    longitude: "",
    price: "",
  };

  const [form, setForm] = useState(emptyForm);

  // IMAGE URL HELPER
  const getImageUrl = (image) => {
    if (!image) return DEFAULT_IMAGE;

    if (
      image.startsWith("http://") ||
      image.startsWith("https://") ||
      image.startsWith("data:")
    ) {
      return image;
    }

    if (image.startsWith("/uploads/")) {
      return `${SERVER_URL}${image}`;
    }

    return `${SERVER_URL}/${image.replace(/^\/+/, "")}`;
  };

  // FETCH HOTELS
  const fetchHotels = async () => {
    try {
      const response = await fetch(API_URL);
      const data = await readApiResponse(response);

      const hotelList = Array.isArray(data)
        ? data
        : Array.isArray(data.hotels)
        ? data.hotels
        : [];

      setHotels(hotelList);
    } catch (error) {
      console.error("Fetch hotels error:", error);

      alert(
        `Unable to load hotels.\n${error.message}`
      );
    } finally {
      setLoading(false);
    }
  };

  // LOAD HOTELS
  useEffect(() => {
    fetchHotels();
  }, []);

  // FORM INPUT
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // IMAGE URL INPUT
  const handleImageUrlChange = (e) => {
    const imageUrl = e.target.value;

    if (imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setSelectedFile(null);
    setImagePreview(imageUrl);

    setForm((previous) => ({
      ...previous,
      image: imageUrl,
    }));
  };

  // IMAGE UPLOAD
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image size must be 5 MB or less.");
      e.target.value = "";
      return;
    }

    if (imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    const previewUrl = URL.createObjectURL(file);

    setSelectedFile(file);
    setImagePreview(previewUrl);

    setForm((previous) => ({
      ...previous,
      image: "",
    }));
  };

  // RESET IMAGE
  const resetImageSelection = () => {
    if (imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setSelectedFile(null);
    setImagePreview("");
  };

  // ADD HOTEL
  const openAddForm = () => {
    resetImageSelection();

    setSelectedHotel(null);
    setEditId(null);
    setForm({ ...emptyForm });
    setShowForm(true);
  };

  // EDIT HOTEL
  const openEditForm = (hotel) => {
    setSelectedHotel(null);
    resetImageSelection();

    setEditId(hotel.id);

    setForm({
      title: hotel.title || "",
      description: hotel.description || "",
      image: hotel.image || "",
      latitude: hotel.latitude ?? "",
      longitude: hotel.longitude ?? "",
      price: hotel.price ?? "",
    });

    setImagePreview(
      hotel.image ? getImageUrl(hotel.image) : ""
    );

    setShowForm(true);
  };

  // CLOSE FORM
  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    resetImageSelection();

    setForm({ ...emptyForm });
    setEditId(null);
  };

  // SAVE HOTEL
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (saving) return;

    if (!form.title.trim()) {
      alert("Please enter the hotel name.");
      return;
    }

    if (!form.description.trim()) {
      alert("Please enter the hotel description.");
      return;
    }

    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    const price = Number(form.price);

    if (
      form.latitude === "" ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      alert("Please enter a valid latitude between -90 and 90.");
      return;
    }

    if (
      form.longitude === "" ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      alert("Please enter a valid longitude between -180 and 180.");
      return;
    }

    if (
      form.price === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      alert("Please enter a valid hotel price.");
      return;
    }

    if (!selectedFile && !form.image.trim()) {
      alert("Please provide a hotel image URL or upload an image.");
      return;
    }

    const formData = new FormData();

    formData.append("title", form.title.trim());
    formData.append("description", form.description.trim());
    formData.append("latitude", String(latitude));
    formData.append("longitude", String(longitude));
    formData.append("price", String(price));

    // IMAGE FILE OR IMAGE URL
    if (selectedFile) {
      formData.append("image", selectedFile);
    } else {
      formData.append("image", form.image.trim());
    }

    const url = editId
      ? `${API_URL}/${editId}`
      : API_URL;

    try {
      setSaving(true);

      console.log("Sending hotel request:", {
        url,
        method: editId ? "PUT" : "POST",
        hasImageFile: Boolean(selectedFile),
      });

      const response = await fetch(url, {
        method: editId ? "PUT" : "POST",
        body: formData,
      });

      console.log("Hotel response status:", response.status);

      const data = await readApiResponse(response);

      console.log("Hotel response data:", data);

      alert(
        editId
          ? "Hotel updated successfully!"
          : "Hotel added successfully!"
      );

      setShowForm(false);
      setSelectedFile(null);
      setImagePreview("");
      setForm({ ...emptyForm });
      setEditId(null);
      setCurrentPage(1);

      await fetchHotels();
    } catch (error) {
      console.error("Save hotel error:", error);

      alert(
        `Unable to save hotel.\n${error.message}`
      );
    } finally {
      setSaving(false);
    }
  };

  // DELETE HOTEL
  const handleDelete = async (id) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this hotel?"
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/${id}`,
        {
          method: "DELETE",
        }
      );

      await readApiResponse(response);

      alert("Hotel deleted successfully!");

      setSelectedHotel(null);

      await fetchHotels();
    } catch (error) {
      console.error("Delete hotel error:", error);
      alert(error.message);
    }
  };

  // SEARCH AND PRICE FILTER
  const filteredHotels = hotels.filter((hotel) => {
    const hotelName = (
      hotel.title || ""
    ).toLowerCase();

    const searchText = search.trim().toLowerCase();
    const price = Number(hotel.price);

    const matchesSearch =
      hotelName.includes(searchText);

    const matchesMinPrice =
      minPrice === "" ||
      price >= Number(minPrice);

    const matchesMaxPrice =
      maxPrice === "" ||
      price <= Number(maxPrice);

    return (
      matchesSearch &&
      matchesMinPrice &&
      matchesMaxPrice
    );
  });

  // PAGINATION
  const totalHotels = filteredHotels.length;

  const totalPages = Math.ceil(
    totalHotels / HOTELS_PER_PAGE
  );

  const startIndex =
    (currentPage - 1) * HOTELS_PER_PAGE;

  const endIndex =
    startIndex + HOTELS_PER_PAGE;

  const currentHotels = filteredHotels.slice(
    startIndex,
    endIndex
  );

  // PREVIOUS PAGE
  const handlePreviousPage = () => {
    setCurrentPage((previous) =>
      Math.max(previous - 1, 1)
    );

    document.getElementById("hotels")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  // NEXT PAGE
  const handleNextPage = () => {
    setCurrentPage((previous) =>
      Math.min(previous + 1, totalPages)
    );

    document.getElementById("hotels")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  // SELECT PAGE
  const handlePageChange = (page) => {
    setCurrentPage(page);

    document.getElementById("hotels")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  // CLEAR FILTERS
  const clearFilters = () => {
    setSearch("");
    setMinPrice("");
    setMaxPrice("");
    setCurrentPage(1);
  };

  // RESET PAGE WHEN FILTERS CHANGE
  useEffect(() => {
    setCurrentPage(1);
  }, [search, minPrice, maxPrice]);

  // KEEP PAGE VALID
  useEffect(() => {
    if (
      totalPages > 0 &&
      currentPage > totalPages
    ) {
      setCurrentPage(totalPages);
    }

    if (
      totalPages === 0 &&
      currentPage !== 1
    ) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  // GOOGLE MAPS DIRECTIONS
  const handleGetDirections = () => {
    if (!selectedHotel) return;

    const latitude = Number(selectedHotel.latitude);
    const longitude = Number(selectedHotel.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      alert("This hotel does not have a valid location.");
      return;
    }

    const mapUrl =
      `https://www.google.com/maps/dir/?api=1` +
      `&destination=${latitude},${longitude}` +
      `&travelmode=driving`;

    window.open(
      mapUrl,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="stayfinder">
      {/* NAVBAR */}
      <nav className="navbar">
        <div className="brand">
          <span className="brand-icon">✦</span>
          StayFinder
        </div>

        <div className="nav-links">
          <button onClick={() => setSelectedHotel(null)}>
            Home
          </button>

          <button
            onClick={() =>
              document.getElementById("hotels")?.scrollIntoView({
                behavior: "smooth",
              })
            }
          >
            Explore
          </button>
        </div>

        <button
          className="add-hotel-btn"
          onClick={openAddForm}
        >
          + Add Hotel
        </button>
      </nav>

      {/* HERO */}
      <section className="hero">
        <div className="hero-content">
          <span className="hero-tag">
            YOUR NEXT STAY STARTS HERE
          </span>

          <h1>
            Find Your Perfect
            <span> Stay Away From Home.</span>
          </h1>

          <p>
            Discover comfortable hotels, beautiful
            destinations and unforgettable experiences.
          </p>

          <button
            className="hero-btn"
            onClick={() =>
              document.getElementById("hotels")?.scrollIntoView({
                behavior: "smooth",
              })
            }
          >
            Explore Hotels →
          </button>
        </div>
      </section>

      {/* SEARCH AND FILTER */}
      <section className="search-section">
        <div className="search-box">
          <span>⌕</span>

          <input
            type="text"
            placeholder="Search hotels by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="price-filter">
          <input
            type="number"
            min="0"
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />

          <input
            type="number"
            min="0"
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>

        <button
          className="clear-filter-btn"
          onClick={clearFilters}
        >
          Clear
        </button>
      </section>

      {/* HOTEL LIST */}
      <main className="hotel-container" id="hotels">
        <div className="section-heading">
          <div>
            <span className="section-label">
              EXPLORE PLACES
            </span>

            <h2>Popular Hotels</h2>

            <p>
              Find the right place for your next stay.
            </p>
          </div>

          <span className="hotel-count">
            {totalHotels} Hotels
          </span>
        </div>

        {loading ? (
          <p className="status-message">
            Loading hotels...
          </p>
        ) : totalHotels === 0 ? (
          <div className="empty-state">
            <h3>No hotels found</h3>

            <p>
              Try another search or change your price range.
            </p>

            <button
              className="hero-btn"
              onClick={clearFilters}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <div className="hotel-grid">
              {currentHotels.map((hotel) => (
                <article
                  className="hotel-card"
                  key={hotel.id}
                >
                  <div
                    className="card-image-wrapper"
                    onClick={() => setSelectedHotel(hotel)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" ||
                        e.key === " "
                      ) {
                        e.preventDefault();
                        setSelectedHotel(hotel);
                      }
                    }}
                    title="Click to view hotel details"
                    style={{ cursor: "pointer" }}
                  >
                    <img
                      src={getImageUrl(hotel.image)}
                      alt={hotel.title || "Hotel"}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = DEFAULT_IMAGE;
                      }}
                    />

                    <span className="price-tag">
                      ₹{hotel.price}
                    </span>
                  </div>

                  <div className="card-content">
                    <h3>{hotel.title}</h3>

                    <p className="card-description">
                      {hotel.description}
                    </p>

                    <div className="card-actions">
                      <button
                        className="view-btn"
                        onClick={() => setSelectedHotel(hotel)}
                      >
                        View Details
                      </button>

                      <button
                        className="edit-btn"
                        onClick={() => openEditForm(hotel)}
                      >
                        Edit
                      </button>

                      <button
                        className="delete-btn"
                        onClick={() => handleDelete(hotel.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* PAGINATION */}
            {totalPages > 1 && (
              <div className="pagination">
                <button
                  className="pagination-btn"
                  onClick={handlePreviousPage}
                  disabled={currentPage === 1}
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
                      onClick={() => handlePageChange(page)}
                    >
                      {page}
                    </button>
                  ))}
                </div>

                <button
                  className="pagination-btn"
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages}
                >
                  Next →
                </button>
              </div>
            )}

            <p className="pagination-info">
              Showing {startIndex + 1}–
              {Math.min(endIndex, totalHotels)} of{" "}
              {totalHotels} hotels
            </p>
          </>
        )}
      </main>

      {/* HOTEL DETAILS */}
      {selectedHotel && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedHotel(null)}
        >
          <div
            className="hotel-detail-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close-btn"
              onClick={() => setSelectedHotel(null)}
            >
              ×
            </button>

            <img
              className="detail-image"
              src={getImageUrl(selectedHotel.image)}
              alt={selectedHotel.title || "Hotel"}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = DEFAULT_IMAGE;
              }}
            />

            <h2>{selectedHotel.title}</h2>

            <h3>₹{selectedHotel.price} / night</h3>

            <p>{selectedHotel.description}</p>

            <p>
              <strong>Latitude:</strong>{" "}
              {selectedHotel.latitude}
            </p>

            <p>
              <strong>Longitude:</strong>{" "}
              {selectedHotel.longitude}
            </p>

            <iframe
              title="Hotel Location"
              width="100%"
              height="250"
              loading="lazy"
              style={{
                border: 0,
                borderRadius: "10px",
              }}
              src={`https://maps.google.com/maps?q=${selectedHotel.latitude},${selectedHotel.longitude}&z=14&output=embed`}
            />

            <button
              type="button"
              className="directions-btn"
              onClick={handleGetDirections}
            >
              📍 Get Directions
            </button>
          </div>
        </div>
      )}

      {/* ADD / EDIT HOTEL FORM */}
      {showForm && (
        <div
          className="modal-overlay"
          onClick={closeForm}
        >
          <div
            className="hotel-form-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close-btn"
              onClick={closeForm}
              disabled={saving}
            >
              ×
            </button>

            <span className="section-label">
              HOTEL MANAGEMENT
            </span>

            <h2>
              {editId ? "Edit Hotel" : "Add New Hotel"}
            </h2>

            <p className="form-subtitle">
              Enter the hotel information below.
            </p>

            <form onSubmit={handleSubmit}>
              <label>Hotel Name</label>

              <input
                name="title"
                placeholder="Enter hotel name"
                value={form.title}
                onChange={handleChange}
                required
              />

              <label>Description</label>

              <textarea
                name="description"
                placeholder="Enter hotel description"
                value={form.description}
                onChange={handleChange}
                required
              />

              <label>Hotel Image URL</label>

              <input
                type="url"
                name="image"
                placeholder="Paste hotel image URL"
                value={form.image}
                onChange={handleImageUrlChange}
              />

              <p className="form-subtitle">
                Paste a direct image URL. You can also upload an image below.
              </p>

              <label>Or Upload Hotel Image</label>

              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
              />

              {(imagePreview || form.image) && (
                <div className="image-preview-container">
                  <p>Image Preview</p>

                  <img
                    src={
                      selectedFile
                        ? imagePreview
                        : getImageUrl(form.image)
                    }
                    alt="Hotel preview"
                    className="image-preview"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = DEFAULT_IMAGE;
                    }}
                  />
                </div>
              )}

              <p className="form-subtitle">
                Upload image maximum size: 5 MB.
                {editId &&
                  " Leave the image fields unchanged to keep the existing image."}
              </p>

              <div className="form-row">
                <div>
                  <label>Latitude</label>

                  <input
                    type="number"
                    step="any"
                    name="latitude"
                    placeholder="Example: 13.0827"
                    value={form.latitude}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div>
                  <label>Longitude</label>

                  <input
                    type="number"
                    step="any"
                    name="longitude"
                    placeholder="Example: 80.2707"
                    value={form.longitude}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <label>Price per night (₹)</label>

              <input
                type="number"
                min="0"
                name="price"
                placeholder="Enter price"
                value={form.price}
                onChange={handleChange}
                required
              />

              <div className="form-buttons">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="submit-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editId
                    ? "Update Hotel"
                    : "Add Hotel"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="footer">
        <h3>StayFinder</h3>

        <p>
          Find your perfect stay. Make every journey memorable.
        </p>

        <span>
          © 2026 StayFinder. All rights reserved.
        </span>
      </footer>
    </div>
  );
}

export default App;