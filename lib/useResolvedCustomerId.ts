"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";

export function useResolvedCustomerId() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlCust = searchParams.get("customer") || "";

  const [customerId, setCustomerId] = useState<string>(urlCust);
  const [resolving, setResolving] = useState<boolean>(!urlCust);

  useEffect(() => {
    if (urlCust) {
      setCustomerId(urlCust);
      setResolving(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        // Check server-verified session first
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        const meData = await meRes.json().catch(() => null);
        const session = meData?.session;

        if (cancelled) return;

        if (session?.role === "customer" && session.customerId) {
          setCustomerId(session.customerId);
          setResolving(false);
          return;
        }

        if (session?.role === "admin") {
          const cRes = await fetch("/api/customers", { cache: "no-store" });
          const list = cRes.ok ? await cRes.json() : [];
          if (!cancelled && Array.isArray(list) && list.length > 0) {
            setCustomerId(list[0].id);
            setResolving(false);
            return;
          }
        }

        // Neither ?customer= link nor authenticated session -> go to /login
        setResolving(false);
        const target = encodeURIComponent(pathname || "/customer/dashboard");
        router.replace(`/login?redirect=${target}`);
      } catch {
        if (!cancelled) setResolving(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [urlCust, pathname, router]);

  return { customerId, resolving };
}
