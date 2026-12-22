import { NextRequest, NextResponse } from "next/server";
import { getCustomers, createCustomer } from "@/lib/data/store";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status") || "all";
    const query = searchParams.get("q") || "";
    const type = searchParams.get("type") || "all";

    const customers = await getCustomers({ status, query, type });
    return NextResponse.json(customers);
  } catch (error: any) {
    console.error("GET /api/customers error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch customers" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await createCustomer(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/customers error:", error);
    return NextResponse.json({ error: error.message || "Failed to create customer" }, { status: 500 });
  }
}
