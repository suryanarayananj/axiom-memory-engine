import { useState } from "react";
import { Check, Copy, X } from "lucide-react";

type McpConfigModalProps = {
  userId: string;
  apiUrl: string;
  onClose: () => void;
};

function CopyBlock({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setCopyError("");
      setCopied(true);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      document.body.appendChild(area);
      area.select();
      const copiedWithCommand = document.execCommand("copy");
      area.remove();
      if (!copiedWithCommand) {
        setCopied(false);
        setCopyError("Copy failed");
        return;
      }
      setCopyError("");
      setCopied(true);
    }
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-medium text-zinc-100">{label}</h3>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2 py-1 text-xs text-zinc-200"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {hint ? <p className="mb-2 text-xs text-zinc-500">{hint}</p> : null}
      {copyError ? <p className="mb-2 text-xs text-rose-300">{copyError}</p> : null}
      <p className="break-all rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-200">{value}</p>
    </div>
  );
}

export function McpConfigModal({ userId, apiUrl, onClose }: McpConfigModalProps) {
  const mcpUrl = `${apiUrl.replace(/\/$/, "")}/mcp?user_id=${encodeURIComponent(userId)}`;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 p-4">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Connect via MCP</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Copy this URL into Claude. It already includes your id, so this browser and Claude share memory. Other
              visitors get a different id.
            </p>
          </div>
          <button type="button" aria-label="Close MCP config" onClick={onClose} className="text-zinc-400">
            <X className="h-4 w-4" />
          </button>
        </div>
        <CopyBlock
          label="Server URL"
          value={mcpUrl}
          hint="Claude Desktop → Connectors → Add custom connector. No extra header. No user_id in chat."
        />
      </div>
    </div>
  );
}
