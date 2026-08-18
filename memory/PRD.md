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
- Premium public marketing homepage (hero, One Brief section, Express→Designer, How It Works, AI Creative Team, Pricing, FAQ, final CTA).
- Google login + session auth; protected app shell with full sidebar nav.
- Dashboard with Magic Create prompt, quick actions, stats, recent projects.
- **Express Mode** 5-step wizard (Idea→Goal→Platform→Brand→Generate) → real GPT-4o carousel/post → Project view with carousel viewer, CreateEQ Score, captions/hashtags/alt text.
- **Designer Mode** toggle: inline slide editing + "Ask CreateEQ" AI regenerate (gpt-4o-mini), save, export JSON.
- **Campaign Studio** (One Brief → Complete Campaign): brief + platforms + asset types → real GPT-4o multi-platform campaign with strategy, per-platform adapted assets, publishing sequence.
- Brand Kits CRUD (colors, tone, tagline, banned phrases, instructions) applied to generations.
- Projects grid/list with search/filter/delete.
- Coming Soon pages for Templates, Assets, Calendar, Analytics, Ideas, Settings (no dead buttons).

## Verified
- 21/21 backend pytest pass; all 3 flagship AI features validated with real GPT-4o; frontend E2E flows pass (BrandKits crash fixed).

## Backlog / Remaining
- **P1**: AI Image Studio (GPT Image 1), Templates engine, Adapt Everywhere, Repurpose engine, Ideas/30-day plan.
- **P1**: Async job pattern (job_id + polling) for long generations to avoid ingress timeouts at scale.
- **P2**: Calendar + scheduling, real social publishing, analytics, team/roles/approvals, multilingual + RTL, A/B variations, admin console, Stripe billing.

## Next Tasks
- AI Image Studio; Templates; Repurpose (PDF/URL → content); async generation jobs.
