from typing import Annotated

from fastapi import APIRouter, Depends, File, Query, UploadFile, status

from app.core.dependencies import CurrentUser, DBSession, require_role
from app.models.user import User, UserRole
from app.schemas.common import APIResponse, PaginatedResponse
from app.schemas.product import (
    BulkUploadResult,
    CategoryCreateRequest,
    CategoryResponse,
    ProductCreateRequest,
    ProductFilterParams,
    ProductImageResponse,
    ProductResponse,
    ProductUpdateRequest,
)
from app.services.product_service import ProductService
from app.utils.csv_parser import parse_product_csv
from app.utils.image_upload import delete_image, upload_image

router = APIRouter()

# Shorthand dependency aliases used on seller-only routes
SellerOrAdmin = Annotated[User, require_role(UserRole.seller, UserRole.admin)]


# ══════════════════════════════════════════════════════════════════════════════
# Categories
# ══════════════════════════════════════════════════════════════════════════════

@router.get(
    "/categories",
    response_model=APIResponse[list[CategoryResponse]],
    summary="List all product categories",
)
async def list_categories(db: DBSession):
    svc = ProductService(db)
    cats = await svc.list_categories()
    return APIResponse(data=[CategoryResponse.model_validate(c) for c in cats])


@router.post(
    "/categories",
    response_model=APIResponse[CategoryResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Create a category (seller / admin)",
)
async def create_category(
    payload: CategoryCreateRequest,
    db: DBSession,
    _: SellerOrAdmin,
):
    svc = ProductService(db)
    cat = await svc.create_category(payload.name)
    return APIResponse(
        message="Category created.", data=CategoryResponse.model_validate(cat)
    )


# ══════════════════════════════════════════════════════════════════════════════
# Products — public
# ══════════════════════════════════════════════════════════════════════════════

@router.get(
    "",
    response_model=APIResponse[PaginatedResponse[ProductResponse]],
    summary="List products with filtering, sorting, and pagination",
)
async def list_products(
    db: DBSession,
    filters: Annotated[ProductFilterParams, Depends()],
):
    """
    Query parameters (all optional):
    - **search**: partial match on product name
    - **category_id**: filter by category UUID
    - **min_price** / **max_price**: price range
    - **seller_id**: filter by seller
    - **sort_by**: `price_asc`, `price_desc`, `name_asc`, `name_desc`,
      `created_at_desc` (default), `created_at_asc`
    - **page** / **page_size**: pagination (page_size max 100)
    """
    svc = ProductService(db)
    products, total = await svc.list_products(filters)

    return APIResponse(
        data=PaginatedResponse(
            items=[ProductResponse.model_validate(p) for p in products],
            total=total,
            page=filters.page,
            page_size=filters.page_size,
            total_pages=-(-total // filters.page_size),  # ceiling division
        )
    )


@router.get(
    "/{product_id}",
    response_model=APIResponse[ProductResponse],
    summary="Get a single product by ID",
)
async def get_product(product_id: str, db: DBSession):
    from uuid import UUID
    svc = ProductService(db)
    product = await svc.get_product(UUID(product_id))
    return APIResponse(data=ProductResponse.model_validate(product))


# ══════════════════════════════════════════════════════════════════════════════
# Products — seller / admin mutations
# ══════════════════════════════════════════════════════════════════════════════

@router.post(
    "",
    response_model=APIResponse[ProductResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Create a new product (seller / admin)",
)
async def create_product(
    payload: ProductCreateRequest,
    db: DBSession,
    current_user: SellerOrAdmin,
):
    svc = ProductService(db)
    product = await svc.create_product(payload, seller_id=current_user.id)
    return APIResponse(
        message="Product created.", data=ProductResponse.model_validate(product)
    )


@router.patch(
    "/{product_id}",
    response_model=APIResponse[ProductResponse],
    summary="Update a product (seller who owns it / admin)",
)
async def update_product(
    product_id: str,
    payload: ProductUpdateRequest,
    db: DBSession,
    current_user: SellerOrAdmin,
):
    from uuid import UUID
    svc = ProductService(db)
    product = await svc.update_product(UUID(product_id), payload, actor=current_user)
    return APIResponse(
        message="Product updated.", data=ProductResponse.model_validate(product)
    )


@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete a product (seller who owns it / admin)",
)
async def delete_product(
    product_id: str,
    db: DBSession,
    current_user: SellerOrAdmin,
):
    from uuid import UUID
    svc = ProductService(db)
    await svc.delete_product(UUID(product_id), actor=current_user)


# ══════════════════════════════════════════════════════════════════════════════
# Product images
# ══════════════════════════════════════════════════════════════════════════════

@router.post(
    "/{product_id}/images",
    response_model=APIResponse[ProductImageResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Upload an image for a product",
)
async def upload_product_image(
    product_id: str,
    db: DBSession,
    current_user: SellerOrAdmin,
    file: UploadFile = File(...),
):
    from uuid import UUID
    image_url = await upload_image(file)
    svc = ProductService(db)
    img = await svc.add_image(UUID(product_id), image_url, actor=current_user)
    return APIResponse(
        message="Image uploaded.", data=ProductImageResponse.model_validate(img)
    )


@router.delete(
    "/{product_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a product image",
)
async def delete_product_image(
    product_id: str,
    image_id: str,
    db: DBSession,
    current_user: SellerOrAdmin,
):
    from uuid import UUID
    svc = ProductService(db)
    deleted_url = await svc.delete_image(UUID(image_id), actor=current_user)
    await delete_image(deleted_url)


# ══════════════════════════════════════════════════════════════════════════════
# Bulk CSV upload
# ══════════════════════════════════════════════════════════════════════════════

@router.post(
    "/bulk-upload",
    response_model=APIResponse[BulkUploadResult],
    status_code=status.HTTP_207_MULTI_STATUS,
    summary="Bulk create products from a CSV file",
)
async def bulk_upload_products(
    db: DBSession,
    current_user: SellerOrAdmin,
    file: UploadFile = File(..., description="CSV with columns: name, description, price, stock, category_id"),
):
    """
    Upload a CSV file to create multiple products at once.

    **Required CSV columns:** `name`, `price`, `stock`, `category_id`
    **Optional:** `description`

    Returns counts of created / skipped rows and any parse errors.
    """
    from fastapi import HTTPException

    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Only .csv files are accepted.",
        )

    content = (await file.read()).decode("utf-8", errors="replace")

    try:
        rows, parse_errors = parse_product_csv(content)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )

    svc = ProductService(db)
    result = await svc.bulk_create(rows, seller_id=current_user.id)
    result["parse_errors"] = parse_errors

    return APIResponse(
        message=f"Bulk upload complete. {result['created']} created, {len(result['skipped'])} skipped.",
        data=BulkUploadResult(**result),
    )
