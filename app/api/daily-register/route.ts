import { NextRequest, NextResponse } from "next/server";
import {
  getDailyRegister,
  updateDeliveryRecord,
  bulkUpdateDeliveries,
} from "@/lib/data/store";
import { MealType, DeliveryStatus } from "@/types";
import { getTodayDateIST } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const date = searchParams.get("date") || getTodayDateIST();
    const meal = (searchParams.get("meal") as MealType) || "lunch";

    const data = getDailyRegister(date, meal);
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "bulk") {
      const { dateStr, mealType, customerIds, status, updatedBy } = body;
      const count = bulkUpdateDeliveries({
        dateStr,
        mealType,
        customerIds,
        status,
        updatedBy: updatedBy || "admin",
      });
      return NextResponse.json({ success: true, count });
    }

    // Single update
    const { customerId, dateStr, mealType, status, quantity, price, notes, updatedBy } = body;
    const record = updateDeliveryRecord({
      customerId,
      dateStr,
      mealType,
      status,
      quantity,
      price,
      notes,
      updatedBy: updatedBy || "admin",
    });

    return NextResponse.json({ success: true, record });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
