import { NextRequest, NextResponse } from "next/server";
import { getMonthlyBusinessReport } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const month = request.nextUrl.searchParams.get("month") || undefined;
    const report = await getMonthlyBusinessReport(month, providerId);
    return NextResponse.json(report, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to load monthly business report" },
      { status: 500 }
    );
  }
}
