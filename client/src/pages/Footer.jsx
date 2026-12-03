import { useTranslation } from "react-i18next";


export default function Footer(){
    const { t } = useTranslation();

    return(
        <>
          <footer className="home-footer">

            <h2>
            {t("movie.rio")} <span>{t("movie.cinema")}</span>
            </h2>

            <p>
            {t("movie.making_eveery_movie_moment_unforgettable")}
            </p>

            <div className="footer-line"></div>

            <p className="copyright">
            © {t("movie.2026_rio_cinema")}
            </p>

        </footer>
        </>
    );
}
