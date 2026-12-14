import { NextRequest, NextResponse } from "next/server";
import { getCateringOrders, createCateringOrder } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const orders = await getCateringOrders();
    return NextResponse.json(orders, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error: any) {
    console.error("GET /api/catering error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch catering orders" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const order = await createCateringOrder(body);
    return NextResponse.json(order, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/catering error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create catering order" },
      { status: 400 }
    );
  }
}
