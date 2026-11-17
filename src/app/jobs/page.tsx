"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Layout from "@/components/Layout";
import StatusBadge from "@/components/StatusBadge";
import { Job } from "./JobCard";

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filter, setFilter] = useState("pending_review");

  async function load() {
    const url = filter ? `/api/jobs?status=${filter}` : "/api/jobs";
    const res = await fetch(url);
    const data = await res.json();
    setJobs(data.jobs || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  return (
    <Layout>
      <h1 className="text-2xl font-bold">Review Queue</h1>
      <p className="text-sm text-slate-400">
        Every video passes through this feed. Nothing publishes without an explicit Approve.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {["pending_review", "approved", "rejected", "published", ""].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-xl px-3 py-2 text-sm font-medium ring-1 transition ${
              filter === s
                ? "bg-indigo-500/15 text-indigo-300 ring-indigo-500/40"
                : "bg-slate-800 text-slate-300 ring-slate-700 hover:bg-slate-700"
            }`}
          >
            {s === "" ? "All" : s.replace("_", " ")}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {jobs.map((job) => (
          <Link key={job.id} href={`/jobs/${job.id}`} className="card p-4 transition hover:ring-2 hover:ring-indigo-500/40">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{job.topic}</div>
                <div className="truncate text-xs text-slate-400">
                  {new Date(job.createdAt).toLocaleString()}
                </div>
              </div>
              <StatusBadge status={job.status} />
            </div>
            <div className="mt-2 text-xs text-slate-400">
              {job.script ? "Script ready" : "No content"}
              {job.videoPath ? " • video ready" : " • no video"}
            </div>
          </Link>
        ))}
      </div>

      {jobs.length === 0 && (
        <div className="card mt-4 p-8 text-center text-slate-400">
          No jobs in this state.
        </div>
      )}
    </Layout>
  );
}