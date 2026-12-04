import type { LLMProvider } from "../ai/provider.js";
import { LAW_CHUNKS, type LawChunk } from "./law-seed.js";

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

let cache: LawChunk[] | null = null;

export async function ensureLawEmbeddings(llm: LLMProvider): Promise<LawChunk[]> {
  if (cache?.every((c) => c.embedding)) return cache!;
  const texts = LAW_CHUNKS.map(
    (c) => `${c.instrument} Art. ${c.article}: ${c.text}`,
  );
  const vectors = await llm.embed(texts);
  cache = LAW_CHUNKS.map((c, i) => ({ ...c, embedding: vectors[i] }));
  return cache;
}

function keywordScore(query: string, chunk: LawChunk): number {
  const q = query.toLowerCase();
  const hay = `${chunk.instrument} ${chunk.article} ${chunk.text}`.toLowerCase();
  let score = 0;
  for (const term of [
    "threat",
    "intimidation",
    "computer",
    "message",
    "surveillance",
    "defamation",
    "obscene",
    "indecent",
    "consent",
    "erasure",
    "hate",
    "women",
    "violence",
    "coercion",
    "sextortion",
    "evidence",
    "authentication",
  ]) {
    if (q.includes(term) && hay.includes(term)) score += 1;
  }
  if (q.includes("online") && hay.includes("computer")) score += 1;
  if (q.includes("threat") && chunk.article === "13") score += 2;
  if (q.includes("threat") && chunk.article === "580") score += 1;
  if (q.includes("threat") && chunk.article === "581") score += 1;
  return score;
}

export async function retrieveLaw(
  llm: LLMProvider,
  query: string,
  topK = 5,
  threshold = 0.15,
): Promise<LawChunk[]> {
  // Keyword fallback first (works offline / DEMO without real embeddings)
  const keyed = LAW_CHUNKS.map((c) => ({ c, score: keywordScore(query, c) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.c);
  if (keyed.length) return keyed;

  const chunks = await ensureLawEmbeddings(llm);
  const [q] = await llm.embed([query]);
  if (!q) return chunks.slice(0, topK);

  return chunks
    .map((c) => ({ c, score: cosine(q, c.embedding || []) }))
    .filter((x) => x.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.c);
}

export function formatLawContext(chunks: LawChunk[]): string {
  if (!chunks.length) return "(none retrieved)";
  return chunks
    .map(
      (c) =>
        `[${c.instrument} Art. ${c.article}] ${c.text} (url: ${c.url})`,
    )
    .join("\n");
}

export type Citation = { instrument: string; article: string; url: string };

export function citationsFrom(chunks: LawChunk[]): Citation[] {
  return chunks.map((c) => ({
    instrument: c.instrument,
    article: c.article,
    url: c.url,
  }));
}
