
import { useTranslation } from "react-i18next";
import "../css/footer.css";

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="home-footer">
      <div className="footer-content">
        <h2>
          {t("movie.rio")} <span>{t("movie.cinema")}</span>
        </h2>

        <p className="footer-tagline">
          {t("movie.making_eveery_movie_moment_unforgettable")}
        </p>

        <div className="footer-line"></div>

        <p className="copyright">
          © {t("movie.2026_rio_cinema")}
        </p>
      </div>
    </footer>
  );
}
