import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/hooks/useAuth";
import {
  getMyProfile,
  updateMyRetentionHours,
  updateMyAutoDeleteEnabled,
  updateMyExportConsent,
} from "./services/profile.service";
import { AccountSettingsSection } from "./AccountSettingsSection";
import styles from "./Settings.module.css";

export function SettingsPage() {
  const { user } = useAuth();

  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSavingRetention, setIsSavingRetention] = useState(false);
  const [isSavingAutoDelete, setIsSavingAutoDelete] = useState(false);
  const [isSavingConsent, setIsSavingConsent] = useState(false);

  const [profileError, setProfileError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const [consentError, setConsentError] = useState("");
  const [consentMessage, setConsentMessage] = useState("");

  const [requireConsent, setRequireConsent] = useState(true);
  const [autoDelete, setAutoDelete] = useState(true);
  const [retention, setRetention] = useState(24);

  const retentionOptions = [24, 48, 72, 168];

  // Load the signed-in user's saved profile.
  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!user) {
        setProfileError("Please sign in to access your privacy settings.");
        setIsLoadingProfile(false);
        return;
      }

      try {
        setIsLoadingProfile(true);
        setProfileError("");
        setConsentError("");
        setSaveMessage("");
        setConsentMessage("");

        const profile = await getMyProfile();

        if (active) {
          setRetention(profile.auto_delete_hours);
          setAutoDelete(profile.auto_delete_enabled);
          setRequireConsent(profile.require_export_consent);
        }
      } catch (error) {
        console.error("Failed to load privacy settings:", error);

        if (active) {
          setProfileError("Could not load your saved privacy settings.");
        }
      } finally {
        if (active) {
          setIsLoadingProfile(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [user?.id]);

  // Save a new retention period to Supabase.
  async function handleRetentionChange(hours: number) {
    try {
      setIsSavingRetention(true);
      setProfileError("");
      setSaveMessage("");

      await updateMyRetentionHours(hours);

      setRetention(hours);
      setSaveMessage("Retention period saved successfully.");
    } catch (error) {
      console.error("Failed to save retention period:", error);

      setProfileError(
        "Could not save your retention period. Please try again.",
      );
    } finally {
      setIsSavingRetention(false);
    }
  }

  // Save the auto-delete switch to Supabase.
  async function handleAutoDeleteChange() {
    const newValue = !autoDelete;

    try {
      setIsSavingAutoDelete(true);
      setProfileError("");
      setSaveMessage("");

      await updateMyAutoDeleteEnabled(newValue);

      setAutoDelete(newValue);
      setSaveMessage("Automatic deletion preference saved successfully.");
    } catch (error) {
      console.error("Failed to save auto-delete preference:", error);

      setProfileError(
        "Could not save your automatic deletion preference. Please try again.",
      );
    } finally {
      setIsSavingAutoDelete(false);
    }
  }

  // Save the export consent switch to Supabase.
  async function handleConsentChange() {
    const newValue = !requireConsent;

    try {
      setIsSavingConsent(true);
      setConsentError("");
      setConsentMessage("");

      await updateMyExportConsent(newValue);

      setRequireConsent(newValue);
      setConsentMessage("Export consent preference saved successfully.");
    } catch (error) {
      console.error("Failed to save export consent preference:", error);

      setConsentError(
        "Could not save your export consent preference. Please try again.",
      );
    } finally {
      setIsSavingConsent(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.eyebrow}>YOUR ACCOUNT</div>
        <h1>Data &amp; Privacy</h1>
        <p>
          You are in control of your information. Manage how your data is
          stored, exported, and deleted.
        </p>
      </header>

      {/* Account information and security */}
      <AccountSettingsSection />

      <section className={styles.privacyBanner}>
        <div className={styles.bannerIcon}>♧</div>
        <div>
          <h2>Your privacy matters</h2>
          <p>
            Your personal information deserves care. Review these settings
            whenever you need to.
          </p>
        </div>
      </section>

      {/* Storage and privacy settings */}
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <span className={styles.sectionIcon}>◈</span>
          <div>
            <h2>Storage &amp; privacy</h2>
            <p>Choose how your information is handled.</p>
          </div>
        </div>

        <div className={styles.settingsCard}>
          <div className={styles.settingRow}>
            <div className={styles.settingIcon}>▣</div>
            <div className={styles.settingContent}>
              <h3>Local-only storage</h3>
              <p>
                Keep sensitive information on your device whenever supported.
              </p>
              <span className={styles.statusLabel}>Not configured yet</span>
            </div>
          </div>

          <div className={styles.cardDivider} />

          <div className={styles.settingRow}>
            <div className={styles.settingIcon}>✓</div>
            <div className={styles.settingContent}>
              <h3>Consent before data export</h3>
              <p>Require your confirmation before preparing an export.</p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={requireConsent}
              aria-label="Require consent before data export"
              className={`${styles.switch} ${
                requireConsent ? styles.switchOn : ""
              }`}
              onClick={() => void handleConsentChange()}
              disabled={isLoadingProfile || isSavingConsent || !user}
            >
              <span />
            </button>
          </div>

          {isSavingConsent && (
            <p role="status">Saving export consent preference...</p>
          )}

          {consentError && <p role="alert">{consentError}</p>}

          {consentMessage && <p role="status">{consentMessage}</p>}
        </div>
      </section>

      {/* Automatic deletion settings */}
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <span className={styles.sectionIcon}>◷</span>
          <div>
            <h2>Automatic deletion</h2>
            <p>Choose how long temporary information is retained.</p>
          </div>
        </div>

        <div className={styles.settingsCard}>
          <div className={styles.settingRow}>
            <div className={styles.settingIcon}>⌛</div>
            <div className={styles.settingContent}>
              <h3>Auto-delete information</h3>
              <p>
                Automatically remove eligible temporary data after your selected
                period.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoDelete}
              aria-label="Enable automatic deletion"
              className={`${styles.switch} ${
                autoDelete ? styles.switchOn : ""
              }`}
              onClick={() => void handleAutoDeleteChange()}
              disabled={isLoadingProfile || isSavingAutoDelete || !user}
            >
              <span />
            </button>
          </div>

          {isSavingAutoDelete && (
            <p role="status">Saving automatic deletion preference...</p>
          )}

          {autoDelete && (
            <>
              <div className={styles.cardDivider} />

              <div className={styles.retention}>
                <h3>Retention period</h3>
                <p>Choose when eligible temporary data should expire.</p>

                {isLoadingProfile && (
                  <p role="status">Loading your saved preferences...</p>
                )}

                {profileError && <p role="alert">{profileError}</p>}

                {saveMessage && <p role="status">{saveMessage}</p>}

                <div className={styles.retentionOptions}>
                  {retentionOptions.map((hours) => (
                    <button
                      type="button"
                      key={hours}
                      aria-pressed={retention === hours}
                      className={`${styles.retentionButton} ${
                        retention === hours ? styles.retentionSelected : ""
                      }`}
                      onClick={() => void handleRetentionChange(hours)}
                      disabled={
                        isLoadingProfile ||
                        isSavingRetention ||
                        isSavingAutoDelete ||
                        !user
                      }
                    >
                      {hours === 168 ? "7 days" : `${hours} hours`}
                    </button>
                  ))}
                </div>

                {isSavingRetention && (
                  <p role="status">Saving your preference...</p>
                )}
              </div>
            </>
          )}

          {profileError && !autoDelete && <p role="alert">{profileError}</p>}

          {saveMessage && !autoDelete && <p role="status">{saveMessage}</p>}
        </div>
      </section>

      {/* Export and deletion links */}
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <span className={styles.sectionIcon}>▤</span>
          <div>
            <h2>Manage your data</h2>
            <p>Access, download, or permanently remove your information.</p>
          </div>
        </div>

        <div className={styles.actionCard}>
          <div className={styles.actionIcon}>↓</div>
          <div className={styles.actionContent}>
            <h3>Export my data</h3>
            <p>Request a copy of your personal information.</p>
          </div>

          <Link to="/settings/export" className={styles.actionLink}>
            <span>Continue</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className={`${styles.actionCard} ${styles.deleteCard}`}>
          <div className={styles.deleteIcon}>⌫</div>
          <div className={styles.actionContent}>
            <h3>Delete my data</h3>
            <p>Permanently remove selected information from your account.</p>
          </div>

          <Link to="/settings/delete" className={styles.deleteLink}>
            <span>Manage</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <p className={styles.previewNotice}>
        Your retention period, automatic deletion preference, and export consent
        preference are saved to your account. Other privacy controls are still a
        preview and are not yet saved.
      </p>
    </main>
  );
}
