import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { parseJob } from "@/lib/jobs";
import StatusBadge from "@/components/StatusBadge";
import Layout from "@/components/Layout";

export const revalidate = 0;

export default async function Dashboard() {
  const [total, pending, approved, published] = await Promise.all([
    prisma.videoJob.count(),
    prisma.videoJob.count({ where: { status: "pending_review" } }),
    prisma.videoJob.count({ where: { status: "approved" } }),
    prisma.videoJob.count({ where: { status: "published" } }),
  ]);

  const recent = await prisma.videoJob.findMany({
    orderBy: { createdAt: "desc" },
    take: 6,
  });

  return (
    <Layout>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-400">
            Generate, review, and publish short-form videos with mandatory human approval.
          </p>
        </div>
        <Link href="/new" className="btn btn-primary w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          New Video
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Jobs", value: total, color: "text-slate-100" },
          { label: "Pending Review", value: pending, color: "text-amber-300" },
          { label: "Approved", value: approved, color: "text-emerald-300" },
          { label: "Published", value: published, color: "text-teal-300" },
        ].map((s) => (
          <div key={s.label} className="card p-4">
            <div className="text-xs font-medium text-slate-400">{s.label}</div>
            <div className={`mt-1 text-3xl font-bold ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent Jobs</h2>
          <Link href="/jobs" className="text-sm text-indigo-300 hover:text-indigo-200">
            View all
          </Link>
        </div>
        {recent.length === 0 ? (
          <div className="card p-8 text-center text-slate-400">
            No videos yet. Create your first one to get started.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((job) => {
              const j = parseJob(job);
              return (
                <Link key={j.id} href={`/jobs/${j.id}`} className="card p-4 transition hover:ring-2 hover:ring-indigo-500/40">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{j.topic}</div>
                      <div className="truncate text-xs text-slate-400">
                        {new Date(j.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <StatusBadge status={j.status} />
                  </div>
                  <div className="mt-2 text-xs text-slate-400">
                    {j.script ? "Script generated" : "No content yet"}
                    {j.videoPath ? " • video ready" : ""}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}