import { NextRequest, NextResponse } from "next/server";
import { createProvider } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { business_name, owner_name, phone, email, password, address, city } = body || {};

    if (!business_name || !owner_name || !phone || !password) {
      return NextResponse.json(
        { error: "Business name, owner name, mobile number, and password are required." },
        { status: 400 }
      );
    }

    // Self-registered providers ALWAYS start as "pending" until Super Admin approves them
    const provider = await createProvider({
      business_name,
      owner_name,
      phone,
      email,
      password,
      address,
      city,
      status: "pending",
    });

    return NextResponse.json(
      {
        success: true,
        pendingApproval: true,
        provider,
        message:
          "Registration submitted! Your account is pending approval by the Thuso Super Admin. You will be able to sign in once approved.",
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/auth/register-provider error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to register tiffin service provider." },
      { status: 400 }
    );
  }
}
