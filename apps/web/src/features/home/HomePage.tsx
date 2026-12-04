/** Owner: Zeni — FE shell home */
import { Link } from 'react-router-dom';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';

const tools = [
  {
    to: WebRoutes.assistant,
    title: 'Talk to your AI companion',
    body: 'Ask about digital safety, your rights, or evidence.',
    cta: 'Open Assistant',
  },
  {
    to: WebRoutes.exposure,
    title: 'Exposure Chain',
    body: 'See how public posts can reveal more than intended.',
    cta: 'Explore',
  },
  {
    to: WebRoutes.evidence,
    title: 'Evidence Vault',
    body: 'Encrypted screenshots and court-ready packs.',
    cta: 'Open vault',
  },
  {
    to: WebRoutes.scan,
    title: 'Scan & Report',
    body: 'Prepare takedown help for harmful content.',
    cta: 'Review',
  },
];

export function HomePage() {
  return (
    <section className="home">
      <div className="home__hero">
        <Link to={WebRoutes.assistant} className="home__orb" aria-label="Talk to AI Assistant">
          <span aria-hidden>✦</span>
          <strong>Daily Notes AI</strong>
          <em>Tap to chat</em>
        </Link>
        <div className="home__copy">
          <p className="home__hello">Hi sister!</p>
          <h1>Your space. Your voice. Your safety.</h1>
          <p>
            Everything here stays under your control. Nothing is shared, scanned,
            or sent without your permission.
          </p>
          <span className="home__lock">🔒 You&apos;re in control</span>
        </div>
      </div>

      <div className="home__tools">
        <h2>Explore your tools</h2>
        <div className="home__grid">
          {tools.map((t) => (
            <Link key={t.to} to={t.to} className="home__card">
              <h3>{t.title}</h3>
              <p>{t.body}</p>
              <span>{t.cta} →</span>
            </Link>
          ))}
        </div>
      </div>

      <p className="home__foot">
        {APP_PUBLIC_NAME} — Your space. Your voice. Your safety.
      </p>

      <style>{`
        .home { display: flex; flex-direction: column; gap: 1.75rem; }
        .home__hero {
          display: grid; gap: 1.5rem; align-items: center;
          padding: 1.5rem; border-radius: 24px;
          border: 1px solid var(--color-outline-variant);
          background: linear-gradient(135deg, var(--color-lavender), #fff, var(--color-surface-low));
        }
        .home__orb {
          width: 10rem; height: 10rem; margin: 0 auto; border-radius: 9999px;
          display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.25rem;
          text-decoration: none; color: #fff;
          background: linear-gradient(135deg, var(--color-secondary), var(--color-primary));
          box-shadow: 0 12px 30px rgb(109 40 217 / 25%);
          outline: 10px solid var(--color-surface-container);
        }
        .home__orb span { font-size: 2rem; }
        .home__orb strong { font-size: 0.8rem; }
        .home__orb em {
          font-style: normal; font-size: 0.7rem; font-weight: 600;
          background: #fff; color: var(--color-primary);
          padding: 0.15rem 0.6rem; border-radius: 9999px;
        }
        .home__copy { text-align: center; }
        .home__hello {
          margin: 0; font-family: var(--font-cursive); font-size: 1.4rem; color: var(--color-secondary);
        }
        .home__copy h1 {
          margin: 0.35rem 0; font-family: var(--font-display);
          font-size: clamp(1.8rem, 4vw, 2.6rem); color: var(--color-primary); line-height: 1.15;
        }
        .home__copy p { margin: 0; color: var(--color-muted); }
        .home__lock {
          display: inline-flex; margin-top: 0.75rem; padding: 0.35rem 0.75rem;
          border-radius: 9999px; border: 1px solid var(--color-outline-variant);
          background: #fff; font-size: 0.75rem; font-weight: 600; color: var(--color-primary);
        }
        .home__tools h2 {
          margin: 0 0 0.75rem; font-family: var(--font-display); color: var(--color-primary);
        }
        .home__grid { display: grid; gap: 0.85rem; }
        .home__card {
          display: flex; flex-direction: column; gap: 0.35rem; padding: 1.1rem 1.2rem;
          border-radius: 20px; border: 1px solid var(--color-outline-variant);
          background: #fff; text-decoration: none; color: inherit; box-shadow: var(--shadow-sm);
        }
        .home__card h3 { margin: 0; color: var(--color-primary); font-size: 1rem; }
        .home__card p { margin: 0; color: var(--color-muted); font-size: 0.9rem; }
        .home__card span { color: var(--color-secondary); font-size: 0.85rem; font-weight: 600; }
        .home__foot { margin: 0; color: var(--color-muted); font-size: 0.85rem; }
        @media (min-width: 900px) {
          .home__hero { grid-template-columns: 1.2fr 0.8fr; }
          .home__copy { text-align: left; order: -1; }
          .home__orb { margin: 0; }
          .home__grid { grid-template-columns: 1fr 1fr; }
        }
      `}</style>
    </section>
  );
}
