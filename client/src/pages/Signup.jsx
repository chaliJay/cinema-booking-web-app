import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Header from "./Header.jsx";
import "../css/auth.css";
import API_URL from "../config.js";
import Footer from "./Footer.jsx";

export default function Signup() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [purpose, setPurpose] = useState("signup");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleSignup(e) {
    e.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Signup failed.");
      }

      setPurpose(data.purpose || "signup");
      setOtpStep(true);
      setMessage(data.message || "Verification code sent to your email.");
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

      localStorage.setItem("rioToken", data.token);
      localStorage.setItem("rioUser", JSON.stringify(data.user));
      window.dispatchEvent(new Event("authChanged"));

      navigate("/movies");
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
              <h1>Create Account</h1>
              <p>Join Rio Cinema today!</p>

              <form onSubmit={handleSignup}>
                <label>Full Name</label>
                <input
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  required
                />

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
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />

                <label>Confirm Password</label>
                <input
                  type="password"
                  placeholder="Enter password again"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />

                <button type="submit" disabled={loading}>
                  {loading ? "Sending verification code..." : "Sign Up"}
                </button>
              </form>

              <p className="auth-link">
                Already have an account? <Link to="/login">Login</Link>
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
                  {loading ? "Verifying..." : "Verify Email"}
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
                  Back to Sign Up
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