
import { Routes, Route, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import "./PageTransition.css";

import Home from "./pages/Home.jsx";
import Movies from "./pages/Movies.jsx";
import SeatReservation from "./pages/SeatReservation.jsx";
import Success from "./pages/Success.jsx";
import Cancel from "./pages/Cancel.jsx";
import Account from "./pages/Account.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import ShowSelect from "./pages/ShowSelect.jsx";
import Cashier from "./pages/Cashier.jsx";
import AdminPanel from "./pages/AdminPanel.jsx";
import TicketSelect from "./pages/TicketsSelect.jsx";
import OrderSummary from "./pages/OrderSummary.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact.jsx";
import TicketView from "./pages/TicketView.jsx";

function AppRoutes() {
  const location = useLocation();

  const [transitioning, setTransitioning] = useState(false);
  const firstRender = useRef(true);

  useEffect(() => {
    // Don't show the animation on the first page load.
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    setTransitioning(true);

    const timer = window.setTimeout(() => {
      setTransitioning(false);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Home />} />
        <Route path="/movies" element={<Movies />} />
        <Route path="/seats" element={<SeatReservation />} />
        <Route path="/success" element={<Success />} />
        <Route path="/cancel" element={<Cancel />} />
        <Route path="/account" element={<Account />} />

        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/showtimes" element={<ShowSelect />} />

        <Route path="/cashier" element={<Cashier />} />
        <Route path="/adminpanel" element={<AdminPanel />} />

        <Route path="/tickets" element={<TicketSelect />} />
        <Route path="/summary" element={<OrderSummary />} />

        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/ticket-view" element={<TicketView />} />
      </Routes>

      {/* CINEMATIC PAGE TRANSITION */}
      <div
        className={`page-transition ${
          transitioning ? "page-transition-active" : ""
        }`}
        aria-hidden="true"
      >
        <div className="transition-content">
          <div className="transition-logo-wrapper">
            <img
              src="/rio_cinema_logo.png"
              alt=""
              className="transition-logo"
            />
            <div className="transition-spinner"></div>
          </div>

          <h2>RIO CINEMA</h2>

          <p>PREPARING YOUR EXPERIENCE</p>

          <div className="transition-loading-line">
            <span></span>
          </div>
        </div>
      </div>
    </>
  );
}

export default function App() {
  return <AppRoutes />;
}
