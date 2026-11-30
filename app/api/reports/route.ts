import { NextRequest, NextResponse } from "next/server";
import { getAdminDashboardStats } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stats = await getAdminDashboardStats();
    return NextResponse.json(stats);
  } catch (error: any) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json({ error: error.message || "Failed to load reports" }, { status: 500 });
  }
}
