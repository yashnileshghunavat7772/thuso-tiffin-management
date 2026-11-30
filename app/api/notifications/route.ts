import { NextRequest, NextResponse } from "next/server";
import { getNotifications, markNotificationAsRead } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get("customerId") || undefined;
    const notifs = await getNotifications(customerId);
    return NextResponse.json(notifs);
  } catch (error: any) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch notifications" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id } = body;
    if (id) {
      await markNotificationAsRead(id);
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json({ error: error.message || "Failed to mark notification" }, { status: 500 });
  }
}
