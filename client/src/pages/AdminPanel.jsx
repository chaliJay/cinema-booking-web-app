import { useState, useEffect, useCallback } from "react";
import "../css/adminPanel.css";
import API_URL from "../config.js";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

const API = API_URL;

async function call(path, method = "GET", body) {
  const token = localStorage.getItem("rioToken");
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || "Something went wrong. Please try again.");
  return data;
}

// ---------- helpers ----------
const money = (n) => `€${Number(n || 0).toFixed(2)}`;
const fmt = (d) => new Date(d).toLocaleString("fi-FI", { dateStyle: "short", timeStyle: "short" });

const Btn = ({ kind = "primary", ...p }) => <button {...p} className={`ap-btn ap-${kind}`} />;
const Field = ({ label, children }) => (
  <label className="ap-field"><span className="ap-label">{label}</span>{children}</label>
);
const Card = ({ children }) => <div className="ap-card">{children}</div>;
const Empty = ({ text }) => <p className="ap-empty">{text}</p>;

// ---------- main ----------
export default function AdminPanel() {
  const [tab, setTab] = useState("dashboard");
  const [data, setData] = useState({ movies: [], rooms: [], shows: [], bookings: [], inquiries: [], stats: null });
  const [error, setError] = useState("");
  const { t } = useTranslation()

  const reload = useCallback(async () => {
    try {
      const [movies, rooms, shows, bookings, stats, inquiries] = await Promise.all([
        call("/movies"),
        call("/admin/rooms"),
        call("/admin/shows"),
        call("/admin/reservations"),
        call("/admin/dashboard"),
        call("/admin/theatre-inquiries"),
      ]);
      setData({ movies, rooms, shows, bookings, stats, inquiries });
      setError("");
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const act = async (fn, onError = alert) => {
    try { await fn(); await reload(); return true; }
    catch (e) { onError(e.message); return false; }
  };

  const logout = () => {
    localStorage.removeItem("rioToken");
    localStorage.removeItem("rioUser");
    window.dispatchEvent(new Event("authChanged"));
    window.location.href = "/movies";
};

  const tabs = [
    ["dashboard", "Dashboard"], ["movies", "Movies"], ["rooms", "Rooms & Seats"],
    ["shows", "Showtimes"], ["bookings", "Reservations"],
    ["inquiries", "Theatre Inquiries"],
  ];

  return (
    <div className="ap-root">
      <div className="ap-nav">
        <Link to="/" className="ap-brand-link" aria-label="Rio Cinema home">
          <span className="ap-brand-mark">R</span>
          <span className="ap-brand-copy">
            <strong>RIO CINEMA</strong>
            <small>ADMIN CONSOLE</small>
          </span>
        </Link>
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`ap-nav-btn ${tab === id ? "ap-active" : ""}`}>
            {label}
          </button>
        ))}
        <button className="ap-nav-btn" onClick={logout}>Log out</button>
      </div>

      <div className="ap-main">
        {error && <p className="ap-error">{error} (Please log in as the owner and try again.)</p>}
        {tab === "dashboard" && <Dashboard stats={data.stats} />}
        {tab === "movies" && <Movies movies={data.movies} act={act} />}
        {tab === "rooms" && <Rooms rooms={data.rooms} act={act} />}
        {tab === "shows" && <Shows {...data} act={act} />}
        {tab === "bookings" && <Bookings shows={data.shows} bookings={data.bookings} />}
        {tab === "inquiries" && <TheatreInquiries inquiries={data.inquiries} act={act} />}
      </div>
    </div>
  );
}

