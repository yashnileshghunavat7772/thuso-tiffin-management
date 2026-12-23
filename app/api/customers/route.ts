import { NextRequest, NextResponse } from "next/server";
import { getCustomers, createCustomer } from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status") || "all";
    const query = searchParams.get("q") || "";
    const type = searchParams.get("type") || "all";

    const customers = await getCustomers({ status, query, type }, providerId);
    return NextResponse.json(customers);
  } catch (error: any) {
    console.error("GET /api/customers error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch customers" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const result = await createCustomer(body, providerId);
    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/customers error:", error);
    return NextResponse.json({ error: error.message || "Failed to create customer" }, { status: 500 });
  }
}
