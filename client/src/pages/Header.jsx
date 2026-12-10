
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "./LanguageSwitcher";
import "../css/header.css";

export default function Header({
  aboutHref = "/about",
  contactHref = "/contact"
}) {
  const navigate = useNavigate();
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

  useEffect(() => {
    setMenuOpen(false);
  }, [navigate]);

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

        <Link to="/" className="rio-brand">
          <span className="brand-icon">R</span>
          <span className="brand-name">
            RIO <span>CINEMA</span>
          </span>
        </Link>

        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>

        <nav className={`rio-nav ${menuOpen ? "nav-open" : ""}`}>

          <div className="nav-main-links">

            <Link to="/" className="nav-link">
              {t("nav.home")}
            </Link>

            <Link to="/movies" className="nav-link">
              {t("nav.movies")}
            </Link>

            {/* ABOUT US LINK */}
            <Link
              to={aboutHref}
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              About Us
            </Link>

          </div>

          <div className="nav-account-links">
            {user ? (
              <>
                <span className="header-greeting">
                  <span className="greeting-dot"></span>
                  Hi, {user.name}
                </span>

                {user.role === "admin" ? (
                  <Link to="/adminPanel" className="nav-link">
                    {t("nav.admin_dashbord")}
                  </Link>
                ) : user.role === "cashier" ? (
                  <Link to="/cashier" className="nav-link">
                    {t("nav.cashier_dashbord")}
                  </Link>
                ) : (
                  <Link to="/account" className="nav-link">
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
              <>
                <Link to="/login" className="nav-login">
                  {t("nav.login")}
                </Link>

                <Link to="/signup" className="nav-signup">
                  {t("nav.sign_up")}
                </Link>
              </>
            )}

            <div className="header-language">
              <LanguageSwitcher />
            </div>
          </div>

        </nav>
      </div>
    </header>
  );
}
