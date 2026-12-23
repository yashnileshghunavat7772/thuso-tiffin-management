import { NextRequest, NextResponse } from "next/server";
import { getPayments, recordPayment } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId =
      session?.role === "admin" ? getProviderIdFromSession(session) : undefined;
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get("customerId") || undefined;

    const payments = await getPayments({ customerId }, providerId);
    return NextResponse.json(payments);
  } catch (error: any) {
    console.error("GET /api/payments error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch payments" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const payment = await recordPayment(body, providerId);
    return NextResponse.json(payment, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/payments error:", error);
    return NextResponse.json({ error: error.message || "Failed to record payment" }, { status: 400 });
  }
}
