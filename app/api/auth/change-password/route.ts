import { NextRequest, NextResponse } from "next/server";
import { changeCustomerPassword } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const { customerId, oldPassword, newPassword } = await request.json();

    if (!customerId || !newPassword) {
      return NextResponse.json(
        { error: "Customer ID and new password are required" },
        { status: 400 }
      );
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
