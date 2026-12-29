import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { sendChat, type SearchHit } from "../lib/api";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  memoriesUsed?: SearchHit[];
};

type DemoChatProps = {
  userId: string;
  healthy: boolean;
  topic: string;
  onRenamedTopic: (from: string, to: string) => void;
};

export function DemoChat({ userId, healthy, topic, onRenamedTopic }: DemoChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) {
      return;
    }
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  async function onSend(): Promise<void> {
    const message = draft.trim();
    if (!message || busy || !healthy) {
      return;
    }
    setDraft("");
    setBusy(true);
    setError("");
    try {
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text: message }]);
      const response = await sendChat(userId, message, topic);
      if (response.renamedTopic) {
        onRenamedTopic(response.renamedTopic.from, response.renamedTopic.to);
      }
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "assistant", text: response.reply, memoriesUsed: response.memoriesUsed },
      ]);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Chat failed");
    } finally {
      setBusy(false);
    }
  }

  const canSend = healthy && !busy && draft.trim().length > 0;

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-zinc-950">
      <div ref={scrollerRef} className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-64 items-center justify-center px-4">
            <p className="text-center text-2xl font-medium text-zinc-200">Add a memory, or change one</p>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
            {messages.map((message) => (
              <article key={message.id} className={message.role === "user" ? "flex justify-end" : ""}>
                {message.role === "user" ? (
                  <div className="max-w-[80%] rounded-3xl bg-zinc-800 px-4 py-2.5 text-[15px] leading-relaxed text-zinc-100">
                    {message.text}
                  </div>
                ) : (
                  <div className="text-[15px] leading-relaxed text-zinc-100">
                    <p className="whitespace-pre-wrap">{message.text}</p>
                    {message.memoriesUsed ? (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-xs text-zinc-400">Memories used</summary>
                        <ul className="mt-2 space-y-1">
                          {message.memoriesUsed.length === 0 ? (
                            <li className="text-xs text-zinc-500">No memories retrieved for this turn.</li>
                          ) : (
                            message.memoriesUsed.map((memory) => (
                              <li key={memory.id} className="rounded-lg bg-zinc-900 px-2 py-1 text-xs text-zinc-300">
                                <span className="mr-2 text-zinc-500">{memory.rrfScore.toFixed(3)}</span>
                                {memory.content}
                              </li>
                            ))
                          )}
                        </ul>
                      </details>
                    ) : null}
                  </div>
                )}
              </article>
            ))}
            {busy ? <p className="text-sm text-zinc-500">Thinking…</p> : null}
          </div>
        )}
      </div>
      <div className="px-4 pb-6">
        {error ? <p className="mx-auto mb-2 max-w-3xl text-xs text-rose-300">{error}</p> : null}
        <form
          className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-3xl border border-zinc-700 bg-zinc-900 px-3 py-2 shadow-lg shadow-black/20"
          onSubmit={(event) => {
            event.preventDefault();
            void onSend();
          }}
        >
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void onSend();
              }
            }}
            placeholder="Add a memory, or say rename career to work"
            disabled={!healthy || busy}
            rows={1}
            className="max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-zinc-500"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={!canSend}
            className="mb-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-950 disabled:bg-zinc-700 disabled:text-zinc-500"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
