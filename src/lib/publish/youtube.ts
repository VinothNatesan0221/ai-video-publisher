import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import { prisma } from "../prisma";
import { env } from "../config";

export interface YouTubeUploadParams {
  jobId: string;
  title: string;
  description: string;
  tags?: string[];
  privacy?: "public" | "private" | "unlisted";
  categoryId?: string;
}

export interface PublishResult {
  provider: "youtube";
  videoId: string;
  url: string;
}

function createOAuth2Client(): OAuth2Client {
  const client = new OAuth2Client(
    env.YOUTUBE_CLIENT_ID,
    env.YOUTUBE_CLIENT_SECRET,
    `${env.APP_URL}/api/auth/youtube/callback`
  );
  return client;
}

export function getYouTubeAuthUrl(state?: string): string {
  const client = createOAuth2Client();
  return client.generateAuthUrl({
    access_type: "offline",
    scope: [env.YOUTUBE_SCOPE],
    prompt: "consent",
    state,
  });
}

export async function handleYouTubeCallback(code: string): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
  tokenType: string;
  profile: { email: string; channelId: string };
}> {
  const client = createOAuth2Client();
  const tokens = await client.getToken(code);
  client.setCredentials(tokens.tokens);

  const oauth2 = google.oauth2({ version: "v2", auth: client });
  const userInfo = await oauth2.userinfo.get();

  return {
    accessToken: tokens.tokens.access_token!,
    refreshToken: tokens.tokens.refresh_token,
    expiresAt: new Date(tokens.tokens.expiry_date ?? Date.now() + 3600_000),
    tokenType: tokens.tokens.token_type ?? "Bearer",
    profile: {
      email: userInfo.data.email ?? "",
      channelId: userInfo.data.id ?? "",
    },
  };
}

export async function saveYouTubeToken(params: {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
  profile: { email: string; channelId: string };
}) {
  return prisma.oAuthToken.upsert({
    where: { provider_accountId: { provider: "youtube", accountId: params.profile.channelId } },
    update: {
      accessToken: params.accessToken,
      refreshToken: params.refreshToken ?? undefined,
      expiresAt: params.expiresAt,
      accountEmail: params.profile.email,
      accountId: params.profile.channelId,
      accountEmail: params.profile.email,
      isActive: true,
    },
    create: {
      provider: "youtube",
      accessToken: params.accessToken,
      refreshToken: params.refreshToken,
      expiresAt: params.expiresAt,
      accountEmail: params.profile.email,
      accountId: params.profile.channelId,
      accountName: params.profile.email,
    },
  });
}

export async function listYouTubeAccounts() {
  const tokens = await prisma.oAuthToken.findMany({
    where: { provider: "youtube", isActive: true },
  });
  return tokens.map((t) => ({
    id: t.id,
    email: t.accountEmail,
    channelId: t.accountId,
    name: t.accountName,
  }));
}


async function getValidAccessToken(tokenId: string) {
  const token = await prisma.oAuthToken.findUniqueOrThrow({ where: { id: tokenId } });
  const client = createOAuth2Client();
  client.setCredentials({
    access_token: token.accessToken,
    refresh_token: token.refreshToken ?? undefined,
    expiry_date: token.expiresAt?.getTime(),
  });

  // Refresh if expired (or about to expire)
  if (token.expiresAt && token.expiresAt.getTime() < Date.now() + 60_000) {
    const refreshed = await client.refreshAccessToken();
    const creds = refreshed.credentials;
    await prisma.oAuthToken.update({
      where: { id: token.id },
      data: {
        accessToken: creds.access_token!,
        refreshToken: creds.refresh_token ?? token.refreshToken ?? undefined,
        expiresAt: new Date(creds.expiry_date ?? Date.now() + 3600_000),
      },
    });
    return creds.access_token!;
  }
  return token.accessToken;
}

export async function uploadToYouTube(params: YouTubeUploadParams): Promise<PublishResult> {
  const job = await prisma.videoJob.findUniqueOrThrow({ where: { id: params.jobId } });
  if (!job.videoPath) throw new Error("Job has no assembled video");

  const token = await prisma.oAuthToken.findFirst({
    where: { provider: "youtube", isActive: true },
  });
  if (!token) throw new Error("No YouTube OAuth token saved. Connect your account in Settings.");

  const accessToken = await getValidAccessToken(token.id);
  const client = createOAuth2Client();
  client.setCredentials({ access_token: accessToken });

  const youtube = google.youtube({ version: "v3", auth: client });

  const res = await youtube.videos.insert(
    {
      part: ["snippet", "status"],
      requestBody: {
        snippet: {
          title: params.title,
          description: params.description,
          tags: params.tags ?? [],
          categoryId: params.categoryId ?? "22",
          defaultLanguage: "en",
          defaultAudioLanguage: "en",
        },
        status: {
          privacyStatus: params.privacy ?? "unlisted",
          publishAt: undefined,
        },
      },
      media: {
        mimeType: "video/mp4",
        body: require("fs").createReadStream(job.videoPath),
      },
    },
    { retries: 3 }
  );

  const videoId = res.data.id!;
  return {
    provider: "youtube",
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
  };
}

export async function listYouTubeTokens() {
  return prisma.oAuthToken.findMany({ where: { provider: "youtube" } });
}

export async function deleteYouTubeToken(id: string) {
  return prisma.oAuthToken.delete({ where: { id } });
}