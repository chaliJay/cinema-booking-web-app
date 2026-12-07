import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getDeadline, startTimer, clearTimer } from "../checkoutTimer.js";
import "../css/checkoutSteps.css";

const STEPS = [
  { label: "Seats", path: "/seats" },
  { label: "Tickets", path: "/tickets" },
  { label: "Review", path: "/summary" },
  { label: "Pay", path: null }, // payment happens on Stripe, so it is not a link
];

const BOOKING_PAGE = "/movies"; // where the customer starts a new booking

const mmss = (ms) => {
  const s = Math.max(Math.ceil(ms / 1000), 0);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * current : index of the page we are on (0 Seats, 1 Tickets, 2 Review)
 * maxStep : furthest step the customer may jump to from this page
 * flow    : data the next pages need ({ movie, theater, show, seats, counts, mode })
 */
export default function CheckoutSteps({ current, maxStep, flow }) {
  const navigate = useNavigate();
  const showId = flow?.show?.id;

  // the 15 minutes start as soon as at least one seat is selected
  const hasSelection = current >= 1 || maxStep >= 1;

  const [deadline, setDeadline] = useState(() => getDeadline(showId));
  const [left, setLeft] = useState(() => {
    const d = getDeadline(showId);
    return d ? d - Date.now() : null;
  });

  useEffect(() => {
    if (hasSelection && showId) setDeadline(startTimer(showId));
  }, [hasSelection, showId]);

  useEffect(() => {
    if (!deadline) return;
    const tick = () => setLeft(deadline - Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline]);

  const expired = deadline != null && left != null && left <= 0;

  const startAgain = () => {
    clearTimer();
    navigate(BOOKING_PAGE, { replace: true });
  };

  const go = (i) => {
    const step = STEPS[i];
    if (!step.path || i === current || i > maxStep) return;
    navigate(step.path, { state: flow });
  };

  const goBack = () => {
    if (current === 0) return navigate(-1);
    navigate(STEPS[current - 1].path, { state: flow });
  };

  return (
    <div className="cs-wrap">
      <button className="cs-back" onClick={goBack} aria-label="Back">
        ‹ <span>Back</span>
      </button>

            {deadline && !expired && left != null && (
        <div className={`cs-timer ${left < 60000 ? "low" : ""}`} role="timer">
          <span>Time left to complete your booking</span>
          <strong>{mmss(left)}</strong>
        </div>
      )}

      <div className="cs-head">
        <span>
          STEP {current + 1} / {STEPS.length}
        </span>
        <span>NEXT: {STEPS[current + 1]?.label.toUpperCase()}</span>
      </div>

      <nav className="cs-steps" aria-label="Booking steps">
        {STEPS.map((step, i) => {
          const state =
            i < current ? "done" : i === current ? "active" : i <= maxStep ? "open" : "locked";
          const clickable = step.path && i !== current && i <= maxStep;
          return (
            <button
              key={step.label}
              className={`cs-step ${state}`}
              onClick={() => go(i)}
              disabled={!clickable}
            >
              {step.label}
            </button>
          );
        })}
      </nav>

       {expired && (
        <div className="cs-overlay" role="alertdialog" aria-modal="true">
          <div className="cs-modal">
            <h2>Your time is over</h2>
            <p>
              Your 15-minute booking session has ended and the seats were released. Please start
              booking your tickets again.
            </p>
            <button onClick={startAgain}>Start booking tickets</button>
          </div>
        </div>
      )}
    </div>
  );
}