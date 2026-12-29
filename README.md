# Axiom: Persistent AI Memory Engine

MCP-native persistent memory for AI agents. One Node process stores durable user facts, resolves contradictions, and serves both a demo UI and a native MCP endpoint.

## Live Demo

- **Demo UI:** https://axiom-memory-engine.vercel.app
- **API Health:** https://axiom-memory-engine.onrender.com/api/health
- **MCP Endpoint:** copy the URL from **Connect via MCP** in the Demo UI (it includes your `user_id`)

The Render free tier sleeps when idle, so the first request can take ~30 seconds. Open the Demo UI, wait for the wake-up banner to clear, then chat or connect Claude. Each browser gets its own memory id; other visitors do not share it.

## Architecture

```mermaid
flowchart LR
  UI["React demo"] --> API["Fastify"]
  Cursor["Cursor / Claude"] --> MCP["/mcp"]
  API --> Queue["BullMQ"]
  MCP --> Queue
  Queue --> Worker["Worker in the same process"]
  Worker --> LLM["Fact extraction and conflict check"]
  Worker --> DB["Postgres + pgvector"]
  API --> DB
  Worker --> Redis["Redis"]
  API --> MiniLM["MiniLM embeddings"]
```

**Stack:** TypeScript, Node.js 20+, Fastify, PostgreSQL (pgvector), BullMQ, Redis, MiniLM, React, Model Context Protocol (MCP).

The API, the MCP server, and the BullMQ worker boot together from `src/index.ts`. Ingest returns `202` immediately while fact extraction and conflict resolution execute asynchronously in the background.

## Engineering highlights

- **Single-process footprint:** Runs Fastify, the `/mcp` server, and the BullMQ worker in one Node process sized for a 512 MB host.
- **Hybrid retrieval:** Combines `pgvector` HNSW semantic search with PostgreSQL `tsvector` full-text search, fused via Reciprocal Rank Fusion ($k = 60$).
- **Conflict resolution gate:** Evaluates candidate facts against existing memories at a cosine similarity threshold of `0.72`—above `0.72`, the LLM adjudicates `ADD`, `UPDATE`, or `NOOP`; at or below `0.72`, the fact is stored directly as new.
- **Local embeddings:** Loads `MiniLM` embeddings once in-process (zero external embedding API cost), while chat and extraction use the configured LLM provider.
- **Native MCP toolset:** Streamable HTTP tools: `add_memory`, `search_memory`, `list_memories`, `list_topics`, `rename_topic`, and `delete_memory`. The connector URL may include `?user_id=` so Claude does not need that argument in chat.
- **Topic folders:** Memories sit under named topics. Rename a topic in the sidebar, in chat (`rename career to work`), or with `rename_topic`.

## Local setup

**Requirements:** Node.js 20+, Docker.

```bash
docker compose up -d
cp .env.example .env
npm install
npm run dev
```

The API listens on `http://localhost:3001`. Verify health:

```bash
curl http://localhost:3001/api/health
```

Start the Demo UI:

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:5173`. Chat to add or change memories, pick a topic on the left, or click **Connect via MCP** to copy a Claude URL that already includes this browser’s `user_id`.

Run tests and production build:

```bash
npm test
npm run build
npm start
```

`npm start` executes `dist/index.js` and loads `.env` when present (cloud hosts such as Render inject environment variables directly).

## MCP configuration

**Cursor** (add to `.cursor/mcp.json`):

*Local:*

```json
{
  "mcpServers": {
    "axiom": {
      "url": "http://localhost:3001/mcp?user_id=YOUR_USER_ID"
    }
  }
}
```

*Live:*

```json
{
  "mcpServers": {
    "axiom": {
      "url": "https://axiom-memory-engine.onrender.com/mcp?user_id=YOUR_USER_ID"
    }
  }
}
```

**Claude Desktop:** Open the Demo UI → **Connect via MCP** → copy **Server URL** (it already has `user_id` in the query). Paste that into **Customize → Connectors → Add custom connector**. No extra header. Do not type `user_id` in chat. Use the same browser that you will demo so Claude and the UI share memory.

## Production deployment

- **Database:** Neon (Serverless PostgreSQL + `pgvector`)
- **Queue / Cache:** Redis Cloud (`noeviction` policy for BullMQ durability)
- **Backend & MCP Server:** Render (`CORS_ORIGIN` pinned to the Vercel origin)
- **Frontend Demo UI:** Vercel (`VITE_API_URL` pointed to the Render URL)
