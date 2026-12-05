import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/hooks/useAuth";
import styles from "./AccountSettingsSection.module.css";

export function AccountSettingsSection() {
  const { user, updatePassword, logout } = useAuth();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    try {
      setIsSaving(true);
      await updatePassword(password);
      setPassword("");
      setConfirmPassword("");
      setMessage("Your password was updated successfully.");
    } catch (err) {
      console.error("Password update failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not update your password. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogout() {
    setError("");
    setMessage("");

    try {
      setIsLoggingOut(true);
      await logout();
    } catch (err) {
      console.error("Sign-out failed:", err);
      setError("Could not sign out. Please try again.");
      setIsLoggingOut(false);
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.heading}>
        <span className={styles.icon}>♙</span>
        <div>
          <h2>Account information</h2>
          <p>Manage your account details and security.</p>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.accountRow}>
          <span className={styles.label}>Display name</span>
          <strong>{user?.fullName || "Not provided"}</strong>
        </div>

        <div className={styles.divider} />

        <div className={styles.accountRow}>
          <span className={styles.label}>Email address</span>
          <strong>{user?.email || "Not available"}</strong>
        </div>

        <div className={styles.divider} />

        <div className={styles.accountRow}>
          <span className={styles.label}>Account ID</span>
          <span className={styles.accountId}>
            {user?.id || "Not available"}
          </span>
        </div>
      </div>

      <div className={styles.card}>
        <h3>Change password</h3>
        <p>Choose a new password for your account.</p>

        <form onSubmit={handlePasswordChange} className={styles.form}>
          <label>
            New password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter a new password"
              autoComplete="new-password"
              minLength={8}
              required
              disabled={isSaving}
            />
          </label>

          <label>
            Confirm new password
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Enter the password again"
              autoComplete="new-password"
              minLength={8}
              required
              disabled={isSaving}
            />
          </label>

          <button type="submit" disabled={isSaving || !user}>
            {isSaving ? "Updating..." : "Update password"}
          </button>
        </form>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className={styles.success} role="status">
          {message}
        </p>
      )}

      <div className={styles.signOutCard}>
        <div>
          <h3>Sign out</h3>
          <p>Sign out of your Biruh-Enat account.</p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut || !user}
        >
          {isLoggingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </section>
  );
}
