import { NextRequest, NextResponse } from "next/server";
import { getInvoices, generateInvoice } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId =
      session?.role === "admin" ? getProviderIdFromSession(session) : undefined;
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get("customerId") || undefined;
    const status = searchParams.get("status") || "all";

    const invoices = await getInvoices({ customerId, status }, providerId);
    return NextResponse.json(invoices);
  } catch (error: any) {
    console.error("GET /api/invoices error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch invoices" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const invoice = await generateInvoice(body, providerId);
    return NextResponse.json(invoice, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/invoices error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate invoice" }, { status: 400 });
  }
}
