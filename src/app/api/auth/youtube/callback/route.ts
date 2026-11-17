import { NextResponse } from "next/server";
import { handleYouTubeCallback, saveYouTubeToken } from "@/lib/publish/youtube";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  if (error) {
    return NextResponse.redirect(`${process.env.APP_URL || "http://localhost:3000"}/settings?error=${encodeURIComponent(error)}`);
  }
  if (!code) {
    return NextResponse.redirect(`${process.env.APP_URL || "http://localhost:3000"}/settings?error=missing_code`);
  }
  try {
    const tokens = await handleYouTubeCallback(code);
    await saveYouTubeToken(tokens);
    return NextResponse.redirect(`${process.env.APP_URL || "http://localhost:3000"}/settings?connected=youtube`);
  } catch (err) {
    return NextResponse.redirect(
      `${process.env.APP_URL || "http://localhost:3000"}/settings?error=${encodeURIComponent(err instanceof Error ? err.message : "auth failed")}`
    );
  }
}