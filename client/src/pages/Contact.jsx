
import { useState } from "react";
import "../css/contact.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function Contact() {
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
          result.message || "Could not submit your inquiry."
        );
      }

      setIsSuccess(true);
      setFeedback("Booking Successful!");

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
      setFeedback(
        error.message || "Something went wrong. Please try again."
      );

    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="contact-page">

      <section className="contact-hero">
        <div className="contact-hero-content">
          <span className="contact-subtitle">
            WE ARE HERE FOR YOU
          </span>

          <h1>
            Contact <span>RIO CINEMA</span>
          </h1>

          <p>
            Planning something special? Get in touch with us
            for theatre bookings, private screenings and
            unforgettable cinema experiences.
          </p>
        </div>
      </section>

      <section className="contact-container">

        <div className="contact-info">
          <span className="contact-subtitle">
            GET IN TOUCH
          </span>

          <h2>Let's Talk</h2>

          <p className="contact-description">
            Have a question or want to arrange a special
            cinema experience? Our team is ready to help.
          </p>

          <div className="contact-info-item">
            <div className="contact-icon">✉</div>
            <div>
              <h3>Email</h3>
              <p>admin@riocinema.fi</p>
            </div>
          </div>

          <div className="contact-info-item">
            <div className="contact-icon">☎</div>
            <div>
              <h3>Phone</h3>
              <p>+358 44 3672898</p>
            </div>
          </div>

          <div className="contact-info-item">
            <div className="contact-icon">⌖</div>
            <div>
              <h3>Location</h3>
              <p>Puistokatu 6</p>
            </div>
          </div>

          <div className="contact-note">
            <h3>Opening Hours</h3>
            <p>
              Contact us for availability and booking inquiries.
            </p>
          </div>
        </div>

        <div className="contact-form-wrapper">

          <span className="contact-subtitle">
            PRIVATE THEATRE BOOKINGS
          </span>

          <h2>Book an Entire Theatre</h2>

          <p className="contact-description">
            Make your event special with a private cinema
            experience. Tell us about your plans and we will
            get back to you.
          </p>

          <form
            onSubmit={handleSubmit}
            className="contact-form"
          >

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="name">Full Name *</label>
                <input
                  id="name"
                  type="text"
                  name="name"
                  placeholder="Enter your name"
                  value={formData.name}
                  onChange={handleChange}
                  maxLength="100"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="email">Email Address *</label>
                <input
                  id="email"
                  type="email"
                  name="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="phone">Phone Number *</label>
                <input
                  id="phone"
                  type="tel"
                  name="phone"
                  placeholder="Enter your phone number"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="eventType">Event Type *</label>
                <select
                  id="eventType"
                  name="eventType"
                  value={formData.eventType}
                  onChange={handleChange}
                  required
                >
                  <option value="Private Screening">Private Screening</option>
                  <option value="Birthday Party">Birthday Party</option>
                  <option value="Corporate Event">Corporate Event</option>
                  <option value="School Event">School Event</option>
                  <option value="Special Event">Special Event</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="date">Preferred Date *</label>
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
                <label htmlFor="guests">Number of Guests *</label>
                <input
                  id="guests"
                  type="number"
                  name="guests"
                  placeholder="Number of guests"
                  min="1"
                  value={formData.guests}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="message">
                Tell Us About Your Event *
              </label>

              <textarea
                id="message"
                name="message"
                placeholder="Tell us what you are planning..."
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
                ? "Sending..."
                : "Send Booking Inquiry →"}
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

          </form>
        </div>

      </section>

      <section className="contact-bottom">
        <h2>Make Your Next Event Unforgettable</h2>
        <p>
          Your private cinema experience starts with a conversation.
          Contact RIO CINEMA today.
        </p>
      </section>

    </main>
  );
}
