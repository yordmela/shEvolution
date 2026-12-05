import { ArrowLeftIcon, InfoIcon } from './SosIcons';

type SosHeaderProps = {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  backLabel?: string;
  badgeText?: string;
  onOpenPrivacy?: () => void;
};

export function SosHeader({
  title,
  showBack = false,
  onBack,
  backLabel = 'Back',
  badgeText = 'Privacy & limits',
  onOpenPrivacy,
}: SosHeaderProps) {
  return (
    <header className="sos-header">
      <div className="sos-header__left">
        {showBack && onBack ? (
          <button
            type="button"
            className="sos-icon-btn"
            onClick={onBack}
            aria-label={backLabel}
          >
            <ArrowLeftIcon size={18} />
          </button>
        ) : null}
        <h1 className="sos-header__title">{title}</h1>
      </div>

      <button
        type="button"
        className="sos-pill sos-pill--soft sos-pill--interactive"
        onClick={onOpenPrivacy}
        aria-label="SOS protections and browser limitations"
      >
        <InfoIcon size={13} />
        <span>{badgeText}</span>
      </button>
    </header>
  );
}
