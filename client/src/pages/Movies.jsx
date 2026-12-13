
import { useState, useEffect } from "react";
import Header from "./Header.jsx";
import "../css/booking.css";
import { useNavigate } from "react-router-dom";
import API_URL from "../config.js";
import { useTranslation } from "react-i18next";
import Footer from "./Footer.jsx";

export default function Movies() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Movies and filters
  const [movies, setMovies] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("all");

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  // Fetch movies
  useEffect(() => {
    const fetchMovies = async () => {
      try {
        setLoading(true);
        setFetchError("");

        const response = await fetch(`${API_URL}/api/movies`);

        if (!response.ok) {
          throw new Error("Unable to load movies.");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid movie data received.");
        }

        setMovies(data);
      } catch (error) {
        console.error("Movie fetching error:", error);
        setFetchError(t("movies.fetch_error"));
      } finally {
        setLoading(false);
      }
    };

    fetchMovies();
  }, [t]);

  // Search and genre filtering
  function isVisible(movie) {
    const title = movie.title || "";

    const matchesSearch = title
      .toLowerCase()
      .includes(searchValue.toLowerCase().trim());

    const genre = Array.isArray(movie.genre)
      ? movie.genre
      : [movie.genre || ""];

    const matchesGenre =
      selectedGenre === "all" ||
      genre.some(
        (item) =>
          item.toLowerCase().trim() === selectedGenre.toLowerCase()
      );

    return matchesSearch && matchesGenre;
  }

  const filteredMovies = movies.filter(isVisible);

  function handleReset() {
    setSearchValue("");
    setSelectedGenre("all");
  }

  return (
    <>
      <Header />

      <main className="movies-page">

        {/* MOVIE COLLECTION */}
        <section className="movie-section" id="movieCollection">

          <div className="movie-section-heading">
            <div>
              <span className="section-eyebrow">
                {t("movies.eyebrow")}
              </span>

              <h2>
                {t("movies.heading")} <span>&</span> {t("movies.upcoming")}
              </h2>

              <p>
                {t("movies.subtitle")}
              </p>
            </div>

            <div className="movie-count">
              <span>{filteredMovies.length}</span>
              <small>{t("movies.movie_count")}</small>
            </div>
          </div>

          {/* SEARCH AND FILTER */}
          <div className="movie-toolbar">

            <div className="movie-search">
              <span className="search-icon">⌕</span>

              <input
                type="text"
                placeholder={t("movies.search_placeholder")}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
              />

              {searchValue && (
                <button
                  type="button"
                  className="clear-search"
                  onClick={() => setSearchValue("")}
                  aria-label={t("movies.clear_search")}
                >
                  ×
                </button>
              )}
            </div>

            <div className="movie-filter">
              <select
                value={selectedGenre}
                onChange={(e) => setSelectedGenre(e.target.value)}
                aria-label={t("movies.filter_label")}
              >
                <option value="all">{t("movies.all_movies")}</option>
                <option value="Action">{t("movies.now_showing")}</option>
                <option value="Adventure">{t("movies.up_comming_movies")}</option>
                <option value="Drama">{t("movies.kids_movies")}</option>
              </select>
            </div>

            <button
              className="movie-reset-btn"
              onClick={handleReset}
              type="button"
            >
              {t("movies.reset_filters")}
            </button>

          </div>

          {/* LOADING */}
          {loading && (
            <div className="movie-status">
              <div className="movie-spinner"></div>
              <p>{t("movies.loading")}</p>
            </div>
          )}

          {/* ERROR */}
          {!loading && fetchError && (
            <div className="movie-status movie-error">
              <h3>{t("movies.error_heading")}</h3>
              <p>{fetchError}</p>
              <button onClick={() => window.location.reload()}>
                {t("movies.try_again")}
              </button>
            </div>
          )}

          {/* MOVIE CARDS */}
          {!loading && !fetchError && filteredMovies.length > 0 && (
            <div className="movie-grid">

              {filteredMovies.map((movie) => {
                const genres = Array.isArray(movie.genre)
                  ? movie.genre
                  : (movie.genre || "")
                      .split(",")
                      .map((g) => g.trim())
                      .filter(Boolean);

                return (
                  <article
                    className="premium-movie-card"
                    key={movie.id}
                  >

                    <div className="movie-poster">
                      <img
                        src={movie.poster_url}
                        alt={movie.title}
                        loading="lazy"
                      />

                      <div className="poster-overlay"></div>

                      {movie.age_rating && (
                        <span className="movie-age">
                          {movie.age_rating}
                        </span>
                      )}

                      <div className="poster-details">
                        <span className="poster-label">
                          {t("movies.presents")}
                        </span>

                        <h3>{movie.title}</h3>

                        <button
                          className="poster-book-btn"
                          onClick={() =>
                            navigate("/showtimes", {
                              state: { movie }
                            })
                          }
                        >
                          {t("movies.book_tickets")} <span>→</span>
                        </button>
                      </div>
                    </div>

                    <div className="movie-card-info">

                      <div className="movie-card-title-row">
                        <h3>{movie.title}</h3>
                        <span className="movie-id">
                          #{movie.id}
                        </span>
                      </div>

                      <div className="movie-meta">
                        {genres.slice(0, 3).map((genre, index) => (
                          <span key={index}>
                            {genre}
                          </span>
                        ))}

                        {movie.runtime_min && (
                          <span>
                            {movie.runtime_min} {t("movies.minutes")}
                          </span>
                        )}
                      </div>

                      <p className="movie-description">
                        {movie.label ||
                          t("movies.default_description")}
                      </p>

                      <div className="movie-card-bottom">
                        <div className="movie-price">
                          {movie.min_price != null ? (
                            <>
                              <small>{t("movies.starting_from")}</small>
                              <strong>€{Number(movie.min_price).toFixed(2)}</strong>
                            </>
                          ) : (
                            <strong>{t("movies.coming_soon", "Coming soon")}</strong>
                          )}
                        </div>

                        <button
                          className="book-btn"
                          onClick={() =>
                            navigate("/showtimes", {
                              state: { movie }
                            })
                          }
                        >
                          {t("movies.book_now")} <span>→</span>
                        </button>
                      </div>

                    </div>
                  </article>
                );
              })}

            </div>
          )}

          {/* NO RESULTS */}
          {!loading && !fetchError && filteredMovies.length === 0 && (
            <div className="movie-status no-movies">
              <span>✦</span>
              <h3>{t("movies.no_movies")}</h3>

              <p>
                {t("movies.no_movies_description")}
              </p>

              <button onClick={handleReset}>
                {t("movies.show_all")}
              </button>
            </div>
          )}

        </section>

        {/* CINEMA EXPERIENCE BANNER */}
        {/* CINEMA EXPERIENCE BANNER */}
<section className="movies-experience">
  <iframe
    className="experience-video"
    src="https://www.youtube.com/embed/X1aFkAkFASk?autoplay=1&mute=1&loop=1&playlist=X1aFkAkFASk&controls=0&modestbranding=1&playsinline=1"
    title="Rio Cinema Experience"
    allow="autoplay; encrypted-media; picture-in-picture"
    referrerPolicy="strict-origin-when-cross-origin"
    allowFullScreen
  />

  <div className="experience-content">
    <span>{t("movies.banner_eyebrow")}</span>

    <h2>
      {t("movies.banner_heading")}
      <em> {t("movies.banner_highlight")}</em>
    </h2>

    <p>{t("movies.banner_description")}</p>
  </div>
</section>

      </main>

      <Footer />
    </>
  );
}
