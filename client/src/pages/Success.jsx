
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API_URL from "../config.js";
import Footer from "./Footer.jsx";
import "../css/auth.css";

export default function Success() {
  const [status, setStatus] = useState("Verifying your payment...");
  const [details, setDetails] = useState(null);

  useEffect(() => {
    async function verifyPayment() {
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get("session_id");

      if (!sessionId) {
        setStatus("No payment session was provided.");
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/api/verify-session?session_id=${encodeURIComponent(sessionId)}`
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

  return (
    <>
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
                <strong>{details.movie}</strong>
              </div>

              <div className="success-detail-row">
                <span>Amount Paid</span>
                <strong>
                  €{(details.amount / 100).toFixed(2)}
                </strong>
              </div>

              <div className="success-detail-row">
                <span>Payment Status</span>
                <strong className="success-paid">PAID ✓</strong>
              </div>
            </div>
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
