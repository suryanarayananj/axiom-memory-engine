import request from "supertest";
import type { FastifyInstance } from "fastify";
import { createApp } from "../src/app.js";
import { pool } from "../src/db/client.js";
import { migrate } from "../src/db/migrate.js";
import { insertMemory, listMemories } from "../src/db/memoryRepo.js";
import { redis } from "../src/queue/connection.js";
import { closeMemoryQueue } from "../src/queue/memoryQueue.js";

const userId = "eval-phase6";

function embedding(): number[] {
  const values = Array.from({ length: 384 }, () => 0);
  values[0] = 1;
  return values;
}

describe("REST API", () => {
  let app: FastifyInstance;
  let baseUrl = "";

  beforeAll(async () => {
    await migrate();
    app = await createApp();
    await app.listen({ port: 0, host: "127.0.0.1" });
    const address = app.server.address();
    if (!address || typeof address === "string") {
      throw new Error("Test server did not bind a port");
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
    await pool.query("DELETE FROM memory_events WHERE user_id = $1", [userId]);
    await pool.query("DELETE FROM memories WHERE user_id = $1", [userId]);
  }, 20_000);

  afterAll(async () => {
    await pool.query("DELETE FROM memory_events WHERE user_id = $1", [userId]);
    await pool.query("DELETE FROM memories WHERE user_id = $1", [userId]);
    await app.close();
    await closeMemoryQueue();
    await pool.end();
    redis.disconnect();
  }, 20_000);

  test("GET /api/health reports postgres and redis", async () => {
    const response = await request(baseUrl).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: "ok",
      postgres: "connected",
      redis: "connected",
    });
  });

  test("POST /api/memories/ingest returns 202 queued", async () => {
    const response = await request(baseUrl).post("/api/memories/ingest").send({
      userId,
      text: "User keeps a phase 6 test note",
    });
    expect(response.status).toBe(202);
    expect(response.body.status).toBe("queued");
    expect(typeof response.body.jobId).toBe("string");
  });

  test("GET /api/topics lists topic folders for the user", async () => {
    await insertMemory(userId, "User is planning a backend career", "goal", embedding(), "career");
    await insertMemory(userId, "User likes light mode", "preference", embedding(), "general");
    const response = await request(baseUrl).get("/api/topics").query({ userId });
    expect(response.status).toBe(200);
    const names = (response.body.topics as Array<{ topic: string; count: number }>).map((item) => item.topic);
    expect(names).toEqual(expect.arrayContaining(["career", "general"]));
  });

  test("PATCH /api/topics renames a topic folder for the user", async () => {
    await insertMemory(userId, "User is planning a backend career", "goal", embedding(), "career");
    const response = await request(baseUrl).patch("/api/topics").send({
      userId,
      from: "career",
      to: "work",
    });
    expect(response.status).toBe(200);
    expect(response.body.from).toBe("career");
    expect(response.body.to).toBe("work");
    expect(response.body.updated).toBeGreaterThanOrEqual(1);
    const listed = await request(baseUrl).get("/api/topics").query({ userId });
    const names = (listed.body.topics as Array<{ topic: string }>).map((item) => item.topic);
    expect(names).toContain("work");
    expect(names).not.toContain("career");
  });

  test("GET /api/memories lists an active memory and DELETE removes it", async () => {
    const created = await insertMemory(userId, "User prefers listed facts", "fact", embedding());
    const listed = await request(baseUrl).get("/api/memories").query({ userId });
    expect(listed.status).toBe(200);
    expect(listed.body.memories.some((memory: { id: string }) => memory.id === created.id)).toBe(true);

    const deleted = await request(baseUrl).delete(`/api/memories/${created.id}`).query({ userId });
    expect(deleted.status).toBe(200);
    expect(deleted.body.deleted).toBe(true);

    const remaining = await listMemories(userId);
    expect(remaining.some((memory) => memory.id === created.id)).toBe(false);
  });
});
