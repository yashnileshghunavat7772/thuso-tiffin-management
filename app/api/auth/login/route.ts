import { NextRequest, NextResponse } from "next/server";
import { validateLogin } from "@/lib/data/store";

export async function POST(request: NextRequest) {
  try {
    const { phone, password } = await request.json();

    if (!phone || !password) {
      return NextResponse.json(
        { error: "Phone number and password are required" },
        { status: 400 }
      );
    }

    const result = validateLogin(String(phone).trim(), String(password).trim());

    if (!result.success || !result.session) {
      return NextResponse.json(
        { error: result.error || "Invalid login credentials" },
        { status: 401 }
      );
    }

    const sessionData = result.session;
    const response = NextResponse.json({
      success: true,
      session: sessionData,
    });

    // Set HTTP session cookie for server/client checks
    response.cookies.set("thuso_session", JSON.stringify(sessionData), {
      httpOnly: false, // accessible to client for navigation
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    return response;
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Login failed" }, { status: 500 });
  }
}
