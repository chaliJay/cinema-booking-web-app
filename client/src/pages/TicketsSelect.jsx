import { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import CheckoutSteps from "./CheckoutSteps.jsx";
import { childrenAllowed, minAge } from "../ageRating.js";
import API_URL from "../config.js";
import "../css/ticketSelect.css";

const getToken = () => localStorage.getItem("rioToken");

const MAX_RESERVE = 6;               // reservations are limited to this many tickets
const CONTACT_PATH = "/contact";     // use the real path of your Contact Us route

const headers = () => ({
  "Content-Type": "application/json",
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

const euro = (n) => `${Number(n).toFixed(2)} €`;
const fmtDate = (iso) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

const TICKET_TYPES = [
  { key: "adult", label: "Adult", desc: "" },
  { key: "child", label: "Child (under 12)", desc: "Discount for children under 12 years old." },
];

export default function TicketSelect() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { movie, theater, show, seats } = state || {};

  const N = seats?.length ?? 0; // number of seats picked on the previous page

  // keep earlier choices when the customer comes back from the summary page
  const [counts, setCounts] = useState(() => {
    const c = state?.counts;
    return c && c.adult + c.child === N ? c : { adult: 0, child: 0 };
  });
  const [mode, setMode] = useState(state?.mode || "buy"); // "buy" or "reserve"
  const [quote, setQuote] = useState(null);
  const [message, setMessage] = useState("");

  const chosen = counts.adult + counts.child;
  const complete = N > 0 && chosen === N;

  // one ticket type per seat (padded with "adult" only for the price lookup)
  const types = useMemo(
    () => [
      ...Array(counts.adult).fill("adult"),
      ...Array(counts.child).fill("child"),
      ...Array(Math.max(N - chosen, 0)).fill("adult"),
    ],
    [counts, N, chosen]
  );

  useEffect(() => {
    if (!show || N === 0) return;
    fetch(`${API_URL}/api/bookings/quote`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ showId: show.id, ticketTypes: types }),
    })
      .then((r) => r.json())
      .then(setQuote)
      .catch(() => setMessage("Could not load prices."));
  }, [types.join(",")]);

  // if reservations close while the customer is here, go back to buying
  useEffect(() => {
    if (quote && quote.canReserve === false && mode === "reserve") setMode("buy");
  }, [quote]);

  if (!show || N === 0) {
    return (
      <>
        <Header />
        <div className="tk-page">
          <div className="tk-box">
            <h2>No seats selected</h2>
            <button className="tk-continue" onClick={() => navigate("/movies")}>
              Choose a movie
            </button>
          </div>
        </div>
      </>
    );
  }

  const change = (key, delta) =>
    setCounts((c) => {
      const next = c[key] + delta;
      if (next < 0) return c;
      if (delta > 0 && c.adult + c.child >= N) return c;
      return { ...c, [key]: next };
    });

  const flow = { movie, theater, show, seats, counts, mode };

  const handleContinue = () => {
    if (!complete) return;
    if (mode === "reserve" && N > MAX_RESERVE) {
    navigate(CONTACT_PATH);
    return;
  }
    navigate("/summary", { state: flow });
  };

  const hasLoyalty = complete && quote?.items?.some((i) => i.discountType === "loyalty_10th");

  return (
    <>
      <Header />
      <div className="tk-page">
        <div className="tk-layout">
          {/* LEFT: ticket selection */}
          <div className="tk-main">
            <CheckoutSteps current={1} maxStep={complete ? 2 : 1} flow={flow} />

            <section className="tk-box tk-gap">
              <h2>Buy or reserve tickets</h2>
              {quote && !quote.canReserve && (
                <p className="tk-small"> Reservations are limited to {MAX_RESERVE} tickets. You can pay for {N} tickets now,
                or choose Reserve to contact the owner.</p>
              )}
              {quote?.canReserve && quote.payBy && (
                <p className="tk-small">
                  Reserve now and pay at the cinema before {fmtDate(quote.payBy)}.
                </p>
              )}

              <div className="tk-toggle">
                <button className={mode === "buy" ? "active" : ""} onClick={() => setMode("buy")}>
                  Buy now
                </button>
                <button
                  className={mode === "reserve" ? "active" : ""}
                  onClick={() =>  (N > MAX_RESERVE ? navigate(CONTACT_PATH) : setMode("reserve"))}
                  disabled={!quote?.canReserve}
                >
                  Reserve
                </button>
              </div>
            </section>

            <section className="tk-box">
              <h2>Select your tickets</h2>

              {!childrenAllowed(movie) && (
                <p className="tk-small tk-warn">
                  This is a {minAge(movie?.age_rating)}+ movie. Children under 12 are not admitted,
                  so only adult tickets are available.
                </p>
              )}

              {quote?.isFirstShowing && (
                <p className="tk-small">A first-showing surcharge is included in the prices below.</p>
              )}

              <p className="tk-count">
                {chosen}/{N} TICKETS SELECTED
              </p>

              {TICKET_TYPES.filter((t) => t.key !== "child" || childrenAllowed(movie)).map((type, idx) => (
                <div className={`tk-type ${idx > 0 ? "tk-type-border" : ""}`} key={type.key}>
                  <div className="tk-type-info">
                    <strong>{type.label}</strong>
                    {type.desc && <p>{type.desc}</p>}
                    <span className="tk-type-price">
                      {quote?.typePrices ? euro(quote.typePrices[type.key]) : "…"}
                    </span>
                  </div>

                  <div className="tk-stepper">
                    <button
                      onClick={() => change(type.key, -1)}
                      disabled={counts[type.key] === 0}
                      aria-label={`Remove ${type.label} ticket`}
                    >
                      −
                    </button>
                    <span>{counts[type.key]}</span>
                    <button
                      onClick={() => change(type.key, 1)}
                      disabled={chosen >= N}
                      aria-label={`Add ${type.label} ticket`}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}

              {hasLoyalty && (
                <p className="tk-small tk-good">Your 10th-ticket discount has been applied.</p>
              )}
              {quote && !quote.isRegistered && (
                <p className="tk-small">
                  Log in to collect tickets: every 10th ticket for registered customers is discounted.
                </p>
              )}
            </section>

            {message && (
              <p className="tk-error" role="alert">
                {message}
              </p>
            )}

            <button className="tk-continue" onClick={handleContinue} disabled={!complete || !quote}>
              Continue
            </button>
          </div>

          {/* RIGHT: summary */}
          <aside className="tk-summary">
            <div className="tk-summary-top">
              {movie?.poster_url && <img src={movie.poster_url} alt={movie.title} />}
              <div>
                <h3>{movie?.title}</h3>
                <p className="tk-muted">
                  {movie?.age_rating || "Movie"}
                  {movie?.runtime_min ? ` • ${movie.runtime_min} min` : ""}
                </p>
                <p>{theater?.name}</p>
                <p>{show.room_seats ? `${show.room_seats}-seat room` : ""}</p>
                <p>
                  {show.day}, {show.time}
                </p>
                <p className="tk-muted">
                  Seats: {seats.map((s) => `${s.row}/${s.number}`).join(", ")}
                </p>
              </div>
            </div>

            <div className="tk-summary-total">
              {complete && quote ? (
                <>
                  <span>Total:</span> <strong>{euro(quote.total)}</strong>
                </>
              ) : (
                <>
                  <span>You'll see the ticket price at the ticket selection</span>
                  <strong>Total:</strong>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
      <Footer />
    </>
  );
}