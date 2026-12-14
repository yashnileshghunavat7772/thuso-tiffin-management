import React from "react";
import { cn } from "@/lib/utils";

export function SkeletonBox({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-stone-200/75",
        className
      )}
    />
  );
}

export function KpiGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-2xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <SkeletonBox className="h-3 w-20 rounded-md" />
            <SkeletonBox className="h-7 w-7 rounded-lg" />
          </div>
          <SkeletonBox className="h-7 w-24 rounded-lg" />
          <SkeletonBox className="h-3 w-28 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function TableRowsSkeleton({
  rows = 5,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div className="bg-white border border-stone-200/80 rounded-2xl overflow-hidden shadow-2xs">
      <div className="px-4 py-3 border-b border-stone-100 bg-stone-50/70 flex items-center gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonBox key={i} className="h-3 flex-1 rounded-md" />
        ))}
      </div>
      <div className="divide-y divide-stone-100">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="px-4 py-4 flex items-center gap-4">
            {Array.from({ length: cols }).map((_, cIdx) => (
              <SkeletonBox
                key={cIdx}
                className={cn(
                  "h-4 rounded-md",
                  cIdx === 0 ? "w-24" : "flex-1"
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardsListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-stone-200/80 p-5 space-y-3 shadow-2xs"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <SkeletonBox className="h-4 w-40 rounded-md" />
              <SkeletonBox className="h-3 w-56 rounded-md" />
            </div>
            <SkeletonBox className="h-8 w-24 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
