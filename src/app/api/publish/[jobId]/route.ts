import { NextResponse } from "next/server";
import { publishApprovedJob, scheduleApprovedJob, publishScheduledJobs } from "@/lib/publish";
import type { PublishPlan } from "@/lib/publish";

export async function POST(req: Request, { params }: { params: { jobId: string } }) {
  try {
    const body = await req.json();
    const action = body.action ?? "publish";
    const plan: PublishPlan = body.plan;

    if (action === "publish") {
      if (!plan) return NextResponse.json({ error: "plan required" }, { status: 400 });
      const result = await publishApprovedJob(params.jobId, plan);
      return NextResponse.json(result);
    }
    if (action === "schedule") {
      if (!plan || !body.scheduledFor) {
        return NextResponse.json({ error: "plan and scheduledFor required" }, { status: 400 });
      }
      const scheduledFor = new Date(body.scheduledFor);
      const result = await scheduleApprovedJob(params.jobId, scheduledFor, plan);
      return NextResponse.json(result);
    }
    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error", success: false },
      { status: 500 }
    );
  }
}

export async function GET() {
  const count = await publishScheduledJobs();
  return NextResponse.json({ publishedCount: count });
}