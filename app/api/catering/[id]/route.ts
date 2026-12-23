import { NextRequest, NextResponse } from "next/server";
import { updateCateringOrder, deleteCateringOrder } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const updated = await updateCateringOrder(params.id, body, providerId);
    if (!updated) {
      return NextResponse.json({ error: "Catering order not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error: any) {
    console.error(`PATCH /api/catering/${params.id} error:`, error);
    return NextResponse.json(
      { error: error.message || "Failed to update catering order" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const deleted = await deleteCateringOrder(params.id, providerId);
    if (!deleted) {
      return NextResponse.json({ error: "Catering order not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`DELETE /api/catering/${params.id} error:`, error);
    return NextResponse.json(
      { error: error.message || "Failed to delete catering order" },
      { status: 500 }
    );
  }
}
