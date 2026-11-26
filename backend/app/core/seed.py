"""
Idempotent database seeder for Channel PostgreSQL database.
Populates a demo curator profile and public collections with books & manga
so the Home page and Collection Detail pages immediately serve real PostgreSQL data.
Uses no hardcoded production passwords (curator account has password_hash=None).
"""
import asyncio
import logging
from sqlalchemy import select
from app.core.db import AsyncSessionLocal
from app.core.models import Collection, CollectionItem, User

logger = logging.getLogger(__name__)

DEMO_CURATOR_EMAIL = "curator@channel.local"
DEMO_CURATOR_USERNAME = "abdian_reader"

SEED_COLLECTIONS = [
    {
        "title": "Epic Worldbuilding & Fantasy Epics",
        "description": "A handpicked selection of sprawling high fantasies, mythical lore, and gripping sagas across books and manga.",
        "cover_url": "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&q=80&w=800",
        "items": [
            {
                "item_id": "105398",
                "item_type": "manga",
                "title": "Solo Leveling",
                "authors": ["Seong-Rak Jang", "Chu-Gong"],
                "cover_url": "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx105398-b673Vt5ZSuz3.jpg",
                "rating": 4.9,
                "published_date": "2018",
                "description": "10 years ago, after the 'Gate' that connected the real world with the monster world opened, some of the ordinary, everyday people received the power to hunt monsters within the Gate.",
                "categories": ["Action", "Fantasy"],
            },
            {
                "item_id": "30013",
                "item_type": "manga",
                "title": "One Piece",
                "authors": ["Eiichiro Oda"],
                "cover_url": "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx30013-17p7b9eQpm8d.jpg",
                "rating": 4.9,
                "published_date": "1997",
                "description": "Monkey D. Luffy sets sail with his crew on a grand adventure across the Grand Line to find the legendary treasure One Piece and become King of the Pirates.",
                "categories": ["Adventure", "Fantasy"],
            },
            {
                "item_id": "8U2oAAAAQBAJ",
                "item_type": "book",
                "title": "Harry Potter and the Sorcerer's Stone",
                "authors": ["J.K. Rowling"],
                "cover_url": "https://books.google.com/books/content?id=8U2oAAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api",
                "rating": 4.8,
                "published_date": "1997",
                "description": "Harry Potter has never even heard of Hogwarts when the letters start dropping on the doormat at number four, Privet Drive.",
                "categories": ["Fantasy", "Young Adult"],
            },
            {
                "item_id": "nggnmAEACAAJ",
                "item_type": "book",
                "title": "Dune",
                "authors": ["Frank Herbert"],
                "cover_url": "https://books.google.com/books/content?id=nggnmAEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api",
                "rating": 4.7,
                "published_date": "1965",
                "description": "Set on the desert planet Arrakis, Dune is the story of the boy Paul Atreides, heir to a noble family tasked with ruling an inhospitable world.",
                "categories": ["Sci-Fi", "Classic"],
            },
        ],
    },
    {
        "title": "Mindset, Philosophy & Growth",
        "description": "Timeless wisdom from foundational books and thought-provoking stories to sharpen mental clarity and focus.",
        "cover_url": None,
        "items": [
            {
                "item_id": "WR13CgAAQBAJ",
                "item_type": "book",
                "title": "Atomic Habits",
                "authors": ["James Clear"],
                "cover_url": "https://books.google.com/books/content?id=WR13CgAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api",
                "rating": 4.9,
                "published_date": "2018",
                "description": "No matter your goals, Atomic Habits offers a proven framework for improving every day through tiny, compounding changes.",
                "categories": ["Self-Help", "Productivity"],
            },
            {
                "item_id": "s1gVAAAAYAAJ",
                "item_type": "book",
                "title": "The Great Gatsby",
                "authors": ["F. Scott Fitzgerald"],
                "cover_url": "https://books.google.com/books/content?id=s1gVAAAAYAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api",
                "rating": 4.6,
                "published_date": "1925",
                "description": "Set in the Jazz Age on Long Island, near New York City, the story depicts first-person narrator Nick Carraway's interactions with mysterious Jay Gatsby.",
                "categories": ["Fiction", "Classics"],
            },
        ],
    },
    {
        "title": "Dark Fantasy & Psychological Thrillers",
        "description": "Intense narratives dealing with struggle, sacrifice, and the deeper edges of human ambition.",
        "cover_url": None,
        "items": [
            {
                "item_id": "30002",
                "item_type": "manga",
                "title": "Berserk",
                "authors": ["Kentarou Miura"],
                "cover_url": "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx30002-z5HXnvsZ5Tsz.png",
                "rating": 4.9,
                "published_date": "1989",
                "description": "Guts, a former mercenary now known as the 'Black Swordsman', is out for revenge across a ruthless medieval world.",
                "categories": ["Dark Fantasy", "Supernatural"],
            },
            {
                "item_id": "105778",
                "item_type": "manga",
                "title": "Chainsaw Man",
                "authors": ["Tatsuki Fujimoto"],
                "cover_url": "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx105778-euxXZEIfDY2u.png",
                "rating": 4.8,
                "published_date": "2018",
                "description": "Denji has a simple dream—to live a happy and peaceful life, spending time with a girl he likes, until he fuses with his devil dog Pochita.",
                "categories": ["Action", "Supernatural"],
            },
        ],
    },
    {
        "title": "Weekend Quick Reads & Page Turners",
        "description": "Fast-paced stories with exhilarating plots you can binge and finish over a relaxing weekend.",
        "cover_url": None,
        "items": [
            {
                "item_id": "101517",
                "item_type": "manga",
                "title": "Jujutsu Kaisen",
                "authors": ["Gege Akutami"],
                "cover_url": "https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx101517-H3TdM3g5ZUe9.jpg",
                "rating": 4.8,
                "published_date": "2018",
                "description": "Yuuji Itadori is a boy with tremendous physical strength who enters the hidden world of Jujutsu Sorcerers and Curses.",
                "categories": ["Supernatural", "Action"],
            },
        ],
    },
]


