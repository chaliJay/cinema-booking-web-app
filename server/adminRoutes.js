module.exports = function registerAdminRoutes(app, pool, getUserFromRequest) {
  const BUFFER_MIN = 15; // cleaning time between shows
  const TIME = `to_char(sh.start_at, 'YYYY-MM-DD"T"HH24:MI')`;

  // Every /api/admin/... route requires a logged-in user with role = 'admin'
  app.use("/api/admin", async (req, res, next) => {
    const user = await getUserFromRequest(req);
    if (!user) return res.status(401).json({ error: "Please log in first." });
    if (user.role !== "admin") return res.status(403).json({ error: "Owner access only." });
    req.user = user;
    next();
  });

  const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); }
    catch (e) { console.error("Admin error:", e); res.status(500).json({ error: "Server error." }); }
  };

  // ---------- Dashboard ----------
  app.get("/api/admin/dashboard", wrap(async (req, res) => {
    const money = await pool.query(`
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE paid_at >= CURRENT_DATE), 0)     AS revenue_today,
        COALESCE(SUM(amount) FILTER (WHERE paid_at >= CURRENT_DATE - 6), 0) AS revenue_week,
        COALESCE(SUM(amount), 0)                                            AS revenue_total
      FROM payments WHERE status IN ('paid', 'succeeded')`);

    const tickets = await pool.query(`
      SELECT COUNT(*)::int AS n FROM tickets t
      JOIN bookings b ON b.id = t.booking_id WHERE b.status <> 'cancelled'`);

    const shows = await pool.query(`
      SELECT sh.id, m.title, r.name AS room, th.name AS theater, ${TIME} AS start_at,
        (SELECT COUNT(*) FROM tickets t JOIN bookings b ON b.id = t.booking_id
          WHERE t.show_id = sh.id AND b.status <> 'cancelled')::int AS sold,
        (SELECT COUNT(*) FROM seats s
          WHERE s.room_id = sh.room_id AND NOT s.is_owner_seat)::int AS total
      FROM shows sh
      JOIN movies m ON m.id = sh.movie_id
      JOIN rooms r ON r.id = sh.room_id
      JOIN theaters th ON th.id = r.theater_id
      WHERE sh.status = 'scheduled' AND sh.start_at > now()
      ORDER BY sh.start_at LIMIT 12`);

    const top = await pool.query(`
      SELECT m.title, COUNT(t.id)::int AS tickets, COALESCE(SUM(t.price), 0) AS revenue
      FROM tickets t
      JOIN bookings b ON b.id = t.booking_id
      JOIN shows sh ON sh.id = t.show_id
      JOIN movies m ON m.id = sh.movie_id
      WHERE b.status <> 'cancelled'
      GROUP BY m.title ORDER BY tickets DESC LIMIT 5`);

    res.json({ ...money.rows[0], tickets_total: tickets.rows[0].n, shows: shows.rows, top_movies: top.rows });
  }));

  // ---------- Movies ----------
 
  // ---------- Movies ----------

  // Add a movie
  app.post("/api/admin/movies", wrap(async (req, res) => {
    const { title, runtimeMin, ageRating, posterUrl, trailerUrl, description, releaseDate, genres  } = req.body || {};

    if (!title?.trim() || !(Number(runtimeMin) > 0)) {
      return res.status(400).json({
        error: "Please enter a title and the length in minutes."
      });
    }

    const r = await pool.query(
      `INSERT INTO movies
        (title, poster_url, trailer_url, age_rating, runtime_min, description, release_date, genres)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        title.trim(),
        posterUrl?.trim() || null,
        trailerUrl?.trim() || null,
        ageRating?.trim() || null,
        Number(runtimeMin),
        description?.trim() || null,
        releaseDate || null,
        genres?.trim() || null
      ]
    );

    res.status(201).json(r.rows[0]);
  }));

  // Edit an existing movie
  app.put("/api/admin/movies/:id", wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { title, runtimeMin, ageRating, posterUrl, trailerUrl, description, releaseDate, genres } = req.body || {};

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid movie ID." });
    }

    if (!title?.trim() || !(Number(runtimeMin) > 0)) {
      return res.status(400).json({
        error: "Please enter a title and the length in minutes."
      });
    }

    const r = await pool.query(
      `UPDATE movies
       SET title = $1,
           poster_url = $2,
           trailer_url = $3,
           age_rating = $4,
           runtime_min = $5,
           description = $6,
           release_date = $7,
           genres = $8
       WHERE id = $9
       RETURNING *`,
      [
        title.trim(),
        posterUrl?.trim() || null,
        trailerUrl?.trim() || null,
        ageRating?.trim() || null,
        Number(runtimeMin),
        description?.trim() || null,
        releaseDate || null,
        genres?.trim() || null,
        id
      ]
    );

    if (!r.rowCount) {
      return res.status(404).json({ error: "Movie not found." });
    }

    res.json(r.rows[0]);
  }));

  // Delete a movie
  app.delete("/api/admin/movies/:id", wrap(async (req, res) => {
    const id = Number(req.params.id);

    const used = await pool.query(
      `SELECT 1
       FROM bookings b
       JOIN shows sh ON sh.id = b.show_id
       WHERE sh.movie_id = $1
       LIMIT 1`,
      [id]
    );

    if (used.rowCount) {
      return res.status(409).json({
        error: "This movie already has reservations, so it cannot be deleted."
      });
    }

    await pool.query("DELETE FROM shows WHERE movie_id = $1", [id]);
    await pool.query("DELETE FROM movies WHERE id = $1", [id]);

    res.json({ ok: true });
  }));


  // ---------- Rooms and seats ----------
  app.get("/api/admin/rooms", wrap(async (req, res) => {
    const r = await pool.query(
      `SELECT r.id, r.name, r.capacity, th.name AS theater
       FROM rooms r JOIN theaters th ON th.id = r.theater_id ORDER BY th.name, r.name`);
    res.json(r.rows);
  }));

  app.get("/api/admin/rooms/:id/seats", wrap(async (req, res) => {
    const r = await pool.query(
      `SELECT id, row_label, seat_label, is_owner_seat, is_wheelchair
       FROM seats WHERE room_id = $1 ORDER BY row_no, id`, [Number(req.params.id)]);
    res.json(r.rows);
  }));

  // Seats marked "owner seat" cannot be sold to customers or at the counter
  app.put("/api/admin/seats/:id", wrap(async (req, res) => {
    await pool.query("UPDATE seats SET is_owner_seat = $1 WHERE id = $2",
      [Boolean(req.body?.isOwnerSeat), Number(req.params.id)]);
    res.json({ ok: true });
  }));

  // ---------- Showtimes ----------
  app.get("/api/admin/shows", wrap(async (req, res) => {
    const r = await pool.query(
      `SELECT sh.id, sh.movie_id, sh.room_id, sh.base_price, sh.status, ${TIME} AS start_at,
              m.title AS movie, r.name AS room, th.name AS theater
       FROM shows sh
       JOIN movies m ON m.id = sh.movie_id
       JOIN rooms r ON r.id = sh.room_id
       JOIN theaters th ON th.id = r.theater_id
       ORDER BY sh.start_at DESC LIMIT 300`);
    res.json(r.rows);
  }));

  app.post("/api/admin/shows", wrap(async (req, res) => {
    const { movieId, roomId, startAt, basePrice } = req.body || {};
    if (!movieId || !roomId || !startAt || !(Number(basePrice) >= 0))
      return res.status(400).json({ error: "Please choose a movie, a room, a time and a price." });

    const mv = await pool.query("SELECT runtime_min FROM movies WHERE id = $1", [Number(movieId)]);
    if (!mv.rowCount) return res.status(404).json({ error: "Movie not found." });

    // Block overlapping shows in the same room (movie length + cleaning time)
    const clash = await pool.query(
      `SELECT 1 FROM shows s JOIN movies m ON m.id = s.movie_id
       WHERE s.room_id = $1 AND s.status = 'scheduled'
         AND s.start_at < $2::timestamp + ($3::int + ${BUFFER_MIN}) * interval '1 minute'
         AND s.start_at + (m.runtime_min + ${BUFFER_MIN}) * interval '1 minute' > $2::timestamp
       LIMIT 1`,
      [Number(roomId), startAt, mv.rows[0].runtime_min]
    );
    if (clash.rowCount)
      return res.status(409).json({ error: "That room is already busy at that time. Please choose another time or room." });

    const r = await pool.query(
      `INSERT INTO shows (movie_id, room_id, start_at, base_price)
       VALUES ($1, $2, $3::timestamp, $4) RETURNING id`,
      [Number(movieId), Number(roomId), startAt, Number(basePrice)]
    );
    res.status(201).json(r.rows[0]);
  }));

  // New price applies to new bookings only; existing bookings keep their price
  app.put("/api/admin/shows/:id", wrap(async (req, res) => {
    const price = Number(req.body?.basePrice);
    if (!(price >= 0)) return res.status(400).json({ error: "Please enter a valid price." });
    await pool.query("UPDATE shows SET base_price = $1 WHERE id = $2", [price, Number(req.params.id)]);
    res.json({ ok: true });
  }));

  app.delete("/api/admin/shows/:id", wrap(async (req, res) => {
    const id = Number(req.params.id);
    const used = await pool.query("SELECT 1 FROM bookings WHERE show_id = $1 LIMIT 1", [id]);
    if (used.rowCount)
      return res.status(409).json({ error: "This showtime already has reservations, so it cannot be deleted." });
    await pool.query("DELETE FROM shows WHERE id = $1", [id]);
    res.json({ ok: true });
  }));

  // ---------- Reservations ----------
  app.get("/api/admin/reservations", wrap(async (req, res) => {
    const r = await pool.query(
      `SELECT b.id, b.show_id, b.status, b.total_price,
              COALESCE(u.email, b.guest_email) AS customer,
              m.title AS movie, ${TIME} AS start_at,
              (SELECT STRING_AGG(s.row_label || '-' || s.seat_label, ', ' ORDER BY s.row_no, s.id)
                 FROM tickets t JOIN seats s ON s.id = t.seat_id WHERE t.booking_id = b.id) AS seats,
              (SELECT p.status FROM payments p WHERE p.booking_id = b.id ORDER BY p.id DESC LIMIT 1) AS payment_status
       FROM bookings b
       LEFT JOIN users u ON u.id = b.user_id
       JOIN shows sh ON sh.id = b.show_id
       JOIN movies m ON m.id = sh.movie_id
       ORDER BY b.id DESC LIMIT 200`);
    res.json(r.rows);
  }));
};