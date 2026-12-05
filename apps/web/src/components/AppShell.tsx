import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';
import { QuickExitButton } from './QuickExitButton';

const primaryNav = [
  { to: WebRoutes.home, label: 'Home' },
  { to: WebRoutes.assistant, label: 'Assistant' },
  { to: WebRoutes.exposure, label: 'Exposure' },
  { to: WebRoutes.evidence, label: 'Evidence' },
  { to: WebRoutes.sos, label: 'Sync' },
  { to: WebRoutes.settings, label: 'Settings' },
];

const mobileNav = [
  { to: WebRoutes.home, label: 'Home', icon: '⌂' },
  { to: WebRoutes.assistant, label: 'Assistant', icon: '✦' },
  { to: WebRoutes.exposure, label: 'Exposure', icon: '◎' },
  { to: WebRoutes.evidence, label: 'Evidence', icon: '▣' },
  { to: WebRoutes.sos, label: 'Sync', icon: '↻' },
  { to: WebRoutes.settings, label: 'Settings', icon: '⚙' },
];

export function AppShell() {
  const { pathname } = useLocation();
  const onAssistant = pathname.startsWith(WebRoutes.assistant);

  return (
    <div className="shell">
      <header className="shell__header">
        <div className="shell__header-inner">
          <div className="shell__brand">
            {onAssistant ? (
              <>
                <NavLink to={WebRoutes.home} className="shell__back" aria-label="Back to Home">
                  ←
                </NavLink>
                <div className="shell__titles">
                  <span className="shell__page-title">Your AI companion</span>
                  <span className="shell__ready">
                    <span className="shell__ready-dot" aria-hidden />
                    Ready
                  </span>
                </div>
              </>
            ) : (
              <NavLink to={WebRoutes.home} className="shell__logo">
                <span className="shell__logo-mark" aria-hidden>
                  ✦
                </span>
                <span className="shell__logo-text">{APP_PUBLIC_NAME}</span>
              </NavLink>
            )}
          </div>

          <nav className="shell__desktop-nav" aria-label="Primary">
            {primaryNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `shell__nav-pill${isActive ? ' is-active' : ''}`
                }
                end={item.to === WebRoutes.home}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="shell__actions">
            <span className="shell__private" role="status">
              <span aria-hidden>🔒</span> Private
            </span>
            <QuickExitButton />
          </div>
        </div>
      </header>

      <main className="shell__main">
        <Outlet />
      </main>

      <nav className="shell__mobile-nav" aria-label="Mobile">
        {mobileNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `shell__mobile-link${isActive ? ' is-active' : ''}`
            }
            end={item.to === WebRoutes.home}
          >
            <span aria-hidden>{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <style>{shellCss}</style>
    </div>
  );
}

const shellCss = `
.shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
  color: var(--color-on-surface);
}
.shell__header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: color-mix(in srgb, var(--color-surface-lowest) 95%, transparent);
  border-bottom: 1px solid var(--color-outline-variant);
  backdrop-filter: blur(8px);
}
.shell__header-inner {
  max-width: var(--max-app-width);
  margin: 0 auto;
  height: 4rem;
  padding: 0 var(--space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.shell__brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}
.shell__back, .shell__logo-mark {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: var(--radius-full);
  background: var(--color-lavender);
  color: var(--color-primary);
  border: 1px solid var(--color-outline-variant);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  flex-shrink: 0;
}
.shell__logo {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  text-decoration: none;
  color: inherit;
}
.shell__logo-mark {
  background: linear-gradient(135deg, var(--color-secondary), var(--color-primary));
  color: #fff;
  border: none;
}
.shell__logo-text {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--color-primary);
}
.shell__titles {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}
.shell__page-title {
  font-weight: 600;
  color: var(--color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.shell__ready {
  display: none;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.65rem;
  border-radius: var(--radius-full);
  background: var(--color-privacy-container);
  color: var(--color-on-privacy-container);
  border: 1px solid var(--color-privacy-border);
  font-size: 0.75rem;
  font-weight: 600;
}
.shell__ready-dot {
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 50%;
  background: var(--color-privacy);
}
.shell__desktop-nav {
  display: none;
  align-items: center;
  gap: 0.25rem;
}
.shell__nav-pill {
  padding: 0.5rem 0.9rem;
  border-radius: var(--radius-full);
  text-decoration: none;
  color: var(--color-muted);
  font-size: 0.875rem;
  font-weight: 600;
}
.shell__nav-pill:hover {
  background: color-mix(in srgb, var(--color-lavender) 70%, transparent);
  color: var(--color-primary);
}
.shell__nav-pill.is-active {
  background: var(--color-lavender);
  color: var(--color-on-secondary-container);
  border: 1px solid var(--color-outline-variant);
}
.shell__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}
.shell__private {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.25rem;
  padding: 0 0.75rem;
  border-radius: var(--radius-full);
  background: var(--color-privacy-container);
  color: var(--color-on-privacy-container);
  border: 1px solid var(--color-privacy-border);
  font-size: 0.75rem;
  font-weight: 600;
}
.shell__main {
  flex: 1;
  width: 100%;
  max-width: var(--max-app-width);
  margin: 0 auto;
  padding: var(--space-5) var(--space-4) 6rem;
}
.shell__mobile-nav {
  position: fixed;
  bottom: 0;
  inset-inline: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  background: var(--color-surface-lowest);
  border-top: 1px solid var(--color-outline-variant);
  padding: 0.4rem 0.25rem calc(0.4rem + env(safe-area-inset-bottom));
}
.shell__mobile-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.35rem 0.15rem;
  text-decoration: none;
  color: var(--color-muted);
  font-size: 0.7rem;
  font-weight: 600;
}
.shell__mobile-link.is-active {
  color: var(--color-primary);
}
@media (min-width: 640px) {
  .shell__ready { display: inline-flex; }
}
@media (min-width: 1024px) {
  .shell__desktop-nav { display: flex; }
  .shell__mobile-nav { display: none; }
  .shell__main { padding-bottom: var(--space-6); }
}
`;
