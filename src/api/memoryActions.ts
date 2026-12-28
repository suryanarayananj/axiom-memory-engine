import { getActiveMemory, hybridSearch, listMemories, listTopics, logMemoryEvent, renameTopic, softDeleteMemory } from "../db/memoryRepo.js";
import { embedText } from "../embeddings/minilm.js";
import { enqueueIngestion } from "../queue/memoryQueue.js";
import { normalizeTopic, type Memory, type MemoryCategory, type MemoryEvent, type SearchResult, type TopicSummary } from "../types/memory.js";
import { emitUserEvent } from "./sse.js";

export async function ingestText(
  userId: string,
  text: string,
  topic?: string,
): Promise<{ jobId: string; status: "queued" }> {
  return enqueueIngestion(userId, text, topic);
}

export async function searchMemories(
  userId: string,
  query: string,
  limit = 5,
  topic?: string,
): Promise<SearchResult[]> {
  const embedding = await embedText(query);
  return hybridSearch(userId, query, embedding, limit, topic);
}

export async function listUserMemories(
  userId: string,
  category?: MemoryCategory,
  topic?: string,
): Promise<Memory[]> {
  return listMemories(userId, category, topic);
}

export async function listUserTopics(userId: string): Promise<TopicSummary[]> {
  return listTopics(userId);
}

export async function renameUserTopic(
  userId: string,
  fromTopic: string,
  toTopic: string,
): Promise<{ from: string; to: string; updated: number }> {
  const from = normalizeTopic(fromTopic);
  const to = normalizeTopic(toTopic);
  const updated = await renameTopic(userId, from, to);
  emitUserEvent(userId, "topic_renamed", { from, to, updated });
  return { from, to, updated };
}

export async function deleteUserMemory(userId: string, memoryId: string): Promise<MemoryEvent | null> {
  const existing = await getActiveMemory(userId, memoryId);
  if (!existing) {
    return null;
  }
  const deleted = await softDeleteMemory(userId, memoryId);
  if (!deleted) {
    return null;
  }
  const event = await logMemoryEvent({
    userId,
    memoryId,
    action: "DELETE",
    previousContent: existing.content,
    newContent: null,
    reason: "Deleted by user",
  });
  emitUserEvent(userId, "memory_event", {
    action: event.action,
    memoryId: event.memoryId,
    previousContent: event.previousContent,
    newContent: event.newContent,
    reason: event.reason,
  });
  return event;
}
