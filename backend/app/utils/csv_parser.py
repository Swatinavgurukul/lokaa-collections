import csv
import io
from decimal import Decimal, InvalidOperation
from uuid import UUID


REQUIRED_COLUMNS = {"name", "price", "stock", "category_id"}


def parse_product_csv(content: str) -> tuple[list[dict], list[dict]]:
    """
    Parses a product CSV string into a list of validated row dicts.

    Expected columns: name, description (optional), price, stock, category_id

    Returns:
        (valid_rows, error_rows)
        error_rows: [{"row": <line_number>, "error": "<message>"}, ...]
    """
    reader = csv.DictReader(io.StringIO(content.strip()))
    fieldnames = set(reader.fieldnames or [])

    missing = REQUIRED_COLUMNS - fieldnames
    if missing:
        raise ValueError(f"CSV is missing required columns: {', '.join(sorted(missing))}")

    valid_rows: list[dict] = []
    error_rows: list[dict] = []

    for line_num, row in enumerate(reader, start=2):  # row 1 is the header
        try:
            name = row["name"].strip()
            if not name:
                raise ValueError("'name' cannot be empty.")

            try:
                price = Decimal(row["price"].strip())
                if price <= 0:
                    raise ValueError("'price' must be greater than 0.")
            except InvalidOperation:
                raise ValueError(f"Invalid decimal for 'price': {row['price']!r}")

            try:
                stock = int(row["stock"].strip())
                if stock < 0:
                    raise ValueError("'stock' cannot be negative.")
            except ValueError as e:
                if "stock" not in str(e):
                    raise ValueError(f"Invalid integer for 'stock': {row['stock']!r}")
                raise

            try:
                category_id = UUID(row["category_id"].strip())
            except ValueError:
                raise ValueError(f"Invalid UUID for 'category_id': {row['category_id']!r}")

            valid_rows.append({
                "name": name,
                "description": row.get("description", "").strip() or None,
                "price": price,
                "stock": stock,
                "category_id": category_id,
            })

        except ValueError as exc:
            error_rows.append({"row": line_num, "error": str(exc)})

    return valid_rows, error_rows
