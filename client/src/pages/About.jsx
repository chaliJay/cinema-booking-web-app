
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import "../css/about.css";

export default function About() {
  const navigate = useNavigate();
  const { t } = useTranslation();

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
              {t("about.our_story")}
            </span>

            <h1>
              {t("about.hero_title")}
              <br />
              <span>{t("about.hero_title_highlight")}</span>
            </h1>

            <p>{t("about.hero_description")}</p>

            <button
              className="about-primary-btn"
              onClick={() => navigate("/movies")}
            >
              {t("about.explore_movies")} →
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
              {t("about.who_we_are")}
            </span>

            <h2>
              {t("about.welcome_to")}
              <br />
              <span>{t("about.rio_cinema")}</span>
            </h2>

            <p>{t("about.intro_paragraph_one")}</p>

            <p>{t("about.intro_paragraph_two")}</p>

            <button
              className="about-secondary-btn"
              onClick={() => navigate("/movies")}
            >
              {t("about.discover_movies")} →
            </button>
          </div>

        </section>

        {/* MISSION AND VISION */}
        <section className="about-values">

          <div className="about-section-heading">
            <span className="about-tag">
              {t("about.what_drives_us")}
            </span>
            <h2>{t("about.mission_vision_title")}</h2>
            <p>{t("about.mission_vision_description")}</p>
          </div>

          <div className="about-value-container">

            <div className="about-value-card">
              <div className="about-value-icon">🎯</div>
              <h3>{t("about.mission_title")}</h3>
              <p>{t("about.mission_description")}</p>
            </div>

            <div className="about-value-card">
              <div className="about-value-icon">🌟</div>
              <h3>{t("about.vision_title")}</h3>
              <p>{t("about.vision_description")}</p>
            </div>

            <div className="about-value-card">
              <div className="about-value-icon">❤️</div>
              <h3>{t("about.values_title")}</h3>
              <p>{t("about.values_description")}</p>
            </div>

          </div>
        </section>

        {/* WHY CHOOSE US */}
        <section className="about-why">

          <div className="about-why-content">
            <span className="about-tag">
              {t("about.rio_experience")}
            </span>

            <h2>
              {t("about.why_choose")}
              <br />
              <span>{t("about.rio_cinema")}</span>
            </h2>

            <div className="about-feature">
              <span>01</span>
              <div>
                <h3>{t("about.feature_one_title")}</h3>
                <p>{t("about.feature_one_description")}</p>
              </div>
            </div>

            <div className="about-feature">
              <span>02</span>
              <div>
                <h3>{t("about.feature_two_title")}</h3>
                <p>{t("about.feature_two_description")}</p>
              </div>
            </div>

            <div className="about-feature">
              <span>03</span>
              <div>
                <h3>{t("about.feature_three_title")}</h3>
                <p>{t("about.feature_three_description")}</p>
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
            {t("about.next_movie_starts")}
          </span>

          <h2>
            {t("about.ready_for")}
            <br />
            <span>{t("about.rio_experience")}</span>
          </h2>

          <p>{t("about.final_description")}</p>

          <button
            className="about-primary-btn"
            onClick={() => navigate("/movies")}
          >
            {t("about.browse_movies")} →
          </button>
        </section>

      </main>

      <Footer />
    </>
  );
}
