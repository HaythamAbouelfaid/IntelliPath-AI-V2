"use client";

import { useState } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    type: "upload" | "paste";
    file?: File;
    transcriptText?: string;
  }) => Promise<void>;
};

export default function TranscriptFallbackModal({
  open,
  onClose,
  onSubmit,
}: Props) {
  const [mode, setMode] = useState<"upload" | "paste">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleSubmit() {
    setLoading(true);
    await onSubmit({
      type: mode,
      file: file || undefined,
      transcriptText: text || undefined,
    });
    setLoading(false);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg bg-white rounded-lg p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-2">
          Transcript Required
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          This video does not have an accessible transcript.
          Upload the audio or paste the transcript to continue.
        </p>

        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setMode("upload")}
            className={`px-3 py-1 rounded ${
              mode === "upload"
                ? "bg-black text-white"
                : "bg-gray-200"
            }`}
          >
            Upload Audio
          </button>
          <button
            onClick={() => setMode("paste")}
            className={`px-3 py-1 rounded ${
              mode === "paste"
                ? "bg-black text-white"
                : "bg-gray-200"
            }`}
          >
            Paste Transcript
          </button>
        </div>

        {mode === "upload" && (
          <input
            type="file"
            accept="audio/*"
            onChange={(e) =>
              setFile(e.target.files?.[0] || null)
            }
            className="mb-4"
          />
        )}

        {mode === "paste" && (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste the full transcript here..."
            className="w-full h-40 border rounded p-2 text-sm"
          />
        )}

        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm bg-gray-200 rounded"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-4 py-2 text-sm bg-black text-white rounded"
          >
            {loading ? "Processing..." : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
