import { db } from '@/lib/firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

export type AiFeature = 'import' | 'paste' | 'tiktok' | 'scan';

// US dollars per million tokens. Claude Haiku 5.5 prices for prompts up to 100K tokens,
// which every Syft prompt is (inputs are capped well below that).
const PRICES: Record<string, { input: number; output: number }> = {
  'claude-haiku-5-5': { input: 0.10, output: 0.50 },
};

// Rows older than this are removed by a Firestore TTL policy on `expireAt`, if one is set up.
const KEEP_DAYS = 90;

interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/** What a call cost, in US dollars. */
export function aiCost(model: string, usage: Usage): number {
  // The API may answer with a dated snapshot id, so match on the start.
  const p = PRICES[model] ?? Object.entries(PRICES).find(([id]) => model.startsWith(id))?.[1];
  if (!p) return 0;
  const input = usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) * 1.25 + (usage.cache_read_input_tokens ?? 0) * 0.1;
  return (input * p.input + usage.output_tokens * p.output) / 1_000_000;
}

/**
 * Saves one AI call's token use to `aiUsage`, for the AI spend card on /admin.
 * Never throws: a failed log must not fail the import.
 */
export async function recordAiUsage(feature: AiFeature, model: string, usage: Usage, userId: string): Promise<void> {
  try {
    await db.collection('aiUsage').add({
      feature,
      model,
      userId,
      inputTokens: usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0),
      outputTokens: usage.output_tokens,
      costUsd: aiCost(model, usage),
      createdAt: FieldValue.serverTimestamp(),
      expireAt: Timestamp.fromMillis(Date.now() + KEEP_DAYS * 86_400_000),
    });
  } catch (err) {
    console.error('[ai-usage] Could not record usage:', err);
  }
}
