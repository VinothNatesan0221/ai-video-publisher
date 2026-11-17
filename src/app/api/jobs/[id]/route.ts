import { NextResponse } from "next/server";
import { getJob, updateJob, parseJob, assembleJobVideo, generateJobContent } from "@/lib/jobs";
import type { UpdateJobInput } from "@/lib/jobs";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const job = await getJob(params.id);
  return NextResponse.json({ job: parseJob(job) });
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json() as UpdateJobInput;
    const job = await updateJob(params.id, body);
    return NextResponse.json({ job: parseJob(job) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unknown error" }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  // Action dispatcher: generate-content | assemble-video | update-status
  try {
    const body = await req.json();
    const action = body.action ?? "generate-content";
    if (action === "generate-content") {
      const job = await generateJobContent(params.id);
      return NextResponse.json({ job: parseJob(job) });
    }
    if (action === "assemble-video") {
      const result = await assembleJobVideo(params.id);
      const job = await getJob(params.id);
      return NextResponse.json({ job: parseJob(job), assembly: result });
    }
    if (action === "update-status") {
      const { status, metadata, rejectionReason, ...rest } = body;
      const job = await updateJob(params.id, { status, metadata, rejectionReason, ...rest });
      return NextResponse.json({ job: parseJob(job) });
    }
    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unknown error" }, { status: 500 });
  }
}