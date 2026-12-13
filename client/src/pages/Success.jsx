
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import API_URL from "../config.js";
import Footer from "./Footer.jsx";
import "../css/auth.css";

export default function Success() {
  const [status, setStatus] = useState("Verifying your payment...");
  const [details, setDetails] = useState(null);
  const [sessionId, setSessionId] = useState("");

  useEffect(() => {
    async function verifyPayment() {
      const params = new URLSearchParams(window.location.search);
      const currentSessionId = params.get("session_id");

      if (!currentSessionId) {
        setStatus("No payment session was provided.");
        return;
      }

      setSessionId(currentSessionId);

      try {
        const response = await fetch(
          `${API_URL}/api/verify-session?session_id=${encodeURIComponent(
            currentSessionId
          )}`
        );

        const data = await response.json();

        if (!response.ok || !data.paid) {
          setStatus("Payment could not be verified. Please contact support.");
          return;
        }

        setStatus("Your payment has been verified successfully!");
        setDetails(data);
      } catch (error) {
        console.error(error);
        setStatus("Unable to verify payment. Please try again.");
      }
    }

    verifyPayment();
  }, []);

  const bookingReference =
    details?.bookingId ||
    details?.booking_id ||
    details?.booking?.id ||
    sessionId;

  const showtime =
    details?.showtime ||
    details?.start_at ||
    details?.startAt ||
    details?.booking?.showtime;

  const seats =
    details?.seats ||
    details?.seatNumbers ||
    details?.booking?.seats;

  const formatSeats = (seatList) => {
    if (!seatList) return "";

    if (!Array.isArray(seatList)) return String(seatList);

    return seatList
      .map((seat) =>
        typeof seat === "object"
          ? seat.seat_label ||
            seat.seatLabel ||
            seat.seat_number ||
            seat.id
          : seat
      )
      .join(", ");
  };

  // QR code contains the ticket details in the URL.
  const ticketParams = new URLSearchParams({
    movie: details?.movie || "Rio Cinema Movie",
    reference: String(bookingReference),
    amount: String(Number(details?.amount || 0) / 100),
    status: "PAID",
  });

  if (showtime) {
    ticketParams.set("showtime", showtime);
  }

  if (seats) {
    ticketParams.set("seats", formatSeats(seats));
  }

  const ticketUrl = `${window.location.origin}/ticket-view?${ticketParams.toString()}`;

  const downloadTicket = () => {
    window.print();
  };

  return (
    <>
      <style>{`
        @media print {
          body {
            background: #ffffff !important;
          }

          body * {
            visibility: hidden !important;
          }

          .success-page,
          .success-page * {
            visibility: visible !important;
          }

          .success-page {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            min-height: auto !important;
            padding: 20px !important;
            margin: 0 !important;
            background: #ffffff !important;
          }

          .success-card {
            width: 100% !important;
            max-width: 650px !important;
            margin: 0 auto !important;
            color: #111111 !important;
            background: #ffffff !important;
            box-shadow: none !important;
            border: 2px solid #c49a52 !important;
          }

          .success-primary-btn,
          .success-home-link,
          .success-status {
            display: none !important;
          }

          .ticket-print-note {
            display: block !important;
          }

          .success-icon {
            color: #c49a52 !important;
          }

          .success-eyebrow,
          .success-subtitle,
          .success-detail-row span,
          .success-details h2 {
            color: #555555 !important;
          }

          .success-card h1,
          .success-detail-row strong {
            color: #111111 !important;
          }

          .success-paid {
            color: #16834a !important;
          }

          .ticket-qr {
            display: flex !important;
            justify-content: center !important;
            margin: 20px auto !important;
          }
        }

        .ticket-print-note {
          display: none;
          margin-top: 20px;
          text-align: center;
          color: #777777;
          font-size: 12px;
        }

        .ticket-reference {
          margin-top: 18px;
          padding: 14px;
          border: 1px dashed #c49a52;
          border-radius: 8px;
          text-align: center;
        }

        .ticket-reference small {
          display: block;
          margin-bottom: 6px;
          color: #888888;
          letter-spacing: 1px;
        }

        .ticket-reference strong {
          font-size: 17px;
          letter-spacing: 1px;
          overflow-wrap: anywhere;
        }

        .ticket-qr {
          display: flex;
          justify-content: center;
          margin: 22px auto;
          padding: 16px;
          background: white;
          border-radius: 10px;
          width: fit-content;
        }

        .ticket-qr svg {
          max-width: 100%;
          height: auto;
        }
      `}</style>

      <div className="success-page">
        <div className="success-card">
          <div className="success-icon">
            {details ? "✓" : "🎬"}
          </div>

          <p className="success-eyebrow">RIO CINEMA EXPERIENCE</p>

          <h1>
            {details ? "Payment Successful!" : "Thank You"}
          </h1>

          <p className="success-subtitle">
            {details
              ? "Your movie experience is officially booked."
              : "We're checking your payment. Please wait."}
          </p>

          <div className="success-divider"></div>

          <p className="success-status">{status}</p>

          {details && (
            <div className="success-details">
              <h2>Booking Confirmation</h2>

              <div className="success-detail-row">
                <span>Movie</span>
                <strong>{details.movie || "Rio Cinema Movie"}</strong>
              </div>

              {showtime && (
                <div className="success-detail-row">
                  <span>Showtime</span>
                  <strong>{new Date(showtime).toLocaleString()}</strong>
                </div>
              )}

              {seats && (
                <div className="success-detail-row">
                  <span>Seats</span>
                  <strong>{formatSeats(seats)}</strong>
                </div>
              )}

              <div className="success-detail-row">
                <span>Amount Paid</span>
                <strong>
                  €{(Number(details.amount || 0) / 100).toFixed(2)}
                </strong>
              </div>

              <div className="success-detail-row">
                <span>Payment Status</span>
                <strong className="success-paid">PAID ✓</strong>
              </div>

              <div className="ticket-reference">
                <small>BOOKING REFERENCE</small>
                <strong>{bookingReference}</strong>
              </div>

              <div className="ticket-qr">
                <QRCodeSVG
                  value={ticketUrl}
                  size={180}
                  level="H"
                  includeMargin
                />
              </div>

              <p style={{ textAlign: "center", fontSize: "12px" }}>
                Scan this QR code to open your Rio Cinema ticket.
              </p>

              <p className="ticket-print-note">
                Thank you for choosing Rio Cinema. Please keep this ticket.
              </p>
            </div>
          )}

          {details && (
            <button
              type="button"
              className="success-primary-btn"
              onClick={downloadTicket}
            >
              ↓ Download Movie Ticket (PDF)
            </button>
          )}

          <Link to="/movies" className="success-primary-btn">
            Book More Movies
          </Link>

          <Link to="/" className="success-home-link">
            Return to Home
          </Link>
        </div>
      </div>

      <Footer />
    </>
  );
}
