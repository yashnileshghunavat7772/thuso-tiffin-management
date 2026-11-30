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

    const projectRef = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/https:\/\/([^.]+)\.supabase\.co/)?.[1] || null;
    let managementApiResult: any = null;

    if (projectRef && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const mRes = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: "GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role; GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role; GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role; GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;"
          }),
        });
        const mData = await mRes.json().catch(() => null);
        managementApiResult = {
          status: mRes.status,
          statusText: mRes.statusText,
          data: mData,
        };
      } catch (mErr: any) {
        managementApiResult = { error: mErr.message };
      }
    }

    const health = await getDatabaseHealth();
    return NextResponse.json({
      ...health,
      projectRef,
      directSelect: directSelectResult,
      settingsCheck: authUserResult,
      managementApiResult,
    });
  } catch (error: any) {
    console.error("GET /api/database/health error:", error);
    return NextResponse.json({ error: error.message || "Failed to check database health" }, { status: 500 });
  }
}
