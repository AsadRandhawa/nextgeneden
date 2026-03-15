"""add custom automations table

Revision ID: 0003_add_custom_automations
Revises: 0002_add_promo_code_tables
Create Date: 2026-03-13
"""
from alembic import op
import sqlalchemy as sa

revision = '0003_add_custom_automations'
down_revision = '0002_add_promo_code_tables'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'custom_automations',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=True),
        sa.Column('business_name', sa.String(), nullable=False),
        sa.Column('industry', sa.String(), nullable=False),
        sa.Column('company_size', sa.String(), nullable=True),
        sa.Column('revenue_range', sa.String(), nullable=True),
        sa.Column('current_software_stack', sa.String(), nullable=True),
        sa.Column('automation_goals', sa.String(), nullable=False),
        sa.Column('contact_name', sa.String(), nullable=True),
        sa.Column('contact_email', sa.String(), nullable=False),
        sa.Column('contact_phone', sa.String(), nullable=True),
        sa.Column('status', sa.String(), nullable=True),
        sa.Column('submitted_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_custom_automations_user_id', 'custom_automations', ['user_id'], unique=False)
    op.create_index('ix_custom_automations_status', 'custom_automations', ['status'], unique=False)
    op.create_index('ix_custom_automations_submitted_at', 'custom_automations', ['submitted_at'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_custom_automations_submitted_at', table_name='custom_automations')
    op.drop_index('ix_custom_automations_status', table_name='custom_automations')
    op.drop_index('ix_custom_automations_user_id', table_name='custom_automations')
    op.drop_table('custom_automations')