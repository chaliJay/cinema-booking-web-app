# 🎬 Rio Cinema – Online Cinema Booking System

Rio Cinema is a full-stack cinema booking web application that allows customers to explore movies, view showtimes, select seats, reserve tickets, and make secure online payments.

The platform also provides customer account management, cashier functionality, and administrative features for managing cinema operations.

## ✨ Features

### 🎥 Movie Discovery
- Browse currently available movies.
- View movie posters, descriptions, age ratings, and running times.
- Explore available cinema showtimes.
- View movie and screening information.

### 🎟️ Ticket Booking
- Select available seats using an interactive seating map.
- View booked and restricted seats.
- Choose adult and child ticket types.
- Calculate ticket prices before booking.
- Reserve up to 6 seats for later payment.
- Purchase up to 50 tickets in a single booking.
- Receive booking confirmation.

### 🔐 Authentication and Security
- Customer registration and login.
- Email verification using six-digit OTP codes.
- Secure password hashing with bcrypt.
- JWT-based authentication.
- Role-based access for administrative and cashier functionality.

### 💳 Online Payments
- Secure checkout using Stripe.
- Payment verification through the Stripe API.
- Payment status tracking.
- Booking confirmation after successful payment.
- Payments processed in EUR.

### 📧 Email Notifications
- Email OTP verification.
- Login verification codes.
- Booking confirmation emails.
- Digital ticket information sent to customers.
- Theatre booking inquiry notifications.

### 👤 Customer Account
- View customer profile information.
- Access previous bookings.
- Review booking and payment information.

### 🧑‍💼 Cashier Dashboard
- View cinema sales statistics.
- Review recent transactions.
- Search for bookings.
- Sell tickets at the cinema.
- View seat availability.

### 🌍 Additional Features
- Multilingual interface using i18next.
- Responsive cinema interface.
- About and contact pages.
- Theatre booking inquiries.
- QR code generation support.

## 🛠️ Technology Stack

### Frontend
| Technology | Purpose |
|---|---|
| React 19 | User interface |
| Vite 8 | Development and build tool |
| React Router 7 | Client-side navigation |
| i18next | Internationalization |
| react-i18next | React translation integration |
| Font Awesome | Icons |
| qrcode.react | QR code generation |
| CSS3 | Styling |

### Backend
| Technology | Purpose |
|---|---|
| Node.js | Server runtime |
| Express 5 | REST API |
| PostgreSQL | Database |
| pg | PostgreSQL database connection |
| bcryptjs | Password hashing |
| jsonwebtoken | Authentication |
| Stripe | Online payments |
| Nodemailer | Email notifications |
| dotenv | Environment configuration |
| CORS | Cross-origin resource sharing |

## 📸 Application Screenshots

### 🏠 Home Page
![Rio Cinema Home Page](screenshots/home.png)

### 🎬 Movie Listings
![Movie Listings](screenshots/movie_page.png)

### 🎟️ Seat Selection
![Seat Selection](screenshots/seat_layout.png)

### 💳 Booking and Checkout
![Booking](screenshots/tickets_section.png)
![Checkout](screenshots/summary_page.png)

### 🧑‍💼 Cashier Dashboard
![Cashier Dashboard](screenshots/cashier_dashboard.png)

### ⚙️ Admin Dashboard
![Admin Dashboard](screenshots/admin_dashboard.png)

## 📁 Project Structure

```text
cinema-booking-web-app/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Home.jsx
│   │   │   ├── Movies.jsx
│   │   │   ├── SeatReservation.jsx
│   │   │   ├── ShowSelect.jsx
│   │   │   ├── TicketsSelect.jsx
│   │   │   ├── OrderSummary.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Signup.jsx
│   │   │   ├── Account.jsx
│   │   │   ├── Cashier.jsx
│   │   │   ├── AdminPanel.jsx
│   │   │   ├── Success.jsx
│   │   │   └── Cancel.jsx
│   │   │
│   │   ├── config.js
│   │   ├── i18n.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   │
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── server.js
│   └── package.json
│
├── .github/
│   └── workflows/
│
├── .gitignore
├── eslint.config.js
└── README.md
```

## ⚙️ Installation and Setup

### Prerequisites

Make sure you have installed:

- Node.js and npm.
- PostgreSQL database.
- Stripe account and API secret key.
- Gmail account with an application password for email notifications.

### 1. Clone the Repository

```bash
git clone https://github.com/chaliJay/cinema-booking-web-app.git
```

Navigate into the project:

```bash
cd cinema-booking-web-app
```

### 2. Configure the Backend

Navigate to the server directory:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the `server` directory.