async def seed_initial_data() -> None:
    """Idempotently seed demo curator and public collections if not already present."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(User).where(User.email == DEMO_CURATOR_EMAIL)
        )
        curator = result.scalar_one_or_none()

        if curator is None:
            curator = User(
                email=DEMO_CURATOR_EMAIL,
                username=DEMO_CURATOR_USERNAME,
                password_hash=None,  # Non-login system curator account
                avatar_url=None,
            )
            session.add(curator)
            await session.flush()

        existing_cols_res = await session.execute(
            select(Collection.title).where(Collection.user_id == curator.id)
        )
        existing_titles = set(existing_cols_res.scalars().all())

        created_count = 0
        for col_data in SEED_COLLECTIONS:
            if col_data["title"] in existing_titles:
                continue

            col = Collection(
                user_id=curator.id,
                title=col_data["title"],
                description=col_data["description"],
                cover_url=col_data["cover_url"],
                is_public=True,
            )
            session.add(col)
            await session.flush()

            for item_data in col_data["items"]:
                session.add(
                    CollectionItem(
                        collection_id=col.id,
                        item_id=item_data["item_id"],
                        item_type=item_data["item_type"],
                        title=item_data["title"],
                        authors=item_data["authors"],
                        cover_url=item_data["cover_url"],
                        rating=item_data["rating"],
                        published_date=item_data["published_date"],
                        description=item_data["description"],
                        categories=item_data["categories"],
                    )
                )
            created_count += 1

        await session.commit()
        if created_count > 0:
            logger.info("Seeded %d demo public collections.", created_count)
        else:
            logger.info("Demo seed collections already present; skipping.")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(seed_initial_data())
