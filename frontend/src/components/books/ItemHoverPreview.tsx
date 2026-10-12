"use client";

import { useState, useRef, useEffect, ReactNode, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Star, Calendar, User } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ItemPreviewData {
  id: string;
  title: string;
  authors?: string[];
  cover_image?: string | null;
  published_date?: string | null;
  rating?: number | null;
  description?: string | null;
  categories?: string[];
  type?: string;
}

interface Coords {
  top: number;
  left: number;
  side: "right" | "left";
  arrowTop: number;
}

interface ItemHoverPreviewProps {
  item: ItemPreviewData;
  children: ReactNode;
  className?: string;
  anchorSelector?: string;
}

function subscribe(callback: () => void) {
  window.addEventListener("resize", callback);
  const mediaQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  if (mediaQuery.addEventListener) {
    mediaQuery.addEventListener("change", callback);
  }
  return () => {
    window.removeEventListener("resize", callback);
    if (mediaQuery.removeEventListener) {
      mediaQuery.removeEventListener("change", callback);
    }
  };
}

function getSnapshot() {
  if (typeof window === "undefined") return false;
  // Strict desktop-only condition: large screen (>= 1024px) AND fine mouse pointer capable of hovering
  return window.innerWidth >= 1024 && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function getServerSnapshot() {
  return false;
}

/**
 * Format and limit synopsis to 4 sentences or ~320 characters,
 * adding an ellipsis (...) if truncated.
 */
function cleanAndLimitDescription(rawText?: string | null, maxSentences = 4, maxChars = 320): string {
  if (!rawText) return "No description available for this title.";
  // Strip HTML tags and normalize whitespace
  const clean = rawText.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return "No description available for this title.";

  const sentences = clean.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [clean];
  let result = sentences.slice(0, maxSentences).join("").trim();

  if (result.length > maxChars) {
    result = result.substring(0, maxChars).trim() + "...";
  } else if (sentences.length > maxSentences || clean.length > result.length) {
    if (result.endsWith(".")) {
      result = result.slice(0, -1) + "...";
    } else {
      result += "...";
    }
  }
  return result;
}

export function ItemHoverPreview({ item, children, className, anchorSelector }: ItemHoverPreviewProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<Coords | null>(null);
  const isDesktop = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const triggerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Close hover preview if user scrolls window or carousel
  useEffect(() => {
    if (!isOpen) return;
    const handleScroll = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setIsOpen(false);
    };
    window.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("scroll", handleScroll, { capture: true });
    };
  }, [isOpen]);

  // Cleanup pending timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleMouseEnter = () => {
    if (!isDesktop) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (!triggerRef.current) return;
      
      const targetEl = anchorSelector
        ? (triggerRef.current.querySelector(anchorSelector) as HTMLElement) || triggerRef.current
        : triggerRef.current;

      const rect = targetEl.getBoundingClientRect();
      const popoverWidth = 350; // Steam-style tooltip width
      const estimatedHeight = 260;

      // Horizontal side detection: prefer right, flip to left if near right viewport edge
      const spaceRight = window.innerWidth - rect.right;
      const side: "right" | "left" = spaceRight >= popoverWidth + 24 ? "right" : "left";

      let left = side === "right" ? rect.right + 12 : rect.left - popoverWidth - 12;

      // Clamp horizontal within screen margins
      if (left < 16) left = 16;
      if (left + popoverWidth > window.innerWidth - 16) {
        left = window.innerWidth - popoverWidth - 16;
      }

      // Vertical alignment: align with top of card, but clamp within viewport
      let top = rect.top;
      const maxTop = window.innerHeight - estimatedHeight - 16;
      if (top < 16) top = 16;
      if (top > maxTop) top = Math.max(16, maxTop);

      // Arrow points directly towards upper-third of the target item
      const targetAnchorY = rect.top + Math.min(rect.height * 0.35, 48);
      let arrowTop = targetAnchorY - top;
      arrowTop = Math.max(20, Math.min(arrowTop, estimatedHeight - 28));

      setCoords({ top, left, side, arrowTop });
      setIsOpen(true);
    }, 220); // 220ms delay prevents unwanted popups on fast pointer sweeps
  };

  const handleMouseLeave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsOpen(false);
  };

  // Strictly desktop only: on mobile/tablet or non-desktop pointer, render children directly with zero popover overhead
  if (!isDesktop) {
    return className ? <div className={className}>{children}</div> : <>{children}</>;
  }

  const formattedDesc = cleanAndLimitDescription(item.description);
  const authorText = item.authors && item.authors.length > 0 ? item.authors.join(", ") : "Unknown Author";
  const releaseYear = item.published_date ? item.published_date.substring(0, 4) : null;
  const ratingScore = item.rating ? Number(item.rating).toFixed(1) : null;

  return (
    <div
      ref={triggerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cn("relative inline-block w-full", className)}
    >
      {children}

      {isOpen && coords && createPortal(
        <div
          style={{
            position: "fixed",
            top: coords.top,
            left: coords.left,
            zIndex: 9999,
          }}
          className={cn(
            "w-[350px] p-4 rounded-2xl bg-white shadow-2xl border border-neutral-200/90 backdrop-blur-md",
            "pointer-events-none select-none transition-all duration-200 animate-in fade-in zoom-in-95",
            coords.side === "right" ? "slide-in-from-left-2" : "slide-in-from-right-2"
          )}
        >
          {/* Steam-Style Arrow Pointer */}
          <div
            style={{ top: coords.arrowTop }}
            className={cn(
              "absolute -translate-y-1/2 size-3.5 bg-white pointer-events-none",
              coords.side === "right"
                ? "-left-[8px] border-l border-b border-neutral-200/90 rotate-45"
                : "-right-[8px] border-r border-t border-neutral-200/90 rotate-45"
            )}
          />

          {/* Header: Title */}
          <h4 className="font-bold text-neutral-900 text-sm leading-snug line-clamp-2" title={item.title}>
            {item.title}
          </h4>

          {/* Author: Prominently displayed */}
          <div className="flex items-center gap-1.5 text-xs text-neutral-600 font-medium mt-1">
            <User className="size-3.5 shrink-0 text-[#A6B37D]" />
            <span className="line-clamp-1 font-semibold">{authorText}</span>
          </div>

          {/* Meta Info Bar: Year & Rating & Categories */}
          <div className="flex items-center gap-3 mt-2.5 pt-2 border-t border-neutral-100 text-xs">
            {/* Release Year */}
            {releaseYear && (
              <div className="flex items-center gap-1 text-neutral-600 font-medium">
                <Calendar className="size-3.5 text-neutral-400" />
                <span>{releaseYear}</span>
              </div>
            )}

            {/* Rating */}
            {ratingScore ? (
              <div className="flex items-center gap-1 font-semibold text-neutral-800">
                <Star className="size-3.5 fill-amber-400 text-amber-400" />
                <span>{ratingScore}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-neutral-400 text-[11px]">
                <Star className="size-3.5 text-neutral-300" />
                <span>No rating</span>
              </div>
            )}

            {/* Category tag */}
            {item.categories && item.categories.length > 0 && (
              <span className="ml-auto px-2 py-0.5 rounded-full bg-[#A6B37D]/15 text-[#A6B37D] font-semibold text-[10px] line-clamp-1 max-w-[90px] truncate">
                {item.categories[0]}
              </span>
            )}
          </div>

          {/* Synopsis / Description */}
          <div className="mt-2.5 text-xs text-neutral-600 leading-relaxed font-normal bg-neutral-50/80 p-2.5 rounded-xl border border-neutral-100">
            <p className="line-clamp-5">{formattedDesc}</p>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
