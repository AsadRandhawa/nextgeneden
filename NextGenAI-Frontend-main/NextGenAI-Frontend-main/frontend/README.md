
# NXTGENAI Platform

## Executive Summary

NXTGENAI is an enterprise-grade Software-as-a-Service platform that democratizes AI-powered content creation and workflow automation. Built on a modern React 19 architecture with security-first principles, the platform serves businesses, marketers, recruiters, and content creators through an intuitive, scalable interface.

### Value Proposition

- **Accelerated Content Production** - Generate marketing copy, social media content, and technical documentation 10x faster
- **Intelligent Automation** - 12+ specialized AI agents handle complex workflows from SEO optimization to candidate screening
- **Enterprise Security** - Cookie-based authentication with HttpOnly flags, CSRF protection, and role-based access control
- **Flexible Monetization** - Credit-based subscription model with Stripe integration supporting multiple pricing tiers
- **Scalable Architecture** - Modular component design enables rapid feature deployment and maintenance

---

## Core Capabilities

### AI Agent Ecosystem

Our platform hosts a suite of 12 specialized AI agents, each fine-tuned for domain-specific tasks:

| Agent | Use Case | Industry Focus |
|-------|----------|----------------|
| **Virtual Assistant** | Task orchestration, scheduling, workflow management | Operations, Admin |
| **SEO Specialist** | Keyword research, meta optimization, content strategy | Marketing, E-commerce |
| **Sales Strategist** | Pitch development, objection handling, closing techniques | Sales, Business Development |
| **Email Marketer** | Campaign strategy, A/B testing, segmentation | Marketing, CRM |
| **Copywriter** | Ad copy, landing pages, brand messaging | Advertising, Branding |
| **Social Media Manager** | Content calendars, engagement strategies, trend analysis | Social Marketing |
| **Data Analyst** | Reporting, insights generation, metric interpretation | Analytics, BI |
| **Recruiter** | Job descriptions, candidate screening, interview preparation | HR, Talent Acquisition |
| **Customer Support** | Response templates, ticket resolution, escalation protocols | Support, Service |
| **Business Strategist** | Market analysis, competitive intelligence, growth planning | Strategy, Leadership |
| **Personal Growth Coach** | Goal setting, productivity optimization, career development | Professional Development |
| **E-commerce Specialist** | Product optimization, conversion strategies, merchandising | Retail, E-commerce |

### Content Generation Toolkit

Automated generation of high-quality content across multiple formats:

- **Social Media Content** - Platform-optimized captions and hashtags (Instagram, LinkedIn, Twitter, TikTok)
- **SEO Content** - Blog topics with keyword clusters and search intent mapping
- **Email Communication** - Professional responses with tone and urgency customization
- **Product Marketing** - E-commerce descriptions with SEO meta tags and feature highlights
- **Real Estate** - Property listings with emotional triggers and local market context
- **Video Scripts** - YouTube/TikTok scripts with hook strategies and visual suggestions
- **Market Research** - Comprehensive industry analysis with competitive positioning
- **Content Strategy** - 30-day social media calendars with daily post recommendations

### Intelligent CV Screening

Enterprise-grade recruitment automation:

- **Bulk Processing** - Upload and analyze up to 10 CVs simultaneously
- **AI-Powered Matching** - Skills extraction, experience validation, cultural fit assessment
- **Visual Insights** - Interactive dashboards with Plotly visualizations
- **Ranking System** - Automated candidate scoring with justification reports
- **Export Capabilities** - Downloadable reports in multiple formats

### Technology Stack

Built on modern, battle-tested technologies for performance, scalability, and developer experience:

#### Frontend Core
| Technology | Version | Purpose |
|------------|---------|---------|
| **React** | 19.2.0 | Component-based UI framework with concurrent rendering |
| **Vite** | 7.2.4 | Lightning-fast build tool and HMR development server |
| **React Router** | 6.28.0 | Declarative client-side routing with code-splitting |
| **Tailwind CSS** | 3.4.19 | Utility-first CSS framework for rapid UI development |

