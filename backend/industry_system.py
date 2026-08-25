"""Industry Color & Prompt System (v2). Loads the semantic color tokens and image-prompt
guidance per industry and resolves a template/industry into a brand-safe image prompt.
Data source: industry_system.json (extracted from the v2 workbook). Additive — used for
template cover art and campaign visual-consistency image generation."""
import json
from pathlib import Path

_DATA_PATH = Path(__file__).parent / "industry_system.json"

with open(_DATA_PATH, "r", encoding="utf-8") as f:
    _DATA = json.load(f)

COLORS = _DATA["colors"]            # keyed by theme_key (slug)
PROMPTS = _DATA["prompts"]          # keyed by theme_key (slug)
INDUSTRY_THEME = _DATA["industryTheme"]  # full industry name -> theme default label

_DEFAULT_KEY = "saas"


def _slug(text: str) -> str:
    return "".join(c if c.isalnum() else "-" for c in (text or "").lower()).strip("-")


def theme_key_for(industry: str) -> str:
    """Resolve a template industry (e.g. 'Banking & FinTech') to a color/prompt theme key."""
    if not industry:
        return _DEFAULT_KEY
    label = INDUSTRY_THEME.get(industry, industry)
    key = _slug(label)
    if key in COLORS:
        return key
    # try raw industry slug and simple aliases
    raw = _slug(industry)
    if raw in COLORS:
        return raw
    aliases = {"e-commerce-retail": "e-commerce", "saas-ai": "saas", "banking-fintech": "banking"}
    return aliases.get(raw, _DEFAULT_KEY)


def colors_for(industry: str) -> dict:
    return COLORS.get(theme_key_for(industry), COLORS[_DEFAULT_KEY])


def image_prompt_for(industry: str, subindustry: str = "", subject: str = "",
                     seed_prompt: str = "", brand: dict | None = None,
                     visual_lock: dict | None = None) -> str:
    """Build a brand-safe, industry-aware image-generation prompt with no embedded text."""
    key = theme_key_for(industry)
    col = COLORS.get(key, COLORS[_DEFAULT_KEY])
    pr = PROMPTS.get(key, {})
    parts = []
    base = (seed_prompt or "").strip()
    if base:
        parts.append(base)
    else:
        subj = subject or subindustry or industry
        parts.append(f"Premium original commercial visual for {industry}"
                     f"{', ' + subindustry if subindustry else ''}, centered on {subj}")
    if pr.get("imageGuidance"):
        parts.append(str(pr["imageGuidance"]))
    # Palette guidance (brand overrides industry default)
    if brand and (brand.get("primary_color") or brand.get("accent_color")):
        pal = f"Color palette: primary {brand.get('primary_color') or col['primary']}, " \
              f"accent {brand.get('accent_color') or col['accent']}."
    else:
        pal = f"Color palette: {col['primary']}, {col['secondary']}, accent {col['accent']}."
    parts.append(pal)
    # Visual consistency lock — same subject/lighting/palette across a campaign
    if visual_lock:
        if visual_lock.get("subject"):
            parts.append(f"Consistent subject across the set: {visual_lock['subject']}.")
        if visual_lock.get("lighting"):
            parts.append(f"Lighting: {visual_lock['lighting']}.")
        if visual_lock.get("palette"):
            parts.append(f"Keep this exact palette across every image: {visual_lock['palette']}.")
        if visual_lock.get("style"):
            parts.append(f"Style: {visual_lock['style']}.")
    parts.append("Human-centered, realistic, modern, editorial composition, brand-safe, "
                 "no embedded text or logos, ample negative space for headline and CTA, "
                 "culturally neutral. Do not use neon, rainbow gradients, robots, glowing "
                 "brains, holograms or generic AI clichés.")
    return " ".join(parts)


def cover_bg_for(industry: str) -> str:
    return colors_for(industry).get("gradient") or "linear-gradient(135deg,#0B1F3A,#1D4ED8)"
