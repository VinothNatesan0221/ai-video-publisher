import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createJob, generateJobContent, assembleJobVideo, parseJob, listJobs, deleteJob } from "@/lib/jobs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const jobs = await listJobs(status);
  return NextResponse.json({ jobs: jobs.map(parseJob) });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { topic, prompt, platforms, platformsJson, targetSeconds } = body;
    if (!topic) return NextResponse.json({ error: "topic is required" }, { status: 400 });
    const job = await createJob({
      topic,
      prompt,
      platforms: platforms ?? [],
      platformsJson,
      targetSeconds,
    });
    return NextResponse.json({ job: parseJob(job) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unknown error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await deleteJob(id);
  return NextResponse.json({ ok: true });
}