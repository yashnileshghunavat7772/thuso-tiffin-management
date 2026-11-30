import { NextRequest, NextResponse } from "next/server";
import { restoreStoreData } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body || !Array.isArray(body.customers)) {
      return NextResponse.json(
        { error: "Invalid backup format. Expected JSON with 'customers' array." },
        { status: 400 }
      );
    }

    const restored = await restoreStoreData(body);
    return NextResponse.json({
      success: true,
      message: "Database restored successfully",
      customerCount: restored.customers?.length || 0,
    });
  } catch (error: any) {
    console.error("POST /api/database/restore error:", error);
    return NextResponse.json({ error: error.message || "Failed to restore database" }, { status: 500 });
  }
}
