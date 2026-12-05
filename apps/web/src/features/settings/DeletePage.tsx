import { useState } from "react";
import { Link } from "react-router-dom";
import styles from "./DeletePage.module.css";

const deletionCategories = [
  {
    id: "profile",
    icon: "♙",
    title: "Profile & preferences",
    description: "Your profile information and account preferences.",
  },
  {
    id: "evidence",
    icon: "▣",
    title: "Evidence vault",
    description: "Your saved evidence records and associated files.",
  },
  {
    id: "contacts",
    icon: "♡",
    title: "Trusted contacts",
    description: "The trusted contacts saved in your account.",
  },
  {
    id: "chats",
    icon: "☰",
    title: "Assistant chat history",
    description: "Your conversations with the safety assistant.",
  },
] as const;

export function DeletePage() {
  const [selected, setSelected] = useState<string[]>([]);
  const [deleteAll, setDeleteAll] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  function toggleCategory(id: string) {
    setDeleteAll(false);
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function toggleDeleteAll() {
    setDeleteAll((current) => !current);
    setSelected([]);
  }

  return (
    <main className={styles.page}>
      <Link to="/settings" className={styles.backLink}>
        <span aria-hidden="true">←</span> Back to Data &amp; Privacy
      </Link>

      <header className={styles.header}>
        <div className={styles.eyebrow}>ACCOUNT CONTROL</div>
        <h1>Delete my data</h1>
        <p>
          You have the right to remove your information. Choose what you want
          deleted from your account.
        </p>
      </header>

      <section className={styles.warningBanner}>
        <span className={styles.warningIcon} aria-hidden="true">
          !
        </span>
        <div>
          <h2>This action may be permanent</h2>
          <p>
            Deleted information may not be recoverable. Please review your
            selections carefully before proceeding.
          </p>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Choose what to delete</h2>
        <p className={styles.sectionDescription}>
          Select individual categories or choose to delete everything.
        </p>

        <div className={styles.categoryList}>
          {deletionCategories.map((category) => {
            const checked = selected.includes(category.id);

            return (
              <label
                key={category.id}
                className={`${styles.category} ${
                  checked ? styles.categorySelected : ""
                }`}
              >
                <span className={styles.categoryIcon} aria-hidden="true">
                  {category.icon}
                </span>

                <span className={styles.categoryText}>
                  <strong>{category.title}</strong>
                  <span>{category.description}</span>
                </span>

                <input
                  type="checkbox"
                  checked={checked}
                  disabled={deleteAll}
                  onChange={() => toggleCategory(category.id)}
                  aria-label={`Delete ${category.title}`}
                />
              </label>
            );
          })}
        </div>
      </section>

      <label className={styles.deleteAllCard}>
        <input type="checkbox" checked={deleteAll} onChange={toggleDeleteAll} />
        <span>
          <strong>Delete all my data</strong>
          <span>Select all account information for permanent deletion.</span>
        </span>
      </label>

      <section className={styles.confirmCard}>
        <h2>Confirm your request</h2>
        <p>
          I understand that deleting this information may be permanent and that
          I may lose access to the selected records.
        </p>

        <label className={styles.confirmLabel}>
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          I understand and want to proceed with my deletion request.
        </label>
      </section>

      <section className={styles.notice}>
        <strong>Deletion service not yet available</strong>
        <p>
          This is currently a user-interface preview. No information will be
          deleted until a secure, authenticated deletion service is implemented
          and verified.
        </p>
      </section>

      <button
        type="button"
        className={styles.deleteButton}
        disabled={!confirmed || (!deleteAll && selected.length === 0)}
        title="The secure deletion service has not been implemented yet."
      >
        Delete selected data
        <span aria-hidden="true">→</span>
      </button>

      <p className={styles.footerNote}>
        Your data remains unchanged while this preview is in use.
      </p>
    </main>
  );
}
