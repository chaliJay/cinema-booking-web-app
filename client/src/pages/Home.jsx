
import { useState, useEffect } from "react";
import Header from "./Header.jsx";
import { useNavigate } from "react-router-dom";
import "../css/home.css";
import API_URL from "../config.js";
import { useTranslation } from "react-i18next";

export default function Home() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  // Check whether the user is logged in
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => Boolean(localStorage.getItem("rioToken"))
  );

  // Fetch movies from backend
  useEffect(() => {
    const fetchMovies = async () => {
      try {
        const res = await fetch(`${API_URL}/api/movies`);

        if (!res.ok) {
          throw new Error("Failed to fetch movies");
        }

        const data = await res.json();
        setMovies(data);

      } catch (error) {
        console.error("Movie fetching error", error);

      } finally {
        setLoading(false);
      }
    };

    fetchMovies();
  }, []);

  // Check login status when user clicks
  const handleExperienceClick = () => {
    const token = localStorage.getItem("rioToken");

    if (token) {
      navigate("/movies");
    } else {
      navigate("/login");
    }
  };

  return (
    <>
      <Header
        aboutHref="about.html"
        contactHref="contact.html"
      />

      <main className="home-page">

        {/* ==============================
            HERO SECTION
        ============================== */}

        <section className="hero">
          <video className="hero-video" autoPlay muted loop playsInline>
            <source src="/RIO_Cinema.mp4" type="video/mp4" />
          </video>

          <div className="hero-overlay"></div>

          <div className="hero-content">

            <span className="hero-tag">
              {t("movie.welcome")}
            </span>

            <h1>
             {t("movie.welccome_note")}
              <br />
              
              <span>{t("movie.like_never_before.")}</span>
            </h1>

            <p>
              {t("movie.discover_the_extraordinary_cinema_experience.")}
            </p>

            <div className="hero-buttons">

              <button
                className="primary-btn"
                onClick={() => navigate("/movies")}
              >
                {t("movie.explore_movies")} <span>→</span>
              </button>

            </div>

            {/* HERO STATISTICS */}

            <div className="hero-stats">

              <div>
                <h3>{t("movie.big")}</h3>
                <span>{t("movie.screen_experience")}</span>
              </div>

              <div>
                <h3>{t("movie.best")}</h3>
                <span>{t("movie.movie_experience")}</span>
              </div>

              <div>
                <h3>{t("movie.you")}</h3>
                <span>{t("movie.choose_your_show")}</span>
              </div>

            </div>

          </div>

        </section>


        {/* ==============================
            POPULAR MOVIES SECTION
        ============================== */}

        <section className="movies">

          <div className="section-heading">

            <div>

              <span className="section-tag">
                {t("movie.now_showing")}
              </span>

              <h2 style={{ color: "white" }}>
                {t("movie.discover_our_movies")}
              </h2>

              <p>
                  {t("movie.find_your_favourite_movie_and_book_your_experience")}
              </p>

            </div>

            <button
              className="view-all-btn"
              onClick={() => navigate("/movies")}
            >
              {t("movie.explore_all_movies")} →
            </button>

          </div>


          {/* MOVIE CARDS */}

          {loading ? (

            <p className="no-movies">
              Loading movies...
            </p>

          ) : movies.length > 0 ? (

            <div className="movie-container">

              {movies.slice(0, 3).map((movie) => (

                <div className="movie-card" key={movie.id}>

                  {/* MOVIE POSTER */}

                  <div className="movie-poster">

                    <img
                      src={movie.poster_url || "/doomsday.jpg"}
                      alt={movie.title}
                    />

                  </div>


                  {/* MOVIE DETAILS */}

                  <div className="movie-info">

                    <span className="movie-label">
                      {t("movie.featured_movie")}
                    </span>

                    <h3 style={{ color: "white" }}>{movie.title}</h3>

                    <div className="movie-meta">

                      <span>
                        {movie.age_rating || "All Ages"}
                      </span>

                      {movie.runtime_min && (
                        <>
                          <span className="meta-dot">•</span>

                          <span>
                            {movie.runtime_min} min
                          </span>
                        </>
                      )}

                    </div>

                    <div className="movie-divider"></div>


                    {/* BOOKING BUTTON */}

                    <button
                      className="movie-book-btn"
                      onClick={() =>
                        navigate("/showtimes", {
                          state: { movie }
                        })
                      }
                    >
                      {t("movie.bookTickets")}<span>→</span>
                    </button>

                  </div>

                </div>

              ))}

            </div>

          ) : (

            <p className="no-movies">
              No movies available at the moment.
              Please check back later.
            </p>

          )}

        </section>


        {/* ==============================
            RIO EXPERIENCE SECTION
        ============================== */}

        <section className="experience">

          <div className="experience-content">

            <span className="section-tag">
              {t("movie.rio_experinece")}
            </span>

            <h2>
              {t("movie.more_than_just")}
              <br />
              <span>{t("movie.movie")}</span>
            </h2>

            <p>
              {t("movie.great_movies")}
            </p>

            <button
              className="primary-btn experience-btn"
              onClick={handleExperienceClick}
            >

              {isAuthenticated
                ? "Book Your Tickets →"
                : "Login / Sign Up →"
              }

            </button>

            {!isAuthenticated && (

              <p className="login-message">
                {t("movie.please_login")}     
              </p>

            )}

          </div>

        </section>

      </main>


      {/* ==============================
          FOOTER
      ============================== */}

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
