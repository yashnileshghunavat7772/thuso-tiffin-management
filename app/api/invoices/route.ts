import { NextRequest, NextResponse } from "next/server";
import { getInvoices, generateInvoice } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get("customerId") || undefined;
    const status = searchParams.get("status") || "all";

    const invoices = await getInvoices({ customerId, status });
    return NextResponse.json(invoices);
  } catch (error: any) {
    console.error("GET /api/invoices error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch invoices" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const invoice = await generateInvoice(body);
    return NextResponse.json(invoice, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/invoices error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate invoice" }, { status: 400 });
  }
}
