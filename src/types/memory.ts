import { z } from "zod";

export const MemoryCategorySchema = z.enum(["preference", "fact", "project", "goal", "other"]);
export type MemoryCategory = z.infer<typeof MemoryCategorySchema>;

export const MemoryActionSchema = z.enum(["ADD", "UPDATE", "DELETE", "NOOP"]);
export type MemoryAction = z.infer<typeof MemoryActionSchema>;

export const DEFAULT_TOPIC = "general";
export const TopicSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .transform((value) => value.replace(/\s+/g, " ").toLowerCase());

export function normalizeTopic(value?: string | null): string {
  const parsed = TopicSchema.safeParse(value ?? "");
  return parsed.success ? parsed.data : DEFAULT_TOPIC;
}

function cleanTopicPhrase(raw: string | undefined): string | null {
  const trimmed = raw
    ?.replace(/\b(and|then|there|here|please|now)\b[\s\S]*$/i, "")
    .replace(/[.?!,;:]+$/g, "")
    .trim();
  if (!trimmed) {
    return null;
  }
  return normalizeTopic(trimmed);
}

export function inferTopicFromText(text: string): string | null {
  const patterns = [
    /(?:add|save|store|put|update)\b[\s\S]{0,80}?\b(?:to|in|under|into)\s+(?:the\s+)?(?:topic\s+)?([a-z0-9][a-z0-9 \-]{0,62})/i,
    /create(?:\s+a)?(?:\s+new)?\s+topic(?:\s+(?:called|named))?\s+([a-z0-9][a-z0-9 \-]{0,62})/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const topic = cleanTopicPhrase(match?.[1]);
    if (topic) {
      return topic;
    }
  }
  return null;
}

export type TopicRename = { from: string | null; to: string };

export function inferTopicRenameFromText(text: string): TopicRename | null {
  const current = text.match(
    /(?:rename|change|retitle)\s+(?:this|the)\s+topic\s+to\s+(?:the\s+)?(?:topic\s+)?([a-z0-9][a-z0-9 \-]{0,62})/i,
  );
  const currentTo = cleanTopicPhrase(current?.[1]);
  if (currentTo) {
    return { from: null, to: currentTo };
  }
  const named = text.match(
    /(?:rename|change|retitle)\s+(?:the\s+)?(?:topic\s+)?(?:called\s+|named\s+)?([a-z0-9][a-z0-9 \-]{0,62}?)\s+to\s+(?:the\s+)?(?:topic\s+)?([a-z0-9][a-z0-9 \-]{0,62})/i,
  );
  if (named?.[1] && named[2]) {
    const from = cleanTopicPhrase(named[1]);
    const to = cleanTopicPhrase(named[2]);
    if (from && to && from !== to) {
      return { from, to };
    }
  }
  return null;
}

export const MemorySchema = z.object({
  id: z.string().uuid(),
  userId: z.string().min(1),
  content: z.string().min(1),
  category: MemoryCategorySchema,
  topic: z.string().min(1),
  metadata: z.record(z.string(), z.unknown()),
  isActive: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Memory = z.infer<typeof MemorySchema>;

export const MemoryEventSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().min(1),
  memoryId: z.string().uuid().nullable(),
  action: MemoryActionSchema,
  previousContent: z.string().nullable(),
  newContent: z.string().nullable(),
  reason: z.string().nullable(),
  createdAt: z.date(),
});
export type MemoryEvent = z.infer<typeof MemoryEventSchema>;

export const SearchResultSchema = z.object({
  id: z.string().uuid(),
  content: z.string(),
  category: MemoryCategorySchema,
  topic: z.string().min(1),
  rrfScore: z.number(),
  updatedAt: z.date(),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;

export const SimilarMemorySchema = z.object({
  id: z.string().uuid(),
  content: z.string(),
  category: MemoryCategorySchema,
  topic: z.string().min(1),
  similarity: z.number(),
});

export const TopicSummarySchema = z.object({
  topic: z.string().min(1),
  count: z.number().int().nonnegative(),
});
export type TopicSummary = z.infer<typeof TopicSummarySchema>;
export type SimilarMemory = z.infer<typeof SimilarMemorySchema>;