#### UI/UX Libraries
| Library | Purpose |
|---------|---------|
| **Lucide React** | Consistent, customizable icon system (1000+ icons) |
| **React Toastify** | Non-blocking toast notifications for user feedback |
| **React Markdown** | GitHub-flavored markdown rendering for rich text |
| **React Plotly** | Interactive data visualizations and charts |
| **React Dropzone** | Drag-and-drop file upload with validation |

#### Business Logic
| Integration | Purpose |
|-------------|---------|
| **Stripe.js** | PCI-compliant payment processing and subscription management |
| **Custom API Client** | Centralized HTTP client with cookie authentication |

#### Development Tools
- **ESLint** - Code quality enforcement with React best practices
- **PostCSS** - CSS processing with Autoprefixer
- **Vite Plugin React** - Fast Refresh for instant feedback loop

### System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Client Browser                          │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐│
│  │   React App    │  │  Router Layer  │  │  Auth Guard    ││
│  │   (SPA)        │◄─┤  (Protected    │◄─┤  (Session      ││
│  │                │  │   Routes)      │  │   Validation)  ││
│  └────────┬───────┘  └────────────────┘  └────────────────┘│
│           │                                                   │
│           │ HTTP + Cookies (HttpOnly, Secure, SameSite)     │
│           ▼                                                   │
│  ┌─────────────────────────────────────────────────────────┐│
│  │              API Client Layer                            ││
│  │  (credentials: 'include', Error Handling, Retry Logic)  ││
│  └─────────────────────────────────────────────────────────┘│
└──────────────────────────────┬──────────────────────────────┘
                                │
                                │ REST API
                                ▼
┌─────────────────────────────────────────────────────────────┐
│                   Backend API Server                         │
│         (FastAPI/Railway - Not in this repository)           │
└─────────────────────────────────────────────────────────────┘
```

### Security Architecture

```
Authentication Flow (Cookie-Based)
──────────────────────────────────

1. Login Request
   User Credentials → Backend → JWT Generated
                                     │
                                     ▼
2. Cookie Set (Server-Side)
   Set-Cookie: access_token=<jwt>
   Properties: HttpOnly, Secure, SameSite=Lax, Max-Age=7d
                                     │
                                     ▼
3. Subsequent Requests
   Browser Auto-Includes Cookie → Backend Validates JWT
                                     │
                                     ▼
4. Session Validation
   Protected Route → /auth/me → User Data + Role
                                     │
                                     ▼
5. Logout
   Logout Request → Backend Clears Cookie → Redirect to Login
