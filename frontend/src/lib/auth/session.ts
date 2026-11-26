import { cookies } from "next/headers";
import { getApiBaseUrl } from "@/shared/api/client";

export const ACCESS_TOKEN_COOKIE = "channel_access_token";
export const REFRESH_TOKEN_COOKIE = "channel_refresh_token";

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  avatar_url?: string | null;
}

const isProduction = process.env.NODE_ENV === "production";

export async function setAuthCookies(accessToken: string, refreshToken: string) {
  const cookieStore = await cookies();
  cookieStore.set(ACCESS_TOKEN_COOKIE, accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60, // 1 hour
  });
  cookieStore.set(REFRESH_TOKEN_COOKIE, refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearAuthCookies() {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_TOKEN_COOKIE);
  cookieStore.delete(REFRESH_TOKEN_COOKIE);
}

export async function getAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? null;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
    const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

    if (!accessToken && !refreshToken) {
      return null;
    }

    const baseUrl = getApiBaseUrl();

    if (accessToken) {
      const res = await fetch(`${baseUrl}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });
      if (res.ok) {
        return (await res.json()) as AuthUser;
      }
    }

    // Attempt silent refresh if access token expired and refresh token exists
    if (refreshToken) {
      const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: "no-store",
      });
      if (refreshRes.ok) {
        const data = await refreshRes.json();
        try {
          await setAuthCookies(data.access_token, data.refresh_token);
        } catch {
          // Setting cookies inside read-only Server Components is ignored by Next.js
        }
        return data.user as AuthUser;
      }
    }

    return null;
  } catch (err) {
    console.error("Auth check failed:", err);
    return null;
  }
}
