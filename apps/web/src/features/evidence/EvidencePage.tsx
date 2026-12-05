/** Owner: Zeni — FE-11 / FE-12 · see docs/features/F2-evidence.md */
import { NavLink, Outlet } from 'react-router-dom';
import { EvidenceRoutes } from '@biruh-enat/shared';
import './evidence.css';

export function EvidencePage() {
  return (
    <section className="evidence-page">
      <header className="evidence-page__header">
        <div>
          <p className="evidence-page__eyebrow">Private space</p>
          <h1>Evidence Vault</h1>
          <p className="evidence-page__intro">
            Encrypted before upload. Plaintext stays on your device.
          </p>
        </div>

        <nav className="evidence-page__nav" aria-label="Evidence vault">
          <NavLink to={EvidenceRoutes.root} end>
            Vault
          </NavLink>
          <NavLink to={EvidenceRoutes.add}>Add Evidence</NavLink>
          <NavLink to={EvidenceRoutes.pack}>Create Evidence Pack</NavLink>
        </nav>
      </header>

      <div className="evidence-page__content">
        <Outlet />
      </div>
    </section>
  );
}
