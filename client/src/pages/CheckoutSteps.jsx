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

// links to these pages are part of the booking, so they never trigger the "are you sure" popup
const FLOW_PATHS = ["/seats", "/tickets", "/summary"];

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

   // "Are you sure you want to cancel?" popup: holds the page the customer tried to open
  const [leaveTo, setLeaveTo] = useState(null);

  useEffect(() => {
    if (!hasSelection || expired) return;

    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const a = e.target.closest?.("a[href]");
      if (!a || (a.target && a.target !== "_self")) return;

      const url = new URL(a.href, window.location.origin);
      if (url.origin !== window.location.origin) return;      // external link
      if (FLOW_PATHS.includes(url.pathname)) return;           // still inside the booking

      e.preventDefault();
      e.stopPropagation(); // stops the router from opening the page yet
      setLeaveTo(url.pathname + url.search + url.hash);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [hasSelection, expired]);

  useEffect(() => {
    if (!leaveTo) return;
    const onKey = (e) => e.key === "Escape" && setLeaveTo(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leaveTo]);

  const exitBooking = () => {
    const target = leaveTo;
    clearTimer();      // the booking session ends
    setLeaveTo(null);
    navigate(target);
  };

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

       {leaveTo && !expired && (
        <div className="cs-overlay" role="alertdialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && setLeaveTo(null)}>
          <div className="cs-modal">
            <h2>Are you sure you want to cancel?</h2>
            <p>You will lose your purchase if you navigate away from this page.</p>
            <div className="cs-actions">
              <button className="cs-secondary" onClick={() => setLeaveTo(null)}>
                Stay
              </button>
              <button onClick={exitBooking}>Exit</button>
            </div>
          </div>
        </div>
      )}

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