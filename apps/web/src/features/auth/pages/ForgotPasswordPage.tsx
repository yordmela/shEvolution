
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import styles from "./ForgotPasswordPage.module.css";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const { resetPassword, isLoading } = useAuth();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    try {
      await resetPassword(email.trim().toLowerCase());

      setMessage(
        "If an account exists for this email, you will receive instructions to reset your password."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process your request. Please try again."
      );
    }
  };

  return (
    <AuthLayout>
      <div className={styles.forgotPassword}>
        <div className={styles.heading}>
          <span className={styles.welcome}>ACCOUNT RECOVERY</span>

          <h2>Forgot your password?</h2>

          <p>
            Enter the email address associated with your account and we'll help
            you reset your password.
          </p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          {error && (
            <div className={styles.errorMessage} role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className={styles.infoMessage} role="status">
              {message}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="email">Email address</label>

            <input
              id="email"
              type="email"
              placeholder="Enter your registered email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading ? "Sending..." : "Send reset link"}
          </button>
        </form>

        <div className={styles.loginPrompt}>
          <Link to="/login">Back to sign in</Link>
        </div>

        <p className={styles.securityNote}>
          Your account security matters. Never share your password or password
          reset link with anyone.
        </p>
      </div>
    </AuthLayout>
  );
}
