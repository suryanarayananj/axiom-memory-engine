import { useEffect, useMemo, useState } from "react";
import { Pencil, Search, X } from "lucide-react";
import { listTopics, renameTopic, type TopicSummary } from "../lib/api";

type TopicSidebarProps = {
  userId: string;
  refreshKey: number;
  selectedTopic: string;
  onSelectTopic: (topic: string) => void;
  onRenamedTopic: (from: string, to: string) => void;
};

export function TopicSidebar({
  userId,
  refreshKey,
  selectedTopic,
  onSelectTopic,
  onRenamedTopic,
}: TopicSidebarProps) {
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [editingTopic, setEditingTopic] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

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

  async function saveRename(from: string): Promise<void> {
    const to = draft.trim();
    if (!to || to.toLowerCase() === from || saving) {
      setEditingTopic(null);
      return;
    }
    setSaving(true);
    try {
      const result = await renameTopic(userId, from, to);
      onRenamedTopic(result.from, result.to);
      setEditingTopic(null);
      setError("");
    } catch (renameError) {
      setError(renameError instanceof Error ? renameError.message : "Could not rename topic");
    } finally {
      setSaving(false);
    }
  }

  return (
    <aside className="flex min-h-0 w-full shrink-0 flex-col overflow-hidden bg-zinc-900 lg:h-full lg:w-64">
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <p className="text-lg font-semibold text-zinc-100">Topic</p>
        <button
          type="button"
          aria-label={searchOpen ? "Close topic search" : "Search topics"}
          onClick={() => {
            setSearchOpen((open) => !open);
            setQuery("");
          }}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        >
          {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
        </button>
      </div>
      {searchOpen ? (
        <div className="px-3 pb-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search topics"
            aria-label="Search topics"
            autoFocus
            className="w-full rounded-lg bg-zinc-800 px-3 py-2 text-sm outline-none placeholder:text-zinc-500 focus:ring-1 focus:ring-zinc-600"
          />
        </div>
      ) : null}
      {error ? <p className="px-3 pb-2 text-xs text-rose-300">{error}</p> : null}
      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
        {visible.length === 0 ? (
          <p className="px-3 py-2 text-sm text-zinc-500">
            {topics.length === 0 ? "No topics yet. Name one in chat to create it." : "No matching topics."}
          </p>
        ) : null}
        {visible.map((item) => {
          const selected = item.topic === selectedTopic;
          const editing = editingTopic === item.topic;
          return (
            <div
              key={item.topic}
              className={
                selected
                  ? "flex w-full items-center gap-1 rounded-lg bg-zinc-800 px-2 py-1.5 text-sm text-zinc-100"
                  : "flex w-full items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800/80"
              }
            >
              {editing ? (
                <input
                  value={draft}
                  aria-label={`Rename topic ${item.topic}`}
                  autoFocus
                  disabled={saving}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => void saveRename(item.topic)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void saveRename(item.topic);
                    }
                    if (event.key === "Escape") {
                      setEditingTopic(null);
                    }
                  }}
                  className="min-w-0 flex-1 rounded-md bg-zinc-950 px-2 py-1 text-sm outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectTopic(item.topic)}
                  className="min-w-0 flex-1 truncate text-left"
                >
                  {item.topic}
                </button>
              )}
              {editing ? null : (
                <button
                  type="button"
                  aria-label={`Edit topic ${item.topic}`}
                  onClick={() => {
                    onSelectTopic(item.topic);
                    setEditingTopic(item.topic);
                    setDraft(item.topic);
                  }}
                  className="rounded-md p-1 text-zinc-500 hover:bg-zinc-700 hover:text-zinc-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              <span className="text-[11px] text-zinc-500">{item.count}</span>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
