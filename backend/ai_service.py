"""CreateEQ AI service. Multi-agent content generation using GPT-4o / GPT-4o-mini
via the Emergent Universal LLM key and the emergentintegrations library."""
import os
import json
import uuid
import re
import base64
import logging
from pathlib import Path
from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai.image_generation import OpenAIImageGeneration

load_dotenv(Path(__file__).parent / ".env")

logger = logging.getLogger(__name__)

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")

MODEL_HIGH = "gpt-4o"        # complex reasoning: strategy, campaigns, creative direction
MODEL_FAST = "gpt-4o-mini"   # fast utilities: hashtags, captions, rewrites


def _extract_json(text: str):
    """Robustly pull a JSON object out of an LLM response."""
    if not text:
        raise ValueError("Empty AI response")
    text = text.strip()
    # strip code fences
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fence:
        text = fence.group(1).strip()
    # find first { and last }
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1:
        text = text[start:end + 1]
    return json.loads(text)


async def _run(system_message: str, user_prompt: str, model: str = MODEL_HIGH) -> str:
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"createeq-{uuid.uuid4().hex[:12]}",
        system_message=system_message,
    ).with_model("openai", model)
    resp = await chat.send_message(UserMessage(text=user_prompt))
    return resp if isinstance(resp, str) else str(resp)


async def _run_json(system_message: str, user_prompt: str, model: str = MODEL_HIGH) -> dict:
    raw = await _run(system_message, user_prompt, model)
    try:
        return _extract_json(raw)
    except Exception as e:
        logger.error(f"JSON parse failed: {e}\nRAW: {raw[:1000]}")
        raise


def _brand_block(brand: dict | None) -> str:
    if not brand:
        return "No brand kit selected. Use a clean, professional, modern tone."
    parts = [f"Brand name: {brand.get('name','')}"]
    if brand.get("tone"): parts.append(f"Tone of voice: {brand['tone']}")
    if brand.get("tagline"): parts.append(f"Tagline: {brand['tagline']}")
    if brand.get("primary_color"): parts.append(f"Primary color: {brand['primary_color']}")
    if brand.get("accent_color"): parts.append(f"Accent color: {brand['accent_color']}")
    if brand.get("cta_style"): parts.append(f"Preferred CTA style: {brand['cta_style']}")
    if brand.get("banned_phrases"): parts.append(f"Never use these phrases: {brand['banned_phrases']}")
    if brand.get("instructions"): parts.append(f"Brand instructions: {brand['instructions']}")
    return "\n".join(parts)


def _style_line(template: str | None) -> str:
    if not template:
        return ""
    return f"\nSTYLE / TEMPLATE DIRECTION: Follow a '{template}' creative style — reflect it in tone, structure and visual direction."


# ---------- CAROUSEL (Express Mode) ----------
CAROUSEL_SYS = """You are the CreateEQ AI Creative Team — a coordinated set of expert agents
(Brief Interpreter, Content Strategist, Hook Writer, Copywriter, Creative Director, Layout Designer).
You turn a single idea into a professional, publish-ready social carousel.
You NEVER invent fake statistics. You write punchy, human, on-brand copy.
You ALWAYS respond with ONLY valid minified-friendly JSON, no prose, no markdown fences."""

async def generate_carousel(idea: str, goal: str, platform: str, brand: dict | None, slide_count: int = 7, template: str | None = None):
    prompt = f"""Create a {slide_count}-slide {platform} carousel.

IDEA / BRIEF:
{idea}

GOAL: {goal}
PLATFORM: {platform}{_style_line(template)}

BRAND:
{_brand_block(brand)}

Return JSON with EXACTLY this shape:
{{
  "projectTitle": "short internal title",
  "campaignObjective": "{goal}",
  "audience": "who this is for (one sentence)",
  "platform": "{platform}",
  "visualDirection": "one paragraph art direction for imagery (human-centered, believable, NOT robots or glowing brains)",
  "slides": [
    {{
      "order": 1,
      "purpose": "hook | context | insight | proof | cta etc",
      "headline": "bold slide headline (<= 8 words)",
      "body": "supporting copy (1-2 short sentences)",
      "cta": "optional call to action for this slide or empty string",
      "visualConcept": "what image should appear on this slide",
      "layoutType": "cover | statement | list | quote | stat | cta",
      "imagePrompt": "detailed prompt for an image generator, brand-consistent"
    }}
  ],
  "caption": "platform caption with a strong opening line and line breaks",
  "shortCaption": "one-line caption alternative",
  "hashtags": ["#tag1", "#tag2", "..."],
  "altText": "accessibility alt text describing the carousel",
  "createEQScore": {{
    "overall": 0-100 integer,
    "hook": 0-100, "clarity": 0-100, "readability": 0-100,
    "brandAlignment": 0-100, "cta": 0-100,
    "suggestions": ["actionable suggestion", "..."]
  }}
}}

Slide 1 must be a scroll-stopping hook. The last slide must contain a clear CTA.
Keep every slide readable on mobile (never overload text)."""
    data = await _run_json(CAROUSEL_SYS, prompt, MODEL_HIGH)
    for i, s in enumerate(data.get("slides", [])):
        s.setdefault("id", f"slide_{uuid.uuid4().hex[:8]}")
        s["order"] = i + 1
    return data


