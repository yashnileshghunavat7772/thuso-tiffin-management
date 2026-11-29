import { NextRequest, NextResponse } from "next/server";
import {
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  getSubscriptionByCustomerId,
  getCustomerCalendar,
} from "@/lib/data/store";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const customer = getCustomerById(params.id);
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const subscription = getSubscriptionByCustomerId(params.id);

    const searchParams = request.nextUrl.searchParams;
    const includeCalendar = searchParams.get("calendar") === "true";
    let calendarData = null;

    if (includeCalendar) {
      const year = parseInt(searchParams.get("year") || "2026", 10);
      const month = parseInt(searchParams.get("month") || "11", 10);
      calendarData = getCustomerCalendar(params.id, year, month);
    }

    return NextResponse.json({
      customer,
      subscription,
      calendar: calendarData,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const updated = updateCustomer(params.id, body);
    if (!updated) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const success = deleteCustomer(params.id);
    if (!success) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Customer deleted successfully" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