```env
PORT=5000

# PostgreSQL Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=your_database_name

# Authentication
JWT_SECRET=your_secure_random_secret

# Stripe Configuration
STRIPE_SECRET_KEY=your_stripe_secret_key

# Gmail SMTP Configuration
GMAIL_USER=your_email@gmail.com
GMAIL_APP_PASSWORD=your_gmail_app_password

```

Replace the example values with your actual configuration.

**Important:** The backend expects a PostgreSQL database with the required application tables, including users, movies, shows, bookings, seats, tickets, and payments. Ensure your database schema is created and populated before starting the application.

Never commit your `.env` file or expose your API keys publicly.

### 3. Start the Backend Server

From the `server` directory, run:

```bash
npm start
```

The backend will run at:

```text
http://localhost:5000
```

You can check the server using:

```text
http://localhost:5000/
```

Expected response:

```text
Rio Cinema Payment Server is running!
```

### 4. Configure the Frontend

Open a new terminal and navigate to the client directory:

```bash
cd client
```

Install frontend dependencies:

```bash
npm install
```

Open:

```text
client/src/config.js
```

For local development, configure the API URL:

```javascript
const API_URL = "http://localhost:5000";

export default API_URL;
```

The repository currently contains the deployed backend URL by default. Change it when running the application locally.

### 5. Start the Frontend

Run:

```bash
npm run dev
```

Vite will provide a local development URL, normally:

```text
http://localhost:5173
```

Open that address in your browser to access Rio Cinema.

## 🚀 Available Scripts

### Frontend

Run these commands inside `client/`.

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Build production files |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm start` | Serve the production build on port 8080 |

### Backend

Run these commands inside `server/`.

| Command | Description |
|---|---|
| `npm install` | Install backend dependencies |
| `npm start` | Start the Express server |

## 🔌 API Overview

The backend exposes REST API endpoints for the cinema booking system.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Server health check |
| GET | `/api/cities` | Retrieve available cities |
| GET | `/api/movies` | Retrieve movies |
| GET | `/api/movies/:id` | Retrieve movie details |
| GET | `/api/movies/:movieId/shows` | Retrieve movie showtimes |
| POST | `/api/auth/signup` | Register customer |
| POST | `/api/auth/login` | Authenticate customer |
| POST | `/api/auth/verify-otp` | Verify email OTP |
| POST | `/api/auth/resend-otp` | Resend verification code |
| GET | `/api/auth/me` | Retrieve authenticated user |
| GET | `/api/account/bookings` | Retrieve customer bookings |
| GET | `/api/shows/:showId/booked-seats` | Retrieve booked seats |
| GET | `/api/shows/:showId/restricted-seats` | Retrieve restricted seats |
| POST | `/api/bookings/quote` | Calculate booking price |
| POST | `/api/bookings` | Create booking |
| POST | `/api/create-checkout-session` | Create Stripe checkout |
| GET | `/api/verify-session` | Verify Stripe payment |
| GET | `/api/cashier/stats` | Retrieve cashier statistics |
| GET | `/api/cashier/transactions` | Retrieve transactions |
| POST | `/api/cashier/sell` | Sell tickets through cashier |

The application also includes additional cashier and administrative endpoints.

## 💳 Payment Integration

Rio Cinema uses Stripe Checkout to process online ticket payments.

The payment workflow:

1. Customer selects a movie and showtime.
2. Customer selects available seats.
3. The backend creates a booking in PostgreSQL.
4. The backend creates a Stripe Checkout session.
5. Customer completes payment through Stripe.
6. The application verifies the payment with Stripe.
7. Booking payment status is updated.
8. The customer receives a confirmation email containing ticket information.

## 🔒 Security

The application implements several security measures:

- Password hashing using bcryptjs.
- JWT authentication.
- Email OTP verification.
- Server-side payment verification.
- Parameterized PostgreSQL queries.
- CORS configuration.
- Booking and payment validation.
- Restricted access to cashier and administrative endpoints.

## 🌐 Deployment

The application is configured with separate frontend and backend services.

- Frontend: React application built using Vite.
- Backend: Node.js and Express REST API.
- Database: PostgreSQL.
- Payments: Stripe.
- Email: Gmail SMTP.

The repository currently references deployed services hosted on the Rahti platform.

For production deployment, configure the frontend API URL, backend CORS allowed origins, database credentials, Stripe credentials, and email credentials appropriately.

## 🎬 Rio Cinema

**Enjoy the movie. We'll take care of the experience!**

Live : [https://cinema-booking-web-app-client-rio-cinema-web-app.2.rahtiapp.fi](https://cinema-booking-web-app-client-rio-cinema-web-app.2.rahtiapp.fi/)
