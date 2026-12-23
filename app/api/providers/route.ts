import { NextRequest, NextResponse } from "next/server";
import { getProviders, createProvider } from "@/lib/data/store";
import { getSessionFromRequest, isSuperAdminSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!isSuperAdminSession(session)) {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required." },
        { status: 403 }
      );
    }

    const providers = await getProviders();
    return NextResponse.json(providers, {
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    console.error("GET /api/providers error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch providers" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!isSuperAdminSession(session)) {
      return NextResponse.json(
        { error: "Forbidden: Super Admin access required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    // Providers directly created by Super Admin are active immediately
    const provider = await createProvider({ ...(body || {}), status: "active" });
    return NextResponse.json(provider, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/providers error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create provider" },
      { status: 400 }
    );
  }
}
