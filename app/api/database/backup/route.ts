import { NextResponse } from "next/server";
import { getRawStoreData } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = getRawStoreData();
    const filename = `Thuso_Database_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
