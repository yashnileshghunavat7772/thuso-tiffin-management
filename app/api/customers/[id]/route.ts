import { NextRequest, NextResponse } from "next/server";
import {
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  getSubscriptionByCustomerId,
  getCustomerCalendar,
} from "@/lib/data/store";
import { getTodayDateIST } from "@/lib/utils";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const customer = await getCustomerById(params.id);
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const subscription = await getSubscriptionByCustomerId(params.id);

    const searchParams = request.nextUrl.searchParams;
    const includeCalendar = searchParams.get("calendar") === "true";
    let calendarData = null;

    if (includeCalendar) {
      const todayParts = getTodayDateIST().split("-");
      const year = parseInt(searchParams.get("year") || todayParts[0], 10);
      const month = parseInt(searchParams.get("month") || todayParts[1], 10);
      calendarData = await getCustomerCalendar(params.id, year, month);
    }

    return NextResponse.json({
      customer,
      subscription,
      calendar: calendarData,
    });
  } catch (error: any) {
    console.error(`GET /api/customers/${params.id} error:`, error);
    return NextResponse.json({ error: error.message || "Failed to retrieve customer" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const updated = await updateCustomer(params.id, body);
    if (!updated) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error: any) {
    console.error(`PATCH /api/customers/${params.id} error:`, error);
    return NextResponse.json({ error: error.message || "Failed to update customer" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const success = await deleteCustomer(params.id);
    if (!success) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Customer deleted successfully" });
  } catch (error: any) {
    console.error(`DELETE /api/customers/${params.id} error:`, error);
    return NextResponse.json({ error: error.message || "Failed to delete customer" }, { status: 500 });
  }
}
