import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseJob, toPublicPath } from "@/lib/jobs";
import Layout from "@/components/Layout";
import StatusBadge from "@/components/StatusBadge";
import ReviewClient from "./ReviewClient";

export const revalidate = 0;

export default async function JobPage({ params }: { params: { id: string } }) {
  const job = await prisma.videoJob.findUnique({ where: { id: params.id } });
  if (!job) notFound();
  const j = parseJob(job);
  return (
    <Layout>
      <ReviewClient
        job={{
          ...j,
          videoUrl: toPublicPath(j.videoPath),
          previewUrl: toPublicPath(j.previewPath),
        }}
      />
    </Layout>
  );
}