"""Initial book shop schema."""

from alembic import op
import sqlalchemy as sa

revision = "0001_book_shop"
down_revision = None
branch_labels = None
depends_on = None


def key():
    return sa.Column("id", sa.Uuid(), primary_key=True)


def ref(name, table, **kw):
    return sa.Column(name, sa.Uuid(), sa.ForeignKey(table + ".id", **kw), nullable=False)


def upgrade():
    op.create_table("authors", key(), sa.Column("name", sa.String(160), nullable=False))
    op.create_index("ix_authors_name", "authors", ["name"])
    op.create_table("categories", key(), sa.Column("name", sa.String(100), nullable=False, unique=True))
    op.create_table("users", key(), sa.Column("email", sa.String(254), nullable=False, unique=True),
                    sa.Column("name", sa.String(120), nullable=False),
                    sa.Column("password_hash", sa.String(60), nullable=False),
                    sa.Column("is_admin", sa.Boolean(), nullable=False))
    op.create_table("books", key(), sa.Column("title", sa.String(200), nullable=False),
                    sa.Column("description", sa.String(2000)),
                    sa.Column("publication_year", sa.Integer(), nullable=False),
                    sa.Column("price", sa.Numeric(10, 2), nullable=False),
                    sa.Column("stock_quantity", sa.Integer(), nullable=False),
                    ref("author_id", "authors"), ref("category_id", "categories"),
                    sa.CheckConstraint("price > 0"), sa.CheckConstraint("stock_quantity >= 0"),
                    sa.CheckConstraint("publication_year >= 1"))
    op.create_table("orders", key(), ref("user_id", "users"),
                    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                              server_default=sa.func.now()))
    op.create_table("order_items", key(), ref("order_id", "orders", ondelete="CASCADE"),
                    ref("book_id", "books"), sa.Column("quantity", sa.Integer(), nullable=False),
                    sa.Column("unit_price", sa.Numeric(10, 2), nullable=False),
                    sa.UniqueConstraint("order_id", "book_id"), sa.CheckConstraint("quantity > 0"))
    op.create_table("login_sessions", sa.Column("digest", sa.String(64), primary_key=True),
                    ref("user_id", "users", ondelete="CASCADE"),
                    sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False))
    for table, columns in {"books": ["title", "author_id", "category_id"], "orders": ["user_id"],
                           "order_items": ["book_id"], "login_sessions": ["user_id"]}.items():
        for column in columns:
            op.create_index(f"ix_{table}_{column}", table, [column])


def downgrade():
    for table in ("login_sessions", "order_items", "orders", "books", "users", "categories", "authors"):
        op.drop_table(table)
