/**
 * SOS feature types & temporary demo data.
 * SRS: FE-14, FE-15, FE-16, FE-17 · Owner: Hiwot
 */

export type SosFlowState = 'idle' | 'countdown' | 'recording' | 'stopped';

export type SosSubView = 'main' | 'details';

export type LocationPresetKey = 'Home' | 'Work' | 'Other' | 'Custom';

export type AlertDeliveryStatus = 'disabled' | 'pending' | 'sent' | 'failed';

export type AlertRequestStatus = 'disabled' | 'sending' | 'accepted' | 'failed';

export type EncryptionState =
  | 'disabled'
  | 'idle'
  | 'encrypting'
  | 'encrypted'
  | 'failed';

export type RecordingUploadStatus =
  | 'disabled'
  | 'idle'
  | 'uploading'
  | 'uploaded_demo'
  | 'partial'
  | 'failed';

export type SosTrustedContact = {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  relation: string;
  channelLabel: string;
  selected: boolean;
  deliveryStatus: AlertDeliveryStatus;
  /** Clearly marks synthetic/demo entries until Settings API is integrated */
  isDemo: true;
};

export const COUNTDOWN_SECONDS = 5;
export const RECORDING_TIMESLICE_MS = 10_000;
export const MAX_TRUSTED_CONTACTS = 5;

export const LOCATION_PRESETS: ReadonlyArray<{
  key: Exclude<LocationPresetKey, 'Custom'>;
  label: string;
}> = [
  { key: 'Home', label: 'Home' },
  { key: 'Work', label: 'Work' },
  { key: 'Other', label: 'Other' },
];

/**
 * TEMPORARY SYNTHETIC DEMO DATA:
 * Fictional Ethiopian contacts for UI development while Melekte's Settings /
 * trusted_contacts API is unavailable. Do not treat as verified contacts.
 */
export const DEMO_TRUSTED_CONTACTS: SosTrustedContact[] = [
  {
    id: 'demo-contact-1',
    name: 'Selamawit Tadesse',
    shortName: 'Selamawit T.',
    initials: 'ST',
    relation: 'Sister',
    channelLabel: 'SMS & Call',
    selected: true,
    deliveryStatus: 'disabled',
    isDemo: true,
  },
  {
    id: 'demo-contact-2',
    name: 'Mekdes Alemu',
    shortName: 'Mekdes A.',
    initials: 'MA',
    relation: 'Close Friend',
    channelLabel: 'SMS',
    selected: true,
    deliveryStatus: 'disabled',
    isDemo: true,
  },
  {
    id: 'demo-contact-3',
    name: 'Hanna Bekele',
    shortName: 'Hanna B.',
    initials: 'HB',
    relation: 'Neighbor',
    channelLabel: 'SMS',
    selected: false,
    deliveryStatus: 'disabled',
    isDemo: true,
  },
  {
    id: 'demo-contact-4',
    name: 'Tigist Girma',
    shortName: 'Tigist G.',
    initials: 'TG',
    relation: 'Colleague',
    channelLabel: 'SMS',
    selected: false,
    deliveryStatus: 'disabled',
    isDemo: true,
  },
  {
    id: 'demo-contact-5',
    name: 'Rahel Tesfaye',
    shortName: 'Rahel T.',
    initials: 'RT',
    relation: 'Aunt',
    channelLabel: 'SMS',
    selected: false,
    deliveryStatus: 'disabled',
    isDemo: true,
  },
];
