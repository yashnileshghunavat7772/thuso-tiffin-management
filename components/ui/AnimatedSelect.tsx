"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AnimatedSelectOption {
  value: string;
  label: string;
  badge?: string;
  group?: string;
  disabled?: boolean;
}

export interface AnimatedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: AnimatedSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  disabled?: boolean;
  tone?: "default" | "amber" | "indigo" | "emerald";
  size?: "sm" | "md";
  align?: "left" | "right";
}

export default function AnimatedSelect({
  value,
  onChange,
  options,
  placeholder = "Select option...",
  ariaLabel,
  className,
  buttonClassName,
  menuClassName,
  disabled = false,
  tone = "default",
  size = "md",
  align = "left",
}: AnimatedSelectProps) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const enabledIndices = useMemo(
    () =>
      options
        .map((o, i) => (o.disabled ? -1 : i))
        .filter((i) => i >= 0),
    [options]
  );

  // Group options preserving order while tracking original flat index for keyboard nav
  const groupedSections = useMemo(() => {
    const sections: Array<{
      group: string | null;
      items: Array<{ opt: AnimatedSelectOption; flatIdx: number }>;
    }> = [];
    options.forEach((opt, flatIdx) => {
      const grp = opt.group || null;
      const last = sections[sections.length - 1];
      if (!last || last.group !== grp) {
        sections.push({ group: grp, items: [{ opt, flatIdx }] });
      } else {
        last.items.push({ opt, flatIdx });
      }
    });
    return sections;
  }, [options]);

  const openMenu = () => {
    if (disabled) return;
    if (containerRef.current && typeof window !== "undefined") {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < 250 && rect.top > 250);
    }
    const currentIdx = options.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(currentIdx >= 0 ? currentIdx : enabledIndices[0] ?? -1);
    setOpen(true);
  };

  const toggleMenu = () => {
    if (open) setOpen(false);
    else openMenu();
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => {
          const pos = enabledIndices.indexOf(prev);
          const nextPos = pos < 0 ? 0 : (pos + 1) % enabledIndices.length;
          return enabledIndices[nextPos] ?? prev;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => {
          const pos = enabledIndices.indexOf(prev);
          const nextPos = pos <= 0 ? enabledIndices.length - 1 : pos - 1;
          return enabledIndices[nextPos] ?? prev;
        });
      } else if (e.key === "Enter" && activeIndex >= 0 && options[activeIndex]) {
        e.preventDefault();
        if (!options[activeIndex].disabled) {
          onChange(options[activeIndex].value);
          setOpen(false);
        }
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, activeIndex, enabledIndices, onChange, options]);

  const toneTriggerClasses =
    tone === "indigo"
      ? open
        ? "bg-indigo-50/90 border-indigo-400 text-indigo-950 shadow-[0_0_0_3px_rgba(99,102,241,0.14)]"
        : value
        ? "bg-indigo-50/60 border-indigo-200 text-indigo-950 hover:border-indigo-400"
        : "bg-white border-indigo-200/80 text-stone-600 hover:border-indigo-400"
      : tone === "amber"
      ? open
        ? "bg-amber-50/90 border-amber-500 text-amber-950 shadow-[0_0_0_3px_rgba(217,119,6,0.15)]"
        : value
        ? "bg-amber-50/60 border-amber-300 text-amber-950 hover:border-amber-500"
        : "bg-white border-amber-200/80 text-stone-600 hover:border-amber-400"
      : open
      ? "bg-white border-amber-500 text-stone-950 shadow-[0_0_0_3px_rgba(217,119,6,0.14)]"
      : "bg-white border-stone-200/90 text-stone-800 hover:border-amber-400/70";

  const toneCheckColor =
    tone === "indigo" ? "text-indigo-600" : tone === "emerald" ? "text-emerald-600" : "text-amber-600";

  const toneActiveItemBg =
    tone === "indigo"
      ? "bg-indigo-50/90 text-indigo-950"
      : "bg-amber-50/90 text-amber-950";

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || placeholder}
        onClick={toggleMenu}
        className={cn(
          "w-full flex items-center justify-between gap-2 rounded-xl border text-left font-semibold transition-all duration-200 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed shadow-[0_1px_2px_rgba(24,28,36,0.03)] hover:shadow-[0_6px_16px_-10px_rgba(24,28,36,0.2)]",
          size === "sm" ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs",
          toneTriggerClasses,
          buttonClassName
        )}
      >
        <span className="truncate flex items-center gap-1.5 min-w-0">
          <span className={cn("truncate", !selectedOption && "text-stone-500 font-medium")}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span
              className={cn(
                "text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 tabular-nums",
                tone === "indigo"
                  ? "bg-indigo-100/80 text-indigo-800"
                  : "bg-stone-100 text-stone-700"
              )}
            >
              {selectedOption.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
            size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4",
            open
              ? tone === "indigo"
                ? "rotate-180 text-indigo-600"
                : "rotate-180 text-amber-600"
              : "text-stone-400"
          )}
        />
      </button>

      {open && (
        <div
          ref={listRef}
          role="listbox"
          className={cn(
            "absolute z-50 min-w-[200px] max-w-[320px] w-full max-h-64 overflow-y-auto no-scrollbar rounded-2xl bg-white/95 backdrop-blur-xl border border-stone-200/80 p-1.5 shadow-[0_18px_45px_-12px_rgba(24,28,36,0.22),0_4px_12px_-4px_rgba(217,119,6,0.08)]",
            openUp
              ? "bottom-[calc(100%+6px)] animate-dropdown-pop-up"
              : "top-[calc(100%+6px)] animate-dropdown-pop",
            align === "right" ? "right-0" : "left-0",
            menuClassName
          )}
        >
          {groupedSections.map((section, sIdx) => (
            <div key={section.group || `sec-${sIdx}`} className={cn(sIdx > 0 && "mt-1 pt-1 border-t border-stone-100")}>
              {section.group && (
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  {section.group}
                </div>
              )}
              {section.items.map(({ opt, flatIdx }) => {
                const isSelected = opt.value === value;
                const isHighlighted = flatIdx === activeIndex;
                return (
                  <button
                    key={`${opt.value}-${flatIdx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => setActiveIndex(flatIdx)}
                    onClick={() => {
                      if (opt.disabled) return;
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed",
                      isSelected
                        ? cn(toneActiveItemBg, "font-bold")
                        : isHighlighted
                        ? "bg-stone-100/90 text-stone-950 font-medium translate-x-0.5"
                        : "text-stone-700 hover:bg-stone-100/80 font-medium"
                    )}
                  >
                    <span className="truncate min-w-0">{opt.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span
                          className={cn(
                            "text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums",
                            isSelected
                              ? tone === "indigo"
                                ? "bg-indigo-200/70 text-indigo-900"
                                : "bg-amber-200/70 text-amber-900"
                              : "bg-stone-100 text-stone-600"
                          )}
                        >
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && (
                        <Check
                          className={cn("w-3.5 h-3.5 animate-pop-in", toneCheckColor)}
                          strokeWidth={2.75}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
