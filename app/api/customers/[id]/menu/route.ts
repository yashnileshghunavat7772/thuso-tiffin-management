import { NextRequest, NextResponse } from "next/server";
import {
  getCorporateMenu,
  createCorporateMenuItem,
  getCustomerById,
} from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const providerId = getProviderIdFromSession(session);
    const customer = await getCustomerById(params.id, providerId);
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    const category = request.nextUrl.searchParams.get("category") || undefined;
    const items = await getCorporateMenu(params.id, providerId, category);
    return NextResponse.json(items, {
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    console.error("GET /api/customers/[id]/menu error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch company menu" },
      { status: 500 }
    );
  }
}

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
    const item = await createCorporateMenuItem(params.id, body, providerId);
    return NextResponse.json(item, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/customers/[id]/menu error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to add company menu item" },
      { status: 400 }
    );
  }
}
