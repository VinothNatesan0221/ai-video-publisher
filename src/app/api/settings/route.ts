import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/config";
import { listYouTubeAccounts, deleteYouTubeToken } from "@/lib/publish/youtube";
import { listMetaAccounts, listMetaTokens, deleteMetaToken } from "@/lib/publish/meta";

export async function GET() {
  const [youtubeTokens, metaTokens, accounts] = await Promise.all([
    prisma.oAuthToken.findMany({ where: { provider: "youtube" } }),
    listMetaTokens(),
    listMetaAccounts(),
  ]);
  return NextResponse.json({
    youtube: {
      tokens: youtubeTokens.map((t) => ({
        id: t.id,
        email: t.accountEmail,
        channelId: t.accountId,
        name: t.accountName,
        isActive: t.isActive,
        expiresAt: t.expiresAt?.toISOString(),
      })),
      accounts: await listYouTubeAccounts(),
      configured: !!(env.YOUTUBE_CLIENT_ID && env.YOUTUBE_CLIENT_SECRET),
    },
    meta: {
      tokens: metaTokens.map((t) => ({
        id: t.id,
        accountId: t.accountId,
        accountName: t.accountName,
        isActive: t.isActive,
        expiresAt: t.expiresAt?.toISOString(),
      })),
      accounts,
      configured: !!(env.META_APP_ID && env.META_APP_SECRET),
    },
    app: {
      appUrl: env.APP_URL,
      llmModel: env.LLM_MODEL,
      scheduleWindows: env.SCHEDULE_WINDOWS,
      scheduleTz: env.SCHEDULE_TZ,
    },
  });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const provider = searchParams.get("provider");
  const id = searchParams.get("id");
  if (!id || !provider) return NextResponse.json({ error: "provider and id required" }, { status: 400 });
  if (provider === "youtube") await deleteYouTubeToken(id);
  else if (provider === "meta") await deleteMetaToken(id);
  else return NextResponse.json({ error: "unknown provider" }, { status: 400 });
  return NextResponse.json({ ok: true });
}