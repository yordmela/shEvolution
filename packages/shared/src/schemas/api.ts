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

export const EvidenceUploadMetaSchema = z.object({
  sha256: z.string().length(64),
  deviceTime: z.string(),
  mime: z.string(),
  source: z.enum(['upload', 'screenshot', 'recording', 'export']),
});

export const EvidenceSourceSchema = z.enum([
  'upload',
  'screenshot',
  'recording',
  'export',
]);

const HashSchema = z.string().regex(/^[a-f0-9]{64}$/i);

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
export type TakedownChannel = z.infer<typeof TakedownChannelSchema>;
export type AlertRequest = z.infer<typeof AlertRequestSchema>;
