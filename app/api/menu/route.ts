import { NextRequest, NextResponse } from "next/server";
import { getUniversalMenu, createUniversalMenuItem } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const providerId = getProviderIdFromSession(session);
    const category = request.nextUrl.searchParams.get("category") || undefined;
    const items = await getUniversalMenu(providerId, category);
    return NextResponse.json(items, {
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    console.error("GET /api/menu error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch universal menu" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const item = await createUniversalMenuItem(body, providerId);
    return NextResponse.json(item, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/menu error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create menu item" },
      { status: 400 }
    );
  }
}
