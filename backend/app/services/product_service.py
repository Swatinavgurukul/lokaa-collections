from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.product import Category, Product, ProductImage
from app.models.user import User, UserRole
from app.schemas.product import (
    ProductCreateRequest,
    ProductFilterParams,
    ProductUpdateRequest,
)


class ProductService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ══════════════════════════════════════════════════════════════════════════
    # Categories
    # ══════════════════════════════════════════════════════════════════════════

    async def list_categories(self) -> list[Category]:
        result = await self.db.execute(select(Category).order_by(Category.name))
        return list(result.scalars().all())

    async def create_category(self, name: str) -> Category:
        slug = name.strip().lower().replace(" ", "-")
        conflict = await self.db.execute(
            select(Category).where(Category.slug == slug)
        )
        if conflict.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Category '{name}' already exists.",
            )
        cat = Category(name=name.strip(), slug=slug)
        self.db.add(cat)
        await self.db.flush()
        await self.db.refresh(cat)
        return cat

    async def _require_category(self, category_id: UUID) -> Category:
        result = await self.db.execute(
            select(Category).where(Category.id == category_id)
        )
        cat = result.scalar_one_or_none()
        if not cat:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Category '{category_id}' not found.",
            )
        return cat

    # ══════════════════════════════════════════════════════════════════════════
    # Products — CRUD
    # ══════════════════════════════════════════════════════════════════════════

    async def create_product(
        self, payload: ProductCreateRequest, seller_id: UUID
    ) -> Product:
        await self._require_category(payload.category_id)

        product = Product(
            name=payload.name.strip(),
            description=payload.description,
            price=payload.price,
            stock=payload.stock,
            category_id=payload.category_id,
            seller_id=seller_id,
        )
        self.db.add(product)
        await self.db.flush()
        # Reload with relations so the response schema has category + images
        return await self._load_product(product.id)

    async def get_product(self, product_id: UUID) -> Product:
        return await self._load_product(product_id)

    async def list_products(
        self, filters: ProductFilterParams
    ) -> tuple[list[Product], int]:
        conditions = self._build_conditions(filters)

        # Count before pagination
        count_stmt = select(func.count(Product.id)).where(*conditions)
        total: int = await self.db.scalar(count_stmt) or 0

        # Sort column map
        sort_map = {
            "price_asc":        Product.price.asc(),
            "price_desc":       Product.price.desc(),
            "name_asc":         Product.name.asc(),
            "name_desc":        Product.name.desc(),
            "created_at_desc":  Product.created_at.desc(),
            "created_at_asc":   Product.created_at.asc(),
        }

        data_stmt = (
            select(Product)
            .where(*conditions)
            .options(
                selectinload(Product.category),
                selectinload(Product.images),
            )
            .order_by(sort_map.get(filters.sort_by, Product.created_at.desc()))
            .offset(filters.offset)
            .limit(filters.page_size)
        )
        result = await self.db.execute(data_stmt)
        return list(result.scalars().all()), total

    async def update_product(
        self, product_id: UUID, payload: ProductUpdateRequest, actor: User
    ) -> Product:
        product = await self._load_product(product_id)
        self._assert_ownership(product, actor)

        if payload.category_id:
            await self._require_category(payload.category_id)

        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(product, field, value)

        await self.db.flush()
        return await self._load_product(product_id)

    async def delete_product(self, product_id: UUID, actor: User) -> None:
        product = await self._load_product(product_id)
        self._assert_ownership(product, actor)
        # Soft-delete preserves order/cart history that references this product
        product.is_active = False
        await self.db.flush()

    # ══════════════════════════════════════════════════════════════════════════
    # Product images
    # ══════════════════════════════════════════════════════════════════════════

    async def add_image(
        self, product_id: UUID, image_url: str, actor: User
    ) -> ProductImage:
        product = await self._load_product(product_id)
        self._assert_ownership(product, actor)

        # Auto-set first uploaded image as primary
        count: int = await self.db.scalar(
            select(func.count(ProductImage.id)).where(
                ProductImage.product_id == product_id
            )
        ) or 0

        img = ProductImage(
            product_id=product_id,
            image_url=image_url,
            is_primary=(count == 0),
        )
        self.db.add(img)
        await self.db.flush()
        await self.db.refresh(img)
        return img

    async def delete_image(self, image_id: UUID, actor: User) -> str:
        """Returns the deleted image URL so the caller can remove the file."""
        result = await self.db.execute(
            select(ProductImage)
            .where(ProductImage.id == image_id)
            .options(selectinload(ProductImage.product))
        )
        img = result.scalar_one_or_none()
        if not img:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Image not found.",
            )
        self._assert_ownership(img.product, actor)
        url = img.image_url
        await self.db.delete(img)
        await self.db.flush()
        return url

    # ══════════════════════════════════════════════════════════════════════════
    # Bulk CSV upload
    # ══════════════════════════════════════════════════════════════════════════

    async def bulk_create(self, rows: list[dict], seller_id: UUID) -> dict:
        created, skipped = 0, []

        for row in rows:
            cat = await self.db.scalar(
                select(Category).where(Category.id == row["category_id"])
            )
            if cat is None:
                skipped.append({
                    "name": row["name"],
                    "reason": f"category '{row['category_id']}' not found",
                })
                continue

            self.db.add(Product(
                name=row["name"],
                description=row.get("description"),
                price=row["price"],
                stock=row["stock"],
                category_id=row["category_id"],
                seller_id=seller_id,
            ))
            created += 1

        await self.db.flush()
        return {"created": created, "skipped": skipped}

    # ══════════════════════════════════════════════════════════════════════════
    # Private helpers
    # ══════════════════════════════════════════════════════════════════════════

    async def _load_product(self, product_id: UUID) -> Product:
        result = await self.db.execute(
            select(Product)
            .where(Product.id == product_id, Product.is_active == True)
            .options(
                selectinload(Product.category),
                selectinload(Product.images),
            )
        )
        product = result.scalar_one_or_none()
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product not found.",
            )
        return product

    @staticmethod
    def _build_conditions(filters: ProductFilterParams) -> list:
        conds = [Product.is_active == True]
        if filters.category_id:
            conds.append(Product.category_id == filters.category_id)
        if filters.min_price is not None:
            conds.append(Product.price >= filters.min_price)
        if filters.max_price is not None:
            conds.append(Product.price <= filters.max_price)
        if filters.seller_id:
            conds.append(Product.seller_id == filters.seller_id)
        if filters.search:
            conds.append(Product.name.ilike(f"%{filters.search}%"))
        return conds

    @staticmethod
    def _assert_ownership(product: Product, actor: User) -> None:
        if actor.role == UserRole.admin:
            return
        if product.seller_id != actor.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not own this product.",
            )
