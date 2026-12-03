import { Link, Outlet } from 'react-router-dom';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';
import { QuickExitButton } from './QuickExitButton';

const nav = [
  { to: WebRoutes.home, label: 'Home' },
  { to: WebRoutes.assistant, label: 'Assistant' },
  { to: WebRoutes.exposure, label: 'Exposure' },
  { to: WebRoutes.evidence, label: 'Vault' },
  { to: WebRoutes.scan, label: 'Scan' },
  { to: WebRoutes.sos, label: 'Sync' },
  { to: WebRoutes.settings, label: 'Settings' },
];

export function AppShell() {
  return (
    <div className="app-shell">
      <header className="app-shell__header">
        <strong>{APP_PUBLIC_NAME}</strong>
        <QuickExitButton />
      </header>
      <main className="app-shell__main">
        <Outlet />
      </main>
      <nav className="app-shell__nav" aria-label="Primary">
        {nav.map((item) => (
          <Link key={item.to} to={item.to}>
            {item.label}
          </Link>
        ))}
      </nav>
      <style>{`
        .app-shell {
          min-height: 100dvh;
          max-width: var(--max-app-width);
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          background: color-mix(in srgb, var(--color-surface) 88%, transparent);
        }
        .app-shell__header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: var(--space-3) var(--space-4);
          border-bottom: 1px solid color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .app-shell__main {
          flex: 1;
          padding: var(--space-4);
        }
        .app-shell__nav {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: var(--space-2);
          padding: var(--space-3);
          border-top: 1px solid color-mix(in srgb, var(--color-primary) 12%, transparent);
          font-size: 0.75rem;
        }
        .app-shell__nav a {
          text-align: center;
          text-decoration: none;
          color: var(--color-muted);
        }
        @media (min-width: 640px) {
          .app-shell__nav { grid-template-columns: repeat(7, 1fr); }
        }
      `}</style>
    </div>
  );
}
