import { NextRequest, NextResponse } from "next/server";
import { getDeliveryLogs } from "@/lib/data/store";
import { MealType } from "@/types";
import { getTodayDateIST } from "@/lib/utils";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const searchParams = request.nextUrl.searchParams;
    const mode = (searchParams.get("mode") as "date" | "range") || "date";
    const date = searchParams.get("date") || getTodayDateIST();
    const fromDate = searchParams.get("from") || getTodayDateIST();
    const toDate = searchParams.get("to") || fromDate;
    const meal = (searchParams.get("meal") as "all" | MealType) || "all";

    const logs = await getDeliveryLogs({
      mode,
      date,
      fromDate,
      toDate,
      meal,
      providerId,
    });

    return NextResponse.json(
      {
        mode,
        date,
        fromDate,
        toDate,
        meal,
        logs,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  } catch (error: any) {
    console.error("GET /api/deliveries error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch delivery logs" },
      { status: 400 }
    );
  }
}
