import { NextResponse } from "next/server";
import { getAdminDashboardStats } from "@/lib/data/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const stats = getAdminDashboardStats();
  return NextResponse.json(stats, {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    },
  });
}
