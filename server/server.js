const express = require("express");
const cors = require("cors");
const Stripe = require("stripe");
const { Pool } = require("pg");
require("dotenv").config();
const nodemailer = require("nodemailer");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");


const app = express();
const PORT = process.env.PORT || 5000;

 const API_URL ="https://cinema-booking-web-app-server-rio-cinema-web-app.2.rahtiapp.fi";
    
// For local development.
  //const API_URL = "http://localhost:5000";

// =====================================
// STRIPE SETUP
// =====================================

if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is missing from .env");
}

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from .env");
}

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// =====================================
// POSTGRESQL SETUP
// =====================================

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

// =====================================
// CORS AND MIDDLEWARE
// =====================================

const allowedOrigins = [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:5173",
    "https://cinema-booking-web-app-client-rio-cinema-web-app.2.rahtiapp.fi"
];

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

// =====================================
// GENERAL SETTINGS
// =====================================

const CINEMA_TZ = process.env.CINEMA_TZ || "Europe/Helsinki";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MAX_RESERVE_SEATS = 6;        // reservations (pay later)
const MAX_SEATS_PER_BOOKING = 50;   // pay-now bookings

// =====================================
// TEST SERVER
// =====================================

app.get("/", (req, res) => {
    res.send("Rio Cinema Payment Server is running!");
});

// =====================================
// CITIES
// =====================================

app.get("/api/cities", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM cities ORDER BY id"
        );

        res.json(result.rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).json({ error: "Database error" });
    }
});

// =====================================
// MOVIES
// =====================================

