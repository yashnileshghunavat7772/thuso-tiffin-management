import { NextRequest, NextResponse } from "next/server";
import { importUniversalItemsToCorporate } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const items = Array.isArray(body?.items) ? body.items : [];
    const result = await importUniversalItemsToCorporate(
      params.id,
      items,
      providerId
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/customers/[id]/menu/import error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to import menu items" },
      { status: 400 }
    );
  }
}
