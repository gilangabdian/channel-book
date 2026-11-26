"use server";

import { redirect } from "next/navigation";
import { getApiBaseUrl } from "@/shared/api/client";
import { clearAuthCookies, setAuthCookies } from "@/lib/auth/session";

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") return body.detail;
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) return body.detail[0].msg;
  } catch {
    // ignore JSON parse errors
  }
  return fallback;
}

export async function signupAction(data: Record<string, string>) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: data.email,
        username: data.username,
        password: data.password,
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      const msg = await parseErrorMessage(res, "Sign up failed.");
      return { error: msg };
    }

    const result = await res.json();
    await setAuthCookies(result.access_token, result.refresh_token);
  } catch {
    return { error: "Unable to connect to authentication server." };
  }

  redirect("/");
}

export async function loginWithOtpAction(_email: string) {
  return {
    error: "Email code login is not configured yet. Please use 'Log in with password'.",
  };
}

export async function verifyOtpAction(_email: string, _token: string) {
  return {
    error: "Email code login is not configured yet. Please use 'Log in with password'.",
  };
}

export async function loginWithPasswordAction(data: Record<string, string>) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: data.email,
        password: data.password,
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      const msg = await parseErrorMessage(res, "Invalid email or password.");
      return { error: msg };
    }

    const result = await res.json();
    await setAuthCookies(result.access_token, result.refresh_token);
  } catch {
    return { error: "Unable to connect to authentication server." };
  }

  redirect("/");
}

export async function logoutAction() {
  await clearAuthCookies();
  redirect("/login");
}