app.get("/api/movies", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT m.*,
            (SELECT MIN(sh.base_price) FROM shows sh
                WHERE sh.movie_id = m.id
                AND sh.status = 'scheduled'
                AND sh.start_at > now()) AS min_price
            FROM movies m
            ORDER BY m.id`
        );

        res.json(result.rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).json({ error: "Database error" });
    }
});

app.get("/api/movies/:id", async (req, res) => {
    try {
        const movieId = req.params.id;

        const result = await pool.query(
            "SELECT * FROM movies WHERE id = $1",
            [movieId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Movie not found"
            });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).json({ error: "Database error" });
    }
});

// =====================================
// STRIPE CHECKOUT
// =====================================


app.post("/api/create-checkout-session", async (req, res) => {
  try {
    const { movieId, quantity, bookingId } = req.body;

    if (!Number.isInteger(Number(movieId)) || Number(movieId) < 1) {
      return res.status(400).json({ error: "Invalid movie selected" });
    }

   if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_SEATS_PER_BOOKING) {
  return res.status(400).json({
    error: `Please select between 1 and ${MAX_SEATS_PER_BOOKING} tickets`
  });
}

    if (!Number.isInteger(Number(bookingId)) || Number(bookingId) < 1) {
      return res.status(400).json({ error: "Invalid booking ID" });
    }

    const origin = req.headers.origin;

    if (!allowedOrigins.includes(origin)) {
      return res.status(403).json({ error: "Invalid website origin" });
    }

    // Confirm that this booking exists and matches the selected movie/tickets.
    const bookingResult = await pool.query(
      `SELECT
         b.id,
         b.total_price,
         m.title,
         COUNT(t.id)::int AS ticket_count
       FROM bookings b
       JOIN shows sh ON sh.id = b.show_id
       JOIN movies m ON m.id = sh.movie_id
       JOIN tickets t ON t.booking_id = b.id
       WHERE b.id = $1
         AND sh.movie_id = $2
       GROUP BY b.id, b.total_price, m.title`,
      [Number(bookingId), Number(movieId)]
    );

    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ error: "Booking not found" });
    }

    const booking = bookingResult.rows[0];

    if (booking.ticket_count !== quantity) {
      return res.status(400).json({
        error: "Ticket quantity does not match the booking"
      });
    }

    const totalCents = Math.round(Number(booking.total_price) * 100);

    if (!Number.isSafeInteger(totalCents) || totalCents < 1) {
      return res.status(400).json({ error: "Invalid booking amount" });
    }

    const session = await stripe.checkout.sessions.create({
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: `${booking.title} - ${quantity} Cinema Ticket(s)`
            },
            unit_amount: totalCents
          },
          quantity: 1
        }
      ],
      mode: "payment",
      client_reference_id: String(booking.id),
      metadata: {
        booking_id: String(booking.id),
        movie_id: String(movieId),
        quantity: String(quantity)
      },
      success_url:
        `${origin}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/cancel`
    });

    // Save the Stripe session so the unpaid-booking cleanup can find it.
await pool.query(
    `INSERT INTO payments (booking_id, amount, provider_ref, status)
     VALUES ($1, $2, $3, 'pending')
     ON CONFLICT (provider_ref) DO NOTHING`,
    [
        Number(bookingId),
        (totalCents / 100).toFixed(2),
        session.id
    ]
);

res.json({ url: session.url });

  } catch (error) {
    console.error("Stripe checkout error:", error);

    res.status(500).json({
      error: "Unable to create payment session"
    });
  }
});


// =====================================
// VERIFY STRIPE PAYMENT
// =====================================


app.get("/api/verify-session", async (req, res) => {
    const sessionId = req.query.session_id;

    if (
        typeof sessionId !== "string" ||
        !sessionId.startsWith("cs_")
    ) {
        return res.status(400).json({ error: "Invalid session ID" });
    }

    let db;

    try {
        // Always verify payment directly with Stripe.
        const session = await stripe.checkout.sessions.retrieve(sessionId);

        if (
            session.payment_status !== "paid" ||
            session.mode !== "payment"
        ) {
            return res.status(400).json({
                paid: false,
                error: "Payment has not been completed"
            });
        }

        const bookingId = Number(session.metadata?.booking_id);

        if (!Number.isInteger(bookingId) || bookingId < 1) {
            return res.status(400).json({
                paid: false,
                error: "Booking information is missing"
            });
        }

        if (
            !Number.isSafeInteger(session.amount_total) ||
            session.amount_total < 1 ||
            session.currency !== "eur"
        ) {
            return res.status(400).json({
                paid: false,
                error: "Invalid payment amount or currency"
            });
        }

        db = await pool.connect();
        await db.query("BEGIN");

        // Lock the booking while processing this payment.
        const bookingResult = await db.query(
            `SELECT
                b.id,
                b.total_price,
                b.user_id,
                m.title
             FROM bookings b
             JOIN shows sh ON sh.id = b.show_id
             JOIN movies m ON m.id = sh.movie_id
             WHERE b.id = $1
             FOR UPDATE OF b`,
            [bookingId]
        );

        if (bookingResult.rows.length === 0) {
            throw new Error("Booking not found.");
        }

        const booking = bookingResult.rows[0];
        const expectedAmount = Math.round(
            Number(booking.total_price) * 100
        );

        if (session.amount_total !== expectedAmount) {
            throw new Error("Payment amount does not match the booking.");
        }

        if (
            session.metadata?.quantity &&
            Number(session.metadata.quantity) !== (
                await db.query(
                    "SELECT COUNT(*)::int AS count FROM tickets WHERE booking_id = $1",
                    [bookingId]
                )
            ).rows[0].count
        ) {
            throw new Error("Ticket quantity does not match the booking.");
        }

        // Check whether this Stripe session was already recorded as paid.
        const existingPayment = await db.query(
            `SELECT status
             FROM payments
             WHERE provider_ref = $1
             FOR UPDATE`,
            [session.id]
        );

        const wasAlreadyPaid =
            existingPayment.rows[0]?.status === "paid";

        if (existingPayment.rows.length === 0) {
            await db.query(
                `INSERT INTO payments
                    (booking_id, amount, provider_ref, status, paid_at)
                 VALUES ($1, $2, $3, 'paid', NOW())`,
                [
                    bookingId,
                    (session.amount_total / 100).toFixed(2),
                    session.id
                ]
            );
        } else {
            await db.query(
                `UPDATE payments
                 SET status = 'paid',
                     paid_at = COALESCE(paid_at, NOW())
                 WHERE provider_ref = $1`,
                [session.id]
            );
        }

        // Count loyalty tickets only once for this Stripe session.
        if (!wasAlreadyPaid && booking.user_id) {
            await db.query(
                `UPDATE users
                 SET paid_ticket_count = paid_ticket_count +
                     (SELECT COUNT(*) FROM tickets WHERE booking_id = $1)
                 WHERE id = $2`,
                [bookingId, booking.user_id]
            );
        }

        await db.query("COMMIT");

        // Claim the email so simultaneous requests or page refreshes
        // do not normally send duplicate tickets.
        let emailStatus = "sent";

        const emailClaim = await pool.query(
            `UPDATE bookings
             SET ticket_email_status = 'sending',
                 ticket_email_attempted_at = NOW()
             WHERE id = $1
               AND ticket_email_sent_at IS NULL
               AND (
                   ticket_email_status IN ('pending', 'failed')
                   OR (
                       ticket_email_status = 'sending'
                       AND ticket_email_attempted_at <
                           NOW() - INTERVAL '10 minutes'
                   )
               )
             RETURNING id`,
            [bookingId]
        );

        if (emailClaim.rows.length > 0) {
            try {
                await sendBookingTicketEmail(bookingId);

                await pool.query(
                    `UPDATE bookings
                     SET ticket_email_status = 'sent',
                         ticket_email_sent_at = NOW()
                     WHERE id = $1`,
                    [bookingId]
                );

                emailStatus = "sent";
            } catch (emailError) {
                console.error("Ticket email error:", emailError);

                await pool.query(
                    `UPDATE bookings
                     SET ticket_email_status = 'failed'
                     WHERE id = $1`,
                    [bookingId]
                );

                emailStatus = "failed";
            }
        } else {
            const statusResult = await pool.query(
                `SELECT ticket_email_status
                 FROM bookings
                 WHERE id = $1`,
                [bookingId]
            );

            emailStatus = statusResult.rows[0]?.ticket_email_status || "pending";
        }

        return res.json({
            paid: true,
            bookingId: booking.id,
            movie: booking.title,
            amount: session.amount_total,
            currency: session.currency,
            emailStatus
        });

    } catch (error) {
        if (db) {
            try {
                await db.query("ROLLBACK");
            } catch {}
        }

        console.error("Payment verification error:", error);

        return res.status(500).json({
            paid: false,
            error: error.message || "Unable to verify payment"
        });

    } finally {
        if (db) db.release();
    }
});

// =====================================
// AUTHENTICATION SYSTEM
// =====================================


// =====================================
// AUTHENTICATION SYSTEM WITH EMAIL OTP
// =====================================

const gmailTransporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD
    }
});

function createOtp() {
    return crypto.randomInt(100000, 1000000).toString();
}

function hashOtp(otp) {
    return crypto.createHash("sha256").update(otp).digest("hex");
}

function escapeHtml(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}


async function sendBookingTicketEmail(bookingId) {
    const result = await pool.query(
        `SELECT
            b.id AS booking_id,
            b.total_price,
            COALESCE(u.email, b.guest_email) AS recipient,
            COALESCE(u.name, 'Customer') AS customer_name,
            m.title AS movie_title,
            sh.start_at,
            th.name AS theater_name,
            r.name AS room_name
         FROM bookings b
         LEFT JOIN users u ON u.id = b.user_id
         JOIN shows sh ON sh.id = b.show_id
         JOIN movies m ON m.id = sh.movie_id
         JOIN rooms r ON r.id = sh.room_id
         JOIN theaters th ON th.id = r.theater_id
         WHERE b.id = $1`,
        [bookingId]
    );

    if (result.rows.length === 0) {
        throw new Error("Booking not found for ticket email.");
    }

    const booking = result.rows[0];

    if (!booking.recipient || !EMAIL_RE.test(booking.recipient)) {
        throw new Error("No valid email address exists for this booking.");
    }

    const seatResult = await pool.query(
        `SELECT s.row_label, s.seat_label
         FROM tickets t
         JOIN seats s ON s.id = t.seat_id
         WHERE t.booking_id = $1
         ORDER BY s.row_label, s.seat_label`,
        [bookingId]
    );

    const seats = seatResult.rows.map(
        s => `${s.row_label}${s.seat_label}`
    );

    const showDate = new Intl.DateTimeFormat("en-GB", {
        timeZone: CINEMA_TZ,
        dateStyle: "full",
        timeStyle: "short"
    }).format(new Date(booking.start_at));

    const safeMovie = escapeHtml(booking.movie_title);
    const safeName = escapeHtml(booking.customer_name);
    const safeTheater = escapeHtml(booking.theater_name);
    const safeRoom = escapeHtml(booking.room_name);
    const safeSeats = escapeHtml(seats.join(", "));
    const safeDate = escapeHtml(showDate);
    const amount = Number(booking.total_price).toFixed(2);

    await gmailTransporter.sendMail({
        from: `"Rio Cinema" <${process.env.GMAIL_USER}>`,
        to: booking.recipient,
        subject: `Your Rio Cinema Ticket - Booking #${booking.booking_id}`,

        text: `Hello ${booking.customer_name},

Your payment was successful. Here are your Rio Cinema ticket details.

Booking: #${booking.booking_id}
Movie: ${booking.movie_title}
Date and time: ${showDate}
Theater: ${booking.theater_name}
Room: ${booking.room_name}
Seats: ${seats.join(", ")}
Amount paid: ${amount} EUR
Payment status: PAID

Thank you for choosing Rio Cinema!`,

        html: `
            <div style="font-family:Arial,sans-serif;background:#111;color:#fff;padding:30px;">
                <div style="max-width:560px;margin:auto;background:#1c1c1c;padding:28px;border-radius:12px;">
                    <h1 style="text-align:center;color:#e8bd70;">RIO CINEMA</h1>
                    <h2 style="text-align:center;">Your ticket is confirmed!</h2>
                    <p>Hello ${safeName},</p>
                    <p>Your payment was successful. Here are your booking details:</p>

                    <div style="background:#292929;padding:20px;border-radius:8px;line-height:1.9;">
                        <p><strong>Booking:</strong> #${booking.booking_id}</p>
                        <p><strong>Movie:</strong> ${safeMovie}</p>
                        <p><strong>Date and time:</strong> ${safeDate}</p>
                        <p><strong>Theater:</strong> ${safeTheater}</p>
                        <p><strong>Room:</strong> ${safeRoom}</p>
                        <p><strong>Seats:</strong> ${safeSeats}</p>
                        <p><strong>Amount paid:</strong> ${amount} €</p>
                        <p><strong>Payment status:</strong>
                            <span style="color:#8fdb9b;">PAID</span>
                        </p>
                    </div>

                    <p style="text-align:center;color:#e8bd70;margin-top:25px;">
                        Thank you for choosing Rio Cinema!
                    </p>
                </div>
            </div>
        `
    });

    console.log(
        `Ticket email sent for booking #${bookingId} to ${booking.recipient}`
    );
}


