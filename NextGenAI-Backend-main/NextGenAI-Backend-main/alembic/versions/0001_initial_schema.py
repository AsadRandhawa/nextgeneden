"""Initial schema - full consolidated migration

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-03-09

INSTRUCTIONS:
1. Run in your DB first:
       DROP TYPE IF EXISTS subscription_plan;
       DROP TYPE IF EXISTS billing_cycle;
2. Delete ALL existing files in alembic/versions/
3. Place this file as the only file in alembic/versions/
4. Run: alembic upgrade head
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '0001_initial_schema'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Define enums with create_type=False — SQLAlchemy will NOT auto-issue
# CREATE TYPE. We handle enum creation explicitly in upgrade() below.
subscription_plan_enum = postgresql.ENUM(
    'starter', 'business', 'enterprise',
    name='subscription_plan',
    create_type=False
)
billing_cycle_enum = postgresql.ENUM(
    'monthly', 'annual',
    name='billing_cycle',
    create_type=False
)


def upgrade() -> None:

    # =========================================================
    # ENUM TYPES
    # checkfirst=True means: skip if already exists (safe to re-run)
    # =========================================================
    subscription_plan_enum.create(op.get_bind(), checkfirst=True)
    billing_cycle_enum.create(op.get_bind(), checkfirst=True)

    # =========================================================
    # USERS
    # =========================================================
    op.create_table(
        'users',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('username', sa.String(), nullable=False),
        sa.Column('email', sa.String(), nullable=False),
        sa.Column('hashed_password', sa.String(), nullable=False),
        sa.Column('role', sa.String(), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('has_completed_onboarding', sa.Boolean(), nullable=True),
        sa.Column('onboarding_completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_users_email', 'users', ['email'], unique=True)
    op.create_index('ix_users_username', 'users', ['username'], unique=True)
    op.create_index('ix_users_role', 'users', ['role'], unique=False)
    op.create_index('ix_users_role_is_active', 'users', ['role', 'is_active'], unique=False)
    op.create_index('ix_users_has_completed_onboarding', 'users', ['has_completed_onboarding'], unique=False)

    # =========================================================
    # VERIFICATION CODES
    # =========================================================
    op.create_table(
        'verification_codes',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('email', sa.String(), nullable=False),
        sa.Column('code', sa.String(length=6), nullable=False),
        sa.Column('username', sa.String(), nullable=False),
        sa.Column('hashed_password', sa.String(), nullable=False),
        sa.Column('is_verified', sa.Boolean(), nullable=True),
        sa.Column('is_used', sa.Boolean(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_verification_codes_email', 'verification_codes', ['email'], unique=False)

    # =========================================================
    # SUBSCRIPTIONS
    # =========================================================
    op.create_table(
        'subscriptions',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('plan', subscription_plan_enum, nullable=False),
        sa.Column('usage_limit', sa.Integer(), nullable=True),
        sa.Column('usage_count', sa.Integer(), nullable=True),
        sa.Column('custom_credits', sa.Integer(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('stripe_customer_id', sa.String(length=255), nullable=True),
        sa.Column('stripe_subscription_id', sa.String(length=255), nullable=True),
        sa.Column('stripe_price_id', sa.String(length=255), nullable=True),
        sa.Column('stripe_payment_method_id', sa.String(length=255), nullable=True),
        sa.Column('billing_cycle', billing_cycle_enum, nullable=False),
        sa.Column('price_paid', sa.Numeric(precision=10, scale=2), nullable=True),
        sa.Column('discount_percentage', sa.Integer(), nullable=True),
        sa.Column('renewal_date', sa.DateTime(timezone=True), nullable=True),
        sa.Column('last_payment_date', sa.DateTime(timezone=True), nullable=True),
        sa.Column('next_billing_date', sa.DateTime(timezone=True), nullable=True),
        sa.Column('auto_renew', sa.Boolean(), nullable=True),
        sa.Column('cancel_at_period_end', sa.Boolean(), nullable=True),
        sa.Column('cancellation_date', sa.DateTime(timezone=True), nullable=True),
        sa.Column('cancellation_reason', sa.String(length=500), nullable=True),
        sa.Column('payment_status', sa.String(length=50), nullable=True),
        sa.Column('payment_error_message', sa.String(length=500), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
        sa.Column('subscription_metadata', sa.JSON(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('stripe_subscription_id')
    )
    op.create_index('ix_subscriptions_user_id', 'subscriptions', ['user_id'], unique=True)
    op.create_index('ix_subscriptions_plan', 'subscriptions', ['plan'], unique=False)
    op.create_index('ix_subscriptions_stripe_customer_id', 'subscriptions', ['stripe_customer_id'], unique=True)

    # =========================================================
    # USER SESSIONS
    # =========================================================
    op.create_table(
        'user_sessions',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
        sa.Column('ended_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_user_sessions_user_id', 'user_sessions', ['user_id'], unique=False)
    op.create_index('ix_user_sessions_user_id_is_active', 'user_sessions', ['user_id', 'is_active'], unique=False)

    # =========================================================
    # ONBOARDING SURVEYS
    # =========================================================
    op.create_table(
        'onboarding_surveys',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('based_in', sa.String(), nullable=True),
        sa.Column('description', sa.String(), nullable=True),
        sa.Column('work_type', sa.String(), nullable=True),
        sa.Column('main_goal', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('ai_comfort', sa.String(), nullable=True),
        sa.Column('ai_response_preference', sa.String(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_onboarding_surveys_user_id', 'onboarding_surveys', ['user_id'], unique=True)

    # =========================================================
    # CHECKOUT INTENTS
    # =========================================================
    op.create_table(
        'checkout_intents',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=True),
        sa.Column('plan', sa.String(), nullable=False),
        sa.Column('billing_cycle', sa.String(), nullable=False),
        sa.Column('custom_credits', sa.Integer(), nullable=True),
        sa.Column('price_paid', sa.Float(), nullable=False),
        sa.Column('discount_percentage', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('expires_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_checkout_intents_user_id', 'checkout_intents', ['user_id'], unique=False)
    op.create_index('ix_checkout_intents_created_at', 'checkout_intents', ['created_at'], unique=False)
    op.create_index('ix_checkout_intents_expires_at', 'checkout_intents', ['expires_at'], unique=False)

    # =========================================================
    # CREDIT LEDGERS
    # =========================================================
    op.create_table(
        'credit_ledgers',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=True),
        sa.Column('subscription_id', sa.UUID(), nullable=True),
        sa.Column('operation_type', sa.String(), nullable=True),
        sa.Column('amount', sa.Integer(), nullable=True),
        sa.Column('balance_before', sa.Integer(), nullable=True),
        sa.Column('balance_after', sa.Integer(), nullable=True),
        sa.Column('reason', sa.String(), nullable=True),
        sa.Column('extra_data', sa.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['subscription_id'], ['subscriptions.id']),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_credit_ledgers_user_id', 'credit_ledgers', ['user_id'], unique=False)
    op.create_index('ix_credit_ledgers_subscription_id', 'credit_ledgers', ['subscription_id'], unique=False)
    op.create_index('ix_credit_ledgers_operation_type', 'credit_ledgers', ['operation_type'], unique=False)
    op.create_index('ix_credit_ledgers_created_at', 'credit_ledgers', ['created_at'], unique=False)

    # =========================================================
    # CREDIT RESET SCHEDULES
    # =========================================================
    op.create_table(
        'credit_reset_schedules',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('subscription_id', sa.UUID(), nullable=True),
        sa.Column('last_reset_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('next_reset_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('reset_count', sa.Integer(), nullable=True),
        sa.Column('credits_per_reset', sa.Integer(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['subscription_id'], ['subscriptions.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_credit_reset_schedules_subscription_id', 'credit_reset_schedules', ['subscription_id'], unique=True)
    op.create_index('ix_credit_reset_schedules_last_reset_at', 'credit_reset_schedules', ['last_reset_at'], unique=False)
    op.create_index('ix_credit_reset_schedules_next_reset_at', 'credit_reset_schedules', ['next_reset_at'], unique=False)

    # =========================================================
    # WEBHOOK EVENTS
    # =========================================================
    op.create_table(
        'webhook_events',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('stripe_event_id', sa.String(length=255), nullable=False),
        sa.Column('event_type', sa.String(length=255), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=True),
        sa.Column('event_data', postgresql.JSON(astext_type=sa.Text()), nullable=False),
        sa.Column('processed', sa.Boolean(), nullable=True),
        sa.Column('process_error', sa.String(length=1000), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
        sa.Column('processed_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_webhook_events_stripe_event_id', 'webhook_events', ['stripe_event_id'], unique=True)
    op.create_index('ix_webhook_events_event_type', 'webhook_events', ['event_type'], unique=False)

    # =========================================================
    # JOBS
    # =========================================================
    op.create_table(
        'jobs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=True),
        sa.Column('job_title', sa.String(length=255), nullable=False),
        sa.Column('job_description', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_jobs_id', 'jobs', ['id'], unique=False)

    # =========================================================
    # DASHBOARDS
    # =========================================================
    op.create_table(
        'dashboards',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('job_id', sa.Integer(), nullable=True),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('summary', sa.Text(), nullable=True),
        sa.Column('total_candidates', sa.Integer(), nullable=True),
        sa.Column('avg_score', sa.Float(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['job_id'], ['jobs.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_dashboards_id', 'dashboards', ['id'], unique=False)

    # =========================================================
    # CANDIDATES
    # =========================================================
    op.create_table(
        'candidates',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('dashboard_id', sa.Integer(), nullable=False),
        sa.Column('full_name', sa.String(length=255), nullable=False),
        sa.Column('email', sa.String(length=255), nullable=True),
        sa.Column('phone_number', sa.String(length=30), nullable=True),
        sa.Column('ai_score', sa.Integer(), nullable=True),
        sa.Column('strengths', sa.Text(), nullable=True),
        sa.Column('weaknesses', sa.Text(), nullable=True),
        sa.Column('summary', sa.Text(), nullable=True),
        sa.Column('recommendation', sa.Text(), nullable=True),
        sa.Column('breakdown_skills_experience_rating', sa.Integer(), nullable=True),
        sa.Column('breakdown_skills_experience_reason', sa.Text(), nullable=True),
        sa.Column('breakdown_education_rating', sa.Integer(), nullable=True),
        sa.Column('breakdown_education_reason', sa.Text(), nullable=True),
        sa.Column('missing_requirements', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
        sa.ForeignKeyConstraint(['dashboard_id'], ['dashboards.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('dashboard_id', 'email', name='uq_candidate_email_per_dashboard')
    )
    op.create_index('ix_candidates_id', 'candidates', ['id'], unique=False)
    op.create_index('ix_candidates_email', 'candidates', ['email'], unique=False)
    op.create_index('ix_candidates_dashboard_id', 'candidates', ['dashboard_id'], unique=False)

    # =========================================================
    # BUSINESS PROFILE TABLES
    # =========================================================
    op.create_table(
        'social_calendar_businesses',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('business_name', sa.String(length=200), nullable=False),
        sa.Column('business_niche', sa.String(length=200), nullable=False),
        sa.Column('goal', sa.Text(), nullable=False),
        sa.Column('tone', sa.String(length=100), nullable=False),
        sa.Column('platforms', sa.JSON(), nullable=False),
        sa.Column('target_audience', sa.Text(), nullable=True),
        sa.Column('month', sa.String(length=50), nullable=True),
        sa.Column('business_website', sa.String(length=500), nullable=True),
        sa.Column('linkedin_url', sa.String(length=500), nullable=True),
        sa.Column('instagram_url', sa.String(length=500), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )

    op.create_table(
        'product_description_businesses',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('business_name', sa.String(length=200), nullable=False),
        sa.Column('product_category', sa.String(length=200), nullable=False),
        sa.Column('target_audience', sa.String(length=300), nullable=False),
        sa.Column('tone', sa.String(length=100), nullable=False),
        sa.Column('brand_name', sa.String(length=100), nullable=True),
        sa.Column('price_range', sa.String(length=50), nullable=True),
        sa.Column('seo_keywords', sa.JSON(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )

    op.create_table(
        'market_research_businesses',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('business_name', sa.String(length=200), nullable=False),
        sa.Column('industry', sa.String(length=200), nullable=False),
        sa.Column('research_type', sa.String(length=100), nullable=False),
        sa.Column('target_market', sa.Text(), nullable=False),
        sa.Column('business_description', sa.Text(), nullable=True),
        sa.Column('key_competitors', sa.JSON(), nullable=True),
        sa.Column('specific_questions', sa.Text(), nullable=True),
        sa.Column('time_frame', sa.String(length=100), nullable=True),
        sa.Column('geographic_focus', sa.String(length=200), nullable=True),
        sa.Column('budget_range', sa.String(length=100), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )

    op.create_table(
        'video_script_businesses',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('profile_name', sa.String(length=200), nullable=False),
        sa.Column('video_type', sa.String(length=100), nullable=False),
        sa.Column('topic', sa.String(length=200), nullable=False),
        sa.Column('video_style', sa.String(length=100), nullable=False),
        sa.Column('target_audience', sa.Text(), nullable=False),
        sa.Column('video_length', sa.String(length=100), nullable=True),
        sa.Column('key_points', sa.JSON(), nullable=True),
        sa.Column('tone', sa.String(length=200), nullable=True),
        sa.Column('call_to_action', sa.Text(), nullable=True),
        sa.Column('brand_name', sa.String(length=200), nullable=True),
        sa.Column('additional_notes', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )

    op.create_table(
        'real_estate_listings',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('profile_name', sa.String(length=200), nullable=False),
        sa.Column('property_type', sa.String(length=100), nullable=False),
        sa.Column('address', sa.String(length=300), nullable=False),
        sa.Column('bedrooms', sa.Integer(), nullable=False),
        sa.Column('bathrooms', sa.Float(), nullable=False),
        sa.Column('square_feet', sa.Integer(), nullable=False),
        sa.Column('price', sa.String(length=100), nullable=False),
        sa.Column('key_features', sa.JSON(), nullable=False),
        sa.Column('tone', sa.String(length=50), nullable=False),
        sa.Column('lot_size', sa.String(length=100), nullable=True),
        sa.Column('year_built', sa.Integer(), nullable=True),
        sa.Column('parking', sa.String(length=200), nullable=True),
        sa.Column('neighborhood_highlights', sa.Text(), nullable=True),
        sa.Column('special_features', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )


def downgrade() -> None:
    op.drop_table('real_estate_listings')
    op.drop_table('video_script_businesses')
    op.drop_table('market_research_businesses')
    op.drop_table('product_description_businesses')
    op.drop_table('social_calendar_businesses')

    op.drop_index('ix_candidates_dashboard_id', table_name='candidates')
    op.drop_index('ix_candidates_email', table_name='candidates')
    op.drop_index('ix_candidates_id', table_name='candidates')
    op.drop_table('candidates')
    op.drop_index('ix_dashboards_id', table_name='dashboards')
    op.drop_table('dashboards')
    op.drop_index('ix_jobs_id', table_name='jobs')
    op.drop_table('jobs')

    op.drop_index('ix_webhook_events_event_type', table_name='webhook_events')
    op.drop_index('ix_webhook_events_stripe_event_id', table_name='webhook_events')
    op.drop_table('webhook_events')

    op.drop_index('ix_credit_reset_schedules_next_reset_at', table_name='credit_reset_schedules')
    op.drop_index('ix_credit_reset_schedules_last_reset_at', table_name='credit_reset_schedules')
    op.drop_index('ix_credit_reset_schedules_subscription_id', table_name='credit_reset_schedules')
    op.drop_table('credit_reset_schedules')
    op.drop_index('ix_credit_ledgers_created_at', table_name='credit_ledgers')
    op.drop_index('ix_credit_ledgers_operation_type', table_name='credit_ledgers')
    op.drop_index('ix_credit_ledgers_subscription_id', table_name='credit_ledgers')
    op.drop_index('ix_credit_ledgers_user_id', table_name='credit_ledgers')
    op.drop_table('credit_ledgers')
    op.drop_index('ix_checkout_intents_expires_at', table_name='checkout_intents')
    op.drop_index('ix_checkout_intents_created_at', table_name='checkout_intents')
    op.drop_index('ix_checkout_intents_user_id', table_name='checkout_intents')
    op.drop_table('checkout_intents')

    op.drop_index('ix_onboarding_surveys_user_id', table_name='onboarding_surveys')
    op.drop_table('onboarding_surveys')

    op.drop_index('ix_user_sessions_user_id_is_active', table_name='user_sessions')
    op.drop_index('ix_user_sessions_user_id', table_name='user_sessions')
    op.drop_table('user_sessions')
    op.drop_index('ix_subscriptions_stripe_customer_id', table_name='subscriptions')
    op.drop_index('ix_subscriptions_plan', table_name='subscriptions')
    op.drop_index('ix_subscriptions_user_id', table_name='subscriptions')
    op.drop_table('subscriptions')

    op.drop_index('ix_verification_codes_email', table_name='verification_codes')
    op.drop_table('verification_codes')
    op.drop_index('ix_users_has_completed_onboarding', table_name='users')
    op.drop_index('ix_users_role_is_active', table_name='users')
    op.drop_index('ix_users_role', table_name='users')
    op.drop_index('ix_users_username', table_name='users')
    op.drop_index('ix_users_email', table_name='users')
    op.drop_table('users')

    subscription_plan_enum.drop(op.get_bind(), checkfirst=True)
    billing_cycle_enum.drop(op.get_bind(), checkfirst=True)