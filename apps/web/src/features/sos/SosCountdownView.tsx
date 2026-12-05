import { CloseIcon, MapPinIcon } from './SosIcons';

type SosCountdownViewProps = {
  secondsLeft: number;
  totalSeconds?: number;
  locationLabel: string;
  onCancel: () => void;
};

export function SosCountdownView({
  secondsLeft,
  totalSeconds = 5,
  locationLabel,
  onCancel,
}: SosCountdownViewProps) {
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, secondsLeft / totalSeconds));
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="sos-stack">
      <section className="sos-card sos-card--countdown" aria-live="polite">
        <p className="sos-countdown-title">Starting in...</p>

        <div className="sos-countdown-ring-wrap">
          <svg
            className="sos-countdown-svg"
            width="156"
            height="156"
            viewBox="0 0 156 156"
            aria-hidden="true"
          >
            <circle
              className="sos-countdown-track"
              cx="78"
              cy="78"
              r={radius}
              strokeWidth="8"
              fill="none"
            />
            <circle
              className="sos-countdown-progress"
              cx="78"
              cy="78"
              r={radius}
              strokeWidth="8"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
            />
          </svg>
          <div className="sos-countdown-center">
            <span className="sos-countdown-number">{secondsLeft}</span>
            <span className="sos-countdown-unit">
              {secondsLeft === 1 ? 'second' : 'seconds'}
            </span>
          </div>
        </div>

        <p className="sos-countdown-copy">
          Recording will only begin after the countdown finishes and you grant browser permission.
        </p>
      </section>

      <section className="sos-card sos-row-card" aria-label="Selected location">
        <div className="sos-row-card__left">
          <span className="sos-circle-icon">
            <MapPinIcon size={18} />
          </span>
          <div>
            <p className="sos-meta-label">Selected location</p>
            <p className="sos-location-value">{locationLabel}</p>
          </div>
        </div>
        <span className="sos-pill sos-pill--soft">No GPS</span>
      </section>

      <div className="sos-action-block">
        <button
          type="button"
          className="sos-primary-pill"
          onClick={onCancel}
        >
          <CloseIcon size={18} />
          <span>Cancel</span>
        </button>
        <p className="sos-action-note">Nothing has been shared yet.</p>
      </div>
    </div>
  );
}
