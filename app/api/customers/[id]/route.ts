import { NextRequest, NextResponse } from "next/server";
import {
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  getSubscriptionByCustomerId,
  upsertCustomerSubscription,
  getCustomerCalendar,
  getCustomerLifetimeSummary,
} from "@/lib/data/store";
import { getTodayDateIST } from "@/lib/utils";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    // Admins can only inspect customers inside their own provider workspace
    const scopedProviderId =
      session?.role === "admin" ? getProviderIdFromSession(session) : undefined;
    const ownedCheck = await getCustomerById(params.id, scopedProviderId);
    if (!ownedCheck) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const searchParams = request.nextUrl.searchParams;
    const includeCalendar = searchParams.get("calendar") === "true";
    const includeHistory = searchParams.get("history") !== "false";

    if (includeCalendar) {
      const todayParts = getTodayDateIST().split("-");
      const year = parseInt(searchParams.get("year") || todayParts[0], 10);
      const month = parseInt(searchParams.get("month") || todayParts[1], 10);
      const calendarData = await getCustomerCalendar(params.id, year, month);
      if (!calendarData.customer) {
        return NextResponse.json({ error: "Customer not found" }, { status: 404 });
      }
      const historySummary = includeHistory
        ? await getCustomerLifetimeSummary(params.id, {
            customer: calendarData.customer,
            subscription: calendarData.subscription,
          })
        : null;
      return NextResponse.json({
        customer: calendarData.customer,
        subscription: calendarData.subscription,
        calendar: calendarData,
        historySummary,
      });
    }

    const [customer, subscription] = await Promise.all([
      getCustomerById(params.id),
      getSubscriptionByCustomerId(params.id),
    ]);
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const historySummary = includeHistory
      ? await getCustomerLifetimeSummary(params.id, { customer, subscription })
      : null;

    return NextResponse.json({
      customer,
      subscription,
      calendar: null,
      historySummary,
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
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const owned = await getCustomerById(params.id, providerId);
    if (!owned) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const body = await request.json();

    // Support updating subscription rates/plan via { subscription: {...} }
    if (body.subscription && typeof body.subscription === "object") {
      const updatedSub = await upsertCustomerSubscription(params.id, body.subscription);
      const { subscription: _ignored, ...customerFields } = body;

      let updatedCustomer = await getCustomerById(params.id, providerId);
      if (Object.keys(customerFields).length > 0) {
        updatedCustomer = await updateCustomer(params.id, customerFields, providerId);
      }
      if (!updatedCustomer) {
        return NextResponse.json({ error: "Customer not found" }, { status: 404 });
      }
      return NextResponse.json({
        customer: updatedCustomer,
        subscription: updatedSub,
      });
    }

    const updated = await updateCustomer(params.id, body, providerId);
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
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const success = await deleteCustomer(params.id, providerId);
    if (!success) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Customer deleted successfully" });
  } catch (error: any) {
    console.error(`DELETE /api/customers/${params.id} error:`, error);
    return NextResponse.json({ error: error.message || "Failed to delete customer" }, { status: 500 });
  }
}
