from logging.config import fileConfig
from sqlalchemy import engine_from_config, pool
from alembic import context
import os
from dotenv import load_dotenv

# Load .env
load_dotenv()

# Alembic Config
config = context.config

# Set DATABASE_URL from env
DATABASE_URL = os.getenv("DATABASE_URL")
config.set_main_option("sqlalchemy.url", DATABASE_URL)

# Logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Import Base + models
from app.database import Base
from app.models.subscription import Subscription
from app.models.user_session import UserSession
from app.models.user import User
from app.models.verification_code import VerificationCode
from app.models.social_calendar_business import SocialCalendarBusiness
from app.models.product_description_business import ProductDescriptionBusiness
from app.models.market_research_business import MarketResearchBusiness
from app.models.video_script_business import VideoScriptBusiness
from app.models.real_estate_listing_business import RealEstateListing
from app.models.dashboard import Dashboard
from app.models.job import Job
from app.models.candidate import Candidate
from app.models.onboarding_survey import OnboardingSurvey
from app.models.checkout_intent import CheckoutIntent
from app.models.credit_ledger import CreditLedger
from app.models.credit_reset_schedule import CreditResetSchedule
from app.models.webhook_event import WebhookEvent
from app.models.custom_automation import CustomAutomation

target_metadata = Base.metadata


def run_migrations_offline():
    context.configure(
        url=DATABASE_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    connectable = engine_from_config(
        config.get_section(config.config_ini_section),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
