import { z } from 'zod';
import { SUPPORTED_LANGS } from '../constants/langs.js';

export const LangSchema = z.enum(SUPPORTED_LANGS);

export const JobStatusSchema = z.enum(['queued', 'running', 'done', 'failed']);

export const JobResponseSchema = z.object({
  status: JobStatusSchema,
  resultId: z.string().optional(),
  error: z.string().optional(),
});

export const GmailAlertTypeSchema = z.enum([
  'new_signin',
  'password_change',
  'recovery_change',
  'breach_notice',
  '2fa_change',
  'other',
]);

export const GmailAlertSchema = z.object({
  type: GmailAlertTypeSchema,
  date: z.string(),
  sender: z.string(),
  evidence_snippet: z.string().optional(),
  action: z.string(),
});

export const ChatRequestSchema = z.object({
  lang: LangSchema,
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant', 'system']),
      content: z.string(),
    }),
  ),
});

export const CitationSchema = z.object({
  instrument: z.string(),
  article: z.string(),
  url: z.string().url().or(z.string()),
});

const HashSchema = z.string().regex(/^[a-f0-9]{64}$/i);

export const EvidenceUploadMetaSchema = z.object({
  consent: z.literal(true),
  sha256: HashSchema,
  deviceTime: z.string().datetime({ offset: true }),
  mime: z.string(),
  source: z.enum(['upload', 'screenshot', 'recording', 'export']),
  fileName: z.string().min(1).max(255),
  sizeBytes: z.number().int().nonnegative().max(100 * 1024 * 1024),
  salt: z.string().regex(/^[A-Za-z0-9+/]{22}==$/),
  iv: z.string().regex(/^[A-Za-z0-9+/]{16}$/),
});

export const EvidenceSourceSchema = z.enum([
  'upload',
  'screenshot',
  'recording',
  'export',
]);

export const EvidenceMetadataSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1),
  mime: z.string().min(1),
  sha256: HashSchema,
  chainHash: HashSchema.optional(),
  deviceTime: z.string().optional(),
  receivedAt: z.string(),
  sizeBytes: z.number().int().nonnegative().optional(),
  source: EvidenceSourceSchema,
});

export const CustodyActionSchema = z.enum([
  'added',
  'viewed',
  'exported',
  'shared',
  'scanned',
]);

export const CustodyEntrySchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  evidenceId: z.string().min(1),
  action: CustodyActionSchema,
  actor: z.string().min(1),
  ts: z.string(),
  prevHash: z.string(),
  entryHash: HashSchema,
});

export const EvidenceUploadResponseSchema = z.object({
  id: z.string().min(1),
  sha256: HashSchema,
  chainHash: HashSchema,
  receivedAt: z.string(),
  custody: CustodyEntrySchema.optional(),
});

export const CustodyVerificationSchema = z.object({
  valid: z.boolean(),
  brokenAt: z.string().optional(),
});

export const EvidenceListResponseSchema = z.object({
  items: z.array(EvidenceMetadataSchema),
});

export const EvidenceBlobResponseSchema = z.object({
  id: z.string().min(1),
  sha256: HashSchema,
  mime: z.string().min(1),
  fileName: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
  deviceTime: z.string().optional(),
  receivedAt: z.string(),
  salt: z.string().regex(/^[A-Za-z0-9+/]{22}==$/),
  iv: z.string().regex(/^[A-Za-z0-9+/]{16}$/),
  signedUrl: z.string().url(),
  expiresAt: z.string(),
});

export const CustodyListResponseSchema = z.object({
  entries: z.array(CustodyEntrySchema),
});

export const EvidenceSummaryRequestSchema = z
  .object({
    itemIds: z.array(z.string().min(1)).min(1).max(50),
    userNotes: z.string().max(4000).optional(),
  })
  .strict();

export const EvidenceSummaryResponseSchema = z.object({
  incident_summary: z.string(),
  timeline: z.array(
    z.object({
      date: z.string(),
      event: z.string(),
      item_ids: z.array(z.string()),
    }),
  ),
  categories: z.array(z.string()),
  applicable_provisions: z.array(
    z.object({
      instrument: z.string(),
      article: z.string(),
    }),
  ),
  index: z.array(
    z.object({
      item_id: z.string(),
      description: z.string(),
    }),
  ),
});

export const TakedownChannelSchema = z.object({
  platform: z.string(),
  formUrl: z.string(),
  prefilledText: z.string(),
  channel: z.enum(['form', 'email', 'stopncii']),
});

export const AlertRequestSchema = z.object({
  locationLabel: z.string().min(1).max(120),
  contactIds: z.array(z.string()).max(5).optional(),
});

export type JobResponse = z.infer<typeof JobResponseSchema>;
export type GmailAlert = z.infer<typeof GmailAlertSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type Citation = z.infer<typeof CitationSchema>;
export type EvidenceUploadMeta = z.infer<typeof EvidenceUploadMetaSchema>;
export type EvidenceSource = z.infer<typeof EvidenceSourceSchema>;
export type EvidenceMetadata = z.infer<typeof EvidenceMetadataSchema>;
export type CustodyAction = z.infer<typeof CustodyActionSchema>;
export type CustodyEntry = z.infer<typeof CustodyEntrySchema>;
export type EvidenceUploadResponse = z.infer<typeof EvidenceUploadResponseSchema>;
export type CustodyVerification = z.infer<typeof CustodyVerificationSchema>;
export type EvidenceListResponse = z.infer<typeof EvidenceListResponseSchema>;
export type EvidenceBlobResponse = z.infer<typeof EvidenceBlobResponseSchema>;
export type CustodyListResponse = z.infer<typeof CustodyListResponseSchema>;
export type EvidenceSummaryRequest = z.infer<typeof EvidenceSummaryRequestSchema>;
export type EvidenceSummaryResponse = z.infer<typeof EvidenceSummaryResponseSchema>;
export type TakedownChannel = z.infer<typeof TakedownChannelSchema>;
export type AlertRequest = z.infer<typeof AlertRequestSchema>;
