
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Header from "./Header.jsx";
import "../css/account.css";
import API_URL from "../config.js";

export default function Account() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState("upcoming");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isFinnish = (i18n.resolvedLanguage || i18n.language || "en")
    .startsWith("fi");

  const locale = isFinnish ? "fi-FI" : "en-GB";

  useEffect(() => {
    const token = localStorage.getItem("rioToken");

    if (!token) {
      navigate("/login");
      return;
    }

    async function loadAccount() {
      try {
        const [userResponse, bookingResponse] = await Promise.all([
          fetch(`${API_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/account/bookings`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const userData = await userResponse.json();
        const bookingData = await bookingResponse.json();

        if (!userResponse.ok || !bookingResponse.ok) {
          throw new Error(
            userData.error ||
            bookingData.error ||
            t("account.load_error")
          );
        }

        setUser(userData.user || userData);
        setBookings(bookingData.bookings || []);
      } catch (err) {
        setError(err.message || t("account.unable_to_load"));

        if (err.message?.toLowerCase().includes("token")) {
          localStorage.removeItem("rioToken");
          localStorage.removeItem("rioUser");
          window.dispatchEvent(new Event("authChanged"));
          navigate("/login");
        }
      } finally {
        setLoading(false);
      }
    }

    loadAccount();
  }, [navigate, t]);

  function handleLogout() {
    localStorage.removeItem("rioToken");
    localStorage.removeItem("rioUser");
    window.dispatchEvent(new Event("authChanged"));
    navigate("/login");
  }

  function formatDate(date) {
    if (!date) return t("account.date_unavailable");

    return new Intl.DateTimeFormat(locale, {
      timeZone: "Europe/Helsinki",
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(date));
  }

  function formatTime(date) {
    if (!date) return "--:--";

    return new Intl.DateTimeFormat(locale, {
      timeZone: "Europe/Helsinki",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  }

  function formatPrice(price) {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
    }).format(Number(price || 0));
  }

  function getPaymentLabel(status) {
    if (!status) return t("account.not_paid");

    const value = status.toLowerCase();

    if (value === "paid" || value === "succeeded") {
      return t("account.paid");
    }
    if (value === "pending") return t("account.pending");
    if (value === "failed") return t("account.failed");

    return status;
  }

  const upcomingBookings = useMemo(() => {
    const now = Date.now();

    return bookings.filter(
      (booking) =>
        new Date(booking.start_at).getTime() >= now &&
        booking.booking_status !== "cancelled"
    );
  }, [bookings]);

  const previousBookings = useMemo(() => {
    const now = Date.now();

    return bookings.filter(
      (booking) =>
        new Date(booking.start_at).getTime() < now ||
        booking.booking_status === "cancelled"
    );
  }, [bookings]);

  const displayedBookings =
    filter === "upcoming"
      ? upcomingBookings
      : filter === "previous"
      ? previousBookings
      : bookings;

  return (
    <>
      <Header />

      <main className="account-page">
        <div className="account-container">

          {loading && (
            <div className="account-loading">
              <div className="account-spinner"></div>
              <p>{t("account.loading")}</p>
            </div>
          )}

          {!loading && error && (
            <div className="account-error-card">
              <h2>{t("account.unable_to_load")}</h2>
              <p>{error}</p>
              <button onClick={() => window.location.reload()}>
                {t("account.try_again")}
              </button>
            </div>
          )}

          {!loading && user && !error && (
            <>
              <section className="account-hero">
                <div>
                  <span className="account-eyebrow">
                    {t("account.membership")}
                  </span>

                  <h1>{t("account.title")}</h1>

                  <p>
                    {t("account.welcome_back", { name: user.name })}
                    {" "}
                    {t("account.welcome_description")}
                  </p>
                </div>

                <div className="account-avatar">
                  {user.name?.trim()?.charAt(0).toUpperCase() || "U"}
                </div>
              </section>

              <section className="account-profile">
                <div className="account-profile-heading">
                  <div className="account-profile-icon">✦</div>

                  <div>
                    <h2>{t("account.personal_information")}</h2>
                    <p>{t("account.registered_details")}</p>
                  </div>
                </div>

                <div className="account-profile-details">
                  <div>
                    <span>{t("account.full_name")}</span>
                    <strong>{user.name}</strong>
                  </div>

                  <div>
                    <span>{t("account.email_address")}</span>
                    <strong>{user.email}</strong>
                  </div>
                </div>
              </section>

              <section className="account-stats">
                <div className="account-stat-card">
                  <span className="account-stat-icon">▣</span>
                  <div>
                    <span>{t("account.total_bookings")}</span>
                    <strong>{bookings.length}</strong>
                  </div>
                </div>

                <div className="account-stat-card">
                  <span className="account-stat-icon">◷</span>
                  <div>
                    <span>{t("account.upcoming_movies")}</span>
                    <strong>{upcomingBookings.length}</strong>
                  </div>
                </div>

                <div className="account-stat-card">
                  <span className="account-stat-icon">✓</span>
                  <div>
                    <span>{t("account.previous_bookings")}</span>
                    <strong>{previousBookings.length}</strong>
                  </div>
                </div>
              </section>

              <section className="account-bookings">
                <div className="account-bookings-heading">
                  <div>
                    <span className="account-eyebrow">
                      {t("account.activity")}
                    </span>
                    <h2>{t("account.my_bookings")}</h2>
                    <p>{t("account.booking_description")}</p>
                  </div>

                  <button
                    className="account-browse-button"
                    onClick={() => navigate("/movies")}
                  >
                    {t("account.browse_movies")} →
                  </button>
                </div>

                <div className="account-tabs">
                  <button
                    className={filter === "upcoming" ? "active" : ""}
                    onClick={() => setFilter("upcoming")}
                  >
                    {t("account.upcoming")} ({upcomingBookings.length})
                  </button>

                  <button
                    className={filter === "previous" ? "active" : ""}
                    onClick={() => setFilter("previous")}
                  >
                    {t("account.previous")} ({previousBookings.length})
                  </button>

                  <button
                    className={filter === "all" ? "active" : ""}
                    onClick={() => setFilter("all")}
                  >
                    {t("account.all")} ({bookings.length})
                  </button>
                </div>

                {displayedBookings.length === 0 ? (
                  <div className="account-empty">
                    <div className="account-empty-icon">▣</div>

                    <h3>
                      {filter === "upcoming"
                        ? t("account.no_upcoming")
                        : filter === "previous"
                        ? t("account.no_previous")
                        : t("account.no_bookings")}
                    </h3>

                    <p>{t("account.empty_description")}</p>

                    <button onClick={() => navigate("/movies")}>
                      {t("account.explore_movies")}
                    </button>
                  </div>
                ) : (
                  <div className="account-booking-list">
                    {displayedBookings.map((booking) => {
                      const isPast =
                        new Date(booking.start_at).getTime() < Date.now();

                      const isCancelled =
                        booking.booking_status === "cancelled";

                      return (
                        <article
                          className="account-booking-card"
                          key={booking.booking_id}
                        >
                          <div className="booking-card-top">
                            <div>
                              <span className="booking-reference">
                                {t("account.booking")} #{booking.booking_id}
                              </span>

                              <h3>{booking.movie_title}</h3>
                            </div>

                            <span
                              className={`booking-status ${
                                isCancelled
                                  ? "status-cancelled"
                                  : isPast
                                  ? "status-completed"
                                  : "status-upcoming"
                              }`}
                            >
                              {isCancelled
                                ? t("account.cancelled")
                                : isPast
                                ? t("account.completed")
                                : t("account.upcoming_status")}
                            </span>
                          </div>

                          <div className="booking-card-details">
                            <div>
                              <span>{t("account.date")}</span>
                              <strong>{formatDate(booking.start_at)}</strong>
                            </div>

                            <div>
                              <span>{t("account.time")}</span>
                              <strong>{formatTime(booking.start_at)}</strong>
                            </div>

                            <div>
                              <span>{t("account.theater")}</span>
                              <strong>{booking.theater_name || "—"}</strong>
                            </div>

                            <div>
                              <span>{t("account.room")}</span>
                              <strong>{booking.room_name || "—"}</strong>
                            </div>

                            <div>
                              <span>{t("account.seats")}</span>
                              <strong>{booking.seats || "—"}</strong>
                            </div>

                            <div>
                              <span>{t("account.tickets")}</span>
                              <strong>{booking.ticket_count}</strong>
                            </div>
                          </div>

                          <div className="booking-card-footer">
                            <div>
                              <span>{t("account.payment")}</span>
                              <strong
                                className={`payment-label payment-${(
                                  booking.payment_status || "unpaid"
                                ).toLowerCase()}`}
                              >
                                {getPaymentLabel(booking.payment_status)}
                              </strong>
                            </div>

                            <div className="booking-total">
                              <span>{t("account.total")}</span>
                              <strong>
                                {formatPrice(booking.total_price)}
                              </strong>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="account-bottom-actions">
                <button onClick={() => navigate("/movies")}>
                  {t("account.browse_movies")}
                </button>

                <button
                  className="account-logout"
                  onClick={handleLogout}
                >
                  {t("account.log_out")}
                </button>
              </section>
            </>
          )}
        </div>
      </main>
    </>
  );
}
