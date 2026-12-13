
import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "./LanguageSwitcher";
import { SantaHat } from "./ChristmasDecor.jsx";
import "../css/header.css";


export default function Header({
  aboutHref = "/about",
  contactHref = "/contact"
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const [menuOpen, setMenuOpen] = useState(false);

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("rioUser")) || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    function updateUser() {
      try {
        setUser(JSON.parse(localStorage.getItem("rioUser")) || null);
      } catch {
        setUser(null);
      }
    }

    window.addEventListener("authChanged", updateUser);

    return () => {
      window.removeEventListener("authChanged", updateUser);
    };
  }, []);

  // Close mobile menu whenever the page changes
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  function handleLogout() {
    localStorage.removeItem("rioToken");
    localStorage.removeItem("rioUser");

    setUser(null);
    setMenuOpen(false);

    window.dispatchEvent(new Event("authChanged"));

    navigate("/");
  }

  return (
    <header className="rio-header">
      <div className="header-inner">

        {/* BRAND */}
        <Link
          to="/"
          className="rio-brand"
          onClick={() => setMenuOpen(false)}
        >
          <SantaHat>
            <img src="/rio_cinema_logo.png" alt="rio_logo" width="80" height="80" />
        </SantaHat>
        </Link>

        {/* MOBILE MENU BUTTON */}
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>

        {/* NAVIGATION */}
        <nav className={`rio-nav ${menuOpen ? "nav-open" : ""}`}>

          {/* MAIN LINKS */}
          <div className="nav-main-links">

            <Link
              to="/"
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              {t("nav.home")}
            </Link>

            <Link
              to="/movies"
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              {t("nav.movies")}
            </Link>

            <Link
              to={aboutHref}
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              About Us
            </Link>

            <Link
              to="/contact"
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              Contact Us
            </Link>

          </div>

          {/* ACCOUNT LINKS */}
          <div className="nav-account-links">

            {user ? (
              <>
                <span className="header-greeting">
                  <span className="greeting-dot"></span>
                  Hi, {user.name}
                </span>

                {user.role === "admin" ? (
                  <Link
                    to="/adminPanel"
                    className="nav-link"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("nav.admin_dashbord")}
                  </Link>
                ) : user.role === "cashier" ? (
                  <Link
                    to="/cashier"
                    className="nav-link"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("nav.cashier_dashbord")}
                  </Link>
                ) : (
                  <Link
                    to="/account"
                    className="nav-link"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("nav.my_account")}
                  </Link>
                )}

                <button
                  type="button"
                  className="nav-logout"
                  onClick={handleLogout}
                >
                  {t("nav.logout")}
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="nav-signup"
                onClick={() => setMenuOpen(false)}
              >
                Log In
              </Link>
            )}

            {/* LANGUAGE SWITCHER */}
            <div className="header-language">
              <LanguageSwitcher />
            </div>

          </div>
        </nav>
      </div>
    </header>
  );
}
