import { useEffect, useState } from "react";
import axiomLogo from "./assets/axiom_logo.png";
import { ColdStartBanner } from "./components/ColdStartBanner";
import { DemoChat } from "./components/DemoChat";
import { McpConfigModal } from "./components/McpConfigModal";
import { TopicSidebar } from "./components/TopicSidebar";
import {
  API_URL,
  connectStream,
  fetchHealth,
  getUserId,
  subscribePipeline,
  type Health,
} from "./lib/api";

function healthyNow(health: Health | null, failed: boolean): boolean {
  return !failed && health?.status === "ok" && health.embeddings === "ready";
}

export default function App() {
  const userId = getUserId();
  const [health, setHealth] = useState<Health | null>(null);
  const [healthFailed, setHealthFailed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState("general");
  const healthy = healthyNow(health, healthFailed);

  useEffect(() => {
    let cancelled = false;
    const poll = async (): Promise<void> => {
      try {
        const next = await fetchHealth();
        if (!cancelled) {
          setHealth(next);
          setHealthFailed(false);
        }
      } catch {
        if (!cancelled) {
          setHealthFailed(true);
        }
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    connectStream(userId);
    return subscribePipeline((item) => {
      if (item.kind === "topic") {
        setSelectedTopic((current) => (current === item.from ? item.to : current));
        setRefreshKey((value) => value + 1);
        return;
      }
      if (item.kind === "memory" || (item.kind === "job" && (item.status === "completed" || item.status === "failed"))) {
        setRefreshKey((value) => value + 1);
      }
    });
  }, [userId]);

  const dotClass = healthy ? "bg-emerald-400" : healthFailed || health?.status === "degraded" ? "bg-rose-400" : "bg-amber-300";

  return (
    <div className="flex h-full flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {healthy ? null : <ColdStartBanner />}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-4">
        <div className="flex items-center gap-3">
          <img src={axiomLogo} alt="Axiom" className="h-10 w-10 rounded-lg object-cover" />
          <p className="text-2xl font-semibold tracking-tight text-zinc-50">Axiom</p>
          <span className={`h-2.5 w-2.5 rounded-full ${dotClass}`} aria-label={healthy ? "healthy" : "unhealthy"} />
        </div>
        <button
          type="button"
          onClick={() => setMcpOpen(true)}
          className="rounded-full bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-950"
        >
          Connect via MCP
        </button>
      </header>
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <TopicSidebar
          userId={userId}
          refreshKey={refreshKey}
          selectedTopic={selectedTopic}
          onSelectTopic={setSelectedTopic}
          onRenamedTopic={(from, to) => {
            setSelectedTopic((current) => (current === from ? to : current));
            setRefreshKey((value) => value + 1);
          }}
        />
        <DemoChat
          key={userId}
          userId={userId}
          healthy={healthy}
          topic={selectedTopic}
          onRenamedTopic={(from, to) => {
            setSelectedTopic((current) => (current === from ? to : current));
            setRefreshKey((value) => value + 1);
          }}
        />
      </main>
      {mcpOpen ? <McpConfigModal userId={userId} apiUrl={API_URL} onClose={() => setMcpOpen(false)} /> : null}
    </div>
  );
}
