import { NextResponse } from "next/server";
import { getDatabaseHealth } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const health = await getDatabaseHealth();
    return NextResponse.json(health);
  } catch (error: any) {
    console.error("GET /api/database/health error:", error);
    return NextResponse.json({ error: error.message || "Failed to check database health" }, { status: 500 });
  }
}
