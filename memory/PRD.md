# CreateEQ — Product Requirements Document

## Original Problem Statement
Build **CreateEQ — AI Social Content Studio by Innoira Agentic Suite** ("One Idea. Every Platform."). An agentic AI content & creative studio that turns one brief into publish-ready multi-platform social content in under 10 minutes. Two flagship differentiators: (1) **One Brief → Complete Campaign**, (2) **Express Mode → Designer Mode**.

## User Choices (locked)
- Stack: **React + FastAPI + MongoDB** (adapted from brief's Node/Fastify/BullMQ)
- LLM: **GPT-4o** (complex) + **GPT-4o-mini** (fast utilities) via Emergent Universal LLM key
- Auth: **Emergent-managed Google Auth** (session-based)
- Images: **deferred** (text/carousel content first)

## Architecture
- **Backend** `/app/backend/server.py` (FastAPI) + `/app/backend/ai_service.py` (multi-agent AI layer).
  - Auth: `/api/auth/session`, `/api/auth/me`, `/api/auth/logout` (httpOnly cookie + Bearer). 
  - Generation: `/api/express/generate`, `/api/campaigns/generate`, `/api/slides/regenerate`, `/api/writing/command`.
  - Data: `/api/brands` CRUD, `/api/projects` CRUD, `/api/stats`. All queries scoped by `user_id` (tenant isolation).
  - AI: structured-JSON prompting simulating agent pipeline (Brief Interpreter → Strategist → Hook → Copywriter → Creative Director → Platform Optimizer → Quality).
- **Frontend** `/app/frontend/src` — React Router, AuthContext, AppShell sidebar, sonner toasts, framer-motion, shadcn/ui. Innoira design system (navy/azure/blue/indigo/violet).

## User Personas
- Non-designer founders/marketers (Express Mode), professional marketers (Smart controls), designers/agencies (Designer Mode).

## Implemented (2026-06-18)
- Premium public marketing homepage; Google login + session auth; app shell with full sidebar.
- Dashboard, Express Mode wizard, Designer Mode, Campaign Studio, Brand Kits, Projects.

## Implemented (2026-06-25) — Feature batch + Brand refresh
- **Brand system overhaul** to Innoira palette (Deep Navy #0B1657, Electric Blue #2962FF, Indigo Violet #6A48FF, Premium Gold #F2AE4A, lavender surfaces, radial page bg, glass surfaces). Gradient headline + gradient CTA (`cta-primary`/`cta-secondary`) and premium cards (`ceq-card`) in `index.css`.
- **AI Image Studio** (`/image-studio`): real GPT Image 1 generation → Emergent Object Storage → served via `/api/files/{path}` (cookie/Bearer/?auth). Style presets + aspect ratios + gallery/download.
- **Repurpose Engine** (`/repurpose`): PDF/DOCX/TXT upload, URL scrape, or pasted text → source-grounded carousel or full campaign.
- **Adapt Everywhere**: from any project, genuinely re-craft content per selected platform (new projects).
- **Template Gallery** (`/templates`): 12 industry templates with category filter → prefill Express Mode with style.
- **Per-slide image generation** in Designer Mode (attaches imageAsset to slide).

## Verified
- Iteration 1: 21/21 backend pytest pass; 3 flagship AI features.
- Iteration 2: all 6 new flows pass E2E with real GPT-4o + GPT Image 1; no regressions. Only a minor Radix Dialog a11y warning (fixed with DialogDescription).

## Feature batch (2026-06-25) — Async Jobs, Master Design, Detail, Brand Import
- **Async Job Queue**: POST/GET `/api/jobs`, `/api/jobs/{id}/retry` (asyncio + `generation_jobs` collection) driving live progress + retry for template-generate, generate-similar, campaign-generate. Frontend `lib/useJob.js` polls. Retry ceiling = 3.
- **Master Design Pass**: all 400 templates Published with `build_master_pages_v2` — per-industry gradient (`theme_for`), accent, bullets; version-aware migration (`adminEdited` guard preserves admin edits).
- **Template Detail** (`/templates/:slug`, `TemplateDetail.jsx`): multi-slide preview, metadata, provenance, SEO (title + meta), functional Use/Apply Brand/Generate Similar.
- **Brand Auto-Import**: POST `/api/brands/import-from-url` scrapes site → suggested name/colors/logo/font (review before save); wired into Brand Kit dialog.
- Verified: iteration_4 — 14/14 backend, full frontend E2E, zero bugs.

## Feature batch (2026-06-25) — Hero, Industry Colors, Editor Design, Detail Actions
- **Landing hero**: generated premium illustration ("one brief → every platform") in Home hero.
- **Distinctive industry colors** (`theme_for` v5): vivid multi-stop gradients, per-industry accent + secondary hue, seed-rotated per template (3 recipes) so cards vary within an industry.
- **Editor design controls** (Designer Mode `DesignPanel`): font family (8), headline/body size, platform SIZE preset + industry recommendation hint, logo toggle/placement/text/url, headshot toggle/placement/url — applied across slides (`SlideCard`) and persisted in `content.design`.
- **Template Detail**: brand-picker chips, and one-click **Campaign-from-Template** (`/api/templates/{id}/expand-campaign` → async job).
- **Sidebar**: gradient active-state polish.
- Verified: iteration_5 — backend 11/11 (after v5 fix), frontend E2E all green.

## Feature batch (2026-06-19) — Image Pack, Visual Lock, Cover Art, Calendar, Landing
- **Content Calendar** (`/calendar`, `Calendar.jsx`): month grid, plan/schedule finished posts by platform/date/time/status (planned|ready|published). Backend `scheduled_posts` collection + `/api/schedule` GET/POST/PUT/DELETE (user-scoped, tenant-isolated). Internal planning only — NO real social publishing. Sidebar "Calendar" now routes here (was Coming Soon). ProjectView has a Schedule button too.
- **Image Pack Export** (ProjectView `export-pack-btn`): client-side html-to-image + jszip renders each slide to high-res PNG (pixelRatio 2, 1080px surface) and downloads a ZIP. PDF export preserved.
- **Visual Consistency Lock** (ProjectView Designer Mode `visual-lock-panel`): subject/lighting/palette/style inputs → `POST /api/projects/{id}/generate-images` ('project-images' job) generates one image per slide sharing the same locked visual direction (industry-aware prompt), stores content.visualLock. slide_indices supported to limit scope.
- **Template Cover Art**: real GPT Image 1 cover per template via industry color/prompt system (`industry_system.py` + `industry_system.json` from v2 workbook). `POST /api/templates/{id}/cover` ('template-cover' job, cached idempotently on template.coverImageUrl). Admin `POST /api/admin/templates/generate-covers?scope=curated|all` batch. On-demand auto-generation on TemplateDetail first open; library cards show AI cover + badge. Covers served via `/api/files/createeq/covers/<id>.png`.
- **Landing page restructure** (`Home.jsx`): reordered Hero → What you create (live demo) → One Brief → Express→Designer → How it works → AI team + platform adaptation → Pricing → FAQ → Final CTA; consistent py-28 rhythm, SectionHeading pattern, elegant spacing. Fixed jszip/pako source-map compile error via GENERATE_SOURCEMAP=false.
- Verified: iteration_6 — backend 13/13, frontend E2E all 5 features + landing PASS, zero bugs.

## Feature batch (2026-06-19) — Monetization Phase 1 (repositioning + plans + trial + entitlements)
Repositioned to **"AI Content & Campaign Studio — One Brief. Your Entire Campaign."** (Home, AppShell, Pricing).
- **Entitlement engine** (`backend/plans.py`): CREATE/GROW/SCALE/ENTERPRISE with structured entitlements (maxBrands/maxUsers/maxContentAssets/maxAIImages/completeCampaign/designerMode/customTemplates/socialScheduling/advancedAnalytics/clientWorkspaces/bulkGeneration/whiteLabel/apiAccess/prioritySupport/repurpose). Prices $19/$49/$149 mo · $190/$490/$1490 yr. Admin DB overrides (`plan_config`) merge over code defaults → change pricing without deploy.
- **7-day free trial** (GROW experience, NO credit card by default, admin-switchable): auto-provisioned on first billing/enforced call (`subscriptions` collection). `trial_days_remaining`, expiry → read-only (data preserved, never deleted).
- **Feature gating** (server-side): `enforce_not_locked/enforce_feature/enforce_limit` raise 402 `{code,message,feature,upgrade_to,plan}` on brands, express/campaign/repurpose/images/template-use/project-images/jobs. Frontend `api.js` interceptor → global **upgrade dialog** (`BillingContext`).
- **Billing endpoints**: `/api/billing/plans` (public), `/billing/subscription`, `/billing/usage`, `/billing/start-trial`, `/billing/subscribe` (MOCKED checkout — no real gateway yet), `/billing/cancel` (+pause+reason); admin `/admin/plans` GET/PUT, `/admin/coupons` GET/POST.
- **Frontend**: `/pricing` (public: 3 cards, GROW=Most Popular, monthly/annual toggle, comparison table, Enterprise Talk-to-Sales, trial CTA); `/settings/billing` (plan, usage bars, value stats, add-ons, cancel w/ reasons, pause); AppShell **TrialBanner** + **PlanBadge** + Billing menu; value-based Dashboard ("This month" campaigns/assets/hours saved/brands + recommended action); Campaign Studio **output picker**.
- Verified: iteration_7 — backend 13/13, frontend E2E all green, zero bugs. **Checkout is MOCKED** (real payment gateway deferred by user choice).

## Feature batch (2026-06-19) — Monetization Phase 2 + Phase 3 + landing pricing sync
- **Add-on checkout (mocked)**: `/api/billing/addons/purchase` grants extra brands/images/seats/clients immediately (stacked on plan entitlements via `_resolve_entitlements`); wired into Billing settings (`addon-buy-*`).
- **Downgrade archiving**: `_reconcile_brand_archiving` archives (never deletes) brands beyond the new plan's allowance on downgrade, reactivates on upgrade; `BrandKit.archived` surfaced with "Archived — Upgrade to reactivate" badge; `create_brand` counts non-archived only.
- **Admin control panel** (`/admin/pricing`): edit plan prices/limits + trial duration/CC requirement (PUT /admin/plans, DB overrides), create promo codes (/admin/coupons). **SaaS analytics** (`/admin/analytics`): MRR/ARR/ARPU, users by plan, trial conversion, churn, trial funnel (from `usage_events` via `/api/events`), top templates, cancel reasons.
- **Client Studio (SCALE)**: `client_workspaces` CRUD (gated by `clientWorkspaces`), **Client Campaign Generator** (`/clients/{id}/generate-campaign` → campaign-generate job tagged `client_id`, `approval_status='draft'`), **approvals & comments** (`/projects/{id}/approval`, `/projects/{id}/comments`) with an ApprovalBar in campaign ProjectView. UI: `/clients` page (upgrade screen for non-SCALE).
- **Landing pricing = Pricing page**: shared `components/PricingSection.jsx` used by both Home `#pricing` and `/pricing` (identical cards/toggle/comparison/enterprise, real $19/$49/$149 plans).
- Nav: added Clients + Admin Pricing + Admin Analytics.
- Verified: iteration_8 — backend 12/12, frontend E2E 100%, zero bugs. Checkout & add-ons remain **MOCKED**.

## Deferred (next up)
- Real payment gateway (Stripe) to replace mocked checkout/add-ons (test key available in pod).
- Team seats/roles (RBAC) beyond client approvals; multi-brand analytics dashboards.
- Progressive onboarding wizard (What to create → brand via URL → what promoting → generate).
- Content Calendar (schedule by platform/date/time), One-Click Export (PDF/PNG pack), Visual Consistency Lock (locked subject/lighting/palette across campaign images), real AI cover image per template, durable Redis-backed workers.

## Backlog / Remaining
- **P1**: Async job pattern (job_id + polling) for long generations (image ~40-60s, campaign ~40s) to avoid ingress timeouts at scale.
- **P2**: Calendar + scheduling, real social publishing, analytics, team/roles/approvals, multilingual + RTL, A/B variations, admin console, Stripe billing, CSV bulk create, PNG/PDF/ZIP export rendering.

## Next Tasks
- AI Image Studio; Templates; Repurpose (PDF/URL → content); async generation jobs.
