import type { ReactNode } from 'react';
import styles from './AuthLayout.module.css';

type AuthLayoutProps = {
  children: ReactNode;
};

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className={styles.page}>
      <section className={styles.formCard}>
        {children}
      </section>
    </main>
  );
}