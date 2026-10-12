"use client";

import Link from "next/link";
import Image from "next/image";
import { WantToReadButton } from "./WantToReadButton";
import { ItemHoverPreview } from "./ItemHoverPreview";
import { cn } from "@/lib/utils";

export interface Book {
  id: string;
  title: string;
  authors: string[];
  cover_image: string | null;
  categories: string[];
  published_date: string | null;
  type?: string;
  rating?: number | null;
  description?: string | null;
}

interface BookCardProps {
  book: Book;
  className?: string;
}

export function BookCard({ book, className }: BookCardProps) {
  return (
    <div className={cn("relative group block", className || "shrink-0 snap-start w-[160px] md:w-[200px]")}>
      <ItemHoverPreview item={book}>
        <Link href={`/item/${book.type || "book"}/${book.id}`} className="block">
        {/* Cover Buku */}
        <div className="w-full aspect-[2/3] bg-neutral-100 rounded-lg overflow-hidden relative shadow-sm border border-neutral-200 transition-shadow hover:shadow-md">
          {book.cover_image ? (
            <Image
              src={book.cover_image.replace("http:", "https:")}
              alt={book.title}
              fill
              className="object-cover transition-opacity duration-300"
              sizes="(max-width: 768px) 160px, 200px"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                if (fallback && fallback.id === 'fallback-display') {
                  fallback.style.display = 'flex';
                }
              }}
            />
          ) : null}
          
          {/* Fallback Display */}
          <div 
            id="fallback-display"
            className="w-full h-full items-center justify-center p-4 text-center bg-[#FEFAE0] text-[#A6B37D] font-bold text-sm md:text-lg overflow-hidden"
            style={{ display: book.cover_image ? 'none' : 'flex' }}
          >
            {book.title}
          </div>
        </div>
      </Link>

      {/* Wishlist Button (Terpisah agar tidak nested link) */}
      <div className="absolute top-2 right-2 z-20">
        <WantToReadButton itemId={book.id} itemType={(book.type as "book" | "manga") || "book"} />
      </div>

      {/* Teks di bawah cover */}
      <div className="mt-3 w-full">
        <Link href={`/item/${book.type || "book"}/${book.id}`}>
          <h3 className="font-bold text-neutral-900 text-sm md:text-base line-clamp-1 group-hover:text-[#A6B37D] transition-colors" title={book.title}>
            {book.title}
          </h3>
          <p className="text-xs md:text-sm text-neutral-500 line-clamp-1 mt-0.5">
            {book.authors?.join(", ") || "Unknown"}
          </p>
        </Link>
      </div>
      </ItemHoverPreview>
    </div>
  );
}
