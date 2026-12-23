import { NextRequest, NextResponse } from "next/server";
import { getBusinessSettings, updateBusinessSettings } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";
import { DEFAULT_PROVIDER_ID } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const queryProviderId = request.nextUrl.searchParams.get("providerId") || undefined;
    // Logged-in admins read their own settings unless explicitly requesting a bill's providerId
    const targetProviderId =
      queryProviderId || (session ? getProviderIdFromSession(session) : DEFAULT_PROVIDER_ID);
    const settings = await getBusinessSettings(targetProviderId);
    return NextResponse.json(settings);
  } catch (error: any) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch settings" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const updated = await updateBusinessSettings(body, providerId);
    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json({ error: error.message || "Failed to update settings" }, { status: 400 });
  }
}
