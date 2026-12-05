/** Owner: Zeni — FE-1 Home */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { APP_PUBLIC_NAME, WebRoutes } from '@biruh-enat/shared';
import { listEvidence } from '../../lib/api';
import './home.css';

const tools = [
  {
    to: WebRoutes.exposure,
    icon: '◎',
    title: 'Exposure Chain',
    body: 'See how small public details can connect over time.',
    cta: 'Explore chain',
  },
  {
    to: WebRoutes.evidence,
    icon: '▣',
    title: 'Evidence Vault',
    body: 'Keep selected items encrypted and organized.',
    cta: 'Open vault',
  },
  {
    to: WebRoutes.scan,
    icon: '⌁',
    title: 'Scan & Report',
    body: 'Review a selected item and find next steps.',
    cta: 'Review options',
  },
  {
    to: WebRoutes.sos,
    icon: '✦',
    title: 'SOS & Safe Word',
    body: 'Open your prepared safety tools when you need them.',
    cta: 'Open safety tools',
  },
];

const demoActivity = [
  {
    id: 'demo-activity-1',
    title: 'Your private space is ready',
    detail: 'Daily Notes is keeping this demo session local to your choices.',
    time: 'Today · 08:30',
    icon: '✓',
  },
  {
    id: 'demo-activity-2',
    title: 'Assistant is ready',
    detail: 'Ask a question about your day, privacy, or next steps.',
    time: 'Today · 08:15',
    icon: '✦',
  },
  {
    id: 'demo-activity-3',
    title: 'Demo activity only',
    detail: 'These timeline entries are fictional and contain no personal data.',
    time: 'Yesterday',
    icon: 'i',
  },
];

export function HomePage() {
  const [evidenceCount, setEvidenceCount] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;

    void listEvidence()
      .then((response) => {
        if (mounted) setEvidenceCount(response.items?.length ?? 0);
      })
      .catch(() => {
        if (mounted) setEvidenceCount(0);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const evidenceLabel =
    evidenceCount === null
      ? 'Checking your vault…'
      : evidenceCount === 0
        ? 'No saved items yet'
        : `${evidenceCount} saved item${evidenceCount === 1 ? '' : 's'}`;

  return (
    <section className="home" aria-labelledby="home-title">
      <header className="home__hero">
        <div className="home__hero-copy">
          <p className="home__brand">{APP_PUBLIC_NAME}</p>
          <p className="home__eyebrow">A private space for everyday safety</p>
          <h1 id="home-title">Your space. Your voice. Your safety.</h1>
          <p className="home__intro">
            Keep the next step in your hands. Daily Notes only acts on what you choose to
            share, save, or review.
          </p>
          <p className="home__privacy-note">
            <span aria-hidden>🔒</span>
            <span>Privacy first · nothing goes out without your tap</span>
          </p>
        </div>

        <Link
          className="home__assistant-orb"
          to={WebRoutes.assistant}
          aria-label="Open your Daily Notes AI assistant"
        >
          <span className="home__assistant-spark" aria-hidden>
            ✦
          </span>
          <strong>Daily Notes AI</strong>
          <span>Tap to talk</span>
        </Link>
      </header>

      <section className="home__tools" aria-labelledby="home-tools-title">
        <div className="home__section-heading">
          <div>
            <p className="home__eyebrow">Choose your next step</p>
            <h2 id="home-tools-title">Your tools</h2>
          </div>
          <span className="home__demo-badge">Demo mode</span>
        </div>

        <div className="home__tool-grid">
          {tools.map((tool) => (
            <Link className="home__tool-card" key={tool.to} to={tool.to}>
              <span className="home__tool-icon" aria-hidden>
                {tool.icon}
              </span>
              <span className="home__tool-content">
                <span className="home__tool-title">{tool.title}</span>
                <span className="home__tool-body">{tool.body}</span>
                <span className="home__tool-cta">
                  {tool.cta} <span aria-hidden>→</span>
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home__activity" aria-labelledby="home-activity-title">
        <div className="home__section-heading">
          <div>
            <p className="home__eyebrow">A gentle overview</p>
            <h2 id="home-activity-title">Recent activity</h2>
          </div>
          <span className="home__activity-count" role="status" aria-live="polite">
            {evidenceLabel}
          </span>
        </div>

        <ol className="home__timeline">
          {demoActivity.map((activity) => (
            <li className="home__timeline-item" key={activity.id}>
              <span className="home__timeline-marker" aria-hidden>
                {activity.icon}
              </span>
              <div className="home__timeline-copy">
                <div className="home__timeline-heading">
                  <h3>{activity.title}</h3>
                  <time>{activity.time}</time>
                </div>
                <p>{activity.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p className="home__footer-note">
        {APP_PUBLIC_NAME} · fictional demo data only
      </p>
    </section>
  );
}
