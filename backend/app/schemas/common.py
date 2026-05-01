from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel

DataT = TypeVar("DataT")


class APIResponse(BaseModel, Generic[DataT]):
    """Standard envelope for all API responses."""

    success: bool = True
    message: str = "OK"
    data: Optional[DataT] = None


class PaginatedResponse(BaseModel, Generic[DataT]):
    """Paginated list wrapper."""

    items: List[DataT]
    total: int
    page: int
    page_size: int
    total_pages: int


class PaginationParams(BaseModel):
    page: int = 1
    page_size: int = 20

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size
