
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "./LanguageSwitcher";

export default function Header({
  aboutHref = "#",
  contactHref = "#"
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();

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

  function handleLogout() {
    localStorage.removeItem("rioToken");
    localStorage.removeItem("rioUser");

    setUser(null);
    window.dispatchEvent(new Event("authChanged"));

    navigate("/");
  }

  return (
    <header>
      <h2>Rio Cinema</h2>

      <nav>
        <Link to="/">{t("nav.home")}</Link>
        <Link to="/movies">{t("nav.movies")}</Link>
      
      {user ? (
          <>
            <span>Hi, {user.name}</span>

            {user.role === "admin" ? (
              <Link to="/adminPanel">{t("nav.admin_dashbord")}</Link>
            ) : user.role === "cashier" ? (
              <Link to="/cashier">{t("nav.cashier_dashbord")}</Link>
            ) : (
              <Link to="/account">{t("nav.my_account")}</Link>
            )}

            <Link to="/home" onClick={handleLogout}>
              {t("nav.logout")}
            </Link>
          </>
        ) : (
          <>
            <Link to="/login">{t("nav.login")}</Link>
            <Link to="/signup">{t("nav.sign_up")}</Link>
          </>
        )}

        <LanguageSwitcher />
      </nav>
    </header>
  );
}
