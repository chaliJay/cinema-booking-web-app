import { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import CheckoutSteps from "./CheckoutSteps.jsx";
import API_URL from "../config.js";
import "../css/orderSummary.css";

const getToken = () => localStorage.getItem("rioToken");

const headers = () => ({
  "Content-Type": "application/json",
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

const euro = (n) => `${Number(n).toFixed(2)} €`;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fmtDate = (iso) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

const LABELS = { adult: "Adult", child: "Child (under 12)" };

export default function OrderSummary() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { movie, theater, show, seats, counts, mode = "buy" } = state || {};

  const N = seats?.length ?? 0;

  const types = useMemo(
    () => [
      ...Array(counts?.adult ?? 0).fill("adult"),
      ...Array(counts?.child ?? 0).fill("child"),
    ],
    [counts]
  );
  const valid = !!show && N > 0 && types.length === N;

  const [quote, setQuote] = useState(null);
  const [email, setEmail] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [paying, setPaying] = useState(false);
  const [message, setMessage] = useState("");
  const [reserved, setReserved] = useState(null);

  // price from the server
  useEffect(() => {
    if (!valid) return;
    fetch(`${API_URL}/api/bookings/quote`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ showId: show.id, ticketTypes: types }),
    })
      .then((r) => r.json())
      .then(setQuote)
      .catch(() => setMessage("Could not load prices."));
  }, [valid]);

  // logged-in customers: fill in their account email
  useEffect(() => {
    if (!getToken()) return;
    fetch(`${API_URL}/api/auth/me`, { headers: headers() })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user?.email) {
          setEmail(data.user.email);
          setLoggedIn(true);
        }
      })
      .catch(() => {});
  }, []);

  if (!valid) {
    return (
      <>
        <Header />
        <div className="os-page">
          <div className="os-card">
            <h2>No order to review</h2>
            <button className="os-next" onClick={() => navigate("/movies")}>
              Choose a movie
            </button>
          </div>
        </div>
      </>
    );
  }

  const flow = { movie, theater, show, seats, counts, mode };

  // group the seats by ticket type: "Adult x2 ..."
  const groups = ["adult", "child"]
    .map((type) => {
      const idx = types.map((t, i) => (t === type ? i : -1)).filter((i) => i >= 0);
      const total = idx.reduce((sum, i) => sum + (quote?.items?.[i]?.price ?? 0), 0);
      const discounts = new Set(idx.map((i) => quote?.items?.[i]?.discountType).filter(Boolean));
      return { type, idx, total, discounts };
    })
    .filter((g) => g.idx.length > 0);

  const handleNext = async () => {
    if (!EMAIL_RE.test(email.trim())) {
      setMessage("Enter a valid email address to receive your tickets.");
      return;
    }
    setPaying(true);
    setMessage("");

    try {
      // 1. save the booking (the server recalculates the price)
      const bookingRes = await fetch(`${API_URL}/api/bookings`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          showId: show.id,
          seats: seats.map((s, i) => ({ ...s, ticketType: types[i] })),
          mode,
          email: email.trim(),
        }),
      });
      const booking = await bookingRes.json();
      if (!bookingRes.ok) throw new Error(booking.error || "Booking failed");

      // reservation: seats are held, nothing to pay now
      if (mode === "reserve") {
        setReserved(booking);
        setPaying(false);
        return;
      }

      // 2. go straight to the payment page (Stripe)
      const payRes = await fetch(`${API_URL}/api/create-checkout-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: movie?.id,
          quantity: N,
          bookingId: booking.bookingId,
        }),
      });
      const pay = await payRes.json();
      if (!payRes.ok || !pay.url) throw new Error(pay.error || "Payment session failed.");

      window.location.href = pay.url;
    } catch (err) {
      setMessage(err.message || "Unable to connect to the server.");
      setPaying(false);
    }
  };

  if (reserved) {
    return (
      <>
        <Header />
        <div className="os-page">
          <div className="os-wrap">
            <div className="os-card os-center">
              <h2 className="os-title">Tickets reserved</h2>
              <p>
                Reservation number: <strong className="os-gold">#{reserved.bookingId}</strong>
              </p>
              <p>
                {movie?.title} · {theater?.name} · {show.day} {show.time}
              </p>
              <p>Seats: {seats.map((s) => `Row ${s.row}, Seat ${s.number}`).join(" · ")}</p>
              <p>
                Total to pay: <strong className="os-gold">{euro(reserved.total)}</strong>
              </p>
              <p className="os-warn">
                Pay at the cinema box office before {fmtDate(reserved.payBy)}, or the seats are
                released.
              </p>
              <button className="os-next" onClick={() => navigate("/movies")}>
                Back to movies
              </button>
            </div>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <div className="os-page">
        <div className="os-wrap">
          <CheckoutSteps current={2} maxStep={2} flow={flow} />

          <h1 className="os-title">Order Summary</h1>

          {/* email */}
          <section className="os-card">
            <h2>Enter your email address to receive your tickets</h2>
            <label htmlFor="os-email">Email Address</label>
            <input
              id="os-email"
              type="email"
              value={email}
              readOnly={loggedIn}
              onChange={(e) => setEmail(e.target.value)}
              disabled={paying}
            />
          </section>

          {/* order */}
          <section className="os-card">
            <div className="os-movie">
              {movie?.poster_url && <img src={movie.poster_url} alt={movie.title} />}
              <div>
                <h3>{movie?.title}</h3>
                <p className="os-muted">
                  {movie?.age_rating || "Movie"}
                  {movie?.runtime_min ? ` • ${movie.runtime_min} min` : ""}
                </p>
                <p>{theater?.name}</p>
                <p>{show.room_seats ? `${show.room_seats}-seat room` : ""}</p>
                <p>
                  {show.day}, {show.time}
                </p>
              </div>
            </div>

            <div className="os-line" />

            <div className="os-tickets-head">
              <h3>Tickets{mode === "reserve" ? " (reservation)" : ""}</h3>
              <button className="os-edit" onClick={() => navigate("/tickets", { state: flow })}>
                Edit
              </button>
            </div>

            {groups.map((g) => (
              <div className="os-item" key={g.type}>
                <div>
                  <span>
                    {LABELS[g.type]} x{g.idx.length}
                  </span>
                  <small>{g.idx.map((i) => `Row ${seats[i].row}, Seat ${seats[i].number}`).join(" · ")}</small>
                  {g.discounts.has("child") && <small className="os-gold">Child discount applied</small>}
                  {g.discounts.has("loyalty_10th") && (
                    <small className="os-gold">10th-ticket discount applied</small>
                  )}
                </div>
                <span>{quote ? euro(g.total) : "…"}</span>
              </div>
            ))}

            {quote?.isFirstShowing && (
              <p className="os-note">First-showing surcharge is included in the ticket prices.</p>
            )}

            <div className="os-line" />

            <div className="os-total">
              <strong>Total:</strong>
              <span>{quote ? euro(quote.total) : "…"}</span>
            </div>
          </section>

          {message && (
            <p className="os-error" role="alert">
              {message}
            </p>
          )}

          <p className="os-terms">
            By clicking "Next", you confirm that you have reviewed your order and agree to the{" "}
            <a href="/terms">terms and conditions</a> and <a href="/privacy">privacy policy</a>.
          </p>

          <button className="os-next" onClick={handleNext} disabled={paying || !quote}>
            {paying ? "Please wait..." : mode === "reserve" ? "Reserve tickets" : "Next"}
          </button>
        </div>
      </div>
      <Footer />
    </>
  );
}