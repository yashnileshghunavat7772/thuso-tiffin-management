import { NextRequest, NextResponse } from "next/server";
import { getBusinessSettings, updateBusinessSettings } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getBusinessSettings();
    return NextResponse.json(settings);
  } catch (error: any) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch settings" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const updated = await updateBusinessSettings(body);
    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json({ error: error.message || "Failed to update settings" }, { status: 400 });
  }
}
