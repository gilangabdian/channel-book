import { createClient } from "@/lib/supabase/server";

export interface CollectionBook {
  book_id: string;
  title: string;
  cover_url: string | null;
  item_type?: "book" | "manga";
}

export interface CollectionUser {
  id: string;
  username: string;
  avatar_url?: string | null;
}

export interface Collection {
  id: string;
  title: string;
  description: string | null;
  cover_url: string | null;
  user_id: string;
  is_public: boolean;
  books: CollectionBook[];
  user?: CollectionUser;
  saves_count?: number;
}

export interface CollectionItem {
  id: string;
  title: string;
  cover_image: string | null;
  type: "book" | "manga";
  authors: string[];
  rating?: number | null;
  published_date?: string | null;
  description?: string | null;
  categories: string[];
}

export interface CollectionDetail {
  id: string;
  title: string;
  description: string | null;
  cover_url: string | null;
  user_id: string;
  is_public: boolean;
  created_at?: string;
  saves_count: number;
  user: CollectionUser;
  items: CollectionItem[];
}

interface DbProfile {
  id: string;
  username: string | null;
  avatar_url: string | null;
}

interface DbCollectionItem {
  id?: string;
  item_id: string;
  item_type?: "book" | "manga";
  title: string;
  cover_url: string | null;
}

interface DbCollection {
  id: string;
  title: string;
  description: string | null;
  cover_url: string | null;
  user_id: string;
  is_public: boolean;
  created_at?: string;
  profiles?: DbProfile | DbProfile[] | null;
  collection_items?: DbCollectionItem[] | null;
}

/**
 * Fetch public collections to display on the Home page.
 */
export async function getPublicCollections(limit: number = 10): Promise<Collection[]> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("collections")
      .select(`
        id,
        title,
        description,
        cover_url,
        user_id,
        is_public,
        profiles:user_id (
          id,
          username,
          avatar_url
        ),
        collection_items (
          item_id,
          item_type,
          title,
          cover_url
        )
      `)
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) {
      return [];
    }

    const collections = data as unknown as DbCollection[];
    return collections.map((col: DbCollection) => {
      const profile = Array.isArray(col.profiles) ? col.profiles[0] : col.profiles;
      return {
        id: col.id,
        title: col.title,
        description: col.description,
        cover_url: col.cover_url,
        user_id: col.user_id,
        is_public: col.is_public,
        user: profile ? {
          id: profile.id,
          username: profile.username || "curator",
          avatar_url: profile.avatar_url || null,
        } : {
          id: col.user_id,
          username: "curator",
          avatar_url: null,
        },
        saves_count: 12,
        books: Array.isArray(col.collection_items)
          ? col.collection_items.map((item: DbCollectionItem) => ({
              book_id: item.item_id,
              title: item.title,
              cover_url: item.cover_url,
              item_type: item.item_type || "book",
            }))
          : [],
      };
    });
  } catch (error) {
    console.error("Error fetching collections:", error);
    return [];
  }
}

/**
 * Fetch collection detail by ID.
 * Returns Supabase data or a rich mock fallback for demonstration.
 */
export async function getCollectionById(id: string): Promise<CollectionDetail | null> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("collections")
      .select(`
        id,
        title,
        description,
        cover_url,
        user_id,
        is_public,
        created_at,
        profiles:user_id (
          id,
          username,
          avatar_url
        ),
        collection_items (
          id,
          item_id,
          item_type,
          title,
          cover_url
        )
      `)
      .eq("id", id)
      .maybeSingle();

    if (data && !error) {
      const col = data as unknown as DbCollection;
      const profile = Array.isArray(col.profiles) ? col.profiles[0] : col.profiles;
      return {
        id: col.id,
        title: col.title,
        description: col.description || "A specially curated collection of reading materials.",
        cover_url: col.cover_url,
        user_id: col.user_id,
        is_public: col.is_public,
        created_at: col.created_at,
        saves_count: 14,
        user: {
          id: profile?.id || col.user_id,
          username: profile?.username || "abdian_reader",
          avatar_url: profile?.avatar_url || null,
        },
        items: (col.collection_items || []).map((ci: DbCollectionItem) => ({
          id: ci.item_id,
          title: ci.title,
          cover_image: ci.cover_url,
          type: ci.item_type || "book",
          authors: ["Curated Author"],
          rating: 4.8,
          published_date: "2024",
          description: "Part of this curated reading collection.",
          categories: ["Reading"],
        })),
      };
    }
  } catch (err) {
    console.error("Error fetching collection detail from Supabase:", err);
  }

  // Fallback mock detail for demo collections
  return getMockCollectionDetail(id);
}

