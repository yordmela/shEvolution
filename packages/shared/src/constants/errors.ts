export const ErrorCodes = {
  UNAUTHORIZED: 'UNAUTHORIZED',
  AUTH_NOT_CONFIGURED: 'AUTH_NOT_CONFIGURED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION: 'VALIDATION',
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  RATE_LIMITED: 'RATE_LIMITED',
  LOCKOUT: 'LOCKOUT',
  STORAGE_ERROR: 'STORAGE_ERROR',
  CUSTODY_INVALID: 'CUSTODY_INVALID',
  JOB_FAILED: 'JOB_FAILED',
  UNSUPPORTED_LANG: 'UNSUPPORTED_LANG',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  INTERNAL: 'INTERNAL',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

export type ApiErrorBody = {
  error: {
    code: ErrorCode | string;
    message: string;
    details: unknown;
  };
};
