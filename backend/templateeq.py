"""TemplateEQ engine — idempotent catalogue import + original master-layout builder.
Additive module. Maps catalogue metadata into editable CreateEQ project content
(compatible with the existing ProjectView / CarouselViewer slide model)."""
import json
import uuid
from pathlib import Path

SEED_PATH = Path(__file__).parent.parent / "seed_data" / "templateeq_seed.json"

# Lifecycle statuses (internal, distinct from catalogue "status" field)
STATUS_METADATA = "metadata"      # metadata only
STATUS_IN_DESIGN = "in_design"    # master design in progress
STATUS_QA = "qa"
STATUS_PUBLISHED = "published"    # visible to normal users


def slugify(text: str) -> str:
    return "".join(c if c.isalnum() else "-" for c in text.lower()).strip("-").replace("--", "-")


def load_seed() -> dict:
    with open(SEED_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


# ---------- Master layout / copy builder ----------
_BODY_BY_LABEL = {
    "cover": "{use_case}.",
    "problem": "Most {industry_low} teams still struggle with {sub_low} — and it quietly costs them growth.",
    "context": "Here's what's really happening in {industry_low} right now, and why it matters for {sub_low}.",
    "new offering": "Introducing a better way to approach {sub_low} — built for real outcomes.",
    "solution": "A clearer, faster path to results in {sub_low}.",
    "key benefits": "Three benefits you feel immediately: speed, clarity and confidence.",
    "benefits": "Three benefits you feel immediately: speed, clarity and confidence.",
    "differentiators": "What makes this different: it's designed around your customer, not the tool.",
    "features": "The essentials, done right — nothing you don't need.",
    "how it works": "Three simple steps from where you are to where you want to be.",
    "process": "A proven process that removes the guesswork.",
    "proof": "Real results from teams who made the switch.",
    "results": "The numbers speak for themselves.",
    "testimonial": "\u201cThis changed how we work.\u201d — a customer who gets it.",
    "case study": "How one {industry_low} team turned a challenge into momentum.",
    "comparison": "Old way vs. new way — the difference is hard to unsee.",
    "steps": "Follow these steps to get results without the overwhelm.",
    "checklist": "The checklist that keeps you on track.",
    "faq": "The questions everyone asks — answered clearly.",
    "offer": "A limited-time reason to act now.",
    "cta": "Ready when you are.",
}


def _fill(text: str, tpl: dict) -> str:
    return text.format(
        industry_low=(tpl.get("industry") or "").lower(),
        sub_low=(tpl.get("subindustry") or tpl.get("industry") or "").lower(),
        use_case=tpl.get("useCase") or "",
    )


def build_master_pages(tpl: dict) -> list:
    """Produce original, editable master pages (slide/layer model) from metadata."""
    structure = tpl.get("contentStructure") or []
    n = tpl.get("slides") or (len(structure) or 5)
    labels = structure[:] if structure else ["Cover", "Body", "CTA"]
    # pad/truncate labels to n
    if len(labels) < n:
        labels += ["Insight"] * (n - len(labels))
    labels = labels[:n]

    name = tpl.get("name") or "Untitled"
    hook = tpl.get("hookPattern") or name
    cta = tpl.get("defaultCTA") or "Learn More"
    img_seed = tpl.get("imagePromptSeed") or ""
    pages = []
    for i, label in enumerate(labels):
        low = label.strip().lower()
        is_cover = i == 0
        is_last = i == len(labels) - 1
        if is_cover:
            headline = hook if len(hook) < 70 else name
        elif is_last and ("cta" in low or "offer" in low or is_last):
            headline = cta
        else:
            headline = label
        body_tpl = _BODY_BY_LABEL.get(low)
        body = _fill(body_tpl, tpl) if body_tpl else _fill("{use_case}.", tpl)
        pages.append({
            "id": f"slide_{uuid.uuid4().hex[:8]}",
            "order": i + 1,
            "purpose": label,
            "headline": headline,
            "body": body,
            "cta": cta if (is_last or "cta" in low) else "",
            "visualConcept": f"{label} visual for {tpl.get('industry')}",
            "imagePrompt": img_seed,
            "layoutType": "cover" if is_cover else ("cta" if (is_last or "cta" in low) else "statement"),
        })
    return pages


def template_to_content(tpl: dict, pages: list | None = None) -> dict:
    """Map a template + master pages into project content (ProjectView compatible)."""
    pages = pages if pages is not None else tpl.get("pages") or build_master_pages(tpl)
    platform = (tpl.get("platforms") or ["LinkedIn"])[0]
    # deep copy slides with fresh ids
    slides = []
    for i, p in enumerate(pages):
        s = dict(p)
        s["id"] = f"slide_{uuid.uuid4().hex[:8]}"
        s["order"] = i + 1
        slides.append(s)
    return {
        "projectTitle": tpl.get("name"),
        "campaignObjective": tpl.get("campaignGoal"),
        "audience": tpl.get("useCase"),
        "platform": platform,
        "visualDirection": tpl.get("imageDirection"),
        "templateId": tpl.get("templateId"),
        "style": tpl.get("style"),
        "slides": slides,
        "caption": f"{tpl.get('hookPattern','')}\n\n{tpl.get('useCase','')}",
        "shortCaption": tpl.get("useCase"),
        "hashtags": [f"#{slugify(tpl.get('industry','')).replace('-', '')}", f"#{slugify(tpl.get('campaignGoal','')).replace('-', '')}"],
        "altText": f"{tpl.get('name')} — {tpl.get('industry')} {tpl.get('format')}",
        "createEQScore": {"overall": 84, "hook": 84, "clarity": 86, "readability": 85, "brandAlignment": 80, "cta": 82, "suggestions": ["Personalize the cover headline", "Add your proof point", "Tune the CTA to your offer"]},
    }


# Variation mode style directions for Generate Similar
VARIATION_STYLES = {
    "Minimal": "Minimal — lots of whitespace, restrained typography, one idea per slide, calm and confident",
    "Premium": "Premium — elegant, spacious, refined editorial hierarchy, luxury feel",
    "Bold": "Bold — punchy short headlines, high contrast, energetic, statement-led",
    "Editorial": "Editorial — magazine-style layout, storytelling rhythm, rich supporting copy",
}


def apply_brand_to_content(content: dict, brand: dict) -> dict:
    """Deterministic brand binding: colors, logo, tone flags. Preserves layout/hierarchy."""
    content = dict(content)
    content["brand"] = {
        "name": brand.get("name"),
        "primary": brand.get("primary_color"),
        "accent": brand.get("accent_color"),
        "logo": brand.get("logo_url"),
        "tone": brand.get("tone"),
    }
    content["brandApplied"] = True
    if brand.get("hashtags"):
        tags = [t.strip() for t in str(brand["hashtags"]).replace(",", " ").split() if t.strip()]
        content["hashtags"] = [t if t.startswith("#") else f"#{t}" for t in tags] or content.get("hashtags", [])
    if brand.get("cta_style"):
        for s in content.get("slides", []):
            if s.get("cta"):
                s["cta"] = brand["cta_style"] if len(brand["cta_style"]) < 24 else s["cta"]
    return content
