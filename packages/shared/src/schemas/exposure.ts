import { z } from 'zod';

export const ClueTypeSchema = z.enum([
  'school',
  'workplace',
  'home_area',
  'venue',
  'gym',
  'route',
  'schedule',
  'person_present',
  'vehicle',
  'other',
]);

export const ClueMethodSchema = z.enum([
  'caption',
  'ocr',
  'exif_gps',
  'landmark',
  'visual',
  'timestamp',
]);

export const HarmTypeSchema = z.enum([
  'identity',
  'routine',
  'relationships',
  'whereabouts',
]);

export const RiskSchema = z.enum(['low', 'medium', 'high']);

export const FixTypeSchema = z.enum([
  'delete',
  'archive',
  'remove_geotag',
  'crop',
  'restrict_audience',
  'camera_location_off',
  'delay_posting',
]);

export const FragmentSchema = z.object({
  id: z.string(),
  post_ref: z.string(),
  clue_type: ClueTypeSchema,
  value: z.string(),
  method: ClueMethodSchema,
  confidence: z.number().min(0).max(1),
  posted_at: z.string().optional(),
});

export const FixSchema = z.object({
  type: FixTypeSchema,
  target: z.string(),
  instruction: z.string(),
});

export const InferenceSchema = z.object({
  id: z.string(),
  from: z.array(z.string()).min(1),
  conclusion: z.string(),
  harm_type: HarmTypeSchema,
  risk: RiskSchema,
  fix: FixSchema,
  status: z.enum(['open', 'fixed', 'dismissed']).optional(),
});

/** SRS §3.3 Exposure Chain structured output */
export const ExposureChainSchema = z.object({
  fragments: z.array(FragmentSchema),
  inferences: z.array(InferenceSchema),
});

export type ClueType = z.infer<typeof ClueTypeSchema>;
export type ClueMethod = z.infer<typeof ClueMethodSchema>;
export type HarmType = z.infer<typeof HarmTypeSchema>;
export type Risk = z.infer<typeof RiskSchema>;
export type FixType = z.infer<typeof FixTypeSchema>;
export type Fragment = z.infer<typeof FragmentSchema>;
export type Inference = z.infer<typeof InferenceSchema>;
export type ExposureChain = z.infer<typeof ExposureChainSchema>;
