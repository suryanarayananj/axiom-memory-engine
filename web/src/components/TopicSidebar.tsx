import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { listTopics, type TopicSummary } from "../lib/api";

type TopicSidebarProps = {
  userId: string;
  refreshKey: number;
  selectedTopic: string;
  onSelectTopic: (topic: string) => void;
};

export function TopicSidebar({ userId, refreshKey, selectedTopic, onSelectTopic }: TopicSidebarProps) {
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async (): Promise<void> => {
      try {
        const result = await listTopics(userId);
        setTopics(result.topics);
        setError("");
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load topics");
      }
    };
    void load();
  }, [userId, refreshKey]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return topics;
    }
    return topics.filter((item) => item.topic.includes(needle));
  }, [topics, query]);

  return (
    <aside className="flex min-h-80 w-full flex-col border-zinc-800 bg-zinc-950 lg:h-full lg:w-72 lg:border-r">
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <p className="text-sm font-semibold text-zinc-100">Topic</p>
        <button
          type="button"
          aria-label={searchOpen ? "Close topic search" : "Search topics"}
          onClick={() => {
            setSearchOpen((open) => !open);
            setQuery("");
          }}
          className="rounded-md p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
        >
          {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
        </button>
      </div>
      {searchOpen ? (
        <div className="px-3 pb-3">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search topics"
            aria-label="Search topics"
            autoFocus
            className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm outline-none placeholder:text-zinc-600 focus:border-emerald-400"
          />
        </div>
      ) : null}
      {error ? <p className="px-3 pb-2 text-xs text-rose-300">{error}</p> : null}
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {visible.length === 0 ? (
          <p className="px-3 py-2 text-sm text-zinc-500">
            {topics.length === 0 ? "No topics yet. Name one in chat to create it." : "No matching topics."}
          </p>
        ) : null}
        {visible.map((item) => {
          const selected = item.topic === selectedTopic;
          return (
            <button
              key={item.topic}
              type="button"
              onClick={() => onSelectTopic(item.topic)}
              className={
                selected
                  ? "flex w-full items-center justify-between rounded-md bg-zinc-800 px-3 py-2 text-left text-sm text-zinc-100"
                  : "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
              }
            >
              <span className="truncate">{item.topic}</span>
              <span className="text-[11px] text-zinc-500">{item.count}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