// =====================================
// SEND OTP EMAIL
// =====================================

async function sendOtpEmail(user, otp, purpose) {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
        throw new Error("GMAIL_USER or GMAIL_APP_PASSWORD is missing from .env.");
    }

    const subject = purpose === "signup"
        ? "Verify your Rio Cinema email"
        : "Your Rio Cinema login code";

    const heading = purpose === "signup"
        ? "Verify your email address"
        : "Your login verification code";

    const safeName = escapeHtml(user.name || "Customer");

    try {
        await gmailTransporter.sendMail({
            from: `"Rio Cinema" <${process.env.GMAIL_USER}>`,
            to: user.email,
            subject,

            text: `Hello ${user.name || "Customer"},

Your Rio Cinema verification code is: ${otp}

This code expires in 10 minutes. If you did not request this code, you can ignore this email.`,

            html: `
                <div style="font-family:Arial,sans-serif;background:#111;color:#fff;padding:30px;text-align:center;">
                    <h1 style="color:#e8bd70;">RIO CINEMA</h1>
                    <h2>${heading}</h2>
                    <p>Hello ${safeName},</p>
                    <p>Your verification code is:</p>
                    <h1 style="letter-spacing:8px;color:#e8bd70;">${otp}</h1>
                    <p>This code expires in 10 minutes.</p>
                    <p>If you did not request this code, you can ignore this email.</p>
                </div>
            `
        });

        console.log(`OTP email sent successfully to ${user.email}`);

    } catch (error) {
        console.error("Gmail SMTP email error:", error);
        throw new Error(
            "Could not send verification email. Check Gmail SMTP settings in .env."
        );
    }
}


async function sendUserOtp(user, purpose) {
    const recent = await pool.query(
        `SELECT id
         FROM email_otps
         WHERE user_id = $1
           AND purpose = $2
           AND created_at > NOW() - INTERVAL '60 seconds'
         LIMIT 1`,
        [user.id, purpose]
    );

    if (recent.rows.length > 0) {
        throw new Error("Please wait 60 seconds before requesting another code.");
    }

    const otp = createOtp();

    // Send the email before saving the new code.
    await sendOtpEmail(user, otp, purpose);

    // Invalidate previous codes for this purpose.
    await pool.query(
        `UPDATE email_otps
         SET consumed_at = NOW()
         WHERE user_id = $1
           AND purpose = $2
           AND consumed_at IS NULL`,
        [user.id, purpose]
    );

    await pool.query(
        `INSERT INTO email_otps
            (user_id, purpose, otp_hash, expires_at)
         VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')`,
        [user.id, purpose, hashOtp(otp)]
    );
}

// =====================================
// SIGNUP - SEND VERIFICATION OTP
// =====================================

