
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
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
  const [printingBookingId, setPrintingBookingId] = useState(null);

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

  // Build a QR URL containing the selected booking's ticket details.
  function getTicketUrl(booking) {
    const params = new URLSearchParams({
      movie: booking.movie_title || "Rio Cinema Movie",
      reference: String(booking.booking_id),
      amount: String(Number(booking.total_price || 0)),
      status: "PAID",
    });

    if (booking.start_at) {
      params.set("showtime", booking.start_at);
    }

    if (booking.seats) {
      params.set("seats", booking.seats);
    }

    return `${window.location.origin}/ticket-view?${params.toString()}`;
  }

  // Print only the selected booking.
  function downloadBookingTicket(booking) {
    setPrintingBookingId(booking.booking_id);
  }

  useEffect(() => {
    if (printingBookingId === null) return;

    const timer = setTimeout(() => {
      window.print();
    }, 500);

    const handleAfterPrint = () => {
      setPrintingBookingId(null);
    };

    window.addEventListener("afterprint", handleAfterPrint);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [printingBookingId]);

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

      <style>{`
        .account-download-ticket {
          margin-top: 20px;
          padding: 12px 22px;
          background: linear-gradient(135deg, #e8bd70, #c49a52);
          color: #111;
          border: none;
          border-radius: 7px;
          font-weight: 700;
          cursor: pointer;
          transition: 0.2s ease;
        }

        .account-download-ticket:hover {
          transform: translateY(-2px);
          filter: brightness(1.08);
        }

        .account-print-qr {
          display: none;
        }

        @media print {
          body * {
            visibility: hidden !important;
          }

          .account-booking-card.print-target,
          .account-booking-card.print-target * {
            visibility: visible !important;
          }

          .account-booking-card.print-target {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            max-width: 650px !important;
            margin: 20px auto !important;
            padding: 30px !important;
            background: white !important;
            color: #111 !important;
            border: 2px solid #c49a52 !important;
            box-shadow: none !important;
          }

          .account-booking-card.print-target * {
            color: #111 !important;
          }

          .account-booking-card.print-target .booking-status,
          .account-booking-card.print-target .account-download-ticket {
            display: none !important;
          }

          .account-booking-card.print-target .account-print-qr {
            display: block !important;
            text-align: center !important;
            margin-top: 30px !important;
            padding-top: 20px !important;
            border-top: 1px dashed #c49a52 !important;
          }

          .account-print-qr svg {
            display: block !important;
            margin: 15px auto !important;
          }

          .account-print-qr h2 {
            color: #c49a52 !important;
          }

          @page {
            size: A4;
            margin: 10mm;
          }
        }
      `}</style>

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
                    {t("account.welcome_back", { name: user.name })}{" "}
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

                      const isPaid = ["paid", "succeeded"].includes(
                        (booking.payment_status || "").toLowerCase()
                      );

                      const isPrinting =
                        printingBookingId === booking.booking_id;

                      return (
                        <article
                          className={`account-booking-card ${
                            isPrinting ? "print-target" : ""
                          }`}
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

                          {isPaid && !isCancelled && (
                            <button
                              type="button"
                              className="account-download-ticket"
                              onClick={() => downloadBookingTicket(booking)}
                            >
                              ↓ Download Ticket (PDF)
                            </button>
                          )}

                          <div className="account-print-qr">
                            <h2>RIO CINEMA</h2>
                            <p>MOVIE ADMISSION TICKET</p>

                            <QRCodeSVG
                              value={getTicketUrl(booking)}
                              size={160}
                              level="H"
                              includeMargin
                            />

                            <p>Scan to view your ticket</p>
                            <p>Thank you for choosing Rio Cinema!</p>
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
