import { NextResponse } from "next/server";
import { setAuthCookies } from "@/lib/auth/session";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const accessToken = searchParams.get("access_token");
  const refreshToken = searchParams.get("refresh_token");
  const next = searchParams.get("next") ?? "/";

  if (accessToken && refreshToken) {
    await setAuthCookies(accessToken, refreshToken);
    return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(`${origin}/login?error=Could+not+authenticate+user`);
}
