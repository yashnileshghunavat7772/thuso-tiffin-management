import { NextResponse } from "next/server";
import { getDatabaseHealth } from "@/lib/data/store";
import { getSupabaseServerClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseServerClient();
    let permissionsStatus = "granted";
    let permissionsError = null;

    if (supabase) {
      const { error } = await supabase.from("customers").select("id").limit(1);
      if (error) {
        permissionsStatus = "denied";
        permissionsError = {
          code: error.code,
          message: error.message,
          hint: error.hint || "Run supabase/migrations/20261130000001_grant_permissions.sql in Supabase SQL Editor",
        };
      }
    }

    const health = await getDatabaseHealth();
    return NextResponse.json({
      ...health,
      permissionsStatus,
      permissionsError,
      grantSqlHint:
        permissionsStatus === "denied"
          ? "GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role; GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role; GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role; GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;"
          : null,
    });
  } catch (error: any) {
    console.error("GET /api/database/health error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to check database health" },
      { status: 500 }
    );
  }
}
