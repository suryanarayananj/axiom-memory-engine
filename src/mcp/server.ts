import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { MemoryCategorySchema } from "../types/memory.js";
import { deleteUserMemory, ingestText, listUserMemories, listUserTopics, renameUserTopic, searchMemories } from "../api/memoryActions.js";
import { defaultUserIdFromParts, resolveUserId } from "./userId.js";

function textResult(payload: unknown, isError = false): {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
} {
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
    ...(isError ? { isError: true } : {}),
  };
}

const OptionalUserIdSchema = z.string().trim().min(1).optional();

export function defaultUserIdFromRequest(request: FastifyRequest): string | undefined {
  return defaultUserIdFromParts(request.query, request.headers["x-axiom-user-id"]);
}

function missingUserResult() {
  return textResult(
    {
      error: "user_id_required",
      message: "Connect with /mcp?user_id=... from the Axiom site, or pass user_id",
    },
    true,
  );
}

export function createAxiomMcpServer(defaultUserId?: string): McpServer {
  const server = new McpServer({ name: "axiom", version: "0.1.0" });

  server.registerTool(
    "add_memory",
    {
      description:
        "Save text into Axiom as short facts under a topic folder. Pass topic when the user asks to store or update a named topic (for example career). Omit topic to use general. Omit user_id when the connector URL already has user_id.",
      inputSchema: {
        user_id: OptionalUserIdSchema,
        text: z.string().trim().min(1),
        topic: z.string().trim().min(1).max(64).optional(),
      },
    },
    async ({ user_id, text, topic }) => {
      const resolved = resolveUserId(user_id, defaultUserId);
      if (!resolved) {
        return missingUserResult();
      }
      const job = await ingestText(resolved, text, topic);
      return textResult({ jobId: job.jobId, status: job.status, topic: topic ?? "general" });
    },
  );

  server.registerTool(
    "search_memory",
    {
      description:
        "Search active memories with hybrid vector and keyword retrieval. Optionally limit to one topic. Omit user_id when the connector URL already has user_id.",
      inputSchema: {
        user_id: OptionalUserIdSchema,
        query: z.string().trim().min(1),
        limit: z.number().int().min(1).max(20).optional(),
        topic: z.string().trim().min(1).max(64).optional(),
      },
    },
    async ({ user_id, query, limit, topic }) => {
      const resolved = resolveUserId(user_id, defaultUserId);
      if (!resolved) {
        return missingUserResult();
      }
      const memories = await searchMemories(resolved, query, limit ?? 5, topic);
      return textResult({
        memories: memories.map((memory) => ({
          id: memory.id,
          content: memory.content,
          category: memory.category,
          topic: memory.topic,
          rrf_score: memory.rrfScore,
          updated_at: memory.updatedAt.toISOString(),
        })),
      });
    },
  );

  server.registerTool(
    "list_memories",
    {
      description:
        "List active memories for a user, optionally filtered by category or topic. Omit user_id when the connector URL already has user_id.",
      inputSchema: {
        user_id: OptionalUserIdSchema,
        category: MemoryCategorySchema.optional(),
        topic: z.string().trim().min(1).max(64).optional(),
      },
    },
    async ({ user_id, category, topic }) => {
      const resolved = resolveUserId(user_id, defaultUserId);
      if (!resolved) {
        return missingUserResult();
      }
      const memories = await listUserMemories(resolved, category, topic);
      return textResult({
        memories: memories.map((memory) => ({
          id: memory.id,
          user_id: memory.userId,
          content: memory.content,
          category: memory.category,
          topic: memory.topic,
          is_active: memory.isActive,
          created_at: memory.createdAt.toISOString(),
          updated_at: memory.updatedAt.toISOString(),
        })),
      });
    },
  );

  server.registerTool(
    "list_topics",
    {
      description:
        "List topic folders for this user with how many active memories each has. Call this when the user asks what topics are in Axiom. Omit user_id when the connector URL already has user_id.",
      inputSchema: {
        user_id: OptionalUserIdSchema,
      },
    },
    async ({ user_id }) => {
      const resolved = resolveUserId(user_id, defaultUserId);
      if (!resolved) {
        return missingUserResult();
      }
      const topics = await listUserTopics(resolved);
      return textResult({
        topics: topics.map((item) => ({
          topic: item.topic,
          count: item.count,
        })),
      });
    },
  );

  server.registerTool(
    "rename_topic",
    {
      description:
        "Rename a topic folder for this user. Moves all active memories from from_topic to to_topic. Use when the user asks to rename or change a topic name. Omit user_id when the connector URL already has user_id.",
      inputSchema: {
        user_id: OptionalUserIdSchema,
        from_topic: z.string().trim().min(1).max(64),
        to_topic: z.string().trim().min(1).max(64),
      },
    },
    async ({ user_id, from_topic, to_topic }) => {
      const resolved = resolveUserId(user_id, defaultUserId);
      if (!resolved) {
        return missingUserResult();
      }
      const result = await renameUserTopic(resolved, from_topic, to_topic);
      return textResult({
        from_topic: result.from,
        to_topic: result.to,
        updated: result.updated,
      });
    },
  );

  server.registerTool(
    "delete_memory",
    {
      description: "Soft-delete one active memory owned by the user. Omit user_id when the connector URL already has user_id.",
      inputSchema: {
        user_id: OptionalUserIdSchema,
        memory_id: z.string().uuid(),
      },
    },
    async ({ user_id, memory_id }) => {
      const resolved = resolveUserId(user_id, defaultUserId);
      if (!resolved) {
        return missingUserResult();
      }
      const event = await deleteUserMemory(resolved, memory_id);
      if (!event) {
        return textResult({ error: "memory_not_found", message: "No active memory for this user" }, true);
      }
      return textResult({
        deleted: true,
        memory_id: event.memoryId,
        action: event.action,
      });
    },
  );

  return server;
}

export function registerMcp(app: FastifyInstance): void {
  app.route({
    method: ["GET", "POST", "DELETE"],
    url: "/mcp",
    handler: async (request, reply) => {
      reply.hijack();
      const server = createAxiomMcpServer(defaultUserIdFromRequest(request));
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      try {
        await server.connect(transport);
        const body = request.body === undefined ? undefined : request.body;
        await transport.handleRequest(request.raw, reply.raw, body);
      } catch (error) {
        request.log.error({ err: error }, "MCP request failed");
        if (!reply.raw.headersSent) {
          reply.raw.writeHead(500, { "Content-Type": "application/json" });
          reply.raw.end(JSON.stringify({ error: "internal_error", message: "MCP request failed" }));
        } else {
          reply.raw.end();
        }
      } finally {
        await transport.close().catch((closeError: unknown) => {
          request.log.error({ err: closeError }, "Failed to close MCP transport");
        });
        await server.close().catch((closeError: unknown) => {
          request.log.error({ err: closeError }, "Failed to close MCP server");
        });
      }
    },
  });
}
