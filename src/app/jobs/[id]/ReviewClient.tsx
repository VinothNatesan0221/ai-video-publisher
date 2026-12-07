"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Video,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Calendar,
  Clock,
  AlertCircle,
  MessageSquare,
  Copy,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Download,
  Play,
} from "lucide-react";
import StatusBadge from "@/components/StatusBadge";

interface Scene {
  index: number;
  durationSec: number;
  visualPrompt: string;
  camera: string;
  motion: string;
  textOverlay?: string;
}

interface Job {
  id: string;
  topic: string;
  prompt?: string | null;
  script?: string | null;
  voiceover?: string | null;
  scenePrompts: Scene[];
  metadata: {
    title?: string;
    description?: string;
    tags?: string[];
    hashtags?: string[];
  } | null;
  status: string;
  videoUrl?: string | null;
  previewUrl?: string | null;
  scheduledFor?: string | null;
  platforms: string[];
  platformsJson: any;
  youtubeVideoId?: string | null;
  metaPostId?: string | null;
  rejectionReason?: string | null;
  error?: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function ReviewClient({ job: initialJob }: { job: Job }) {
  const router = useRouter();
  const [job, setJob] = useState<Job>(initialJob);
  const [loading, setLoading] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState({
    title: job.metadata?.title || "",
    description: job.metadata?.description || "",
    tags: (job.metadata?.tags || []).join(", "),
    hashtags: (job.metadata?.hashtags || []).join(", "),
  });
  const [showScenes, setShowScenes] = useState(true);
  const [showMetadata, setShowMetadata] = useState(true);
  const [showScript, setShowScript] = useState(false);
  const [showVoiceover, setShowVoiceover] = useState(false);

  async function callAction(action: string, body?: any) {
    setLoading(action);
    try {
      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...body }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Action failed");
      const data = await res.json();
      setJob(data.job);
      return data;
    } catch (err) {
      alert(err instanceof Error ? err.message : "Action failed");
    } finally {
      setLoading(null);
    }
  }

  async function handleApprove() {
    await callAction("update-status", { status: "approved" });
  }

  async function handleReject() {
    const reason = prompt("Rejection reason (optional):");
    if (reason === null) return;
    await callAction("update-status", { status: "rejected", rejectionReason: reason });
  }

  async function handleRegenerate() {
    if (!confirm("Regenerate script, voiceover, scenes, and metadata?")) return;
    await callAction("generate-content");
  }

  async function handleAssemble() {
    if (!confirm("Assemble video from scenes?")) return;
    await callAction("assemble-video");
  }

  async function handlePublish() {
    const platforms = prompt("Platforms (comma-separated, e.g. youtube,instagram):", job.platforms.join(","));
    if (!platforms) return;
    const plan = {
      platforms: platforms.split(",").map((p) => p.trim()),
      accountId: "default",
      title: editData.title,
      description: editData.description,
      tags: editData.tags.split(",").map((t) => t.trim()).filter(Boolean),
      privacy: "unlisted",
    };
    setLoading("publish");
    try {
      const res = await fetch(`/api/publish/${job.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", plan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Publish failed");
      alert("Published! " + data.results.map((r: any) => r.url).join(", "));
      setJob({ ...job, status: "published" });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setLoading(null);
    }
  }

  async function handleSchedule() {
    const when = prompt("Schedule for (ISO datetime, e.g. 2025-12-25T10:00:00):");
    if (!when) return;
    const platforms = prompt("Platforms (comma-separated):", job.platforms.join(","));
    if (!platforms) return;
    const plan = {
      platforms: platforms.split(",").map((p) => p.trim()),
      accountId: "default",
      title: editData.title,
      description: editData.description,
      tags: editData.tags.split(",").map((t) => t.trim()).filter(Boolean),
      privacy: "unlisted",
    };
    setLoading("schedule");
    try {
      const res = await fetch(`/api/publish/${job.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "schedule", plan, scheduledFor: when }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Schedule failed");
      alert(data.message);
      setJob({ ...job, status: "publishing", scheduledFor: when });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Schedule failed");
    } finally {
      setLoading(null);
    }
  }

  async function saveMetadata() {
    const md = {
      title: editData.title,
      description: editData.description,
      tags: editData.tags.split(",").map((t) => t.trim()).filter(Boolean),
      hashtags: editData.hashtags.split(",").map((t) => t.trim()).filter(Boolean),
    };
    await callAction("update-status", { metadata: md });
    setEditing(false);
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text);
  }