app.post("/api/auth/signup", async (req, res) => {
    try {
        const { name, email, password } = req.body || {};

        if (!name || !email || !password) {
            return res.status(400).json({
                error: "All fields are required."
            });
        }

        if (typeof name !== "string" || name.trim().length > 100) {
            return res.status(400).json({
                error: "Name must be less than 100 characters."
            });
        }

        if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
            return res.status(400).json({
                error: "Enter a valid email address."
            });
        }

        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                error: "Password must be at least 8 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existing = await pool.query(
    `SELECT id, name, email, password_hash, role, email_verified
     FROM users
     WHERE email = $1`,
    [normalizedEmail]
);

if (existing.rows.length > 0) {
    const existingUser = existing.rows[0];

    // Verified accounts must use the login page.
    if (existingUser.email_verified) {
        return res.status(409).json({
            error: "An account with this email already exists. Please log in."
        });
    }

    // Allow the owner of an unverified account to retry signup.
    const passwordMatches = await bcrypt.compare(
        password,
        existingUser.password_hash
    );

    if (!passwordMatches) {
        return res.status(409).json({
            error: "An unverified account already exists. Please use its original password or log in."
        });
    }

    await sendUserOtp(existingUser, "signup");

    return res.json({
        success: true,
        requiresOtp: true,
        purpose: "signup",
        email: existingUser.email,
        message: "A new verification code has been sent to your email."
    });
}

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO users
                (name, email, password_hash, email_verified)
             VALUES ($1, $2, $3, FALSE)
             RETURNING id, name, email, role`,
            [name.trim(), normalizedEmail, passwordHash]
        );

        const user = result.rows[0];

        await sendUserOtp(user, "signup");

        res.status(201).json({
            success: true,
            requiresOtp: true,
            purpose: "signup",
            email: user.email,
            message: "Verification code sent to your email."
        });

    } catch (error) {
        console.error("Signup error:", error);

        if (error.message.includes("wait 60 seconds")) {
            return res.status(429).json({ error: error.message });
        }

        res.status(500).json({
            error: error.message || "Unable to create account."
        });
    }
});

// =====================================
// LOGIN - CHECK PASSWORD AND SEND OTP
// =====================================

app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (!email || !password) {
            return res.status(400).json({
                error: "Email and password are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const result = await pool.query(
            `SELECT id, name, email, role, password_hash, email_verified
             FROM users
             WHERE email = $1`,
            [normalizedEmail]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                error: "Invalid email or password."
            });
        }

        const user = result.rows[0];

        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                error: "Invalid email or password."
            });
        }
        // These two staff accounts can log in without email OTP.
// Both the email AND database role must match.
const staffWithoutOtp = {
    "cashier@riocinema.fi": "cashier",
    "admin@riocinema.fi": "admin"
};

if (
    staffWithoutOtp[normalizedEmail] &&
    user.role === staffWithoutOtp[normalizedEmail]
) {
    const token = jwt.sign(
        {
            id: user.id,
            email: user.email,
            name: user.name
        },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
    );

    return res.json({
        success: true,
        requiresOtp: false,
        message: "Staff login successful!",
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    });
}

        // Unverified accounts must complete signup verification first.
        const purpose = user.email_verified ? "login" : "signup";

        await sendUserOtp(user, purpose);

        res.json({
            success: true,
            requiresOtp: true,
            purpose,
            email: user.email,
            message: purpose === "signup"
                ? "Please verify your email address first. A code has been sent."
                : "Login verification code sent to your email."
        });

    } catch (error) {
        console.error("Login error:", error);

        if (error.message.includes("wait 60 seconds")) {
            return res.status(429).json({ error: error.message });
        }

        res.status(500).json({
            error: error.message || "Unable to login."
        });
    }
});

// =====================================
// VERIFY OTP - ISSUE JWT AFTER SUCCESS
// =====================================

app.post("/api/auth/verify-otp", async (req, res) => {
    try {
        const { email, otp, purpose } = req.body || {};

        if (
            !email ||
            typeof otp !== "string" ||
            !/^\d{6}$/.test(otp) ||
            !["signup", "login"].includes(purpose)
        ) {
            return res.status(400).json({
                error: "Enter a valid six-digit verification code."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const userResult = await pool.query(
            `SELECT id, name, email, role, email_verified
             FROM users
             WHERE email = $1`,
            [normalizedEmail]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({
                error: "Account not found."
            });
        }

        const user = userResult.rows[0];

        const otpResult = await pool.query(
            `SELECT id, otp_hash, expires_at, attempts
             FROM email_otps
             WHERE user_id = $1
               AND purpose = $2
               AND consumed_at IS NULL
             ORDER BY created_at DESC
             LIMIT 1`,
            [user.id, purpose]
        );

        if (otpResult.rows.length === 0) {
            return res.status(400).json({
                error: "No active verification code. Please request a new one."
            });
        }

        const savedOtp = otpResult.rows[0];

        if (Number(savedOtp.attempts) >= 5) {
            return res.status(429).json({
                error: "Too many incorrect attempts. Request a new code."
            });
        }

        if (new Date(savedOtp.expires_at) < new Date()) {
            return res.status(400).json({
                error: "Your verification code has expired. Request a new one."
            });
        }

        const submittedHash = Buffer.from(hashOtp(otp), "hex");
        const storedHash = Buffer.from(savedOtp.otp_hash, "hex");

        const matches =
            submittedHash.length === storedHash.length &&
            crypto.timingSafeEqual(submittedHash, storedHash);

        if (!matches) {
            await pool.query(
                `UPDATE email_otps
                 SET attempts = attempts + 1
                 WHERE id = $1`,
                [savedOtp.id]
            );

            return res.status(400).json({
                error: "Incorrect verification code."
            });
        }

        // Mark this code as used.
        await pool.query(
            `UPDATE email_otps
             SET consumed_at = NOW()
             WHERE id = $1 AND consumed_at IS NULL`,
            [savedOtp.id]
        );

        // Complete email verification for new accounts.
        if (purpose === "signup") {
            await pool.query(
                `UPDATE users
                 SET email_verified = TRUE
                 WHERE id = $1`,
                [user.id]
            );
        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                name: user.name
            },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.json({
            success: true,
            message: purpose === "signup"
                ? "Email verified and account created successfully!"
                : "Login successful!",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("OTP verification error:", error);

        res.status(500).json({
            error: "Unable to verify your code."
        });
    }
});

// =====================================
// RESEND OTP
// =====================================

app.post("/api/auth/resend-otp", async (req, res) => {
    try {
        const { email, purpose } = req.body || {};

        if (
            typeof email !== "string" ||
            !EMAIL_RE.test(email.trim()) ||
            !["signup", "login"].includes(purpose)
        ) {
            return res.status(400).json({
                error: "Invalid email or verification purpose."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const result = await pool.query(
            `SELECT id, name, email, email_verified
             FROM users
             WHERE email = $1`,
            [normalizedEmail]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Account not found."
            });
        }

        const user = result.rows[0];

        if (purpose === "signup" && user.email_verified) {
            return res.status(400).json({
                error: "This email is already verified. Please log in."
            });
        }

        if (purpose === "login" && !user.email_verified) {
            return res.status(400).json({
                error: "Please verify your email address first."
            });
        }

        await sendUserOtp(user, purpose);

        res.json({
            success: true,
            message: "A new verification code has been sent."
        });

    } catch (error) {
        console.error("Resend OTP error:", error);

        if (error.message.includes("wait 60 seconds")) {
            return res.status(429).json({ error: error.message });
        }

        res.status(500).json({
            error: error.message || "Unable to resend verification code."
        });
    }
});

// =====================================
// VERIFY LOGGED-IN USER
// =====================================

app.get("/api/auth/me", async (req, res) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                error: "Not authenticated."
            });
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const result = await pool.query(
            `SELECT id, name, email, role
             FROM users
             WHERE id = $1`,
            [decoded.id]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                error: "User not found."
            });
        }

        res.json({ user: result.rows[0] });

    } catch (error) {
        res.status(401).json({
            error: "Invalid or expired token."
        });
    }
});


// =====================================
// CUSTOMER ACCOUNT: BOOKING HISTORY
// =====================================

app.get("/api/account/bookings", async (req, res) => {
    try {
        const user = await getUserFromRequest(req);

        if (!user) {
            return res.status(401).json({
                error: "Please log in to view your bookings."
            });
        }

        const result = await pool.query(`
            SELECT
                b.id AS booking_id,
                b.status AS booking_status,
                b.total_price,
                b.created_at,
                sh.start_at,
                m.title AS movie_title,
                th.name AS theater_name,
                r.name AS room_name,

                COALESCE(t.ticket_count, 0)::int AS ticket_count,
                COALESCE(t.seats, '') AS seats,

                p.status AS payment_status,
                p.amount AS payment_amount

            FROM bookings b

            JOIN shows sh ON sh.id = b.show_id
            JOIN movies m ON m.id = sh.movie_id
            JOIN rooms r ON r.id = sh.room_id
            JOIN theaters th ON th.id = r.theater_id

            LEFT JOIN LATERAL (
                SELECT
                    COUNT(*) AS ticket_count,
                    STRING_AGG(
                        s.row_label || s.seat_label,
                        ', ' ORDER BY s.row_label, s.seat_label
                    ) AS seats
                FROM tickets tk
                JOIN seats s ON s.id = tk.seat_id
                WHERE tk.booking_id = b.id
            ) t ON TRUE

            LEFT JOIN LATERAL (
                SELECT status, amount
                FROM payments
                WHERE booking_id = b.id
                ORDER BY paid_at DESC NULLS LAST, id DESC
                LIMIT 1
            ) p ON TRUE

            WHERE b.user_id = $1

            ORDER BY sh.start_at DESC, b.id DESC
            LIMIT 100
        `, [user.id]);

        res.json({
            success: true,
            bookings: result.rows
        });

    } catch (error) {
        console.error("Customer booking history error:", error);

        res.status(500).json({
            error: "Could not load your booking history."
        });
    }
});

// =====================================
// MOVIE SHOWTIMES
// =====================================

app.get("/api/movies/:movieId/shows", async (req, res) => {
    try {
        const { rows } = await pool.query(
            `SELECT sh.id AS show_id,
                    sh.base_price,
                    to_char(sh.start_at, 'HH24:MI') AS time,
                    to_char(sh.start_at, 'Dy DD Mon') AS day,
                    th.id AS theater_id,
                    th.name AS theater_name,
                    r.capacity AS room_seats,
                    r.name AS room_name
             FROM shows sh
             JOIN rooms r ON r.id = sh.room_id
             JOIN theaters th ON th.id = r.theater_id
             WHERE sh.movie_id = $1
               AND sh.status = 'scheduled'
               AND sh.start_at > now()
             ORDER BY th.name, sh.start_at`,
            [req.params.movieId]
        );

        const theaters = [];

        for (const row of rows) {
            let theater = theaters.find(
                (item) => item.id === row.theater_id
            );

            if (!theater) {
                theater = {
                    id: row.theater_id,
                    name: row.theater_name,
                    shows: []
                };

                theaters.push(theater);
            }

            theater.shows.push({
                id: row.show_id,
                day: row.day,
                time: row.time,
                price: Number(row.base_price),
                room_seats: row.room_seats,
                room_name: row.room_name
            });
        }

        res.json(theaters);

    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: "Could not load shows"
        });
    }
});

// =====================================
// RESTRICTED SEATS
// =====================================

app.get("/api/shows/:showId/restricted-seats", async (req, res) => {
    try {
        const { rows } = await pool.query(
            `SELECT s.row_label, s.seat_label
             FROM shows sh
             JOIN seats s ON s.room_id = sh.room_id
             WHERE sh.id = $1 AND s.is_owner_seat = true`,
            [req.params.showId]
        );

        res.json(rows);

    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: "Server error"
        });
    }
});

// =====================================
// AUTHENTICATION HELPER
// =====================================

async function getUserFromRequest(req) {
    try {
        const header = req.headers.authorization;

        if (!header || !header.startsWith("Bearer ")) {
            return null;
        }

        const decoded = jwt.verify(
            header.split(" ")[1],
            process.env.JWT_SECRET
        );

        const result = await pool.query(
            "SELECT id, email, role FROM users WHERE id = $1",
            [decoded.id]
        );

        return result.rows[0] || null;

    } catch {
        return null;
    }
}

// =====================================
// PRICING + RESERVATION HELPERS
// =====================================

const RESERVE_CUTOFF_HOURS = 2;   // no reservations if the show starts sooner than this
const PAY_BY_HOURS_BEFORE = 1;    // reservations must be paid this long before the show

function reservationInfo(startAt) {
  const start = new Date(startAt);
  const canReserve = start.getTime() - Date.now() > RESERVE_CUTOFF_HOURS * 3600 * 1000;
  const payBy = new Date(start.getTime() - PAY_BY_HOURS_BEFORE * 3600 * 1000);
  return { canReserve, payBy };
}

function minAge(rating) {
  const m = String(rating || "").match(/\d+/);
  return m ? Number(m[0]) : 0;
}

async function getPricingContext(db, showId, user) {
  const s = await db.query(
    `SELECT sh.base_price,
            sh.start_at,
            mv.age_rating,
            (sh.start_at = (
              SELECT MIN(x.start_at)
              FROM shows x
              JOIN rooms rx ON rx.id = x.room_id
              WHERE x.movie_id = sh.movie_id
                AND rx.theater_id = r.theater_id
                AND x.status <> 'cancelled'
            )) AS is_first_showing
     FROM shows sh
     JOIN rooms r ON r.id = sh.room_id
     JOIN movies mv ON mv.id = sh.movie_id
     WHERE sh.id = $1`,
    [showId]
  );
  if (s.rows.length === 0) return null;

  let paid = 0;
  if (user) {
    const u = await db.query("SELECT paid_ticket_count FROM users WHERE id = $1", [user.id]);
    paid = u.rows[0]?.paid_ticket_count ?? 0;
  }

  return {
    basePrice: Number(s.rows[0].base_price),
    isFirstShowing: s.rows[0].is_first_showing,
    startAt: s.rows[0].start_at,
    paidTicketCount: paid,
    isRegistered: !!user,
    ageRating: s.rows[0].age_rating,
  };
}

// =====================================
// CASHIER AUTHORIZATION
// =====================================

async function requireCashier(req, res, next) {
    try {
        const user = await getUserFromRequest(req);

        if (!user) {
            return res.status(401).json({
                error: "Please log in first."
            });
        }

        if (
            user.role !== "cashier" &&
            user.role !== "admin"
        ) {
            return res.status(403).json({
                error: "Access denied. Cashier permission required."
            });
        }

        req.user = user;
        next();

    } catch (error) {
        console.error("Cashier authorization error:", error);

        res.status(500).json({
            error: "Authorization error."
        });
    }
}


// =====================================
// CASHIER: LOAD SEATS FOR A SHOW
// =====================================

app.get("/api/cashier/shows/:showId/seats", requireCashier, async (req, res) => {
  try {
    const showId = Number(req.params.showId);

    if (!Number.isInteger(showId) || showId < 1) {
      return res.status(400).json({ error: "Invalid show ID." });
    }

    const result = await pool.query(`
      SELECT
        s.id AS seat_id,
        s.row_label,
        s.seat_label,
        s.is_owner_seat,
        s.is_wheelchair,
        EXISTS (
          SELECT 1
          FROM tickets t
          JOIN bookings b ON b.id = t.booking_id
          WHERE t.seat_id = s.id
            AND t.show_id = sh.id
            AND b.status <> 'cancelled'
        ) AS is_booked
      FROM shows sh
      JOIN seats s ON s.room_id = sh.room_id
      WHERE sh.id = $1
        AND sh.status = 'scheduled'
        AND sh.start_at > NOW()
      ORDER BY s.row_label, s.seat_label
    `, [showId]);

    res.json(result.rows);

  } catch (error) {
    console.error("Cashier seats error:", error);
    res.status(500).json({ error: "Could not load seats." });
  }
});


// =====================================
// CASHIER: SELL TICKETS
// =====================================

app.post("/api/cashier/sell", requireCashier, async (req, res) => {
  const { showId, email, seats, paymentMethod } = req.body || {};

  if (!Number.isInteger(Number(showId)) || Number(showId) < 1) {
    return res.status(400).json({ error: "Invalid show." });
  }

  const customerEmail = String(email || "").trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return res.status(400).json({ error: "Enter a valid customer email." });
  }

  if (!Array.isArray(seats) || seats.length < 1 || seats.length > 6) {
    return res.status(400).json({ error: "Select between 1 and 6 seats." });
  }

  if (!["cash", "card"].includes(paymentMethod)) {
    return res.status(400).json({ error: "Select cash or card payment." });
  }

  const db = await pool.connect();

  try {
    await db.query("BEGIN");

    const showResult = await db.query(`
      SELECT id, room_id, base_price
      FROM shows
      WHERE id = $1
        AND status = 'scheduled'
        AND start_at > NOW()
      FOR UPDATE
    `, [Number(showId)]);

    if (showResult.rows.length === 0) {
      await db.query("ROLLBACK");
      return res.status(404).json({ error: "Show not found or already started." });
    }

    const show = showResult.rows[0];
    const seatIds = [];

    for (const seat of seats) {
      const seatResult = await db.query(`
        SELECT id, is_owner_seat
        FROM seats
        WHERE room_id = $1
          AND row_label = $2
          AND seat_label = $3
        FOR UPDATE
      `, [show.room_id, String(seat.row), String(seat.number)]);

      if (seatResult.rows.length === 0) {
        throw new Error("One of the selected seats does not exist.");
      }

      const seatRecord = seatResult.rows[0];

      if (seatRecord.is_owner_seat) {
        throw new Error("An owner-restricted seat cannot be sold here.");
      }

      const alreadyBooked = await db.query(`
        SELECT 1
        FROM tickets t
        JOIN bookings b ON b.id = t.booking_id
        WHERE t.show_id = $1
          AND t.seat_id = $2
          AND b.status <> 'cancelled'
        LIMIT 1
      `, [Number(showId), seatRecord.id]);

      if (alreadyBooked.rows.length > 0) {
        throw new Error("A selected seat has already been booked. Refresh the seats and try again.");
      }

      seatIds.push(seatRecord.id);
    }

    if (new Set(seatIds.map(String)).size !== seatIds.length) {
      throw new Error("Duplicate seats selected.");
    }

    const total = Number(show.base_price) * seatIds.length;

    const bookingResult = await db.query(`
      INSERT INTO bookings
        (show_id, user_id, guest_email, status, total_price, created_by_staff_id)
      VALUES ($1, NULL, $2, 'confirmed', $3, $4)
      RETURNING id
    `, [
      Number(showId),
      customerEmail,
      total.toFixed(2),
      req.user.id
    ]);

    const bookingId = bookingResult.rows[0].id;

    await db.query(`
      INSERT INTO tickets
        (booking_id, show_id, seat_id, ticket_type, price)
      SELECT $1, $2, unnest($3::int[]), 'adult', $4
    `, [bookingId, Number(showId), seatIds, show.base_price]);

    const providerRef =
      `counter-${paymentMethod}-${require("crypto").randomUUID()}`;

    await db.query(`
      INSERT INTO payments
        (booking_id, amount, provider_ref, status, paid_at, payment_method)
      VALUES ($1, $2, $3, 'paid', NOW(), $4)
    `, [bookingId, total.toFixed(2), providerRef, paymentMethod]);

    await db.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Counter sale completed successfully.",
      bookingId,
      total,
      paymentMethod
    });

  } catch (error) {
    await db.query("ROLLBACK");

    console.error("Cashier sale error:", error);

    res.status(400).json({
      error: error.message || "Could not complete the sale."
    });

  } finally {
    db.release();
  }
});

// =====================================
// CASHIER TEST API
// =====================================

app.get("/api/cashier/me", requireCashier, (req, res) => {
    res.json({
        message: "Welcome to Rio Cinema Cashier!",
        user: req.user
    });
});

app.get("/api/cashier/stats", requireCashier, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COALESCE((
          SELECT SUM(amount)
          FROM payments
          WHERE status IN ('paid', 'succeeded')
            AND paid_at >= CURRENT_DATE
            AND paid_at < CURRENT_DATE + INTERVAL '1 day'
        ), 0) AS today_revenue,

        (
          SELECT COUNT(*)
          FROM tickets t
          JOIN bookings b ON b.id = t.booking_id
          WHERE b.created_at >= CURRENT_DATE
            AND b.created_at < CURRENT_DATE + INTERVAL '1 day'
        ) AS tickets_sold,

        (
          SELECT COUNT(*)
          FROM bookings
          WHERE created_at >= CURRENT_DATE
            AND created_at < CURRENT_DATE + INTERVAL '1 day'
        ) AS bookings_today,

        (
          SELECT COUNT(*)
          FROM payments
          WHERE status = 'pending'
        ) AS pending_payments
    `);

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Cashier statistics error:", error);
    res.status(500).json({ message: "Failed to load cashier statistics" });
  }
});


