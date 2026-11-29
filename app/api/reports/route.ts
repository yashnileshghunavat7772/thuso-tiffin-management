import { NextRequest, NextResponse } from "next/server";
import { getAdminDashboardStats } from "@/lib/data/store";

export async function GET() {
  try {
    const stats = getAdminDashboardStats();
    return NextResponse.json(stats);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
