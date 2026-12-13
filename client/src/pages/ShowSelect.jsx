import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Header from "./Header.jsx";
import "../css/showSelect.css";
import "../css/movieHeader.css";
import API_URL from "../config.js";
import Footer from "./Footer.jsx";
import AgeWarningModal from "./AgeWarningModal.jsx";
import { needsAgeWarning } from "../ageRating.js";

const getTrailerEmbed = (url) => {
  if (!url) return "";

  try {
    const parsed = new URL(url);
    let videoId = "";

    if (parsed.hostname === "youtu.be") {
      videoId = parsed.pathname.slice(1).split("/")[0];
    } else if (
      parsed.hostname === "youtube.com" ||
      parsed.hostname.endsWith(".youtube.com")
    ) {
      videoId = parsed.searchParams.get("v") || "";

      if (parsed.pathname.startsWith("/embed/")) {
        videoId = parsed.pathname.split("/")[2];
      }
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return "";

    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return "";
  }
};

// 158 -> "2h 38m"
const formatRuntime = (value) => {
  const minutes = Number(value);
  if (!minutes) return value || "";
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

// "2026-11-19" -> "19.11.2026"
const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("fi-FI");
};

const formatGenres = (value) =>
  Array.isArray(value)
    ? value.map((g) => g?.name || g).join(", ")
    : value || "";

const readWatchlist = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("rioWatchlist"));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

export default function ShowSelect() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const movie = state?.movie;

  const [theaters, setTheaters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [theater, setTheater] = useState(null);
  const [show, setShow] = useState(null);
  const [showTheaters, setShowTheaters] = useState(false);
  const [showTrailer, setShowTrailer] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [inWatchlist, setInWatchlist] = useState(() =>
    readWatchlist().includes(movie?.id)
  );
  const [ageOk, setAgeOk] = useState(
    () => !needsAgeWarning(movie) || sessionStorage.getItem(`rioAgeOk-${movie?.id}`) === "1"
  );

  // load theaters and shows for this movie
  useEffect(() => {
    if (!movie) return;

    const fetchShows = async () => {
      try {
        const res = await fetch(`${API_URL}/api/movies/${movie.id}/shows`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setTheaters(await res.json());
      } catch (error) {
        console.error("Show fetching error", error);
      } finally {
        setLoading(false);
      }
    };
    fetchShows();
  }, [movie?.id]);

  // opened the page directly without choosing a movie
  if (!movie) {
    return (
      <>
        <Header />
        <div className="show-page">
          <h2>No movie selected</h2>
          <button className="show-continue" onClick={() => navigate("/movies")}>
            Choose a movie
          </button>
        </div>
      </>
    );
  }

  const poster =
    movie.posterUrl ||
    movie.poster_url ||
    movie.poster ||
    movie.imageUrl ||
    movie.backdropUrl;

  const trailerEmbed = getTrailerEmbed( movie.trailer_url);
  const description = movie.description;
  const age = movie.age_rating;
  const runtime = formatRuntime(movie.runtime_min);
  const releaseDate = formatDate(movie.release_date);
  const genres = formatGenres(movie.genres);

  const toggleWatchlist = () => {
    const others = readWatchlist().filter((id) => id !== movie.id);
    const next = inWatchlist ? others : [...others, movie.id];
    localStorage.setItem("rioWatchlist", JSON.stringify(next));
    setInWatchlist(!inWatchlist);
  };

  const chooseTheater = (cinema) => {
    setTheater(cinema);
    setShow(null);
    setShowTheaters(false);
  };

  const goToSeats = () => {
    navigate("/seats", { state: { movie, theater, show } });
  };

  return (
    <>
      <Header />
      {!ageOk && (
        <AgeWarningModal
          movie={movie}
          onCancel={() => navigate("/movies")}
          onContinue={() => {
            sessionStorage.setItem(`rioAgeOk-${movie.id}`, "1");
            setAgeOk(true);
          }}
        />
      )}

      <section className="movie-hero" style={poster ? { "--hero-image": `url("${poster}")` } : undefined}>
        <div className="movie-hero-inner">
          {poster && (
            <img src={poster} alt={movie.title} className="movie-hero-poster" />
          )}

          <div className="movie-hero-main">
            <div className="movie-hero-title">
              <h1>{movie.title}</h1>
              {age != null && age !== "" && <span className="movie-hero-age">{age}</span>}
            </div>
            

            <div className="movie-hero-actions">
              {trailerEmbed && (
                <button
                  className="movie-hero-trailer"
                  onClick={() => setShowTrailer(!showTrailer)}
                >
                  {showTrailer ? "Close trailer" : "Play trailer"}
                  <i className={`fa-solid ${showTrailer ? "fa-xmark" : "fa-play"}`}></i>
                </button>
              )}
            </div>

            {description && (
              <>
                <p className={`movie-hero-text ${expanded ? "open" : ""}`}>
                  {description}
                </p>
                  <button className="movie-hero-more" onClick={() => setExpanded(!expanded)}>
                    {expanded ? "Show less" : "Show more"}
                  </button>
              </>
            )}
          </div>
          <aside className="movie-hero-info">
          <dl>
            <dt>Runtime</dt><dd>{runtime}</dd>
            <dt>Release Date</dt><dd>{releaseDate}</dd>
            <dt>Genres</dt><dd>{genres}</dd>
          </dl>
        </aside>
        </div>    

        {showTrailer && (
          <iframe
            src={`${trailerEmbed}?autoplay=1`}
            title={`${movie.title} trailer`}
            className="movie-hero-video"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        )}
      </section>

      <div className="show-page">
        {loading && <p>Loading shows...</p>}

        {!loading && theaters.length === 0 && (
          <p>No upcoming shows for this movie.</p>
        )}

        {theaters.length > 0 && (
          <div className="cinema-container">
            <h3>Choose a cinema</h3>

            <div className="cinema-box">
              <button
                className="cinema-select-button"
                onClick={() => setShowTheaters(!showTheaters)}
              >
                <span className="cinema-location-icon">
                  <i className="fa-solid fa-location-dot"></i>
                </span>
                <span className="cinema-select-text">
                  Cinemas selected ({theater ? 1 : 0})
                </span>
                <span className="cinema-edit-icon">
                  <i className="fa-regular fa-pen-to-square"></i>
                </span>
              </button>

              {showTheaters && (
                <div className="cinema-options">
                  {theaters.map((c) => (
                    <button
                      key={c.id}
                      className={`cinema-option ${theater?.id === c.id ? "selected" : ""}`}
                      onClick={() => chooseTheater(c)}
                    >
                      <i className="fa-solid fa-location-dot"></i>
                      <span>{c.name}</span>
                      {theater?.id === c.id && <span className="cinema-check">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {theater && (
          <>
            <h3>Select Time</h3>
            <div className="show-list">
              {theater.shows.map((s) => (
                <button
                  key={s.id}
                  className={`show-btn ${show?.id === s.id ? "active" : ""}`}
                  onClick={() => setShow(s)}
                >
                  {s.day} · {s.time}
                </button>
              ))}
            </div>
          </>
        )}

        <button
          className="show-continue"
          disabled={!theater || !show}
          onClick={goToSeats}
        >
          Select Seats
        </button>
      </div>
      <Footer />
    </>
  );
}
