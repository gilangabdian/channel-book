"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { triggerAuthPrompt } from "@/components/auth/AuthPromptPopover";

interface CollectionActionsProps {
  collectionId: string;
  initialSaved?: boolean;
  isLoggedIn?: boolean;
}

export function CollectionActions({
  collectionId,
  initialSaved = false,
  isLoggedIn = false,
}: CollectionActionsProps) {
  const router = useRouter();
  const [isSaved, setIsSaved] = useState(initialSaved);
  const [isCopied, setIsCopied] = useState(false);

  const handleToggleSave = () => {
    if (!isLoggedIn) {
      triggerAuthPrompt({
        title: "Save to your library",
        message: "Log in to save this collection and access it anytime.",
        anchorId: "navbar-login-btn",
        router,
      });
      return;
    }

    setIsSaved((prev) => !prev);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("collection:saved", { detail: { collectionId, isSaved: !isSaved } }));
    }
  };

  const handleShare = async () => {
    try {
      if (typeof window !== "undefined") {
        await navigator.clipboard.writeText(window.location.href);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
      }
    } catch {
      // Fallback
      setIsCopied(false);
    }
  };

  return (
    <div className="flex items-center gap-3 mt-4">
      <Button
        onClick={handleToggleSave}
        className={
          isSaved
            ? "bg-neutral-800 hover:bg-neutral-900 text-white gap-2 text-sm font-semibold rounded-full px-5 h-10 shadow-sm"
            : "bg-[#A6B37D] hover:bg-[#95A26C] text-white gap-2 text-sm font-semibold rounded-full px-5 h-10 shadow-sm"
        }
      >
        {isSaved ? (
          <>
            <Check className="size-4" />
            Saved to Library
          </>
        ) : (
          <>
            <Plus className="size-4" />
            Save to Library
          </>
        )}
      </Button>

      <Button
        variant="outline"
        onClick={handleShare}
        className="gap-2 text-sm font-semibold rounded-full px-4 h-10 border-neutral-200 text-neutral-700 hover:bg-neutral-50"
      >
        <Share2 className="size-4 text-neutral-500" />
        {isCopied ? "Link Copied!" : "Share"}
      </Button>
    </div>
  );
}
