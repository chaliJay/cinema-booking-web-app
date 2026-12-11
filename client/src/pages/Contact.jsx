
import { useState } from "react";
import "../css/contact.css";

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

  function handleChange(e) {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();

    // Replace this with your real cinema email address.
    const cinemaEmail = "YOUR_EMAIL@example.com";

    const subject = encodeURIComponent(
      `RIO CINEMA - ${formData.eventType} Inquiry`
    );

    const body = encodeURIComponent(`
New Theatre Booking Inquiry

Customer Name: ${formData.name}
Email: ${formData.email}
Phone: ${formData.phone}

Event Type: ${formData.eventType}
Preferred Date: ${formData.date}
Number of Guests: ${formData.guests}

Message:
${formData.message}
    `);

    window.location.href =
      `mailto:${cinemaEmail}?subject=${subject}&body=${body}`;

    setFeedback(
      "Your email application should open with your inquiry. Please send the prepared email to complete your request."
    );
  }

  return (
    <main className="contact-page">

      {/* HERO SECTION */}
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

      {/* CONTACT INFORMATION */}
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
              <p>´+358 44 3672898</p>
            </div>
          </div>

          <div className="contact-info-item">
            <div className="contact-icon">⌖</div>
            <div>
              <h3>Location</h3>
              <p>Puistokatu 6 </p>
            </div>
          </div>

          <div className="contact-note">
            <h3>Opening Hours</h3>
            <p>Contact us for availability and booking inquiries.</p>
          </div>
        </div>

        {/* THEATRE BOOKING FORM */}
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

          <form onSubmit={handleSubmit} className="contact-form">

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
                  <option value="Private Screening">
                    Private Screening
                  </option>
                  <option value="Birthday Party">
                    Birthday Party
                  </option>
                  <option value="Corporate Event">
                    Corporate Event
                  </option>
                  <option value="School Event">
                    School Event
                  </option>
                  <option value="Special Event">
                    Special Event
                  </option>
                  <option value="Other">
                    Other
                  </option>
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

            <button type="submit" className="contact-submit">
              Send Booking Inquiry →
            </button>

            {feedback && (
              <p className="contact-feedback" role="status">
                {feedback}
              </p>
            )}

            <p className="form-disclaimer">
              Sending an inquiry does not confirm a theatre
              reservation. Our team will contact you to discuss
              availability and pricing.
            </p>

          </form>
        </div>

      </section>

      {/* BOTTOM SECTION */}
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
