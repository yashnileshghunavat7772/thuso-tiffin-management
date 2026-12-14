import { NextRequest, NextResponse } from "next/server";
import { validateLogin } from "@/lib/data/store";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const { phone, password } = await request.json();

    if (!phone || !password) {
      return NextResponse.json(
        { error: "Phone number and password are required" },
        { status: 400 }
      );
    }

    const result = await validateLogin(String(phone).trim(), String(password).trim());

    if (!result.success || !result.session) {
      return NextResponse.json(
        { error: result.error || "Invalid login credentials" },
        { status: 401 }
      );
    }

    const sessionData = result.session;
    const signedToken = await signSessionToken(sessionData);

    const response = NextResponse.json({
      success: true,
      session: sessionData,
    });

    response.cookies.set(SESSION_COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    return response;
  } catch (error: any) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ error: error.message || "Login failed" }, { status: 500 });
  }
}
