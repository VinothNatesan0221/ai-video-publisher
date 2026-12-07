import { prisma } from "../prisma";
import { env } from "../config";

export interface MetaPublishParams {
  jobId: string;
  title: string;
  description: string;
  platforms: ("instagram" | "facebook")[];
  accountId: string; // Instagram business account id or Facebook page id
  caption?: string;
}

export interface PublishResult {
  provider: "meta";
  postIds: { instagram?: string; facebook?: string };
  urls: string[];
}

const GRAPH = "https://graph.facebook.com/v21.0";

async function getValidAccessToken(tokenId: string): Promise<string> {
  const token = await prisma.oAuthToken.findUniqueOrThrow({ where: { id: tokenId } });
  let accessToken = token.accessToken;
  let expiresAt = token.expiresAt;
  let refreshToken = token.refreshToken;

  if (expiresAt && expiresAt.getTime() < Date.now() + 60_000 && refreshToken) {
    const params = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.META_APP_ID!,
      client_secret: env.META_APP_SECRET!,
      access_token: refreshToken,
    });
    const res = await fetch(`${GRAPH}/oauth/access_token?${params}`);
    if (!res.ok) throw new Error(`Meta token refresh failed: ${res.status}`);
    const data = await res.json();
    accessToken = data.access_token;
    if (data.expires_in) {
      expiresAt = new Date(Date.now() + data.expires_in * 1000);
    }
    await prisma.oAuthToken.update({
      where: { id: token.id },
      data: { accessToken, expiresAt },
    });
  }
  return accessToken;
}

async function graphPost(path: string, accessToken: string, body: Record<string, unknown>) {
  const params = new URLSearchParams({ access_token: accessToken });
  const res = await fetch(`${GRAPH}/${path}?${params}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(
      Object.entries(body).map(([k, v]) => [k, String(v)])
    ),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Meta Graph error: ${JSON.stringify(json)}`);
  }
  return json;
}

export async function publishToMeta(params: MetaPublishParams): Promise<PublishResult> {
  const job = await prisma.videoJob.findUniqueOrThrow({ where: { id: params.jobId } });
  if (!job.videoPath) throw new Error("Job has no assembled video");

  const token = await prisma.oAuthToken.findFirst({
    where: { provider: "meta", accountId: params.accountId, isActive: true },
  });
  if (!token) throw new Error(`No Meta OAuth token for account ${params.accountId}`);

  const accessToken = await getValidAccessToken(token.id);
  const caption = params.caption || params.description;
  const results: PublishResult["postIds"] = {};
  const urls: string[] = [];

  // Instagram Reel: container -> publish
  if (params.platforms.includes("instagram")) {
    const igBusinessId = params.accountId;
    const container = await graphPost(
      `${igBusinessId}/media`,
      accessToken,
      {
        video_type: "reels",
        caption,
        video: job.videoPath, // Graph accepts a public URL; we expose via /videos/ path
      }
    );
    const creationId = container.id;
    const published = await graphPost(
      `${igBusinessId}/media_publish`,
      accessToken,
      { creation_id: creationId }
    );
    results.instagram = published.id;
    urls.push(`https://www.instagram.com/reel/${published.id}/`);
  }

  // Facebook Reel/Video
  if (params.platforms.includes("facebook")) {
    const pageId = params.accountId;
    const published = await graphPost(
      `${pageId}/video_reels`,
      accessToken,
      {
        caption,
        video: job.videoPath,
        publication_status: "published",
      }
    );
    results.facebook = published.id;
    urls.push(`https://www.facebook.com/watch/?v=${published.id}`);
  }

  return { provider: "meta", postIds: results, urls };
}

export async function listMetaAccounts(): Promise<{
  instagram: Array<{ id: string; name: string }>;
  facebook: Array<{ id: string; name: string }>;
}> {
  const token = await prisma.oAuthToken.findFirst({
    where: { provider: "meta", isActive: true },
    orderBy: { createdAt: "desc" },
  });
  if (!token) return { instagram: [], facebook: [] };

  const accessToken = token.accessToken;
  const instagram: Array<{ id: string; name: string }> = [];
  const facebook: Array<{ id: string; name: string }> = [];

  // Instagram business accounts
  if (env.INSTAGRAM_BUSINESS_ACCOUNT_ID) {
    const igRes = await fetch(
      `${GRAPH}/${env.INSTAGRAM_BUSINESS_ACCOUNT_ID}?fields=id,username,name&access_token=${accessToken}`
    );
    const igJson = await igRes.json();
    if (igJson.id) instagram.push({ id: igJson.id, name: igJson.name || igJson.username || "Instagram" });
  }

  // Facebook pages
  const pagesRes = await fetch(
    `${GRAPH}/me?fields=pages{ id,name }&access_token=${accessToken}`
  );
  const pagesJson = await pagesRes.json();
  for (const p of pagesJson.pages?.data ?? []) {
    facebook.push({ id: p.id, name: p.name });
  }

  return { instagram, facebook };
}

export async function saveMetaToken(params: {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
  accountId: string;
  accountName: string;
}) {
  return prisma.oAuthToken.upsert({
    where: { provider_accountId: { provider: "meta", accountId: params.accountId } },
    update: {
      accessToken: params.accessToken,
      refreshToken: params.refreshToken ?? undefined,
      expiresAt: params.expiresAt,
      accountName: params.accountName,
      isActive: true,
    },
    create: {
      provider: "meta",
      accessToken: params.accessToken,
      refreshToken: params.refreshToken,
      expiresAt: params.expiresAt,
      accountId: params.accountId,
      accountName: params.accountName,
    },
  });
}

export async function listMetaTokens() {
  return prisma.oAuthToken.findMany({ where: { provider: "meta" } });
}

export async function deleteMetaToken(id: string) {
  return prisma.oAuthToken.delete({ where: { id } });
}

export function getMetaAuthUrl(state?: string): string {
  const params = new URLSearchParams({
    client_id: env.META_APP_ID!,
    redirect_uri: `${env.APP_URL}/api/auth/meta/callback`,
    response_type: "code",
    scope: env.META_SCOPE,
    state: state || "",
  });
  return `https://www.facebook.com/v21.0/dialog/oauth?${params}`;
}

export async function exchangeMetaCode(code: string): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
}> {
  const params = new URLSearchParams({
    client_id: env.META_APP_ID!,
    client_secret: env.META_APP_SECRET!,
    code,
    redirect_uri: `${env.APP_URL}/api/auth/meta/callback`,
  });
  const res = await fetch(`${GRAPH}/oauth/access_token?${params}`);
  const json = await res.json();
  if (!res.ok) throw new Error(`Meta code exchange failed: ${JSON.stringify(json)}`);
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: new Date(Date.now() + (json.expires_in ?? 5184000) * 1000),
  };
}