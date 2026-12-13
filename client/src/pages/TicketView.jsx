
import { Link, useSearchParams } from "react-router-dom";
import Footer from "./Footer.jsx";
import "../css/auth.css";

export default function TicketView() {
  const [params] = useSearchParams();

  const movie = params.get("movie");
  const reference = params.get("reference");
  const showtime = params.get("showtime");
  const seats = params.get("seats");
  const amount = params.get("amount");
  const paymentStatus = params.get("status");

  return (
    <>
      <style>{`
        .ticket-view-page {
          min-height: 75vh;
          padding: 55px 20px;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .ticket-view-card {
          width: 100%;
          max-width: 550px;
          padding: 35px;
          background: #111;
          color: #fff;
          border: 1px solid #c49a52;
          border-radius: 15px;
          box-shadow: 0 15px 45px rgba(0,0,0,.35);
        }

        .ticket-view-card h1 {
          text-align: center;
          color: #e8bd70;
          margin-bottom: 8px;
        }

        .ticket-view-subtitle {
          text-align: center;
          color: #aaa;
          margin-bottom: 28px;
        }

        .ticket-view-row {
          display: flex;
          justify-content: space-between;
          gap: 15px;
          padding: 15px 0;
          border-bottom: 1px solid #333;
        }

        .ticket-view-row span {
          color: #aaa;
        }

        .ticket-view-row strong {
          text-align: right;
          overflow-wrap: anywhere;
        }

        .ticket-view-paid {
          color: #65d69a;
        }

        .ticket-view-reference {
          margin-top: 25px;
          padding: 18px;
          text-align: center;
          border: 1px dashed #c49a52;
          border-radius: 8px;
        }

        .ticket-view-reference small {
          display: block;
          color: #aaa;
          margin-bottom: 8px;
        }

        .ticket-view-reference strong {
          color: #e8bd70;
          overflow-wrap: anywhere;
        }

        .ticket-view-footer {
          margin-top: 25px;
          text-align: center;
          color: #aaa;
          font-size: 13px;
        }

        .ticket-view-home {
          display: block;
          margin: 25px auto 0;
          text-align: center;
          color: #e8bd70;
          text-decoration: none;
        }

        @media (max-width: 500px) {
          .ticket-view-card {
            padding: 23px 18px;
          }
        }
      `}</style>

      <div className="ticket-view-page">
        <div className="ticket-view-card">
          <h1>RIO CINEMA</h1>
          <p className="ticket-view-subtitle">MOVIE ADMISSION TICKET</p>

          <h2 style={{ textAlign: "center", marginBottom: "25px" }}>
            {movie || "Rio Cinema Movie"}
          </h2>

          {showtime && (
            <div className="ticket-view-row">
              <span>Showtime</span>
              <strong>
                {new Date(showtime).toLocaleString()}
              </strong>
            </div>
          )}

          {seats && (
            <div className="ticket-view-row">
              <span>Seats</span>
              <strong>{seats}</strong>
            </div>
          )}

          {amount !== null && (
            <div className="ticket-view-row">
              <span>Amount Paid</span>
              <strong>€{Number(amount).toFixed(2)}</strong>
            </div>
          )}

          <div className="ticket-view-row">
            <span>Payment Status</span>
            <strong className="ticket-view-paid">
              {paymentStatus || "PAID"}
            </strong>
          </div>

          <div className="ticket-view-reference">
            <small>BOOKING REFERENCE</small>
            <strong>{reference || "Not available"}</strong>
          </div>

          <p className="ticket-view-footer">
            Thank you for choosing Rio Cinema.
            <br />
            Enjoy your movie!
          </p>

          <Link to="/" className="ticket-view-home">
            Visit Rio Cinema
          </Link>
        </div>
      </div>

      <Footer />
    </>
  );
}
