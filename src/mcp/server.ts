import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { MemoryCategorySchema } from "../types/memory.js";
import { deleteUserMemory, ingestText, listUserMemories, listUserTopics, searchMemories } from "../api/memoryActions.js";

function textResult(payload: unknown, isError = false): {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
} {
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
    ...(isError ? { isError: true } : {}),
  };
}

export function createAxiomMcpServer(): McpServer {
  const server = new McpServer({ name: "axiom", version: "0.1.0" });

  server.registerTool(
    "add_memory",
    {
      description:
        "Save text into Axiom as short facts under a topic folder. Pass topic when the user asks to store or update a named topic (for example career). Omit topic to use general.",
      inputSchema: {
        user_id: z.string().trim().min(1),
        text: z.string().trim().min(1),
        topic: z.string().trim().min(1).max(64).optional(),
      },
    },
    async ({ user_id, text, topic }) => {
      const job = await ingestText(user_id, text, topic);
      return textResult({ jobId: job.jobId, status: job.status, topic: topic ?? "general" });
    },
  );

  server.registerTool(
    "search_memory",
    {
      description: "Search active memories with hybrid vector and keyword retrieval. Optionally limit to one topic.",
      inputSchema: {
        user_id: z.string().trim().min(1),
        query: z.string().trim().min(1),
        limit: z.number().int().min(1).max(20).optional(),
        topic: z.string().trim().min(1).max(64).optional(),
      },
    },
    async ({ user_id, query, limit, topic }) => {
      const memories = await searchMemories(user_id, query, limit ?? 5, topic);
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
      description: "List active memories for a user, optionally filtered by category or topic.",
      inputSchema: {
        user_id: z.string().trim().min(1),
        category: MemoryCategorySchema.optional(),
        topic: z.string().trim().min(1).max(64).optional(),
      },
    },
    async ({ user_id, category, topic }) => {
      const memories = await listUserMemories(user_id, category, topic);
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
      description: "List topic folders for this user with how many active memories each has. Call this when the user asks what topics are in Axiom.",
      inputSchema: {
        user_id: z.string().trim().min(1),
      },
    },
    async ({ user_id }) => {
      const topics = await listUserTopics(user_id);
      return textResult({
        topics: topics.map((item) => ({
          topic: item.topic,
          count: item.count,
        })),
      });
    },
  );

  server.registerTool(
    "delete_memory",
    {
      description: "Soft-delete one active memory owned by the user.",
      inputSchema: {
        user_id: z.string().trim().min(1),
        memory_id: z.string().uuid(),
      },
    },
    async ({ user_id, memory_id }) => {
      const event = await deleteUserMemory(user_id, memory_id);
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
      const server = createAxiomMcpServer();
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
