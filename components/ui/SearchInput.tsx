"use client";

import React, { useRef, useState } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  shortcutHint?: string;
  loading?: boolean;
  size?: "sm" | "md";
  tone?: "default" | "amber" | "subtle";
  inputRef?: React.RefObject<HTMLInputElement>;
  ariaLabel?: string;
}

export default function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  className,
  inputClassName,
  shortcutHint,
  loading = false,
  size = "md",
  tone = "default",
  inputRef,
  ariaLabel,
}: SearchInputProps) {
  const internalRef = useRef<HTMLInputElement>(null);
  const resolvedRef = inputRef || internalRef;
  const [focused, setFocused] = useState(false);

  const handleClear = () => {
    onChange("");
    resolvedRef.current?.focus();
  };

  return (
    <div
      className={cn(
        "search-shell group relative flex items-center",
        tone === "amber" && "search-shell-amber",
        className
      )}
    >
      {/* Subtle glowing aura ring behind input on focus */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -inset-[2px] rounded-[14px] transition-opacity duration-200 blur-[4px]",
          focused ? "opacity-100" : "opacity-0",
          tone === "amber"
            ? "bg-gradient-to-r from-amber-400/25 via-amber-500/20 to-orange-400/25"
            : "bg-gradient-to-r from-amber-400/20 via-amber-500/15 to-stone-400/15"
        )}
      />

      {loading ? (
        <Loader2
          className={cn(
            "search-icon w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 z-10 animate-spin text-amber-600 pointer-events-none"
          )}
        />
      ) : (
        <Search
          className={cn(
            "search-icon absolute top-1/2 -translate-y-1/2 z-10 pointer-events-none text-stone-400",
            size === "sm" ? "w-3.5 h-3.5 left-3" : "w-4 h-4 left-3.5"
          )}
        />
      )}

      <input
        ref={resolvedRef}
        type="text"
        inputMode="search"
        value={value}
        aria-label={ariaLabel || placeholder}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "relative z-0 w-full rounded-xl border text-stone-900 placeholder:text-stone-400 transition-all duration-200",
          tone === "amber"
            ? "bg-amber-50/40 border-amber-200/80 hover:border-amber-300 focus:bg-white focus:border-amber-500"
            : tone === "subtle"
            ? "bg-stone-50/90 border-stone-200/70 hover:bg-white hover:border-stone-300 focus:bg-white focus:border-amber-500"
            : "bg-stone-50/80 border-stone-200/80 hover:bg-white hover:border-amber-300/80 focus:bg-white focus:border-amber-500",
          size === "sm"
            ? "pl-8 pr-8 py-1.5 text-xs"
            : "pl-10 pr-10 py-2 text-xs sm:text-sm",
          shortcutHint && !value && !focused && "pr-12",
          inputClassName
        )}
      />

      {value ? (
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center">
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="animate-pop-in w-5 h-5 rounded-full bg-stone-200/80 hover:bg-amber-100 text-stone-600 hover:text-amber-800 flex items-center justify-center transition-colors"
          >
            <X className="w-3 h-3" strokeWidth={2.5} />
          </button>
        </span>
      ) : shortcutHint && !focused ? (
        <kbd className="hidden sm:inline-flex items-center justify-center pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 z-10 px-1.5 py-0.5 rounded-md bg-white border border-stone-200 text-[10px] font-bold text-stone-400 shadow-2xs">
          {shortcutHint}
        </kbd>
      ) : null}
    </div>
  );
}
