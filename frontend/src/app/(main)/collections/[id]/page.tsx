import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Library } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BookCard } from "@/components/books/BookCard";
import { getCollectionById } from "@/features/collections/api/collections";
import { CollectionActions } from "./_components/CollectionActions";

// Generate a soft pastel gradient based on collection ID
function getGradientFromId(id: string) {
  const gradients = [
    "from-[#A6B37D]/30 via-[#FEFAE0] to-[#A6B37D]/10",
    "from-amber-100 via-orange-50 to-stone-100",
    "from-emerald-100 via-teal-50 to-neutral-100",
    "from-blue-100 via-sky-50 to-indigo-100/30",
    "from-rose-100 via-pink-50 to-purple-100/30",
  ];
  const hash = id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return gradients[hash % gradients.length];
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function CollectionDetailPage({ params }: PageProps) {
  const { id } = await params;
  const collection = await getCollectionById(id);

  if (!collection) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isLoggedIn = !!user;

  const gradient = getGradientFromId(collection.id);
  const initial = collection.user?.username
    ? collection.user.username.slice(0, 2).toUpperCase()
    : "CU";

  return (
    <div className="min-h-screen bg-white pb-24 pt-4 sm:pt-6">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6">
        {/* HEADER: Spotify / Goodreads Playlist Style */}
        <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-start md:items-end pb-6">
          {/* Top-Left: Collection Cover */}
          <div className="w-44 h-44 sm:w-52 sm:h-52 md:w-56 md:h-56 rounded-xl shadow-md overflow-hidden shrink-0 border border-neutral-200/80 relative">
            {collection.cover_url ? (
              <Image
                src={collection.cover_url.replace("http:", "https:")}
                alt={collection.title}
                fill
                priority
                className="object-cover"
                sizes="(max-width: 768px) 208px, 224px"
              />
            ) : (
              <div
                className={`w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br ${gradient} text-[#A6B37D]`}
              >
                <Library className="size-16 mb-2 drop-shadow-sm opacity-80" />
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 text-center line-clamp-2 px-2">
                  {collection.title}
                </span>
              </div>
            )}
          </div>

          {/* Right Column: Meta Info */}
          <div className="flex-1 min-w-0">
            {/* Small Title-Case Label */}
            <span className="text-xs sm:text-sm font-medium text-neutral-500">
              Public Collection
            </span>

            {/* Collection Title (balanced size) */}
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-neutral-900 leading-tight mt-1 mb-2 tracking-tight">
              {collection.title}
            </h1>

            {/* Description (if available) */}
            {collection.description && (
              <p className="text-sm sm:text-base text-neutral-600 line-clamp-3 mb-4 max-w-2xl leading-relaxed font-normal">
                {collection.description}
              </p>
            )}

            {/* Creator & Metrics Row */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-neutral-600 font-normal">
              {/* Shadcn Avatar */}
              <Avatar className="size-7 border border-neutral-200 shadow-xs">
                {collection.user?.avatar_url && (
                  <AvatarImage
                    src={collection.user.avatar_url}
                    alt={collection.user.username}
                  />
                )}
                <AvatarFallback className="bg-[#A6B37D] text-white text-[11px] font-bold">
                  {initial}
                </AvatarFallback>
              </Avatar>

              {/* Clickable Creator Username */}
              <Link
                href={`/user/${collection.user?.username || "curator"}`}
                className="font-semibold text-neutral-900 hover:text-[#A6B37D] transition-colors"
              >
                @{collection.user?.username || "curator"}
              </Link>

              <span className="text-neutral-300">•</span>

              {/* Saves Count (plain text without bookmark icon) */}
              <span className="font-medium text-neutral-700">
                {collection.saves_count} saves
              </span>

              <span className="text-neutral-300">•</span>

              {/* Total Items Count */}
              <span className="font-medium text-neutral-700">
                {collection.items.length} items
              </span>
            </div>

            {/* Action Buttons: Save to Library & Share */}
            <CollectionActions collectionId={collection.id} isLoggedIn={isLoggedIn} />
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-neutral-200/80 my-8 sm:my-10" />

        {/* BODY: Unified Books & Manga Grid (No filter pills, consistent with Home page cards) */}
        {collection.items && collection.items.length > 0 ? (
          <div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
              {collection.items.map((item) => (
                <BookCard
                  key={`${item.type}-${item.id}`}
                  className="w-full"
                  book={{
                    id: item.id,
                    title: item.title,
                    authors: item.authors || [],
                    cover_image: item.cover_image ?? null,
                    type: item.type,
                    rating: item.rating,
                    published_date: item.published_date ?? null,
                    description: item.description,
                    categories: item.categories || [],
                  }}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="py-16 text-center">
            <div className="inline-flex size-14 items-center justify-center rounded-full bg-neutral-100 text-neutral-400 mb-3">
              <Library className="size-6" />
            </div>
            <h3 className="text-base font-semibold text-neutral-800">
              No items in this collection yet
            </h3>
            <p className="text-sm text-neutral-500 mt-1 max-w-sm mx-auto">
              This collection currently doesn&apos;t have any books or manga added to it.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