  const isPending = job.status === "pending_review";
  const isApproved = job.status === "approved";
  const isPublished = job.status === "published";
  const isRejected = job.status === "rejected";

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/jobs" className="text-sm text-slate-400 hover:text-slate-200">
            ← Review Queue
          </Link>
          <h1 className="mt-1 text-xl font-bold truncate">{job.topic}</h1>
          <p className="text-xs text-slate-400">{new Date(job.createdAt).toLocaleString()}</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={job.status} />
        </div>
      </div>

      {/* Video preview */}
      {(job.videoUrl || job.previewUrl) && (
        <div className="card video-card">
          <video
            controls
            className="w-full"
            src={job.videoUrl || job.previewUrl!}
            poster={job.previewUrl || undefined}
          />
        </div>
      )}

      {/* Action bar — the approval workflow */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Draft / Pending Review actions */}
          {job.status === "draft" && (
            <>
              <button onClick={() => callAction("generate-content")} disabled={loading !== null} className="btn btn-primary">
                {loading === "generate-content" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Generate Content</>}
              </button>
              <button onClick={() => callAction("assemble-video")} disabled={loading !== null || !job.script} className="btn btn-secondary">
                {loading === "assemble-video" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Assemble Video</>}
              </button>
            </>
          )}

          {job.status === "pending_review" && !job.videoUrl && job.script && (
            <button onClick={handleAssemble} disabled={loading !== null} className="btn btn-secondary">
              {loading === "assemble-video" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Assemble Video</>}
            </button>
          )}

          {job.status === "pending_review" && job.videoUrl && (
            <>
              <button onClick={handleApprove} disabled={loading !== null} className="btn btn-success">
                {loading === "update-status" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Approve & Publish</>}
              </button>
              <button onClick={handleReject} disabled={loading !== null} className="btn btn-danger">
                {loading === "update-status" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Reject</>}
              </button>
            </>
          )}

          {/* Approved state — ready to publish or schedule */}
          {job.status === "approved" && (
            <>
              <button onClick={handlePublish} disabled={loading !== null} className="btn btn-primary">
                {loading === "publish" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Publish Now</>}
              </button>
              <button onClick={handleSchedule} disabled={loading !== null} className="btn btn-secondary">
                <Calendar className="h-4 w-4" /> Schedule
              </button>
            </>
          )}

          {/* Rejected / Published — secondary actions */}
          {job.status === "rejected" && (
            <button onClick={handleRegenerate} disabled={loading !== null} className="btn btn-primary">
              {loading === "generate-content" ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Regenerate</>}
            </button>
          )}

          {job.status === "published" && (
            <a href={`/jobs/${job.id}`} className="btn btn-secondary">
              <CheckCircle2 className="h-4 w-4" /> Published
            </a>
          )}

          {/* Edit metadata button */}
          <button onClick={() => setEditing(!editing)} className="btn btn-ghost">
            <Edit3 className="h-4 w-4" /> {editing ? "Cancel" : "Edit Metadata"}
          </button>
        </div>