# ---------- SINGLE POST (Express Mode) ----------
POST_SYS = """You are the CreateEQ AI Creative Team. You write a single, high-performing social post.
Never invent statistics. Respond with ONLY valid JSON."""

async def generate_post(idea: str, goal: str, platform: str, brand: dict | None, template: str | None = None):
    prompt = f"""Write a single {platform} post.

IDEA: {idea}
GOAL: {goal}{_style_line(template)}
BRAND:
{_brand_block(brand)}

Return JSON:
{{
  "projectTitle": "short title",
  "campaignObjective": "{goal}",
  "audience": "who this is for",
  "platform": "{platform}",
  "visualDirection": "art direction for one accompanying image (human-centered)",
  "slides": [
    {{"order":1,"purpose":"post","headline":"a strong scroll-stopping first line","body":"the full post body with natural line breaks","cta":"call to action","visualConcept":"image idea","layoutType":"statement","imagePrompt":"image generator prompt"}}
  ],
  "caption": "the full post text ready to publish",
  "shortCaption": "one line version",
  "hashtags": ["#tag1"],
  "altText": "alt text",
  "createEQScore": {{"overall":0,"hook":0,"clarity":0,"readability":0,"brandAlignment":0,"cta":0,"suggestions":["..."]}}
}}"""
    data = await _run_json(POST_SYS, prompt, MODEL_HIGH)
    for i, s in enumerate(data.get("slides", [])):
        s.setdefault("id", f"slide_{uuid.uuid4().hex[:8]}")
        s["order"] = i + 1
    return data


# ---------- CAMPAIGN (One Brief -> Complete Campaign) ----------
CAMPAIGN_SYS = """You are the CreateEQ AI Creative Team operating as an agentic pipeline:
Brief Interpreter -> Content Strategist -> Hook Agent -> Copywriter -> Creative Director ->
Platform Optimizer -> Quality Agent. You turn ONE brief into a COMPLETE multi-platform campaign.
You adapt content per platform (not just resize). You never invent statistics.
Respond with ONLY valid JSON, no markdown."""

async def generate_campaign(brief: str, goal: str, platforms: list[str], brand: dict | None, asset_types: list[str], template: str | None = None):
    assets_req = ", ".join(asset_types) if asset_types else "a balanced mix of carousels and posts"
    plats = ", ".join(platforms)
    prompt = f"""Build a complete multi-platform social campaign from this ONE brief.

BRIEF:
{brief}

GOAL: {goal}
TARGET PLATFORMS: {plats}
REQUESTED ASSET TYPES: {assets_req}{_style_line(template)}

BRAND:
{_brand_block(brand)}

Return JSON with EXACTLY this shape:
{{
  "campaignTitle": "compelling campaign name",
  "objective": "{goal}",
  "audience": "primary audience (1-2 sentences)",
  "strategy": {{
    "positioning": "the core positioning angle",
    "narrative": "the campaign story in 2-3 sentences",
    "keyMessages": ["message 1", "message 2", "message 3"],
    "funnelStage": "awareness | consideration | conversion"
  }},
  "visualDirection": "unified art direction that keeps all assets visually consistent (human-centered, believable)",
  "publishingSequence": ["Day 1: ...", "Day 2: ...", "..."],
  "assets": [
    {{
      "type": "carousel | post | quote_card | infographic",
      "platform": "one of {plats}",
      "title": "asset title",
      "purpose": "role of this asset in the campaign",
      "headline": "primary headline / hook",
      "body": "main copy",
      "caption": "ready-to-publish caption",
      "cta": "call to action",
      "hashtags": ["#tag"],
      "altText": "accessibility alt text",
      "slides": [ {{"order":1,"headline":"...","body":"...","cta":"","visualConcept":"...","layoutType":"cover"}} ]
    }}
  ],
  "createEQScore": {{"overall":0,"suggestions":["..."]}}
}}

Rules:
- Produce 6 to 9 assets total, distributed across the selected platforms.
- Carousels should contain 4-7 slides; posts/quote_cards have an empty or single-entry slides array.
- Genuinely adapt tone, length and hashtags per platform (LinkedIn = professional, Instagram = visual/short, X = punchy).
- Every asset must map to the campaign narrative."""
    data = await _run_json(CAMPAIGN_SYS, prompt, MODEL_HIGH)
    for a in data.get("assets", []):
        a.setdefault("id", f"asset_{uuid.uuid4().hex[:8]}")
        for i, s in enumerate(a.get("slides", []) or []):
            s.setdefault("id", f"slide_{uuid.uuid4().hex[:8]}")
            s["order"] = i + 1
    return data


