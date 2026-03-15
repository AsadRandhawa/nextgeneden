"""add promo code tables

Revision ID: 0002_add_promo_code_tables
Revises: 0001_initial_schema
Create Date: 2026-03-10
"""
from alembic import op
import sqlalchemy as sa

revision = '0002_add_promo_code_tables'
down_revision = '0001_initial_schema'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # promo code definitions
    op.create_table(
        'promo_codes',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('code', sa.String(), nullable=False),
        sa.Column('credit_amount', sa.Integer(), nullable=False),
        sa.Column('max_uses', sa.Integer(), nullable=True),
        sa.Column('current_uses', sa.Integer(), nullable=True),
        sa.Column('starts_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('description', sa.String(), nullable=True),
        sa.Column('created_by', sa.UUID(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['created_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_promo_codes_code', 'promo_codes', ['code'], unique=True)
    op.create_index('ix_promo_codes_created_at', 'promo_codes', ['created_at'], unique=False)

    # per-user promo subscriptions
    op.create_table(
        'promo_code_subscriptions',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('promo_code_id', sa.UUID(), nullable=False),
        sa.Column('usage_limit', sa.Integer(), nullable=False),
        sa.Column('usage_count', sa.Integer(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('redeemed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['promo_code_id'], ['promo_codes.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(
        'ix_promo_code_subscriptions_user_id',
        'promo_code_subscriptions',
        ['user_id'],
        unique=False
    )
    op.create_index(
        'ix_promo_code_subscriptions_promo_code_id',
        'promo_code_subscriptions',
        ['promo_code_id'],
        unique=False
    )


def downgrade() -> None:
    op.drop_index('ix_promo_code_subscriptions_promo_code_id', table_name='promo_code_subscriptions')
    op.drop_index('ix_promo_code_subscriptions_user_id', table_name='promo_code_subscriptions')
    op.drop_table('promo_code_subscriptions')

    op.drop_index('ix_promo_codes_created_at', table_name='promo_codes')
    op.drop_index('ix_promo_codes_code', table_name='promo_codes')
    op.drop_table('promo_codes')
