import { NextResponse } from "next/server";
import { getRawStoreData } from "@/lib/data/store";
import { getTodayDateIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getRawStoreData();
    const filename = `thuso-tiffin-backup-${getTodayDateIST()}.json`;

    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    console.error("GET /api/database/backup error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate backup" }, { status: 500 });
  }
}
