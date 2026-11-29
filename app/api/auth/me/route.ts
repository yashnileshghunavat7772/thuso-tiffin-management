import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get("thuso_session");
    if (!sessionCookie || !sessionCookie.value) {
      return NextResponse.json({ session: null });
    }

    const session = JSON.parse(sessionCookie.value);
    return NextResponse.json({ session });
  } catch (err) {
    return NextResponse.json({ session: null });
  }
}
