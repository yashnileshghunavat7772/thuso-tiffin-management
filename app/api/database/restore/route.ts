import { NextRequest, NextResponse } from "next/server";
import { restoreStoreData } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body || typeof body !== "object" || !Array.isArray(body.customers)) {
      return NextResponse.json(
        { error: "Invalid backup file. Must be a valid Thuso database JSON export." },
        { status: 400 }
      );
    }

    const restored = restoreStoreData(body);

    return NextResponse.json({
      success: true,
      message: `Database restored successfully with ${restored.customers.length} customers and ${restored.invoices.length} invoices.`,
      counts: {
        customers: restored.customers.length,
        subscriptions: restored.subscriptions.length,
        deliveries: restored.deliveryRecords.length,
        invoices: restored.invoices.length,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
