"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Layout from "@/components/Layout";

const PLATFORMS = [
  { key: "youtube", label: "YouTube" },
  { key: "instagram", label: "Instagram Reels" },
  { key: "facebook", label: "Facebook Reels" },
];

export default function NewVideoPage() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [prompt, setPrompt] = useState("");
  const [platforms, setPlatform] = useState<string[]>(["youtube"]);
  const [targetSeconds, setTargetSeconds] = useState(45);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function togglePlatform(key: string) {
    setPlatform((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, prompt, platforms, targetSeconds }),
      });
      if (!res.ok) throw new Error("Failed to create job");
      const data = await res.json();
      router.push(`/jobs/${data.job.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm text-slate-400 hover:text-slate-200">
          ← Back
        </Link>
        <h1 className="mt-2 text-2xl font-bold">New Video Job</h1>
        <p className="text-sm text-slate-400">
          Provide a topic and optional direction. The pipeline will generate a script,
          voiceover, scene prompts, and metadata — all for your review before anything
          publishes.
        </p>

        <form onSubmit={submit} className="card mt-6 p-5">
          <label className="text-sm font-medium text-slate-300">Topic / Title</label>
          <input
            className="input mt-1"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. 5 surprising facts about space"
            required
          />

          <label className="mt-4 block text-sm font-medium text-slate-300">
            Additional Direction (optional)
          </label>
          <textarea
            className="textarea mt-1"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Tone, style, target audience, CTA..."
          />

          <label className="mt-4 block text-sm font-medium text-slate-300">
            Target Platforms
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {PLATFORMS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => togglePlatform(p.key)}
                className={`rounded-xl px-3 py-2 text-sm font-medium ring-1 transition ${
                  platforms.includes(p.key)
                    ? "bg-indigo-500/15 text-indigo-300 ring-indigo-500/40"
                    : "bg-slate-800 text-slate-300 ring-slate-700 hover:bg-slate-700"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <label className="mt-4 block text-sm font-medium text-slate-300">
            Target Duration: {targetSeconds}s
          </label>
          <input
            type="range"
            min={15}
            max={120}
            step={5}
            value={targetSeconds}
            onChange={(e) => setTargetSeconds(Number(e.target.value))}
            className="mt-2 w-full accent-indigo-500"
          />

          {error && <div className="mt-4 rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-300 ring-1 ring-rose-500/30">{error}</div>}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary mt-5 w-full"
          >
            {loading ? "Creating…" : "Create Job"}
          </button>
        </form>
      </div>
    </Layout>
  );
}