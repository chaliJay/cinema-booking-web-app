
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Header from "./Header.jsx";
import "../css/contact.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function Contact() {
  const { t } = useTranslation();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    eventType: "Private Screening",
    date: "",
    guests: "",
    message: ""
  });

  const [feedback, setFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setFeedback("");
    setIsSuccess(false);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        `${API_URL}/api/theatre-inquiries`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(formData)
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || t("contact.error")
        );
      }

      setIsSuccess(true);
      setFeedback(t("contact.success"));

      setFormData({
        name: "",
        email: "",
        phone: "",
        eventType: "Private Screening",
        date: "",
        guests: "",
        message: ""
      });

    } catch (error) {
      console.error("Inquiry submission error:", error);

      setIsSuccess(false);
      setFeedback(error.message || t("contact.error"));

    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Header />

      <main className="contact-page">

        <section className="contact-hero">
          <div className="contact-hero-content">
            <span className="contact-subtitle">
              {t("contact.hero_subtitle")}
            </span>

            <h1>
              {t("contact.title")} <span>RIO CINEMA</span>
            </h1>

            <p>{t("contact.hero_description")}</p>
          </div>
        </section>

        <section className="contact-container">

          <div className="contact-info">
            <span className="contact-subtitle">
              {t("contact.get_in_touch")}
            </span>

            <h2>{t("contact.lets_talk")}</h2>

            <p className="contact-description">
              {t("contact.info_description")}
            </p>

            <div className="contact-info-item">
              <div className="contact-icon">✉</div>
              <div>
                <h3>{t("contact.email")}</h3>
                <p>admin@riocinema.fi</p>
              </div>
            </div>

            <div className="contact-info-item">
              <div className="contact-icon">☎</div>
              <div>
                <h3>{t("contact.phone")}</h3>
                <p>(+358) 8 5542 3890 (Oulu)</p>
                <p>(+358) 2 2641 7520 (Tampare)</p>
              </div>
            </div>

            <div className="contact-info-item">
              <div className="contact-icon">⌖</div>
              <div>
                <h3>{t("contact.location")}</h3>
                <p>Kauppurienkatu 45, 90100 Oulu, Finland</p>
                 <p>Hämeenkatu 27, 33100 Tampere, Finland</p>
              </div>
            </div>

            <div className="contact-note">
              <h3>{t("contact.opening_hours")}</h3>
              <p>{t("contact.opening_description")}</p>
            </div>
          </div>

          <div className="contact-form-wrapper">

            <span className="contact-subtitle">
              {t("contact.private_bookings")}
            </span>

            <h2>{t("contact.book_theatre")}</h2>

            <p className="contact-description">
              {t("contact.form_description")}
            </p>

            <form
              onSubmit={handleSubmit}
              className="contact-form"
            >

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="name">
                    {t("contact.full_name")} *
                  </label>
                  <input
                    id="name"
                    type="text"
                    name="name"
                    placeholder={t("contact.name_placeholder")}
                    value={formData.name}
                    onChange={handleChange}
                    maxLength="100"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="email">
                    {t("contact.email_address")} *
                  </label>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    placeholder={t("contact.email_placeholder")}
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="phone">
                    {t("contact.phone_number")} *
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    name="phone"
                    placeholder={t("contact.phone_placeholder")}
                    value={formData.phone}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="eventType">
                    {t("contact.event_type")} *
                  </label>
                  <select
                    id="eventType"
                    name="eventType"
                    value={formData.eventType}
                    onChange={handleChange}
                    required
                  >
                    <option value="Private Screening">
                      {t("contact.private_screening")}
                    </option>
                    <option value="Birthday Party">
                      {t("contact.birthday_party")}
                    </option>
                    <option value="Corporate Event">
                      {t("contact.corporate_event")}
                    </option>
                    <option value="School Event">
                      {t("contact.school_event")}
                    </option>
                    <option value="Special Event">
                      {t("contact.special_event")}
                    </option>
                    <option value="Other">
                      {t("contact.other")}
                    </option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="date">
                    {t("contact.preferred_date")} *
                  </label>
                  <input
                    id="date"
                    type="date"
                    name="date"
                    min={new Date().toISOString().split("T")[0]}
                    value={formData.date}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="guests">
                    {t("contact.number_guests")} *
                  </label>
                  <input
                    id="guests"
                    type="number"
                    name="guests"
                    placeholder={t("contact.guests_placeholder")}
                    min="1"
                    value={formData.guests}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="message">
                  {t("contact.event_message")} *
                </label>

                <textarea
                  id="message"
                  name="message"
                  placeholder={t("contact.message_placeholder")}
                  rows="5"
                  value={formData.message}
                  onChange={handleChange}
                  required
                />
              </div>

              <button
                type="submit"
                className="contact-submit"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? t("contact.sending")
                  : t("contact.send_inquiry")}
              </button>

              {feedback && (
                <p
                  className="contact-feedback"
                  role="status"
                  style={{
                    color: isSuccess ? "#4caf50" : "#ff6b6b"
                  }}
                >
                  {feedback}
                </p>
              )}

              <p className="form-disclaimer">
                {t("contact.disclaimer")}
              </p>

            </form>
          </div>

        </section>

        <section className="contact-bottom">
          <h2>{t("contact.bottom_heading")}</h2>
          <p>{t("contact.bottom_description")}</p>
        </section>

      </main>
    </>
  );
}
