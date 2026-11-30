import { NextResponse } from "next/server";
import { getDatabaseHealth } from "@/lib/data/store";
import { getSupabaseServerClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseServerClient();
    let directSelectResult: any = null;
    let authUserResult: any = null;

    if (supabase) {
      const { data, error, status, statusText } = await supabase
        .from("customers")
        .select("id, customer_number")
        .limit(1);

      directSelectResult = {
        status,
        statusText,
        error: error ? { message: error.message, details: error.details, hint: error.hint, code: error.code } : null,
        rowCount: data?.length ?? 0,
      };

      // Also check business_settings table
      const { data: bData, error: bError } = await supabase
        .from("business_settings")
        .select("id, business_name")
        .limit(1);

      authUserResult = {
        settingsError: bError ? { message: bError.message, details: bError.details, code: bError.code } : null,
        settingsCount: bData?.length ?? 0,
      };
    }

    const health = await getDatabaseHealth();
    return NextResponse.json({
      ...health,
      directSelect: directSelectResult,
      settingsCheck: authUserResult,
      envKeys: Object.keys(process.env).filter((k) =>
        k.includes("SUPABASE") || k.includes("POSTGRES") || k.includes("DATABASE") || k.includes("VERCEL")
      ),
    });
  } catch (error: any) {
    console.error("GET /api/database/health error:", error);
    return NextResponse.json({ error: error.message || "Failed to check database health" }, { status: 500 });
  }
}
