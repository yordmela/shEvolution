/** Frontend paths — keep in sync with React Router */
export const WebRoutes = {
  home: '/',
  assistant: '/assistant',
  exposure: '/exposure',
  evidence: '/evidence',
  scan: '/scan',
  sos: '/sos',
  settings: '/settings',
  notes: '/notes',
} as const;

export const EvidenceRoutes = {
  root: WebRoutes.evidence,
  add: `${WebRoutes.evidence}/add`,
  pack: `${WebRoutes.evidence}/pack`,
  detail: (id: string) => `${WebRoutes.evidence}/${encodeURIComponent(id)}`,
  history: (id: string) =>
    `${WebRoutes.evidence}/${encodeURIComponent(id)}/history`,
} as const;

/** API path helpers (relative to /api) */
export const ApiRoutes = {
  health: '/health',
  chat: '/chat',
  tts: '/tts',
  oauthGoogleStart: '/oauth/google/start',
  oauthGoogleCallback: '/oauth/google/callback',
  oauthGoogleStatus: '/oauth/google/status',
  oauthGoogleDemo: '/oauth/google/demo',
  oauthGoogle: '/oauth/google',
  gmailSummary: '/gmail/summary',
  exposureIngest: '/exposure/ingest',
  exposureAnalyze: '/exposure/analyze',
  exposureChain: (batchId: string) => `/exposure/chains/${batchId}`,
  exposureInference: (id: string) => `/exposure/inferences/${id}`,
  evidence: '/evidence',
  evidenceBlob: (id: string) => `/evidence/${id}/blob`,
  evidenceSummary: '/evidence/summary',
  custody: '/custody',
  custodyVerify: '/custody/verify',
  mediaScan: '/media/scan',
  takedown: (evidenceId: string) => `/takedown/${evidenceId}`,
  jobs: (id: string) => `/jobs/${id}`,
  alert: '/alert',
  ussd: '/ussd',
  me: '/me',
} as const;

export const APP_PUBLIC_NAME = 'Daily Notes';
export const APP_INTERNAL_NAME = 'Biruh-Enat';
