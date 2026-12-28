import { useState } from "react";
import { Send } from "lucide-react";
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
};

export function DemoChat({ userId, healthy, topic }: DemoChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

  return (
    <section className="flex min-h-[70vh] flex-1 flex-col bg-zinc-950 lg:min-h-0 lg:overflow-hidden">
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <p className="text-sm text-zinc-500">Ask something to recall memories and save new ones.</p>
        ) : null}
        {messages.map((message) => (
          <article key={message.id} className={message.role === "user" ? "ml-8" : "mr-8"}>
            <p className="mb-1 text-[11px] uppercase tracking-wide text-zinc-500">{message.role}</p>
            <div
              className={
                message.role === "user"
                  ? "rounded-lg bg-zinc-800 px-3 py-2 text-sm text-zinc-100"
                  : "rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
              }
            >
              {message.text}
            </div>
            {message.memoriesUsed ? (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-emerald-300">Memories Used (RRF Score)</summary>
                <ul className="mt-2 space-y-1">
                  {message.memoriesUsed.length === 0 ? (
                    <li className="text-xs text-zinc-500">No memories retrieved for this turn.</li>
                  ) : (
                    message.memoriesUsed.map((memory) => (
                      <li key={memory.id} className="rounded-md border border-zinc-800 px-2 py-1 text-xs text-zinc-300">
                        <span className="mr-2 rounded bg-emerald-400/15 px-1.5 py-0.5 text-emerald-200">
                          {memory.rrfScore.toFixed(3)}
                        </span>
                        {memory.content}
                      </li>
                    ))
                  )}
                </ul>
              </details>
            ) : null}
          </article>
        ))}
      </div>
      <div className="border-t border-zinc-800 px-4 py-3">
        {error ? <p className="mb-2 text-xs text-rose-300">{error}</p> : null}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void onSend();
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Tell Axiom something, or say add this to career"
            disabled={!healthy || busy}
            className="min-w-0 flex-1 rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none placeholder:text-zinc-600 focus:border-emerald-400"
          />
          <button
            type="submit"
            disabled={!healthy || busy || draft.trim().length === 0}
            className="inline-flex items-center gap-2 rounded-md border border-zinc-700 px-3 py-2 text-sm text-zinc-100 disabled:text-zinc-600"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </div>
    </section>
  );
}
