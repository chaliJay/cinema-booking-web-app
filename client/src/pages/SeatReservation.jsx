import { useState, useEffect, useMemo  } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../css/seatReservation.css";
import "../css/booking.css";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import API_URL from "../config.js";
import { useTranslation } from "react-i18next";
import CheckoutSteps from "./CheckoutSteps.jsx";
import OwnerPopup from "./OwnerPopup.jsx";

const MAX_RESERVE = 6; // reservations (pay later) are limited to this
const MAX_SELECT  =  50;    // most seats one customer can select at once
const ROOMS = {
  100: { rows: 10, perRow: 10 },
  200: { rows: 20, perRow: 10 },
};

// row labels skip 13 (1..12, 14, 15...)
function buildRowLabels(count) {
  const labels = [];
  for (let n = 1; labels.length < count; n++) {
    if (n !== 13) labels.push(String(n));
  }
  return labels;
}

// snake numbering (row 1 left to right, row 2 right to left...), seat number 13 skipped
function buildSeats(rowLabels, perRow) {
  const seats = [];
  rowLabels.forEach((row, r) => {
    for (let p = 0; p < perRow; p++) {
      const base = r * perRow;
      let n = r % 2 === 0 ? base + p + 1 : base + perRow - p;
      if (n >= 13) n += 1;
      seats.push({ id: `${row}-${p + 1}`, row, number: n });
    }
  });
  return seats;
}

const SEAT_MAPS = Object.fromEntries(
  Object.entries(ROOMS).map(([size, { rows, perRow }]) => {
    const rowLabels = buildRowLabels(rows);
    return [size, { ROWS: rowLabels, ALL_SEATS: buildSeats(rowLabels, perRow) }];
  })
);

function SeatIcon({ number }) {
  return (
    <svg className="seat-svg" viewBox="0 0 40 40">
      <rect className="part" x="9" y="3" width="22" height="19" rx="5" />
      <rect className="part" x="3" y="15" width="7" height="18" rx="3" />
      <rect className="part" x="30" y="15" width="7" height="18" rx="3" />
      <rect className="part" x="8" y="22" width="24" height="12" rx="4" />
      <text className="seat-num" x="20" y="13" textAnchor="middle" dominantBaseline="middle">
        {number}
      </text>
    </svg>
  );
}

function WheelchairIcon({ number }) {
  return (
    <svg className="seat-svg" viewBox="0 0 40 40">
      <rect className="part" x="2" y="2" width="36" height="36" rx="6" />
      <g className="wc-person">
        <circle cx="19" cy="9.5" r="1.8" />
        <path d="M19 13 V21 H26 L28.5 27 M19 16.5 H25 M16 18.5 A6.5 6.5 0 1 0 24 26.5" />
      </g>
      <text className="seat-num" x="20" y="35" textAnchor="middle">{number}</text>
    </svg>
  );
}

// a "single seat" = one free seat with a taken seat (or the wall) on both sides

function findLoneSeats(rowSeats, isTaken, countEdges) {
  const lone = [];
  rowSeats.forEach((seat, i) => {
    if (isTaken(seat)) return;
    const left = i === 0 ? countEdges : isTaken(rowSeats[i - 1]);
    const right = i === rowSeats.length - 1 ? countEdges : isTaken(rowSeats[i + 1]);
    if (left && right) lone.push(seat);
  });
  return lone;
}

function getSingleSeatWarnings({ rows, allSeats, booked, restricted, selected, countEdges = true }) {
  if (selected.length === 0) return [];
  const blocked = new Set([...booked, ...restricted]);

  const lonersFor = (selection) => {
    const out = [];
    rows.forEach((row) => {
      const rowSeats = allSeats.filter((s) => s.row === row);
      const isTaken = (s) => blocked.has(s.id) || selection.has(s.id);
      out.push(...findLoneSeats(rowSeats, isTaken, countEdges));
    });
    return out;
  };

  const before = new Set(lonersFor(new Set()).map((s) => s.id));
  return lonersFor(new Set(selected)).filter((s) => !before.has(s.id));
}


