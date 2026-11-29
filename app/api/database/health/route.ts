import { NextResponse } from "next/server";
import { getDatabaseHealth } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const health = getDatabaseHealth();
    return NextResponse.json(health);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
