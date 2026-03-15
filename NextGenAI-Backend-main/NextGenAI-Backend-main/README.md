.
├── alembic/
│   ├── versions/
│   ├── env.py
│   └── script.py.mako
│
├── app/
│   ├── __init__.py
│   │
│   ├── apis/
│   │   ├── __init__.py
│   │   ├── agents.py
│   │   ├── chat.py
│   │   ├── schemas.py
│   │   └── speech.py
│   │
│   ├── brain_ai/
│   │   ├── __init__.py
│   │   ├── extractor.py
│   │   └── storage.py
│   │
│   ├── core/
│   │   ├── agent_inspirations.py
│   │   ├── agent_wrapper.py
│   │   ├── boundary_checker.py
│   │   ├── capability_validator.py
│   │   ├── config.py
│   │   ├── constants.py
│   │   ├── llm.py
│   │   ├── mail_config.py
│   │   ├── security.py
│   │   └── stripe_config.py
│   │
│   ├── dependencies/
│   │   └── subscription.py
│   │
│   ├── employees/
│   │   ├── business_strategist/
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── copywriter/
│   │   │   ├── README.md
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── customer_support_assistant/
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── config.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── data_analyst/
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── config.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── ecommerce_specialist/
│   │   │   ├── README.md
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── email_marketer/
│   │   │   ├── README.md
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── personal_growth_coach/
│   │   │   ├── README.md
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── recruiter/
│   │   │   ├── README.md
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── sales_strategist/
│   │   │   ├── README.md
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── seo_specialist/
│   │   │   ├── README.md
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   ├── social_media_manager/
│   │   │   ├── __init__.py
│   │   │   ├── agent.py
│   │   │   ├── config.py
│   │   │   ├── llm_chat.py
│   │   │   ├── prompts.py
│   │   │   └── schemas.py
│   │   │
│   │   └── virtual_assistant/
│   │       └── __init__.py
│   │
│   ├── memory/
│   │   ├── __init__.py
│   │   └── shared_memory.py
│   │
│   ├── models/
│   │   ├── candidate.py
│   │   ├── dashboard.py
│   │   ├── enums.py
│   │   ├── job.py
│   │   ├── market_research_business.py
│   │   ├── onboarding_survey.py
│   │   ├── product_description_business.py
│   │   ├── real_estate_listing_business.py
│   │   ├── social_calendar_business.py
│   │   ├── subscription.py
│   │   ├── user.py
│   │   ├── user_session.py
│   │   ├── verification_code.py
│   │   ├── video_script_business.py
│   │   └── webhook_event.py
│   │
│   ├── prompts/
│   │   ├── paid/
│   │   │   ├── market_research_prompt.py
│   │   │   ├── product_description_prompt.py
│   │   │   ├── real_estate_listing_prompt.py
│   │   │   ├── social_calendar_prompt.py
│   │   │   └── video_script_prompt.py
│   │   ├── blog_seo_prompt.py
│   │   ├── caption_prompt.py
│   │   ├── content_ideas_prompt.py
│   │   ├── email_reply_prompt.py
│   │   └── hashtag_prompt.py
│   │
│   ├── routes/
│   │   ├── paid/
│   │   │   ├── market_research.py
│   │   │   ├── product_description.py
│   │   │   ├── real_estate_listing.py
│   │   │   ├── social_calendar.py
│   │   │   └── video_script.py
│   │   ├── admin.py
│   │   ├── auth.py
│   │   ├── blog_seo.py
│   │   ├── caption.py
│   │   ├── content_ideas.py
│   │   ├── cv_agent.py
│   │   ├── email_reply.py
│   │   ├── hashtag.py
│   │   ├── onboarding_survey.py
│   │   └── payment.py
│   │
│   ├── schemas/
│   │   ├── paid/
│   │   │   ├── market_research.py
│   │   │   ├── product_description.py
│   │   │   ├── real_estate_listing.py
│   │   │   ├── social_calendar.py
│   │   │   └── video_script.py
│   │   ├── admin.py
│   │   ├── auth.py
│   │   ├── blog_seo.py
│   │   ├── caption.py
│   │   ├── content_ideas.py
│   │   ├── cv_agent.py
│   │   ├── email_reply.py
│   │   ├── hashtag.py
│   │   ├── onboarding_survey.py
│   │   └── subscription.py
│   │
│   ├── services/
│   │   ├── paid/
│   │   │   ├── market_research_service.py
│   │   │   ├── product_description_service.py
│   │   │   ├── real_estate_listing_service.py
│   │   │   ├── social_calendar_service.py
│   │   │   └── video_script_service.py
│   │   ├── admin_service.py
│   │   ├── auth_service.py
│   │   ├── blog_seo_service.py
│   │   ├── caption_service.py
│   │   ├── content_ideas_service.py
│   │   ├── cv_graph.py
│   │   ├── email_reply_service.py
│   │   ├── email_service.py
│   │   ├── hashtag_service.py
│   │   ├── notion_service.py
│   │   ├── stripe_webhook_service.py
│   │   └── subscription_service.py
│   │
│   ├── supervisor/
│   │   ├── README.md
│   │   ├── __init__.py
│   │   ├── agent.py
│   │   ├── config.py
│   │   ├── exceptions.py
│   │   ├── llm_chat.py
│   │   ├── mapper.py
│   │   ├── prompts.py
│   │   ├── registry.py
│   │   ├── router.py
│   │   ├── schemas.py
│   │   └── utils.py
│   │
│   ├── utils/
│   │   ├── admin_guard.py
│   │   ├── pdf_utils.py
│   │   ├── prompt_builder.py
│   │   └── security.py
│   │
│   ├── database.py
│   ├── main.py
│   └── seed_admin.py
│
├── .env
├── .env.email.example
├── .gitignore
├── .railwayignore
├── Dockerfile
├── README.md
├── alembic.ini
└── requirements.txt