export default function SeatReservation() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { movie, theater, show } = state || {};

  const [selected, setSelected] = useState([]); // clicked, not saved yet
  const [booked, setBooked] = useState([]);     // saved in the database
  const [restrictedApi, setRestricted] = useState([]); 
  const [modalOpen, setModalOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [message, setMessage] = useState("");
  const [ownerPopup, setOwnerPopup] = useState(false);

  const roomSize = Number(show?.room_seats) === 200 ? 200 : 100;
  const { ROWS, ALL_SEATS } = SEAT_MAPS[roomSize];

  const restricted = useMemo(
    () => [
      ...new Set([
        ...restrictedApi,
        ...ALL_SEATS.filter((s) => s.number === 1).map((s) => s.id),
      ]),
    ],
    [restrictedApi, ALL_SEATS]
  );

  const singleSeats = useMemo(
    () => getSingleSeatWarnings({ rows: ROWS, allSeats: ALL_SEATS, booked, restricted, selected }),
    [ROWS, ALL_SEATS, booked, restricted, selected]
  );

  const selectedSeats = ALL_SEATS.filter((s) => selected.includes(s.id)).map((s) => ({
  row: s.row,
  number: s.number,
}));

// restore the seats when the customer comes back from a later step
useEffect(() => {
  if (state?.seats?.length) {
    setSelected(
      state.seats
        .map((st) => ALL_SEATS.find((s) => s.row === st.row && s.number === st.number)?.id)
        .filter(Boolean)
    );
  }
}, []);

const [hideWarn, setHideWarn] = useState(false);
useEffect(() => setHideWarn(false), [singleSeats]); // show again when the selection changes


  const price = show?.price ?? 12;
  const total = selected.length * price;

  // load booked seats for this show
  const loadBooked = async () => {
    const res = await fetch(`${API_URL}/api/shows/${show.id}/booked-seats`);
    const data = await res.json();
    const ids = ALL_SEATS.filter((s) =>
      data.some(
        (b) => b.row_label === s.row && b.seat_label === String(s.number)
      )
    ).map((s) => s.id);
    setBooked(ids);
  };

  const loadRestricted = async () => {
    const res = await fetch(`${API_URL}/api/shows/${show.id}/restricted-seats`);
    const data = await res.json();
    const ids = ALL_SEATS.filter((s) =>
      data.some(
        (r) => r.row_label === s.row && r.seat_label === String(s.number)
      )
    ).map((s) => s.id);
    setRestricted(ids);
  };

  useEffect(() => {
    if (show) {
      loadBooked().catch(console.error);
      loadRestricted().catch(console.error);
    }
  }, [show?.id]);

  // opened the page directly, without choosing a show
  if (!show) {
    return (
      <div className="seat-page">
        <CheckoutSteps
          current={0}
          maxStep={selected.length > 0 ? 1 : 0}
          flow={{ movie, theater, show, seats: selectedSeats }}
        />
        <h2>No show selected</h2>
        <button className="seat-confirm-btn" onClick={() => navigate("/movies")}>
          Choose a movie
        </button>
      </div>
    );
  }

  const toggleSeat = (id) => {
    if (booked.includes(id) || restricted.includes(id)) return;
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((s) => s !== id);
      return prev.length >= MAX_SELECT ? prev : [...prev, id];
    });
  };

  const goToTickets = () => {
    if (selected.length === 0) return;
    const seats = ALL_SEATS.filter((s) => selected.includes(s.id)).map((s) => ({
      row: s.row,
      number: s.number,
    }));
    navigate("/tickets", { state: { movie, theater, show, seats } });
  };

  const handleConfirm = () => {
  if (selected.length === 0) return;
  if (selected.length > MAX_RESERVE) {      // more than 6: ask first
    setOwnerPopup(true);
    return;
  }
  goToTickets();
};


  const openModal = () => {
    if (selected.length === 0) return;
    setMessage("");
    setModalOpen(true);
  };

  const closeModal = () => setModalOpen(false);

  // save booking + tickets in Postgres
  const saveBooking = async () => {
    const seats = ALL_SEATS.filter((s) => selected.includes(s.id)).map((s) => ({
      row: s.row,
      number: s.number,
    }));

    const res = await fetch(`${API_URL}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ showId: show.id, seats }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Booking failed");
    return data;
  };

  
const handlePayNow = async () => {
  setPaying(true);
  setMessage("");

  try {
    // 1. Save booking and tickets in PostgreSQL
    const bookingData = await saveBooking();

    // 2. Create Stripe session linked to this booking
    const response = await fetch(`${API_URL}/api/create-checkout-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        movieId: movie?.id,
        quantity: selected.length,
        bookingId: bookingData.bookingId
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Payment session failed.");
    }

    if (!data.url) {
      throw new Error("Stripe did not return a checkout URL.");
    }

    // 3. Redirect to Stripe
    window.location.href = data.url;

  } catch (error) {
    setMessage(error.message || "Unable to connect to the server.");
    setPaying(false);
    loadBooked().catch(console.error);
  }
};


  return (
    <>
    <Header />

    <div className="seat-page">

      <button type="button" className="back-btn" onClick={() => navigate(-1)}>
        ← Back
      </button>

         {singleSeats.length > 0 && !hideWarn && (
        <div
          role="alert"
          style={{
            position: "fixed",
            top: 110,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 99999,
            maxWidth: 460,
            display: "flex",
            gap: 12,
            alignItems: "center",
            padding: "12px 16px",
            color: "#eaaf1b",
            background: "#000000",
            border: "1px solid #e63a0b",
            borderRadius: 8,
            boxShadow: "0 6px 24px rgba(0,0,0,.6)",
            fontSize: 14,
          }}
        >
          <span>
            ⚠ This selection would leave{" "}
            {singleSeats.length === 1 ? "a single empty seat" : "single empty seats"} (
            {singleSeats.map((s) => `row ${s.row}, seat ${s.number}`).join("; ")}).
            You can still continue.
          </span>
          <button
            onClick={() => setHideWarn(true)}
            style={{ background: "none", border: "none", color: "#dd4010", fontSize: 20, cursor: "pointer" }}
          >
            ×
          </button>
        </div>
      )}

         <div className="seat-layout">
       <div className="seat-main">

  <div className="seat-grid">
    <div className="seat-row seat-exits-row">
      <span className="seat-row-label"></span>
      <div className="seat-exits">
        <div className="seat-exit">EXIT</div>
        <div className="seat-exit">EXIT</div>
      </div>
    </div>
    {[...ROWS].reverse().map((row) => (   // Row 1 nearest the screen
      <div className="seat-row" key={row}>
        <span className="seat-row-label">{row}</span>

        {ALL_SEATS.filter((s) => s.row === row).map((seat) => {
          const isBooked = booked.includes(seat.id);
          const isSelected = selected.includes(seat.id);
          const isRestricted = restricted.includes(seat.id);
          const isWheelchair = seat.row === "1" && [2, 3, 4, 5].includes(seat.number);
          return (
            <button
              key={seat.id}
              disabled={isBooked || isRestricted}
              title={isRestricted ? "Admin only" : isWheelchair ? "Wheelchair space" : ""}
              className={`seat-btn ${isSelected ? "selected" : ""} ${
                isBooked ? "booked" : ""
              } ${isRestricted ? "restricted" : ""} ${isWheelchair ? "wheelchair" : ""}`}
              onClick={() => toggleSeat(seat.id)}
            >
              {isWheelchair ? (
                <WheelchairIcon number={seat.number} />
              ) : (
                <SeatIcon number={seat.number} />
              )}
            </button>
          );
        })}
      </div>
    ))}
  </div>

  {/* screen moved to the bottom */}
  <p className="seat-screen-text">SCREEN SIDE</p>
  <div className="seat-screen"></div>

<p className="seat-info">
            Selected: {selected.length ? selected.length + " seat(s)" : "none"}
          </p>

          {selected.length > MAX_RESERVE && (
  <p className="seat-info">
    More than {MAX_RESERVE} seats: these must be paid for immediately.
  
  </p>
)}

          <button
            className="seat-confirm-btn"
            onClick={handleConfirm}
            disabled={selected.length === 0}
          >
            Confirm Booking
          </button>
        </div>

        {/* RIGHT: movie info */}
        {movie && (
          <aside className="seat-side">
            <span className="modal-eyebrow">RIO CINEMA EXPERIENCE</span>

            <h2 className="seat-hall">
              {theater?.name} | {show.day} {show.time}
            </h2>

            <div className="modal-movie">
              <img src={movie.poster_url} alt={movie.title} />
              <div>
                <h3>{movie.title}</h3>
                <p>
                  {movie.age_rating || "Movie"}
                  {movie.runtime_min ? ` • ${movie.runtime_min} min` : ""}
                </p>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* BOOKING MODAL */}
      {modalOpen && movie && (
        <div
          className="booking-modal"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeModal();
            }
          }}

          
        >
          <div className="booking-content">

            <button
              className="modal-close"
              onClick={closeModal}
              disabled={paying}
              aria-label="Close booking window"
            >
              ×
            </button>

            <span className="modal-eyebrow">
              RIO CINEMA EXPERIENCE
            </span>

            <h2>Book Your Tickets</h2>

            <div className="modal-movie">
              <img
                src={movie.poster_url}
                alt={movie.title}
              />

              <div>
                <h3>{movie.title}</h3>
                <p>
                  {movie.age_rating || "Movie"}
                  {movie.runtime_min
                    ? ` • ${movie.runtime_min} min`
                    : ""}
                </p>
              </div>
            
            </div>

            <div className="price-summary">
              <div>
                <span>Ticket price</span>
                <strong>€{total.toFixed(2)}</strong>
              </div>

              <div>
                <span>Quantity</span>
                <strong>× {selected.length}</strong>
              </div>

              <div className="total-row">
                <span>Total amount</span>
                <strong>
                  €{total.toFixed(2)}
                </strong>
              </div>
            </div>

            {message && (
              <p className="booking-message" role="alert">
                {message}
              </p>
            )}

            <button
              className="modal-pay-btn"
              onClick={handlePayNow}
              disabled={paying}
            >
              {paying
                ? "CONNECTING TO STRIPE..."
                : `PROCEED TO PAYMENT · €${total.toFixed(2)}`}
            </button>

            <p className="secure-payment">
              🔒 Secure checkout powered by Stripe
            </p>

            <button
              className="modal-cancel"
              onClick={closeModal}
              disabled={paying}
            >
              Cancel Booking
            </button>

          </div>
        </div>
      )}

        <OwnerPopup
                open={ownerPopup}
                count={selected.length}
                limit={MAX_RESERVE}
                onCancel={() => setOwnerPopup(false)}
                onYes={() => { setOwnerPopup(false); goToTickets(); }}
              />
    </div>
    <Footer></Footer>
    </>
    
  );
}