        {/* Edit metadata inline */}
        {editing && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              className="input"
              placeholder="Title"
              value={editData.title}
              onChange={(e) => setEditData({ ...editData, title: e.target.value })}
            />
            <textarea
              className="textarea sm:col-span-2"
              rows={3}
              placeholder="Description"
              value={editData.description}
              onChange={(e) => setEditData({ ...editData, description: e.target.value })}
            />
            <input
              className="input sm:col-span-2"
              placeholder="Tags (comma-separated)"
              value={editData.tags}
              onChange={(e) => setEditData({ ...editData, tags: e.target.value })}
            />
            <input
              className="input sm:col-span-2"
              placeholder="Hashtags (comma-separated)"
              value={editData.hashtags}
              onChange={(e) => setEditData({ ...editData, hashtags: e.target.value })}
            />
            <button onClick={saveMetadata} disabled={loading !== null} className="btn btn-primary">
              Save
            </button>
          </div>
        )}
      </div>

      {/* Rejection reason */}
      {job.rejectionReason && (
        <div className="card p-4 border-rose-500/30 bg-rose-500/5">
          <div className="flex items-center gap-2 text-rose-300">
            <AlertCircle className="h-5 w-5" />
            <span className="font-medium">Rejection reason:</span>
          </div>
          <p className="mt-1 text-sm">{job.rejectionReason}</p>
        </div>
      )}

      {/* Error */}
      {job.error && (
        <div className="card p-4 border-rose-500/30 bg-rose-500/5">
          <div className="flex items-center gap-2 text-rose-300">
            <AlertCircle className="h-5 w-5" />
            <span className="font-medium">Error:</span>
          </div>
          <p className="mt-1 text-sm font-mono text-xs">{job.error}</p>
        </div>
      )}

      {/* Metadata */}
      {job.metadata && showMetadata && (
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Platform Metadata</h3>
            <button onClick={() => setShowMetadata(!showMetadata)} className="btn btn-ghost text-xs">
              {showMetadata ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs text-slate-400">Title</label>
              <div className="text-sm font-medium">{job.metadata.title || "—"}</div>
            </div>
            <div>
              <label className="text-xs text-slate-400">Description</label>
              <div className="text-sm text-slate-300 line-clamp-3">{job.metadata.description || "—"}</div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-400">Tags</label>
              <div className="flex flex-wrap gap-1.5">
                {(job.metadata.tags || []).map((t: string) => (
                  <span key={t} className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300 ring-1 ring-slate-700">
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-400">Hashtags</label>
              <div className="flex flex-wrap gap-1.5">
                {(job.metadata.hashtags || []).map((t: string) => (
                  <span key={t} className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-xs text-indigo-300 ring-1 ring-indigo-500/30">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Script */}
      {job.script && (
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Script</h3>
            <button onClick={() => setShowScript(!showScript)} className="btn btn-ghost text-xs">
              {showScript ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
          {showScript && (
            <div className="mt-3 p-3 rounded-xl bg-slate-900/50 font-mono text-sm whitespace-pre-wrap text-slate-200">
              {job.script}
            </div>
          )}
        </div>
      )}

      {/* Voiceover */}
      {job.voiceover && (
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Voiceover (TTS-ready)</h3>
            <button onClick={() => setShowVoiceover(!showVoiceover)} className="btn btn-ghost text-xs">
              {showVoiceover ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
          {showVoiceover && (
            <div className="mt-3 p-3 rounded-xl bg-slate-900/50 font-mono text-sm whitespace-pre-wrap text-slate-200">
              {job.voiceover}
            </div>
          )}
        </div>
      )}

      {/* Scene prompts */}
      {job.scenePrompts.length > 0 && showScenes && (
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Scene Prompts ({job.scenePrompts.length})</h3>
            <button onClick={() => setShowScenes(!showScenes)} className="btn btn-ghost text-xs">
              {showScenes ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {job.scenePrompts.map((s: Scene) => (
              <div key={s.index} className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono">#{s.index + 1}</span>
                  <span>•</span>
                  <span>{s.durationSec}s</span>
                  <span>•</span>
                  <span>{s.camera}</span>
                  <span>•</span>
                  <span>{s.motion}</span>
                </div>
                <div className="mt-2 text-sm text-slate-300">{s.visualPrompt}</div>
                {s.textOverlay && (
                  <div className="mt-1 text-xs text-slate-400">
                    Overlay: <span className="text-slate-300 font-mono">{s.textOverlay}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Published links */}
      {(job.youtubeVideoId || job.metaPostId) && (
        <div className="card p-4">
          <h3 className="font-semibold">Published Links</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {job.youtubeVideoId && (
              <a
                href={`https://www.youtube.com/watch?v=${job.youtubeVideoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost"
              >
                <ExternalLink className="h-4 w-4" /> YouTube
              </a>
            )}
            {job.metaPostId && (
              <a
                href={`https://www.instagram.com/reel/${job.metaPostId}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost"
              >
                <ExternalLink className="h-4 w-4" /> Instagram
              </a>
            )}
          </div>
        </div>
      )}

      {/* Scheduled */}
      {job.scheduledFor && (
        <div className="card p-4 border-sky-500/30 bg-sky-500/5">
          <div className="flex items-center gap-2 text-sky-300">
            <Calendar className="h-5 w-5" />
            <span className="font-medium">Scheduled for:</span>
            <span>{new Date(job.scheduledFor).toLocaleString()}</span>
          </div>
        </div>
      )}
    </div>
  );
}