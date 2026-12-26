import { NextRequest, NextResponse } from "next/server";
import {
  getDailyRegister,
  updateDeliveryRecord,
  bulkUpdateDeliveries,
  saveDailyMarks,
} from "@/lib/data/store";
import { MealType, DeliveryStatus } from "@/types";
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
    const date = searchParams.get("date") || getTodayDateIST();
    const rawMeal = searchParams.get("meal") || "lunch";
    const validMeals: MealType[] = ["breakfast", "lunch", "refreshment", "dinner"];
    const meal: MealType = validMeals.includes(rawMeal as MealType)
      ? (rawMeal as MealType)
      : "lunch";

    const data = await getDailyRegister(date, meal, providerId);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("GET /api/daily-register error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch daily register" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const { action } = body;

    if (action === "save_marks") {
      const { dateStr, mealType, marks, updatedBy } = body;
      const result = await saveDailyMarks({
        dateStr,
        mealType,
        marks: Array.isArray(marks) ? marks : [],
        updatedBy: updatedBy || session.phone || "admin",
        providerId,
      });
      return NextResponse.json({ success: true, savedCount: result.savedCount });
    }

    if (action === "bulk") {
      const { dateStr, mealType, customerIds, status, updatedBy } = body;
      const count = await bulkUpdateDeliveries({
        dateStr,
        mealType,
        customerIds,
        status,
        updatedBy: updatedBy || session.phone || "admin",
        providerId,
      });
      return NextResponse.json({ success: true, count });
    }

    // Single update
    const {
      customerId,
      dateStr,
      mealType,
      status,
      quantity,
      price,
      notes,
      menuItemId,
      menuItemName,
      menuSource,
      updatedBy,
    } = body;
    const record = await updateDeliveryRecord({
      customerId,
      dateStr,
      mealType,
      status,
      quantity,
      price,
      notes,
      menuItemId,
      menuItemName,
      menuSource,
      updatedBy: updatedBy || session.phone || "admin",
      providerId,
    });

    return NextResponse.json({ success: true, record });
  } catch (error: any) {
    console.error("POST /api/daily-register error:", error);
    return NextResponse.json({ error: error.message || "Failed to update delivery" }, { status: 500 });
  }
}
