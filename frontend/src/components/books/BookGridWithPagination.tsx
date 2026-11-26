"use client";

import { ChevronLeft, ChevronRight, BookOpen } from "lucide-react";
import { BookCard } from "@/components/books/BookCard";
import { cn } from "@/lib/utils";

const CENTERED_BOOK_GRID_CLASS =
  "grid grid-cols-[repeat(auto-fit,160px)] md:grid-cols-[repeat(auto-fit,200px)] justify-center gap-4 md:gap-6 w-full";

interface BookGridWithPaginationProps {
  items: any[];
  isLoading: boolean;
  isValidating: boolean;
  page: number;
  setPage: (page: number | ((p: number) => number)) => void;
  hasNextPage: boolean;
  emptyMessage?: string;
  header?: React.ReactNode;
}

export function BookGridWithPagination({
  items,
  isLoading,
  isValidating,
  page,
  setPage,
  hasNextPage,
  emptyMessage = "No items found.",
  header,
}: BookGridWithPaginationProps) {
  // Loading State for initial fetch (page 1 only)
  // This prevents the grid from unmounting during pagination!
  if (isLoading && page === 1 && items.length === 0) {
    return (
      <div className={CENTERED_BOOK_GRID_CLASS}>
        {header && <div className="col-span-full mb-2">{header}</div>}
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="w-[160px] md:w-[200px] aspect-[2/3] bg-neutral-200 animate-pulse rounded-lg shadow-sm"
          />
        ))}
      </div>
    );
  }

  // Empty State (no results)
  if (!isLoading && items.length === 0) {
    return (
      <div className="w-full flex flex-col items-center">
        {header && <div className="w-full mb-6">{header}</div>}
        <div className="bg-white rounded-xl shadow-sm border border-neutral-100 p-8 md:p-12 text-center flex flex-col items-center justify-center w-full max-w-2xl mt-8 mx-auto">
          <BookOpen className="size-12 text-neutral-300 mb-4" />
          <h3 className="text-xl font-bold text-neutral-900 mb-2">No items found</h3>
          <p className="text-neutral-500 max-w-md text-sm md:text-base">
            {emptyMessage}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center">
      <div
        className={cn(
          CENTERED_BOOK_GRID_CLASS,
          "transition-opacity duration-300",
          isValidating ? "opacity-60 pointer-events-none" : "opacity-100"
        )}
      >
        {header && <div className="col-span-full mb-2">{header}</div>}
        {items.map((item, idx) => (
          <BookCard key={`${item.type || "book"}-${item.id}-${idx}`} book={item} />
        ))}
      </div>

      {/* Pagination controls */}
      <div className="flex items-center justify-center gap-3 mt-12 mb-8 w-full">
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page === 1 || isValidating}
          className="flex items-center gap-1 px-3 py-1.5 rounded border border-neutral-200 text-sm font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50 disabled:pointer-events-none transition-colors shadow-sm bg-white cursor-pointer"
        >
          <ChevronLeft className="size-4" /> Previous
        </button>

        <div className="flex items-center gap-1.5 text-sm font-bold text-neutral-600">
          {page > 2 && <span className="px-2 text-neutral-400 hidden sm:inline">...</span>}
          {page > 1 && (
            <button
              onClick={() => setPage(page - 1)}
              className="w-8 h-8 flex items-center justify-center rounded border border-transparent hover:border-neutral-200 hover:bg-neutral-50 transition-colors cursor-pointer"
            >
              {page - 1}
            </button>
          )}
          <span className="w-8 h-8 flex items-center justify-center rounded bg-[#A6B37D] text-white shadow-sm">
            {page}
          </span>
          {hasNextPage && (
            <>
              <button
                onClick={() => setPage(page + 1)}
                className="w-8 h-8 flex items-center justify-center rounded border border-transparent hover:border-neutral-200 hover:bg-neutral-50 transition-colors cursor-pointer"
              >
                {page + 1}
              </button>
              <span className="px-2 text-neutral-400 hidden sm:inline">...</span>
            </>
          )}
        </div>

        <button
          onClick={() => setPage((p) => p + 1)}
          disabled={isValidating || !hasNextPage}
          className="flex items-center gap-1 px-3 py-1.5 rounded border border-neutral-200 text-sm font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50 disabled:pointer-events-none transition-colors shadow-sm bg-white cursor-pointer"
        >
          Next <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
