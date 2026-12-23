import { NextRequest, NextResponse } from "next/server";
import { changeCustomerPassword, getCustomerById } from "@/lib/data/store";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(token);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized: Please sign in first." }, { status: 401 });
    }

    const { customerId, oldPassword, newPassword } = await request.json();

    if (!customerId || !newPassword) {
      return NextResponse.json(
        { error: "Customer ID and new password are required" },
        { status: 400 }
      );
    }

    if (session.role !== "admin" && session.customerId !== customerId) {
      return NextResponse.json(
        { error: "Forbidden: You can only update your own password." },
        { status: 403 }
      );
    }

    if (session.role === "admin") {
      const owned = await getCustomerById(customerId, getProviderIdFromSession(session));
      if (!owned) {
        return NextResponse.json({ error: "Customer not found in your provider account." }, { status: 404 });
      }
    }

    const result = await changeCustomerPassword(customerId, oldPassword, newPassword);

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Failed to update password" }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Password updated successfully" });
  } catch (err: any) {
    console.error("POST /api/auth/change-password error:", err);
    return NextResponse.json({ error: err.message || "Failed to change password" }, { status: 500 });
  }
}
