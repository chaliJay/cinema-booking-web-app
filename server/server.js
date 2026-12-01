
const express = require("express");
const cors = require("cors");
const Stripe = require("stripe");
const { Pool } = require("pg");
require("dotenv").config();

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 5000;

const API_URL =
    "https://cinema-booking-web-app-server-rio-cinema-web-app.2.rahtiapp.fi";
// For local development, the movie API can instead use your local backend.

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
            "SELECT * FROM movies ORDER BY id"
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

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return res.status(400).json({
        error: "Please select between 1 and 10 tickets"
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
  try {
    const sessionId = req.query.session_id;

    if (
      typeof sessionId !== "string" ||
      !sessionId.startsWith("cs_test_")
    ) {
      return res.status(400).json({ error: "Invalid session ID" });
    }

    // Ask Stripe directly whether payment succeeded.
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status !== "paid") {
      return res.status(400).json({
        paid: false,
        error: "Payment has not been completed"
      });
    }

    const bookingId = Number(session.metadata?.booking_id);

    if (!Number.isInteger(bookingId) || bookingId < 1) {
      return res.status(400).json({
        paid: false,
        error: "Booking information is missing from this payment"
      });
    }

    if (!session.amount_total || session.currency !== "eur") {
      return res.status(400).json({
        paid: false,
        error: "Invalid payment amount or currency"
      });
    }

    // Confirm the booking exists and that the Stripe amount matches it.
    const bookingResult = await pool.query(
      `SELECT b.id, b.total_price, m.title
       FROM bookings b
       JOIN shows sh ON sh.id = b.show_id
       JOIN movies m ON m.id = sh.movie_id
       WHERE b.id = $1`,
      [bookingId]
    );

    if (bookingResult.rows.length === 0) {
      return res.status(404).json({
        paid: false,
        error: "Booking not found"
      });
    }

    const booking = bookingResult.rows[0];
    const expectedAmount = Math.round(Number(booking.total_price) * 100);

    if (session.amount_total !== expectedAmount) {
      return res.status(400).json({
        paid: false,
        error: "Payment amount does not match the booking"
      });
    }

    // Save the successful payment. Re-verifying the same session
    // updates the existing record instead of inserting a duplicate.
    await pool.query(
      `INSERT INTO payments
         (booking_id, amount, provider_ref, status, paid_at)
       VALUES ($1, $2, $3, 'paid', NOW())
       ON CONFLICT (provider_ref)
       DO UPDATE SET
         status = 'paid',
         paid_at = COALESCE(payments.paid_at, NOW())`,
      [
        bookingId,
        (session.amount_total / 100).toFixed(2),
        session.id
      ]
    );

    res.json({
      paid: true,
      bookingId: booking.id,
      movie: booking.title,
      amount: session.amount_total,
      currency: session.currency
    });

  } catch (error) {
    console.error("Payment verification error:", error);

    res.status(500).json({
      error: "Unable to verify payment"
    });
  }
});


// =====================================
// AUTHENTICATION SYSTEM
// =====================================

// SIGNUP

