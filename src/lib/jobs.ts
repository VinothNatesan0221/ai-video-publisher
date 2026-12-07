import path from "path";
import fs from "fs/promises";
import { prisma } from "./prisma";
import { env } from "./config";
import { runContentPipeline, generateVideoExternal } from "./pipeline";
import { assembleVideo, writePlaceholderAudio } from "./videoAssembler";
import type { ScenePrompt } from "./pipeline";

export const WORK_DIR = path.join(process.cwd(), "public", "videos");
export const DATA_DIR = path.join(process.cwd(), "data");

export const STATUSES = {
  draft: "draft",
  pending_review: "pending_review",
  approved: "approved",
  rejected: "rejected",
  publishing: "publishing",
  published: "published",
} as const;

export type Status = (typeof STATUSES)[keyof typeof STATUSES];

export interface CreateJobInput {
  topic: string;
  prompt?: string;
  platforms: string[];
  platformsJson?: string;
  targetSeconds?: number;
}

export interface UpdateJobInput {
  status?: Status;
  script?: string;
  voiceover?: string;
  scenePrompts?: ScenePrompt[];
  metadata?: Record<string, unknown>;
  platforms?: string[];
  platformsJson?: string;
  rejectionReason?: string;
  scheduledFor?: Date | null;
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export async function createJob(input: CreateJobInput) {
  const job = await prisma.videoJob.create({
    data: {
      topic: input.topic,
      prompt: input.prompt ?? null,
      platforms: JSON.stringify(input.platforms),
      platformsJson: input.platformsJson ?? null,
      status: STATUSES.draft,
    },
  });
  return job;
}

export async function generateJobContent(jobId: string) {
  const job = await prisma.videoJob.findUniqueOrThrow({ where: { id: jobId } });
  const platforms = parseJson<string[]>(job.platforms, []);

  const content = await runContentPipeline(
    job.topic,
    job.prompt ?? undefined,
    platforms,
    45
  );

  await prisma.videoJob.update({
    where: { id: jobId },
    data: {
      script: content.script,
      voiceover: content.voiceover,
      scenePrompts: JSON.stringify(content.scenes),
      metadata: JSON.stringify(content.metadata),
      status: STATUSES.pending_review,
    },
  });

  return { ...job, ...content };
}

export async function assembleJobVideo(jobId: string) {
  const job = await prisma.videoJob.findUniqueOrThrow({ where: { id: jobId } });
  const scenes = parseJson<ScenePrompt[]>(job.scenePrompts, []);

  if (scenes.length === 0) {
    throw new Error("No scene prompts available. Generate content first.");
  }

  await fs.mkdir(WORK_DIR, { recursive: true });

  // Try external video generation service first
  let result: Awaited<ReturnType<typeof assembleVideo>> | null = null;
  let usedExternal = false;
  let provider: string | undefined;

  try {
    const external = await generateVideoExternal({
      prompt: job.prompt ?? job.topic,
      scenePrompts: scenes,
      durationSec: scenes.reduce((s, c) => s + (c.durationSec ?? 3), 0),
    });
    if (external) {
      const extPath = path.join(WORK_DIR, `${jobId}_external.mp4`);
      const res = await fetch(external.videoUrl);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        await fs.writeFile(extPath, buf);
        result = { videoPath: extPath, durationSec: scenes.reduce((s, c) => s + (c.durationSec ?? 3), 0), usedExternal: true };
        usedExternal = true;
        provider = external.provider;
      }
    }
  } catch (err) {
    console.warn("External video generation unavailable, falling back to assembler:", err);
  }

  if (!result) {
    // Local FFmpeg assembler fallback
    const audioPath = path.join(WORK_DIR, `${jobId}_audio.wav`);
    await writePlaceholderAudio(audioPath, scenes.reduce((s, c) => s + (c.durationSec ?? 3), 0));
    result = await assembleVideo({
      scenes,
      audioPath,
      outputDir: WORK_DIR,
      filename: `${jobId}.mp4`,
    });
  }

  await prisma.videoJob.update({
    where: { id: jobId },
    data: { videoPath: result.videoPath, status: STATUSES.pending_review },
  });

  return { ...result, provider };
}

export async function updateJob(jobId: string, input: UpdateJobInput) {
  const data: Record<string, unknown> = { ...input };
  if (input.scheduledFor === null) data.scheduledFor = null;
  if (input.scenePrompts) data.scenePrompts = JSON.stringify(input.scenePrompts);
  if (input.metadata) data.metadata = JSON.stringify(input.metadata);
  if (input.platforms) data.platforms = JSON.stringify(input.platforms);

  return prisma.videoJob.update({ where: { id: jobId }, data });
}

export async function getJob(jobId: string) {
  return prisma.videoJob.findUniqueOrThrow({ where: { id: jobId } });
}

export async function listJobs(status?: string) {
  return prisma.videoJob.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
  });
}

export async function deleteJob(jobId: string) {
  const job = await prisma.videoJob.findUniqueOrThrow({ where: { id: jobId } });
  if (job.videoPath) await fs.rm(job.videoPath).catch(() => {});
  return prisma.videoJob.delete({ where: { id: jobId } });
}

export function parseJob(job: any) {
  return {
    ...job,
    platforms: parseJson<string[]>(job.platforms, []),
    platformsJson: parseJson<Record<string, unknown>[] | null>(job.platformsJson, null),
    scenePrompts: parseJson<ScenePrompt[]>(job.scenePrompts, []),
    metadata: parseJson<Record<string, unknown> | null>(job.metadata, null),
    status: job.status as Status,
  };
}

export function toPublicPath(p?: string | null) {
  if (!p) return null;
  // Convert absolute path under public/ to a URL path
  const rel = p.split(path.sep).join("/");
  const idx = rel.indexOf("/public/");
  if (idx >= 0) return rel.slice(idx + "/public/".length);
  return p;
}