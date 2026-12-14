import { NextRequest, NextResponse } from "next/server";
import { getMonthlyBusinessReport } from "@/lib/data/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const month = request.nextUrl.searchParams.get("month") || undefined;
    const report = await getMonthlyBusinessReport(month);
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
