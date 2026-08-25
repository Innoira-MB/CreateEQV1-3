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

## Deferred (next up)
- Content Calendar (schedule by platform/date/time), One-Click Export (PDF/PNG pack), Visual Consistency Lock (locked subject/lighting/palette across campaign images), real AI cover image per template, durable Redis-backed workers.

## Backlog / Remaining
- **P1**: Async job pattern (job_id + polling) for long generations (image ~40-60s, campaign ~40s) to avoid ingress timeouts at scale.
- **P2**: Calendar + scheduling, real social publishing, analytics, team/roles/approvals, multilingual + RTL, A/B variations, admin console, Stripe billing, CSV bulk create, PNG/PDF/ZIP export rendering.

## Next Tasks
- AI Image Studio; Templates; Repurpose (PDF/URL → content); async generation jobs.
