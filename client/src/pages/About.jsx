
import { useNavigate } from "react-router-dom";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import "../css/about.css";

export default function About() {
  const navigate = useNavigate();

  return (
    <>
      <Header
        aboutHref="/about"
        contactHref="/contact"
      />

      <main className="about-page">

        {/* HERO SECTION */}
        <section className="about-hero">
          <div className="about-hero-overlay"></div>

          <div className="about-hero-content">
            <span className="about-tag">
              OUR STORY
            </span>

            <h1>
              MORE THAN JUST
              <br />
              <span>A MOVIE.</span>
            </h1>

            <p>
              Welcome to Rio Cinema, where every story
              becomes an unforgettable experience.
            </p>

            <button
              className="about-primary-btn"
              onClick={() => navigate("/movies")}
            >
              Explore Movies →
            </button>
          </div>
        </section>

        {/* ABOUT INTRODUCTION */}
        <section className="about-intro">

          <div className="about-intro-image">
            <img
              src="/about-cinema.jpg"
              alt="Cinema auditorium"
            />
          </div>

          <div className="about-intro-content">
            <span className="about-tag">
              WHO WE ARE
            </span>

            <h2>
              Welcome to
              <br />
              <span>Rio Cinema</span>
            </h2>

            <p>
              At Rio Cinema, we believe movies are more
              than entertainment. They bring people
              together, create emotions, and build
              unforgettable memories.
            </p>

            <p>
              Our goal is to make discovering movies,
              choosing showtimes, and booking tickets
              simple and enjoyable. Whether you love
              action, comedy, drama, or adventure,
              there is always something waiting for you.
            </p>

            <button
              className="about-secondary-btn"
              onClick={() => navigate("/movies")}
            >
              Discover Our Movies →
            </button>
          </div>

        </section>

        {/* MISSION AND VISION */}
        <section className="about-values">

          <div className="about-section-heading">
            <span className="about-tag">WHAT DRIVES US</span>
            <h2>Our Mission & Vision</h2>
            <p>
              Creating a better movie experience for
              everyone.
            </p>
          </div>

          <div className="about-value-container">

            <div className="about-value-card">
              <div className="about-value-icon">🎯</div>
              <h3>Our Mission</h3>
              <p>
                To make movie booking easy, accessible,
                and enjoyable by providing a smooth
                experience from discovering a movie
                to booking your seat.
              </p>
            </div>

            <div className="about-value-card">
              <div className="about-value-icon">🌟</div>
              <h3>Our Vision</h3>
              <p>
                To create a cinema experience where
                technology and entertainment come
                together, making every movie visit
                special.
              </p>
            </div>

            <div className="about-value-card">
              <div className="about-value-icon">❤️</div>
              <h3>Our Values</h3>
              <p>
                We believe in simplicity, customer
                satisfaction, innovation, and making
                every movie experience memorable.
              </p>
            </div>

          </div>

        </section>

        {/* WHY CHOOSE US */}
        <section className="about-why">

          <div className="about-why-content">
            <span className="about-tag">
              THE RIO EXPERIENCE
            </span>

            <h2>
              Why Choose
              <br />
              <span>Rio Cinema?</span>
            </h2>

            <div className="about-feature">
              <span>01</span>
              <div>
                <h3>Easy Online Booking</h3>
                <p>
                  Discover movies, select showtimes,
                  and reserve your seats easily.
                </p>
              </div>
            </div>

            <div className="about-feature">
              <span>02</span>
              <div>
                <h3>Your Seat, Your Choice</h3>
                <p>
                  Choose the seats you want and
                  enjoy a personalized booking experience.
                </p>
              </div>
            </div>

            <div className="about-feature">
              <span>03</span>
              <div>
                <h3>Movies for Everyone</h3>
                <p>
                  Explore different genres and discover
                  your next favourite movie.
                </p>
              </div>
            </div>

          </div>

          <div className="about-why-image">
            <img
              src="/about-experience.jpg"
              alt="Cinema movie experience"
            />
          </div>

        </section>

        {/* FINAL CTA */}
        <section className="about-cta">
          <span className="about-tag">
            YOUR NEXT MOVIE STARTS HERE
          </span>

          <h2>
            Ready for the
            <br />
            <span>Rio Experience?</span>
          </h2>

          <p>
            Find your next favourite movie and book
            your tickets today.
          </p>

          <button
            className="about-primary-btn"
            onClick={() => navigate("/movies")}
          >
            Browse Movies →
          </button>
        </section>

      </main>

      <Footer />
    </>
  );
}
