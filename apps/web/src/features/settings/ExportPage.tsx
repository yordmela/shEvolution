import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { getMyProfile } from "./services/profile.service";
import styles from "./ExportPage.module.css";

const exportCategory = {
  id: "profile",
  icon: "♙",
  title: "Profile & preferences",
  description: "Your profile details, language, and account preferences.",
};

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8787"
).replace(/\/$/, "");

export function ExportPage() {
  const [consent, setConsent] = useState(false);
  const [requireConsent, setRequireConsent] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const profile = await getMyProfile();

        if (active) {
          setRequireConsent(profile.require_export_consent);
        }
      } catch (err) {
        console.error("Could not load export preferences:", err);
        if (active) {
          setError("Could not load your export preferences. Please try again.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadSettings();

    return () => {
      active = false;
    };
  }, []);

  async function handleExport() {
    try {
      setIsExporting(true);
      setError("");
      setMessage("");

      if (requireConsent && !consent) {
        setError("Please confirm your consent before exporting.");
        return;
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.access_token) {
        throw new Error("Please sign in before requesting your export.");
      }

      const response = await fetch(`${API_URL}/api/privacy/export`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          categories: ["profile"],
          confirmed: consent,
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || "Your export could not be prepared.");
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = "biruh-enat-data-export.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);

      setMessage("Your profile export has been downloaded successfully.");
    } catch (err) {
      console.error("Export failed:", err);
      setError(
        err instanceof Error ? err.message : "Export failed. Please try again.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <main className={styles.page}>
      <Link to="/settings" className={styles.backLink}>
        <span aria-hidden="true">←</span> Back to Data &amp; Privacy
      </Link>

      <header className={styles.header}>
        <div className={styles.eyebrow}>YOUR DATA</div>
        <h1>Export my data</h1>
        <p>
          Your information belongs to you. Choose the available information for
          your personal data export.
        </p>
      </header>

      <section className={styles.infoBanner}>
        <span className={styles.infoIcon} aria-hidden="true">
          ⓘ
        </span>
        <div>
          <h2>Your information, your choice</h2>
          <p>
            Your profile and privacy preferences are currently available for
            export.
          </p>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>Available data</h2>
            <p>1 category available</p>
          </div>
        </div>

        <div className={styles.categoryList}>
          <label className={`${styles.category} ${styles.categorySelected}`}>
            <span className={styles.categoryIcon} aria-hidden="true">
              {exportCategory.icon}
            </span>
            <span className={styles.categoryText}>
              <strong>{exportCategory.title}</strong>
              <span>{exportCategory.description}</span>
            </span>
            <input
              type="checkbox"
              checked
              readOnly
              aria-label="Include profile data"
            />
          </label>
        </div>
      </section>

      <section className={styles.notice}>
        <strong>Other categories are not available yet</strong>
        <p>
          Evidence vault records, trusted contacts, and assistant chat history
          are not included in this export. They will become available when their
          secure export integrations are implemented.
        </p>
      </section>

      {requireConsent && (
        <section className={styles.consentCard}>
          <label className={styles.consentLabel}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              disabled={isLoading || isExporting}
            />
            <span>
              I confirm that I want to request an export of my selected
              information and understand that it may contain sensitive personal
              data.
            </span>
          </label>
        </section>
      )}

      {isLoading && <p role="status">Loading your privacy preferences...</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      <button
        type="button"
        className={styles.exportButton}
        onClick={() => void handleExport()}
        disabled={isLoading || isExporting || (requireConsent && !consent)}
      >
        {isExporting ? "Preparing your export..." : "Download my data export"}
        <span aria-hidden="true">→</span>
      </button>

      <p className={styles.footerNote}>
        Your export is generated in response to your authenticated request.
      </p>
    </main>
  );
}
