/**
 * LLMProvider adapter — all routes/services call this, never SDKs directly.
 * Implement gemini.ts (primary) and openai.ts (moderation / fallback).
 */
import type { Lang } from '@biruh-enat/shared';

export type ChatMessage = { role: 'user' | 'assistant' | 'system'; content: string };

export type StructuredResult<T> = { data: T; raw?: string };

export interface LLMProvider {
  chat(input: {
    lang: Lang;
    messages: ChatMessage[];
    system?: string;
  }): AsyncIterable<string> | Promise<string>;

  vision(input: {
    prompt: string;
    images: Array<{ mime: string; bytes: Buffer }>;
  }): Promise<string>;

  embed(input: { texts: string[] }): Promise<number[][]>;

  structured<T>(input: {
    system: string;
    user: string;
    schemaName: string;
    /** JSON Schema or Zod-to-json — provider-specific wiring in impl */
    schema: unknown;
    images?: Array<{ mime: string; bytes: Buffer }>;
  }): Promise<StructuredResult<T>>;
}

let active: LLMProvider | null = null;

export function setLLMProvider(provider: LLMProvider) {
  active = provider;
}

export function getLLMProvider(): LLMProvider {
  if (!active) {
    throw new Error('LLMProvider not configured — call setLLMProvider at boot');
  }
  return active;
}
