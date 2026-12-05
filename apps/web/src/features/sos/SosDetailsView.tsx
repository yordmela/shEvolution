import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';
import {
  BriefcaseIcon,
  HomeIcon,
  MapPinIcon,
  PhoneIcon,
  SettingsGearIcon,
  ShieldIcon,
} from './SosIcons';
import {
  LOCATION_PRESETS,
  MAX_TRUSTED_CONTACTS,
  type LocationPresetKey,
  type SosTrustedContact,
} from './types';

type SosDetailsViewProps = {
  locationPreset: LocationPresetKey;
  locationLabel: string;
  onSelectPreset: (preset: Exclude<LocationPresetKey, 'Custom'>) => void;
  onApplyCustomLocation: (label: string) => void;
  contacts: SosTrustedContact[];
  onToggleContact: (contactId: string) => void;
};

function PresetIcon({ preset }: { preset: Exclude<LocationPresetKey, 'Custom'> }) {
  if (preset === 'Home') return <HomeIcon size={18} />;
  if (preset === 'Work') return <BriefcaseIcon size={18} />;
  return <MapPinIcon size={18} />;
}

export function SosDetailsView({
  locationPreset,
  locationLabel,
  onSelectPreset,
  onApplyCustomLocation,
  contacts,
  onToggleContact,
}: SosDetailsViewProps) {
  const [customDraft, setCustomDraft] = useState(
    locationPreset === 'Custom' ? locationLabel : '',
  );

  const selectedCount = contacts.filter((c) => c.selected).length;
  const maxReached = selectedCount >= MAX_TRUSTED_CONTACTS;

  const handleUseCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    onApplyCustomLocation(trimmed.slice(0, 120));
  };

  return (
    <div className="sos-stack">
      <section className="sos-card" aria-label="Section A: Location">
        <div className="sos-section-head">
          <div>
            <p className="sos-eyebrow">SECTION A</p>
            <h2 className="sos-section-title">Location</h2>
          </div>
          <span className="sos-pill sos-pill--solid">
            Selected: {locationLabel}
          </span>
        </div>

        <div className="sos-preset-grid">
          {LOCATION_PRESETS.map((preset) => {
            const isActive = locationPreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                className={`sos-preset-card ${isActive ? 'is-selected' : ''}`}
                onClick={() => onSelectPreset(preset.key)}
                aria-pressed={isActive}
              >
                <span className={`sos-preset-icon ${isActive ? 'is-selected' : ''}`}>
                  <PresetIcon preset={preset.key} />
                </span>
                <span className="sos-preset-card__name">{preset.label}</span>
                <span className="sos-preset-card__state">
                  {isActive ? 'Selected' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>

        <form className="sos-custom-loc" onSubmit={handleUseCustom}>
          <label htmlFor="sos-custom-location" className="sos-field-label">
            Custom location label (optional)
          </label>
          <div className="sos-custom-loc__row">
            <input
              id="sos-custom-location"
              type="text"
              maxLength={120}
              className="sos-input"
              placeholder="e.g., Aunt's house, Bole"
              value={customDraft}
              onChange={(e) => setCustomDraft(e.target.value)}
            />
            <button
              type="submit"
              className="sos-soft-btn"
              disabled={!customDraft.trim()}
            >
              Use
            </button>
          </div>
        </form>

        <div className="sos-shield-note">
          <ShieldIcon size={16} className="sos-disclosure__icon" />
          <span>Your location is selected manually. We do not use GPS.</span>
        </div>
      </section>

      <section className="sos-card" aria-label="Section B: Trusted contacts (synthetic demo)">
        <div className="sos-section-head">
          <div>
            <p className="sos-eyebrow">SECTION B · DEMO DATA</p>
            <h2 className="sos-section-title">Trusted contacts</h2>
          </div>
          <span className="sos-pill sos-pill--soft">
            {selectedCount} of {MAX_TRUSTED_CONTACTS} selected
          </span>
        </div>

        <p className="sos-muted-copy">
          Synthetic sample contacts are shown while Settings integration is pending (not verified contacts). Choose up to five:
        </p>

        <div className="sos-contact-select-list">
          {contacts.map((contact) => {
            const disabled = !contact.selected && maxReached;
            return (
              <button
                key={contact.id}
                type="button"
                className={`sos-contact-select-row ${contact.selected ? 'is-selected' : ''}`}
                onClick={() => onToggleContact(contact.id)}
                disabled={disabled}
                aria-pressed={contact.selected}
              >
                <span className="sos-contact-item__left">
                  <span className="sos-circle-icon sos-circle-icon--sm">
                    <PhoneIcon size={15} />
                  </span>
                  <span className="sos-contact-select-row__name">{contact.name}</span>
                </span>

                <span
                  className={`sos-pill ${
                    contact.selected ? 'sos-pill--solid' : 'sos-pill--outline'
                  }`}
                >
                  {contact.selected ? 'Selected' : 'Not selected'}
                </span>
              </button>
            );
          })}
        </div>

        <Link to={WebRoutes.settings} className="sos-settings-link-btn">
          <SettingsGearIcon size={16} />
          <span>Manage contacts in Settings</span>
        </Link>
      </section>
    </div>
  );
}
