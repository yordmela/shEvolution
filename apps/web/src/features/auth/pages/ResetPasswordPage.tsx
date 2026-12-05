
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../hooks/useAuth";
import styles from "./ResetPasswordPage.module.css";

export function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const { updatePassword, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Your password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    try {
      await updatePassword(password);

      setMessage("Your password has been updated successfully.");

      setTimeout(() => {
        navigate("/login");
      }, 2000);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update your password. Please try again."
      );
    }
  };

  return (
    <AuthLayout>
      <div className={styles.resetPassword}>
        <div className={styles.heading}>
          <span className={styles.welcome}>NEW PASSWORD</span>
          <h2>Reset your password</h2>
          <p>
            Create a new password for your shEvolution account. Choose a
            password that is difficult for others to guess.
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
            <label htmlFor="password">New password</label>

            <div className={styles.passwordInput}>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your new password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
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

            <span className={styles.helperText}>
              Use at least 8 characters.
            </span>
          </div>

          <div className={styles.field}>
            <label htmlFor="confirmPassword">Confirm new password</label>

            <input
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your new password again"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading ? "Updating password..." : "Update password"}
          </button>
        </form>

        <div className={styles.loginPrompt}>
          <Link to="/login">Back to sign in</Link>
        </div>

        <p className={styles.securityNote}>
          Keep your new password private. Never share it with anyone.
        </p>
      </div>
    </AuthLayout>
  );
}
