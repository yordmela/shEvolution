/**
 * LLMProvider adapter — all routes/services call this, never SDKs directly.
 * Working chat/vision/embed/structured signatures used by current routers.
 */
export type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

export type VisionPart =
  | { type: "text"; text: string }
  | { type: "image"; mimeType: string; data: Buffer };

export type StreamHandlers = {
  onToken?: (token: string) => void;
};

export type LLMProvider = {
  chat(
    messages: ChatMessage[],
    opts?: { system?: string; temperature?: number } & StreamHandlers,
  ): Promise<{ text: string }>;
  vision(
    parts: VisionPart[],
    opts?: { system?: string; temperature?: number },
  ): Promise<{ text: string }>;
  embed(texts: string[]): Promise<number[][]>;
  structured<T>(
    messages: ChatMessage[],
    schema: Record<string, unknown>,
    opts?: {
      system?: string;
      temperature?: number;
      images?: Array<{ mimeType: string; data: Buffer }>;
    },
  ): Promise<T>;
};

let active: LLMProvider | null = null;

export function setLLMProvider(provider: LLMProvider) {
  active = provider;
}

export function getLLMProvider(): LLMProvider {
  if (!active) {
    throw new Error("LLMProvider not configured — call setLLMProvider at boot");
  }
  return active;
}
