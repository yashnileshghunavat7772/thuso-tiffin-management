import { NextRequest } from "next/server";
import { AuthSession, DEFAULT_PROVIDER_ID } from "@/types";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export async function getSessionFromRequest(
  request: NextRequest
): Promise<AuthSession | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;
  if (!session.providerId) {
    return {
      ...session,
      providerId: DEFAULT_PROVIDER_ID,
      isSuperAdmin: session.role === "admin" && session.phone === "7875732006",
    };
  }
  return session;
}

export function getProviderIdFromSession(session: AuthSession | null): string {
  return session?.providerId || DEFAULT_PROVIDER_ID;
}

export function isSuperAdminSession(session: AuthSession | null): boolean {
  return Boolean(
    session &&
      session.role === "admin" &&
      (session.isSuperAdmin === true || session.phone === "7875732006")
  );
}