# ---------- SLIDE / COPY UTILITIES (fast model) ----------
async def regenerate_slide(slide: dict, instruction: str, platform: str, brand: dict | None):
    sys = "You are a CreateEQ copywriter. Rewrite one carousel slide. Respond with ONLY JSON."
    prompt = f"""Rewrite this {platform} slide according to the instruction.

CURRENT SLIDE: {json.dumps(slide)}
INSTRUCTION: {instruction}
BRAND:
{_brand_block(brand)}

Return JSON: {{"headline":"...","body":"...","cta":"...","visualConcept":"...","imagePrompt":"..."}}"""
    return await _run_json(sys, prompt, MODEL_FAST)


async def ai_writing_command(text: str, command: str, brand: dict | None):
    sys = "You are a CreateEQ inline writing assistant. Apply the requested transformation. Respond with ONLY JSON."
    prompt = f"""Apply command "{command}" to this text.

TEXT: {text}
BRAND:
{_brand_block(brand)}

Return JSON: {{"result": "the transformed text"}}"""
    return await _run_json(sys, prompt, MODEL_FAST)


# ---------- ADAPT EVERYWHERE ----------
ADAPT_SYS = """You are the CreateEQ Platform Optimizer agent. You genuinely ADAPT content for a new
platform — not just resize it. You rethink hook, length, structure, tone, CTA and hashtags to fit the
target platform's culture and format. Respond with ONLY valid JSON."""

async def adapt_content(source: dict, source_platform: str, target_platform: str, brand: dict | None, slide_count: int = 6):
    slides_src = source.get("slides", [])
    prompt = f"""Adapt this {source_platform} {'carousel' if len(slides_src) > 1 else 'post'} for {target_platform}.

SOURCE CONTENT:
Title: {source.get('projectTitle', '')}
Caption: {source.get('caption', '')}
Slides: {json.dumps(slides_src)[:3000]}

TARGET PLATFORM: {target_platform}
BRAND:
{_brand_block(brand)}

Genuinely re-craft for {target_platform} conventions (LinkedIn=professional & longer, Instagram=visual & punchy,
X=very short & thread-friendly, Threads=casual, Facebook=community). Keep the core message and any real facts.

Return JSON in EXACTLY this carousel shape:
{{
  "projectTitle": "adapted title",
  "campaignObjective": "{source.get('campaignObjective','Engagement')}",
  "audience": "{source.get('audience','')}",
  "platform": "{target_platform}",
  "visualDirection": "art direction adapted for {target_platform}",
  "slides": [ {{"order":1,"purpose":"hook","headline":"...","body":"...","cta":"","visualConcept":"...","layoutType":"cover","imagePrompt":"..."}} ],
  "caption": "platform-native caption",
  "shortCaption": "one line",
  "hashtags": ["#tag"],
  "altText": "alt text",
  "createEQScore": {{"overall":0,"hook":0,"clarity":0,"readability":0,"brandAlignment":0,"cta":0,"suggestions":["..."]}}
}}

Use {slide_count if len(slides_src) > 1 else 1} slide(s)."""
    data = await _run_json(ADAPT_SYS, prompt, MODEL_HIGH)
    for i, s in enumerate(data.get("slides", [])):
        s.setdefault("id", f"slide_{uuid.uuid4().hex[:8]}")
        s["order"] = i + 1
    return data


# ---------- IMAGE GENERATION (GPT Image 1) ----------
async def generate_image_bytes(prompt: str, style: str | None = None, size: str = "1024x1024") -> bytes:
    full_prompt = prompt.strip()
    if style:
        full_prompt = f"{full_prompt}. Visual style: {style}. Believable, human-centered, professional — avoid robots, glowing brains, fake holograms or neon clichés."
    image_gen = OpenAIImageGeneration(api_key=EMERGENT_LLM_KEY)
    images = await image_gen.generate_images(prompt=full_prompt, model="gpt-image-1", number_of_images=1)
    if not images:
        raise ValueError("No image generated")
    return images[0]


async def enhance_image_prompt(concept: str, brand: dict | None, style: str | None) -> str:
    sys = "You are the CreateEQ Image Director. Turn a concept into ONE vivid, detailed image-generation prompt. Respond with ONLY JSON."
    prompt = f"""Concept: {concept}
Style: {style or 'modern professional'}
Brand: {_brand_block(brand)}
Return JSON: {{"prompt": "a single detailed image prompt, human-centered, believable, no text overlays"}}"""
    data = await _run_json(sys, prompt, MODEL_FAST)
    return data.get("prompt", concept)