app.post("/api/auth/signup", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                error: "All fields are required."
            });
        }

        if (name.trim().length > 100) {
            return res.status(400).json({
                error: "Name must be less than 100 characters."
            });
        }

        if (!EMAIL_RE.test(email)) {
            return res.status(400).json({
                error: "Enter a valid email address."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: "Password must be at least 8 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await pool.query(
            "SELECT id FROM users WHERE email = $1",
            [normalizedEmail]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                error: "An account with this email already exists."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, name, email, role`,
            [name.trim(), normalizedEmail, passwordHash]
        );

        const user = result.rows[0];

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                name: user.name
            },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.status(201).json({
            message: "Account created successfully!",
            token,
            user
        });

    } catch (error) {
        console.error("Signup error:", error);

        res.status(500).json({
            error: "Unable to create account."
        });
    }
});

// LOGIN

app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                error: "Email and password are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const result = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [normalizedEmail]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                error: "Invalid email or password."
            });
        }

        const user = result.rows[0];
        console.log("LOGIN USER:", user.email, "ROLE:", user.role);

        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                error: "Invalid email or password."
            });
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
            message: "Login successful!",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            error: "Unable to login."
        });
    }
});

// VERIFY LOGGED-IN USER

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
                    th.name AS theater_name
             FROM shows sh
             JOIN rooms r ON r.id = sh.room_id
             JOIN theaters th ON th.id = r.theater_id
             WHERE sh.movie_id = $1
               AND sh.status = 'scheduled'
               AND sh.start_at > now()
               AND r.capacity = 100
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
                price: Number(row.base_price)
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
// CREATE BOOKING
// =====================================

app.post("/api/bookings", async (req, res) => {
    const { showId, seats, email } = req.body || {};

    if (!Number.isInteger(showId)) {
        return res.status(400).json({
            error: "Invalid show id"
        });
    }

    if (
        !Array.isArray(seats) ||
        seats.length < 1 ||
        seats.length > 6
    ) {
        return res.status(400).json({
            error: "Select 1 to 6 seats"
        });
    }

    if (
        !seats.every(
            (seat) =>
                seat &&
                seat.row !== undefined &&
                seat.number !== undefined
        )
    ) {
        return res.status(400).json({
            error: "Invalid seat data"
        });
    }

    const keys = seats.map(
        (seat) => `${seat.row}-${seat.number}`
    );

    if (new Set(keys).size !== keys.length) {
        return res.status(400).json({
            error: "Duplicate seats"
        });
    }

    const user = await getUserFromRequest(req);
    const isAdmin = user?.role === "admin";

    const guestEmail =
        typeof email === "string" && EMAIL_RE.test(email)
            ? email.trim().toLowerCase()
            : "guest@example.com";

    const db = await pool.connect();

    try {
        const showResult = await db.query(
            `SELECT room_id, base_price
             FROM shows
             WHERE id = $1
               AND status = 'scheduled'
               AND start_at > (now() AT TIME ZONE $2)`,
            [showId, CINEMA_TZ]
        );

        if (showResult.rows.length === 0) {
            return res.status(404).json({
                error: "Show not found or already started"
            });
        }

        const { room_id, base_price } = showResult.rows[0];

        const seatIds = [];

        for (const seat of seats) {
            const found = await db.query(
                `SELECT id, is_owner_seat
                 FROM seats
                 WHERE room_id = $1
                   AND row_label = $2
                   AND seat_label = $3`,
                [
                    room_id,
                    String(seat.row),
                    String(seat.number)
                ]
            );

            if (found.rowCount === 0) {
                return res.status(400).json({
                    error: "Seat does not exist in this room"
                });
            }

            if (found.rows[0].is_owner_seat && !isAdmin) {
                return res.status(403).json({
                    error: "This seat can only be booked by an admin"
                });
            }

            seatIds.push(found.rows[0].id);
        }

        const total = Number(base_price) * seatIds.length;

        await db.query("BEGIN");

        try {
            const booking = await db.query(
                `INSERT INTO bookings
                    (show_id, user_id, guest_email, status, total_price)
                 VALUES ($1, $2, $3, 'confirmed', $4)
                 RETURNING id`,
                [
                    showId,
                    user ? user.id : null,
                    user ? null : guestEmail,
                    total.toFixed(2)
                ]
            );

            const bookingId = booking.rows[0].id;

            await db.query(
                `INSERT INTO tickets
                    (booking_id, show_id, seat_id, ticket_type, price)
                 SELECT $1, $2, unnest($3::int[]), 'adult', $4`,
                [
                    bookingId,
                    showId,
                    seatIds,
                    base_price
                ]
            );

            await db.query("COMMIT");

            res.status(201).json({
                ok: true,
                bookingId,
                total
            });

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

        res.status(500).json({
            error: "Unable to book seats"
        });

    } finally {
        db.release();
    }
});

require("./adminRoutes")(app, pool, getUserFromRequest);

// =====================================
// START SERVER
// =====================================

app.listen(PORT, () => {
    console.log(`Rio Cinema server running on port ${PORT}`);
});
