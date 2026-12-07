import { prisma } from "../prisma";
import { env } from "../config";
import { STATUSES, parseJob, type Status } from "../jobs";
import { uploadToYouTube } from "./youtube";
import { publishToMeta } from "./meta";
import type { ScenePrompt } from "../pipeline";

export interface PublishPlan {
  platforms: ("youtube" | "instagram" | "facebook")[];
  accountId: string; // token id for youtube, account id for meta
  title: string;
  description: string;
  tags?: string[];
  privacy?: "public" | "private" | "unlisted";
  scheduledFor?: Date | null;
}

export interface PublishOutcome {
  success: boolean;
  results: Array<{ platform: string; id?: string; url?: string; error?: string }>;
  youtubeVideoId?: string;
  metaPostId?: string;
}

/**
 * The ONLY path to actual publishing. It is gated on the job being in the
 * 'approved' state, which can only be set by a human from the dashboard.
 */
export async function publishApprovedJob(jobId: string, plan: PublishPlan): Promise<PublishOutcome> {
  const job = await prisma.videoJob.findUniqueOrThrow({ where: { id: jobId } });
  if (job.status !== STATUSES.approved) {
    throw new Error(
      `Cannot publish job ${jobId}: status is '${job.status}'. Only 'approved' jobs can be published.`
    );
  }
  if (!job.videoPath) {
    throw new Error("Job has no assembled video.");
  }

  const metadata = parseJob(job).metadata as {
    title?: string;
    description?: string;
    tags?: string[];
  } | null;

  const title = plan.title || metadata?.title || job.topic;
  const description = plan.description || metadata?.description || "";
  const tags = plan.tags ?? metadata?.tags ?? [];

  const results: PublishOutcome["results"] = [];
  let youtubeVideoId: string | undefined;
  let metaPostId: string | undefined;

  // YouTube
  if (plan.platforms.includes("youtube")) {
    try {
      const r = await uploadToYouTube({
        jobId,
        title,
        description,
        tags,
        privacy: plan.privacy ?? "unlisted",
      });
      results.push({ platform: "youtube", id: r.videoId, url: r.url });
      youtubeVideoId = r.videoId;
    } catch (err) {
      results.push({
        platform: "youtube",
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Meta (Instagram + Facebook)
  if (plan.platforms.some((p) => p === "instagram" || p === "facebook")) {
    try {
      const metaPlatforms: ("instagram" | "facebook")[] = plan.platforms
        .filter((p): p is "instagram" | "facebook" => p === "instagram" || p === "facebook");
      const r = await publishToMeta({
        jobId,
        title,
        description,
        platforms: metaPlatforms,
        accountId: plan.accountId,
        caption: description,
      });
      if (r.postIds.instagram) results.push({ platform: "instagram", id: r.postIds.instagram, url: r.urls[0] });
      if (r.postIds.facebook) results.push({ platform: "facebook", id: r.postIds.facebook, url: r.urls[0] });
      metaPostId = r.postIds.instagram || r.postIds.facebook;
    } catch (err) {
      results.push({
        platform: "meta",
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const allOk = results.every((r) => !r.error);
  const now = new Date();

  await prisma.videoJob.update({
    where: { id: jobId },
    data: {
      status: allOk ? STATUSES.published : STATUSES.publishing,
      youtubeVideoId,
      metaPostId,
      platformsJson: JSON.stringify(results),
      publishedAt: allOk ? now : null,
      error: allOk ? null : results.map((r) => `${r.platform}: ${r.error}`).join("; "),
    },
  });

  return { success: allOk, results, youtubeVideoId, metaPostId };
}

export function isWithinSchedule(now: Date): boolean {
  const windows = (env.SCHEDULE_WINDOWS || "").split(",").map((w) => w.trim()).filter(Boolean);
  if (windows.length === 0) return true;
  const tz = env.SCHEDULE_TZ;
  const formatter = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: tz,
  });
  const parts = formatter.formatToParts(now);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  const current = `${hh}:${mm}`;
  return windows.some((w) => {
    const [start, end] = w.split("-");
    return current >= start && current < end;
  });
}

export async function scheduleApprovedJob(
  jobId: string,
  scheduledFor: Date,
  plan: PublishPlan
): Promise<{ ok: boolean; message: string }> {
  const job = await prisma.videoJob.findUniqueOrThrow({ where: { id: jobId } });
  if (job.status !== STATUSES.approved) {
    return { ok: false, message: "Job must be approved before scheduling." };
  }
  if (scheduledFor.getTime() < Date.now()) {
    return { ok: false, message: "Scheduled time must be in the future." };
  }
  await prisma.videoJob.update({
    where: { id: jobId },
    data: { scheduledFor, status: STATUSES.publishing },
  });
  return { ok: true, message: `Scheduled for ${scheduledFor.toISOString()}` };
}

export async function publishScheduledJobs(): Promise<number> {
  const now = new Date();
  const due = await prisma.videoJob.findMany({
    where: {
      status: STATUSES.publishing,
      scheduledFor: { lte: now },
    },
  });
  let count = 0;
  for (const job of due) {
    if (!isWithinSchedule(now)) continue;
    const parsed = parseJob(job);
    const platformsJson = parsed.platformsJson as Record<string, unknown> | null;
    const plan: PublishPlan = {
      platforms: (platformsJson?.platforms as any[]) ?? [],
      accountId: (platformsJson?.accountId as string) ?? "",
      title: (platformsJson?.title as string) ?? job.topic,
      description: (platformsJson?.description as string) ?? "",
      tags: (platformsJson?.tags as string[]) ?? [],
      privacy: (platformsJson?.privacy as any) ?? "unlisted",
    };
    if (plan.platforms.length === 0) continue;
    try {
      await publishApprovedJob(job.id, plan);
    } catch (err) {
      await prisma.videoJob.update({
        where: { id: job.id },
        data: { error: err instanceof Error ? err.message : String(err) },
      });
    }
    count++;
  }
  return count;
}