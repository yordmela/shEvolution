
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { WebRoutes } from "@biruh-enat/shared";
import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import styles from "./LoginPage.module.css";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const { login, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      });

      navigate(WebRoutes.home);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message.toLowerCase() : "";

      if (errorMessage.includes("invalid login credentials")) {
        setError("Incorrect email or password. Please try again.");
      } else if (errorMessage.includes("email not confirmed")) {
        setError(
          "Please confirm your email address before signing in.",
        );
      } else if (
        errorMessage.includes("rate limit") ||
        errorMessage.includes("too many requests")
      ) {
        setError(
          "Too many login attempts. Please wait a moment and try again.",
        );
      } else if (
        errorMessage.includes("network") ||
        errorMessage.includes("fetch")
      ) {
        setError(
          "Unable to connect. Please check your internet connection and try again.",
        );
      } else {
        setError("Unable to sign in. Please try again.");
      }
    }
  };

  return (
    <AuthLayout>
      <div className={styles.login}>
        <div className={styles.heading}>
          <span className={styles.welcome}>WELCOME BACK</span>

          <h2>Sign in to shEvolution</h2>

          <p>
            Continue to your account and access your digital safety support.
          </p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          {error && (
            <div className={styles.errorMessage} role="alert">
              {error}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="email">Email address</label>

            <input
              id="email"
              type="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className={styles.field}>
            <div className={styles.passwordLabel}>
              <label htmlFor="password">Password</label>

              <Link to="/forgot-password" className={styles.forgotLink}>
                Forgot password?
              </Link>
            </div>

            <div className={styles.passwordInput}>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className={styles.showPassword}
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className={styles.registerPrompt}>
          <span>Don't have an account?</span>
          <Link to="/register">Create an account</Link>
        </div>

        <p className={styles.securityNote}>
          Your safety and privacy matter. Your account information should always
          remain protected.
        </p>
      </div>
    </AuthLayout>
  );
}
