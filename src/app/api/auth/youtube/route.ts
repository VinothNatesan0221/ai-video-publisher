import { NextResponse } from "next/server";
import { getYouTubeAuthUrl } from "@/lib/publish/youtube";

export function GET() {
  const url = getYouTubeAuthUrl();
  return NextResponse.redirect(url);
}