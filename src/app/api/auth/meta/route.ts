import { NextResponse } from "next/server";
import { getMetaAuthUrl } from "@/lib/publish/meta";

export function GET() {
  const url = getMetaAuthUrl();
  return NextResponse.redirect(url);
}