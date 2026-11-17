import { NextResponse } from "next/server";
import { env } from "@/lib/config";
import { exchangeMetaCode, saveMetaToken } from "@/lib/publish/meta";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const baseUrl = env.APP_URL;
  if (error) {
    return NextResponse.redirect(`${baseUrl}/settings?error=${encodeURIComponent(error)}`);
  }
  if (!code) {
    return NextResponse.redirect(`${baseUrl}/settings?error=missing_code`);
  }
  try {
    const tokens = await exchangeMetaCode(code);
    // Persist a generic meta token; account-specific tokens are created
    // from the pages/IG accounts selected in the Settings UI.
    await saveMetaToken({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
      accountId: "me",
      accountName: "Meta User",
    });
    return NextResponse.redirect(`${baseUrl}/settings?connected=meta`);
  } catch (err) {
    return NextResponse.redirect(
      `${baseUrl}/settings?error=${encodeURIComponent(err instanceof Error ? err.message : "auth failed")}`
    );
  }
}