// =====================================
// CASHIER RECENT TRANSACTIONS
// =====================================

app.get("/api/cashier/transactions", requireCashier, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id AS payment_id,
        b.id AS booking_id,
        COALESCE(u.email, b.guest_email, 'Guest') AS customer_email,
        m.title AS movie_title,
        p.amount,
        p.status,
        p.paid_at,
        (
          SELECT COUNT(*)
          FROM tickets t
          WHERE t.booking_id = b.id
        ) AS ticket_count
      FROM payments p
      JOIN bookings b ON b.id = p.booking_id
      LEFT JOIN users u ON u.id = b.user_id
      JOIN shows sh ON sh.id = b.show_id
      JOIN movies m ON m.id = sh.movie_id
      ORDER BY p.paid_at DESC NULLS LAST, p.id DESC
      LIMIT 20
    `);

    res.json(result.rows);

  } catch (error) {
    console.error("Cashier transactions error:", error);
    res.status(500).json({
      error: "Failed to load recent transactions"
    });
  }
});


// =====================================
// CASHIER BOOKING LOOKUP
// =====================================

app.get("/api/cashier/bookings", requireCashier, async (req, res) => {
  try {
    const search = (req.query.search || "").trim();

    if (!search) {
      return res.status(400).json({ error: "Enter a booking ID or customer email." });
    }

    const result = await pool.query(`
      SELECT
        b.id AS booking_id,
        COALESCE(u.email, b.guest_email, 'Guest') AS customer_email,
        m.title AS movie_title,
        sh.start_at,
        b.status AS booking_status,
        b.total_price,
        COALESCE(t.ticket_count, 0) AS ticket_count,
        COALESCE(t.seats, '') AS seats,
        p.status AS payment_status,
        p.amount AS payment_amount
      FROM bookings b
      LEFT JOIN users u ON u.id = b.user_id
      JOIN shows sh ON sh.id = b.show_id
      JOIN movies m ON m.id = sh.movie_id

      LEFT JOIN LATERAL (
        SELECT
          COUNT(*) AS ticket_count,
          STRING_AGG(
            DISTINCT s.row_label || s.seat_label,
            ', ' ORDER BY s.row_label || s.seat_label
          ) AS seats
        FROM tickets tk
        LEFT JOIN seats s ON s.id = tk.seat_id
        WHERE tk.booking_id = b.id
      ) t ON TRUE

      LEFT JOIN LATERAL (
        SELECT status, amount
        FROM payments
        WHERE booking_id = b.id
        ORDER BY paid_at DESC NULLS LAST, id DESC
        LIMIT 1
      ) p ON TRUE

      WHERE
        (CASE WHEN $1 ~ '^[0-9]+$'
          THEN b.id = $1::integer
          ELSE FALSE
        END)
        OR COALESCE(u.email, b.guest_email, '') ILIKE '%' || $1 || '%'

      ORDER BY b.id DESC
      LIMIT 20
    `, [search]);

    res.json(result.rows);
  } catch (error) {
    console.error("Booking lookup error:", error);
    res.status(500).json({ error: "Failed to search bookings." });
  }
});
// =====================================
// BOOKED SEATS
// =====================================

app.get("/api/shows/:showId/booked-seats", async (req, res) => {
    try {
        const showId = Number(req.params.showId);

        if (!Number.isInteger(showId)) {
            return res.status(400).json({
                error: "Invalid show id"
            });
        }

        const { rows } = await pool.query(
            `SELECT s.row_label, s.seat_label
             FROM tickets t
             JOIN seats s ON s.id = t.seat_id
             JOIN bookings b ON b.id = t.booking_id
             WHERE t.show_id = $1
               AND b.status <> 'cancelled'`,
            [showId]
        );

        res.json(rows);

    } catch (err) {
        console.error("Booked seats error:", err);

        res.status(500).json({
            error: "Database error"
        });
    }
});

// =====================================
// PRICE QUOTE
// =====================================

app.post("/api/bookings/quote", async (req, res) => {
  try {
    const { showId, ticketTypes } = req.body || {};

    if (
      !Number.isInteger(Number(showId)) ||
      !Array.isArray(ticketTypes) ||
      ticketTypes.length < 1 ||
      ticketTypes.length > MAX_SEATS_PER_BOOKING ||
      !ticketTypes.every((t) => ["adult", "child"].includes(t))
    ) {
      return res.status(400).json({ error: "Invalid ticket data" });
    }

    const user = await getUserFromRequest(req);
    const ctx = await getPricingContext(pool, Number(showId), user);
    if (!ctx) return res.status(404).json({ error: "Show not found" });

    if (ticketTypes.includes("child") && minAge(ctx.ageRating) >= 15) {
      return res.status(400).json({ error: "Child tickets are not available for this movie." });
    }

    const { canReserve, payBy } = reservationInfo(ctx.startAt);

    res.json({
      ...priceTickets({ ...ctx, ticketTypes }),
      isFirstShowing: ctx.isFirstShowing,
      isRegistered: ctx.isRegistered,
      canReserve,
      payBy,
    });
  } catch (err) {
    console.error("Quote error:", err);
    res.status(500).json({ error: "Could not calculate prices" });
  }
});

// =====================================
// CREATE BOOKING
// =====================================

app.post("/api/bookings", async (req, res) => {
    const { showId, seats, email } = req.body || {};
    const mode = req.body?.mode === "reserve" ? "reserve" : "buy";

    if (!Number.isInteger(showId)) {
        return res.status(400).json({ error: "Invalid show id" });
    }

 if (!Array.isArray(seats) || seats.length < 1 || seats.length > MAX_SEATS_PER_BOOKING) {
    return res.status(400).json({ error: `Select 1 to ${MAX_SEATS_PER_BOOKING} seats` });
}

// reservations (pay later) are limited, bigger groups must call the owner
if (mode === "reserve" && seats.length > MAX_RESERVE_SEATS) {
    return res.status(400).json({
        error: `Reservations are limited to ${MAX_RESERVE_SEATS} tickets. Please call the owner to reserve more.`,
        callOwner: true
    });
}

    if (!seats.every((seat) => seat && seat.row !== undefined && seat.number !== undefined)) {
        return res.status(400).json({ error: "Invalid seat data" });
    }

    const keys = seats.map((seat) => `${seat.row}-${seat.number}`);
    if (new Set(keys).size !== keys.length) {
        return res.status(400).json({ error: "Duplicate seats" });
    }

    // one ticket type per seat, in the same order as the seats
    const ticketTypes = seats.map((s) => (s.ticketType === "child" ? "child" : "adult"));

    const user = await getUserFromRequest(req);
    const isAdmin = user?.role === "admin";

    // Logged-in customers use the email stored in their account.
    // Guests must provide a valid email address.
    const guestEmail = typeof email === "string"
        ? email.trim().toLowerCase()
        : "";

    if (!user && !EMAIL_RE.test(guestEmail)) {
        return res.status(400).json({
            error: "Enter a valid email address to receive your tickets."
        });
    }

    const db = await pool.connect();

    try {
        const showResult = await db.query(
            `SELECT room_id
             FROM shows
             WHERE id = $1
               AND status = 'scheduled'
               AND start_at > (now() AT TIME ZONE $2)`,
            [showId, CINEMA_TZ]
        );

        if (showResult.rows.length === 0) {
            return res.status(404).json({ error: "Show not found or already started" });
        }

        const { room_id } = showResult.rows[0];

        const seatIds = [];
        for (const seat of seats) {
            const found = await db.query(
                `SELECT id, is_owner_seat
                 FROM seats
                 WHERE room_id = $1 AND row_label = $2 AND seat_label = $3`,
                [room_id, String(seat.row), String(seat.number)]
            );

            if (found.rowCount === 0) {
                return res.status(400).json({ error: "Seat does not exist in this room" });
            }
            if (found.rows[0].is_owner_seat && !isAdmin) {
                return res.status(403).json({ error: "This seat can only be booked by an admin" });
            }
            seatIds.push(found.rows[0].id);
        }

        // server-side price: first-showing surcharge, child and 10th-ticket discounts
        const ctx = await getPricingContext(db, showId, user);

        if (ticketTypes.includes("child") && minAge(ctx.ageRating) >= 15) {
          return res.status(400).json({ error: "Child tickets are not available for this movie." });
        }
        const priced = priceTickets({ ...ctx, ticketTypes });
        const total = priced.total;

        // buy = confirmed now (paid on Stripe), reserve = held until pay_by
        let status = "confirmed";
        let payBy = null;

        if (mode === "reserve") {
            const info = reservationInfo(ctx.startAt);
            if (!info.canReserve) {
                return res.status(400).json({
                    error: "Ticket reservations are no longer possible for this screening."
                });
            }
            status = "held";
            payBy = info.payBy;
        }

        await db.query("BEGIN");

        try {
            const booking = await db.query(
                `INSERT INTO bookings
                    (show_id, user_id, guest_email, status, total_price, pay_by, hold_expires_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $6)
                 RETURNING id`,
                [
                    showId,
                    user ? user.id : null,
                    user ? null : guestEmail,
                    status,
                    total.toFixed(2),
                    payBy
                ]
            );

            const bookingId = booking.rows[0].id;

            await db.query(
                `INSERT INTO tickets
                    (booking_id, show_id, seat_id, ticket_type, discount_type, price)
                 SELECT $1, $2,
                        unnest($3::int[]), unnest($4::text[]),
                        unnest($5::text[]), unnest($6::numeric[])`,
                [
                    bookingId,
                    showId,
                    seatIds,
                    priced.items.map((i) => i.ticketType),
                    priced.items.map((i) => i.discountType),
                    priced.items.map((i) => i.price)
                ]
            );

            await db.query("COMMIT");

            res.status(201).json({ ok: true, bookingId, total, payBy });

        } catch (err) {
            await db.query("ROLLBACK");

            if (err.code === "23505") {
                return res.status(409).json({
                    error: "Someone just took one of these seats. Pick again."
                });
            }
            throw err;
        }

    } catch (err) {
        console.error("Booking error:", err);
        res.status(500).json({ error: "Unable to book seats" });

    } finally {
        db.release();
    }
});

// every minute: release reservations that were not paid in time
setInterval(async () => {
  try {
    await pool.query(
      `DELETE FROM tickets
       WHERE booking_id IN (
         SELECT id FROM bookings WHERE status = 'held' AND pay_by < NOW()
       )`
    );
    await pool.query(
      `UPDATE bookings SET status = 'cancelled'
       WHERE status = 'held' AND pay_by < NOW()`
    );
  } catch (err) {
    console.error("Reservation cleanup error:", err);
  }
}, 60 * 1000);

// every minute: cancel unpaid online bookings older than 15 minutes
setInterval(async () => {
  try {
    const stale = await pool.query(
      `SELECT b.id
       FROM bookings b
       WHERE b.status = 'confirmed'
         AND b.created_by_staff_id IS NULL
         AND b.created_at < NOW() - INTERVAL '15 minutes'
         AND NOT EXISTS (
           SELECT 1 FROM payments p
           WHERE p.booking_id = b.id AND p.status IN ('paid', 'succeeded')
         )`
    );

    for (const { id } of stale.rows) {
      // close the open Stripe page; if it is already completed, check whether it was paid
      const pending = await pool.query(
        "SELECT provider_ref FROM payments WHERE booking_id = $1 AND status = 'pending'",
        [id]
      );
      let paidMeanwhile = false;
      for (const p of pending.rows) {
        try {
          await stripe.checkout.sessions.expire(p.provider_ref);
        } catch {
          try {
            const s = await stripe.checkout.sessions.retrieve(p.provider_ref);
            if (s.payment_status === "paid") paidMeanwhile = true;
          } catch {}
        }
      }
      if (paidMeanwhile) continue; // verify-session will record this payment

      await pool.query("UPDATE payments SET status = 'expired' WHERE booking_id = $1 AND status = 'pending'", [id]);
      await pool.query("DELETE FROM tickets WHERE booking_id = $1", [id]);
      await pool.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [id]);
    }
  } catch (err) {
    console.error("Unpaid booking cleanup error:", err);
  }
}, 60 * 1000);

// =====================================
// TICKET PRICING RULES
// =====================================

const FIRST_SHOWING_SURCHARGE = 2.0; // EUR added to every ticket of a first showing
const CHILD_DISCOUNT = 0.5;          // 50 % off for children under 12
const LOYALTY_DISCOUNT = 0.5;        // 50 % off every 10th ticket (registered customers)
const LOYALTY_EVERY = 10;

const toCents = (eur) => Math.round(Number(eur) * 100);

function priceTickets({ basePrice, isFirstShowing, ticketTypes, paidTicketCount = 0, isRegistered }) {
  const surchargeCents = isFirstShowing ? toCents(FIRST_SHOWING_SURCHARGE) : 0;
  const unitCents = toCents(basePrice) + surchargeCents;

  const items = ticketTypes.map((type, i) => {
    const childRate = type === "child" ? CHILD_DISCOUNT : 0;
    const isTenth = isRegistered && (paidTicketCount + i + 1) % LOYALTY_EVERY === 0;
    const loyaltyRate = isTenth ? LOYALTY_DISCOUNT : 0;

    const rate = Math.max(childRate, loyaltyRate);
    const discountType = rate === 0 ? null : childRate >= loyaltyRate ? "child" : "loyalty_10th";
    const priceCents = Math.round(unitCents * (1 - rate));

    return {
      ticketType: type,
      discountType,
      basePrice: Number(basePrice),
      surcharge: surchargeCents / 100,
      price: priceCents / 100,
    };
  });

  const totalCents = items.reduce((sum, it) => sum + Math.round(it.price * 100), 0);

  const typePrices = {
    adult: unitCents / 100,
    child: Math.round(unitCents * (1 - CHILD_DISCOUNT)) / 100,
  };

  return { items, total: totalCents / 100, typePrices };
}

require("./adminRoutes")(app, pool, getUserFromRequest);

// =====================================
// ADMIN: THEATRE BOOKING INQUIRIES
// =====================================

async function requireTheatreInquiryAdmin(req, res, next) {
    try {
        const user = await getUserFromRequest(req);

        if (!user) {
            return res.status(401).json({ error: "Please log in first." });
        }

        if (user.role !== "admin") {
            return res.status(403).json({ error: "Admin permission required." });
        }

        req.adminUser = user;
        return next();
    } catch (error) {
        console.error("Theatre inquiry admin authorization error:", error);
        return res.status(500).json({ error: "Authorization error." });
    }
}

// Return all theatre inquiries to the admin dashboard.
app.get("/api/admin/theatre-inquiries", requireTheatreInquiryAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                full_name,
                email,
                phone,
                event_type,
                preferred_date,
                guest_count,
                message,
                status
             FROM theatre_inquiries
             ORDER BY id DESC`
        );

        return res.json(result.rows);
    } catch (error) {
        console.error("Load theatre inquiries error:", error);
        return res.status(500).json({ error: "Could not load theatre inquiries." });
    }
});

