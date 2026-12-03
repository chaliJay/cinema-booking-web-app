
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import "../css/cashier.css";
import API_URL from "../config.js";
import { useTranslation } from "react-i18next";

const formatMoney = (amount) =>
  new Intl.NumberFormat("fi-FI", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount || 0));

const formatDate = (date) => {
  if (!date) return "—";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("fi-FI", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

export default function Cashier() {
   const { t } = useTranslation();
  const [stats, setStats] = useState({
    today_revenue: 0,
    tickets_sold: 0,
    bookings_today: 0,
    pending_payments: 0,
  });

  const [transactions, setTransactions] = useState([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");
  const [transactionsError, setTransactionsError] = useState("");

  // Booking lookup
  const [searchValue, setSearchValue] = useState("");
  const [bookings, setBookings] = useState([]);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [searched, setSearched] = useState(false);

  // Sell tickets
  const [movies, setMovies] = useState([]);
  const [shows, setShows] = useState([]);
  const [seats, setSeats] = useState([]);
  const [selectedMovie, setSelectedMovie] = useState("");
  const [selectedShow, setSelectedShow] = useState("");
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [customerEmail, setCustomerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [saleLoading, setSaleLoading] = useState(false);
  const [saleMessage, setSaleMessage] = useState("");
  const [saleError, setSaleError] = useState("");
  const [seatsLoading, setSeatsLoading] = useState(false);

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("rioToken")}`,
  });

  const loadStats = async () => {
    try {
      const response = await fetch(`${API_URL}/api/cashier/stats`, {
        headers: getHeaders(),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || data.message);

      setStats({
        today_revenue: Number(data.today_revenue || 0),
        tickets_sold: Number(data.tickets_sold || 0),
        bookings_today: Number(data.bookings_today || 0),
        pending_payments: Number(data.pending_payments || 0),
      });
      setStatsError("");
    } catch (error) {
      setStatsError(error.message || "Could not load statistics.");
    } finally {
      setStatsLoading(false);
    }
  };

  const loadTransactions = async () => {
    try {
      const response = await fetch(`${API_URL}/api/cashier/transactions`, {
        headers: getHeaders(),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Failed to load transactions");

      setTransactions(Array.isArray(data) ? data : []);
      setTransactionsError("");
    } catch (error) {
      setTransactionsError(error.message);
    } finally {
      setTransactionsLoading(false);
    }
  };

  useEffect(() => {
    if (!localStorage.getItem("rioToken")) {
      window.location.href = "/login";
      return;
    }

    loadStats();
    loadTransactions();

    const loadMovies = async () => {
      try {
        const response = await fetch(`${API_URL}/api/movies`);
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || "Could not load movies");

        setMovies(Array.isArray(data) ? data : []);
      } catch (error) {
        setSaleError(error.message);
      }
    };

    loadMovies();
  }, []);

  // Load showtimes when the cashier selects a movie
  useEffect(() => {
    if (!selectedMovie) {
      setShows([]);
      setSelectedShow("");
      setSeats([]);
      setSelectedSeats([]);
      return;
    }

    const loadShows = async () => {
      try {
        setShows([]);
        setSelectedShow("");
        setSeats([]);
        setSelectedSeats([]);

        const response = await fetch(
          `${API_URL}/api/movies/${selectedMovie}/shows`
        );
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || "Could not load showtimes");

        const flattened = (Array.isArray(data) ? data : []).flatMap((theater) =>
          (theater.shows || []).map((show) => ({
            ...show,
            theaterName: theater.name,
          }))
        );

        setShows(flattened);
      } catch (error) {
        setSaleError(error.message);
      }
    };

    loadShows();
  }, [selectedMovie]);

  // Load available seats when a showtime is selected
  useEffect(() => {
    if (!selectedShow) {
      setSeats([]);
      setSelectedSeats([]);
      return;
    }

    const loadSeats = async () => {
      setSeatsLoading(true);
      setSelectedSeats([]);
      setSaleError("");

      try {
        const response = await fetch(
          `${API_URL}/api/cashier/shows/${selectedShow}/seats`,
          { headers: getHeaders() }
        );
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || "Could not load seats");

        setSeats(Array.isArray(data) ? data : []);
      } catch (error) {
        setSaleError(error.message);
      } finally {
        setSeatsLoading(false);
      }
    };

    loadSeats();
  }, [selectedShow]);

  const currentShow = shows.find(
    (show) => String(show.id) === String(selectedShow)
  );

  const ticketPrice = Number(currentShow?.price || 0);
  const saleTotal = ticketPrice * selectedSeats.length;

  const toggleSeat = (seat) => {
    if (seat.is_booked || seat.is_owner_seat) return;

    const key = `${seat.row_label}-${seat.seat_label}`;

    setSelectedSeats((previous) => {
      const exists = previous.some(
        (item) => `${item.row}-${item.number}` === key
      );

      if (exists) {
        return previous.filter(
          (item) => `${item.row}-${item.number}` !== key
        );
      }

      if (previous.length >= 6) {
        setSaleError("You can sell a maximum of 6 tickets per booking.");
        return previous;
      }

      setSaleError("");

      return [
        ...previous,
        { row: String(seat.row_label), number: String(seat.seat_label) },
      ];
    });
  };

  const handleSellTickets = async (event) => {
    event.preventDefault();

    setSaleMessage("");
    setSaleError("");

    if (!selectedMovie || !selectedShow) {
      setSaleError("Please select a movie and showtime.");
      return;
    }

    if (!customerEmail.trim()) {
      setSaleError("Please enter the customer's email.");
      return;
    }

    if (selectedSeats.length === 0) {
      setSaleError("Please select at least one seat.");
      return;
    }

    setSaleLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/cashier/sell`, {
        method: "POST",
        headers: {
          ...getHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          showId: Number(selectedShow),
          email: customerEmail.trim(),
          seats: selectedSeats,
          paymentMethod,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not complete ticket sale.");
      }

      setSaleMessage(
        `Sale completed! Booking #${data.bookingId} — ${formatMoney(data.total)} paid by ${data.paymentMethod}.`
      );

      setCustomerEmail("");
      setSelectedSeats([]);

      // Refresh seat availability and dashboard data
      const seatResponse = await fetch(
        `${API_URL}/api/cashier/shows/${selectedShow}/seats`,
        { headers: getHeaders() }
      );
      const seatData = await seatResponse.json();
      if (seatResponse.ok) setSeats(seatData);

      await Promise.all([loadStats(), loadTransactions()]);
    } catch (error) {
      setSaleError(error.message);
    } finally {
      setSaleLoading(false);
    }
  };

  // Booking lookup
  const handleBookingSearch = async (event) => {
    event.preventDefault();

    const search = searchValue.trim();

    if (!search) {
      setBookingError("Enter a booking ID or customer email.");
      setBookings([]);
      setSearched(false);
      return;
    }

    setBookingLoading(true);
    setBookingError("");
    setBookings([]);
    setSearched(true);

    try {
      const response = await fetch(
        `${API_URL}/api/cashier/bookings?search=${encodeURIComponent(search)}`,
        { headers: getHeaders() }
      );
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Failed to search bookings");

      setBookings(Array.isArray(data) ? data : []);
    } catch (error) {
      setBookingError(error.message);
    } finally {
      setBookingLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("rioToken");
    localStorage.removeItem("rioUser");
    window.location.href = "/login";
  };

  return (
    <div className="cashier-page">
      <aside className="cashier-sidebar">
        <Link to="/" className="cashier-brand">
          RIO <span>CINEMA</span>
        </Link>

        <nav>
          <Link to="/">Home</Link>
          <a href="#dashboard">Dashboard</a>
          <a href="#sell-tickets">Sell Tickets</a>
          <a href="#bookings">Booking Lookup</a>
          <a href="#transactions">Transactions</a>
        </nav>

        <button onClick={logout}>Logout</button>
      </aside>

      <main className="cashier-main">
        <header className="cashier-header">
          <div>
            <p>RIO CINEMA MANAGEMENT</p>
            <h1>Cashier Dashboard</h1>
          </div>
          <span>Cashier Panel</span>
        </header>

        {/* DASHBOARD STATISTICS */}
        <section className="cashier-stats" id="dashboard">
          <div className="cashier-stat-card">
            <p>Today's Revenue</p>
            <h2>{statsLoading ? "..." : formatMoney(stats.today_revenue)}</h2>
          </div>
          <div className="cashier-stat-card">
            <p>Tickets Sold</p>
            <h2>{statsLoading ? "..." : stats.tickets_sold}</h2>
          </div>
          <div className="cashier-stat-card">
            <p>Bookings Today</p>
            <h2>{statsLoading ? "..." : stats.bookings_today}</h2>
          </div>
          <div className="cashier-stat-card">
            <p>Pending Payments</p>
            <h2>{statsLoading ? "..." : stats.pending_payments}</h2>
          </div>
        </section>

        {statsError && <p className="cashier-error">{statsError}</p>}

        {/* SELL TICKETS */}
        <section className="cashier-section" id="sell-tickets">
          <h2>Sell Tickets</h2>
          <p>Create a counter booking and record cash or card payment.</p>

          <form onSubmit={handleSellTickets} className="sell-ticket-form">
            <label>
              Select Movie
              <select
                value={selectedMovie}
                onChange={(event) => {
                  setSelectedMovie(event.target.value);
                  setSaleMessage("");
                  setSaleError("");
                }}
              >
                <option value="">Choose a movie</option>
                {movies.map((movie) => (
                  <option key={movie.id} value={movie.id}>
                    {movie.title}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Select Showtime
              <select
                value={selectedShow}
                onChange={(event) => {
                  setSelectedShow(event.target.value);
                  setSaleMessage("");
                }}
                disabled={!selectedMovie || shows.length === 0}
              >
                <option value="">Choose a showtime</option>
                {shows.map((show) => (
                  <option key={show.id} value={show.id}>
                    {show.theaterName} — {show.day} — {show.time} — {formatMoney(show.price)}
                  </option>
                ))}
              </select>
            </label>

            {selectedMovie && shows.length === 0 && (
              <p>No upcoming showtimes available for this movie.</p>
            )}

            <label>
              Customer Email
              <input
                type="email"
                value={customerEmail}
                onChange={(event) => setCustomerEmail(event.target.value)}
                placeholder="customer@example.com"
                required
              />
            </label>

            <div className="seat-picker-heading">
              <h3>Select Seats</h3>
              <span>
                {selectedSeats.length} selected
              </span>
            </div>

            {!selectedShow && (
              <p>Select a showtime to load available seats.</p>
            )}

            {seatsLoading && <p>Loading seats...</p>}

            {selectedShow && !seatsLoading && (
              <>
                <div className="cinema-screen">SCREEN</div>

                <div className="cashier-seat-grid">
                  {seats.map((seat) => {
                    const key = `${seat.row_label}-${seat.seat_label}`;
                    const selected = selectedSeats.some(
                      (item) => `${item.row}-${item.number}` === key
                    );

                    return (
                      <button
                        type="button"
                        key={seat.seat_id}
                        disabled={seat.is_booked || seat.is_owner_seat}
                        className={[
                          "cashier-seat",
                          seat.is_booked ? "seat-booked" : "",
                          seat.is_owner_seat ? "seat-restricted" : "",
                          selected ? "seat-selected" : "",
                        ].join(" ")}
                        onClick={() => toggleSeat(seat)}
                        title={
                          seat.is_booked
                            ? "Already booked"
                            : seat.is_owner_seat
                              ? "Restricted seat"
                              : `Row ${seat.row_label}, seat ${seat.seat_label}`
                        }
                      >
                        {seat.row_label}{seat.seat_label}
                      </button>
                    );
                  })}
                </div>

                <div className="seat-legend">
                  <span><i className="legend-available" /> Available</span>
                  <span><i className="legend-selected" /> Selected</span>
                  <span><i className="legend-booked" /> Unavailable</span>
                </div>
              </>
            )}

            <div className="sale-summary">
              <div>
                <span>Ticket price</span>
                <strong>{formatMoney(ticketPrice)}</strong>
              </div>
              <div>
                <span>Tickets selected</span>
                <strong>{selectedSeats.length}</strong>
              </div>
              <div className="sale-total">
                <span>Total to collect</span>
                <strong>{formatMoney(saleTotal)}</strong>
              </div>
            </div>

            <label>
              Payment Method
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
              >
                <option value="cash">Cash</option>
                <option value="card">Card at counter</option>
              </select>
            </label>

            {saleError && <p className="cashier-error">{saleError}</p>}
            {saleMessage && <p className="cashier-success">{saleMessage}</p>}

            <button
              className="complete-sale-button"
              type="submit"
              disabled={saleLoading || seatsLoading}
            >
              {saleLoading ? "Processing Sale..." : `Complete Sale — ${formatMoney(saleTotal)}`}
            </button>
          </form>
        </section>

        {/* BOOKING LOOKUP */}
        <section className="cashier-section" id="bookings">
          <h2>Booking Lookup</h2>
          <p>Search bookings by booking ID or customer email.</p>

          <form onSubmit={handleBookingSearch} className="booking-search-form">
            <input
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Enter booking ID or customer email..."
            />
            <button type="submit" disabled={bookingLoading}>
              {bookingLoading ? "Searching..." : "Search Booking"}
            </button>
          </form>

          {bookingError && <p className="cashier-error">{bookingError}</p>}

          {searched && !bookingLoading && !bookingError && bookings.length === 0 && (
            <p>No bookings found.</p>
          )}

          <div className="booking-results">
            {bookings.map((booking) => (
              <div className="booking-result-card" key={booking.booking_id}>
                <div className="booking-result-header">
                  <div>
                    <span>BOOKING REFERENCE</span>
                    <h3>#{booking.booking_id}</h3>
                  </div>
                  <span className="booking-status">{booking.status || "Unknown"}</span>
                </div>

                <div className="booking-result-grid">
                  <div><span>Customer</span><strong>{booking.customer_email}</strong></div>
                  <div><span>Movie</span><strong>{booking.movie_title}</strong></div>
                  <div><span>Showtime</span><strong>{formatDate(booking.start_at)}</strong></div>
                  <div><span>Number of tickets</span><strong>{booking.ticket_count}</strong></div>
                  <div><span>Seats</span><strong>{booking.seats || "Not available"}</strong></div>
                  <div><span>Total amount</span><strong>{formatMoney(booking.total_price)}</strong></div>
                  <div>
                    <span>Payment status</span>
                    <strong className={booking.payment_status === "paid" ? "booking-paid" : "booking-unpaid"}>
                      {booking.payment_status || "Not paid"}
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* RECENT TRANSACTIONS */}
        <section className="cashier-section" id="transactions">
          <h2>Recent Transactions</h2>
          <p>Latest recorded payments from PostgreSQL.</p>

          {transactionsLoading ? (
            <p>Loading transactions...</p>
          ) : transactionsError ? (
            <p className="cashier-error">{transactionsError}</p>
          ) : transactions.length === 0 ? (
            <p>No transactions to display yet.</p>
          ) : (
            <div className="cashier-table-wrap">
              <table className="cashier-table">
                <thead>
                  <tr>
                    {["Payment ID", "Booking ID", "Customer", "Movie", "Tickets", "Amount", "Status", "Date"].map((heading) => (
                      <th key={heading}>{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr key={transaction.payment_id}>
                      <td>#{transaction.payment_id}</td>
                      <td>#{transaction.booking_id}</td>
                      <td>{transaction.customer_email}</td>
                      <td>{transaction.movie_title}</td>
                      <td>{transaction.ticket_count}</td>
                      <td>{formatMoney(transaction.amount)}</td>
                      <td>{transaction.status}</td>
                      <td>{formatDate(transaction.paid_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
    
  );
}
