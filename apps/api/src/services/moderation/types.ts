export type ModerationLabel = {
  category: "sexual" | "violence" | "weapon" | "gore" | "other";
  label: string;
  score: number;
  flagged: boolean;
};

export type ScanResult = {
  provider: "openai" | "gemini" | "demo";
  model?: string;
  labels: ModerationLabel[];
  raw?: unknown;
  flagged: boolean;
};