// Allow the admin to update an inquiry's progress.
app.put("/api/admin/theatre-inquiries/:id/status", requireTheatreInquiryAdmin, async (req, res) => {
    try {
        const inquiryId = Number(req.params.id);
        const { status } = req.body || {};
        const allowedStatuses = ["pending", "contacted", "confirmed", "rejected"];

        if (!Number.isInteger(inquiryId) || inquiryId < 1) {
            return res.status(400).json({ error: "Invalid inquiry ID." });
        }

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({ error: "Invalid inquiry status." });
        }

        const result = await pool.query(
            `UPDATE theatre_inquiries
             SET status = $1
             WHERE id = $2
             RETURNING id, status`,
            [status, inquiryId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Theatre inquiry not found." });
        }

        return res.json({ success: true, inquiry: result.rows[0] });
    } catch (error) {
        console.error("Update theatre inquiry status error:", error);
        return res.status(500).json({ error: "Could not update inquiry status." });
    }
});

// =====================================
// THEATRE BOOKING INQUIRIES
// =====================================

app.post("/api/theatre-inquiries", async (req, res) => {
    try {
        const {
            name,
            email,
            phone,
            eventType,
            date,
            guests,
            message
        } = req.body;

        // Validate required fields
        if (
            !name?.trim() ||
            !email?.trim() ||
            !phone?.trim() ||
            !eventType?.trim() ||
            !date ||
            !message?.trim()
        ) {
            return res.status(400).json({
                message: "Please fill in all required fields."
            });
        }

        if (!EMAIL_RE.test(email.trim())) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        const guestCount = Number(guests);

        if (!Number.isInteger(guestCount) || guestCount < 1) {
            return res.status(400).json({
                message: "Please enter a valid number of guests."
            });
        }

        // Save inquiry in PostgreSQL
        const result = await pool.query(
            `INSERT INTO theatre_inquiries
            (
                full_name,
                email,
                phone,
                event_type,
                preferred_date,
                guest_count,
                message
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id`,
            [
                name.trim(),
                email.trim(),
                phone.trim(),
                eventType.trim(),
                date,
                guestCount,
                message.trim()
            ]
        );

        const inquiryId = result.rows[0].id;

        // Send notification to RIO CINEMA
        let emailSent = false;

        try {
            await gmailTransporter.sendMail({
                from: `"RIO CINEMA" <${process.env.GMAIL_USER}>`,
                to: "admin@riocinema.fi",
                replyTo: email.trim(),
                subject: `New Theatre Booking Inquiry #${inquiryId}`,

                text: `
New Theatre Booking Inquiry

Inquiry ID: ${inquiryId}

Customer Name: ${name}
Email: ${email}
Phone: ${phone}

Event Type: ${eventType}
Preferred Date: ${date}
Number of Guests: ${guestCount}

Message:
${message}
                `
            });

            emailSent = true;

        } catch (emailError) {
            console.error("Inquiry notification email failed:", emailError);
        }

        // Inquiry is saved even if the notification email fails
        return res.status(201).json({
            success: true,
            message: "Your inquiry has been received successfully!",
            inquiryId,
            emailSent
        });

    } catch (error) {
        console.error("Theatre inquiry error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not submit your inquiry. Please try again."
        });
    }
});

// =====================================
// START SERVER
// =====================================

app.listen(PORT, () => {
    console.log(`Rio Cinema server running on port ${PORT}`);
});