```

**Security Features:**
- HttpOnly cookies prevent XSS attacks
- Secure flag enforces HTTPS in production
- SameSite=Lax mitigates CSRF vulnerabilities
- Role-based access control (User/Admin)
- Silent error handling for common scenarios
- Session expiration handling with auto-redirect

---

## Project Structure

```
frontend/
│
├── public/                      # Static assets (favicon, images)
│
├── src/
│   │
│   ├── api/                     # API Service Layer
│   │   ├── client.js            # HTTP client (fetch wrapper, credentials config)
│   │   ├── auth.js              # Authentication endpoints
│   │   ├── tools.js             # AI tool API calls (20+ endpoints)
│   │   ├── payments.js          # Stripe/subscription management
│   │   ├── user.js              # User profile endpoints
│   │   └── admin.js             # Admin-only operations
│   │
│   ├── pages/                   # Route-Level Components
│   │   ├── Login.jsx            # Authentication (cookie-based)
│   │   ├── Signup.jsx           # User registration
│   │   ├── VerifyEmail.jsx      # Email verification flow
│   │   ├── Dashboard.jsx        # Main tool marketplace
│   │   ├── Pricing.jsx          # Subscription plans
│   │   ├── Profile.jsx          # User profile & credits
│   │   ├── Checkout.jsx         # Stripe payment flow
│   │   ├── PaymentSuccess.jsx   # Post-payment confirmation
│   │   ├── PaymentCancel.jsx    # Payment cancellation
│   │   ├── AdminDashboard.jsx   # Admin analytics panel
│   │   ├── Onboarding.jsx       # First-time user experience
│   │   └── Home.jsx             # Tool renderer wrapper
│   │
│   ├── tools/                   # AI Tool Components
│   │   ├── AgentChat.jsx                  # Generic agent interface
│   │   ├── CVAgent.jsx                    # CV screening dashboard
│   │   ├── CaptionGenerator.jsx           # Social media captions
│   │   ├── HashtagGenerator.jsx           # Hashtag suggestions
│   │   ├── ContentIdeas.jsx               # Content pillar ideas
│   │   ├── BlogTopic.jsx                  # SEO blog topics
│   │   ├── EmailReply.jsx                 # Email response generator
│   │   ├── ContentCalendar30Day.jsx       # Social calendar
│   │   ├── ProductDescriptionGenerator.jsx # E-commerce copy
│   │   ├── RealEstateListing.jsx          # Property descriptions
│   │   ├── MarketResearch.jsx             # Industry analysis
│   │   └── VideoScriptGenerator.jsx       # YouTube/TikTok scripts
│   │
│   ├── components/              # Reusable UI Components
│   │   ├── Sidebar.jsx                    # Tool navigation menu
│   │   ├── CreditDisplay.jsx              # Credit counter widget
│   │   ├── ProtectedRoute.jsx             # Authentication guard
│   │   ├── ToolCard.jsx                   # Tool preview card
│   │   ├── OutputSection.jsx              # Standardized output display
│   │   ├── CopyButton.jsx                 # Copy-to-clipboard utility
│   │   └── ToolsMarketplace.jsx           # Tool grid view
│   │
│   ├── config/                  # Configuration Files
│   │   ├── plansConfig.js                 # Subscription tiers
│   │   ├── toolsConfig.js                 # Tool metadata registry
│   │   └── stripe.js                      # Stripe initialization
│   │
│   ├── context/                 # React Context Providers
│   │   └── ChatContext.jsx                # Agent state management
│   │
│   ├── utils/                   # Utility Functions
│   │   ├── logger.js                      # Logging abstraction
│   │   ├── debugAuth.js                   # Auth debugging tools
│   │   └── paymentUtils.js                # Payment helpers
│   │
│   ├── App.jsx                  # Root component & routing
│   ├── main.jsx                 # Application entry point
│   └── index.css                # Global styles & Tailwind imports
│
├── .env                         # Environment variables
├── .env.example                 # Environment template
├── vite.config.js               # Vite build configuration
├── tailwind.config.js           # Tailwind customization
├── postcss.config.js            # PostCSS plugins
├── eslint.config.js             # ESLint rules
├── netlify.toml                 # Netlify deployment config
└── package.json                 # Dependencies & scripts
```

---


**Environment Variables:**

| Variable | Description | Required | Example |
|----------|-------------|----------|---------|
| `VITE_API_URL` | Backend API base URL | Yes | `http://localhost:8000` |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe public key | Yes | `pk_test_...` or `pk_live_...` |

#### 4. Start Development Server

```bash
npm run dev
```

Application will be available at: **http://localhost:5173**

## Authentication & Security

### Cookie-Based Authentication

NXTGENAI implements industry-standard cookie-based authentication for enhanced security:

**Key Security Features:**
- **HttpOnly Cookies** - Prevents JavaScript access to authentication tokens (XSS protection)
- **Secure Flag** - Enforces HTTPS transmission in production
- **SameSite=Lax** - Mitigates Cross-Site Request Forgery (CSRF) attacks
- **7-Day Expiration** - Auto-logout after inactivity period
- **Session Validation** - Real-time session checks on protected routes


## Subscription & Credit System

### Pricing Tiers

| Feature | **Free** | **Pro** | **Business** |
|---------|----------|---------|--------------|
| **Monthly Credits** | 100 | 700 | 2,000 |
| **Price** | $0/month | $29/month | $59/month |
| 

### Credit Usage Model

| Tool Category | Credits Per Use | Examples |
|---------------|-----------------|----------|
| **Basic Tools** | 2 credits | Captions, Hashtags, Email Reply, Blog Topics |
| **Premium Tools** | 3 credits | Product Description, Video Script, Real Estate, Market Research |
| **AI Agents** | 5 credits | All 12 specialized agents, CV Screening |


### Available Scripts
npm run dev          
npm run build        
npm run preview      
npm run lint         


## Admin Dashboard

Secure admin panel with role-based access control.

**Features:**
- User management and analytics
- Subscription monitoring
- Credit usage tracking
- Data export capabilities
