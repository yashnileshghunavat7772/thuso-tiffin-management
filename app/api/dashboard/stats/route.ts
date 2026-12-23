import { NextRequest, NextResponse } from "next/server";
import { getAdminDashboardStats } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const stats = await getAdminDashboardStats(providerId);
    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("GET /api/dashboard/stats error:", error);
    return NextResponse.json({ error: error.message || "Failed to load dashboard statistics" }, { status: 500 });
  }
}
