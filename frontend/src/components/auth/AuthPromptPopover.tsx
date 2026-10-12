"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

interface PromptDetails {
  title: string;
  message: string;
  anchorId?: string;
}

export function triggerAuthPrompt(options?: {
  title?: string;
  message?: string;
  anchorId?: string;
  router?: { push: (url: string) => void };
}) {
  if (typeof window === "undefined") return;

  // On Mobile or Tablet: redirect directly to login
  if (window.innerWidth < 1024) {
    if (options?.router) {
      options.router.push("/login");
    } else {
      window.location.href = "/login";
    }
    return;
  }

  // On Desktop: dispatch event to show the floating popover below Navbar Login button
  window.dispatchEvent(
    new CustomEvent("auth:prompt", {
      detail: {
        title: options?.title || "Save to your library",
        message: options?.message || "Log in to save this collection and access it anytime.",
        anchorId: options?.anchorId || "navbar-login-btn",
      },
    })
  );
}

export function AuthPromptPopover() {
  const router = useRouter();
  const [prompt, setPrompt] = useState<PromptDetails | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; arrowLeft: number } | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleAuthPrompt = (e: Event) => {
      const customEvent = e as CustomEvent<PromptDetails>;
      const detail = customEvent.detail;
      const anchorId = detail.anchorId || "navbar-login-btn";
      const anchorEl = document.getElementById(anchorId);

      if (anchorEl) {
        const rect = anchorEl.getBoundingClientRect();
        const popoverWidth = 320;
        
        // Position below the Login button
        const top = rect.bottom + 12;
        
        // Right-align popover with the right edge of the button, clamped to screen margins
        let left = rect.right - popoverWidth;
        if (left < 16) left = 16;
        if (left + popoverWidth > window.innerWidth - 16) {
          left = window.innerWidth - popoverWidth - 16;
        }

        // Arrow points to center of Login button
        const buttonCenter = rect.left + rect.width / 2;
        const arrowLeft = Math.max(20, Math.min(buttonCenter - left, popoverWidth - 20));

        setCoords({ top, left, arrowLeft });
        setPrompt(detail);
      } else {
        // Fallback: If no anchor button found, redirect to login
        router.push("/login");
      }
    };

    window.addEventListener("auth:prompt", handleAuthPrompt);
    return () => window.removeEventListener("auth:prompt", handleAuthPrompt);
  }, [router]);

  // Close on Click Outside or Escape
  useEffect(() => {
    if (!prompt) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPrompt(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPrompt(null);
    };

    const handleScroll = () => {
      setPrompt(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [prompt]);

  if (!prompt || !coords || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={popoverRef}
      style={{
        position: "fixed",
        top: coords.top,
        left: coords.left,
        zIndex: 99999,
      }}
      className="custom-auth-popup w-[320px] p-4 rounded-xl shadow-2xl border border-neutral-200 bg-white text-neutral-800 animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200"
    >
      {/* Upward Arrow pointing directly to Login button */}
      <div
        style={{ left: coords.arrowLeft }}
        className="absolute -top-[6px] -translate-x-1/2 w-3 h-3 bg-white border-t border-l border-neutral-200 rotate-45 rounded-xs pointer-events-none"
      />

      <div className="relative z-10 bg-white">
        {/* Header with Title & Close button */}
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-bold text-base text-neutral-900 leading-snug">{prompt.title}</h4>
          <button
            type="button"
            onClick={() => setPrompt(null)}
            className="text-neutral-400 hover:text-neutral-700 p-0.5 rounded-full hover:bg-neutral-100 transition-colors"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Message */}
        <p className="text-sm font-medium pt-1.5 text-neutral-600 leading-relaxed">
          {prompt.message}
        </p>
      </div>
    </div>,
    document.body
  );
}
