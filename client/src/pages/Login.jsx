
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Header from "./Header.jsx";
import "../css/auth.css";
import API_URL from "../config.js";
import Footer from "./Footer.jsx";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [purpose, setPurpose] = useState("login");
  const [otpStep, setOtpStep] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  function completeLogin(user, token) {
    localStorage.setItem("rioToken", token);
    localStorage.setItem("rioUser", JSON.stringify(user));
    window.dispatchEvent(new Event("authChanged"));

    if (user?.role === "admin") {
      navigate("/adminpanel");
    } else if (user?.role === "cashier") {
      navigate("/cashier");
    } else {
      navigate("/movies");
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Login failed.");
      }

      // Cashier/admin login without OTP
      if (data.token && data.user) {
        completeLogin(data.user, data.token);
        return;
      }

      // Regular users must verify OTP
      if (data.requiresOtp) {
        setPurpose(data.purpose || "login");
        setOtpStep(true);
        setMessage(data.message || "Verification code sent to your email.");
      } else {
        throw new Error("Unexpected login response. Please try again.");
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, purpose })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Verification failed.");
      }

      completeLogin(data.user, data.token);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setMessage("");
    setResending(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not resend the code.");
      }

      setMessage(data.message || "A new code has been sent.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <>
      <Header />

      <div className="auth-page">
        <div className="auth-card">
          {!otpStep ? (
            <>
              <h1>Welcome Back!</h1>
              <p>Login to your Rio Cinema account</p>

              <form onSubmit={handleLogin}>
                <label>Email Address</label>
                <input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <label>Password</label>
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button type="submit" disabled={loading}>
                  {loading ? "Logging in..." : "Login"}
                </button>
              </form>

              <p className="auth-link">
                Don't have an account? <Link to="/signup">Sign Up</Link>
              </p>

              <p className="auth-link">
                <Link to="/movies">Continue as Guest</Link>
              </p>
            </>
          ) : (
            <>
              <h1>Verify Your Email</h1>
              <p>We sent a six-digit verification code to:</p>
              <p><strong>{email}</strong></p>

              <form onSubmit={handleVerifyOtp}>
                <label>Verification Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  maxLength={6}
                  required
                />

                <button type="submit" disabled={loading || otp.length !== 6}>
                  {loading ? "Verifying..." : "Verify and Login"}
                </button>
              </form>

              <p className="auth-link">
                Didn't receive the code?{" "}
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending}
                >
                  {resending ? "Sending..." : "Resend Code"}
                </button>
              </p>

              <p className="auth-link">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(false);
                    setOtp("");
                    setMessage("");
                  }}
                >
                  Back to Login
                </button>
              </p>
            </>
          )}

          {message && (
            <p className="auth-message" role="alert">
              {message}
            </p>
          )}
        </div>
      </div>

      <Footer />
    </>
  );
}