function getMockCollectionDetail(id: string): CollectionDetail {
  const mockCollectionsData: Record<string, Partial<CollectionDetail>> = {
    "dummy-0": {
      title: "Epic Worldbuilding & Fantasy Epics",
      description: "A handpicked selection of sprawling high fantasies, mythical lore, and gripping sagas across books and manga.",
      cover_url: "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&q=80&w=800",
      saves_count: 38,
    },
    "dummy-1": {
      title: "Mindset, Philosophy & Growth",
      description: "Timeless wisdom from foundational books and thought-provoking manga to sharpen mental clarity and focus.",
      saves_count: 24,
    },
    "dummy-2": {
      title: "Dark Fantasy & Psychological Thrillers",
      description: "Intense narratives dealing with struggle, sacrifice, and the deeper edges of human ambition.",
      saves_count: 42,
    },
    "dummy-3": {
      title: "Weekend Quick Reads & Page Turners",
      description: "Fast-paced stories with exhilarating plots you can binge and finish over a relaxing weekend.",
      saves_count: 19,
    },
  };

  const selectedMock = mockCollectionsData[id] || {
    title: `Curated Collection (${id.replace("dummy-", "#")})`,
    description: "An inspiring collection of books and manga curated by the community for readers of all tastes.",
    saves_count: 12,
  };

  const sampleItems: CollectionItem[] = [
    {
      id: "105398",
      title: "Solo Leveling",
      cover_image: "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx105398-b673Vt5ZSuz3.jpg",
      type: "manga",
      authors: ["Seong-Rak Jang", "Chu-Gong"],
      rating: 4.9,
      published_date: "2018",
      description: "10 years ago, after the 'Gate' that connected the real world with the monster world opened, some of the ordinary, everyday people received the power to hunt monsters within the Gate. They are known as 'Hunters'.",
      categories: ["Action", "Fantasy"],
    },
    {
      id: "30002",
      title: "Berserk",
      cover_image: "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx30002-z5HXnvsZ5Tsz.png",
      type: "manga",
      authors: ["Kentarou Miura"],
      rating: 4.9,
      published_date: "1989",
      description: "Guts, a former mercenary now known as the 'Black Swordsman', is out for revenge. After a tumultuous childhood, he finally finds someone he respects and believes he can trust, only to have everything taken away.",
      categories: ["Dark Fantasy", "Supernatural"],
    },
    {
      id: "101517",
      title: "Jujutsu Kaisen",
      cover_image: "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx101517-H3TdM3g5ZUe9.jpg",
      type: "manga",
      authors: ["Gege Akutami"],
      rating: 4.8,
      published_date: "2018",
      description: "Yuuji Itadori is a boy with tremendous physical strength, though he lives a completely ordinary high school life. One day, to save a classmate who has been attacked by curses, he eats the finger of Ryoumen Sukuna.",
      categories: ["Supernatural", "Action"],
    },
    {
      id: "30013",
      title: "One Piece",
      cover_image: "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx30013-17p7b9eQpm8d.jpg",
      type: "manga",
      authors: ["Eiichiro Oda"],
      rating: 4.9,
      published_date: "1997",
      description: "Gol D. Roger was known as the 'Pirate King', the strongest and most infamous being to have sailed the Grand Line. The capture and death of Roger by the World Government brought a change throughout the world.",
      categories: ["Adventure", "Fantasy"],
    },
    {
      id: "8U2oAAAAQBAJ",
      title: "Harry Potter and the Sorcerer's Stone",
      cover_image: "https://books.google.com/books/content?id=8U2oAAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api",
      type: "book",
      authors: ["J.K. Rowling"],
      rating: 4.8,
      published_date: "1997",
      description: "Harry Potter has never even heard of Hogwarts when the letters start dropping on the doormat at number four, Privet Drive. Addressed in green ink on yellowish parchment with a purple seal, they are swiftly confiscated.",
      categories: ["Fantasy", "Young Adult"],
    },
    {
      id: "WR13CgAAQBAJ",
      title: "Atomic Habits",
      cover_image: "https://books.google.com/books/content?id=WR13CgAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api",
      type: "book",
      authors: ["James Clear"],
      rating: 4.9,
      published_date: "2018",
      description: "No matter your goals, Atomic Habits offers a proven framework for improving every day. James Clear reveals practical strategies that will teach you exactly how to form good habits, break bad ones, and master behaviors.",
      categories: ["Self-Help", "Productivity"],
    },
    {
      id: "nggnmAEACAAJ",
      title: "Dune",
      cover_image: "https://books.google.com/books/content?id=nggnmAEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api",
      type: "book",
      authors: ["Frank Herbert"],
      rating: 4.7,
      published_date: "1965",
      description: "Set on the desert planet Arrakis, Dune is the story of the boy Paul Atreides, heir to a noble family tasked with ruling an inhospitable world where the only thing of value is the 'spice' melange.",
      categories: ["Sci-Fi", "Classic"],
    },
    {
      id: "s1gVAAAAYAAJ",
      title: "The Great Gatsby",
      cover_image: "https://books.google.com/books/content?id=s1gVAAAAYAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api",
      type: "book",
      authors: ["F. Scott Fitzgerald"],
      rating: 4.6,
      published_date: "1925",
      description: "The Great Gatsby is a 1925 novel by American writer F. Scott Fitzgerald. Set in the Jazz Age on Long Island, near New York City, the story depicts first-person narrator Nick Carraway's interactions with mysterious Jay Gatsby.",
      categories: ["Fiction", "Classics"],
    },
  ];

  return {
    id,
    title: selectedMock.title || "Curated Reading Collection",
    description: selectedMock.description || "A specially curated list of books and manga for your reading journey.",
    cover_url: selectedMock.cover_url || null,
    user_id: "user-curator",
    is_public: true,
    created_at: new Date().toISOString(),
    saves_count: selectedMock.saves_count || 12,
    user: {
      id: "user-curator",
      username: "abdian_reader",
      avatar_url: null,
    },
    items: sampleItems,
  };
}
