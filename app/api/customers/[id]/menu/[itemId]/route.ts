import { NextRequest, NextResponse } from "next/server";
import {
  updateCorporateMenuItem,
  deleteCorporateMenuItem,
} from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string; itemId: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const updated = await updateCorporateMenuItem(
      params.itemId,
      params.id,
      body,
      providerId
    );
    if (!updated) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("PATCH /api/customers/[id]/menu/[itemId] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update company menu item" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; itemId: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const providerId = getProviderIdFromSession(session);
    const deleted = await deleteCorporateMenuItem(
      params.itemId,
      params.id,
      providerId
    );
    if (!deleted) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/customers/[id]/menu/[itemId] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to remove company menu item" },
      { status: 400 }
    );
  }
}