// ---------- Dashboard ----------
function Dashboard({ stats }) {
  if (!stats) return <Empty text="Loading…" />;
  return (
    <div className="ap-stack">
      <h2 className="ap-title">Dashboard</h2>
      <div className="ap-grid ap-grid-4">
        <Card><p className="ap-stat-label">Money earned today</p><p className="ap-stat-num">{money(stats.revenue_today)}</p></Card>
        <Card><p className="ap-stat-label">Last 7 days</p><p className="ap-stat-num">{money(stats.revenue_week)}</p></Card>
        <Card><p className="ap-stat-label">All time</p><p className="ap-stat-num">{money(stats.revenue_total)}</p></Card>
        <Card><p className="ap-stat-label">Tickets sold</p><p className="ap-stat-num">{stats.tickets_total}</p></Card>
      </div>

      <Card>
        <h3 className="ap-subtitle">How full are the next showtimes?</h3>
        {stats.shows.length === 0 && <Empty text="No upcoming showtimes." />}
        {stats.shows.map((s) => {
          const pct = s.total ? Math.round((s.sold / s.total) * 100) : 0;
          return (
            <div key={s.id}>
              <div className="ap-between">
                <span>{s.title} – {s.theater}, {s.room} – {fmt(s.start_at)}</span>
                <b>{s.sold}/{s.total} seats ({pct}%)</b>
              </div>
              <div className="ap-bar"><div className="ap-bar-fill" style={{ width: `${pct}%` }} /></div>
            </div>
          );
        })}
      </Card>

      <Card>
        <h3 className="ap-subtitle">Most popular movies</h3>
        {stats.top_movies.length === 0 && <Empty text="No tickets sold yet." />}
        {stats.top_movies.map((m) => (
          <div key={m.title} className="ap-row">
            <b>{m.title}</b><span>{m.tickets} tickets – {money(m.revenue)}</span>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ---------- Movies ----------

// ---------- Movies ----------
function Movies({ movies, act }) {
  const emptyForm = {
    title: "",
    runtimeMin: 100,
    ageRating: "",
    posterUrl: "",
    trailerUrl: "",
    description: "",
    releaseDate: "",
    genres: "",
  };

  const [f, setF] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => {
    setF((previous) => ({
      ...previous,
      [key]: e.target.value,
    }));
  };

  // Reset form
  const reset = () => {
    setF(emptyForm);
    setEditingId(null);
  };

  // Edit movie
  const edit = (movie) => {
    setEditingId(movie.id);

    setF({
      title: movie.title || "",
      runtimeMin: movie.runtime_min || 100,
      ageRating: movie.age_rating || "",
      posterUrl: movie.poster_url || "",
      trailerUrl: movie.trailer_url || "",
      description: movie.description || "",
      releaseDate: movie.release_date?.slice(0, 10) || "",
      genres: movie.genres || "",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // YouTube trailer preview
  const getTrailerEmbed = (url) => {
    if (!url) return "";

    try {
      const parsed = new URL(url);
      let videoId = "";

      if (parsed.hostname === "youtu.be" || parsed.hostname.endsWith(".youtu.be")) {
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

  // Add or update movie
  const save = async () => {
    if (!f.title.trim()) {
      return alert("Please enter the movie title.");
    }

    if (!(Number(f.runtimeMin) > 0)) {
      return alert("Please enter a valid movie runtime.");
    }

    setSaving(true);

    const payload = {
      title: f.title.trim(),
      runtimeMin: Number(f.runtimeMin),
      ageRating: f.ageRating.trim(),
      posterUrl: f.posterUrl.trim(),
      trailerUrl: f.trailerUrl.trim(),
      description: f.description.trim(),
      releaseDate: f.releaseDate,
      genres: f.genres.trim(),
    };

    const ok = await act(
      () =>
        call(
          editingId
            ? `/admin/movies/${editingId}`
            : "/admin/movies",
          editingId ? "PUT" : "POST",
          payload
        )
    );

    setSaving(false);

    if (ok) {
      reset();
    }
  };

  // Delete movie
  const remove = (movie) => {
    if (
      confirm(
        `Delete "${movie.title}"? Its showtimes will be removed too.`
      )
    ) {
      act(() => call(`/admin/movies/${movie.id}`, "DELETE"));
    }
  };

  const trailerEmbed = getTrailerEmbed(f.trailerUrl);

  return (
    <div className="ap-stack">

      <h2 className="ap-title">Movies</h2>

      {/* Add / Edit Movie Form */}
      <Card>

        <h3 className="ap-subtitle">
          {editingId ? "Edit Movie" : "Add New Movie"}
        </h3>

        <div className="ap-grid ap-grid-2">

          <Field label="Movie title">
            <input
              className="ap-input"
              value={f.title}
              onChange={set("title")}
              placeholder="Enter movie title"
            />
          </Field>

          <Field label="Length (minutes)">
            <input
              type="number"
              min="1"
              className="ap-input"
              value={f.runtimeMin}
              onChange={set("runtimeMin")}
            />
          </Field>

          <Field label="Age rating (e.g. K12)">
            <input
              className="ap-input"
              value={f.ageRating}
              onChange={set("ageRating")}
              placeholder="e.g. K12"
            />
          </Field>

          <Field label="Poster image URL">
            <input
              type="url"
              className="ap-input"
              value={f.posterUrl}
              onChange={set("posterUrl")}
              placeholder="https://example.com/poster.jpg"
            />
          </Field>

          <Field label="YouTube trailer URL">
            <input
              type="url"
              className="ap-input"
              value={f.trailerUrl}
              onChange={set("trailerUrl")}
              placeholder="https://www.youtube.com/watch?v=..."
            />
          </Field>

          <Field label="Release date">
        <input type="date" className="ap-input" value={f.releaseDate} onChange={set("releaseDate")} />
      </Field>

      <Field label="Genres">
        <input className="ap-input" value={f.genres} onChange={set("genres")} placeholder="Action, Adventure" />
      </Field>

      <div style={{ gridColumn: "1 / -1" }}>
        <Field label="Description">
          <textarea className="ap-input" rows={5} value={f.description} onChange={set("description")} />
        </Field>
        {f.description && (
          <Btn type="button" kind="danger" onClick={() => setF((p) => ({ ...p, description: "" }))}>
            Delete description
          </Btn>
        )}
      </div>

        </div>

        {/* Poster preview */}
        {f.posterUrl && (
          <div className="ap-mt">
            <p className="ap-label">Poster Preview</p>

            <img
              src={f.posterUrl}
              alt="Movie poster preview"
              className="ap-movie-poster-preview"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              onLoad={(e) => {
                e.currentTarget.style.display = "block";
              }}
            />
          </div>
        )}

        {/* Trailer preview */}
        {trailerEmbed && (
          <div className="ap-mt">
            <p className="ap-label">Trailer Preview</p>

            <iframe
              className="ap-trailer-preview"
              src={trailerEmbed}
              title="Movie trailer preview"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}

        <div className="ap-mt ap-wrap">

          <Btn onClick={save} disabled={saving}>
            {saving
              ? "Saving..."
              : editingId
                ? "Save Changes"
                : "+ Add Movie"}
          </Btn>

          {editingId && (
            <Btn kind="secondary" onClick={reset}>
              Cancel Edit
            </Btn>
          )}

        </div>

      </Card>

      {/* Existing Movies */}
      <Card>

        <h3 className="ap-subtitle">Existing Movies</h3>

        {movies.length === 0 && (
          <Empty text="No movies yet. Add your first one above." />
        )}

        {movies.map((movie) => (
          <div key={movie.id} className="ap-movie-item">

            <div className="ap-movie-info">

              {movie.poster_url ? (
                <img
                  src={movie.poster_url}
                  alt={movie.title}
                  className="ap-movie-poster"
                />
              ) : (
                <div className="ap-movie-no-poster">
                  No Poster
                </div>
              )}

              <div className="ap-movie-details">

                <b>{movie.title}</b>

                <span>
                  {movie.runtime_min} minutes
                  {movie.age_rating && ` – ${movie.age_rating}`}
                </span>

                {movie.trailer_url && (
                  <a
                    href={movie.trailer_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Watch Trailer
                  </a>
                )}

              </div>

            </div>

            <div className="ap-wrap ap-movie-actions">

              <Btn
                kind="secondary"
                onClick={() => edit(movie)}
              >
                Edit
              </Btn>

              <Btn
                kind="danger"
                onClick={() => remove(movie)}
              >
                Delete
              </Btn>

            </div>

          </div>
        ))}

      </Card>

    </div>
  );
}


// ---------- Rooms & Seats ----------
function Rooms({ rooms, act }) {
  const [openId, setOpenId] = useState(null);
  const [seats, setSeats] = useState([]);

  const open = async (id) => {
    setOpenId(id);
    try { setSeats(await call(`/admin/rooms/${id}/seats`)); } catch (e) { alert(e.message); }
  };
  const toggle = (s) =>
    act(async () => {
      await call(`/admin/seats/${s.id}`, "PUT", { isOwnerSeat: !s.is_owner_seat });
      setSeats((all) => all.map((x) => (x.id === s.id ? { ...x, is_owner_seat: !x.is_owner_seat } : x)));
    });

  const rows = [];
  seats.forEach((s) => {
    let r = rows.find((x) => x.label === s.row_label);
    if (!r) { r = { label: s.row_label, seats: [] }; rows.push(r); }
    r.seats.push(s);
  });

  return (
    <div className="ap-stack">
      <h2 className="ap-title">Rooms & Seats</h2>
      <Card>
        <div className="ap-wrap">
          {rooms.map((r) => (
            <Btn key={r.id} kind={r.id === openId ? "primary" : "secondary"} onClick={() => open(r.id)}>
              {r.theater} – {r.name} ({r.capacity})
            </Btn>
          ))}
        </div>
        {!openId && <Empty text="Choose a room to see its seats." />}
        {openId && (
          <>
            <p className="ap-muted">
              Green seats can be sold. Tap a seat to keep it for yourself (grey) – customers and the counter cannot sell it.
              Tap again to sell it. ♿ = wheelchair place.
            </p>
            <div className="ap-screen">Screen</div>
            <div className="ap-seats">
              {rows.map((row) => (
                <div key={row.label} className="ap-seatrow">
                  <span className="ap-muted" style={{ width: 28, alignSelf: "center" }}>{row.label}</span>
                  {row.seats.map((s) => (
                    <button key={s.id} onClick={() => toggle(s)} className={`ap-seat ${s.is_owner_seat ? "ap-off" : ""}`}>
                      {s.seat_label}{s.is_wheelchair ? "♿" : ""}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

// ---------- Showtimes ----------
function Shows({ movies, rooms, shows, act }) {
  const [movieId, setMovieId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [price, setPrice] = useState(12);
  const [error, setError] = useState("");

  const add = async () => {
    setError("");
    if (!movieId || !roomId || !startAt) return setError("Please choose a movie, a room and a time.");
    const ok = await act(() => call("/admin/shows", "POST", { movieId, roomId, startAt, basePrice: price }), setError);
    if (ok) setStartAt("");
  };
  const changePrice = (s) => {
    const p = prompt("New ticket price (€)", s.base_price);
    if (p !== null) act(() => call(`/admin/shows/${s.id}`, "PUT", { basePrice: Number(p) }));
  };
  const remove = (s) => {
    if (confirm("Delete this showtime?")) act(() => call(`/admin/shows/${s.id}`, "DELETE"));
  };

  return (
    <div className="ap-stack">
      <h2 className="ap-title">Showtimes</h2>
      <Card>
        <div className="ap-grid ap-grid-2">
          <Field label="Movie">
            <select className="ap-input" value={movieId} onChange={(e) => setMovieId(e.target.value)}>
              <option value="">Choose a movie…</option>
              {movies.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </Field>
          <Field label="Room">
            <select className="ap-input" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
              <option value="">Choose a room…</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.theater} – {r.name}</option>)}
            </select>
          </Field>
          <Field label="Date and time">
            <input type="datetime-local" className="ap-input" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
          </Field>
          <Field label="Ticket price (€)">
            <input type="number" min="0" step="0.5" className="ap-input" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
        </div>
        {error && <p className="ap-error">{error}</p>}
        <div className="ap-mt"><Btn onClick={add}>+ Add showtime</Btn></div>
      </Card>

      <Card>
        {shows.length === 0 && <Empty text="No showtimes yet. Add your first one above." />}
        {shows.map((s) => (
          <div key={s.id} className="ap-row">
            <span><b>{s.movie}</b> – {s.theater}, {s.room} – {fmt(s.start_at)} – {money(s.base_price)}</span>
            <span className="ap-wrap" style={{ margin: 0 }}>
              <Btn kind="secondary" onClick={() => changePrice(s)}>Change price</Btn>
              <Btn kind="danger" onClick={() => remove(s)}>Delete</Btn>
            </span>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ---------- Reservations ----------
function Bookings({ shows, bookings }) {
  const [showId, setShowId] = useState("all");
  const list = showId === "all" ? bookings : bookings.filter((b) => String(b.show_id) === showId);

  return (
    <div className="ap-stack">
      <h2 className="ap-title">Reservations</h2>
      <Card>
        <Field label="Show reservations for">
          <select className="ap-input" value={showId} onChange={(e) => setShowId(e.target.value)}>
            <option value="all">All showtimes</option>
            {shows.map((s) => <option key={s.id} value={s.id}>{s.movie}  {fmt(s.start_at)} – {s.room}</option>)}
          </select>
        </Field>
      </Card>
      <Card>
        {list.length === 0 && <Empty text="No reservations yet." />}
        {list.map((b) => (
          <div key={b.id} className="ap-row">
            <div>
              <p><b>#{b.id} {b.customer}</b> – {b.movie} – {fmt(b.start_at)}</p>
              <p className="ap-muted">
                Seats (row-seat): {b.seats || "–"} – Total: {money(b.total_price)} – Booking: {b.status} – Payment: {b.payment_status || "not paid"}
              </p>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ---------- Theatre booking inquiries ----------
function TheatreInquiries({ inquiries, act }) {
  const statusLabels = {
    pending: "Pending",
    contacted: "Contacted",
    confirmed: "Confirmed",
    rejected: "Rejected",
  };

  const formatPreferredDate = (value) => {
    if (!value) return "—";
    const dateOnly = String(value).slice(0, 10);
    const date = new Date(`${dateOnly}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? dateOnly
      : date.toLocaleDateString("fi-FI", { dateStyle: "long" });
  };

  const updateStatus = (inquiry, status) => {
    if (status === inquiry.status) return;
    act(() => call(`/admin/theatre-inquiries/${inquiry.id}/status`, "PUT", { status }));
  };

  return (
    <div className="ap-stack">
      <div className="ap-between">
        <h2 className="ap-title">Theatre Inquiries</h2>
        <span className="ap-muted">{inquiries.length} total</span>
      </div>

      {inquiries.length === 0 && (
        <Card><Empty text="No theatre booking inquiries have been submitted yet." /></Card>
      )}

      {inquiries.map((inquiry) => (
        <Card key={inquiry.id}>
          <div className="ap-stack">
            <div className="ap-between">
              <div>
                <h3 className="ap-subtitle">Inquiry #{inquiry.id} – {inquiry.full_name}</h3>
                <p className="ap-muted">{inquiry.event_type}</p>
              </div>
              <Field label="Inquiry status">
                <select
                  className="ap-input"
                  value={inquiry.status || "pending"}
                  onChange={(event) => updateStatus(inquiry, event.target.value)}
                >
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="ap-grid ap-grid-2">
              <p><b>Email:</b> <a href={`mailto:${inquiry.email}`}>{inquiry.email}</a></p>
              <p><b>Phone:</b> <a href={`tel:${inquiry.phone}`}>{inquiry.phone}</a></p>
              <p><b>Preferred date:</b> {formatPreferredDate(inquiry.preferred_date)}</p>
              <p><b>Number of guests:</b> {inquiry.guest_count}</p>
            </div>

            <div>
              <p className="ap-label">Customer message</p>
              <p className="ap-muted" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {inquiry.message}
              </p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

